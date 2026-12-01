'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Flow = require('../src/flow.js');

test('browser global and CommonJS export expose the same AbyssFlow API', () => {
  assert.equal(globalThis.AbyssFlow, Flow);
  assert.deepEqual(Flow.PHASES, {
    TITLE: 'title',
    PLAYING: 'playing',
    PAUSED: 'paused',
    RESUMING: 'resuming',
    MODAL: 'modal',
  });
  assert.equal(Flow.RESUME_COUNTDOWN_MS, 3000);
});

test('initial title state blocks simulation and interaction; startGame() transitions to playing', () => {
  const flow = Flow.createFlowController();
  let state = flow.getState();

  assert.equal(state.phase, Flow.PHASES.TITLE);
  assert.equal(state.canSimulate, false);
  assert.equal(state.canInteract, false);
  assert.equal(state.resumeRemainingMs, 0);
  assert.equal(state.resumeSeconds, 0);

  assert.equal(flow.startGame(), true);
  state = flow.getState();
  assert.equal(state.phase, Flow.PHASES.PLAYING);
  assert.equal(state.canSimulate, true);
  assert.equal(state.canInteract, true);
});

test('pause() from playing blocks both flags; startGame() while paused does nothing', () => {
  const flow = Flow.createFlowController();
  flow.startGame();

  assert.equal(flow.pause(), true);
  let state = flow.getState();
  assert.equal(state.phase, Flow.PHASES.PAUSED);
  assert.equal(state.canSimulate, false);
  assert.equal(state.canInteract, false);

  assert.equal(flow.startGame(), false);
  state = flow.getState();
  assert.equal(state.phase, Flow.PHASES.PAUSED);
});

test('resume() enters resuming with resumeSeconds 3 and still blocks both flags', () => {
  const flow = Flow.createFlowController();
  flow.startGame();
  flow.pause();

  assert.equal(flow.resume(), true);
  const state = flow.getState();
  assert.equal(state.phase, Flow.PHASES.RESUMING);
  assert.equal(state.resumeRemainingMs, 3000);
  assert.equal(state.resumeSeconds, 3);
  assert.equal(state.canSimulate, false);
  assert.equal(state.canInteract, false);
});

test('tick() counts down 3 -> 2 -> 1 and resumes at 0', () => {
  const flow = Flow.createFlowController();
  flow.startGame();
  flow.pause();
  flow.resume();

  let result = flow.tick(1000);
  assert.equal(result.resumed, false);
  assert.equal(result.state.phase, Flow.PHASES.RESUMING);
  assert.equal(result.state.resumeSeconds, 2);

  result = flow.tick(1000);
  assert.equal(result.resumed, false);
  assert.equal(result.state.phase, Flow.PHASES.RESUMING);
  assert.equal(result.state.resumeSeconds, 1);

  result = flow.tick(1000);
  assert.equal(result.resumed, true);
  assert.equal(result.state.phase, Flow.PHASES.PLAYING);
  assert.equal(result.state.resumeRemainingMs, 0);
  assert.equal(result.state.resumeSeconds, 0);
  assert.equal(result.state.canSimulate, true);
  assert.equal(result.state.canInteract, true);
});

test('tick() ignores 0, negative, and NaN dt during resuming', () => {
  const flow = Flow.createFlowController();
  flow.startGame();
  flow.pause();
  flow.resume();

  const resultZero = flow.tick(0);
  assert.equal(resultZero.resumed, false);
  assert.equal(resultZero.state.phase, Flow.PHASES.RESUMING);
  assert.equal(resultZero.state.resumeRemainingMs, 3000);

  const resultNegative = flow.tick(-500);
  assert.equal(resultNegative.resumed, false);
  assert.equal(resultNegative.state.resumeRemainingMs, 3000);

  const resultNaN = flow.tick(NaN);
  assert.equal(resultNaN.resumed, false);
  assert.equal(resultNaN.state.resumeRemainingMs, 3000);
});

test('tick() is a no-op when not resuming', () => {
  const flow = Flow.createFlowController();
  const result = flow.tick(1000);
  assert.equal(result.resumed, false);
  assert.equal(result.state.phase, Flow.PHASES.TITLE);
});

test('pause() during resuming cancels the countdown and returns to paused', () => {
  const flow = Flow.createFlowController();
  flow.startGame();
  flow.pause();
  flow.resume();
  flow.tick(1000);

  assert.equal(flow.pause(), true);
  const state = flow.getState();
  assert.equal(state.phase, Flow.PHASES.PAUSED);
  assert.equal(state.resumeRemainingMs, 0);
  assert.equal(state.resumeSeconds, 0);
  assert.equal(state.canSimulate, false);
  assert.equal(state.canInteract, false);
});

test('openModal()/closeModal() restores title, playing, and paused', () => {
  const titleFlow = Flow.createFlowController();
  assert.equal(titleFlow.openModal(), true);
  assert.equal(titleFlow.getState().phase, Flow.PHASES.MODAL);
  assert.equal(titleFlow.closeModal(), true);
  assert.equal(titleFlow.getState().phase, Flow.PHASES.TITLE);

  const playingFlow = Flow.createFlowController();
  playingFlow.startGame();
  assert.equal(playingFlow.openModal(), true);
  assert.equal(playingFlow.closeModal(), true);
  assert.equal(playingFlow.getState().phase, Flow.PHASES.PLAYING);

  const pausedFlow = Flow.createFlowController();
  pausedFlow.startGame();
  pausedFlow.pause();
  assert.equal(pausedFlow.openModal(), true);
  assert.equal(pausedFlow.closeModal(), true);
  assert.equal(pausedFlow.getState().phase, Flow.PHASES.PAUSED);
});

test('openModal() during resuming restores to paused and blocks resume', () => {
  const flow = Flow.createFlowController();
  flow.startGame();
  flow.pause();
  flow.resume();

  assert.equal(flow.openModal(), true);
  assert.equal(flow.getState().phase, Flow.PHASES.MODAL);
  assert.equal(flow.closeModal(), true);

  const state = flow.getState();
  assert.equal(state.phase, Flow.PHASES.PAUSED);
  assert.equal(state.resumeRemainingMs, 0);
  assert.equal(state.canSimulate, false);
  assert.equal(state.canInteract, false);
});

test('closeModal({ startPlaying: true }) forces playing regardless of return phase', () => {
  const flow = Flow.createFlowController();
  assert.equal(flow.openModal(), true);
  assert.equal(flow.closeModal({ startPlaying: true }), true);
  assert.equal(flow.getState().phase, Flow.PHASES.PLAYING);
});

test('openModal() while already modal is a no-op; closeModal() outside modal is a no-op', () => {
  const flow = Flow.createFlowController();
  assert.equal(flow.openModal(), true);
  assert.equal(flow.openModal(), false);
  assert.equal(flow.closeModal(), true);
  assert.equal(flow.closeModal(), false);
});

test('invalid initialPhase falls back to title and invalid resumeDurationMs falls back to 3000', () => {
  const invalidPhase = Flow.createFlowController({ initialPhase: 'bogus' });
  assert.equal(invalidPhase.getState().phase, Flow.PHASES.TITLE);

  const badDuration = Flow.createFlowController({ resumeDurationMs: -5 });
  badDuration.startGame();
  badDuration.pause();
  badDuration.resume();
  assert.equal(badDuration.getState().resumeRemainingMs, 3000);

  const nanDuration = Flow.createFlowController({ resumeDurationMs: NaN });
  nanDuration.startGame();
  nanDuration.pause();
  nanDuration.resume();
  assert.equal(nanDuration.getState().resumeRemainingMs, 3000);
});
