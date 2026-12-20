(() => {
  'use strict';

  const BUILD = '20261220-validated-exports';

  const esc = value => String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');

  const names = { john: 'JOHN SOBIESKI', prue: 'PRUDENCE GREYMORE', cassidy: 'CASSIDY WRIGHT', business: 'GSC' };
  const players = ['john', 'prue', 'cassidy'];
  function validated(item) {
    const key = item?.key === 'cassidy-wright' ? 'cassidy' : item?.key;
    const asOf = item?.asOf;
    const text = item?.statementText;
    if (!Object.hasOwn(names, key) || names[key] !== item.character ||
        typeof asOf !== 'string' || !/^\d{4}-\d{3}$/.test(asOf) ||
        typeof text !== 'string') throw Error('Statement identity or date mismatch.');
    const [year, day] = asOf.split('-').map(Number);
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    const body = text.replace(/^\uFEFF?\u200B?/, '');
    const heading = key === 'business' ? 'BUSINESS ACCOUNT / CREDIT' : 'CLAIMS REGISTRY / RECOVERY DEBT';
    if (!year || day < 1 || day > (leap ? 366 : 365) ||
        !body.startsWith('== HUB ' + heading + ' ==\n') || !body.endsWith('> _') ||
        /#(?:REF!|N\/A|VALUE!|DIV\/0!|ERROR!|NAME\?|NUM!|NULL!)/.test(body))
      throw Error('Invalid statement.');
    for (const [field, value] of [['SUBJECT', names[key]], ['AS OF', asOf]]) {
      const matches = body.split('\n').filter(line => line.startsWith(field + ':'));
      if (matches.length !== 1 || matches[0].slice(field.length + 1).trim() !== value)
        throw Error('Statement header mismatch.');
    }
    return { key, character: names[key], asOf, statementText: body };
  }

  function normalizeThreshold(statementText) {
    const text = String(statementText || '');
    const principalMatch = text.match(/^PRINCIPAL:\s*([\d,]+(?:\.\d+)?)\s+CR$/m);
    const nextMatch = text.match(/^NEXT:\s+(12,000\.0|6,000\.0) CR \/ [\d,]+(?:\.\d+)? CR TO THRESHOLD$/m);
    if (!principalMatch || !nextMatch) return text;

    const principal = Number(principalMatch[1].replaceAll(',', ''));
    if (!Number.isFinite(principal) || principal <= 6000) return text;

    const threshold = principal > 12000 ? 12000 : 6000;
    const corrected = `NEXT:      ${threshold.toLocaleString('en-US', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1
    })} CR / ${(principal - threshold).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })} CR TO THRESHOLD`;
    return text.replace(/^NEXT:.*$/m, corrected);
  }

  function displayText(row) {
    return ['john', 'prue'].includes(row.key) ? normalizeThreshold(row.statementText) : row.statementText;
  }

  function personalBatch(items) {
    if (!Array.isArray(items) || items.length !== players.length) throw Error('Incomplete roster.');
    const batch = items.map(validated);
    if (!players.every(key => batch.some(row => row.key === key)) ||
        batch.some(row => row.asOf !== batch[0].asOf)) throw Error('Invalid roster.');
    return batch;
  }

  function render(root, options = {}) {
    if (!root) throw new Error('Statements root is unavailable.');
    if (root.dataset.rendered === 'true') return;

    const api = String(options.api || '').trim();
    const cacheKey = String(options.cacheKey || '').trim();
    const legacyCacheKeys = Array.isArray(options.legacyCacheKeys) ? options.legacyCacheKeys : [];

    if (!api) throw new Error('Statements API endpoint is unavailable.');
    if (!cacheKey) throw new Error('Statements cache key is unavailable.');

    const view = root.querySelector('[data-statement-view]');
    const status = root.querySelector('[data-statement-status]');
    const who = root.querySelector('[data-statement-who]');
    const john = root.querySelector('[data-statement-character="john"]');
    const prue = root.querySelector('[data-statement-character="prue"]');
    const cassidy = root.querySelector('[data-statement-character="cassidy"]');
    const business = root.querySelector('[data-statement-character="business"]');
    const printButton = root.querySelector('[data-statement-print]');
    const refresh = root.querySelector('[data-statement-refresh]');

    if (!view || !status || !who || !john || !prue || !cassidy || !printButton || !refresh) {
      throw new Error('Statements page controls are incomplete.');
    }

    for (const key of legacyCacheKeys) {
      try { localStorage.removeItem(key); } catch (_) {}
    }

    let rows = {};
    let selected = 'prue';
    const sources = {};
    let requestSerial = 0;
    let liveRequest = 0;
    let snapshotController = null;

    function renderView() {
      const row = rows[selected];

      john.classList.toggle('active', selected === 'john');
      prue.classList.toggle('active', selected === 'prue');
      cassidy.classList.toggle('active', selected === 'cassidy');
      if (business) business.classList.toggle('active', selected === 'business');
      john.setAttribute('aria-pressed', selected === 'john' ? 'true' : 'false');
      prue.setAttribute('aria-pressed', selected === 'prue' ? 'true' : 'false');
      cassidy.setAttribute('aria-pressed', selected === 'cassidy' ? 'true' : 'false');
      if (business) business.setAttribute('aria-pressed', selected === 'business' ? 'true' : 'false');

      if (!row) {
        view.innerHTML = '<div class="statement-error">Statement information unavailable.</div>';
        who.textContent = '';
        status.textContent = 'STATEMENT INFORMATION UNAVAILABLE';
        return;
      }

      const displayState = sources[selected];
      status.textContent = `${displayState ? displayState + ' // ' : ''}AS OF ${row.asOf || '—'}`;
      who.textContent = row.character || '';
      view.innerHTML = `<article class="statement-sheet" tabindex="0" aria-label="Account statement"><pre>${esc(displayText(row))}</pre></article>`;
    }

    function setRefreshBusy(busy) {
      refresh.disabled = busy;
      refresh.textContent = busy ? 'REFRESHING…' : 'REFRESH';
    }

    function cacheRows(data) {
      try { localStorage.setItem(cacheKey, JSON.stringify(data)); } catch (_) {}
    }

    const stale = 'CACHED / STALE';
    const snapshot = 'SNAPSHOT / MAY BE STALE';

    // The three personal statements form one export. GSC publishes independently.
    function accept(items, label, corporate = false) {
      const expected = corporate ? ['business'] : players;
      if (items.length !== expected.length) return false;
      const batch = corporate ? items.map(validated) : personalBatch(items);
      if (!expected.every(key => batch.some(row => row.key === key))) return false;
      if (batch.some(row => row.asOf !== batch[0].asOf || rows[row.key]?.asOf > row.asOf)) return false;
      for (const row of batch) {
        const old = rows[row.key];
        if (old?.asOf === row.asOf && old.wasLive && label === snapshot) {
          if (old.statementText !== row.statementText) sources[row.key] = 'CACHED / SAME-DAY SNAPSHOT DIFFERS';
          continue;
        }
        rows[row.key] = { ...row, wasLive: label === 'LIVE' ||
          (label === stale && items.find(x => x.key === row.key)?.wasLive === true) };
        sources[row.key] = label;
      }
      if (label !== stale) cacheRows(rows);
      renderView();
      return true;
    }

    function apply(payload, label) {
      if (payload?.ok !== true || !Array.isArray(payload.statements)) return;
      const list = payload.statements;
      if (list.some(x => !Object.hasOwn(names, x?.key) && x?.key !== 'cassidy-wright')) return;
      try { accept(list.filter(x => x.key !== 'business'), label); } catch (_) {}
      if (label === 'LIVE') {
        try { accept(list.filter(x => x.key === 'business'), label, true); } catch (_) {}
      }
    }

    function clearLiveRequest() {
      // Invalidate earlier callbacks; their transport cleans up on response/timeout.
      liveRequest++;
    }

    function cancelAll() {
      clearLiveRequest();

      if (snapshotController) {
        try { snapshotController.abort(); } catch (_) {}
        snapshotController = null;
      }
    }

    function restore() {
      if (Object.keys(rows).length) return;
      try {
        const cached = JSON.parse(localStorage.getItem(cacheKey) || '{}');
        try { accept(players.map(key => cached[key]), stale); } catch (_) {}
        if (cached.business) accept([cached.business], stale, true);
      } catch (_) {}
    }

    async function requestLive(serial) {
      const generation = ++liveRequest;
      const current = () => serial === requestSerial && generation === liveRequest;
      try {
        if (!window.HubWardenApi || window.HubWardenApi.endpoint !== api) throw Error('Transport unavailable.');
        const payload = await window.HubWardenApi.requestOnce('statements', {}, { timeoutMs: 12000 });
        if (current()) apply(payload, 'LIVE');
      } catch (_) {
        // Keep the last validated rows and their explicit snapshot or stale labels.
      } finally {
        if (current()) {
          setRefreshBusy(false);
          renderView();
        }
      }
    }

    async function snapshotRead(serial, corporate, signal) {
      try {
        const payload = await window.HubData.read(corporate ? 'business-statement' : 'player-statements', signal);
        if (serial !== requestSerial || payload?.ok !== true) return;
        if (corporate) {
          if (sources.business !== 'LIVE') accept([payload.statement], snapshot, true);
        } else if (payload.count === players.length) apply(payload, snapshot);
      } catch (_) {
        // Invalid or unreachable snapshots cannot replace validated data.
      }
    }

    async function load() {
      const serial = ++requestSerial;
      cancelAll();
      restore();
      for (const key of Object.keys(rows)) sources[key] = stale;
      setRefreshBusy(true);
      renderView();
      if (!rows[selected]) status.textContent = 'REFRESHING STATEMENTS…';
      snapshotController = new AbortController();
      const signal = snapshotController.signal;
      if (business) snapshotRead(serial, true, signal);
      await snapshotRead(serial, false, signal);
      if (serial === requestSerial) await requestLive(serial);
    }

    john.addEventListener('click', () => {
      selected = 'john';
      renderView();
    });

    prue.addEventListener('click', () => {
      selected = 'prue';
      renderView();
    });

    cassidy.addEventListener('click', () => {
      selected = 'cassidy';
      renderView();
    });

    if (business) business.addEventListener('click', () => {
      selected = 'business';
      renderView();
    });

    printButton.addEventListener('click', () => window.print());
    refresh.addEventListener('click', load);

    root.dataset.rendered = 'true';
    load();
  }

  window.HubStatementsContent = Object.freeze({
    build: BUILD,
    personalBatch,
    displayText,
    render
  });
})();
