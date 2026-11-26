package expo.modules.overlay

import android.Manifest
import android.content.ContentValues
import android.content.Context
import android.content.pm.PackageManager
import android.media.MediaScannerConnection
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import androidx.core.content.ContextCompat
import java.io.File

/**
 * Public, shared storage — visible in the phone's Gallery and File manager:
 *   Pictures/DotRecorder   (photos)
 *   Movies/DotRecorder     (videos)
 *
 * Android 10+ : written through MediaStore (no storage permission needed).
 * Android 9-  : written as plain files + media scan (WRITE_EXTERNAL_STORAGE).
 */
object MediaPaths {

  const val FOLDER = "DotRecorder"
  private val lock = Any()

  data class Entry(
    val uri: Uri,
    val name: String,
    val size: Long,
    val modified: Long, // epoch millis
    val path: String
  )

  val useMediaStore: Boolean get() = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q

  fun relativePath(isVideo: Boolean): String =
    (if (isVideo) Environment.DIRECTORY_MOVIES else Environment.DIRECTORY_PICTURES) + "/" + FOLDER

  fun collection(isVideo: Boolean): Uri =
    if (useMediaStore) {
      if (isVideo) MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
      else MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
    } else {
      if (isVideo) MediaStore.Video.Media.EXTERNAL_CONTENT_URI
      else MediaStore.Images.Media.EXTERNAL_CONTENT_URI
    }

  fun mime(isVideo: Boolean) = if (isVideo) "video/mp4" else "image/jpeg"

  /** ContentValues for a new MediaStore item (Android 10+). */
  fun newValues(name: String, isVideo: Boolean): ContentValues = ContentValues().apply {
    put(MediaStore.MediaColumns.DISPLAY_NAME, name)
    put(MediaStore.MediaColumns.MIME_TYPE, mime(isVideo))
    put(MediaStore.MediaColumns.RELATIVE_PATH, relativePath(isVideo))
  }

  /** Public folder as a File (Android 9 and below only). */
  @Suppress("DEPRECATION")
  fun legacyDir(isVideo: Boolean): File =
    File(
      Environment.getExternalStoragePublicDirectory(
        if (isVideo) Environment.DIRECTORY_MOVIES else Environment.DIRECTORY_PICTURES
      ),
      FOLDER
    ).apply { mkdirs() }

  fun canWriteLegacy(context: Context): Boolean =
    useMediaStore || ContextCompat.checkSelfPermission(
      context, Manifest.permission.WRITE_EXTERNAL_STORAGE
    ) == PackageManager.PERMISSION_GRANTED

  fun scan(context: Context, file: File) {
    MediaScannerConnection.scanFile(context, arrayOf(file.absolutePath), null, null)
  }

  /** Old app-private location used by earlier versions (migrated once). */
  private fun privateDir(context: Context, isVideo: Boolean): File? =
    context.getExternalFilesDir(
      if (isVideo) Environment.DIRECTORY_MOVIES else Environment.DIRECTORY_PICTURES
    )?.let { File(it, FOLDER) }

  // ── Listing ────────────────────────────────────────────────────────────

  fun list(context: Context, isVideo: Boolean): List<Entry> = synchronized(lock) {
    val entries = if (useMediaStore) queryMediaStore(context, isVideo) else listLegacy(isVideo)
    entries.sortedByDescending { it.modified }
  }

  private fun queryMediaStore(context: Context, isVideo: Boolean): List<Entry> {
    val coll = collection(isVideo)
    val projection = arrayOf(
      MediaStore.MediaColumns._ID,
      MediaStore.MediaColumns.DISPLAY_NAME,
      MediaStore.MediaColumns.SIZE,
      MediaStore.MediaColumns.DATE_MODIFIED,
      MediaStore.MediaColumns.DATE_TAKEN,
      MediaStore.MediaColumns.RELATIVE_PATH,
      MediaStore.MediaColumns.DATA
    )
    val out = mutableListOf<Entry>()
    context.contentResolver.query(
      coll,
      projection,
      "${MediaStore.MediaColumns.RELATIVE_PATH} LIKE ?",
      arrayOf(relativePath(isVideo) + "/%"),
      null
    )?.use { c ->
      val iId = c.getColumnIndexOrThrow(MediaStore.MediaColumns._ID)
      val iName = c.getColumnIndexOrThrow(MediaStore.MediaColumns.DISPLAY_NAME)
      val iSize = c.getColumnIndexOrThrow(MediaStore.MediaColumns.SIZE)
      val iMod = c.getColumnIndexOrThrow(MediaStore.MediaColumns.DATE_MODIFIED)
      val iTaken = c.getColumnIndexOrThrow(MediaStore.MediaColumns.DATE_TAKEN)
      val iRel = c.getColumnIndexOrThrow(MediaStore.MediaColumns.RELATIVE_PATH)
      val iData = c.getColumnIndexOrThrow(MediaStore.MediaColumns.DATA)
      while (c.moveToNext()) {
        val size = c.getLong(iSize)
        if (size <= 0) continue
        val name = c.getString(iName) ?: continue
        val taken = c.getLong(iTaken)
        val modified = if (taken > 0) taken else c.getLong(iMod) * 1000
        val path = c.getString(iData)
          ?: (Environment.getExternalStorageDirectory().absolutePath + "/" + (c.getString(iRel) ?: "") + name)
        out += Entry(
          uri = Uri.withAppendedPath(coll, c.getLong(iId).toString()),
          name = name,
          size = size,
          modified = modified,
          path = path
        )
      }
    }
    return out
  }

  private fun listLegacy(isVideo: Boolean): List<Entry> =
    (legacyDir(isVideo).listFiles()?.filter { it.isFile && it.length() > 0 } ?: emptyList())
      .map { Entry(Uri.fromFile(it), it.name, it.length(), it.lastModified(), it.absolutePath) }

  // ── Delete ─────────────────────────────────────────────────────────────

  /** Permanently deletes one of this app's captures. */
  fun delete(context: Context, uriString: String): Entry? = synchronized(lock) {
    val uri = Uri.parse(uriString)
    val entry = (list(context, false) + list(context, true)).firstOrNull { it.uri == uri }
      ?: return@synchronized null
    val ok = try {
      if (uri.scheme == "content") {
        context.contentResolver.delete(uri, null, null) > 0
      } else {
        val f = File(entry.path)
        val deleted = f.delete() || !f.exists()
        if (deleted) scan(context, f)
        deleted
      }
    } catch (_: SecurityException) {
      false
    }
    if (ok) entry else null
  }

  // ── One-time migration from the old private folder ─────────────────────

  fun migratePrivateFiles(context: Context) = synchronized(lock) {
    if (!canWriteLegacy(context)) return@synchronized
    for (isVideo in listOf(false, true)) {
      val dir = privateDir(context, isVideo) ?: continue
      val files = dir.listFiles()?.filter { it.isFile } ?: continue
      for (f in files.sortedBy { it.lastModified() }) {
        if (f.length() == 0L) { f.delete(); continue }
        try {
          if (copyToPublic(context, f, isVideo)) f.delete()
        } catch (_: Exception) {
          // keep the private copy and retry next launch
        }
      }
    }
  }

  private fun copyToPublic(context: Context, src: File, isVideo: Boolean): Boolean {
    if (useMediaStore) {
      val resolver = context.contentResolver
      val values = newValues(src.name, isVideo).apply {
        put(MediaStore.MediaColumns.IS_PENDING, 1)
        put(MediaStore.MediaColumns.DATE_TAKEN, src.lastModified())
      }
      val uri = resolver.insert(collection(isVideo), values) ?: return false
      return try {
        resolver.openOutputStream(uri)!!.use { out -> src.inputStream().use { it.copyTo(out) } }
        resolver.update(uri, ContentValues().apply { put(MediaStore.MediaColumns.IS_PENDING, 0) }, null, null)
        true
      } catch (e: Exception) {
        resolver.delete(uri, null, null)
        false
      }
    } else {
      var dest = File(legacyDir(isVideo), src.name)
      if (dest.exists()) dest = File(legacyDir(isVideo), "${src.nameWithoutExtension}_1.${src.extension}")
      src.copyTo(dest, overwrite = false)
      dest.setLastModified(src.lastModified())
      scan(context, dest)
      return true
    }
  }
}
