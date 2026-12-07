(function () {
  'use strict';

  const DAILY_RECORDS_STORAGE_KEY = 'abyss_card_v86_daily_records_v1';
  const DAILY_CHAR_ROTATION = ['selene', 'noah', 'hephaestus', 'vela', 'auris', 'nyx'];

  function hashSeedString(seedStr) {
    const text = String(seedStr ?? 'ABYSS-07');
    let h = 2166136261 >>> 0;
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  function createSeededRng(seedStr, skipCalls = 0) {
    let state = hashSeedString(seedStr) || 0x9e3779b9;
    let calls = 0;
    function next() {
      calls += 1;
      state = (state + 0x6d2b79f5) >>> 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    const skip = Math.max(0, Math.floor(Number(skipCalls) || 0));
    for (let i = 0; i < skip; i++) next();
    next.getCalls = () => calls;
    next.seed = String(seedStr ?? 'ABYSS-07');
    return next;
  }

  function getDailyDateKey(date = new Date()) {
    const d = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function getDailySeedId(date = new Date()) {
    return `ABYSS-DAILY-${getDailyDateKey(date)}`;
  }

  function getDailyChallengeSpec(date = new Date()) {
    const dateKey = getDailyDateKey(date);
    const seedId = `ABYSS-DAILY-${dateKey}`;
    const hash = hashSeedString(seedId);
    const recommendedCharId = DAILY_CHAR_ROTATION[hash % DAILY_CHAR_ROTATION.length];
    return {
      dateKey,
      seedId,
      recommendedCharId,
      shortCode: `#${(hash % 9000 + 1000)}`,
    };
  }

  function resolveStorage(storage) {
    if (storage) return storage;
    try {
      return globalThis.localStorage || null;
    } catch {
      return null;
    }
  }

  function loadDailyRecords(storage) {
    const store = resolveStorage(storage);
    if (!store || typeof store.getItem !== 'function') return {};
    try {
      const raw = store.getItem(DAILY_RECORDS_STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }

  function scoreDailyRecord(rec) {
    if (!rec) return -1;
    return (rec.trueClear ? 100000 : 0)
      + (rec.victory ? 50000 : 0)
      + (Number(rec.maxAct) || 0) * 1000
      + (Number(rec.snappedCount) || 0) * 120
      + Math.max(0, 500 - (Number(rec.totalBattles) || 0) * 5);
  }

  function saveDailyRecord(dateKey, record, storage) {
    if (!dateKey || !record) return { ok: false, records: loadDailyRecords(storage) };
    const records = loadDailyRecords(storage);
    const prev = records[dateKey];
    const nextRec = {
      dateKey,
      seedId: String(record.seedId || `ABYSS-DAILY-${dateKey}`),
      characterId: String(record.characterId || 'noah'),
      victory: Boolean(record.victory),
      trueClear: Boolean(record.trueClear),
      maxAct: Math.max(1, Math.min(6, Math.floor(Number(record.maxAct) || 1))),
      snappedCount: Math.max(0, Math.floor(Number(record.snappedCount) || 0)),
      defiedCount: Math.max(0, Math.floor(Number(record.defiedCount) || 0)),
      totalBattles: Math.max(0, Math.floor(Number(record.totalBattles) || 0)),
      wreckage: Math.max(0, Math.floor(Number(record.wreckage) || 0)),
      endingId: record.endingId || null,
      updatedAt: Date.now(),
    };
    const isBest = scoreDailyRecord(nextRec) >= scoreDailyRecord(prev);
    if (isBest) records[dateKey] = nextRec;
    const store = resolveStorage(storage);
    if (store && typeof store.setItem === 'function') {
      try {
        store.setItem(DAILY_RECORDS_STORAGE_KEY, JSON.stringify(records));
      } catch {
        return { ok: false, isBest, records };
      }
    }
    return { ok: true, isBest, record: records[dateKey], records };
  }

  const API = {
    DAILY_RECORDS_STORAGE_KEY,
    hashSeedString,
    createSeededRng,
    getDailyDateKey,
    getDailySeedId,
    getDailyChallengeSpec,
    loadDailyRecords,
    saveDailyRecord,
  };

  globalThis.AbyssCardSeed = API;
  if (typeof module !== 'undefined') module.exports = API;
})();
