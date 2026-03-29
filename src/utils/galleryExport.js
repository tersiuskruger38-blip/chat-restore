import * as MediaLibrary from 'expo-media-library';

/**
 * Save image/video messages to the device gallery so Google Photos can back them up.
 *
 * @param {Array} mediaMessages - messages with mediaPath and mediaType fields
 * @param {string} contactName - used for the album name
 * @param {function} onProgress - called with ({ current, total }) on each file
 * @returns {{ saved: number, failed: number, skipped: number, errors: string[] }}
 */
export async function saveMediaToGallery(mediaMessages, contactName, onProgress) {
  const result = { saved: 0, failed: 0, skipped: 0, errors: [] };

  const { status } = await MediaLibrary.requestPermissionsAsync();
  if (status !== 'granted') {
    result.errors.push('Gallery permission denied');
    return result;
  }

  const galleryTypes = new Set(['image', 'video']);
  const eligible = mediaMessages.filter(m => m.mediaPath && galleryTypes.has(m.mediaType));
  if (eligible.length === 0) return result;

  const albumName = `ChatRestore - ${contactName}`;

  // Check if album already exists and get existing assets to avoid duplicates
  let album = await MediaLibrary.getAlbumAsync(albumName);
  const existingFilenames = new Set();
  if (album) {
    try {
      const existing = await MediaLibrary.getAssetsAsync({ album, first: 10000 });
      for (const asset of existing.assets) {
        existingFilenames.add(asset.filename);
      }
    } catch {
      // If we can't read existing assets, proceed without dedup
    }
  }

  for (let i = 0; i < eligible.length; i++) {
    try {
      const mediaPath = eligible[i].mediaPath;
      // Extract filename for dedup check
      const filename = mediaPath.split('/').pop();
      if (existingFilenames.has(filename)) {
        result.skipped++;
        if (onProgress) onProgress({ current: i + 1, total: eligible.length });
        continue;
      }

      const uri = mediaPath.startsWith('file://') ? mediaPath : 'file://' + mediaPath;
      const asset = await MediaLibrary.createAssetAsync(uri);

      if (!album) {
        // First asset: create the album (copy=true keeps asset in DCIM so Google Photos sees it)
        album = await MediaLibrary.createAlbumAsync(albumName, asset, true);
      } else {
        // Add to existing album (copy=true for Google Photos visibility)
        await MediaLibrary.addAssetsToAlbumAsync([asset], album, true);
      }

      result.saved++;
    } catch (err) {
      console.warn(`[GalleryExport] Failed to save ${eligible[i].mediaPath}:`, err.message);
      result.failed++;
      result.errors.push(`${eligible[i].mediaPath}: ${err.message}`);
    }

    if (onProgress) {
      onProgress({ current: i + 1, total: eligible.length });
    }
  }

  return result;
}
