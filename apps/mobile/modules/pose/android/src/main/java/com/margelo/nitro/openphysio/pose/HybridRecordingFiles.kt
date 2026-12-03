package com.margelo.nitro.openphysio.pose

import android.content.ContentValues
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.provider.MediaStore
import androidx.annotation.Keep
import com.facebook.proguard.annotations.DoNotStrip
import com.facebook.react.bridge.ReactApplicationContext
import com.margelo.nitro.NitroModules
import com.margelo.nitro.core.Promise
import java.io.File
import java.io.InputStream

/**
 * Dev-only file helpers for camera session recordings: the video (recorded by vision-camera's video output into
 * a temp file) is moved into MediaStore at Movies/OpenPhysio, text goes to Download/OpenPhysio. Needs Android 10
 * (API 29) for MediaStore RELATIVE_PATH / Downloads; no storage permission.
 */
@DoNotStrip
@Keep
class HybridRecordingFiles : HybridRecordingFilesSpec() {
  private val main = Handler(Looper.getMainLooper())

  private fun reactContext(): ReactApplicationContext =
    NitroModules.applicationContext ?: throw Error("No Android context (NitroModules not initialised)")

  override fun uptimeMs(): Double = SystemClock.uptimeMillis().toDouble()

  override fun saveVideo(
    path: String,
    name: String,
  ): Promise<String> =
    Promise.parallel {
      val file = File(path)
      if (!file.exists()) throw Error("Video file not found: $path")
      val uri = file.inputStream().use { insert(name, "video/mp4", Environment.DIRECTORY_MOVIES, it) }
      file.delete()
      uri
    }

  override fun saveText(
    name: String,
    mimeType: String,
    text: String,
  ): Promise<String> =
    Promise.parallel {
      text.byteInputStream().use { insert(name, mimeType, Environment.DIRECTORY_DOWNLOADS, it) }
    }

  /** Copies [data] into a new MediaStore item at <directory>/OpenPhysio/<name>; returns its content URI. */
  private fun insert(
    name: String,
    mimeType: String,
    directory: String,
    data: InputStream,
  ): String {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) throw Error("Saving recordings needs Android 10 or later")
    val resolver = reactContext().contentResolver
    val collection =
      if (directory == Environment.DIRECTORY_MOVIES) {
        MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
      } else {
        MediaStore.Downloads.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
      }
    val values =
      ContentValues().apply {
        put(MediaStore.MediaColumns.DISPLAY_NAME, name)
        put(MediaStore.MediaColumns.MIME_TYPE, mimeType)
        put(MediaStore.MediaColumns.RELATIVE_PATH, "$directory/OpenPhysio")
        put(MediaStore.MediaColumns.IS_PENDING, 1)
      }
    val uri = resolver.insert(collection, values) ?: throw Error("MediaStore insert failed")
    try {
      (resolver.openOutputStream(uri) ?: throw Error("Cannot open $uri")).use { data.copyTo(it) }
      resolver.update(uri, ContentValues().apply { put(MediaStore.MediaColumns.IS_PENDING, 0) }, null, null)
    } catch (e: Throwable) {
      resolver.delete(uri, null, null)
      throw e
    }
    return uri.toString()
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
}
