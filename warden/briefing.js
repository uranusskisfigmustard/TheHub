// Read-only dashboard. Opening a form or a workspace never submits a decision.
Warden.define('briefing', (app) => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = app.esc;
  const list = (value) => (Array.isArray(value) ? value : null);
  let feed, details, requests, submissions, research, jobs, ship, generation = 0;
  const uncertain = new Set();
  const pending = () => [
    ...(requests || []).map(r=>({title:r.title, kind:'Classified', person:r.character, cost:r.price, ref:r.requestId})),
    ...(research || []).filter(r=>r[2]==='Pending').map(r=>({
      title:r[6], kind:r[4], person:r[3], cost:r[9] === '' ? '' : credits(r[9]), ref:r[0]
    })),
  ];
  const credits = n => Number.isFinite(n) ? n.toLocaleString('en-US',{maximumFractionDigits:2})+'cr' : '—';
  const trainingRows = () => list(details?.sessionContext?.activeTraining) || list(details?.progression?.activeTraining);
  const inboxFields = ['wcWho','wcKind','wcStage'].map($);
  const inboxRows = () => [...$('wcInbox').querySelectorAll('article[data-stage]')];
  function filterInbox(reset=false) {
    const [who,kind,stage] = inboxFields;
    const rows = inboxRows();
    if (reset) {
      who.value = kind.value = '';
      stage.value = 'Pending';
    }
    const selected = who.value;
    const names = new Set(rows.map(row=>row.dataset.person).filter(Boolean));
    if (selected) names.add(selected);
    who.replaceChildren(new Option('All characters',''), ...[...names].sort().map(name=>new Option(name,name)));
    who.value = selected;
    let matches=0;
    for (const card of rows) {
      const d=card.dataset;
      card.hidden = !!((who.value && d.person!==who.value) || (kind.value && d.kind!==kind.value) ||
        (stage.value && d.stage!==stage.value));
      if (!card.hidden) matches++;
    }
    const sources=[requests,research];
    const note = sources.includes(null) ? 'Some requests unavailable. Refresh to retry.'
      : sources.includes(undefined) ? 'Checking requests…' : '';
    $('wcMatches').textContent = (matches ? matches + ' matching request' + (matches===1?'':'s') : note ? '' : 'No matching requests.') + ' ' + note;
    $('wcClassifiedHost').hidden = !!kind.value && kind.value!=='Classified';
    $('rdQueue').hidden = kind.value==='Classified';
  }
  inboxFields.forEach(field=>field.addEventListener('change',()=>filterInbox()));
  function parseJobs(rows) {
    if (!list(rows)) return null;
    const open=[];
    for (const row of rows) {
      const [ref,kind,code,state,lead,,days,qty]=String(row).split(' · ');
      if (['Completed','Delivered','Cancelled'].includes(state)) continue;
      if (!ref || !days || !['Active','Paused','Blocked','Awaiting validation'].includes(state)) return null;
      const name=window.HubResearchCatalog.find(n=>n.id===code)?.name || code;
      open.push({ref,kind,state,title:kind+' · '+name+(kind==='Research'?'':' '+qty),hint:[lead,days,state].join(' · ')});
    }
    return open;
  }
  async function readShip(epoch) {
    try {
      const result=await app.request('wardenshiprepairsget',{session:app.session()});
      if (epoch!==generation) return;
      ship=window.HubProjectStatus.shipSummary(result);
      $('wcShipList').innerHTML = line(ship.percent+'% restored by cost · '+ship.date) +
        result.data.items.map(row=>line([row.system,row.completion+'%',row.status,row.effect].join(' · '))).join('');
    } catch {
      if (epoch!==generation) return;
      ship=null;
      $('wcShipList').textContent='Repair records unavailable. Refresh to retry.';
    }
    renderReview();
  }
  const dynamic = [
    'wcBriefDate','wcProjectCount','wcAttentionCount','wcProjectList','wcShipList','wcMatches','wcActivity','wcPrepSummary',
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
    requests: ['requests', 'wcInbox'],
    attention: ['dashboard','wcReviewList'],
    projects: ['dashboard','wcProjects'],
    research: ['research','researchDesk'],
    repairs: ['repairs','wcRepairs'],
    training: ['training','wcTrainingList'],
    audit: ['admin', 'audit'],
    corrections: ['corrections', 'wardenAdjustPanel'],
    test: ['tests', 'wardenPurchaseTestPanel'],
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
      app.workspace.set('diagnostics');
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
    if (action==='requests') filterInbox(true);
    if (index !== undefined && /^\d+$/.test(index)) {
      if (id === 'cards') {
        target = $('cards')
          .querySelector('[data-r="' + index + '"]')
          ?.closest('.card');
        const notes = target?.querySelector('details.warden-submissions');
        if (notes) notes.open = true;
      } else if (id === 'audit') target = $('audit').querySelectorAll('.auditrow')[Number(index)];
      else if (action === 'requests') {
        const item=pending()[Number(index)];
        target=inboxRows().find(row=>row.dataset.request===item?.ref && row.dataset.kind===item.kind);
      } else if (action === 'research') {
        target=[...$('researchDesk').querySelectorAll('[data-job]')].find(row=>row.dataset.job===jobs?.[index]?.ref);
      }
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
    const waiting = [requests, research, jobs, ship, submissions, details].some((s) => s === undefined);
    const errors = [];
    if (research===null) errors.push('research requests');
    if (jobs===null) errors.push('project records');
    if (ship===null) errors.push('ship repairs');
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
    const critical=[], actions=[], attention=[];
    for (const action of uncertain) critical.push(link('audit','Unconfirmed write · '+action,'Check the source and receipt before retrying.'));
    (list(feed.audit) || []).forEach((a,i)=>{
      if (['FAILED','PENDING'].includes(String(a.state).toUpperCase()))
        critical.push(link('audit','Audit · '+a.state,[a.title||a.eventType,a.transactionId].filter(Boolean).join(' · '),i));
    });
    const queue=pending();
    queue.forEach((r,i)=>actions.push(link('requests',r.title||'Player request',
      [r.kind==='Idea'?'Custom idea':r.kind,r.person,r.cost].filter(Boolean).join(' · '),i)));
    const finance=list(details?.sessionContext?.finance);
    for (const row of finance || []) {
      const flags=[];
      if (row.weeklyCurrent===false) flags.push('Weekly follow-up'+(row.weeklyCloseThrough?' · '+row.weeklyCloseThrough:''));
      if (row.interestDue===true) flags.push('Interest due'+(row.nextInterestCheckpoint?' · '+row.nextInterestCheckpoint:''));
      if (flags.length) actions.push(link('session',row.name||'Finance',flags.join(' / ')));
      if ([row.principal,row.accruedInterest,row.totalObligation].every(Number.isFinite) &&
          Math.abs(row.principal+row.accruedInterest-row.totalObligation)>0.005)
        critical.push(link('session',row.name+' · Check debt total','Principal and interest differ from the recorded obligation.'));
    }
    const milestones=(trainingRows()||[]).filter(t=>t.canAdvance && Number.isInteger(t.completedSessions) &&
      t.totalSessions===t.completedSessions+1);
    milestones.forEach(t=>attention.push(link('training',t.character+' · '+t.skill,'One training session remaining')));
    const projects=[];
    let ready=0;
    (jobs||[]).forEach((job,i)=>{
      projects.push(link('research',job.title,job.hint,i));
      if (job.state==='Awaiting validation' || job.state==='Blocked') {
        ready++;
        attention.push(link('research',job.title,job.state==='Blocked'?'Blocked · check requirements':
          job.kind==='Research'?'Ready for validation':'Ready for delivery',i));
      }
    });
    if (ship && ship.complete<ship.count) projects.push(link('repairs','Ship restoration · '+ship.percent+'%',
      [ship.complete+' of '+ship.count+' systems restored',...ship.partial].join(' · ')));
    const projectCount=ship && jobs ? projects.length : '—';
    $('wcProjectCount').textContent=projectCount;
    $('wcProjectList').innerHTML=compact(projects) + (projectCount==='—' ?
      line(ship===null || jobs===null?'Project list incomplete.':'Checking projects…') : projects.length?'':line('No open projects.'));
    const inboxCount=requests && research ? queue.length : '—';
    $('wcRequestCount').textContent=inboxCount;
    const group=(name,cls,rows)=>rows.length ?
      '<h4 class="wc-priority '+cls+'">'+name+' · '+rows.length+'</h4>'+compact(rows) : '';
    const total=critical.length+actions.length+attention.length;
    const incomplete=waiting || errors.length;
    $('wcAttentionCount').textContent=$('wcReviewCount').textContent=total ? total+(incomplete?'+':'') : incomplete?'—':'0';
    $('wcReviewList').innerHTML=group('Critical','wc-red',critical)+group('Action required','wc-orange',actions)+
      group('Attention','wc-yellow',attention) || line(waiting?'Checking records…':
        errors.length?'Review incomplete. Check unavailable sources.':'Nothing needs review.');
    const ops=inboxCount==='—' ? (requests===null||research===null ? null : undefined) : inboxCount;
    const crew=trainingRows()?milestones.length:details?null:undefined;
    const work=jobs?ready:jobs;
    app.workspace.badges({operations:ops,requests:ops,admin:critical.length || (list(feed.audit)?0:null),
      crew,training:crew,projects:work,research:work});
    $('wcActivity').innerHTML=(list(feed.audit)||[]).slice(0,3).map((a,i)=>
      link('audit',a.title||a.eventType||'Audit event',[a.state,a.campaignDate].filter(Boolean).join(' · '),i)).join('')+
      link('history','Recent closeouts',list(feed.history)?.length??'Unavailable')+link('audit','Audit trail','');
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
    const balance = name => {
      const account=list(context?.finance)?.find(r=>r.name===name);
      return '<span>Cash '+credits(account?.personalBalance)+' · Debt '+credits(account?.totalObligation)+'</span>';
    };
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
              '</span>'+balance(c.name)+'</div>',
          )
          .join('')
      : line(crew ? 'No crew returned.' : missing);
    html += '<h4>Active training · ' + (training?.length ?? '—') + '</h4>';
    html += training?.length
      ? compact(
          training.map((t) =>
            link(
              'training',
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
    $('wcPrepSummary').innerHTML = line(context ?
      [context.suggestedSessionNumber ? 'Session '+context.suggestedSessionNumber : '',
        training ? training.length+' active training records' : 'Training unavailable',
        list(context.finance) ? context.finance.filter(x=>x.interestDue || x.weeklyCurrent===false).length+' financial follow-ups' : 'Finance unavailable'
      ].filter(Boolean).join(' · '):missing);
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
  shortcuts('contracts', [
    ['contracts', 'Active contracts'],
    ['requests', 'Player requests'],
    ['history', 'Closeouts'],
    ['gsc', 'GSC reconciliation'],
  ]);
  app.onRefresh((next) => {
    feed = next;
    details = requests = research = jobs = ship = submissions = undefined;
    $('wcShipList').textContent='Checking repairs…';
    readShip(++generation);
    filters.forEach((_, id) => resetFilter(id));
    $('hc').textContent = list(feed.history)?.length ?? '—';
    $('auc').textContent = list(feed.audit)?.length ?? '—';
    renderContext();
    renderReview();
  });
  app.onLock(() => {
    ++generation;
    feed = details = requests = research = jobs = ship = submissions = undefined;
    uncertain.clear();
    app.workspace.badges({});
    $('wcRecentBox').open=false;
    $('wcWho').replaceChildren(new Option('All characters',''));
    $('wcKind').value='';
    $('wcStage').value='Pending';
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
      filterInbox();
      renderReview();
    },
    research(desk) {
      research=desk===undefined ? undefined : desk?.inboxError ? null : list(desk?.inbox);
      jobs=desk===undefined ? undefined : parseJobs(desk?.jobs);
      filterInbox();
      renderReview();
    },
    uncertain(action) {
      uncertain.add(action);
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
