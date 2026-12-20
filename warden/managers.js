Warden.define('managers', (app) => {
  'use strict';

  const WK = 'mothership_hub_warden_workspace_v2';
  const NK = 'mothership_hub_warden_selected_npc_v2';
  const FK = 'mothership_hub_warden_selected_faction_v2';
  const $ = (id) => document.getElementById(id);
  const npcMeta = new Map();
  const facMeta = new Map();
  let factionRestrictions = [];
  let metaLoading = false,
    metaLoaded = false,
    managerScheduled = false;

  function safeGet(k) {
    try {
      return sessionStorage.getItem(k) || '';
    } catch (_) {
      return '';
    }
  }
  function safeSet(k, v) {
    try {
      sessionStorage.setItem(k, String(v || ''));
    } catch (_) {}
  }
  function safeRemove(k) {
    try {
      sessionStorage.removeItem(k);
    } catch (_) {}
  }
  function clearUiState() {
    [WK, NK, FK].forEach(safeRemove);
  }

  function restoreWorkspace() {
    const saved = safeGet(WK);
    if (!saved) return;
    const b = document.querySelector(`.wc-workspace-btn[data-workspace="${CSS.escape(saved)}"]`);
    if (b && !b.classList.contains('active')) b.click();
  }
  function persistWorkspace() {
    const active = document.querySelector('.wc-workspace-btn.active');
    if (!active) return;
    const key = active.dataset.workspace || 'dashboard';
    safeSet(WK, key);
    document.body.dataset.wcWorkspace = key;
  }
  function wrapMaster(list, type) {
    if (!list || list.closest('.wc-master-column')) return;
    const grid = list.parentElement;
    if (!grid) return;
    const col = document.createElement('div');
    col.className = 'wc-master-column';
    col.dataset.master = type;
    const tools = document.createElement('div');
    tools.className = 'wc-master-tools';
    const input = document.createElement('input');
    input.className = 'wc-master-search';
    input.type = 'search';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.placeholder =
      type === 'npc'
        ? 'SEARCH NPCS — NAME / ROLE / FACTION / LOCATION / STATUS'
        : 'SEARCH FACTIONS / INSTITUTIONS';
    input.setAttribute('aria-label', input.placeholder);
    const count = document.createElement('span');
    count.className = 'wc-master-count';
    tools.append(input, count);
    grid.insertBefore(col, list);
    col.append(tools, list);
    input.addEventListener('input', () => filterMaster(type));
  }
  function normalize(v) {
    return String(v ?? '')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
  }
  function nonempty(v) {
    const x = normalize(v);
    return x && x !== '—' && x !== 'none' && x !== 'no restrictions' && x !== 'unknown';
  }
  function chip(text, kind = '') {
    const s = document.createElement('span');
    s.className = 'wc-chip' + (kind ? ' ' + kind : '');
    s.textContent = text;
    return s;
  }

  function annotateNpcList() {
    const list = $('npcList');
    if (!list) return;
    list.querySelectorAll('.npcitem[data-npc]').forEach((item) => {
      const name = item.dataset.npc || '';
      const m = npcMeta.get(name) || {};
      item.dataset.wcSearch = normalize(
        [
          item.textContent,
          m.role,
          m.faction,
          m.location,
          m.culturalOrigin,
          m.availability,
          m.currentState,
          m.openObligation,
        ].join(' '),
      );
      let row = item.querySelector('.wc-chiprow');
      if (!row) {
        row = document.createElement('div');
        row.className = 'wc-chiprow';
        item.appendChild(row);
      }
      row.innerHTML = '';
      const av = String(m.availability || '').toUpperCase();
      if (av)
        row.appendChild(
          chip(av, av === 'AVAILABLE' ? 'ok' : av === 'UNAVAILABLE' ? 'bad' : av === 'LIMITED' ? 'warn' : ''),
        );
      if (nonempty(m.openObligation)) row.appendChild(chip('OPEN OBLIGATION', 'warn'));
    });
  }
  function hasActiveRestriction(m) {
    return factionRestrictions.some(
      (r) =>
        String(r.status || '').toUpperCase() === 'ACTIVE' &&
        (r.scopeValue === m.name || r.scopeValue === m.canonicalName),
    );
  }
  function annotateFactionList() {
    const list = $('facList');
    if (!list) return;
    list.querySelectorAll('.facitem[data-fac]').forEach((item) => {
      const key = item.dataset.fac || '';
      const m = facMeta.get(key) || {};
      item.dataset.wcSearch = normalize(
        [
          item.textContent,
          m.name,
          m.canonicalName,
          m.classification,
          m.organizationForm,
          m.access,
          m.privileges,
          m.restrictions,
          m.nextGate,
          m.currentNeed,
        ].join(' '),
      );
      let row = item.querySelector('.wc-chiprow');
      if (!row) {
        row = document.createElement('div');
        row.className = 'wc-chiprow';
        item.appendChild(row);
      }
      row.innerHTML = '';
      if (m.organizationForm) row.appendChild(chip(String(m.organizationForm).toUpperCase()));
      if (hasActiveRestriction(m)) row.appendChild(chip('ACTIVE RESTRICTION', 'warn'));
    });
  }
  function filterMaster(type) {
    const list = type === 'npc' ? $('npcList') : $('facList');
    if (!list) return;
    const input = list.closest('.wc-master-column')?.querySelector('.wc-master-search');
    const q = normalize(input?.value || '');
    let shown = 0,
      total = 0;
    list.querySelectorAll(type === 'npc' ? '.npcitem[data-npc]' : '.facitem[data-fac]').forEach((item) => {
      total++;
      const visible = !q || normalize(item.dataset.wcSearch || item.textContent).includes(q);
      item.hidden = !visible;
      if (visible) shown++;
    });
    const c = list.closest('.wc-master-column')?.querySelector('.wc-master-count');
    if (c) c.textContent = q ? `${shown}/${total}` : `${total}`;
  }
  function rememberSelections() {
    document.querySelectorAll('#npcList .npcitem[data-npc]').forEach((x) => {
      if (x.dataset.wcRemember === '1') return;
      x.dataset.wcRemember = '1';
      x.addEventListener('click', () => safeSet(NK, x.dataset.npc || ''));
    });
    document.querySelectorAll('#facList .facitem[data-fac]').forEach((x) => {
      if (x.dataset.wcRemember === '1') return;
      x.dataset.wcRemember = '1';
      x.addEventListener('click', () => safeSet(FK, x.dataset.fac || ''));
    });
  }
  function restoreSelection(type) {
    const list = type === 'npc' ? $('npcList') : $('facList');
    if (!list) return;
    const key = safeGet(type === 'npc' ? NK : FK);
    if (!key) return;
    const selector =
      type === 'npc' ? `.npcitem[data-npc="${CSS.escape(key)}"]` : `.facitem[data-fac="${CSS.escape(key)}"]`;
    const target = list.querySelector(selector);
    if (target && !target.classList.contains('active')) target.click();
  }
  function enhanceManagers() {
    wrapMaster($('npcList'), 'npc');
    wrapMaster($('facList'), 'fac');
    annotateNpcList();
    annotateFactionList();
    rememberSelections();
    filterMaster('npc');
    filterMaster('fac');
    restoreSelection('npc');
    restoreSelection('fac');
    installContextActions();
  }
  function scheduleManagers() {
    if (managerScheduled) return;
    managerScheduled = true;
    setTimeout(() => {
      managerScheduled = false;
      enhanceManagers();
    }, 45);
  }

  async function loadMeta(refresh = false) {
    if (metaLoading || !app.session() || (!refresh && metaLoaded)) return;
    metaLoading = true;
    if (refresh) {
      metaLoaded = false;
      npcMeta.clear();
      facMeta.clear();
      factionRestrictions = [];
    }
    let got = false;
    try {
      const [n, f] = await Promise.allSettled([
        app.request('wardennpcfeed', { session: app.session() }),
        app.request('wardenfactionfeed', { session: app.session() }),
      ]);
      if (n.status === 'fulfilled' && n.value?.ok) {
        got = true;
        npcMeta.clear();
        (n.value.npcs || []).forEach((x) => npcMeta.set(String(x.name || ''), x));
      }
      if (f.status === 'fulfilled' && f.value?.ok) {
        got = true;
        facMeta.clear();
        (f.value.factions || []).forEach((x) => {
          facMeta.set(String(x.name || ''), x);
          if (x.canonicalName) facMeta.set(String(x.canonicalName), x);
        });
        factionRestrictions = Array.isArray(f.value.restrictions) ? f.value.restrictions : [];
      }
      if (got) {
        metaLoaded = true;
        scheduleManagers();
      }
    } finally {
      metaLoading = false;
    }
  }

  function installContextAction(detailId, sourceId, label, className) {
    const d = $(detailId),
      source = $(sourceId);
    if (!d || !source || !d.querySelector('.title')) return;
    let b = d.querySelector('.' + className);
    if (!b) {
      b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn primary wc-context-action ' + className;
      b.textContent = label;
      b.addEventListener('click', () => source.click());
      d.appendChild(b);
    }
    b.disabled = source.disabled;
  }
  function installContextActions() {
    installContextAction('npcDetail', 'npcEdit', 'UPDATE NPC', 'wc-npc-action');
    installContextAction('facDetail', 'facEdit', 'UPDATE PRESSURE', 'wc-fac-action');
  }

  function quietStatus(id) {
    const el = $(id);
    if (!el) return;
    const text = String(el.textContent || '').trim();
    if (!text) return;
    const success = /\bBACKEND\s+\d/i.test(text) && !/required|unavailable|error|not available/i.test(text);
    if (success) {
      el.dataset.wcQuietOriginal = text;
      el.title = text;
      el.classList.add('wc-ready');
    } else {
      el.classList.remove('wc-ready');
      if (el.dataset.wcQuietOriginal) {
        delete el.dataset.wcQuietOriginal;
        el.removeAttribute('title');
      }
    }
  }
  function quietStatuses() {
    ['npcStatus', 'facStatus', 'progStatus', 'adjustStatus', 'sessionCloseVersion'].forEach(quietStatus);
  }
  function watchStatuses() {
    ['npcStatus', 'facStatus', 'progStatus', 'adjustStatus', 'sessionCloseVersion'].forEach((id) => {
      const el = $(id);
      if (!el || el.dataset.wcQuietWatch === '1') return;
      el.dataset.wcQuietWatch = '1';
      new MutationObserver(() => setTimeout(() => quietStatus(id), 0)).observe(el, {
        childList: true,
        characterData: true,
        subtree: true,
      });
    });
  }

  function section(title, open = false) {
    const box = document.createElement('section');
    box.className = 'wc-session-section' + (open ? ' open' : '');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'wc-session-toggle';
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    btn.innerHTML = `<span>${title}</span><span class="wc-session-arrow">${open ? '▾' : '▸'}</span>`;
    const body = document.createElement('div');
    body.className = 'wc-session-body';
    const grid = document.createElement('div');
    grid.className = 'wc-session-grid';
    body.appendChild(grid);
    box.append(btn, body);
    btn.addEventListener('click', () => {
      box.classList.toggle('open');
      const x = box.classList.contains('open');
      btn.setAttribute('aria-expanded', x ? 'true' : 'false');
      btn.querySelector('.wc-session-arrow').textContent = x ? '▾' : '▸';
    });
    return { box, grid };
  }
  function moveField(grid, id) {
    const el = $(id),
      label = el?.closest('label');
    if (label) grid.appendChild(label);
  }
  function sectionSessionClose() {
    const grid = document.querySelector('#sessionCloseModal .sessionclose-grid');
    if (!grid || $('wcSessionSections')) return;
    const host = document.createElement('div');
    host.id = 'wcSessionSections';
    host.className = 'wc-session-sections';
    grid.insertAdjacentElement('beforebegin', host);
    const specs = [
      ['SESSION IDENTITY', true, ['scNumber', 'scTitle', 'scRealDate', 'scLocations', 'scStart', 'scEnd']],
      ['WHAT HAPPENED', false, ['scSummary', 'scDecisions', 'scDiscoveries']],
      ['NPCS / RELATIONSHIPS', false, ['scNpc']],
      ['CHARACTER STATE', false, ['scStatus']],
      ['REWARDS / OBLIGATIONS', false, ['scRewards', 'scObligations']],
      ['CONTINUITY / UNRESOLVED', false, ['scUnresolved']],
      ['REQUIRED SOURCE UPDATES', false, ['scUpdates']],
    ];
    let characterGrid = null;
    specs.forEach(([title, open, ids]) => {
      const s = section(title, open);
      ids.forEach((id) => moveField(s.grid, id));
      host.appendChild(s.box);
      if (title === 'CHARACTER STATE') characterGrid = s.grid;
    });
    const structured = $('scStructuredState');
    if (structured && characterGrid) characterGrid.insertBefore(structured, characterGrid.firstChild);
    grid.classList.add('wc-session-original-grid');
  }

  function apply() {
    sectionSessionClose();
    enhanceManagers();
    quietStatuses();
    watchStatuses();
    installContextActions();
  }

  apply();
  let restored = false;
  document.addEventListener('warden:workspace', () => {
    if (restored && app.session()) persistWorkspace();
  });
  app.onRefresh(() => {
    if (!restored) {
      restoreWorkspace();
      restored = true;
      persistWorkspace();
    }
    loadMeta(true);
    quietStatuses();
  });
  app.onLock(() => {
    restored = false;
    clearUiState();
    delete document.body.dataset.wcWorkspace;
    npcMeta.clear();
    facMeta.clear();
    factionRestrictions = [];
    metaLoaded = false;
  });
  const npcList = $('npcList');
  if (npcList) new MutationObserver(scheduleManagers).observe(npcList, { childList: true });
  const facList = $('facList');
  if (facList) new MutationObserver(scheduleManagers).observe(facList, { childList: true });
  const npcDetail = $('npcDetail');
  if (npcDetail)
    new MutationObserver(() => setTimeout(installContextActions, 25)).observe(npcDetail, {
      childList: true,
      subtree: false,
    });
  const facDetail = $('facDetail');
  if (facDetail)
    new MutationObserver(() => setTimeout(installContextActions, 25)).observe(facDetail, {
      childList: true,
      subtree: false,
    });
  ['npcEdit', 'facEdit'].forEach((id) => {
    const el = $(id);
    if (el)
      new MutationObserver(installContextActions).observe(el, {
        attributes: true,
        attributeFilter: ['disabled'],
      });
  });
});

Warden.define('evidence', (app) => {
  'use strict';
  const LABELS = ['Reliability', 'Safety', 'Worker Fairness', 'Discretion', 'Legal / Commercial'];
  function esc(s) {
    return String(s ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  }
  function improve() {
    const box = document.getElementById('progRep');
    if (!box) return;
    box.querySelectorAll('tr').forEach((tr) => {
      const td = tr.children[1];
      if (!td || td.dataset.evidenceLabels === '1') return;
      const raw = (td.textContent || '').trim();
      const vals = raw.split('/').map((s) => s.trim());
      if (vals.length !== 5) return;
      td.innerHTML = LABELS.map(
        (label, i) =>
          `<div class="progmini"><span class="label">${esc(label)}</span> ${esc(vals[i] || '—')}</div>`,
      ).join('');
      td.dataset.evidenceLabels = '1';
    });
  }
  const obs = new MutationObserver(improve);
  function boot() {
    const root = document.getElementById('progressionManager') || document.body;
    obs.observe(root, { childList: true, subtree: true });
    improve();
    document.addEventListener(
      'click',
      (e) => {
        if (e.target.closest('#refresh')) setTimeout(improve, 700);
      },
      true,
    );
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
});
