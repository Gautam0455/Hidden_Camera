package expo.modules.overlay

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.StatFs
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File

class OverlayModule : Module() {

  override fun definition() = ModuleDefinition {
    Name("Overlay")

    // Emitted to JS so the HomeScreen can mirror dot state / count captures.
    Events("onStatusChange", "onCapture")

    OnCreate {
      // Hand the service a way to push events back up to JS.
      OverlayService.eventSink = { name, body -> sendEvent(name, body) }
    }

    OnDestroy {
      OverlayService.eventSink = null
    }

    Function("canDrawOverlays") {
      val context = appContext.reactContext ?: return@Function false
      Settings.canDrawOverlays(context)
    }

    Function("requestOverlayPermission") {
      val context = appContext.reactContext ?: return@Function null
      val intent = Intent(
        Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
        Uri.parse("package:${context.packageName}")
      ).apply { addFlags(Intent.FLAG_ACTIVITY_NEW_TASK) }
      context.startActivity(intent)
    }

    Function("startOverlay") {
      val context = appContext.reactContext ?: return@Function null
      val intent = Intent(context, OverlayService::class.java)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        context.startForegroundService(intent)
      } else {
        context.startService(intent)
      }
    }

    Function("stopOverlay") {
      val context = appContext.reactContext ?: return@Function null
      context.stopService(Intent(context, OverlayService::class.java))
    }

    Function("isRunning") {
      OverlayService.isRunning
    }

    Function("getStats") {
      val context = appContext.reactContext
        ?: return@Function mapOf(
          "photos" to 0, "videos" to 0,
          "usedBytes" to 0.0, "totalBytes" to 0.0, "freeBytes" to 0.0
        )

      val photosDir = MediaPaths.photosDir(context)
      val videosDir = MediaPaths.videosDir(context)

      val photoFiles = photosDir.listFiles()?.filter { it.isFile } ?: emptyList()
      val videoFiles = videosDir.listFiles()?.filter { it.isFile } ?: emptyList()
      val used = (photoFiles + videoFiles).sumOf { it.length() }

      val stat = StatFs(context.filesDir.absolutePath)
      val total = stat.blockCountLong * stat.blockSizeLong
      val free = stat.availableBlocksLong * stat.blockSizeLong

      mapOf(
        "photos" to photoFiles.size,
        "videos" to videoFiles.size,
        "usedBytes" to used.toDouble(),
        "totalBytes" to total.toDouble(),
        "freeBytes" to free.toDouble()
      )
    }

    Function("listMedia") { type: String ->
      val context = appContext.reactContext ?: return@Function emptyList<Map<String, Any>>()
      val dir = if (type == "video") MediaPaths.videosDir(context) else MediaPaths.photosDir(context)
      val files = dir.listFiles()?.filter { it.isFile } ?: emptyList<File>()
      files
        .sortedByDescending { it.lastModified() }
        .map { f ->
          mapOf(
            "name" to f.name,
            "type" to type,
            "uri" to Uri.fromFile(f).toString(),
            "size" to f.length().toDouble(),
            "modified" to f.lastModified().toDouble()
          )
        }
    }
  }
}
