package expo.modules.overlay

import android.Manifest
import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.VibrationEffect
import android.os.Vibrator
import android.util.TypedValue
import android.view.GestureDetector
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageCapture
import androidx.camera.core.ImageCaptureException
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.video.FileOutputOptions
import androidx.camera.video.MediaStoreOutputOptions
import androidx.camera.video.PendingRecording
import androidx.camera.video.Quality
import androidx.camera.video.QualitySelector
import androidx.camera.video.Recorder
import androidx.camera.video.Recording
import androidx.camera.video.VideoCapture
import androidx.camera.video.VideoRecordEvent
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import androidx.lifecycle.LifecycleService
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class OverlayService : LifecycleService() {

  companion object {
    @JvmStatic
    var isRunning: Boolean = false
      private set

    // Bridge back to JS. Set by OverlayModule while the RN context is alive.
    @JvmStatic
    var eventSink: ((String, Map<String, Any?>) -> Unit)? = null

    private const val CHANNEL_ID = "dot_recorder_overlay"
    private const val NOTIFICATION_ID = 7312
  }

  private lateinit var windowManager: WindowManager
  private var dotView: View? = null
  private lateinit var layoutParams: WindowManager.LayoutParams

  private var imageCapture: ImageCapture? = null
  private var videoCapture: VideoCapture<Recorder>? = null
  private var activeRecording: Recording? = null
  private var isRecording = false

  private val main = Handler(Looper.getMainLooper())

  // ── Lifecycle ────────────────────────────────────────────────────────────
  override fun onCreate() {
    super.onCreate()
    isRunning = true
    windowManager = getSystemService(Context.WINDOW_SERVICE) as WindowManager

    startAsForeground()
    addDot()
    startCamera()

    emitStatus()
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    super.onStartCommand(intent, flags, startId)
    return START_STICKY
  }

  override fun onDestroy() {
    try {
      activeRecording?.stop()
      activeRecording = null
    } catch (_: Exception) {}
    try {
      ProcessCameraProvider.getInstance(this).get().unbindAll()
    } catch (_: Exception) {}
    removeDot()
    isRunning = false
    isRecording = false
    emitStatus()
    super.onDestroy()
  }

  // ── Foreground notification ────────────────────────────────────────────────
  private fun startAsForeground() {
    val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val channel = NotificationChannel(
        CHANNEL_ID,
        "Dot Recorder",
        NotificationManager.IMPORTANCE_LOW
      ).apply { description = "Floating dot recorder is running" }
      nm.createNotificationChannel(channel)
    }

    val launch = packageManager.getLaunchIntentForPackage(packageName)
    val pending = PendingIntent.getActivity(
      this, 0, launch,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    val notification: Notification = NotificationCompat.Builder(this, CHANNEL_ID)
      .setContentTitle("Dot Recorder")
      .setContentText("Tap the dot to shoot")
      .setSmallIcon(android.R.drawable.ic_menu_camera)
      .setContentIntent(pending)
      .setOngoing(true)
      .setPriority(NotificationCompat.PRIORITY_LOW)
      .build()

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      var type = ServiceInfo.FOREGROUND_SERVICE_TYPE_CAMERA
      if (hasPermission(Manifest.permission.RECORD_AUDIO)) {
        type = type or ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
      }
      startForeground(NOTIFICATION_ID, notification, type)
    } else {
      startForeground(NOTIFICATION_ID, notification)
    }
  }

  // ── Floating dot ────────────────────────────────────────────────────────────
  @SuppressLint("ClickableViewAccessibility")
  private fun addDot() {
    val sizePx = dp(36f)
    val view = View(this)
    view.background = dotDrawable(recording = false)

    val type =
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O)
        WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
      else
        @Suppress("DEPRECATION") WindowManager.LayoutParams.TYPE_PHONE

    layoutParams = WindowManager.LayoutParams(
      sizePx, sizePx, type,
      WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
        WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
      PixelFormat.TRANSLUCENT
    ).apply {
      gravity = Gravity.TOP or Gravity.START
      x = resources.displayMetrics.widthPixels - sizePx - dp(12f)
      y = dp(160f)
    }

    val gestureDetector = GestureDetector(this, object : GestureDetector.SimpleOnGestureListener() {
      override fun onSingleTapConfirmed(e: MotionEvent): Boolean {
        takePhoto()
        return true
      }

      override fun onDoubleTap(e: MotionEvent): Boolean {
        toggleVideo()
        return true
      }
    })

    var initX = 0
    var initY = 0
    var touchX = 0f
    var touchY = 0f

    view.setOnTouchListener { v, event ->
      when (event.action) {
        MotionEvent.ACTION_DOWN -> {
          initX = layoutParams.x
          initY = layoutParams.y
          touchX = event.rawX
          touchY = event.rawY
        }
        MotionEvent.ACTION_MOVE -> {
          layoutParams.x = initX + (event.rawX - touchX).toInt()
          layoutParams.y = initY + (event.rawY - touchY).toInt()
          try {
            windowManager.updateViewLayout(v, layoutParams)
          } catch (_: Exception) {}
        }
      }
      // Let the gesture detector resolve taps; drags are absorbed above.
      gestureDetector.onTouchEvent(event)
      true
    }

    dotView = view
    try {
      windowManager.addView(view, layoutParams)
    } catch (_: Exception) {
      // Overlay permission missing — service keeps running but no dot shows.
    }
  }

  private fun removeDot() {
    dotView?.let {
      try { windowManager.removeView(it) } catch (_: Exception) {}
    }
    dotView = null
  }

  private fun dotDrawable(recording: Boolean): GradientDrawable {
    // Cyan idle / amber recording, translucent fill + solid stroke — matches design.
    val stroke = if (recording) Color.parseColor("#FF8C42") else Color.parseColor("#00C8FF")
    val fill = if (recording) Color.parseColor("#59FF8C42") else Color.parseColor("#3800C8FF")
    return GradientDrawable().apply {
      shape = GradientDrawable.OVAL
      setColor(fill)
      setStroke(dp(2f), stroke)
    }
  }

  private fun setDotRecording(recording: Boolean) {
    main.post { dotView?.background = dotDrawable(recording) }
  }

  // ── Camera ────────────────────────────────────────────────────────────────
  private fun startCamera() {
    if (!hasPermission(Manifest.permission.CAMERA)) return
    val providerFuture = ProcessCameraProvider.getInstance(this)
    providerFuture.addListener({
      try {
        val provider = providerFuture.get()

        val image = ImageCapture.Builder()
          .setCaptureMode(ImageCapture.CAPTURE_MODE_MINIMIZE_LATENCY)
          .build()

        val recorder = Recorder.Builder()
          .setQualitySelector(QualitySelector.from(Quality.HD))
          .build()
        val video = VideoCapture.withOutput(recorder)

        imageCapture = image
        videoCapture = video

        provider.unbindAll()
        provider.bindToLifecycle(
          this,
          CameraSelector.DEFAULT_BACK_CAMERA,
          image,
          video
        )
      } catch (_: Exception) {
        // Camera unavailable — captures will no-op.
      }
    }, ContextCompat.getMainExecutor(this))
  }

  private fun takePhoto() {
    val capture = imageCapture ?: return
    val name = "IMG_${timestamp()}.jpg"
    // Save straight into public Pictures/DotRecorder (Gallery + File manager).
    var legacyFile: File? = null
    val options = if (MediaPaths.useMediaStore) {
      ImageCapture.OutputFileOptions.Builder(
        contentResolver, MediaPaths.collection(false), MediaPaths.newValues(name, false)
      ).build()
    } else {
      if (!MediaPaths.canWriteLegacy(this)) { vibrate(120); return }
      val f = File(MediaPaths.legacyDir(false), name)
      legacyFile = f
      ImageCapture.OutputFileOptions.Builder(f).build()
    }
    capture.takePicture(
      options,
      ContextCompat.getMainExecutor(this),
      object : ImageCapture.OnImageSavedCallback {
        override fun onImageSaved(output: ImageCapture.OutputFileResults) {
          vibrate(35)
          blinkDot()
          legacyFile?.let { MediaPaths.scan(this@OverlayService, it) }
          val uri = output.savedUri ?: legacyFile?.let { android.net.Uri.fromFile(it) }
          emit("onCapture", mapOf("kind" to "photo", "uri" to uri?.toString()))
        }

        override fun onError(exc: ImageCaptureException) {
          vibrate(120)
        }
      }
    )
  }

  @SuppressLint("MissingPermission")
  private fun toggleVideo() {
    if (isRecording) {
      activeRecording?.stop()
      activeRecording = null
      return
    }
    val capture = videoCapture ?: return
    val name = "VID_${timestamp()}.mp4"
    // Save straight into public Movies/DotRecorder (Gallery + File manager).
    var legacyFile: File? = null
    var pending: PendingRecording = if (MediaPaths.useMediaStore) {
      val options = MediaStoreOutputOptions.Builder(contentResolver, MediaPaths.collection(true))
        .setContentValues(MediaPaths.newValues(name, true))
        .build()
      capture.output.prepareRecording(this, options)
    } else {
      if (!MediaPaths.canWriteLegacy(this)) { vibrate(120); return }
      val f = File(MediaPaths.legacyDir(true), name)
      legacyFile = f
      capture.output.prepareRecording(this, FileOutputOptions.Builder(f).build())
    }
    if (hasPermission(Manifest.permission.RECORD_AUDIO)) {
      pending = pending.withAudioEnabled()
    }

    activeRecording = pending.start(ContextCompat.getMainExecutor(this)) { event ->
      when (event) {
        is VideoRecordEvent.Start -> {
          isRecording = true
          setDotRecording(true)
          vibrate(60)
          emitStatus()
        }
        is VideoRecordEvent.Finalize -> {
          isRecording = false
          setDotRecording(false)
          vibrate(60)
          if (!event.hasError()) {
            legacyFile?.let { MediaPaths.scan(this, it) }
            emit("onCapture", mapOf("kind" to "video", "uri" to event.outputResults.outputUri.toString()))
          }
          emitStatus()
        }
      }
    }
  }

  private fun blinkDot() {
    dotView?.let { v ->
      main.post { v.alpha = 0.3f }
      main.postDelayed({ v.alpha = 1f }, 120)
    }
  }

  // ── Helpers ──────────────────────────────────────────────────────────────
  private fun emitStatus() {
    emit(
      "onStatusChange",
      mapOf("status" to if (isRecording) "recording" else "idle", "running" to isRunning)
    )
  }

  private fun emit(name: String, body: Map<String, Any?>) {
    try { eventSink?.invoke(name, body) } catch (_: Exception) {}
  }

  private fun hasPermission(perm: String): Boolean =
    ContextCompat.checkSelfPermission(this, perm) == PackageManager.PERMISSION_GRANTED

  private fun vibrate(ms: Long) {
    val vib = getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator ?: return
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      vib.vibrate(VibrationEffect.createOneShot(ms, VibrationEffect.DEFAULT_AMPLITUDE))
    } else {
      @Suppress("DEPRECATION") vib.vibrate(ms)
    }
  }

  private fun dp(value: Float): Int =
    TypedValue.applyDimension(
      TypedValue.COMPLEX_UNIT_DIP, value, resources.displayMetrics
    ).toInt()

  private fun timestamp(): String =
    SimpleDateFormat("yyyyMMdd_HHmmss_SSS", Locale.US).format(Date())
}
