import { test } from 'node:test';
import assert from 'node:assert/strict';

import { burnReps } from './burn.ts';
import type { VelocityRep } from './logic.ts';

const mk = (meanVelocity: number, i: number, videoTime?: number, excluded?: boolean): VelocityRep => ({
  deviceRepId: i,
  repNumber: i + 1,
  meanVelocity,
  peakVelocity: meanVelocity * 1.6,
  romMm: 540,
  peakHeight: 300,
  duration: 900,
  at: 1_000_000 + i * 3000,
  videoTime,
  excluded,
});

test('burned-in reps follow the video, skip left-out and pre-recording reps', () => {
  const reps = [
    mk(0.7, 0), // before recording: no video time
    mk(0.64, 1, 4.2),
    mk(0.3, 2, 7.0, true), // left out
    mk(0.61, 3, 9.8),
    mk(0.5, 4, 12.5),
  ];
  const out = burnReps(reps);
  assert.deepEqual(
    out.map((r) => [r.t, r.v]),
    [
      [4.2, 0.64],
      [9.8, 0.61],
      [12.5, 0.5],
    ],
  );
});

test("the colour tracks the set's velocity loss as it stood at each rep", () => {
  const out = burnReps([mk(0.8, 0, 1), mk(0.76, 1, 4), mk(0.66, 2, 7), mk(0.56, 3, 10)]);
  assert.deepEqual(
    out.map((r) => r.band),
    ['fresh', 'fresh', 'working', 'grinding'],
  );
});

test('no reps in the video gives no marks', () => {
  assert.deepEqual(burnReps([mk(0.7, 0)]), []);
});
