/**
 * Spoken callouts during a set: each rep's mean velocity, and "stop" when the
 * velocity stop fires. What to say is decided here (pure, tested); speaking
 * happens in speak.ts.
 */
import { isValidRep, type VelocityRep, type VelocityStop } from './logic.ts';

/** Off; only the velocity-stop warning; or every rep plus the warning. */
export type VoiceMode = 'off' | 'stop' | 'reps';

export const VOICE_MODES: readonly VoiceMode[] = ['off', 'stop', 'reps'];

export const parseVoiceMode = (v: string | null): VoiceMode => (v === 'stop' || v === 'reps' ? v : 'off');

/** "0.72": text-to-speech reads it as "zero point seven two". */
export const repPhrase = (meanVelocity: number): string => meanVelocity.toFixed(2);

/** The warning, short enough to hear mid-set. */
export function stopPhrase(reps: readonly VelocityRep[], cfg: VelocityStop): string {
  const kept = reps.filter(isValidRep);
  const last = kept[kept.length - 1]?.meanVelocity ?? 0;
  if (cfg.mode === 'floor') return `Stop. Under ${cfg.floor.toFixed(2)}.`;
  const best = kept.length ? Math.max(...kept.map((r) => r.meanVelocity)) : 0;
  const loss = best > 0 ? Math.round(((best - last) / best) * 100) : 0;
  return `Stop. ${loss} percent slower.`;
}

/**
 * What to say once a rep has landed, or null for silence. `stopped` is true
 * when this rep is the one that fired the velocity stop. A misread rep gets no
 * callout of its own.
 */
export function callout(
  mode: VoiceMode,
  reps: readonly VelocityRep[],
  stopped: boolean,
  cfg: VelocityStop,
): string | null {
  if (mode === 'off') return null;
  const last = reps[reps.length - 1];
  const parts: string[] = [];
  if (mode === 'reps' && last && isValidRep(last)) parts.push(`${repPhrase(last.meanVelocity)}.`);
  if (stopped) parts.push(stopPhrase(reps, cfg));
  return parts.length ? parts.join(' ') : null;
}
