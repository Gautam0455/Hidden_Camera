package expo.modules.overlay

import android.content.Context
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

      val photoFiles = MediaPaths.photosDir(context).listFiles()?.filter { it.isFile } ?: emptyList()
      val videoFiles = MediaPaths.videosDir(context).listFiles()?.filter { it.isFile } ?: emptyList()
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

    // Lists saved media of one type, newest first, with size / resolution /
    // duration and a small cached thumbnail (full-size camera JPEGs are too
    // big to render reliably in a grid). Runs off the JS thread.
    AsyncFunction("listMedia") { type: String ->
      val context = appContext.reactContext ?: return@AsyncFunction emptyList<Map<String, Any?>>()
      val isVideo = type == "video"
      val dir = if (isVideo) MediaPaths.videosDir(context) else MediaPaths.photosDir(context)
      val files = dir.listFiles()?.filter { it.isFile && it.length() > 0 } ?: emptyList<File>()

      files
        .sortedByDescending { it.lastModified() }
        .map { f ->
          val info = MediaInfo.read(f, isVideo)
          val thumb = MediaInfo.thumbnail(context, f, isVideo)
          mapOf(
            "name" to f.name,
            "type" to if (isVideo) "video" else "photo",
            "uri" to Uri.fromFile(f).toString(),
            "path" to f.absolutePath,
            "thumbUri" to thumb?.let { Uri.fromFile(it).toString() },
            "size" to f.length().toDouble(),
            "modified" to f.lastModified().toDouble(),
            "width" to info.width,
            "height" to info.height,
            "durationMs" to info.durationMs.toDouble()
          )
        }
    }

    // Permanently deletes a capture (and its cached thumbnail). Only files
    // inside this app's own media folders can be deleted.
    AsyncFunction("deleteMedia") { uri: String ->
      val context = appContext.reactContext ?: return@AsyncFunction false
      val path = Uri.parse(uri).path ?: return@AsyncFunction false
      val file = File(path).canonicalFile
      if (!isInsideMediaDirs(context, file)) return@AsyncFunction false

      MediaInfo.thumbFile(context, file).delete()
      file.delete() || !file.exists()
    }
  }

  private fun isInsideMediaDirs(context: Context, file: File): Boolean {
    val allowed = listOf(MediaPaths.photosDir(context), MediaPaths.videosDir(context))
      .map { it.canonicalPath + File.separator }
    return allowed.any { file.path.startsWith(it) }
  }
}
