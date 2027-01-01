/** Set videos on disk: moved out of the camera's cache into the app's documents. */
import { Directory, File, Paths } from 'expo-file-system';
import * as MediaLibrary from 'expo-media-library/legacy';
import { Platform } from 'react-native';

const dir = () => new Directory(Paths.document, 'velocity-videos');

/**
 * Moves a fresh recording into app storage and returns its new uri.
 *
 * `moveSync`, not `move`: since SDK 57 `move` is async, and reading `uri`
 * before it finished gave back the old cache path, a file that was already
 * gone (a 0-second video the gallery and the export couldn't read).
 * Throws if the recording is missing or empty.
 */
export function keepRecording(tempUri: string): string {
  const src = new File(tempUri);
  if (!src.exists || src.size === 0) throw new Error('The camera produced an empty recording.');
  const d = dir();
  if (!d.exists) d.create({ intermediates: true });
  const dest = new File(d, `set-${Date.now()}.mp4`);
  src.moveSync(dest);
  if (!dest.exists) throw new Error('The recording could not be moved into the app.');
  return dest.uri;
}

export function deleteVideoFile(uri: string): void {
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    // already gone
  }
}

/**
 * Adds a copy of the video to the phone's gallery / photo roll. The app keeps
 * its own copy (deleting one leaves the other). Same permission approach as
 * Ischys' ShareWorkoutSheet: Android asks for write access only, since the
 * read permissions are blocked in app.json.
 *
 * Android 13+ needs no permission to add to the gallery (MediaStore), so it
 * doesn't ask; older Android asks for write access.
 */
export type GallerySave = { ok: true } | { ok: false; reason: 'permission' | 'error'; message: string };

export async function saveToGalleryResult(uri: string): Promise<GallerySave> {
  if (Platform.OS === 'web') return { ok: false, reason: 'error', message: 'Not available on the web.' };
  try {
    const f = new File(uri);
    if (!f.exists || f.size === 0) return { ok: false, reason: 'error', message: 'The video file is missing or empty.' };
    const needsAsk = Platform.OS === 'ios' || (Platform.OS === 'android' && Number(Platform.Version) < 33);
    if (needsAsk) {
      const writeOnly = Platform.OS === 'android';
      const perm = await MediaLibrary.getPermissionsAsync(writeOnly);
      let granted = perm.granted;
      if (!granted && perm.canAskAgain) granted = (await MediaLibrary.requestPermissionsAsync(writeOnly)).granted;
      if (!granted) return { ok: false, reason: 'permission', message: 'Allow photo access to save set videos to your gallery.' };
    }
    await MediaLibrary.saveToLibraryAsync(uri);
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: 'error', message: e instanceof Error ? e.message : String(e) };
  }
}

/** True when the video made it into the gallery. */
export async function saveToGallery(uri: string): Promise<boolean> {
  return (await saveToGalleryResult(uri)).ok;
}
