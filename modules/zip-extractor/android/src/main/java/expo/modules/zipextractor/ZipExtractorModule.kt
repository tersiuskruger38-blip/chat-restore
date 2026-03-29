package expo.modules.zipextractor

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.BufferedInputStream
import java.io.BufferedOutputStream
import java.io.File
import java.io.FileOutputStream
import java.util.zip.ZipFile

class ZipExtractorModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("ZipExtractor")

    Events("onZipProgress")

    AsyncFunction("listEntries") { zipPath: String ->
      val zipFile = ZipFile(zipPath)
      val entries = mutableListOf<Map<String, Any>>()
      try {
        val enumeration = zipFile.entries()
        while (enumeration.hasMoreElements()) {
          val entry = enumeration.nextElement()
          entries.add(mapOf(
            "name" to entry.name,
            "size" to entry.size,
            "compressedSize" to entry.compressedSize,
            "isDirectory" to entry.isDirectory
          ))
        }
      } finally {
        zipFile.close()
      }
      entries
    }

    AsyncFunction("extractEntry") { zipPath: String, entryName: String, destPath: String ->
      val zipFile = ZipFile(zipPath)
      try {
        val entry = zipFile.getEntry(entryName)
          ?: throw Exception("Entry not found in zip: $entryName")

        val destFile = File(destPath)
        destFile.parentFile?.mkdirs()

        val bufferSize = if (entry.size > 1_000_000) 65536 else 8192
        zipFile.getInputStream(entry).use { input ->
          BufferedInputStream(input, bufferSize).use { bis ->
            FileOutputStream(destFile).use { fos ->
              BufferedOutputStream(fos, bufferSize).use { bos ->
                val buffer = ByteArray(bufferSize)
                var bytesRead: Int
                while (bis.read(buffer).also { bytesRead = it } != -1) {
                  bos.write(buffer, 0, bytesRead)
                }
              }
            }
          }
        }
        destPath
      } finally {
        zipFile.close()
      }
    }

    AsyncFunction("extractEntries") { zipPath: String, entryNames: List<String>, destDir: String ->
      val zipFile = ZipFile(zipPath)
      val result = mutableMapOf<String, String>()
      val destDirFile = File(destDir)
      destDirFile.mkdirs()

      try {
        val total = entryNames.size
        var completed = 0

        for (entryName in entryNames) {
          val entry = zipFile.getEntry(entryName) ?: continue

          // Use just the filename (strip directory path from zip entry)
          val fileName = entryName.substringAfterLast('/')
          // Path traversal protection
          if (fileName.isEmpty() || fileName.contains("..") || fileName.contains("/") || fileName.contains("\\")) continue
          val destFile = File(destDirFile, fileName)
          // Verify resolved path stays within destination directory
          if (!destFile.canonicalPath.startsWith(destDirFile.canonicalPath)) continue

          val bufferSize = if (entry.size > 1_000_000) 65536 else 8192
          zipFile.getInputStream(entry).use { input ->
            BufferedInputStream(input, bufferSize).use { bis ->
              FileOutputStream(destFile).use { fos ->
                BufferedOutputStream(fos, bufferSize).use { bos ->
                  val buffer = ByteArray(bufferSize)
                  var bytesRead: Int
                  while (bis.read(buffer).also { bytesRead = it } != -1) {
                    bos.write(buffer, 0, bytesRead)
                  }
                }
              }
            }
          }

          result[entryName] = destFile.absolutePath
          completed++

          if (completed % 10 == 0 || completed == total) {
            sendEvent("onZipProgress", mapOf(
              "completed" to completed,
              "total" to total,
              "currentFile" to fileName
            ))
          }
        }
      } finally {
        zipFile.close()
      }
      result
    }
  }
}
