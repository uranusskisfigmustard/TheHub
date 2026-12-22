// Read-only dashboard. Opening a form or a workspace never submits a decision.
Warden.define('briefing', (app) => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = app.esc;
  const list = (value) => (Array.isArray(value) ? value : null);
  let feed, details, requests, submissions;
  const dynamic = [
    'wcBriefDate',
    'wcReviewCount',
    'wcReviewList',
    'wcContractList',
    'wcCrewList',
    'wcPressureList',
    'wcChecks',
    'wcSourceIssues',
  ];
  const routes = {
    contracts: ['contracts', 'cards'],
    history: ['contracts', 'history'],
    requests: ['contracts', 'wardenClassifiedRequestsPanel'],
    audit: ['admin', 'audit'],
    corrections: ['admin', 'wardenAdjustPanel'],
    test: ['admin', 'wardenPurchaseTestPanel'],
    progression: ['progression', 'progressionManager'],
    npcs: ['npcs', 'npcManager'],
    factions: ['factions', 'factionManager'],
    session: ['session', 'sessionClosePanel'],
    gsc: ['contracts', 'gsc-open'],
  };
  function reveal(target) {
    if (!target) return;
    if (!target.matches('button,input,summary')) target.tabIndex = -1;
    target.focus({ preventScroll: true });
    const top = document.querySelector('header');
    const offset = getComputedStyle(top).position === 'sticky' ? top.offsetHeight : 0;
    window.scrollBy({ top: target.getBoundingClientRect().top - offset - 14, behavior: 'instant' });
  }
  function go(action, index) {
    if (!app.session() || $('console').inert) return;
    if (action === 'close') return app.sessionClose.open();
    if (action === 'retry') return app.console.feed(true);
    if (action === 'health') {
      app.workspace.set('dashboard');
      $('wcDiagnostics').open = true;
      return reveal($('wcDiagnostics'));
    }
    const route = routes[action];
    if (!route) return;
    const [key, id] = route;
    if (app.workspace.current() !== key) app.workspace.set(key);
    if (action === 'gsc') return window.HubGscCloseout.reconcile();
    resetFilter(id);
    let target = $(id);
    if (index !== undefined && /^\d+$/.test(index)) {
      if (id === 'cards') {
        target = $('cards')
          .querySelector('[data-r="' + index + '"]')
          ?.closest('.card');
        const notes = target?.querySelector('details.warden-submissions');
        if (notes) notes.open = true;
      } else if (id === 'audit') target = $('audit').querySelectorAll('.auditrow')[Number(index)];
      else if (action === 'requests') target = $('wcrCards')?.querySelectorAll('.wcr-card')[Number(index)];
    } else if (['cards', 'history', 'audit'].includes(id)) target = target.closest('.panel');
    reveal(target || $(id));
  }
  function onClick(event) {
    const button = event.target.closest('[data-wc-go]');
    if (button) go(button.dataset.wcGo, button.dataset.row);
  }
  $('console').addEventListener('click', onClick);
  const line = (text) => '<p class="wc-empty">' + esc(text) + '</p>';
  function link(action, title, hint, index) {
    return (
      '<button type="button" class="wc-record" data-wc-go="' +
      action +
      '"' +
      (index === undefined ? '' : ' data-row="' + index + '"') +
      '><span><b>' +
      esc(title) +
      '</b>' +
      (hint ? '<small>' + esc(hint) + '</small>' : '') +
      '</span><span aria-hidden="true">→</span></button>'
    );
  }
  function compact(items, limit = 4) {
    const first = items.slice(0, limit).join('');
    return items.length <= limit
      ? first
      : first +
          '<details><summary>Show ' +
          (items.length - limit) +
          ' more</summary>' +
          items.slice(limit).join('') +
          '</details>';
  }
  function renderReview() {
    if (!feed) return;
    const waiting = [requests, submissions, details].some((s) => s === undefined);
    const errors = [];
    if (requests === null) errors.push('classified requests');
    if (submissions === null) errors.push('player submissions');
    if (details) {
      if (!list(details.sessionContext?.finance) || !list(details.sessionContext?.characters))
        errors.push('session context');
      if (!list(details.sessionContext?.activeTraining) && !list(details.progression?.activeTraining))
        errors.push('training');
      if (!list(details.npc?.npcs)) errors.push('NPC records');
      if (!list(details.faction?.restrictions)) errors.push('faction restrictions');
      if (!details.progression) errors.push('progression');
      if (!details.portraitManifest) errors.push('portrait index');
      if (!details.version) errors.push('service version');
    }
    if (!list(feed.audit)) errors.push('audit');
    if (!list(feed.history)) errors.push('closeouts');
    const status = $('wcSourceIssues');
    status.hidden = !waiting && !errors.length;
    status.innerHTML = errors.length
      ? '<span>Unavailable · ' +
        esc(errors.join(', ')) +
        '</span><button type="button" class="btn mini" data-wc-go="retry">Retry refresh</button>'
      : waiting
        ? '<span>Checking records…</span>'
        : '';
    status.classList.toggle('wc-checking', waiting && !errors.length);
    if (details) app.dashboard.renderHealth();
    const entries = [];
    (list(feed.audit) || []).forEach((a, i) => {
      if (['FAILED', 'PENDING'].includes(String(a.state).toUpperCase()))
        entries.push(
          link(
            'audit',
            'Audit · ' + a.state,
            [a.title || a.eventType, a.transactionId].filter(Boolean).join(' · '),
            i,
          ),
        );
    });
    (requests || []).forEach((r, i) =>
      entries.push(
        link(
          'requests',
          r.title || 'Classified request',
          ['Classified request', r.character, r.price].filter(Boolean).join(' · '),
          i,
        ),
      ),
    );
    (list(details?.sessionContext?.finance) || []).forEach((row) => {
      const flags = [];
      if (row.weeklyCurrent === false)
        flags.push('Weekly follow-up' + (row.weeklyCloseThrough ? ' · ' + row.weeklyCloseThrough : ''));
      if (row.interestDue === true)
        flags.push('Interest due' + (row.nextInterestCheckpoint ? ' · ' + row.nextInterestCheckpoint : ''));
      if (flags.length) entries.push(link('session', row.name || 'Finance', flags.join(' / ')));
    });
    $('wcRequestCount').textContent = requests?.length ?? '—';
    $('wcReviewCount').textContent = entries.length || (waiting || errors.length ? '—' : '0');
    $('wcReviewList').innerHTML =
      compact(entries) ||
      line(
        waiting
          ? 'Checking records…'
          : errors.length
            ? 'Review incomplete. Check unavailable sources.'
            : 'No requests, finance flags or audit entries need review.',
      );
    const items = feed.active.map((c, i) => {
      const n = submissions?.[i];
      const hint = [
        c.contractId || c.jobId,
        (c.participants || []).join(', '),
        n ? n + ' submission' + (n === 1 ? '' : 's') : '',
      ].filter(Boolean);
      return link('contracts', c.title || 'Accepted contract', hint.join(' · '), i);
    });
    $('wcContractList').innerHTML = compact(items, 5) || line('No active contracts.');
  }
  function renderContext() {
    const context = details?.sessionContext;
    const crew = list(context?.characters);
    const training = list(context?.activeTraining) || list(details?.progression?.activeTraining);
    const missing = details ? 'Unavailable' : 'Loading…';
    const date = feed.campaignDate || 'Date unavailable';
    $('wcBriefDate').textContent =
      'Campaign ' +
      date +
      (context?.suggestedSessionNumber ? '  /  Suggested session ' + context.suggestedSessionNumber : '');
    let html = crew?.length
      ? crew
          .map(
            (c) =>
              '<div class="wc-stress"><b>' +
              esc(c.name) +
              '</b><span>Stress <strong>' +
              esc(c.currentStress ?? '—') +
              '</strong>' +
              (c.minimumStress == null ? '' : ' · min ' + esc(c.minimumStress)) +
              '</span></div>',
          )
          .join('')
      : line(crew ? 'No crew returned.' : missing);
    html += '<h4>Active training · ' + (training?.length ?? '—') + '</h4>';
    html += training?.length
      ? compact(
          training.map((t) =>
            link(
              'progression',
              [t.character, t.skill].filter(Boolean).join(' · ') || 'Training',
              [t.status, t.timeRemaining].filter(Boolean).join(' · '),
            ),
          ),
          3,
        )
      : line(training ? 'No active training.' : missing);
    $('wcCrewList').innerHTML = html;
    const obligations = list(details?.npc?.npcs)?.filter(
      (x) =>
        x.openObligation && !/^(?:—|none|unknown|no restrictions)?$/i.test(String(x.openObligation).trim()),
    );
    const limits = list(details?.faction?.restrictions)?.filter(
      (x) => String(x.status).toUpperCase() === 'ACTIVE',
    );
    const group = (action, name, rows, format) =>
      '<div class="wc-context-group">' +
      link(action, name + ' · ' + (rows?.length ?? '—'), rows ? '' : missing) +
      (rows?.length
        ? '<details><summary>Show details</summary>' +
          rows.map((x) => line(format(x))).join('') +
          '</details>'
        : '') +
      '</div>';
    $('wcPressureList').innerHTML =
      group('npcs', 'Open obligations', obligations, (x) =>
        [x.name, x.availability, x.openObligation].filter(Boolean).join(' · '),
      ) +
      group('factions', 'Active restrictions', limits, (x) =>
        [x.scopeValue, x.character, x.restrictionType].filter(Boolean).join(' · '),
      );
    $('wcSessionPrep').innerHTML = !context
      ? line(missing)
      : '<h3>Session prep</h3>' +
        (list(context.finance)?.length
          ? context.finance
              .map((row) =>
                line(
                  [
                    row.name,
                    row.weeklyCurrent === true
                      ? 'Weekly current'
                      : row.weeklyCurrent === false
                        ? 'Weekly follow-up'
                        : 'Weekly status unknown',
                    row.weeklyCloseThrough,
                    row.interestDue === true ? 'Interest due' : 'Next interest check',
                    row.nextInterestCheckpoint || 'Unresolved',
                  ]
                    .filter(Boolean)
                    .join(' · '),
                ),
              )
              .join('')
          : line('Finance context unavailable.')) +
        (training || [])
          .map((t) =>
            line(
              [t.character, t.skill, t.requirement || 'Requirement unavailable'].filter(Boolean).join(' · '),
            ),
          )
          .join('');
  }
  const filters = new Map();
  function resetFilter(id) {
    const field = filters.get(id);
    if (field && field.value) {
      field.value = '';
      field.dispatchEvent(new Event('input'));
    }
  }
  function addFilter(id, selector, label) {
    const box = document.createElement('div');
    box.className = 'wc-find';
    box.innerHTML =
      '<input class="field" type="search" autocomplete="off" aria-label="' +
      label +
      '" placeholder="' +
      label +
      '"><span aria-live="polite"></span>';
    $(id).closest('.panel').querySelector('h2').after(box);
    const field = box.querySelector('input');
    filters.set(id, field);
    field.addEventListener('input', () => {
      const query = field.value.trim().toLowerCase();
      let matches = 0;
      $(id)
        .querySelectorAll(selector)
        .forEach((row) => {
          const show = row.textContent.toLowerCase().includes(query);
          row.classList.toggle('wc-filtered', !show);
          if (show) matches++;
        });
      box.querySelector('span').textContent = query ? matches + ' found' : '';
    });
  }
  addFilter('history', '.history', 'Filter closeouts by contract, date or transaction');
  addFilter('audit', '.auditrow', 'Filter audit by record, state or transaction');
  const prep = document.createElement('div');
  prep.id = 'wcSessionPrep';
  $('sessionClosePanel').append(prep);
  function shortcuts(workspace, items) {
    const bar = document.createElement('div');
    bar.className = 'wc-shortcuts wc-workspace-hidden';
    bar.dataset.workspaces = workspace;
    bar.innerHTML = items
      .map(
        ([key, label]) =>
          '<button type="button" class="btn mini" data-wc-go="' + key + '">' + label + '</button>',
      )
      .join('');
    $('wardenWorkspaceTitle').after(bar);
  }
  shortcuts('admin', [
    ['audit', 'Audit trail'],
    ['corrections', 'Adjustments'],
    ['test', 'Purchase tests'],
  ]);
  shortcuts('contracts', [
    ['contracts', 'Active contracts'],
    ['requests', 'Classified requests'],
    ['history', 'Closeouts'],
    ['gsc', 'GSC reconciliation'],
  ]);
  app.onRefresh((next) => {
    feed = next;
    details = requests = submissions = undefined;
    filters.forEach((_, id) => resetFilter(id));
    $('hc').textContent = list(feed.history)?.length ?? '—';
    $('auc').textContent = list(feed.audit)?.length ?? '—';
    renderContext();
    renderReview();
  });
  app.onLock(() => {
    feed = details = requests = submissions = undefined;
    filters.forEach((_, id) => resetFilter(id));
    for (const id of [...dynamic, 'wcSessionPrep', 'wcRequestCount', 'ac', 'hc', 'auc'])
      $(id).replaceChildren();
    $('wcDiagnostics').open = false;
    $('wcSourceIssues').hidden = true;
  });
  return {
    context(value) {
      if (!feed) return;
      details = value;
      renderContext();
      renderReview();
    },
    pending(value) {
      requests = value;
      renderReview();
    },
    submitted(value) {
      submissions = value;
      renderReview();
    },
    health(messages) {
      $('wcChecks').textContent = messages.join('\n');
    },
    resetFilter,
    go,
  };
});
