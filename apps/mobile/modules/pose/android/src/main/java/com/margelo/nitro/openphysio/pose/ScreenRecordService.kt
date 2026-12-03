package com.margelo.nitro.openphysio.pose

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.util.Log

/**
 * Foreground service of type `mediaProjection`. Android 14+ requires one to be running before
 * MediaProjectionManager.getMediaProjection(). It only holds the notification; the recording
 * itself lives in HybridScreenRecorder. [onStarted] runs once startForeground() has returned.
 */
class ScreenRecordService : Service() {
  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(
    intent: Intent?,
    flags: Int,
    startId: Int,
  ): Int {
    val callback = onStarted
    onStarted = null
    try {
      val manager = getSystemService(NotificationManager::class.java)
      manager.createNotificationChannel(
        NotificationChannel(CHANNEL_ID, "Screen recording", NotificationManager.IMPORTANCE_LOW),
      )
      val notification =
        Notification
          .Builder(this, CHANNEL_ID)
          .setContentTitle("Recording the pose screen")
          .setSmallIcon(android.R.drawable.presence_video_online)
          .setOngoing(true)
          .build()
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION)
      } else {
        startForeground(NOTIFICATION_ID, notification)
      }
      callback?.invoke(null)
    } catch (e: Throwable) {
      Log.e(TAG, "startForeground failed", e)
      callback?.invoke(e)
      stopSelf()
    }
    return START_NOT_STICKY
  }

  companion object {
    private const val TAG = "OpenPhysioScreenRec"
    private const val CHANNEL_ID = "openphysio_screen_record"
    private const val NOTIFICATION_ID = 7410

    /** Set before startForegroundService(); called on the main thread with null or the error. */
    @Volatile var onStarted: ((Throwable?) -> Unit)? = null
  }
}
