(function () {
  'use strict';

  let activeSession;

  function createSession({ variant }) {
    const sid = crypto.randomUUID();
    const storageKey = `playloop:${sid}`;
    const events = [];
    let startedAt = performance.now();
    let storageFailed = false;

    function record(e, p = {}) {
      try {
        const now = performance.now();
        if (events.length === 0 && e === 'session_start') startedAt = now;
        events.push({ sid, t: now - startedAt, e, v: variant, p: JSON.parse(JSON.stringify(p)) });
        if (!storageFailed) {
          try {
            const storage = globalThis.localStorage;
            if (!storage) throw new Error('localStorage unavailable');
            storage.setItem(storageKey, JSON.stringify(events));
          } catch (error) {
            storageFailed = true;
            console.warn('Playloop keeps this session in memory.', error);
          }
        }
      } catch (error) {
        console.warn('Playloop could not record an event.', error);
      }
    }

    function exportSession() {
      return {
        version: 1,
        exported_at: new Date().toISOString(),
        variant,
        events: structuredClone(events),
      };
    }

    function downloadSession() {
      const body = new Blob([JSON.stringify(exportSession(), null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(body);
      const link = document.createElement('a');
      link.href = url;
      link.download = `playloop-${variant}-${sid.slice(0, 8)}.json`;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 0);
    }

    activeSession = { record, exportSession, downloadSession };
    return activeSession;
  }

  const API = {
    createSession,
    record: (e, p) => activeSession?.record(e, p),
    exportSession: () => activeSession?.exportSession(),
    downloadSession: () => activeSession?.downloadSession(),
  };
  globalThis.PlayloopSession = API;
  if (typeof module !== 'undefined') module.exports = API;
})();
