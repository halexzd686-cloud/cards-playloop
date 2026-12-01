'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Progression = require('../src/progression.js');

test('computeOfflineReport rejects short absences or zero DPS', () => {
  const short = Progression.computeOfflineReport({ elapsedMs: 5000, wave: 3, totalDps: 20 });
  assert.equal(short.eligible, false);
  assert.equal(short.scrap, 0);

  const noDps = Progression.computeOfflineReport({ elapsedMs: 600000, wave: 3, totalDps: 0 });
  assert.equal(noDps.eligible, false);
});

test('computeOfflineReport calculates deterministic kills and scrap and caps at 8 hours', () => {
  const oneHour = Progression.computeOfflineReport({ elapsedMs: 3600 * 1000, wave: 4, totalDps: 25 });
  assert.equal(oneHour.eligible, true);
  assert.ok(oneHour.kills > 100);
  assert.ok(oneHour.scrap > 500);

  const eightHours = Progression.computeOfflineReport({ elapsedMs: 8 * 3600 * 1000, wave: 4, totalDps: 25 });
  const twentyHours = Progression.computeOfflineReport({ elapsedMs: 20 * 3600 * 1000, wave: 4, totalDps: 25 });
  assert.equal(twentyHours.elapsedSec, Progression.MAX_OFFLINE_SECONDS);
  assert.equal(twentyHours.scrap, eightHours.scrap);
  assert.equal(twentyHours.kills, eightHours.kills);
});

test('formatDuration outputs readable Chinese durations', () => {
  assert.equal(Progression.formatDuration(45), '45 秒');
  assert.equal(Progression.formatDuration(125), '2 分 5 秒');
  assert.equal(Progression.formatDuration(3 * 3600 + 18 * 60), '3 小时 18 分');
});
