package expo.modules.overlay

import android.content.Context
import android.os.Environment
import java.io.File

/**
 * App-scoped storage (no extra storage permission needed on modern Android):
 *   <externalFilesDir>/Pictures/DotRecorder
 *   <externalFilesDir>/Movies/DotRecorder
 */
object MediaPaths {

  fun photosDir(context: Context): File =
    File(context.getExternalFilesDir(Environment.DIRECTORY_PICTURES), "DotRecorder").apply { mkdirs() }

  fun videosDir(context: Context): File =
    File(context.getExternalFilesDir(Environment.DIRECTORY_MOVIES), "DotRecorder").apply { mkdirs() }
}
