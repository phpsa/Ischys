/**
 * VeloTrack fork: a bar weight per exercise (log 25 kg, axle 10 kg, EZ curl
 * 10 kg, a strongman log that weighs 88 kg empty…). Stored on this device in
 * kilograms, keyed by catalog exercise id. Exercises without one use the gym
 * bar from Bar & plates.
 */
import { Storage } from 'expo-sqlite/kv-store';

import type { BarSetup } from '../domain/plateMath';
import { setupUnit } from '../domain/plateMath';
import { toDisplay } from '../domain/units';

const key = (id: string) => `fork.bar.${id}`;

export function getExerciseBarKg(exerciseId: string | null | undefined): number | null {
  if (!exerciseId) return null;
  try {
    const v = Number(Storage.getItemSync(key(exerciseId)));
    return Number.isFinite(v) && v > 0 ? v : null;
  } catch {
    return null;
  }
}

export function setExerciseBarKg(exerciseId: string, kg: number | null): void {
  try {
    if (kg == null) Storage.removeItemSync(key(exerciseId));
    else Storage.setItemSync(key(exerciseId), String(kg));
  } catch {
    // not saved
  }
}

/** The gym setup with this exercise's own bar, in the rack's unit. */
export function setupForExercise(setup: BarSetup, exerciseId: string | null | undefined): BarSetup {
  const kg = getExerciseBarKg(exerciseId);
  if (kg == null) return setup;
  const unit = setupUnit(setup);
  const bar = unit === 'kg' ? kg : (toDisplay(kg, unit) ?? kg);
  return { ...setup, barKg: bar };
}
