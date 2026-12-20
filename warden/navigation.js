Warden.define('workspace', (app) => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  let currentWorkspace = 'dashboard';
  let applying = false;

  function panelOf(id) {
    return $(id)?.closest('.panel') || null;
  }

  function installWorkspaceNav() {
    if ($('wardenWorkspaceNav')) return;
    const header = document.querySelector('header');
    if (!header) return;
    const nav = document.createElement('nav');
    nav.id = 'wardenWorkspaceNav';
    nav.className = 'wc-workspaces hidden';
    nav.setAttribute('aria-label', 'Warden console workspaces');
    const items = [
      ['dashboard', 'Dashboard'],
      ['contracts', 'Contracts'],
      ['npcs', 'NPCs'],
      ['factions', 'Factions'],
      ['progression', 'Progression'],
      ['session', 'Session'],
      ['reference', 'Player Reference'],
      ['admin', 'Admin'],
    ];
    nav.innerHTML = items
      .map(
        ([key, label]) =>
          `<button type="button" class="wc-workspace-btn" data-workspace="${key}">${label}${key === 'contracts' ? '<span id="wcContractCount" class="wc-count">0</span>' : ''}</button>`,
      )
      .join('');
    header.appendChild(nav);
    nav
      .querySelectorAll('[data-workspace]')
      .forEach((b) => b.addEventListener('click', () => setWorkspace(b.dataset.workspace, true)));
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
    currentWorkspace = key || 'dashboard';
    assignWorkspaces();
    document.querySelectorAll('#console [data-workspaces]').forEach((el) => {
      const keys = String(el.dataset.workspaces || '').split(/\s+/);
      el.classList.toggle('wc-workspace-hidden', !keys.includes(currentWorkspace));
    });
    const title = ensureWorkspaceTitle();
    if (title) title.textContent = workspaceLabel(currentWorkspace);
    document.querySelectorAll('.wc-workspace-btn').forEach((b) => {
      const active = b.dataset.workspace === currentWorkspace;
      b.classList.toggle('active', active);
      b.setAttribute('aria-current', active ? 'page' : 'false');
    });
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
    const count = $('wcContractCount');
    if (count && $('ac')) count.textContent = $('ac').textContent || '0';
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
      installWorkspaceNav();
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

  applyEnhancements();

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

  return { set: setWorkspace };
});

Warden.define('navigation', (app) => {
  'use strict';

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
  let queued = false;
  let normalizing = false;

  function sourceButtons(nav) {
    return [...nav.querySelectorAll(':scope > .wc-workspace-btn[data-workspace]')];
  }
  function sourceFor(nav, key) {
    return nav.querySelector(`:scope > .wc-workspace-btn[data-workspace="${key}"]`);
  }
  function activeWorkspace(nav) {
    return (
      sourceButtons(nav).find((button) => button.classList.contains('active'))?.dataset.workspace ||
      'dashboard'
    );
  }
  function ensureHosts(nav) {
    let primary = nav.querySelector(':scope > .wc-nav-primary'),
      secondary = nav.querySelector(':scope > .wc-nav-secondary');
    if (!primary) {
      primary = document.createElement('div');
      primary.className = 'wc-nav-primary';
      primary.setAttribute('aria-label', 'Warden console sections');
      nav.insertBefore(primary, nav.firstChild);
    }
    if (!secondary) {
      secondary = document.createElement('div');
      secondary.className = 'wc-nav-secondary';
      secondary.setAttribute('aria-label', 'Warden console workspaces');
      primary.insertAdjacentElement('afterend', secondary);
    }
    return { primary, secondary };
  }
  function activateWorkspace(nav, key) {
    sourceFor(nav, key)?.click();
  }
  function renderPrimary(nav, primary, activeGroup) {
    GROUPS.forEach((group) => {
      let button = primary.querySelector(`[data-wc-group="${group.key}"]`);
      if (!button) {
        button = document.createElement('button');
        button.type = 'button';
        button.className = 'wc-primary-btn';
        button.dataset.wcGroup = group.key;
        button.textContent = group.label;
        button.addEventListener('click', () => {
          const current = WORKSPACE_GROUP[activeWorkspace(nav)] || 'dashboard';
          if (current !== group.key) activateWorkspace(nav, group.defaultWorkspace);
        });
        primary.appendChild(button);
      }
      const active = group.key === activeGroup;
      if (button.classList.contains('active') !== active) button.classList.toggle('active', active);
      button.setAttribute('aria-current', active ? 'page' : 'false');
    });
  }
  function syncCount(proxy, source) {
    const sourceCount = source?.querySelector('.wc-count');
    let proxyCount = proxy.querySelector('.wc-count');
    if (!sourceCount) {
      proxyCount?.remove();
      return;
    }
    if (!proxyCount) {
      proxyCount = document.createElement('span');
      proxyCount.className = 'wc-count';
      proxy.appendChild(proxyCount);
    }
    const text = sourceCount.textContent || '0';
    if (proxyCount.textContent !== text) proxyCount.textContent = text;
  }
  function renderSecondary(nav, secondary, workspace, activeGroup) {
    const keys = ORDER.filter(
      (key) =>
        WORKSPACE_GROUP[key] === activeGroup && !['dashboard', 'admin'].includes(key) && sourceFor(nav, key),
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
        button.addEventListener('click', () => activateWorkspace(nav, key));
        secondary.appendChild(button);
      }
      syncCount(button, sourceFor(nav, key));
      const active = key === workspace;
      if (button.classList.contains('active') !== active) button.classList.toggle('active', active);
      button.setAttribute('aria-current', active ? 'page' : 'false');
    });
  }
  function normalize() {
    if (normalizing) return false;

    const nav = document.getElementById('wardenWorkspaceNav');
    if (!nav) return false;
    normalizing = true;
    try {
      if (!nav.classList.contains('wc-tiered-nav')) nav.classList.add('wc-tiered-nav');
      const sources = sourceButtons(nav);
      sources.forEach((button) => {
        if (!button.classList.contains('wc-nav-source')) button.classList.add('wc-nav-source');
      });
      const ordered = ORDER.map((key) => sourceFor(nav, key)).filter(Boolean),
        current = sources.filter((button) => ORDER.includes(button.dataset.workspace));
      if (current.length !== ordered.length || !ordered.every((button, index) => current[index] === button))
        ordered.forEach((button) => nav.appendChild(button));
      const workspace = activeWorkspace(nav),
        activeGroup = WORKSPACE_GROUP[workspace] || 'dashboard',
        hosts = ensureHosts(nav);
      renderPrimary(nav, hosts.primary, activeGroup);
      renderSecondary(nav, hosts.secondary, workspace, activeGroup);
    } finally {
      normalizing = false;
    }
  }
  normalize();
  document.addEventListener('warden:workspace', normalize);
});
