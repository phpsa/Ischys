import { Platform, requireOptionalNativeModule } from 'expo-modules-core';

/** One rep as it appears in the video: seconds in, mean velocity, the set's loss band by then. */
export type BurnRep = { t: number; v: number; band: 'fresh' | 'working' | 'grinding' };
export type BurnSpec = { exercise: string; load: string; reps: BurnRep[] };

type VeloBurnNativeModule = {
  burn(input: string, output: string, spec: BurnSpec): Promise<string>;
};

const native = requireOptionalNativeModule<VeloBurnNativeModule>('VeloBurn');

/** True where a video can be exported with the velocity card burned in (Android builds). */
export const canBurn = Platform.OS === 'android' && !!native;

/**
 * Re-encodes `input` to `output` (an .mp4 path or file:// uri) with the velocity
 * card drawn into every frame. Resolves with the output's file:// uri.
 */
export function burnVelocity(input: string, output: string, spec: BurnSpec): Promise<string> {
  if (!canBurn || !native) return Promise.reject(new Error('Exporting with data needs the Android app.'));
  return native.burn(input, output, spec);
}
