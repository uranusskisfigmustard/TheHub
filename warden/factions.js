Warden.define('factions', (app) => {
  'use strict';
  const S = { feed: null, ready: false, current: null, preview: null, loading: false };
  const $ = (x) => document.getElementById(x),
    esc = (s) =>
      String(s ?? '').replace(
        /[&<>"']/g,
        (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
      );
  function installDom() {
    if ($('factionManager')) return;
    const anchor =
      $('npcManager') || $('progressionManager') || $('wardenAdjustPanel') || $('audit')?.closest('.panel');
    if (!anchor) return;
    const p = document.createElement('section');
    p.id = 'factionManager';
    p.className = 'panel';
    p.innerHTML = `<div class="fachead"><div><h2 style="margin-bottom:4px">Faction / Institution Administration</h2><div class="small">Institution-specific evidence remains in Reputation. This layer tracks the canonical five-part pressure model without generic faction points.</div></div><button id="facEdit" class="btn primary" disabled>UPDATE PRESSURE STATE</button></div><div id="facStatus" class="small" style="margin-top:8px">Backend 7.2+ required.</div><div class="facgrid"><div id="facList" class="faclist"></div><div id="facDetail" class="facdetail"><div class="empty">SELECT A FACTION / INSTITUTION</div></div></div><div class="facdetail" style="margin-top:10px"><div class="label">RECENT FACTION / INSTITUTION UPDATES</div><div id="facHistory"></div></div>`;
    anchor.insertAdjacentElement('afterend', p);
    const m = document.createElement('div');
    m.id = 'facModal';
    m.className = 'facmodal hidden';
    m.innerHTML = `<div class="facshell"><div class="mhead"><div><div class="label">FACTION PRESSURE MODEL</div><h2 id="facModalTitle">UPDATE</h2><div id="facModalSub" class="small"></div></div><button id="facX" class="btn">×</button></div><div class="facform"><label><span class="label">1. CURRENT NEED</span><textarea id="facNeed" class="textarea"></textarea></label><label><span class="label">2. AVAILABLE LEVERAGE</span><textarea id="facLeverage" class="textarea"></textarea></label><label><span class="label">3. SCARCE RESOURCE / PRIORITY</span><textarea id="facScarcity" class="textarea"></textarea></label><label><span class="label">4. PRIOR FAVOR / INJURY / PROMISE / PRECEDENT</span><textarea id="facPrior" class="textarea"></textarea></label><label class="facwide"><span class="label">5. ACCEPTABLE OUTCOME</span><textarea id="facOutcome" class="textarea"></textarea></label><label class="facwide"><span class="label">OPERATIONAL NOTE</span><textarea id="facNote" class="textarea"></textarea></label><label class="facwide"><span class="label">FACTUAL UPDATE REASON</span><textarea id="facReason" class="textarea"></textarea></label></div><div id="facResult" class="notice hidden"></div><div id="facPreviewBox" class="review hidden"></div><div class="mactions"><button id="facCancel" class="btn">CANCEL</button><button id="facPreview" class="btn primary">PREVIEW</button><button id="facCommit" class="btn primary" disabled>COMMIT</button></div></div>`;
    document.body.appendChild(m);
    $('facEdit').onclick = open;
    $('facX').onclick = close;
    $('facCancel').onclick = close;
    $('facPreview').onclick = preview;
    $('facCommit').onclick = commit;
  }
  function selectFac(name) {
    S.current = (S.feed?.factions || []).find((x) => x.name === name) || null;
    renderList();
    renderDetail();
    $('facEdit').disabled = !S.ready || !S.current;
  }
  function activeRestrictions(x) {
    return (S.feed?.restrictions || []).filter(
      (r) =>
        String(r.status).toUpperCase() === 'ACTIVE' &&
        (r.scopeValue === x.name || r.scopeValue === x.canonicalName),
    );
  }
  function renderList() {
    const list = $('facList'),
      f = S.feed?.factions || [];
    list.innerHTML = f.length
      ? f
          .map(
            (x) =>
              `<div class="facitem${S.current?.name === x.name ? ' active' : ''}" data-fac="${esc(x.name)}"><strong>${esc(x.canonicalName)}</strong><div class="small">${esc(x.classification)}</div><div class="small">${esc(x.reliability)}/${esc(x.safety)}/${esc(x.workerFairness)}/${esc(x.discretion)}/${esc(x.legalCommercial)}</div></div>`,
          )
          .join('')
      : '<div class="empty">NO INSTITUTION ROWS</div>';
    list.querySelectorAll('[data-fac]').forEach((x) => (x.onclick = () => selectFac(x.dataset.fac)));
  }
  function renderDetail() {
    const d = $('facDetail'),
      x = S.current;
    if (!x) {
      d.innerHTML = '<div class="empty">SELECT A FACTION / INSTITUTION</div>';
      return;
    }
    const rs = activeRestrictions(x);
    d.innerHTML = `<div class="title">${esc(x.canonicalName)}</div><div class="meta">${esc(x.classification)}${x.canonicalName !== x.name ? ' · LIVE ROW: ' + esc(x.name) : ''}</div>${x.warning ? `<div class="facwarn">${esc(x.warning)}</div>` : ''}<div style="margin-top:9px"><span class="label">CURRENT ACCESS SUMMARY</span><div>${esc(x.access || '—')}</div></div><div style="margin-top:8px"><span class="label">EARNED PRIVILEGES</span><div>${esc(x.privileges || '—')}</div></div><div style="margin-top:8px"><span class="label">CURRENT RESTRICTIONS</span><div>${esc(x.restrictions || '—')}</div></div><div style="margin-top:8px"><span class="label">NEXT EVIDENCE / TRUST GATE</span><div>${esc(x.nextGate || '—')}</div></div><div class="facdims"><div class="facdim"><span class="label">RELIABILITY</span><br>${esc(x.reliability || '—')}</div><div class="facdim"><span class="label">SAFETY</span><br>${esc(x.safety || '—')}</div><div class="facdim"><span class="label">WORKER FAIRNESS</span><br>${esc(x.workerFairness || '—')}</div><div class="facdim"><span class="label">DISCRETION</span><br>${esc(x.discretion || '—')}</div><div class="facdim"><span class="label">LEGAL / COMMERCIAL</span><br>${esc(x.legalCommercial || '—')}</div></div><div class="facpressure"><div class="label">CURRENT PRESSURE MODEL</div><div><strong>Need:</strong> ${esc(x.currentNeed || '—')}</div><div><strong>Leverage:</strong> ${esc(x.availableLeverage || '—')}</div><div><strong>Scarcity:</strong> ${esc(x.scarceResource || '—')}</div><div><strong>Prior influence:</strong> ${esc(x.priorInfluence || '—')}</div><div><strong>Acceptable outcome:</strong> ${esc(x.acceptableOutcome || '—')}</div><div><strong>Operational note:</strong> ${esc(x.operationalNote || '—')}</div><div class="small">Last operational change: ${esc(x.lastOperationalChange || '—')}</div></div>${rs.length ? `<div class="facpressure"><div class="label">ACTIVE CONTRACT RESTRICTIONS</div>${rs.map((r) => `<div>${esc(r.character)} — ${esc(r.restrictionType)}<div class="small">${esc(r.sourceNotes)}</div></div>`).join('')}</div>` : ''}<div class="small" style="margin-top:10px">Evidence/access corrections remain available through ADJUST CAMPAIGN STATE. This panel does not create generic Standing.</div>`;
  }
  function open() {
    if (!S.ready || !S.current) return;
    S.preview = null;
    $('facCommit').disabled = true;
    $('facPreviewBox').classList.add('hidden');
    $('facResult').className = 'notice hidden';
    $('facModalTitle').textContent = S.current.canonicalName;
    $('facModalSub').textContent = 'need → leverage → scarcity → prior influence → acceptable outcome';
    $('facNeed').value = S.current.currentNeed || '';
    $('facLeverage').value = S.current.availableLeverage || '';
    $('facScarcity').value = S.current.scarceResource || '';
    $('facPrior').value = S.current.priorInfluence || '';
    $('facOutcome').value = S.current.acceptableOutcome || '';
    $('facNote').value = S.current.operationalNote || '';
    $('facReason').value = '';
    document.querySelectorAll('#facModal textarea').forEach((x) => (x.oninput = invalidate));
    $('facModal').classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }
  function close() {
    $('facModal').classList.add('hidden');
    document.body.style.overflow = '';
    S.preview = null;
  }
  function invalidate() {
    S.preview = null;
    $('facCommit').disabled = true;
    $('facPreviewBox').classList.add('hidden');
    $('facResult').className = 'notice hidden';
  }
  function params() {
    return {
      name: S.current.name,
      currentNeed: $('facNeed').value,
      availableLeverage: $('facLeverage').value,
      scarceResource: $('facScarcity').value,
      priorInfluence: $('facPrior').value,
      acceptableOutcome: $('facOutcome').value,
      operationalNote: $('facNote').value,
      reason: $('facReason').value,
    };
  }
  function show(msg, kind) {
    $('facResult').textContent = msg;
    $('facResult').className = 'notice ' + kind;
  }
  async function preview() {
    try {
      $('facPreview').disabled = true;
      const r = await app.request('wardenfactionpreview', { session: app.session(), ...params() });
      if (!r?.ok) throw new Error(r?.error || 'Faction Preview failed.');
      S.preview = r;
      $('facPreviewBox').innerHTML =
        '<div class="label">PREVIEW</div><ul>' +
        r.summary.map((x) => '<li>' + esc(x) + '</li>').join('') +
        '</ul>';
      $('facPreviewBox').classList.remove('hidden');
      $('facCommit').disabled = false;
      show('Preview current.', 'ok');
    } catch (e) {
      show(e.message || String(e), 'bad');
    } finally {
      $('facPreview').disabled = false;
    }
  }
  async function commit() {
    if (!S.preview) return;
    try {
      $('facCommit').disabled = true;
      const r = await app.request('wardenfactioncommit', {
        session: app.session(),
        ...params(),
        stateToken: S.preview.stateToken,
      });
      if (!r?.ok) throw new Error(r?.error || 'Faction update failed.');
      show('Faction update committed: ' + r.transactionId, 'ok');
      const keep = S.current?.name || '';
      await load();
      selectFac(keep);
      setTimeout(close, 350);
    } catch (e) {
      show(e.message || String(e), 'bad');
    }
  }
  async function undo(tx) {
    if (
      !confirm(
        'Undo faction/institution update ' +
          tx +
          '?\n\nUndo will refuse if that pressure state changed afterward.',
      )
    )
      return;
    try {
      const r = await app.request('wardenfactionundo', { session: app.session(), transaction: tx });
      if (!r?.ok) throw new Error(r?.error || 'Faction Undo failed.');
      await load();
    } catch (e) {
      alert(e.message || String(e));
    }
  }
  function renderHistory() {
    const h = S.feed?.history || [];
    $('facHistory').innerHTML = h.length
      ? h
          .map(
            (x) =>
              `<div class="fachistory"><div><strong>${esc(x.timestamp)}</strong><div class="small">${esc(x.transactionId)}</div></div><div>${esc(x.title)}<div class="small">${esc(x.reason || '')}</div></div><div>${x.canUndo ? `<button class="btn mini danger" data-fundo="${esc(x.transactionId)}">UNDO</button>` : '<span class="small">UNDONE</span>'}</div></div>`,
          )
          .join('')
      : '<div class="empty">NO FACTION OPERATIONAL UPDATES</div>';
    $('facHistory')
      .querySelectorAll('[data-fundo]')
      .forEach((b) => (b.onclick = () => undo(b.dataset.fundo)));
  }
  async function load() {
    if (S.loading || !app.session()) return;
    S.loading = true;
    const prior = S.current?.name || '';
    try {
      const r = await app.request('wardenfactionfeed', { session: app.session() });
      if (!r?.ok) throw new Error(r?.error || 'Faction feed unavailable.');
      S.feed = r;
      S.ready = app.atLeast(r.serviceVersion, '7.2');
      $('facStatus').textContent = S.ready
        ? `BACKEND ${r.serviceVersion} // WARDEN ${r.wardenVersion} // ${r.factions.filter((x) => x.classification === 'MAJOR FACTION').length} major factions // ${r.factions.filter((x) => x.classification !== 'MAJOR FACTION').length} institutions`
        : 'Backend 7.2+ required.';
      S.current = (r.factions || []).find((x) => x.name === prior) || (r.factions || [])[0] || null;
      renderList();
      renderDetail();
      renderHistory();
      $('facEdit').disabled = !S.ready || !S.current;
    } catch (e) {
      S.ready = false;
      $('facStatus').textContent = 'Faction Administration requires backend 7.2.';
      $('facEdit').disabled = true;
    } finally {
      S.loading = false;
    }
  }
  installDom();
  app.onRefresh(() => load());
  app.onLock(() => {
    close();
    S.feed = null;
    S.current = null;
    S.preview = null;
    S.ready = false;
  });
});

Warden.define('labels', (app) => {
  'use strict';
  let feed = null,
    loading = false,
    scheduled = null;
  const $ = (id) => document.getElementById(id);
  function label(x) {
    return x.organizationForm ? `${x.classification} · ${x.organizationForm}` : x.classification;
  }
  function byCanonical(name) {
    return (feed?.factions || []).find((x) => x.canonicalName === name) || null;
  }
  function setText(el, value) {
    if (el && el.textContent !== value) el.textContent = value;
  }
  function annotate() {
    if (!feed || !app.atLeast(feed.serviceVersion, '7.5')) return;
    document.querySelectorAll('#facList .facitem').forEach((item) => {
      const title = item.querySelector('strong');
      if (!title) return;
      const x = byCanonical(title.textContent.trim());
      if (!x) return;
      setText(item.querySelector('.small'), label(x));
    });
    const detail = $('facDetail'),
      title = detail?.querySelector('.title'),
      meta = detail?.querySelector('.meta');
    if (title && meta) {
      const x = byCanonical(title.textContent.trim());
      if (x) setText(meta, label(x));
    }
    const status = $('facStatus');
    if (status) {
      const factions = feed.factions || [],
        maj = factions.filter((x) => x.classification === 'MAJOR FACTION').length,
        inst = factions.length - maj,
        formal = factions.filter((x) => x.organizationForm === 'FORMAL').length,
        informal = factions.filter((x) => x.organizationForm === 'INFORMAL').length;
      setText(
        status,
        `BACKEND ${feed.serviceVersion} // WARDEN ${feed.wardenVersion} // ${maj} major factions // ${inst} institutions // ${formal} formal // ${informal} informal`,
      );
    }
  }
  function scheduleAnnotate() {
    clearTimeout(scheduled);
    scheduled = setTimeout(annotate, 40);
  }
  async function load() {
    if (loading || !app.session() || !$('factionManager')) return;
    loading = true;
    try {
      const r = await app.request('wardenfactionfeed', { session: app.session() });
      if (r?.ok) {
        feed = r;
        annotate();
      }
    } catch (_) {
      /* base v2.1 owns error display */
    } finally {
      loading = false;
    }
  }
  app.onRefresh(() => load());
  app.onLock(() => {
    feed = null;
  });
  const panel = $('factionManager');
  if (panel) new MutationObserver(scheduleAnnotate).observe(panel, { childList: true, subtree: true });
});
