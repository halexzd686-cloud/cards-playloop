'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');

const Cards = require('../src/cards.js');
const Characters = require('../src/card-characters.js');

const {
  CHARACTER_ORDER, CHARACTER_DICE, CHARACTERS, STORAGE_KEY,
  getCharacterDef, resolveCharacterDef, getDieDef, getDefaultProgress,
  sanitizeProgress, loadCharacterProgress, saveCharacterProgress,
  isCharacterUnlocked, recordCharacterVictory, setUnlockAllPreview,
} = Characters;

function assertDeepFrozen(value) {
  if (value && typeof value === 'object') {
    assert.ok(Object.isFrozen(value), 'expected deeply frozen object');
    for (const child of Object.values(value)) assertDeepFrozen(child);
  }
}

function makeStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem(key) { return data.has(key) ? data.get(key) : null; },
    setItem(key, value) { data.set(key, String(value)); },
  };
}

test('exports the character catalog to CommonJS and the browser global', () => {
  assert.equal(globalThis.AbyssCardCharacters, Characters);
  const context = {};
  runInNewContext(readFileSync(join(__dirname, '../src/card-characters.js'), 'utf8'), context);
  assert.deepEqual(Object.keys(context.AbyssCardCharacters).sort(), Object.keys(Characters).sort());
  assert.equal(context.AbyssCardCharacters.getCharacterDef('noah').id, 'noah');
  assert.equal(context.AbyssCardCharacters.getCharacterDef('missing'), null);
});

test('CHARACTER_ORDER is frozen and contains the 6-character ordered roster', () => {
  assert.deepEqual(CHARACTER_ORDER, ['selene', 'noah', 'hephaestus', 'vela', 'auris', 'nyx']);
  assert.ok(Object.isFrozen(CHARACTER_ORDER));
});

test('all characters are deeply frozen and every starter card exists in src/cards.js', () => {
  assert.equal(Object.keys(CHARACTERS).length, 6);
  for (const id of CHARACTER_ORDER) {
    const character = getCharacterDef(id);
    assert.ok(character, `missing character ${id}`);
    assertDeepFrozen(character);
    assert.equal(character.starterDeck.length, 10);
    for (const cardId of character.starterDeck) {
      assert.ok(Object.hasOwn(Cards.CARDS, cardId), `${id} starter deck references unknown card ${cardId}`);
    }
  }
});

test('every character dice is present, deeply frozen, and has six valid faces', () => {
  assert.equal(Object.keys(CHARACTER_DICE).length, 13);
  for (const id of CHARACTER_ORDER) {
    const character = getCharacterDef(id);
    assert.ok(Array.isArray(character.diceIds));
    assert.ok(character.diceIds.length >= 2);
    for (const dieId of character.diceIds) {
      const die = getDieDef(dieId);
      assert.ok(die, `${id} references unknown die ${dieId}`);
      assertDeepFrozen(die);
      assert.equal(die.faces.length, 6);
      for (const face of die.faces) {
        assertDeepFrozen(face);
        assert.ok(Array.isArray(face.effects));
        assert.ok(face.effects.length >= 1);
      }
    }
  }
});

test('every character has exactly three virtues at thresholds [0, 50, 80]', () => {
  for (const id of CHARACTER_ORDER) {
    const character = getCharacterDef(id);
    assert.equal(character.virtues.length, 3);
    assert.deepEqual(character.virtues.map(virtue => virtue.threshold), [0, 50, 80]);
    for (const virtue of character.virtues) {
      assert.ok(Object.isFrozen(virtue));
      assert.ok(virtue.id && virtue.name && virtue.icon && virtue.vfx);
      assert.equal(typeof virtue.desc, 'string');
      assert.ok(Array.isArray(virtue.effects));
      assert.ok(virtue.effects.length >= 1);
    }
  }
});

test('getCharacterDef, resolveCharacterDef, and getDieDef follow the fallback contract', () => {
  assert.equal(getCharacterDef('noah'), CHARACTERS.noah);
  assert.equal(getCharacterDef('unknown'), null);
  assert.equal(resolveCharacterDef('unknown'), CHARACTERS.noah);
  assert.equal(resolveCharacterDef('selene'), CHARACTERS.selene);
  assert.equal(getDieDef('prism_die'), CHARACTER_DICE.prism_die);
  assert.equal(getDieDef('unknown_die'), null);
});

test('sanitizeProgress repairs malformed progress and always keeps selene unlocked', () => {
  assert.deepEqual(sanitizeProgress(null), getDefaultProgress());
  assert.deepEqual(sanitizeProgress('junk'), getDefaultProgress());
  assert.deepEqual(sanitizeProgress([]), getDefaultProgress());

  const repaired = sanitizeProgress({
    unlockedIds: ['noah', 'junk'],
    clearedIds: ['noah', 'unknown'],
    unlockAllPreview: 1,
    victoriesByCharacter: { selene: '2', noah: 1, unknown: 9 },
  });
  assert.deepEqual(repaired.unlockedIds, ['selene', 'noah', 'hephaestus']);
  assert.deepEqual(repaired.clearedIds, ['noah']);
  assert.equal(repaired.unlockAllPreview, true);
  assert.deepEqual(repaired.victoriesByCharacter, { selene: 2, noah: 1 });
});

test('progressive unlock chain unlocks each next character after clearing the previous one', () => {
  const storage = makeStorage();
  const initial = loadCharacterProgress(storage);
  assert.deepEqual(initial.unlockedIds, ['selene']);
  assert.equal(isCharacterUnlocked('selene', initial), true);
  assert.equal(isCharacterUnlocked('noah', initial), false);
  assert.equal(isCharacterUnlocked('hephaestus', initial), false);
  assert.equal(isCharacterUnlocked('auris', initial), false);

  const selene = recordCharacterVictory('selene', storage);
  assert.equal(selene.ok, true);
  assert.deepEqual(selene.newlyUnlockedIds, ['noah']);
  assert.deepEqual(selene.progress.clearedIds, ['selene']);
  assert.equal(selene.progress.victoriesByCharacter.selene, 1);
  assert.equal(isCharacterUnlocked('noah', selene.progress), true);

  const noah = recordCharacterVictory('noah', storage);
  assert.deepEqual(noah.newlyUnlockedIds, ['hephaestus']);
  assert.equal(noah.progress.victoriesByCharacter.noah, 1);

  const hephaestus = recordCharacterVictory('hephaestus', storage);
  assert.deepEqual(hephaestus.newlyUnlockedIds, ['vela']);
  assert.equal(hephaestus.progress.victoriesByCharacter.hephaestus, 1);

  const vela = recordCharacterVictory('vela', storage);
  assert.deepEqual(vela.newlyUnlockedIds, ['auris']);
  assert.equal(vela.progress.victoriesByCharacter.vela, 1);

  const auris = recordCharacterVictory('auris', storage);
  assert.deepEqual(auris.newlyUnlockedIds, ['nyx']);
  assert.equal(auris.progress.victoriesByCharacter.auris, 1);

  const reloaded = loadCharacterProgress(storage);
  assert.deepEqual(reloaded.unlockedIds, ['selene', 'noah', 'hephaestus', 'vela', 'auris', 'nyx']);
  assert.equal(isCharacterUnlocked('nyx', reloaded), true);
  assert.equal(isCharacterUnlocked('unknown', reloaded), false);
});

test('setUnlockAllPreview unlocks every character without faking clear progress', () => {
  const storage = makeStorage();
  const enabled = setUnlockAllPreview(true, storage);
  assert.equal(enabled.ok, true);
  assert.equal(enabled.progress.unlockAllPreview, true);
  assert.deepEqual(enabled.progress.clearedIds, []);
  for (const id of CHARACTER_ORDER) {
    assert.equal(isCharacterUnlocked(id, enabled.progress), true);
  }

  const reloaded = loadCharacterProgress(storage);
  assert.equal(reloaded.unlockAllPreview, true);
  assert.equal(isCharacterUnlocked('auris', reloaded), true);

  const disabled = setUnlockAllPreview(false, storage);
  assert.equal(disabled.progress.unlockAllPreview, false);
  assert.equal(isCharacterUnlocked('hephaestus', disabled.progress), false);
});

test('loadCharacterProgress and saveCharacterProgress survive corrupted JSON and throwing storage', () => {
  const corrupted = makeStorage({ [STORAGE_KEY]: '{not valid json' });
  assert.deepEqual(loadCharacterProgress(corrupted), getDefaultProgress());

  const throwingStorage = {
    getItem() { throw new Error('storage unavailable'); },
    setItem() { throw new Error('storage unavailable'); },
  };
  assert.deepEqual(loadCharacterProgress(throwingStorage), getDefaultProgress());

  const failedSave = saveCharacterProgress({ unlockedIds: ['selene'] }, throwingStorage);
  assert.equal(failedSave.ok, false);
  assert.deepEqual(failedSave.progress, getDefaultProgress());
});

test('saveCharacterProgress persists sanitized JSON', () => {
  const storage = makeStorage();
  const saved = saveCharacterProgress({
    unlockedIds: ['noah', 'hephaestus', 'junk'],
    clearedIds: ['noah', 'unknown'],
    unlockAllPreview: 'yes',
  }, storage);
  assert.equal(saved.ok, true);
  assert.deepEqual(saved.progress.unlockedIds, ['selene', 'noah', 'hephaestus']);
  assert.deepEqual(saved.progress.clearedIds, ['noah']);
  assert.equal(saved.progress.unlockAllPreview, true);

  const raw = JSON.parse(storage.getItem(STORAGE_KEY));
  assert.deepEqual(raw, saved.progress);
  assert.deepEqual(loadCharacterProgress(storage), saved.progress);
});
