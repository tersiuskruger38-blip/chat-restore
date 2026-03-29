package expo.modules.shareintentreceiver

import android.content.Intent
import android.net.Uri
import android.provider.OpenableColumns
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.BufferedInputStream
import java.io.BufferedOutputStream
import java.io.File
import java.io.FileOutputStream

class ShareIntentReceiverModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("ShareIntentReceiver")

    Events("onShareIntent")

    AsyncFunction("getSharedFile") {
      val activity = appContext.currentActivity ?: return@AsyncFunction null
      val intent = activity.intent ?: return@AsyncFunction null

      if (intent.action != Intent.ACTION_SEND) return@AsyncFunction null

      val uri = intent.getParcelableExtra<Uri>(Intent.EXTRA_STREAM)
        ?: return@AsyncFunction null

      processUri(uri, intent.type)
    }

    Function("clearIntent") {
      val activity = appContext.currentActivity ?: return@Function null
      activity.intent = Intent(Intent.ACTION_MAIN)
      null
    }

    OnNewIntent { intent ->
      if (intent.action != Intent.ACTION_SEND) return@OnNewIntent

      val uri = intent.getParcelableExtra<Uri>(Intent.EXTRA_STREAM)
        ?: return@OnNewIntent

      // Update the activity intent so getSharedFile can read it too
      appContext.currentActivity?.intent = intent

      val result = processUri(uri, intent.type)
      if (result != null) {
        sendEvent("onShareIntent", result)
      }
    }
  }

  private fun processUri(uri: Uri, mimeType: String?): Map<String, Any?>? {
    val context = appContext.reactContext ?: return null
    val contentResolver = context.contentResolver

    // Resolve file name
    var fileName = "shared_file"
    var fileSize: Long = 0
    contentResolver.query(uri, null, null, null, null)?.use { cursor ->
      if (cursor.moveToFirst()) {
        val nameIndex = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
        if (nameIndex >= 0) {
          fileName = cursor.getString(nameIndex) ?: fileName
        }
        val sizeIndex = cursor.getColumnIndex(OpenableColumns.SIZE)
        if (sizeIndex >= 0) {
          fileSize = cursor.getLong(sizeIndex)
        }
      }
    }

    // Copy to cache for stable access
    val cacheDir = File(context.cacheDir, "share-intent")
    cacheDir.mkdirs()
    val destFile = File(cacheDir, fileName)

    contentResolver.openInputStream(uri)?.use { input ->
      BufferedInputStream(input, 65536).use { bis ->
        FileOutputStream(destFile).use { fos ->
          BufferedOutputStream(fos, 65536).use { bos ->
            val buffer = ByteArray(65536)
            var bytesRead: Int
            while (bis.read(buffer).also { bytesRead = it } != -1) {
              bos.write(buffer, 0, bytesRead)
            }
          }
        }
      }
    } ?: return null

    return mapOf(
      "uri" to destFile.absolutePath,
      "fileName" to fileName,
      "mimeType" to (mimeType ?: "application/octet-stream"),
      "fileSize" to fileSize
    )
  }
}
