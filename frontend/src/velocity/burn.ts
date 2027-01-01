/**
 * What the burned-in velocity card shows, rep by rep: the same numbers the app
 * draws over playback. Pure, so it is tested without the native module.
 */
import { isValidRep, lossBand, summarize, type LossBand, type VelocityRep } from './logic.ts';

export type BurnRep = { t: number; v: number; band: LossBand };

/**
 * Reps recorded with the video, in the order they appear. Reps left out (or
 * misread) don't show, and reps logged before recording began have no place in
 * the video. Each carries the set's loss band as it stood once that rep landed,
 * which colours the big number.
 */
export function burnReps(reps: readonly VelocityRep[]): BurnRep[] {
  const kept = reps
    .filter((r) => isValidRep(r) && r.videoTime !== undefined)
    .sort((a, b) => (a.videoTime ?? 0) - (b.videoTime ?? 0));
  return kept.map((r, i) => ({
    t: Math.max(0, r.videoTime ?? 0),
    v: Math.round(r.meanVelocity * 100) / 100,
    band: lossBand(summarize(kept.slice(0, i + 1))?.lossPct ?? null),
  }));
}

/** File name for the exported copy, e.g. "set-with-data-1767225600000.mp4". */
export const burnFileName = (now = Date.now()) => `set-with-data-${now}.mp4`;
