// Only the six approved, public JSON mirrors. Never use this for service calls.
window.HubData = (() => {
  'use strict';
  const allowed = new Set([
    'campaign-date',
    'hub-news',
    'shared-equipment',
    'player-contacts',
    'player-statements',
    'business-statement',
  ]);
  async function read(name, signal) {
    if (!allowed.has(name)) throw new Error('Unknown public export.');
    const controller = new AbortController();
    const abort = () => controller.abort();
    if (signal?.aborted) abort();
    else signal?.addEventListener('abort', abort, { once: true });
    const timer = setTimeout(abort, 7000);
    try {
      const response = await fetch('./data/' + name + '.json?ts=' + Date.now(), {
        cache: 'no-store',
        credentials: 'omit',
        redirect: 'error',
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) throw new Error('Public export unavailable.');
      return await response.json();
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', abort);
    }
  }
  return Object.freeze({ read });
})();
