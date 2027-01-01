import { test } from 'node:test';
import assert from 'node:assert/strict';

import { missingFor, navyBodyFat } from './bodyFat.ts';

test('navyBodyFat: male from neck, waist and height', () => {
  // waist 112, neck 44, height 180 cm
  assert.equal(navyBodyFat({ sex: 'male', heightCm: 180, neckCm: 44, waistCm: 112 }), 29.9);
  // a leaner reference: 85 / 38 / 178
  assert.equal(navyBodyFat({ sex: 'male', heightCm: 178, neckCm: 38, waistCm: 85 }), 16.4);
});

test('navyBodyFat: female needs hips', () => {
  assert.equal(navyBodyFat({ sex: 'female', heightCm: 165, neckCm: 33, waistCm: 75 }), null);
  assert.equal(navyBodyFat({ sex: 'female', heightCm: 165, neckCm: 33, waistCm: 75, hipsCm: 100 }), 29.4);
});

test('navyBodyFat: nonsense inputs give null', () => {
  assert.equal(navyBodyFat({ sex: 'male', heightCm: 180, neckCm: 50, waistCm: 45 }), null);
  assert.equal(navyBodyFat({ sex: 'male', heightCm: 0, neckCm: 40, waistCm: 90 }), null);
});

test('missingFor lists what is left to enter', () => {
  assert.deepEqual(missingFor({ sex: 'male', neckCm: 40 }), ['height', 'waist']);
  assert.deepEqual(missingFor({ sex: 'female', heightCm: 165, neckCm: 33, waistCm: 75 }), ['hips']);
});
