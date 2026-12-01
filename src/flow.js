(function () {
  'use strict';

  const PHASES = Object.freeze({
    TITLE: 'title',
    PLAYING: 'playing',
    PAUSED: 'paused',
    RESUMING: 'resuming',
    MODAL: 'modal',
  });

  const RESUME_COUNTDOWN_MS = 3000;

  function createFlowController(options = {}) {
    const validPhases = Object.values(PHASES);
    const requestedInitialPhase = options.initialPhase;
    const initialPhase = validPhases.includes(requestedInitialPhase)
      ? requestedInitialPhase
      : PHASES.TITLE;

    const requestedResumeDurationMs = options.resumeDurationMs;
    const resumeDurationMs =
      Number.isFinite(requestedResumeDurationMs) && requestedResumeDurationMs > 0
        ? requestedResumeDurationMs
        : RESUME_COUNTDOWN_MS;

    let phase = initialPhase;
    let resumeRemainingMs = 0;
    let returnPhase = PHASES.TITLE;

    function getState() {
      return {
        phase,
        resumeRemainingMs,
        resumeSeconds: phase === PHASES.RESUMING ? Math.ceil(resumeRemainingMs / 1000) : 0,
        canSimulate: phase === PHASES.PLAYING,
        canInteract: phase === PHASES.PLAYING,
      };
    }

    function startGame() {
      if (phase !== PHASES.TITLE) return false;
      phase = PHASES.PLAYING;
      resumeRemainingMs = 0;
      return true;
    }

    function pause() {
      if (phase !== PHASES.PLAYING && phase !== PHASES.RESUMING) return false;
      phase = PHASES.PAUSED;
      resumeRemainingMs = 0;
      return true;
    }

    function resume() {
      if (phase !== PHASES.PAUSED) return false;
      phase = PHASES.RESUMING;
      resumeRemainingMs = resumeDurationMs;
      return true;
    }

    function tick(dtMs) {
      if (phase !== PHASES.RESUMING || !Number.isFinite(dtMs) || dtMs <= 0) {
        return { resumed: false, state: getState() };
      }

      resumeRemainingMs -= dtMs;

      if (resumeRemainingMs <= 0) {
        resumeRemainingMs = 0;
        phase = PHASES.PLAYING;
        return { resumed: true, state: getState() };
      }

      return { resumed: false, state: getState() };
    }

    function openModal() {
      if (phase === PHASES.MODAL) return false;

      if (phase === PHASES.RESUMING || phase === PHASES.PAUSED) {
        returnPhase = PHASES.PAUSED;
      } else {
        returnPhase = phase;
      }

      phase = PHASES.MODAL;
      resumeRemainingMs = 0;
      return true;
    }

    function closeModal(options = {}) {
      if (phase !== PHASES.MODAL) return false;

      if (options && options.startPlaying === true) {
        phase = PHASES.PLAYING;
      } else {
        phase = returnPhase || PHASES.TITLE;
      }

      resumeRemainingMs = 0;
      return true;
    }

    return {
      getState,
      startGame,
      pause,
      resume,
      tick,
      openModal,
      closeModal,
    };
  }

  const API = { PHASES, RESUME_COUNTDOWN_MS, createFlowController };

  globalThis.AbyssFlow = API;
  if (typeof module !== 'undefined') module.exports = API;
})();
