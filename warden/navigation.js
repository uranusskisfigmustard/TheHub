Warden.define('workspace', (app) => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  let currentWorkspace = 'dashboard';
  let applying = false;

  function panelOf(id) {
    return $(id)?.closest('.panel') || null;
  }

  function assignWorkspaces() {
    const map = [
      [document.querySelector('#console > .metrics'), 'dashboard'],
      [$('sessionClosePanel'), 'session'],
      [panelOf('cards'), 'dashboard contracts'],
      [panelOf('history'), 'contracts'],
      [$('progressionManager'), 'progression'],
      [$('npcManager'), 'npcs'],
      [$('factionManager'), 'factions'],
      [$('wardenAdjustPanel'), 'admin'],
      [panelOf('audit'), 'admin'],
    ];
    map.forEach(([el, keys]) => {
      if (el) el.dataset.workspaces = keys;
    });
    const result = $('consoleResult');
    if (result) result.dataset.workspaceGlobal = '1';
  }

  function workspaceLabel(key) {
    return (
      {
        dashboard: 'Live Dashboard',
        contracts: 'Contract Administration',
        npcs: 'NPC Operations',
        factions: 'Faction / Institution Operations',
        progression: 'Progression',
        session: 'Session Close',
        reference: 'Player Reference Preview',
        admin: 'Audit / Corrections',
      }[key] || key
    );
  }

  function ensureWorkspaceTitle() {
    let el = $('wardenWorkspaceTitle');
    if (el) return el;
    const consoleEl = $('console');
    if (!consoleEl) return null;
    el = document.createElement('div');
    el.id = 'wardenWorkspaceTitle';
    el.className = 'wc-workspace-title';
    consoleEl.insertBefore(el, consoleEl.firstChild);
    return el;
  }

  function setWorkspace(key, focusTop = false) {
    if (!ORDER.includes(key)) return;
    currentWorkspace = key;
    assignWorkspaces();
    document.querySelectorAll('#console [data-workspaces]').forEach((el) => {
      const keys = String(el.dataset.workspaces || '').split(/\s+/);
      el.classList.toggle('wc-workspace-hidden', !keys.includes(currentWorkspace));
    });
    const title = ensureWorkspaceTitle();
    if (title) title.textContent = workspaceLabel(currentWorkspace);
    renderNavigation();
    document.dispatchEvent(new CustomEvent('warden:workspace', { detail: currentWorkspace }));
    if (focusTop) document.querySelector('main')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function syncAuthVisibility() {
    const unlocked = !$('console')?.classList.contains('hidden');
    $('wardenWorkspaceNav')?.classList.toggle('hidden', !unlocked);
    if (unlocked) setWorkspace(currentWorkspace, false);
  }

  function enhanceMetrics() {
    const metrics = document.querySelector('#console > .metrics');
    if (!metrics) return;
    const ms = [...metrics.children].filter((x) => x.classList.contains('metric'));
    if (ms[0]) ms[0].classList.add('wc-primary-metric');
    if (ms[3]) ms[3].classList.add('wc-config-metric');
  }

  function installTableHeaders() {
    const history = $('history');
    if (history && !history.previousElementSibling?.classList.contains('wc-history-head')) {
      const h = document.createElement('div');
      h.className = 'history wc-tablehead wc-history-head';
      h.innerHTML =
        '<div>CONTRACT</div><div>STATUS</div><div>CLOSED</div><div class="money">PAYOUT</div><div></div>';
      history.parentElement.insertBefore(h, history);
    }
    const audit = $('audit');
    if (audit && !audit.previousElementSibling?.classList.contains('wc-audit-head')) {
      const h = document.createElement('div');
      h.className = 'auditrow wc-tablehead wc-audit-head';
      h.innerHTML = '<div>TIME / STATE</div><div>EVENT</div><div>TARGET</div><div>RESULT</div>';
      audit.parentElement.insertBefore(h, audit);
    }
  }

  function markModalActions() {
    ['preview', 'sessionClosePreviewBtn', 'adjPreview', 'progPreview', 'npcPreview', 'facPreview'].forEach(
      (id) => $(id)?.classList.add('wc-preview'),
    );
    ['commit', 'sessionCloseCommit', 'adjCommit', 'progCommit', 'npcCommit', 'facCommit'].forEach((id) =>
      $(id)?.classList.add('wc-commit'),
    );
  }

  function makeCollapsible(el, label, listSelector, itemSelector) {
    if (!el || el.dataset.wcCollapsible === '1') return;
    el.dataset.wcCollapsible = '1';
    el.classList.add('wc-collapsible');
    const body = document.createElement('div');
    body.className = 'wc-collapse-body';
    while (el.firstChild) body.appendChild(el.firstChild);
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'wc-collapse-toggle';
    toggle.innerHTML = `<span class="wc-collapse-left"><span class="wc-collapse-arrow">▸</span><span>${label}</span></span><span class="wc-collapse-count">0</span>`;
    el.appendChild(toggle);
    el.appendChild(body);
    const update = () => {
      const list = el.querySelector(listSelector);
      const n = list ? list.querySelectorAll(itemSelector).length : 0;
      toggle.querySelector('.wc-collapse-count').textContent = String(n);
      if (n > 0) el.classList.add('open');
      toggle.querySelector('.wc-collapse-arrow').textContent = el.classList.contains('open') ? '▾' : '▸';
    };
    toggle.addEventListener('click', () => {
      el.classList.toggle('open');
      update();
    });
    const list = el.querySelector(listSelector);
    if (list) new MutationObserver(update).observe(list, { childList: true, subtree: false });
    update();
  }

  function enhanceCloseout() {
    makeCollapsible(
      document.querySelector('.rewardbox:not(#continuityBox)'),
      'PROGRESSION / REWARDS',
      '#rewardList',
      '.reward',
    );
    makeCollapsible($('contactRewardsBox'), 'CONTACTS / FAVORS', '#contactRewardList', '.contactReward');
    makeCollapsible($('continuityBox'), 'CONTINUITY / CONSEQUENCES', '#continuityList', '.continuity-effect');
  }

  function enhanceNpcDetail() {
    const d = $('npcDetail');
    if (!d || !d.querySelector('.title')) return;
    const facts = d.querySelector('.npcfacts');
    const op = d.querySelector('.npcop');
    if (facts && !d.querySelector('.wc-npc-canon-label')) {
      const l = document.createElement('div');
      l.className = 'wc-zone-label wc-readonly wc-npc-canon-label';
      l.textContent = 'CANON — READ ONLY';
      d.insertBefore(l, facts);
    }
    if (op && !d.querySelector('.wc-npc-op-label')) {
      const l = document.createElement('div');
      l.className = 'wc-zone-label wc-editable wc-npc-op-label';
      l.textContent = 'OPERATIONAL STATE — EDITABLE';
      d.insertBefore(l, op);
    }
  }

  function enhanceFactionDetail() {
    const d = $('facDetail');
    if (!d || !d.querySelector('.title')) return;
    if (!d.querySelector('.wc-fac-canon-label')) {
      const meta = d.querySelector('.meta');
      const l = document.createElement('div');
      l.className = 'wc-zone-label wc-readonly wc-fac-canon-label';
      l.textContent = 'CANONICAL EVIDENCE / ACCESS — READ ONLY';
      if (meta) meta.insertAdjacentElement('afterend', l);
      else d.prepend(l);
    }
    const pressure = d.querySelector('.facpressure');
    if (pressure && !d.querySelector('.wc-fac-op-label')) {
      const l = document.createElement('div');
      l.className = 'wc-zone-label wc-editable wc-fac-op-label';
      l.textContent = 'CURRENT PRESSURE MODEL — EDITABLE';
      d.insertBefore(l, pressure);
    }
  }

  function makeSubhistory(box, label) {
    if (!box || box.dataset.wcSubhistory === '1') return;
    box.dataset.wcSubhistory = '1';
    box.classList.add('wc-subhistory');
    const body = document.createElement('div');
    body.className = 'wc-subhistory-body';
    while (box.firstChild) body.appendChild(box.firstChild);
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'wc-subhistory-toggle';
    toggle.innerHTML = `<span>${label}</span><span class="wc-subhistory-arrow">▸</span>`;
    toggle.addEventListener('click', () => {
      box.classList.toggle('open');
      toggle.querySelector('.wc-subhistory-arrow').textContent = box.classList.contains('open') ? '▾' : '▸';
    });
    box.appendChild(toggle);
    box.appendChild(body);
  }

  function collapseManagerHistories() {
    const npcHistory = $('npcHistory')?.closest('.npcdetail');
    const facHistory = $('facHistory')?.closest('.facdetail');
    makeSubhistory(npcHistory, 'RECENT NPC OPERATIONAL UPDATES');
    makeSubhistory(facHistory, 'RECENT FACTION / INSTITUTION UPDATES');
    const progHistory = $('progHistory')?.closest('.progcard');
    makeSubhistory(progHistory, 'RECENT PROGRESSION ACTIONS');
  }

  function updateHeaderCopy() {
    const sub = document.querySelector('header .sub');
    if (sub) sub.textContent = 'Private campaign administration // live-session workspace';
  }

  function applyEnhancements() {
    if (applying) return;
    applying = true;
    try {
      assignWorkspaces();
      ensureWorkspaceTitle();
      enhanceMetrics();
      installTableHeaders();
      markModalActions();
      enhanceCloseout();
      collapseManagerHistories();
      enhanceNpcDetail();
      enhanceFactionDetail();
      updateHeaderCopy();
      syncAuthVisibility();
    } finally {
      applying = false;
    }
  }

  app.onRefresh(() => {
    enhanceMetrics();
    syncAuthVisibility();
  });
  app.onLock(() => {
    currentWorkspace = 'dashboard';
    $('wardenWorkspaceNav').classList.add('hidden');
  });
  const npcDetail = $('npcDetail');
  if (npcDetail)
    new MutationObserver(() => setTimeout(enhanceNpcDetail, 20)).observe(npcDetail, {
      childList: true,
      subtree: false,
    });
  const facDetail = $('facDetail');
  if (facDetail)
    new MutationObserver(() => setTimeout(enhanceFactionDetail, 20)).observe(facDetail, {
      childList: true,
      subtree: false,
    });

  const ORDER = [
    'dashboard',
    'contracts',
    'npcs',
    'factions',
    'progression',
    'session',
    'reference',
    'admin',
  ];
  const GROUPS = [
    { key: 'dashboard', label: 'Dashboard', defaultWorkspace: 'dashboard' },
    { key: 'operations', label: 'Operations', defaultWorkspace: 'contracts' },
    { key: 'world', label: 'World', defaultWorkspace: 'npcs' },
    { key: 'campaign', label: 'Campaign', defaultWorkspace: 'progression' },
    { key: 'admin', label: 'Admin', defaultWorkspace: 'admin' },
  ];
  const WORKSPACE_GROUP = {
    dashboard: 'dashboard',
    contracts: 'operations',
    session: 'operations',
    npcs: 'world',
    factions: 'world',
    progression: 'campaign',
    reference: 'campaign',
    admin: 'admin',
  };
  const WORKSPACE_LABEL = {
    dashboard: 'Dashboard',
    contracts: 'Contracts',
    session: 'Session',
    npcs: 'NPCs',
    factions: 'Factions',
    progression: 'Progression',
    reference: 'Player Reference',
    admin: 'Admin',
  };
  function renderPrimary(primary, activeGroup) {
    GROUPS.forEach((group) => {
      let button = primary.querySelector(`[data-wc-group="${group.key}"]`);
      if (!button) {
        button = document.createElement('button');
        button.type = 'button';
        button.className = 'wc-primary-btn';
        button.dataset.wcGroup = group.key;
        button.textContent = group.label;
        button.addEventListener('click', () => {
          const current = WORKSPACE_GROUP[currentWorkspace] || 'dashboard';
          if (current !== group.key) setWorkspace(group.defaultWorkspace, true);
        });
        primary.appendChild(button);
      }
      const active = group.key === activeGroup;
      if (button.classList.contains('active') !== active) button.classList.toggle('active', active);
      button.setAttribute('aria-current', active ? 'page' : 'false');
    });
  }
  function renderSecondary(secondary, workspace, activeGroup) {
    const keys = ORDER.filter(
      (key) => WORKSPACE_GROUP[key] === activeGroup && !['dashboard', 'admin'].includes(key),
    );
    const wanted = new Set(keys);
    [...secondary.children].forEach((child) => {
      if (!wanted.has(child.dataset.wcWorkspace)) child.remove();
    });
    keys.forEach((key) => {
      let button = secondary.querySelector(`[data-wc-workspace="${key}"]`);
      if (!button) {
        button = document.createElement('button');
        button.type = 'button';
        button.className = 'wc-secondary-btn';
        button.dataset.wcWorkspace = key;
        const label = document.createElement('span');
        label.className = 'wc-secondary-label';
        label.textContent = WORKSPACE_LABEL[key] || key;
        button.appendChild(label);
        button.addEventListener('click', () => setWorkspace(key, true));
        secondary.appendChild(button);
      }
      if (key === 'contracts') {
        let count = button.querySelector('.wc-count');
        if (!count) {
          count = document.createElement('span');
          count.id = 'wcContractCount';
          count.className = 'wc-count';
          button.append(count);
        }
        count.textContent = $('ac').textContent;
      }
      const active = key === workspace;
      if (button.classList.contains('active') !== active) button.classList.toggle('active', active);
      button.setAttribute('aria-current', active ? 'page' : 'false');
    });
  }
  function renderNavigation() {
    const group = WORKSPACE_GROUP[currentWorkspace];
    renderPrimary(document.querySelector('#wardenWorkspaceNav .wc-nav-primary'), group);
    renderSecondary(document.querySelector('#wardenWorkspaceNav .wc-nav-secondary'), currentWorkspace, group);
  }
  applyEnhancements();
  renderNavigation();
  return { set: setWorkspace, current: () => currentWorkspace };
});
