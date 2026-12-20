Warden.define('dashboard', (app) => {
  'use strict';

  const EK = 'mothership_hub_warden_session_expiry_v1';
  const RECENT_KEY = 'mothership_hub_warden_recent_v3';
  const CONTEXT_KEY = 'mothership_hub_warden_context_v3';
  const $ = (id) => document.getElementById(id);

  const STATE = {
    feed: null,
    npc: null,
    faction: null,
    progression: null,
    sessionContext: null,
    version: null,
    portraitManifest: null,
    loading: false,
    loaded: false,
    searchIndex: [],
    currentContext: null,
    recent: [],
    enhanceTimer: null,
  };

  function normalize(v) {
    return String(v ?? '')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
  }
  function esc(s) {
    return String(s ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot', "'": '&#39;' })[c],
    );
  }
  function nonempty(v) {
    const x = normalize(v);
    return Boolean(x && x !== '—' && x !== 'none' && x !== 'unknown' && x !== 'no restrictions');
  }
  function safeParse(raw, fallback) {
    try {
      return JSON.parse(raw);
    } catch (_) {
      return fallback;
    }
  }
  function readSessionJson(key, fallback) {
    try {
      return safeParse(sessionStorage.getItem(key) || '', fallback);
    } catch (_) {
      return fallback;
    }
  }
  function writeSessionJson(key, value) {
    try {
      sessionStorage.setItem(key, JSON.stringify(value));
    } catch (_) {}
  }
  function clearSessionKey(key) {
    try {
      sessionStorage.removeItem(key);
    } catch (_) {}
  }
  function cssEscape(v) {
    return window.CSS?.escape ? CSS.escape(String(v)) : String(v).replace(/["\\]/g, '\\$&');
  }
  function short(v, n = 120) {
    const s = String(v ?? '')
      .replace(/\s+/g, ' ')
      .trim();
    return s.length > n ? s.slice(0, n - 1) + '…' : s;
  }
  function campaignDate() {
    return (
      STATE.feed?.campaignDate ||
      String($('date')?.textContent || '')
        .replace(/^CAMPAIGN DATE\s+/i, '')
        .trim() ||
      '—'
    );
  }

  function installOpsBar() {
    if ($('wcOpsBar')) return;
    const header = document.querySelector('header');
    if (!header) return;
    const bar = document.createElement('div');
    bar.id = 'wcOpsBar';
    bar.className = 'wc-opsbar hidden';
    bar.innerHTML = `
    <div class="wc-global-wrap">
      <input id="wcGlobalSearch" class="wc-global-search" type="search" autocomplete="off" spellcheck="false" placeholder="FIND NPC / FACTION / CONTRACT / CHARACTER" aria-label="Search Warden console records">
      <div id="wcGlobalResults" class="wc-search-results hidden"></div>
    </div>
    <div id="wcContextRail" class="wc-context-rail"><span class="wc-context-label">CONTEXT</span><span id="wcContextMain" class="wc-context-main">NO ACTIVE RECORD</span></div>
    <div id="wcSystemHealth" class="wc-health">SYSTEM CHECK</div>
    <div id="wcRecent" class="wc-recent"><span class="wc-recent-label">RECENT</span><span class="wc-recent-empty">NONE THIS SESSION</span></div>`;
    header.appendChild(bar);
    const q = $('wcGlobalSearch');
    q?.addEventListener('input', renderSearch);
    q?.addEventListener('focus', renderSearch);
    document.addEventListener(
      'click',
      (e) => {
        if (!e.target.closest('.wc-global-wrap')) $('wcGlobalResults')?.classList.add('hidden');
      },
      true,
    );
  }

  function syncOpsVisibility() {
    const unlocked = !$('console')?.classList.contains('hidden') && Boolean(app.session());
    $('wcOpsBar')?.classList.toggle('hidden', !unlocked);
  }

  function loadRemembered() {
    STATE.recent = readSessionJson(RECENT_KEY, []);
    if (!Array.isArray(STATE.recent)) STATE.recent = [];
    STATE.currentContext = readSessionJson(CONTEXT_KEY, null);
    renderRecent();
    renderContext();
  }

  function saveContext(ctx) {
    STATE.currentContext = ctx || null;
    if (ctx) writeSessionJson(CONTEXT_KEY, ctx);
    else clearSessionKey(CONTEXT_KEY);
    renderContext();
  }

  function addRecent(item) {
    if (!item || !['npc', 'faction', 'contract'].includes(item.type)) return;
    const key = item.type + '|' + item.key;
    STATE.recent = [item, ...STATE.recent.filter((x) => x && x.type + '|' + x.key !== key)].slice(0, 5);
    writeSessionJson(RECENT_KEY, STATE.recent);
    renderRecent();
  }

  function clearV3State() {
    clearSessionKey(RECENT_KEY);
    clearSessionKey(CONTEXT_KEY);
    STATE.recent = [];
    STATE.currentContext = null;
    STATE.feed =
      STATE.npc =
      STATE.faction =
      STATE.progression =
      STATE.sessionContext =
      STATE.version =
      STATE.portraitManifest =
        null;
    STATE.loaded = false;
    STATE.searchIndex = [];
    if ($('wcGlobalSearch')) $('wcGlobalSearch').value = '';
    if ($('wcGlobalResults')) {
      $('wcGlobalResults').innerHTML = '';
      $('wcGlobalResults').classList.add('hidden');
    }
    renderRecent();
    renderContext();
    syncOpsVisibility();
  }

  function renderContext() {
    const host = $('wcContextMain');
    if (!host) return;
    const c = STATE.currentContext;
    if (!c) {
      host.textContent = 'NO ACTIVE RECORD';
      return;
    }
    const type = String(c.type || '').toUpperCase();
    host.innerHTML = `<strong>${esc(type)}</strong> · ${esc(c.label || c.key || '')}${c.sub ? ` · ${esc(c.sub)}` : ''}`;
  }

  function renderRecent() {
    const host = $('wcRecent');
    if (!host) return;
    host.innerHTML = '<span class="wc-recent-label">RECENT</span>';
    if (!STATE.recent.length) {
      const e = document.createElement('span');
      e.className = 'wc-recent-empty';
      e.textContent = 'NONE THIS SESSION';
      host.appendChild(e);
      return;
    }
    STATE.recent.forEach((item) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'wc-recent-btn';
      b.textContent = `${String(item.type || '').toUpperCase()}: ${item.label || item.key}`;
      b.title = item.sub || item.label || item.key || '';
      b.addEventListener('click', () => jumpTo(item, true));
      host.appendChild(b);
    });
  }

  function buildSearchIndex() {
    const out = [];
    (STATE.npc?.npcs || []).forEach((x) =>
      out.push({
        type: 'npc',
        workspace: 'npcs',
        key: String(x.name || ''),
        label: String(x.name || ''),
        sub: [x.role, x.faction, x.location, x.availability].filter(Boolean).join(' · '),
        search: [
          x.name,
          x.role,
          x.faction,
          x.location,
          x.culturalOrigin,
          x.currentState,
          x.availability,
          x.openObligation,
        ].join(' '),
      }),
    );
    (STATE.faction?.factions || []).forEach((x) =>
      out.push({
        type: 'faction',
        workspace: 'factions',
        key: String(x.name || x.canonicalName || ''),
        label: String(x.canonicalName || x.name || ''),
        sub: [x.classification, x.organizationForm, x.access].filter(Boolean).join(' · '),
        search: [
          x.name,
          x.canonicalName,
          x.classification,
          x.organizationForm,
          x.access,
          x.privileges,
          x.restrictions,
          x.nextGate,
          x.currentNeed,
        ].join(' '),
      }),
    );
    (STATE.feed?.active || []).forEach((x) =>
      out.push({
        type: 'contract',
        workspace: 'contracts',
        mode: 'active',
        key: String(x.contractId || x.jobId || x.title || ''),
        label: String(x.title || x.contractId || x.jobId || 'Contract'),
        sub: [x.contractId || x.jobId, x.employer, x.status, 'ACTIVE'].filter(Boolean).join(' · '),
        search: [
          x.title,
          x.contractId,
          x.jobId,
          x.employer,
          (x.participants || []).join(' '),
          x.status,
          'active contract',
        ].join(' '),
      }),
    );
    (STATE.feed?.history || []).forEach((x) =>
      out.push({
        type: 'contract',
        workspace: 'contracts',
        mode: 'history',
        key: String(x.contractId || x.jobId || x.title || ''),
        label: String(x.title || x.contractId || x.jobId || 'Contract'),
        sub: [x.contractId || x.jobId, x.status, x.closedDate, 'CLOSED'].filter(Boolean).join(' · '),
        search: [
          x.title,
          x.contractId,
          x.jobId,
          x.status,
          x.closedDate,
          'closed contract recent closeout',
        ].join(' '),
      }),
    );
    (STATE.progression?.characters || []).forEach((c) => {
      const skills = (STATE.progression?.skills || [])
        .filter((x) => x.character === c.name)
        .map((x) => x.skill)
        .join(' ');
      const training = (STATE.progression?.activeTraining || [])
        .filter((x) => x.character === c.name)
        .map((x) => x.skill + ' ' + x.status)
        .join(' ');
      out.push({
        type: 'character',
        workspace: 'progression',
        key: String(c.name || ''),
        label: String(c.name || ''),
        sub: [c.credentialStage, c.debt, training].filter(Boolean).join(' · '),
        search: [c.name, c.credentialStage, c.debt, c.withholding, skills, training].join(' '),
      });
    });
    STATE.searchIndex = out.map((x) => ({
      ...x,
      _search: normalize(x.search + ' ' + x.label + ' ' + x.sub),
    }));
  }

  function scoreResult(item, q) {
    const label = normalize(item.label),
      key = normalize(item.key),
      s = item._search;
    if (label === q || key === q) return 0;
    if (label.startsWith(q) || key.startsWith(q)) return 1;
    if (label.includes(q) || key.includes(q)) return 2;
    if (s.includes(q)) return 3;
    return 99;
  }

  function renderSearch() {
    const input = $('wcGlobalSearch'),
      host = $('wcGlobalResults');
    if (!input || !host) return;
    const q = normalize(input.value);
    if (!q) {
      host.classList.add('hidden');
      host.innerHTML = '';
      return;
    }
    const matches = STATE.searchIndex
      .map((x) => ({ x, score: scoreResult(x, q) }))
      .filter((v) => v.score < 99)
      .sort((a, b) => a.score - b.score || a.x.label.localeCompare(b.x.label))
      .slice(0, 10);
    if (!matches.length) {
      host.innerHTML =
        '<div class="wc-search-result"><span class="wc-search-sub">NO MATCHING WARDEN RECORDS</span></div>';
      host.classList.remove('hidden');
      return;
    }
    host.innerHTML = matches
      .map(
        (v, i) =>
          `<button type="button" class="wc-search-result" data-wc-result="${i}"><span class="wc-search-type">${esc(v.x.type)}</span>${esc(v.x.label)}<span class="wc-search-sub">${esc(short(v.x.sub, 150))}</span></button>`,
      )
      .join('');
    host.classList.remove('hidden');
    host.querySelectorAll('[data-wc-result]').forEach((b, i) =>
      b.addEventListener('click', () => {
        jumpTo(matches[i].x, true);
        input.value = '';
        host.classList.add('hidden');
      }),
    );
  }

  function workspace(key) {
    const b = document.querySelector(`.wc-workspace-btn[data-workspace="${cssEscape(key)}"]`);
    if (b) b.click();
  }

  function flash(el) {
    if (!el) return;
    el.classList.add('wc-jump-flash');
    try {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (_) {
      el.scrollIntoView();
    }
    setTimeout(() => el.classList.remove('wc-jump-flash'), 1400);
  }

  function findContract(key, mode) {
    const arr = mode === 'history' ? STATE.feed?.history || [] : STATE.feed?.active || [];
    return arr.findIndex((x) => String(x.contractId || x.jobId || x.title || '') === String(key));
  }

  function jumpTo(item, recordRecent = false) {
    if (!item) return;
    workspace(
      item.workspace ||
        { npc: 'npcs', faction: 'factions', contract: 'contracts', character: 'progression' }[item.type] ||
        'dashboard',
    );
    setTimeout(() => {
      let target = null;
      if (item.type === 'npc') {
        target = document.querySelector(`#npcList .npcitem[data-npc="${cssEscape(item.key)}"]`);
        target?.click();
        const x = (STATE.npc?.npcs || []).find((v) => String(v.name) === String(item.key));
        saveContext({
          type: 'npc',
          key: item.key,
          label: x?.name || item.label || item.key,
          sub: [x?.role, x?.faction, x?.availability].filter(Boolean).join(' · '),
          workspace: 'npcs',
        });
      } else if (item.type === 'faction') {
        target = document.querySelector(`#facList .facitem[data-fac="${cssEscape(item.key)}"]`);
        target?.click();
        const x = (STATE.faction?.factions || []).find(
          (v) => String(v.name) === String(item.key) || String(v.canonicalName) === String(item.key),
        );
        saveContext({
          type: 'faction',
          key: x?.name || item.key,
          label: x?.canonicalName || x?.name || item.label || item.key,
          sub: [x?.classification, x?.organizationForm].filter(Boolean).join(' · '),
          workspace: 'factions',
        });
      } else if (item.type === 'contract') {
        const idx = findContract(item.key, item.mode || 'active');
        if (idx >= 0) {
          target =
            item.mode === 'history'
              ? document.querySelectorAll('#history .history')[idx]
              : document.querySelector(`[data-r="${idx}"]`)?.closest('.card');
          const x = (item.mode === 'history' ? STATE.feed?.history || [] : STATE.feed?.active || [])[idx];
          saveContext({
            type: 'contract',
            key: item.key,
            label: x?.title || item.label || item.key,
            sub: [x?.contractId || x?.jobId, x?.status, item.mode === 'history' ? 'CLOSED' : 'ACTIVE']
              .filter(Boolean)
              .join(' · '),
            workspace: 'contracts',
            mode: item.mode || 'active',
          });
        }
      } else if (item.type === 'character') {
        target = [...document.querySelectorAll('#progCharacters .progcard')].find(
          (c) => normalize(c.querySelector('strong')?.textContent) === normalize(item.key),
        );
        saveContext({
          type: 'character',
          key: item.key,
          label: item.label || item.key,
          sub: item.sub || '',
          workspace: 'progression',
        });
      }
      flash(target);
      if (recordRecent) addRecent({ ...item, label: item.label || item.key });
    }, 100);
  }

  function dashboardPanel() {
    let p = $('wcLiveDashboard');
    if (p) return p;
    const metrics = document.querySelector('#console > .metrics');
    if (!metrics) return null;
    p = document.createElement('section');
    p.id = 'wcLiveDashboard';
    p.className = 'panel';
    p.dataset.workspaces = 'dashboard';
    p.innerHTML = '<h2>Live Session</h2><div id="wcLiveGrid" class="wc-live-grid"></div>';
    metrics.insertAdjacentElement('afterend', p);
    return p;
  }

  function liveList(items, empty = 'NONE') {
    return items.length
      ? `<div class="wc-live-list">${items.map((x) => `<div>${esc(x)}</div>`).join('')}</div>`
      : `<div class="wc-live-clear">${esc(empty)}</div>`;
  }

  function renderDashboard() {
    const p = dashboardPanel(),
      grid = $('wcLiveGrid');
    if (!p || !grid) return;
    const chars = STATE.sessionContext?.characters || [];
    const training = STATE.sessionContext?.activeTraining || STATE.progression?.activeTraining || [];
    const obligations = (STATE.npc?.npcs || []).filter((x) => nonempty(x.openObligation));
    const restrictions = (STATE.faction?.restrictions || []).filter(
      (x) => String(x.status || '').toUpperCase() === 'ACTIVE',
    );
    const active = STATE.feed?.active || [];
    const stressItems = chars.map(
      (c) =>
        `${c.name}: Stress ${c.currentStress ?? '—'}${c.minimumStress !== null && c.minimumStress !== undefined ? ` (min ${c.minimumStress})` : ''}`,
    );
    const trainingItems = training
      .slice(0, 4)
      .map((t) => `${t.character || 'Crew'} — ${t.skill || 'Training'}${t.status ? ` · ${t.status}` : ''}`);
    const obligationItems = obligations
      .slice(0, 4)
      .map((x) => `${x.name} · ${x.availability || 'UNKNOWN'} — ${short(x.openObligation, 70)}`);
    const restrictionItems = restrictions
      .slice(0, 4)
      .map(
        (r) =>
          `${r.scopeValue || 'Institution'}${r.character ? ` · ${r.character}` : ''} — ${r.restrictionType || 'ACTIVE RESTRICTION'}`,
      );
    grid.innerHTML = `
    <div class="wc-live-card"><span class="label">CAMPAIGN</span><strong>${esc(campaignDate())}</strong><div class="wc-live-list"><div>${active.length} active contract${active.length === 1 ? '' : 's'}</div></div></div>
    <div class="wc-live-card"><span class="label">PC STRESS</span>${liveList(stressItems, 'NO CURRENT STRESS DATA')}</div>
    <div class="wc-live-card"><span class="label">ACTIVE TRAINING</span><strong class="wc-live-count">${training.length}</strong>${liveList(trainingItems, 'NO ACTIVE TRAINING')}</div>
    <div class="wc-live-card"><span class="label">OPEN NPC PRESSURES</span><strong class="wc-live-count">${obligations.length}</strong>${liveList(obligationItems, 'NO OPEN NPC OBLIGATIONS')}</div>
    <div class="wc-live-card"><span class="label">ACTIVE RESTRICTIONS</span><strong class="wc-live-count">${restrictions.length}</strong>${liveList(restrictionItems, 'NO ACTIVE INSTITUTIONAL RESTRICTIONS')}</div>`;
  }

  function statusElements() {
    return ['npcStatus', 'facStatus', 'progStatus', 'adjustStatus', 'sessionCloseVersion']
      .map($)
      .filter(Boolean);
  }
  function statusBad(text) {
    return /error|unavailable|required|requires backend|could not|failed/i.test(String(text || ''));
  }
  function statusGood(text) {
    return /\bBACKEND\s+\d/i.test(String(text || '')) && !statusBad(text);
  }

  function renderHealth() {
    const el = $('wcSystemHealth');
    if (!el) return;
    const version = STATE.version || {};
    const backend = String(version.serviceVersion || STATE.feed?.serviceVersion || '—');
    const warden = String(version.wardenVersion || STATE.feed?.wardenVersion || '—');
    const moduleErrors = statusElements()
      .map((x) => String(x.textContent || '').trim())
      .filter(statusBad);
    const portraitOk = Boolean(STATE.portraitManifest?.ok);
    const versionOk = backend === '7.7' && warden === '2.6';
    const ready = Boolean(app.session()) && versionOk && portraitOk && !moduleErrors.length;
    el.textContent = ready ? 'SYSTEM READY' : 'SYSTEM ATTENTION';
    el.classList.toggle('attn', !ready);
    let expiry = '—';
    try {
      const e = Number(localStorage.getItem(EK) || 0);
      if (e) expiry = new Date(e).toLocaleString();
    } catch (_) {}
    const details = [
      `Backend ${backend} / Warden ${warden}`,
      portraitOk
        ? `Portrait service: ${STATE.portraitManifest.available?.length || 0} indexed`
        : 'Portrait service: unavailable',
      `Session expires: ${expiry}`,
      ...moduleErrors.map((x) => 'Attention: ' + x),
    ];
    el.title = details.join('\n');
    statusElements().forEach((x) =>
      x.classList.toggle('wc-status-consolidated', ready && statusGood(x.textContent)),
    );
  }

  function installHealthWatch() {
    statusElements().forEach((x) => {
      if (x.dataset.wcHealthWatch === '1') return;
      x.dataset.wcHealthWatch = '1';
      new MutationObserver(() => setTimeout(renderHealth, 0)).observe(x, {
        childList: true,
        characterData: true,
        subtree: true,
      });
    });
  }

  function installReferenceToggle(detail, type) {
    if (!detail || !detail.querySelector('.title')) return;
    const existing = detail.querySelector('.wc-reference-toggle');
    const npc = type === 'npc';
    const canonLabel = detail.querySelector(npc ? '.wc-npc-canon-label' : '.wc-fac-canon-label');
    const opLabel = detail.querySelector(npc ? '.wc-npc-op-label' : '.wc-fac-op-label');
    if (!canonLabel || !opLabel) return;

    let core = detail.querySelector('.wc-live-core');
    if (!core) {
      core = document.createElement('div');
      core.className = 'wc-live-core';
      const anchor = detail.querySelector('.meta') || detail.querySelector('.title');
      anchor.insertAdjacentElement('afterend', core);
    }
    if (npc) {
      const name = detail.querySelector('.title')?.textContent?.trim() || '';
      const x = (STATE.npc?.npcs || []).find((v) => v.name === name);
      core.innerHTML = `<strong>${esc(x?.role || '—')}</strong> · ${esc(x?.faction || '—')} · ${esc(x?.location || '—')} · ${esc(x?.availability || 'UNKNOWN')}`;
    } else {
      const name = detail.querySelector('.title')?.textContent?.trim() || '';
      const x = (STATE.faction?.factions || []).find((v) => v.canonicalName === name || v.name === name);
      core.innerHTML = `<strong>${esc(x?.classification || '—')}</strong>${x?.organizationForm ? ` · ${esc(x.organizationForm)}` : ''}${x?.access ? ` · ACCESS: ${esc(short(x.access, 90))}` : ''}`;
    }

    let toggle = existing;
    if (!toggle) {
      toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.className = 'wc-reference-toggle';
      toggle.dataset.open = '0';
      toggle.innerHTML = `<span class="wc-reference-arrow">▸</span><span>${npc ? 'REFERENCE — CANON NPC MATERIAL' : 'REFERENCE — ACCESS / EVIDENCE DETAIL'}</span>`;
      core.insertAdjacentElement('afterend', toggle);
      toggle.addEventListener('click', () => setReferenceOpen(detail, type, toggle.dataset.open !== '1'));
    }
    setReferenceOpen(detail, type, toggle.dataset.open === '1');
  }

  function referenceNodes(detail, type) {
    const canon = detail.querySelector(type === 'npc' ? '.wc-npc-canon-label' : '.wc-fac-canon-label');
    const op = detail.querySelector(type === 'npc' ? '.wc-npc-op-label' : '.wc-fac-op-label');
    if (!canon || !op) return [];
    const direct = [...detail.children];
    const a = direct.indexOf(canon),
      b = direct.indexOf(op);
    if (a < 0 || b < 0 || b <= a) return [];
    return direct
      .slice(a, b)
      .filter(
        (x) =>
          type !== 'npc' ||
          (!x.classList.contains('npcportrait-wrap') && !x.classList.contains('npcportrait-status')),
      );
  }

  function setReferenceOpen(detail, type, open) {
    const toggle = detail.querySelector('.wc-reference-toggle');
    if (toggle) {
      toggle.dataset.open = open ? '1' : '0';
      const a = toggle.querySelector('.wc-reference-arrow');
      if (a) a.textContent = open ? '▾' : '▸';
    }
    referenceNodes(detail, type).forEach((x) => x.classList.toggle('wc-reference-hidden', !open));
  }

  function enhanceReferenceDetails() {
    installReferenceToggle($('npcDetail'), 'npc');
    installReferenceToggle($('facDetail'), 'faction');
  }

  function actionCommitFor(host) {
    return (
      host.querySelector('.wc-commit') ||
      ['commit', 'sessionCloseCommit', 'adjCommit', 'progCommit', 'npcCommit', 'facCommit']
        .map($)
        .find((x) => x && host.contains(x)) ||
      null
    );
  }

  function updateActionFlow(host) {
    if (!host) return;
    const commit = actionCommitFor(host);
    if (!commit) return;
    let label = host.querySelector('.wc-action-flow-state');
    if (!label) {
      label = document.createElement('div');
      label.className = 'wc-action-flow-state';
      host.insertBefore(label, host.firstChild);
    }
    const ready = !commit.disabled;
    host.classList.add('wc-action-flow');
    host.classList.toggle('preview-current', ready);
    label.textContent = ready
      ? 'PREVIEW CURRENT → COMMIT AVAILABLE'
      : 'EDIT FIELDS → PREVIEW REQUIRED → COMMIT LOCKED';
  }

  function enhanceActionFlows() {
    const hosts = new Set([...document.querySelectorAll('.mactions,.adjactions')]);
    ['commit', 'sessionCloseCommit', 'adjCommit', 'progCommit', 'npcCommit', 'facCommit'].forEach((id) => {
      const c = $(id);
      const h = c?.closest('.mactions,.adjactions') || c?.parentElement;
      if (h) hosts.add(h);
    });
    hosts.forEach((host) => {
      updateActionFlow(host);
      if (host.dataset.wcActionWatch === '1') return;
      host.dataset.wcActionWatch = '1';
      const c = actionCommitFor(host);
      if (c)
        new MutationObserver(() => updateActionFlow(host)).observe(c, {
          attributes: true,
          attributeFilter: ['disabled'],
        });
    });
  }

  function sectionHasContent(section) {
    if (!section) return false;
    const controls = [...section.querySelectorAll('input,textarea,select')].filter((x) => !x.disabled);
    return controls.some((x) => {
      if (x.type === 'checkbox' || x.type === 'radio') return x.checked;
      return nonempty(x.value);
    });
  }

  function updateSessionCues() {
    const host = $('wcSessionSections');
    if (!host) return;
    host.querySelectorAll('.wc-session-section').forEach((section) => {
      const btn = section.querySelector('.wc-session-toggle');
      if (!btn) return;
      let cue = btn.querySelector('.wc-session-cue');
      if (!cue) {
        cue = document.createElement('span');
        cue.className = 'wc-session-cue';
        const arrow = btn.querySelector('.wc-session-arrow');
        btn.insertBefore(cue, arrow);
      }
      const has = sectionHasContent(section),
        mark = has ? '✓' : '—';
      if (cue.textContent !== mark) cue.textContent = mark;
      cue.classList.toggle('has-content', has);
      cue.title = has
        ? 'This section currently contains entered/selected information.'
        : 'No entered/selected information in this section.';
    });
  }

  function installSessionCueWatch() {
    const host = $('wcSessionSections');
    if (!host || host.dataset.wcCueWatch === '1') return;
    host.dataset.wcCueWatch = '1';
    host.addEventListener('input', updateSessionCues, true);
    host.addEventListener('change', updateSessionCues, true);
    new MutationObserver(() => setTimeout(updateSessionCues, 20)).observe(host, {
      childList: true,
      subtree: true,
    });
    updateSessionCues();
  }

  function contextFromNpcClick(item) {
    const key = item.dataset.npc || '';
    const x = (STATE.npc?.npcs || []).find((v) => v.name === key);
    const ctx = {
      type: 'npc',
      workspace: 'npcs',
      key,
      label: x?.name || key,
      sub: [x?.role, x?.faction, x?.availability].filter(Boolean).join(' · '),
    };
    saveContext(ctx);
    addRecent(ctx);
  }
  function contextFromFactionClick(item) {
    const key = item.dataset.fac || '';
    const x = (STATE.faction?.factions || []).find((v) => v.name === key);
    const ctx = {
      type: 'faction',
      workspace: 'factions',
      key,
      label: x?.canonicalName || x?.name || key,
      sub: [x?.classification, x?.organizationForm].filter(Boolean).join(' · '),
    };
    saveContext(ctx);
    addRecent(ctx);
  }
  function contextFromContractButton(btn, history = false) {
    const idx = Number(btn.dataset[history ? 'amend' : 'r']);
    const x = (history ? STATE.feed?.history || [] : STATE.feed?.active || [])[idx];
    if (!x) return;
    const ctx = {
      type: 'contract',
      workspace: 'contracts',
      mode: history ? 'history' : 'active',
      key: String(x.contractId || x.jobId || x.title || ''),
      label: String(x.title || 'Contract'),
      sub: [x.contractId || x.jobId, x.status, history ? 'CLOSED' : 'ACTIVE'].filter(Boolean).join(' · '),
    };
    saveContext(ctx);
    addRecent(ctx);
  }
  function contextFromSession() {
    setTimeout(() => {
      const number = $('scNumber')?.value || '',
        title = $('scTitle')?.value || '';
      saveContext({
        type: 'session',
        workspace: 'session',
        key: number || 'session-close',
        label: title || number || 'SESSION CLOSE',
        sub: [number, campaignDate()].filter(Boolean).join(' · '),
      });
    }, 120);
  }

  function watchClicks() {
    document.addEventListener(
      'click',
      (e) => {
        const npc = e.target.closest('#npcList .npcitem[data-npc]');
        if (npc) {
          contextFromNpcClick(npc);
          return;
        }
        const fac = e.target.closest('#facList .facitem[data-fac]');
        if (fac) {
          contextFromFactionClick(fac);
          return;
        }
        const r = e.target.closest('[data-r]');
        if (r) {
          contextFromContractButton(r, false);
          return;
        }
        const a = e.target.closest('[data-amend]');
        if (a) {
          contextFromContractButton(a, true);
          return;
        }
        if (e.target.closest('#openSessionClose')) contextFromSession();
      },
      true,
    );
  }

  function scheduleEnhance() {
    clearTimeout(STATE.enhanceTimer);
    STATE.enhanceTimer = setTimeout(() => {
      enhanceReferenceDetails();
      enhanceActionFlows();
      installSessionCueWatch();
      updateSessionCues();
      installHealthWatch();
      renderHealth();
    }, 55);
  }

  async function loadData(feed, manual, refresh = true) {
    if (STATE.loading || !app.session() || (!refresh && STATE.loaded)) return;
    STATE.loading = true;
    if (refresh) STATE.loaded = false;
    try {
      const ses = app.session();
      const tasks = [
        ['version', app.request('wardenversion', { session: ses })],
        ['feed', Promise.resolve(feed)],
        ['npc', app.request('wardennpcfeed', { session: ses })],
        ['faction', app.request('wardenfactionfeed', { session: ses })],
        ['progression', app.request('wardenprogressionfeed', { session: ses })],
        ['sessionContext', app.request('wardensessionpreview', { session: ses, contextOnly: 'true' })],
        [
          'portraitManifest',
          app.request('wardennpcportraitmanifest', { session: ses, ...(manual ? { refresh: '1' } : {}) }),
        ],
      ];
      const results = await Promise.allSettled(tasks.map((x) => x[1]));
      results.forEach((r, i) => {
        const key = tasks[i][0];
        if (r.status === 'fulfilled' && r.value?.ok) STATE[key] = r.value;
        else if (refresh || !STATE[key]) STATE[key] = null;
      });
      STATE.loaded = Boolean(STATE.feed || STATE.npc || STATE.faction || STATE.progression);
      buildSearchIndex();
      renderDashboard();
      renderHealth();
      scheduleEnhance();
    } finally {
      STATE.loading = false;
    }
  }

  function syncDashboardVisibility() {
    const p = $('wcLiveDashboard');
    if (!p) return;
    const active = document.querySelector('.wc-workspace-btn.active')?.dataset.workspace || 'dashboard';
    p.classList.toggle('wc-workspace-hidden', active !== 'dashboard');
  }

  function boot() {
    installOpsBar();

    syncOpsVisibility();
    dashboardPanel();
    syncDashboardVisibility();
    enhanceActionFlows();
    scheduleEnhance();
    watchClicks();
    document.addEventListener('warden:workspace', syncDashboardVisibility);
    app.onRefresh((feed, manual) => {
      syncOpsVisibility();
      loadRemembered();
      loadData(feed, manual);
    });
    app.onLock(() => {
      clearV3State();
      syncOpsVisibility();
    });
    const npcDetail = $('npcDetail'),
      facDetail = $('facDetail');
    if (npcDetail)
      new MutationObserver(scheduleEnhance).observe(npcDetail, { childList: true, subtree: false });
    if (facDetail)
      new MutationObserver(scheduleEnhance).observe(facDetail, { childList: true, subtree: false });
  }
  boot();
});

Warden.define('missions', (app) => {
  'use strict';

  const MISSIONS = [
    {
      number: 'M1',
      title: 'Dead Air',
      status: 'CANON / PLAYED / COMPLETE',
      canonUrl: 'https://docs.google.com/document/d/1-vljSCSj6JEe7-yDzD90zQIH3RIrOhxYzoW1ZUwg_I0/edit',
      wardenUrl: '',
    },
    {
      number: 'M2',
      title: 'Witness Window',
      status: 'CANON / PLAYED / COMPLETE',
      canonUrl: 'https://docs.google.com/document/d/1ifKMBwymozsStkZnsg6kfzfEwSYmicRfrFEtV0VZhBU/edit',
      wardenUrl: 'https://docs.google.com/document/d/1ztXF1mQ7BjYA0Gi7bHT_WxtXrctV9NUTg4eMvAmv17U/edit',
    },
    {
      number: 'M3',
      title: 'The Patient in Reserve',
      status: 'CANON / PLAYED / COMPLETE',
      canonUrl: 'https://docs.google.com/document/d/1lBYOeuNpfdAWlNWnBKCCJqCj4izhlYMg6JML44fLw_Q/edit',
      wardenUrl: 'https://docs.google.com/document/d/1_uMVPLcLVN6EE7JF5t_claaRakK3K4ylWgSAgDRg74Q/edit',
    },
  ];

  const COMPLETE_RE = /\b(?:PLAYED\s*\/\s*COMPLETE|COMPLETE|COMPLETED)\b/i;
  const visibleMissions = () => MISSIONS.filter((mission) => !COMPLETE_RE.test(mission.status));

  function missionCard(mission) {
    const card = document.createElement('article');
    card.className = 'wc-numbered-card';

    const id = document.createElement('div');
    id.className = 'wc-numbered-id';
    id.textContent = mission.number;

    const title = document.createElement('div');
    title.className = 'wc-numbered-title';
    title.textContent = mission.title;

    const status = document.createElement('div');
    status.className = 'wc-numbered-status';
    status.textContent = mission.status;

    const actions = document.createElement('div');
    actions.className = 'wc-numbered-actions';

    const canon = document.createElement('a');
    canon.className = 'btn mini';
    canon.href = mission.canonUrl;
    canon.target = '_blank';
    canon.rel = 'noopener noreferrer';
    canon.textContent = 'MISSION CANON';
    actions.appendChild(canon);

    if (mission.wardenUrl) {
      const warden = document.createElement('a');
      warden.className = 'btn mini primary';
      warden.href = mission.wardenUrl;
      warden.target = '_blank';
      warden.rel = 'noopener noreferrer';
      warden.textContent = 'WARDEN CORE';
      actions.appendChild(warden);
    }

    card.append(id, title, status, actions);
    return card;
  }

  function render() {
    const host = document.getElementById('wcNumberedMissionGrid');
    if (!host) return;
    host.innerHTML = '';
    const missions = visibleMissions();
    if (!missions.length) {
      const empty = document.createElement('div');
      empty.className = 'wc-numbered-empty';
      empty.textContent = 'NO UNCOMPLETED NUMBERED MISSIONS.';
      host.appendChild(empty);
      return;
    }
    missions.forEach((mission) => host.appendChild(missionCard(mission)));
  }

  function installPanel() {
    if (document.getElementById('wcNumberedMissions')) {
      render();
      return;
    }
    const consoleRoot = document.getElementById('console');
    if (!consoleRoot) return;

    const panel = document.createElement('section');
    panel.id = 'wcNumberedMissions';
    panel.className = 'panel';
    panel.dataset.workspaces = 'dashboard';
    panel.innerHTML = `
      <div class="wc-numbered-head">
        <div>
          <h2>Numbered Missions</h2>
          <div class="small">Current numbered campaign missions. Completed missions are omitted.</div>
        </div>
        <div class="wc-numbered-source">STATE SOURCE // PROGRESSION LEDGER → EARLY CAMPAIGN MATRIX</div>
      </div>
      <div id="wcNumberedMissionGrid" class="wc-numbered-grid"></div>
    `;

    const anchor = document.getElementById('consoleResult');
    if (anchor) anchor.insertAdjacentElement('afterend', panel);
    else consoleRoot.prepend(panel);

    const activeWorkspace =
      document.querySelector('.wc-workspace-btn.active')?.dataset.workspace || 'dashboard';
    panel.classList.toggle('wc-workspace-hidden', activeWorkspace !== 'dashboard');
    render();
  }

  installPanel();
});
