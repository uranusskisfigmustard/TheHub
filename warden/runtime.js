// Deferred scripts register in document order. Start only once all owners exist.
window.Warden = (() => {
  'use strict';
  const modules = new Map(),
    refreshers = [],
    locks = [];
  const key = 'mothership_hub_warden_session_v1',
    expiryKey = 'mothership_hub_warden_session_expiry_v1';
  const sharedReads = new Set([
    'wardenversion',
    'wardennpcfeed',
    'wardenfactionfeed',
    'wardenprogressionfeed',
    'wardennpcportraitmanifest',
  ]);
  let generation = 0,
    token = '',
    expiry = 0,
    timer,
    reads,
    started = false;
  const session = () => (token && Date.now() < expiry && localStorage.getItem(key) === token ? token : '');
  function clear() {
    ++generation;
    clearTimeout(timer);
    // A different tab may have just installed a newer session.
    if (!token || token === localStorage.getItem(key)) {
      localStorage.removeItem(key);
      localStorage.removeItem(expiryKey);
    }
    token = '';
    expiry = 0;
    locks.forEach((fn) => fn());
  }
  function unlock(value, expiresAt) {
    const end = Number(expiresAt);
    if (!value || !Number.isFinite(end) || end <= Date.now()) throw Error('Warden session expired.');
    ++generation;
    token = value;
    expiry = end;
    localStorage.setItem(key, token);
    localStorage.setItem(expiryKey, String(end));
    clearTimeout(timer);
    function check() {
      if (!session()) app.console.lock();
      else timer = setTimeout(check, Math.min(expiry - Date.now(), 2147483647));
    }
    check();
  }
  function restore() {
    const value = localStorage.getItem(key),
      end = Number(localStorage.getItem(expiryKey));
    if (!value || !Number.isFinite(end) || end <= Date.now() + 5000) return false;
    unlock(value, end);
    return true;
  }
  async function request(action, fields = {}, options) {
    const epoch = generation;
    if (action !== 'wardenauth' && (!session() || fields.session !== token))
      throw Error('Warden authentication required.');
    // Only synchronous subscribers to the same refresh can share a read.
    // Never cache previews, transaction checks, subsequent reads or writes.
    const id = reads && sharedReads.has(action) && JSON.stringify([action, fields]);
    let pending = id && reads.get(id);
    if (!pending) {
      pending = window.HubApi.requestOnce(action, fields, options);
      if (id) reads.set(id, pending);
    }
    const result = await pending;
    if (epoch !== generation || (action !== 'wardenauth' && !session()))
      throw Error('Session changed. Check the audit before retrying any operation.');
    return result;
  }
  function refreshed(feed, manual) {
    reads = new Map();
    try {
      refreshers.forEach((fn) => fn(feed, manual));
    } finally {
      reads = null;
    }
  }
  function atLeast(version, minimum) {
    const a = String(version || '0')
        .split('.')
        .map(Number),
      b = String(minimum).split('.').map(Number);
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      const diff = (a[i] || 0) - (b[i] || 0);
      if (diff) return diff > 0;
    }
    return true;
  }
  const esc = (s) =>
    String(s ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const app = {
    esc,
    session,
    unlock,
    clear,
    restore,
    request,
    refreshed,
    atLeast,
    onRefresh: (fn) => refreshers.push(fn),
    onLock: (fn) => locks.push(fn),
  };
  function define(name, install) {
    if (started || modules.has(name)) throw Error('Duplicate or late module ' + name);
    modules.set(name, install);
  }
  function start(expected) {
    if (started) return;
    started = true;
    try {
      if (!window.HubApi?.requestOnce || [...modules.keys()].join(' ') !== expected.join(' '))
        throw Error('Incomplete Warden load');
      for (const [name, install] of modules) app[name] = install(app);
      window.addEventListener('storage', (e) => {
        if (token && (!e.key || e.key === key || e.key === expiryKey)) app.console.lock();
      });
      window.addEventListener('pageshow', () => {
        if (token && !session()) app.console.lock();
      });
      app.console.start();
    } catch (e) {
      document.getElementById('authBtn').disabled = true;
      document.getElementById('console').classList.add('hidden');
      document.getElementById('status').textContent = 'WARDEN CONSOLE LOAD ERROR — RELOAD CONSOLE';
      throw e;
    }
  }
  return Object.freeze({ define, start });
})();
