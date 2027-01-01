/**
 * VeloTrack fork: US Navy circumference body-fat estimate (Hodgdon & Beckett),
 * in centimetres.
 *
 *   men:   495 / (1.0324 − 0.19077·log10(waist − neck) + 0.15456·log10(height)) − 450
 *   women: 495 / (1.29579 − 0.35004·log10(waist + hips − neck) + 0.22100·log10(height)) − 450
 *
 * Measure the waist at the navel for men and at the narrowest point for
 * women, hips at the widest point. Typically within ±3–4% of a DEXA reading.
 *
 * Pure, so `node --test` can run it. See bodyFat.test.ts.
 */
export type Sex = 'male' | 'female';

export type NavyInput = { sex: Sex; heightCm: number; neckCm: number; waistCm: number; hipsCm?: number | null };

/** Body fat %, one decimal, or null when the inputs can't give a sane answer. */
export function navyBodyFat({ sex, heightCm, neckCm, waistCm, hipsCm }: NavyInput): number | null {
  if (!(heightCm > 0 && neckCm > 0 && waistCm > 0)) return null;
  let bf: number;
  if (sex === 'male') {
    const d = waistCm - neckCm;
    if (!(d > 0)) return null;
    bf = 495 / (1.0324 - 0.19077 * Math.log10(d) + 0.15456 * Math.log10(heightCm)) - 450;
  } else {
    if (!(hipsCm && hipsCm > 0)) return null;
    const d = waistCm + hipsCm - neckCm;
    if (!(d > 0)) return null;
    bf = 495 / (1.29579 - 0.35004 * Math.log10(d) + 0.221 * Math.log10(heightCm)) - 450;
  }
  if (!Number.isFinite(bf) || bf < 2 || bf > 75) return null;
  return Math.round(bf * 10) / 10;
}

/** What is still needed for an estimate, for the hint under the button. */
export function missingFor(input: Partial<NavyInput>): string[] {
  const out: string[] = [];
  if (!(input.heightCm && input.heightCm > 0)) out.push('height');
  if (!(input.neckCm && input.neckCm > 0)) out.push('neck');
  if (!(input.waistCm && input.waistCm > 0)) out.push('waist');
  if (input.sex === 'female' && !(input.hipsCm && input.hipsCm > 0)) out.push('hips');
  return out;
}
