(function () {
  'use strict';

  const MAX_ACTS = 4;
  const ROWS_PER_ACT = 6;
  const NODE_TYPES = Object.freeze({
    combat: Object.freeze({ id: 'combat', name: '深海遭遇', icon: '⚔️', waves: 3, desc: '3 波紧凑防卫战，清剿获得残骸' }),
    elite: Object.freeze({ id: 'elite', name: '精英伏击', icon: '☠️', waves: 3, desc: '高危词条突袭，击败必掉深海遗物与结晶' }),
    event: Object.freeze({ id: 'event', name: '未知信号', icon: '❓', waves: 0, desc: '高风险深海异常抉择事件' }),
    rest: Object.freeze({ id: 'rest', name: '维修站', icon: '🛠️', waves: 0, desc: '修核、免费升级炮塔或扩容电力' }),
    supply: Object.freeze({ id: 'supply', name: '军火库', icon: '🎁', waves: 0, desc: '解锁新防御塔或获取补给' }),
    boss: Object.freeze({ id: 'boss', name: '海域主宰', icon: '👑', waves: 3, desc: '2 波先遣 + 关底 Boss 决战' }),
  });

  const ELITE_MUTATORS = Object.freeze([
    Object.freeze({ id: 'speed_surge', name: '暗流疾袭', desc: '敌军移速 +18%', hpMult: 1.05, speedMult: 1.18 }),
    Object.freeze({ id: 'armored_tide', name: '高压重壳', desc: '敌军生命 +25%', hpMult: 1.25, speedMult: 1.0 }),
    Object.freeze({ id: 'frenzy_swarm', name: '狂暴兽潮', desc: '敌军生命 +12% · 移速 +12%', hpMult: 1.12, speedMult: 1.12 }),
  ]);

  const ACT_META = Object.freeze([
    Object.freeze({ act: 1, name: '浅海前哨', depth: '200m' }),
    Object.freeze({ act: 2, name: '暮光暗流', depth: '1000m' }),
    Object.freeze({ act: 3, name: '午夜高压带', depth: '3000m' }),
    Object.freeze({ act: 4, name: '深渊海沟', depth: '6000m' }),
  ]);

  const MIDDLE_TYPES = ['combat', 'event', 'elite'];
  const ROW_POSITIONS = [[0.32, 0.68], [0.20, 0.50, 0.80], [0.50]];

  function generateActMap(act = 1, rng = Math.random) {
    const actNumber = Math.floor(act);
    act = Number.isNaN(actNumber) ? 1 : Math.max(1, Math.min(MAX_ACTS, actNumber));

    const bossRow = ROWS_PER_ACT - 1;
    const rows = Array.from({ length: ROWS_PER_ACT }, (_, row) => {
      const positions = row === 0 ? ROW_POSITIONS[0] : row === bossRow ? ROW_POSITIONS[2] : ROW_POSITIONS[1];
      const y = Number((0.10 + row * 0.16).toFixed(3));
      return positions.map((x, col) => ({
        id: `a${act}-r${row}-c${col}`,
        act,
        row,
        col,
        x: row > 0 && row < bossRow ? x + (rng() - 0.5) * 0.06 : x,
        y,
        type: row === bossRow ? 'boss' : 'combat',
        waves: 0,
        mutator: null,
        next: [],
      }));
    });

    const preBoss = rows[bossRow - 1];
    const rest = preBoss[Math.floor(rng() * preBoss.length)];
    rest.type = 'rest';
    const unassigned = rows.slice(1, bossRow).flat().filter((node) => node !== rest);
    for (const type of ['elite', 'event', 'supply']) {
      const [node] = unassigned.splice(Math.floor(rng() * unassigned.length), 1);
      node.type = type;
    }
    for (const node of unassigned) {
      node.type = MIDDLE_TYPES[Math.floor(rng() * MIDDLE_TYPES.length)];
    }

    const nodes = rows.flat();
    for (const node of nodes) {
      node.waves = NODE_TYPES[node.type].waves;
      if (node.type === 'elite') {
        node.mutator = ELITE_MUTATORS[Math.floor(rng() * ELITE_MUTATORS.length)];
      }
    }

    // Start with one route down each lane, then add branches between neighbors.
    const [left, right] = rows[0];
    const [leftLane, centerLane, rightLane] = rows[1];
    left.next.push(leftLane.id);
    right.next.push(rightLane.id);
    const centerRoute = rng() < 0.5 ? left : right;
    centerRoute.next.push(centerLane.id);

    for (let row = 1; row < bossRow - 1; row++) {
      const nextRow = rows[row + 1];
      // Diagonals run in the same direction within each pair of rows.
      const direction = rng() < 0.5 ? -1 : 1;
      for (const node of rows[row]) {
        node.next.push(nextRow[node.col].id);
        const neighbor = nextRow[node.col + direction];
        if (neighbor && rng() < 0.5) node.next.push(neighbor.id);
      }
    }
    for (const node of preBoss) node.next.push(rows[bossRow][0].id);

    return { act, rows: ROWS_PER_ACT, nodes };
  }

  function createExpeditionState(rng = Math.random) {
    return {
      act: 1,
      map: generateActMap(1, rng),
      currentNodeId: null,
      completedNodes: [],
      activeNodeId: null,
      relics: [],
      seenEvents: [],
      victory: false,
    };
  }

  function getNodeById(map, nodeId) {
    return map?.nodes?.find((node) => node?.id === nodeId) ?? null;
  }

  function getSelectableNodeIds(expState) {
    if (!expState?.map || expState.victory || expState.activeNodeId) return [];
    if (!expState.currentNodeId) {
      return expState.map.nodes.filter((node) => node?.row === 0).map((node) => node.id);
    }
    const current = getNodeById(expState.map, expState.currentNodeId);
    return current ? [...current.next] : [];
  }

  function enterNode(expState, nodeId) {
    if (getSelectableNodeIds(expState).includes(nodeId)) {
      const node = getNodeById(expState.map, nodeId);
      if (node) return { ok: true, node, state: { ...expState, activeNodeId: nodeId } };
    }
    return { ok: false, reason: 'not_selectable', state: expState };
  }

  function completeActiveNode(expState, rng = Math.random) {
    const node = expState?.activeNodeId ? getNodeById(expState.map, expState.activeNodeId) : null;
    if (!node) return { ok: false, reason: 'no_active_node', state: expState };

    const nextState = {
      ...expState,
      completedNodes: [...new Set([...expState.completedNodes, node.id])],
      currentNodeId: node.id,
      activeNodeId: null,
    };

    if (node.type !== 'boss') {
      return { ok: true, completedNode: node, actCleared: null, victory: false, state: nextState };
    }
    if (expState.act < MAX_ACTS) {
      const act = expState.act + 1;
      const state = { ...nextState, act, map: generateActMap(act, rng), currentNodeId: null, completedNodes: [] };
      return { ok: true, completedNode: node, actCleared: expState.act, victory: false, state };
    }
    return { ok: true, completedNode: node, actCleared: expState.act, victory: true, state: { ...nextState, victory: true } };
  }

  function getWaveRangeForNode({ act, row, type }) {
    const baseWave = (act - 1) * 10 + 1;
    if (type === 'boss') return { startWave: act * 10 - 2, count: 3, finalIsBoss: true };
    if (type === 'combat' || type === 'elite') {
      return { startWave: baseWave + Math.min(6, row * 2), count: 3, finalIsBoss: false };
    }
    return { startWave: baseWave, count: 0, finalIsBoss: false };
  }

  const API = {
    MAX_ACTS,
    ROWS_PER_ACT,
    NODE_TYPES,
    ELITE_MUTATORS,
    ACT_META,
    generateActMap,
    createExpeditionState,
    getNodeById,
    getSelectableNodeIds,
    enterNode,
    completeActiveNode,
    getWaveRangeForNode,
  };

  globalThis.AbyssExpedition = API;
  if (typeof module !== 'undefined') module.exports = API;
})();
