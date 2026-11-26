package expo.modules.overlay

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.media.MediaMetadataRetriever
import android.os.Build
import androidx.exifinterface.media.ExifInterface
import java.io.File
import java.io.FileOutputStream

/** Local-only media helpers: metadata + small cached JPEG thumbnails. */
object MediaInfo {

  data class Info(val width: Int, val height: Int, val durationMs: Long)

  private const val THUMB_PX = 360

  fun read(file: File, isVideo: Boolean): Info =
    try {
      if (isVideo) readVideo(file) else readImage(file)
    } catch (_: Exception) {
      Info(0, 0, 0)
    }

  private fun readImage(file: File): Info {
    val opts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeFile(file.absolutePath, opts)
    var w = opts.outWidth
    var h = opts.outHeight
    val rotation = exifRotation(file)
    if (rotation == 90 || rotation == 270) { val t = w; w = h; h = t }
    return Info(maxOf(w, 0), maxOf(h, 0), 0)
  }

  private fun readVideo(file: File): Info {
    val r = MediaMetadataRetriever()
    try {
      r.setDataSource(file.absolutePath)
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

  fun thumbFile(context: Context, source: File): File {
    val dir = File(context.cacheDir, "thumbs").apply { mkdirs() }
    return File(dir, source.name.substringBeforeLast('.') + "_" + source.length() + ".jpg")
  }

  /** Returns a cached thumbnail, generating it on first use. Null on failure. */
  fun thumbnail(context: Context, source: File, isVideo: Boolean): File? {
    val out = thumbFile(context, source)
    if (out.exists() && out.length() > 0) return out
    return try {
      val bmp = (if (isVideo) videoFrame(source) else imageThumb(source)) ?: return null
      FileOutputStream(out).use { bmp.compress(Bitmap.CompressFormat.JPEG, 80, it) }
      bmp.recycle()
      out
    } catch (_: Exception) {
      out.delete()
      null
    }
  }

  private fun imageThumb(file: File): Bitmap? {
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeFile(file.absolutePath, bounds)
    if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null

    var sample = 1
    while (minOf(bounds.outWidth, bounds.outHeight) / (sample * 2) >= THUMB_PX) sample *= 2

    val decoded = BitmapFactory.decodeFile(
      file.absolutePath,
      BitmapFactory.Options().apply { inSampleSize = sample }
    ) ?: return null

    val rotation = exifRotation(file)
    if (rotation == 0) return decoded
    val m = Matrix().apply { postRotate(rotation.toFloat()) }
    val rotated = Bitmap.createBitmap(decoded, 0, 0, decoded.width, decoded.height, m, true)
    if (rotated != decoded) decoded.recycle()
    return rotated
  }

  private fun videoFrame(file: File): Bitmap? {
    val r = MediaMetadataRetriever()
    try {
      r.setDataSource(file.absolutePath)
      return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
        r.getScaledFrameAtTime(500_000, MediaMetadataRetriever.OPTION_CLOSEST_SYNC, THUMB_PX * 2, THUMB_PX * 2)
      } else {
        r.getFrameAtTime(500_000, MediaMetadataRetriever.OPTION_CLOSEST_SYNC)
      }
    } finally {
      r.release()
    }
  }

  private fun exifRotation(file: File): Int =
    try {
      when (ExifInterface(file.absolutePath).getAttributeInt(
        ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL
      )) {
        ExifInterface.ORIENTATION_ROTATE_90 -> 90
        ExifInterface.ORIENTATION_ROTATE_180 -> 180
        ExifInterface.ORIENTATION_ROTATE_270 -> 270
        else -> 0
      }
    } catch (_: Exception) {
      0
    }
}
