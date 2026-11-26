package expo.modules.overlay

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.StatFs
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class OverlayModule : Module() {

  override fun definition() = ModuleDefinition {
    Name("Overlay")

    // Emitted to JS so the HomeScreen can mirror dot state / count captures.
    Events("onStatusChange", "onCapture")

    OnCreate {
      // Hand the service a way to push events back up to JS.
      OverlayService.eventSink = { name, body -> sendEvent(name, body) }
      // Move captures saved by older versions (app-private folder) into the
      // public Pictures/Movies folders so they show in Gallery/File manager.
      appContext.reactContext?.applicationContext?.let { ctx ->
        Thread { try { MediaPaths.migratePrivateFiles(ctx) } catch (_: Exception) {} }.start()
      }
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

      val photoFiles = try { MediaPaths.list(context, false) } catch (_: Exception) { emptyList() }
      val videoFiles = try { MediaPaths.list(context, true) } catch (_: Exception) { emptyList() }
      val used = (photoFiles + videoFiles).sumOf { it.size }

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
      MediaPaths.migratePrivateFiles(context)

      MediaPaths.list(context, isVideo)
        .map { e ->
          val info = MediaInfo.read(context, e.uri, isVideo)
          val thumb = MediaInfo.thumbnail(context, e, isVideo)
          mapOf(
            "name" to e.name,
            "type" to if (isVideo) "video" else "photo",
            "uri" to e.uri.toString(),
            "path" to e.path,
            "thumbUri" to thumb?.let { Uri.fromFile(it).toString() },
            "size" to e.size.toDouble(),
            "modified" to e.modified.toDouble(),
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
      val deleted = MediaPaths.delete(context, uri) ?: return@AsyncFunction false
      MediaInfo.thumbFile(context, deleted.name, deleted.size).delete()
      true
    }
  }
}
