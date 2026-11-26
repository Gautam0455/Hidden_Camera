package expo.modules.overlay

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.os.Build
import android.util.Size
import androidx.exifinterface.media.ExifInterface
import java.io.File
import java.io.FileOutputStream

/** Local-only media helpers: metadata + small cached JPEG thumbnails. */
object MediaInfo {

  data class Info(val width: Int, val height: Int, val durationMs: Long)

  private const val THUMB_PX = 360

  fun read(context: Context, uri: Uri, isVideo: Boolean): Info =
    try {
      if (isVideo) readVideo(context, uri) else readImage(context, uri)
    } catch (_: Exception) {
      Info(0, 0, 0)
    }

  private fun readImage(context: Context, uri: Uri): Info {
    val opts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    context.contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, opts) }
    var w = opts.outWidth
    var h = opts.outHeight
    val rotation = exifRotation(context, uri)
    if (rotation == 90 || rotation == 270) { val t = w; w = h; h = t }
    return Info(maxOf(w, 0), maxOf(h, 0), 0)
  }

  private fun readVideo(context: Context, uri: Uri): Info {
    val r = MediaMetadataRetriever()
    try {
      r.setDataSource(context, uri)
      val duration = r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull() ?: 0
      var w = r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH)?.toIntOrNull() ?: 0
      var h = r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT)?.toIntOrNull() ?: 0
      val rot = r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION)?.toIntOrNull() ?: 0
      if (rot == 90 || rot == 270) { val t = w; w = h; h = t }
      return Info(w, h, duration)
    } finally {
      r.release()
    }
  }

  fun thumbFile(context: Context, name: String, size: Long): File {
    val dir = File(context.cacheDir, "thumbs").apply { mkdirs() }
    return File(dir, name.substringBeforeLast('.') + "_" + size + ".jpg")
  }

  /** Returns a cached thumbnail, generating it on first use. Null on failure. */
  fun thumbnail(context: Context, entry: MediaPaths.Entry, isVideo: Boolean): File? {
    val out = thumbFile(context, entry.name, entry.size)
    if (out.exists() && out.length() > 0) return out
    return try {
      val bmp = makeThumb(context, entry.uri, isVideo) ?: return null
      FileOutputStream(out).use { bmp.compress(Bitmap.CompressFormat.JPEG, 80, it) }
      bmp.recycle()
      out
    } catch (_: Exception) {
      out.delete()
      null
    }
  }

  private fun makeThumb(context: Context, uri: Uri, isVideo: Boolean): Bitmap? {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && uri.scheme == "content") {
      try {
        return context.contentResolver.loadThumbnail(uri, Size(THUMB_PX * 2, THUMB_PX * 2), null)
      } catch (_: Exception) {
        // fall through to manual decoding
      }
    }
    return if (isVideo) videoFrame(context, uri) else imageThumb(context, uri)
  }

  private fun imageThumb(context: Context, uri: Uri): Bitmap? {
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    context.contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, bounds) }
    if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null

    var sample = 1
    while (minOf(bounds.outWidth, bounds.outHeight) / (sample * 2) >= THUMB_PX) sample *= 2

    val decoded = context.contentResolver.openInputStream(uri)?.use {
      BitmapFactory.decodeStream(it, null, BitmapFactory.Options().apply { inSampleSize = sample })
    } ?: return null

    val rotation = exifRotation(context, uri)
    if (rotation == 0) return decoded
    val m = Matrix().apply { postRotate(rotation.toFloat()) }
    val rotated = Bitmap.createBitmap(decoded, 0, 0, decoded.width, decoded.height, m, true)
    if (rotated != decoded) decoded.recycle()
    return rotated
  }

  private fun videoFrame(context: Context, uri: Uri): Bitmap? {
    val r = MediaMetadataRetriever()
    try {
      r.setDataSource(context, uri)
      return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
        r.getScaledFrameAtTime(500_000, MediaMetadataRetriever.OPTION_CLOSEST_SYNC, THUMB_PX * 2, THUMB_PX * 2)
      } else {
        r.getFrameAtTime(500_000, MediaMetadataRetriever.OPTION_CLOSEST_SYNC)
      }
    } finally {
      r.release()
    }
  }

  private fun exifRotation(context: Context, uri: Uri): Int =
    try {
      context.contentResolver.openInputStream(uri)?.use { stream ->
        when (ExifInterface(stream).getAttributeInt(
          ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL
        )) {
          ExifInterface.ORIENTATION_ROTATE_90 -> 90
          ExifInterface.ORIENTATION_ROTATE_180 -> 180
          ExifInterface.ORIENTATION_ROTATE_270 -> 270
          else -> 0
        }
      } ?: 0
    } catch (_: Exception) {
      0
    }
}
