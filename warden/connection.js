Warden.define('connection', (app) => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  let lastState = '';
  function ensureConnectionBadge() {
    const top = document.querySelector('header .top .actions');
    if (!top) return null;
    let badge = $('wcConnectionState');
    if (!badge) {
      badge = document.createElement('span');
      badge.id = 'wcConnectionState';
      badge.className = 'wc-connection-state';
      badge.setAttribute('aria-live', 'polite');
      top.prepend(badge);
    }
    return badge;
  }

  function set(state) {
    $('shipRepairEditor')?.classList.toggle('hidden', state === 'AUTH');
    $('console').inert = state !== 'READY';
    const nav = $('wardenWorkspaceNav');
    if (nav) nav.inert = state !== 'READY';
    if ($('wcOpsBar')) $('wcOpsBar').inert = state !== 'READY';
    const body = document.body;
    const consoleEl = $('console');
    if (!body) return;

    body.classList.toggle('wc-backend-pending', state === 'CONNECTING');
    body.classList.toggle('wc-backend-error', state === 'ERROR');
    body.dataset.wardenConnection = state.toLowerCase();
    consoleEl?.setAttribute('aria-busy', state === 'CONNECTING' ? 'true' : 'false');

    const badge = ensureConnectionBadge();
    if (badge) {
      badge.dataset.state = state.toLowerCase();
      badge.textContent =
        state === 'READY'
          ? 'BACKEND READY'
          : state === 'CONNECTING'
            ? 'CONNECTING'
            : state === 'ERROR'
              ? 'BACKEND ERROR'
              : 'LOCKED';
    }

    if (state !== lastState) {
      lastState = state;
      try {
        performance.mark('warden-connection-' + state.toLowerCase());
      } catch (_) {}
    }
  }

  return { set };
});
