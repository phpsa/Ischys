/** Run with: npm test */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { VelocityRep, VelocityStop } from './logic.ts';
import { callout, parseVoiceMode, repPhrase, stopPhrase } from './voice.ts';

const rep = (mean: number, extra: Partial<VelocityRep> = {}): VelocityRep => ({
  deviceRepId: 1,
  repNumber: 1,
  meanVelocity: mean,
  peakVelocity: mean + 0.4,
  romMm: 500,
  peakHeight: 300,
  duration: 900,
  at: 0,
  ...extra,
});

const loss: VelocityStop = { mode: 'loss', lossPct: 20, endSet: false };
const floor: VelocityStop = { mode: 'floor', floor: 0.3, endSet: false };

test('voice mode reads back, anything unknown is off', () => {
  assert.equal(parseVoiceMode('reps'), 'reps');
  assert.equal(parseVoiceMode('stop'), 'stop');
  assert.equal(parseVoiceMode(null), 'off');
  assert.equal(parseVoiceMode('loud'), 'off');
});

test('a rep is said as its mean velocity to two places', () => {
  assert.equal(repPhrase(0.7), '0.70');
  assert.equal(repPhrase(0.726), '0.73');
});

test('stop warning names the loss or the floor', () => {
  assert.equal(stopPhrase([rep(0.8), rep(0.62)], loss), 'Stop. 23 percent slower.');
  assert.equal(stopPhrase([rep(0.28)], floor), 'Stop. Under 0.30.');
});

test('off says nothing', () => {
  assert.equal(callout('off', [rep(0.8)], true, loss), null);
});

test('stop-only mode is silent until the stop fires', () => {
  assert.equal(callout('stop', [rep(0.8)], false, loss), null);
  assert.equal(callout('stop', [rep(0.8), rep(0.62)], true, loss), 'Stop. 23 percent slower.');
});

test('every-rep mode says the rep, then the warning', () => {
  assert.equal(callout('reps', [rep(0.8)], false, loss), '0.80.');
  assert.equal(callout('reps', [rep(0.8), rep(0.62)], true, loss), '0.62. Stop. 23 percent slower.');
});

test('a misread rep gets no callout of its own', () => {
  assert.equal(callout('reps', [rep(0.8), rep(0, { romMm: 0 })], false, loss), null);
});
