/** Says a callout with the phone's text-to-speech voice. Never throws. */
import * as Speech from 'expo-speech';

/**
 * The latest callout wins: anything still queued is dropped first, so a fast
 * set doesn't fall behind. A stop warning is said a little slower and louder.
 */
export function say(text: string, urgent = false): void {
  try {
    void Speech.stop()
      .catch(() => {})
      .then(() => Speech.speak(text, { rate: urgent ? 0.95 : 1.1, volume: 1 }));
  } catch {
    // no voice is never a reason to break the workout
  }
}
