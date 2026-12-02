'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const Expedition = require('../src/expedition.js');

function seededRng(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
}

test('expedition exposes its API as a browser global and through CommonJS', () => {
  const context = {};
  runInNewContext(readFileSync(require.resolve('../src/expedition.js'), 'utf8'), context);
  assert.deepEqual(Object.keys(context.AbyssExpedition), Object.keys(Expedition));
  assert.equal(globalThis.AbyssExpedition, Expedition);
  assert.equal(Expedition.MAX_ACTS, 4);
  assert.equal(Expedition.ROWS_PER_ACT, 6);
  assert.deepEqual(Expedition.ACT_META, [
    { act: 1, name: '浅海前哨', depth: '200m' },
    { act: 2, name: '暮光暗流', depth: '1000m' },
    { act: 3, name: '午夜高压带', depth: '3000m' },
    { act: 4, name: '深渊海沟', depth: '6000m' },
  ]);
  assert.ok(Object.isFrozen(Expedition.NODE_TYPES));
  assert.ok(Object.values(Expedition.NODE_TYPES).every(Object.isFrozen));
  assert.ok(Object.isFrozen(Expedition.ELITE_MUTATORS));
  assert.ok(Object.isFrozen(Expedition.ACT_META));
});

test('generateActMap clamps the act and is deterministic with an injected RNG', () => {
  for (const [input, act] of [[undefined, 1], [-3, 1], [NaN, 1], [2.9, 2], [8, 4]]) {
    const map = Expedition.generateActMap(input, seededRng(42));
    assert.deepEqual(map, Expedition.generateActMap(act, seededRng(42)));
    assert.equal(map.act, act);
  }
  assert.notDeepEqual(Expedition.generateActMap(1, seededRng(42)), Expedition.generateActMap(1, seededRng(43)));
});

test('each generated chart has the required encounters and connected adjacent routes', () => {
  const rowPositions = [[0.32, 0.68], [0.20, 0.50, 0.80], [0.20, 0.50, 0.80],
    [0.20, 0.50, 0.80], [0.20, 0.50, 0.80], [0.50]];
  const rngs = [() => 0, () => 0.999999, ...Array.from({ length: 32 }, (_, seed) => seededRng(seed))];

  for (let act = 1; act <= Expedition.MAX_ACTS; act++) {
    for (const rng of rngs) {
      const map = Expedition.generateActMap(act, rng);
      assert.equal(map.rows, 6);
      assert.equal(map.nodes.length, 15);
      const rows = rowPositions.map((_, row) => map.nodes.filter((node) => node.row === row));
      const middleTypes = rows.slice(1, 5).flat().map((node) => node.type);
      for (const required of ['elite', 'event', 'rest', 'supply']) assert.ok(middleTypes.includes(required));
      assert.equal(middleTypes.includes('boss'), false);
      assert.ok(rows[4].some((node) => node.type === 'rest'));
      assert.deepEqual(rows[0].map((node) => node.type), ['combat', 'combat']);
      assert.equal(rows[5][0].type, 'boss');

      for (const [row, nodes] of rows.entries()) {
        assert.equal(nodes.length, rowPositions[row].length);
        for (const [col, node] of nodes.entries()) {
          assert.equal(node.id, `a${act}-r${row}-c${col}`);
          assert.equal(node.act, act);
          assert.equal(node.col, col);
          assert.equal(node.y, [0.1, 0.26, 0.42, 0.58, 0.74, 0.9][row]);
          const nominalX = rowPositions[row][col];
          const jitter = row > 0 && row < 5 ? 0.03 : 0;
          assert.ok(node.x >= nominalX - jitter && node.x <= nominalX + jitter);
          assert.equal(node.waves, Expedition.NODE_TYPES[node.type].waves);
          if (node.type === 'elite') assert.ok(Expedition.ELITE_MUTATORS.includes(node.mutator));
          else assert.equal(node.mutator, null);

          if (row > 0) assert.ok(rows[row - 1].some((parent) => parent.next.includes(node.id)));
          if (row >= 4) {
            assert.deepEqual(node.next, row === 4 ? [rows[5][0].id] : []);
            continue;
          }
          assert.ok(node.next.length >= 1 && node.next.length <= 2);
          assert.equal(new Set(node.next).size, node.next.length);
          for (const id of node.next) {
            const child = Expedition.getNodeById(map, id);
            assert.equal(child.row, row + 1);
            assert.ok(Math.abs(node.col - child.col) <= 1);
          }
        }
      }
    }
  }
});

test('entering and completing an encounter preserves previous state and restricts the next choice', () => {
  const state = Expedition.createExpeditionState(seededRng(42));
  const [first, second] = Expedition.getSelectableNodeIds(state);
  assert.deepEqual([first, second], ['a1-r0-c0', 'a1-r0-c1']);
  assert.deepEqual(Expedition.getSelectableNodeIds(null), []);
  assert.deepEqual(Expedition.getSelectableNodeIds({}), []);
  assert.deepEqual(Expedition.getSelectableNodeIds({ ...state, currentNodeId: 'missing' }), []);
  assert.equal(Expedition.getNodeById(state.map, 'missing'), null);
  assert.deepEqual(Expedition.enterNode(state, 'a1-r5-c0'), { ok: false, reason: 'not_selectable', state });
  assert.deepEqual(Expedition.completeActiveNode(state), { ok: false, reason: 'no_active_node', state });

  const entered = Expedition.enterNode(Object.freeze(state), first);
  assert.equal(entered.ok, true);
  assert.equal(entered.node, Expedition.getNodeById(state.map, first));
  assert.deepEqual(entered.state, { ...state, activeNodeId: first });
  assert.deepEqual(Expedition.getSelectableNodeIds(entered.state), []);
  assert.equal(Expedition.enterNode(entered.state, second).reason, 'not_selectable');

  const completedNodes = Object.freeze([first]);
  const activeState = Object.freeze({ ...entered.state, completedNodes });
  const completed = Expedition.completeActiveNode(activeState);
  assert.deepEqual(completed, {
    ok: true,
    completedNode: entered.node,
    actCleared: null,
    victory: false,
    state: { ...state, currentNodeId: first, completedNodes: [first] },
  });
  assert.notEqual(completed.state.completedNodes, completedNodes);
  const selectable = Expedition.getSelectableNodeIds(completed.state);
  assert.deepEqual(selectable, entered.node.next);
  assert.notEqual(selectable, entered.node.next);
});

test('clearing all four bosses advances the map and ends the expedition', () => {
  let state = {
    ...Expedition.createExpeditionState(seededRng(42)),
    relics: ['sample-relic'],
    seenEvents: ['sample-event'],
  };
  for (let act = 1; act <= Expedition.MAX_ACTS; act++) {
    assert.equal(state.act, act);
    assert.equal(state.currentNodeId, null);
    assert.deepEqual(state.completedNodes, []);
    for (let row = 0; row < Expedition.ROWS_PER_ACT; row++) {
      const [id] = Expedition.getSelectableNodeIds(state);
      const entered = Expedition.enterNode(state, id);
      assert.equal(entered.ok, true);
      assert.equal(entered.node.row, row);
      const completed = Expedition.completeActiveNode(entered.state, seededRng(act));
      const isBoss = row === Expedition.ROWS_PER_ACT - 1;
      assert.equal(completed.ok, true);
      assert.equal(completed.completedNode, entered.node);
      assert.equal(completed.actCleared, isBoss ? act : null);
      assert.equal(completed.victory, isBoss && act === Expedition.MAX_ACTS);
      if (isBoss && act < Expedition.MAX_ACTS) {
        assert.deepEqual(completed.state.map, Expedition.generateActMap(act + 1, seededRng(act)));
      }
      state = completed.state;
      assert.equal(state.activeNodeId, null);
      assert.deepEqual(state.relics, ['sample-relic']);
      assert.deepEqual(state.seenEvents, ['sample-event']);
    }
  }
  assert.equal(state.act, 4);
  assert.equal(state.victory, true);
  assert.equal(state.currentNodeId, 'a4-r5-c0');
  assert.equal(state.completedNodes.length, 6);
  assert.ok(state.completedNodes.includes(state.currentNodeId));
  assert.deepEqual(Expedition.getSelectableNodeIds(state), []);
});

test('wave ranges scale across acts and end on the act boss wave', () => {
  const range = (act, row, type) => Expedition.getWaveRangeForNode({ act, row, type });
  for (const [act, base, boss] of [[1, 1, 10], [2, 11, 20], [3, 21, 30], [4, 31, 40]]) {
    assert.deepEqual(range(act, 5, 'boss'), { startWave: boss - 2, count: 3, finalIsBoss: true });
    for (const type of ['combat', 'elite']) {
      for (const [row, offset] of [[0, 0], [1, 2], [2, 4], [3, 6], [4, 6]]) {
        assert.deepEqual(range(act, row, type), { startWave: base + offset, count: 3, finalIsBoss: false });
      }
    }
    for (const type of ['event', 'rest', 'supply']) {
      assert.deepEqual(range(act, 4, type), { startWave: base, count: 0, finalIsBoss: false });
    }
  }
});
