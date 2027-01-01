/**
 * Export a set video with the velocity card burned in, then put it in the
 * gallery. Runs outside any screen, so leaving the video screen (or the camera
 * handing over to it) doesn't cut it short; progress is in velocityStore.exports.
 */
import { File, Paths } from 'expo-file-system';

import { burnVelocity, canBurn } from '../../modules/velo-burn';
import { burnFileName, burnReps } from './burn';
import { velocityStore, type ExportStatus } from './state';
import { saveToGalleryResult } from './videoFiles';

export { canBurn };

const setStatus = (setId: string, status: ExportStatus) =>
  velocityStore.set((s) => ({ exports: { ...s.exports, [setId]: status } }));

/** Whether this set's video has reps to burn in. */
export function hasBurnableReps(setId: string): boolean {
  return burnReps(velocityStore.get().reps[setId] ?? []).length > 0;
}

/**
 * Exports the set's video with its reps drawn in. Resolves with the new file's
 * status; never rejects. One export per set at a time.
 */
export async function exportWithData(
  setId: string,
  info: { exercise: string; load: string },
): Promise<ExportStatus> {
  const s = velocityStore.get();
  const running = s.exports[setId];
  if (running?.state === 'running') return running;
  const video = s.videos[setId];
  const marks = burnReps(s.reps[setId] ?? []);
  if (!canBurn || !video || marks.length === 0) {
    const status: ExportStatus = { state: 'failed', message: 'This video has no reps to add.' };
    setStatus(setId, status);
    return status;
  }
  setStatus(setId, { state: 'running' });
  let status: ExportStatus;
  try {
    const out = new File(Paths.cache, burnFileName());
    const uri = await burnVelocity(video.uri, out.uri, { exercise: info.exercise, load: info.load, reps: marks });
    const g = await saveToGalleryResult(uri);
    status = g.ok ? { state: 'done', uri, inGallery: true } : { state: 'done', uri, inGallery: false, galleryError: g.message };
  } catch (e) {
    status = { state: 'failed', message: e instanceof Error ? e.message : String(e) };
  }
  setStatus(setId, status);
  return status;
}
