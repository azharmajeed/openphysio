package com.margelo.nitro.openphysio.pose

import android.app.Activity
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.MediaRecorder
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.os.ParcelFileDescriptor
import android.provider.MediaStore
import android.util.Log
import android.view.WindowManager
import androidx.annotation.Keep
import androidx.annotation.RequiresApi
import com.facebook.proguard.annotations.DoNotStrip
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.ReactApplicationContext
import com.margelo.nitro.NitroModules
import com.margelo.nitro.core.Promise

/**
 * Dev-only screen recorder: MediaProjection -> VirtualDisplay -> MediaRecorder (H.264 MP4, no audio),
 * written straight into MediaStore at Movies/OpenPhysio/<name>.mp4. Needs Android 10 (API 29) for
 * MediaStore RELATIVE_PATH / Downloads. All recorder state is touched on the main thread only.
 */
@DoNotStrip
@Keep
class HybridScreenRecorder : HybridScreenRecorderSpec() {
  private val main = Handler(Looper.getMainLooper())

  private class Session(
    val projection: MediaProjection,
    val recorder: MediaRecorder,
    val display: VirtualDisplay,
    val pfd: ParcelFileDescriptor,
    val uri: Uri,
    val callback: MediaProjection.Callback,
  )

  @Volatile private var session: Session? = null

  /** URI of the last recording that ended (also when ended from the system stop chip). */
  private var lastUri: String? = null

  override val isRecording: Boolean
    get() = session != null

  private fun reactContext(): ReactApplicationContext =
    NitroModules.applicationContext ?: throw Error("No Android context (NitroModules not initialised)")

  override fun start(name: String): Promise<Boolean> {
    val promise = Promise<Boolean>()
    main.post {
      try {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) throw Error("Screen recording needs Android 10 or later")
        if (session != null) throw Error("Already recording")
        val ctx = reactContext()
        val activity = ctx.currentActivity ?: throw Error("No current Activity")
        val manager = ctx.getSystemService(MediaProjectionManager::class.java)
        val listener =
          object : BaseActivityEventListener() {
            override fun onActivityResult(
              activity: Activity,
              requestCode: Int,
              resultCode: Int,
              data: Intent?,
            ) {
              if (requestCode != REQUEST_CODE) return
              ctx.removeActivityEventListener(this)
              // (SDK check repeated so lint sees the API 29 guard.)
              if (resultCode != Activity.RESULT_OK || data == null || Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
                promise.resolve(false)
                return
              }
              onConsent(ctx, manager, resultCode, data, name, promise)
            }
          }
        ctx.addActivityEventListener(listener)
        activity.startActivityForResult(manager.createScreenCaptureIntent(), REQUEST_CODE)
      } catch (e: Throwable) {
        promise.reject(e)
      }
    }
    return promise
  }

  /** Consent given: start the foreground service, then (once it is in the foreground) record. */
  @RequiresApi(Build.VERSION_CODES.Q)
  private fun onConsent(
    ctx: Context,
    manager: MediaProjectionManager,
    resultCode: Int,
    data: Intent,
    name: String,
    promise: Promise<Boolean>,
  ) {
    ScreenRecordService.onStarted = { error ->
      main.post {
        if (error != null) {
          promise.reject(error)
          return@post
        }
        try {
          val projection = manager.getMediaProjection(resultCode, data) ?: throw Error("Screen capture consent was not granted")
          session = begin(ctx, projection, name)
          promise.resolve(true)
        } catch (e: Throwable) {
          Log.e(TAG, "start failed", e)
          ctx.stopService(Intent(ctx, ScreenRecordService::class.java))
          promise.reject(e)
        }
      }
    }
    try {
      ctx.startForegroundService(Intent(ctx, ScreenRecordService::class.java))
    } catch (e: Throwable) {
      ScreenRecordService.onStarted = null
      promise.reject(e)
    }
  }

  @RequiresApi(Build.VERSION_CODES.Q)
  private fun begin(
    ctx: Context,
    projection: MediaProjection,
    name: String,
  ): Session {
    // Screen size, scaled to 720 px wide; both sides multiples of 16 for the H.264 encoder.
    // Full display size (incl. system bars) so the mirrored display is not letterboxed.
    val metrics = ctx.resources.displayMetrics
    val (fullW, fullH) =
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
        val b = ctx.getSystemService(WindowManager::class.java).maximumWindowMetrics.bounds
        Pair(b.width(), b.height())
      } else {
        Pair(metrics.widthPixels, metrics.heightPixels)
      }
    val screenW = minOf(fullW, fullH)
    val screenH = maxOf(fullW, fullH)
    val portrait = fullH >= fullW
    val w = minOf(VIDEO_WIDTH, screenW) / 16 * 16
    val h = (screenH.toLong() * w / screenW).toInt() / 16 * 16
    val (vw, vh) = if (portrait) Pair(w, h) else Pair(h, w)

    val resolver = ctx.contentResolver
    val values =
      ContentValues().apply {
        put(MediaStore.MediaColumns.DISPLAY_NAME, "$name.mp4")
        put(MediaStore.MediaColumns.MIME_TYPE, "video/mp4")
        put(MediaStore.MediaColumns.RELATIVE_PATH, "${Environment.DIRECTORY_MOVIES}/OpenPhysio")
        put(MediaStore.MediaColumns.IS_PENDING, 1)
      }
    val uri =
      resolver.insert(MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), values)
        ?: throw Error("MediaStore insert failed")
    var pfd: ParcelFileDescriptor? = null
    var recorder: MediaRecorder? = null
    try {
      val fd = resolver.openFileDescriptor(uri, "rw") ?: throw Error("Cannot open $uri")
      pfd = fd
      @Suppress("DEPRECATION")
      val rec = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) MediaRecorder(ctx) else MediaRecorder()
      recorder = rec
      rec.setVideoSource(MediaRecorder.VideoSource.SURFACE)
      rec.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
      rec.setOutputFile(fd.fileDescriptor)
      rec.setVideoEncoder(MediaRecorder.VideoEncoder.H264)
      rec.setVideoSize(vw, vh)
      rec.setVideoFrameRate(30)
      rec.setVideoEncodingBitRate(6_000_000)
      rec.prepare()
      // Android 14+: the callback must be registered before createVirtualDisplay().
      val callback =
        object : MediaProjection.Callback() {
          override fun onStop() {
            // User ended it from the system UI (status-bar chip / notification).
            if (session != null) finish()
          }
        }
      projection.registerCallback(callback, main)
      val display =
        projection.createVirtualDisplay(
          "OpenPhysioPoseRecording",
          vw,
          vh,
          metrics.densityDpi,
          DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,
          rec.surface,
          null,
          main,
        ) ?: throw Error("createVirtualDisplay returned null")
      rec.start()
      lastUri = null
      return Session(projection, rec, display, fd, uri, callback)
    } catch (e: Throwable) {
      recorder?.release()
      pfd?.close()
      projection.stop()
      resolver.delete(uri, null, null)
      throw e
    }
  }

  /** Stops and finalises the current session; returns its URI ("" if the file had to be dropped). */
  private fun finish(): String {
    val s = session ?: return lastUri ?: throw Error("Not recording")
    session = null
    val ctx = reactContext()
    var ok = true
    try {
      s.recorder.stop()
    } catch (e: RuntimeException) {
      // Thrown when no frame was ever encoded (e.g. stopped instantly): the file is unusable.
      Log.w(TAG, "MediaRecorder.stop failed", e)
      ok = false
    }
    s.recorder.release()
    s.display.release()
    s.projection.unregisterCallback(s.callback)
    s.projection.stop()
    s.pfd.close()
    ctx.stopService(Intent(ctx, ScreenRecordService::class.java))
    val result =
      if (ok) {
        ctx.contentResolver.update(s.uri, ContentValues().apply { put(MediaStore.MediaColumns.IS_PENDING, 0) }, null, null)
        s.uri.toString()
      } else {
        ctx.contentResolver.delete(s.uri, null, null)
        ""
      }
    lastUri = result
    return result
  }

  override fun stop(): Promise<String> {
    val promise = Promise<String>()
    main.post {
      try {
        promise.resolve(finish())
      } catch (e: Throwable) {
        promise.reject(e)
      }
    }
    return promise
  }

  override fun saveText(
    name: String,
    mimeType: String,
    text: String,
  ): Promise<String> =
    Promise.parallel {
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) throw Error("Saving to Downloads needs Android 10 or later")
      val resolver = reactContext().contentResolver
      val values =
        ContentValues().apply {
          put(MediaStore.MediaColumns.DISPLAY_NAME, name)
          put(MediaStore.MediaColumns.MIME_TYPE, mimeType)
          put(MediaStore.MediaColumns.RELATIVE_PATH, "${Environment.DIRECTORY_DOWNLOADS}/OpenPhysio")
          put(MediaStore.MediaColumns.IS_PENDING, 1)
        }
      val uri =
        resolver.insert(MediaStore.Downloads.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), values)
          ?: throw Error("MediaStore insert failed")
      try {
        (resolver.openOutputStream(uri) ?: throw Error("Cannot open $uri")).use { it.write(text.toByteArray()) }
        resolver.update(uri, ContentValues().apply { put(MediaStore.MediaColumns.IS_PENDING, 0) }, null, null)
      } catch (e: Throwable) {
        resolver.delete(uri, null, null)
        throw e
      }
      uri.toString()
    }

  override fun share(uris: Array<String>) {
    val ctx = reactContext()
    val list = ArrayList(uris.filter { it.isNotEmpty() }.map(Uri::parse))
    if (list.isEmpty()) return
    val send =
      Intent(Intent.ACTION_SEND_MULTIPLE).apply {
        type = "*/*"
        putParcelableArrayListExtra(Intent.EXTRA_STREAM, list)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }
    val chooser = Intent.createChooser(send, "Share pose recording")
    main.post {
      val activity = ctx.currentActivity
      if (activity != null) {
        activity.startActivity(chooser)
      } else {
        ctx.startActivity(chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      }
    }
  }

  override fun dispose() {
    super.dispose()
    main.post { if (session != null) finish() }
  }

  companion object {
    private const val TAG = "OpenPhysioScreenRec"
    private const val REQUEST_CODE = 7411
    private const val VIDEO_WIDTH = 720
  }
}
