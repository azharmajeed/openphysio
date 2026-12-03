package com.margelo.nitro.openphysio.pose

import android.content.Context
import android.graphics.Bitmap
import android.graphics.PixelFormat
import android.os.SystemClock
import android.util.Log
import androidx.camera.core.ImageProxy
import com.google.mediapipe.framework.image.BitmapImageBuilder
import com.google.mediapipe.framework.image.MPImage
import com.google.mediapipe.tasks.core.BaseOptions
import com.google.mediapipe.tasks.core.Delegate
import com.google.mediapipe.tasks.vision.core.ImageProcessingOptions
import com.google.mediapipe.tasks.vision.core.RunningMode
import com.google.mediapipe.tasks.vision.poselandmarker.PoseLandmarker
import com.google.mediapipe.tasks.vision.poselandmarker.PoseLandmarkerResult
import com.margelo.nitro.NitroModules
import com.margelo.nitro.camera.HybridFrameSpec
import com.margelo.nitro.camera.public.NativeFrame
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.util.ArrayDeque
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicReference

/**
 * MediaPipe PoseLandmarker in LIVE_STREAM mode behind a vision-camera v5 frame-processor call.
 *
 * detect(frame) copies the frame into a reused Bitmap, hands it to detectAsync() and returns the
 * newest result that arrived since the previous call. MediaPipe drops frames itself while busy, so
 * the camera thread never waits for inference. Frames are processed in memory only; nothing is
 * saved (A12: saving clips is a separate, opt-in feature and never happens here).
 */
class HybridPoseLandmarker(
  override val model: PoseModel,
  preferGpu: Boolean,
) : HybridPoseLandmarkerSpec() {
  private val context: Context =
    NitroModules.applicationContext ?: throw Error("No Android context (NitroModules not initialised)")
  private val modelBuffer: ByteBuffer = loadAsset(context, "pose_landmarker_${model.name.lowercase()}.task")

  @Volatile private var activeDelegate: PoseDelegate = if (preferGpu) PoseDelegate.GPU else PoseDelegate.CPU
  @Volatile private var landmarker: PoseLandmarker? = null
  // Written on MediaPipe's result thread, taken on the camera thread: one atomic hand-off.
  private val latest = AtomicReference<PoseResult?>(null)
  @Volatile private var lastError: String = ""

  private val sentAt = ConcurrentHashMap<Long, Long>()
  private val frameTimes = ArrayDeque<Long>()
  private val resultTimes = ArrayDeque<Long>()
  private var lastTimestamp = 0L
  @Volatile private var imageWidth = 0
  @Volatile private var imageHeight = 0

  // Reused across frames (camera thread only). detectAsync copies the pixels into its own packet
  // before returning, so the next frame may overwrite it.
  private var reusable: Bitmap? = null
  @Volatile private var rotation = 0

  override val delegate: PoseDelegate
    get() = activeDelegate

  init {
    landmarker =
      try {
        build(activeDelegate)
      } catch (e: Throwable) {
        if (activeDelegate == PoseDelegate.CPU) throw e
        Log.w(TAG, "GPU delegate failed, falling back to CPU", e)
        lastError = "GPU init failed: ${e.message}"
        activeDelegate = PoseDelegate.CPU
        build(PoseDelegate.CPU)
      }
  }

  private fun build(d: PoseDelegate): PoseLandmarker {
    val base =
      BaseOptions
        .builder()
        .setModelAssetBuffer(modelBuffer)
        .setDelegate(if (d == PoseDelegate.GPU) Delegate.GPU else Delegate.CPU)
        .build()
    val options =
      PoseLandmarker.PoseLandmarkerOptions
        .builder()
        .setBaseOptions(base)
        .setRunningMode(RunningMode.LIVE_STREAM)
        .setNumPoses(1)
        .setMinPoseDetectionConfidence(0.5f)
        .setMinPosePresenceConfidence(0.5f)
        .setMinTrackingConfidence(0.5f)
        .setOutputSegmentationMasks(false)
        .setResultListener { result: PoseLandmarkerResult, _: MPImage -> onResult(result) }
        .setErrorListener { e: RuntimeException -> onError(e) }
        .build()
    return PoseLandmarker.createFromOptions(context, options)
  }

  override fun detect(frame: HybridFrameSpec): PoseResult? {
    val native = frame as? NativeFrame ?: throw Error("Frame is not a NativeFrame")
    val image = native.image
    val now = SystemClock.uptimeMillis()
    tick(frameTimes, now)

    // Timestamps passed to detectAsync must increase strictly.
    val ts = if (now <= lastTimestamp) lastTimestamp + 1 else now
    lastTimestamp = ts

    val rotation = image.imageInfo.rotationDegrees
    this.rotation = rotation
    val bitmap: Bitmap = toBitmap(image)
    if (rotation == 90 || rotation == 270) {
      imageWidth = bitmap.height
      imageHeight = bitmap.width
    } else {
      imageWidth = bitmap.width
      imageHeight = bitmap.height
    }
    val mpImage = BitmapImageBuilder(bitmap).build()
    val processing = ImageProcessingOptions.builder().setRotationDegrees(rotation).build()
    sentAt[ts] = now
    try {
      landmarker?.detectAsync(mpImage, processing, ts)
    } catch (e: Throwable) {
      sentAt.remove(ts)
      lastError = e.message ?: e.toString()
    }

    return latest.getAndSet(null)
  }

  /**
   * RGBA frames whose rows have no padding are copied straight into the reused Bitmap (no
   * allocation per frame). Anything else falls back to CameraX's toBitmap().
   */
  private fun toBitmap(image: ImageProxy): Bitmap {
    val plane = image.planes.singleOrNull()
    val bytesPerPixel = 4 // RGBA_8888
    if (image.format != PixelFormat.RGBA_8888 || plane == null || plane.pixelStride != bytesPerPixel ||
      plane.rowStride != image.width * bytesPerPixel
    ) {
      return image.toBitmap()
    }
    val bitmap =
      reusable?.takeIf { it.width == image.width && it.height == image.height }
        ?: Bitmap.createBitmap(image.width, image.height, Bitmap.Config.ARGB_8888).also {
          reusable?.recycle()
          reusable = it
        }
    val buffer = plane.buffer
    buffer.rewind()
    bitmap.copyPixelsFromBuffer(buffer)
    return bitmap
  }

  private fun onResult(result: PoseLandmarkerResult) {
    val now = SystemClock.uptimeMillis()
    val started = sentAt.remove(result.timestampMs()) ?: now
    // Forget sends MediaPipe dropped while busy.
    sentAt.keys.removeIf { it < result.timestampMs() }
    val fps =
      synchronized(resultTimes) {
        tick(resultTimes, now)
        resultTimes.size.toDouble()
      }
    val rot = rotation
    val pose = result.landmarks().firstOrNull()
    val world = result.worldLandmarks().firstOrNull()
    val lm = DoubleArray((pose?.size ?: 0) * STRIDE)
    pose?.forEachIndexed { i, p ->
      // MediaPipe returns points in the sensor's (unrotated) frame; turn them upright.
      val (ux, uy) = upright(p.x().toDouble(), p.y().toDouble(), rot)
      lm[i * STRIDE] = ux
      lm[i * STRIDE + 1] = uy
      lm[i * STRIDE + 2] = p.z().toDouble()
      lm[i * STRIDE + 3] = p.visibility().orElse(0f).toDouble()
      lm[i * STRIDE + 4] = p.presence().orElse(0f).toDouble()
    }
    val wl = DoubleArray((world?.size ?: 0) * STRIDE)
    world?.forEachIndexed { i, p ->
      val (wx, wy) = uprightWorld(p.x().toDouble(), p.y().toDouble(), rot)
      wl[i * STRIDE] = wx
      wl[i * STRIDE + 1] = wy
      wl[i * STRIDE + 2] = p.z().toDouble()
      wl[i * STRIDE + 3] = p.visibility().orElse(0f).toDouble()
      wl[i * STRIDE + 4] = p.presence().orElse(0f).toDouble()
    }
    latest.set(
      PoseResult(
        landmarks = lm,
        worldLandmarks = wl,
        imageWidth = imageWidth.toDouble(),
        imageHeight = imageHeight.toDouble(),
        frameTimeMs = result.timestampMs().toDouble(),
        inferenceMs = (now - started).toDouble(),
        frameFps = synchronized(frameTimes) { frameTimes.size.toDouble() },
        resultFps = fps,
        delegate = activeDelegate,
        error = lastError,
      ),
    )
  }

  /** Normalised sensor point -> upright point, for a clockwise rotation in degrees. */
  private fun upright(x: Double, y: Double, rot: Int): Pair<Double, Double> =
    when (rot) {
      90 -> Pair(1.0 - y, x)
      180 -> Pair(1.0 - x, 1.0 - y)
      270 -> Pair(y, 1.0 - x)
      else -> Pair(x, y)
    }

  /** World point (metres, hip-centred) -> upright axes. */
  private fun uprightWorld(x: Double, y: Double, rot: Int): Pair<Double, Double> =
    when (rot) {
      90 -> Pair(-y, x)
      180 -> Pair(-x, -y)
      270 -> Pair(y, -x)
      else -> Pair(x, y)
    }

  private fun onError(e: RuntimeException) {
    Log.e(TAG, "MediaPipe error (${activeDelegate.name})", e)
    lastError = e.message ?: e.toString()
    if (activeDelegate == PoseDelegate.GPU) {
      // GPU failed at run time: rebuild on CPU.
      activeDelegate = PoseDelegate.CPU
      val old = landmarker
      landmarker =
        try {
          build(PoseDelegate.CPU)
        } catch (t: Throwable) {
          Log.e(TAG, "CPU fallback failed", t)
          null
        }
      old?.close()
    }
  }

  override fun dispose() {
    super.dispose()
    landmarker?.close()
    landmarker = null
    latest.set(null)
    sentAt.clear()
    // reusable is not recycled here: a detect() already running on the camera thread may still
    // hold it. The GC frees it with this object.
  }

  companion object {
    private const val TAG = "OpenPhysioPose"
    private const val STRIDE = 5

    /** Keeps timestamps from the last second; its size is the rate per second. */
    private fun tick(
      times: ArrayDeque<Long>,
      now: Long,
    ) = synchronized(times) {
      times.addLast(now)
      while (times.isNotEmpty() && now - times.first() > 1000) times.removeFirst()
    }

    private fun loadAsset(
      context: Context,
      name: String,
    ): ByteBuffer {
      val bytes = context.assets.open(name).use { it.readBytes() }
      return ByteBuffer.allocateDirect(bytes.size).order(ByteOrder.nativeOrder()).apply {
        put(bytes)
        rewind()
      }
    }
  }
}
