'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Intel = require('../src/intel.js');

test('browser global and CommonJS export expose the same AbyssIntel API', () => {
  assert.equal(globalThis.AbyssIntel, Intel);
  assert.equal(typeof Intel.getStageIntel, 'function');
  assert.equal(typeof Intel.isStageStartWave, 'function');
  assert.equal(typeof Intel.shouldShowStageIntel, 'function');
});

test('STAGE_INTEL is a frozen array of four frozen stage objects', () => {
  assert.equal(Object.isFrozen(Intel.STAGE_INTEL), true);
  assert.equal(Intel.STAGE_INTEL.length, 4);

  assert.deepEqual(
    Intel.STAGE_INTEL.map((s) => s.stage),
    [1, 2, 3, 4],
  );
  assert.deepEqual(
    Intel.STAGE_INTEL.map((s) => s.zoneName),
    ['浅海前哨', '暮光暗流', '午夜高压带', '深渊海沟'],
  );
  assert.deepEqual(
    Intel.STAGE_INTEL.map((s) => s.depth),
    ['200m', '1000m', '3000m', '6000m'],
  );

  for (const stage of Intel.STAGE_INTEL) {
    assert.equal(Object.isFrozen(stage), true);
    assert.equal(typeof stage.title, 'string');
    assert.equal(typeof stage.summary, 'string');
    assert.equal(stage.threats.length, 3);
    assert.equal(typeof stage.boss, 'object');
    assert.equal(typeof stage.boss.sprite, 'string');
    assert.match(stage.boss.sprite, /\.svg$/);
  }
});

test('each stage has exactly three threat objects with name, tag, and counter', () => {
  for (const stage of Intel.STAGE_INTEL) {
    assert.equal(Array.isArray(stage.threats), true);

    for (const threat of stage.threats) {
      assert.equal(typeof threat.name, 'string');
      assert.equal(typeof threat.tag, 'string');
      assert.equal(typeof threat.counter, 'string');
    }
  }
});

test('getStageIntel maps waves 1..4 to the matching stage objects', () => {
  assert.equal(Intel.getStageIntel(1), Intel.STAGE_INTEL[0]);
  assert.equal(Intel.getStageIntel(2), Intel.STAGE_INTEL[1]);
  assert.equal(Intel.getStageIntel(3), Intel.STAGE_INTEL[2]);
  assert.equal(Intel.getStageIntel(4), Intel.STAGE_INTEL[3]);
  assert.equal(Intel.getStageIntel(1).stage, 1);
  assert.equal(Intel.getStageIntel(2).stage, 2);
  assert.equal(Intel.getStageIntel(3).stage, 3);
  assert.equal(Intel.getStageIntel(4).stage, 4);
});

test('getStageIntel clamps stages greater than 4 to stage 4', () => {
  assert.equal(Intel.getStageIntel(5).stage, 4);
  assert.equal(Intel.getStageIntel(99).stage, 4);
  assert.equal(Intel.getStageIntel(1000).stage, 4);
});

test('getStageIntel defaults invalid and non-positive stages to 1', () => {
  assert.equal(Intel.getStageIntel(0).stage, 1);
  assert.equal(Intel.getStageIntel(-1).stage, 1);
  assert.equal(Intel.getStageIntel(-99).stage, 1);
  assert.equal(Intel.getStageIntel(NaN).stage, 1);
  assert.equal(Intel.getStageIntel(undefined).stage, 1);
  assert.equal(Intel.getStageIntel(null).stage, 1);
  assert.equal(Intel.getStageIntel(Infinity).stage, 1);
});

test('getStageIntel floors fractional stages and returns a frozen object', () => {
  assert.equal(Intel.getStageIntel(1.9).stage, 1);
  assert.equal(Intel.getStageIntel(2.9).stage, 2);
  assert.equal(Intel.getStageIntel(4.9).stage, 4);
  assert.equal(Object.isFrozen(Intel.getStageIntel(1)), true);
});

test('isStageStartWave is true for waves 1, 11, 21, 31, ...', () => {
  assert.equal(Intel.isStageStartWave(1), true);
  assert.equal(Intel.isStageStartWave(11), true);
  assert.equal(Intel.isStageStartWave(21), true);
  assert.equal(Intel.isStageStartWave(31), true);
  assert.equal(Intel.isStageStartWave(41), true);
});

test('isStageStartWave is false for non-start waves and invalid inputs', () => {
  assert.equal(Intel.isStageStartWave(2), false);
  assert.equal(Intel.isStageStartWave(10), false);
  assert.equal(Intel.isStageStartWave(12), false);
  assert.equal(Intel.isStageStartWave(20), false);
  assert.equal(Intel.isStageStartWave(0), false);
  assert.equal(Intel.isStageStartWave(-1), false);
  assert.equal(Intel.isStageStartWave(NaN), false);
  assert.equal(Intel.isStageStartWave(undefined), false);
  assert.equal(Intel.isStageStartWave(Infinity), false);
  assert.equal(Intel.isStageStartWave(10.5), false);
  assert.equal(Intel.isStageStartWave('11'), false);
});

test('shouldShowStageIntel returns true for unseen stage start waves 1..4', () => {
  assert.equal(Intel.shouldShowStageIntel(1, []), true);
  assert.equal(Intel.shouldShowStageIntel(11, []), true);
  assert.equal(Intel.shouldShowStageIntel(21, []), true);
  assert.equal(Intel.shouldShowStageIntel(31, []), true);
  assert.equal(Intel.shouldShowStageIntel(1, null), true);
  assert.equal(Intel.shouldShowStageIntel(11, undefined), true);
  assert.equal(Intel.shouldShowStageIntel(21, 'not-an-array'), true);
});

test('shouldShowStageIntel returns false when the stage has already been seen', () => {
  assert.equal(Intel.shouldShowStageIntel(1, [1]), false);
  assert.equal(Intel.shouldShowStageIntel(11, [2]), false);
  assert.equal(Intel.shouldShowStageIntel(21, [3]), false);
  assert.equal(Intel.shouldShowStageIntel(31, [4]), false);
  assert.equal(Intel.shouldShowStageIntel(11, [1, 2]), false);
});

test('shouldShowStageIntel returns false for stages beyond the last defined stage', () => {
  assert.equal(Intel.shouldShowStageIntel(41, []), false);
  assert.equal(Intel.shouldShowStageIntel(51, [5]), false);
  assert.equal(Intel.shouldShowStageIntel(101, []), false);
});

test('shouldShowStageIntel returns false for non-start waves regardless of seen set', () => {
  assert.equal(Intel.shouldShowStageIntel(2, []), false);
  assert.equal(Intel.shouldShowStageIntel(10, []), false);
  assert.equal(Intel.shouldShowStageIntel(12, []), false);
  assert.equal(Intel.shouldShowStageIntel(0, []), false);
  assert.equal(Intel.shouldShowStageIntel(NaN, []), false);
  assert.equal(Intel.shouldShowStageIntel(11.5, []), false);
});
