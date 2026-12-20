Warden.define('sessionClose', (app) => {
  'use strict';

  const STATE = { context: null, preview: null, stateToken: '', mutations: [] };
  let revision = 0,
    contextLoad = 0;
  const $ = (id) => document.getElementById(id);
  const esc = app.esc;
  const money = (v) =>
    (Number(v) || 0).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + 'cr';

  function installPanel() {
    if ($('sessionClosePanel')) return;
    const consoleEl = $('console');
    const metrics = consoleEl?.querySelector('.metrics');
    if (!consoleEl || !metrics) return;
    const panel = document.createElement('section');
    panel.id = 'sessionClosePanel';
    panel.className = 'panel sessionclose-panel';
    panel.style.marginTop = '15px';
    panel.innerHTML = `
      <div class="sessionclose-head">
        <div><h2 style="margin:0">Session Close</h2><div class="small">Consolidate factual session continuity. Weekly payroll remains under the existing Saturday/Sunday financial workflow.</div></div>
        <button id="openSessionClose" class="btn primary" type="button">OPEN SESSION CLOSE</button>
      </div>
      <div id="sessionCloseVersion" class="small" style="margin-top:9px">Requires Warden backend v1.4 / service v6.5.</div>`;
    metrics.insertAdjacentElement('afterend', panel);
    $('openSessionClose').addEventListener('click', openSessionClose);
  }

  function installModal() {
    if ($('sessionCloseModal')) return;
    const modal = document.createElement('div');
    modal.id = 'sessionCloseModal';
    modal.className = 'modal hidden';
    modal.innerHTML = `<div class="shell">
      <div class="mhead"><div><div class="label">CAMPAIGN ADMINISTRATION</div><h2>SESSION CLOSE</h2><div class="small">Records factual outcomes in Timeline & Session Log. Does not post weekly payroll or auto-advance training.</div></div><button id="sessionCloseX" class="btn">×</button></div>
      <div id="sessionCloseContext" class="sessionclose-context"></div>
      <div class="sessionclose-grid">
        <label><span class="label">SESSION NUMBER</span><input id="scNumber" class="field" type="number" min="1" max="999"></label>
        <label><span class="label">SESSION TITLE (OPTIONAL)</span><input id="scTitle" class="field" maxlength="180"></label>
        <label><span class="label">REAL-WORLD DATE</span><input id="scRealDate" class="field" placeholder="YYYY-MM-DD"></label>
        <label><span class="label">LOCATIONS VISITED</span><input id="scLocations" class="field" maxlength="1000"></label>
        <label><span class="label">CAMPAIGN START</span><input id="scStart" class="field" placeholder="YYYY-DDD"></label>
        <label><span class="label">CAMPAIGN END</span><input id="scEnd" class="field" placeholder="YYYY-DDD"></label>
        <label class="wide"><span class="label">FACTUAL SESSION SUMMARY</span><textarea id="scSummary" class="textarea" maxlength="1800"></textarea></label>
        <label class="wide"><span class="label">IMPORTANT SCENES / DECISIONS</span><textarea id="scDecisions" class="textarea" maxlength="1800"></textarea></label>
        <label class="wide"><span class="label">NPC / RELATIONSHIP CHANGES</span><textarea id="scNpc" class="textarea" maxlength="1800"></textarea></label>
        <label class="wide"><span class="label">INFORMATION DISCOVERED</span><textarea id="scDiscoveries" class="textarea" maxlength="1800"></textarea></label>
        <label class="wide"><span class="label">PROMISES / FAVORS / DEBTS / CONTRACTS / BETRAYALS</span><textarea id="scObligations" class="textarea" maxlength="1800"></textarea></label>
        <label class="wide"><span class="label">INJURIES / CONDITIONS / STRESS / CYBERNETICS / EQUIPMENT CHANGES</span><textarea id="scStatus" class="textarea" maxlength="1800"></textarea></label>
        <label class="wide"><span class="label">CREDITS / OTHER REWARDS</span><textarea id="scRewards" class="textarea" maxlength="1400"></textarea></label>
        <label class="wide"><span class="label">UNRESOLVED QUESTIONS / IMMEDIATE NEXT STEPS</span><textarea id="scUnresolved" class="textarea" maxlength="1800"></textarea></label>
        <label class="wide"><span class="label">REQUIRED SOURCE UPDATES</span><textarea id="scUpdates" class="textarea" maxlength="1800"></textarea></label>
      </div>
      <div id="sessionClosePreview" class="review hidden"></div>
      <div id="sessionCloseResult" class="notice hidden"></div>
      <div class="mactions"><button id="sessionCloseCancel" class="btn">CANCEL</button><button id="sessionClosePreviewBtn" class="btn primary">PREVIEW SESSION CLOSE</button><button id="sessionCloseCommit" class="btn primary" disabled>COMMIT SESSION CLOSE</button></div>
    </div>`;
    document.body.appendChild(modal);
    $('sessionCloseX').addEventListener('click', closeSessionClose);
    $('sessionCloseCancel').addEventListener('click', closeSessionClose);
    $('sessionClosePreviewBtn').addEventListener('click', previewSessionClose);
    $('sessionCloseCommit').addEventListener('click', commitSessionClose);
    modal.querySelectorAll('input,textarea').forEach((x) =>
      x.addEventListener('input', () => {
        invalidate();
        $('sessionCloseCommit').disabled = true;
        $('sessionClosePreview').classList.add('hidden');
      }),
    );
  }

  function closeSessionClose() {
    ++contextLoad;
    const m = $('sessionCloseModal');
    if (m) m.classList.add('hidden');
    document.body.style.overflow = '';
    invalidate();
  }

  function contextHtml(c) {
    const finance = (c.finance || [])
      .map((x) => {
        const weekly = x.weeklyCurrent
          ? `WEEKLY CURRENT THROUGH ${esc(x.weeklyCloseThrough)}`
          : `WEEKLY FOLLOW-UP THROUGH ${esc(x.weeklyCloseThrough)}`;
        const interest = x.interestDue
          ? `INTEREST DUE ${esc(x.nextInterestCheckpoint)}`
          : x.nextInterestCheckpoint
            ? `NEXT INTEREST ${esc(x.nextInterestCheckpoint)}`
            : 'INTEREST CHECKPOINT UNRESOLVED';
        return `<div class="ctx"><strong>${esc(x.name)}</strong><br>${weekly} · ${interest}<br>Debt ${money(x.totalObligation)} · Personal ${money(x.personalBalance)} · Withhold ${esc(x.withholding)}</div>`;
      })
      .join('');
    const active = c.activeContracts?.length ? c.activeContracts.map((x) => esc(x.title)).join('; ') : 'None';
    const training = c.activeTraining?.length
      ? c.activeTraining.map((x) => `${esc(x.character)} — ${esc(x.skill)} (${esc(x.status)})`).join('<br>')
      : 'None';
    return `${finance}<div class="ctx"><strong>ACTIVE CONTRACTS</strong><br>${active}</div><div class="ctx"><strong>ACTIVE TRAINING — REVIEW ONLY</strong><br>${training}</div>`;
  }

  async function openSessionClose() {
    const token = app.session();
    if (!token || $('console').inert || !$('sessionCloseModal').classList.contains('hidden')) return;
    invalidate();
    $('sessionCloseCommit').disabled = true;
    $('sessionClosePreview').classList.add('hidden');
    $('sessionCloseResult').className = 'notice hidden';
    $('sessionCloseModal').classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    $('scStateControls').replaceChildren();
    $('sessionClosePreviewBtn').disabled = true;
    $('sessionCloseContext').innerHTML = '<div class="ctx">LOADING SESSION CONTEXT…</div>';
    const id = ++contextLoad;
    try {
      const c = await app.request('wardensessionpreview', { session: token, contextOnly: 'true' });
      if (!c?.ok) throw new Error(c?.error || 'Session Close context unavailable.');
      if (id !== contextLoad) return;
      renderContext(c);
      $('sessionClosePreviewBtn').disabled = false;
      $('sessionCloseVersion').textContent =
        `BACKEND ${c.serviceVersion || '?'} // WARDEN ${c.wardenVersion || '?'} // SESSION CLOSE READY`;
      $('sessionCloseContext').innerHTML = contextHtml(c);
      $('scNumber').value = c.suggestedSessionNumber || '';
      $('scStart').value = c.campaignDate || '';
      $('scEnd').value = c.campaignDate || '';
      $('scRealDate').value = new Date().toISOString().slice(0, 10);
      app.dashboard.contextFromSession();
    } catch (e) {
      if (id !== contextLoad) return;
      $('sessionCloseContext').innerHTML =
        `<div class="ctx" style="border-color:var(--danger)">${esc(e.message || e)}</div>`;
      $('sessionCloseVersion').textContent = 'SESSION CLOSE BACKEND NOT AVAILABLE';
    }
  }

  function params() {
    return {
      session: app.session(),
      stateChanges: JSON.stringify(collectChanges()),
      sessionNumber: $('scNumber').value,
      sessionTitle: $('scTitle').value,
      realDate: $('scRealDate').value,
      campaignStart: $('scStart').value,
      campaignEnd: $('scEnd').value,
      locations: $('scLocations').value,
      summary: $('scSummary').value,
      decisions: $('scDecisions').value,
      npcChanges: $('scNpc').value,
      discoveries: $('scDiscoveries').value,
      obligations: $('scObligations').value,
      statusChanges: $('scStatus').value,
      rewards: $('scRewards').value,
      unresolved: $('scUnresolved').value,
      requiredUpdates: $('scUpdates').value,
    };
  }

  async function previewSessionClose() {
    $('sessionClosePreviewBtn').disabled = true;
    $('sessionCloseCommit').disabled = true;
    try {
      invalidate();
      const id = revision,
        fields = params();
      const r = await app.request('wardensessionpreview', fields);
      if (id !== revision || JSON.stringify(fields) !== JSON.stringify(params())) return;
      STATE.reviewed = fields;
      if (!r?.ok) throw new Error(r?.error || 'Session Close preview failed.');
      if (fields.stateChanges !== '[]' && !r.stateToken)
        throw Error('Session state review token missing. Preview again.');
      STATE.preview = r;
      STATE.stateToken = String(r.stateToken || '');
      renderPreview(r);
      const warnings = r.warnings?.length
        ? `<ul>${r.warnings.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`
        : '<div class="small">No follow-up warnings.</div>';
      $('sessionClosePreview').innerHTML =
        `<strong>SESSION ${esc(r.record.sessionNumber)} — ${esc(r.record.campaignStart)} → ${esc(r.record.campaignEnd)}</strong><br><span class="small">This writes Timeline & Session Log only. No weekly wages, charges, interest, or training progress are posted by Session Close.</span>${warnings}`;
      $('sessionClosePreview').classList.remove('hidden');
      $('sessionCloseCommit').disabled = false;
      $('sessionCloseResult').className = 'notice hidden';
    } catch (e) {
      $('sessionCloseResult').textContent = String(e.message || e);
      $('sessionCloseResult').className = 'notice bad';
    } finally {
      $('sessionClosePreviewBtn').disabled = false;
    }
  }

  async function commitSessionClose() {
    if (!STATE.preview) return;
    $('sessionCloseCommit').disabled = true;
    $('sessionClosePreviewBtn').disabled = true;
    try {
      if (JSON.stringify(params()) !== JSON.stringify(STATE.reviewed))
        throw Error('Session fields changed. Preview again.');
      const fields = { ...STATE.reviewed };
      if (STATE.stateToken) fields.stateToken = STATE.stateToken;
      STATE.preview = null;
      const r = await app.request('wardensessionclose', fields);
      if (!r?.ok) throw new Error(r?.error || 'Session Close commit failed.');
      $('sessionCloseResult').textContent = `SESSION ${r.sessionNumber} RECORDED // ${r.receipt}`;
      $('sessionCloseResult').className = 'notice ok';
      invalidate();
      const completed = contextLoad;
      setTimeout(() => {
        if (completed === contextLoad) closeSessionClose();
      }, 900);
      app.console.feed(true);
    } catch (e) {
      $('sessionCloseResult').textContent = String(e.message || e);
      $('sessionCloseResult').className = 'notice bad';
    } finally {
      $('sessionClosePreviewBtn').disabled = false;
    }
  }

  function invalidate() {
    ++revision;
    STATE.preview = null;
    STATE.reviewed = null;
    STATE.stateToken = '';
    STATE.mutations = [];
    const commit = $('sessionCloseCommit');
    const preview = $('sessionClosePreview');
    const detail = $('scStatePreview');
    if (commit) commit.disabled = true;
    if (preview) preview.classList.add('hidden');
    if (detail) detail.innerHTML = '';
  }

  function installDom() {
    const context = $('sessionCloseContext');
    if (context && !$('scStructuredState')) {
      const box = document.createElement('div');
      box.id = 'scStructuredState';
      box.className = 'rewardbox';
      box.innerHTML = `
        <div class="rewardhead">
          <div>
            <div class="label">STRUCTURED CURRENT STATE / TRAINING</div>
            <div class="small">Optional explicit mutations. Blank Stress means no change. Training advances only when you affirm this session satisfied the listed requirement.</div>
          </div>
        </div>
        <div id="scStateControls" class="small" style="margin-top:8px">Open Session Close to load current state.</div>
        <div id="scStatePreview"></div>`;
      context.insertAdjacentElement('afterend', box);
    }
    const sub = document.querySelector('header .sub');
    if (sub)
      sub.textContent =
        'Private campaign administration — closeout v1.5 // audited campaign effects & session state';
  }

  function renderContext(c) {
    STATE.context = c || null;
    STATE.stateToken = '';
    const host = $('scStateControls');
    if (!host) return;

    const chars = Array.isArray(c?.characters) ? c.characters : [];
    const training = Array.isArray(c?.activeTraining) ? c.activeTraining : [];
    const characterHtml = chars.length
      ? `
      <div class="label" style="margin-top:8px">CURRENT STRESS</div>
      <div class="scstate-grid">${chars
        .map((x) => {
          const current =
            x.currentStress === null || x.currentStress === undefined ? 'unreadable' : x.currentStress;
          const minimum =
            x.minimumStress === null || x.minimumStress === undefined
              ? ''
              : ` · explicit minimum ${esc(x.minimumStress)}`;
          const minAttr =
            x.minimumStress === null || x.minimumStress === undefined ? '0' : String(x.minimumStress);
          const disabled = x.currentStress === null || x.currentStress === undefined ? ' disabled' : '';
          return `<label class="scstate-card">
          <strong>${esc(x.name)}</strong>
          <span class="small">Current ${esc(current)}${minimum}</span>
          <input class="field scStress" data-character="${esc(x.name)}" type="number" min="${esc(minAttr)}" max="20" step="1" placeholder="No change"${disabled}>
        </label>`;
        })
        .join('')}</div>`
      : '<div class="small">No current characters available.</div>';

    const trainingHtml = training.length
      ? `
      <div class="label" style="margin-top:14px">ACTIVE TRAINING</div>
      <div class="scstate-card">${training
        .map((t) => {
          const disabled = t.canAdvance ? '' : ' disabled';
          const note = t.canAdvance
            ? 'Check only if this session actually satisfied the requirement below.'
            : 'This active row is not in a machine-readable session-progress format and cannot be advanced here.';
          return `<label class="scstate-training">
          <input class="scTraining" data-row="${esc(t.row)}" type="checkbox"${disabled}>
          <span><strong>${esc(t.character)} — ${esc(t.skill)} (${esc(t.level)})</strong>
          <span class="small">${esc(t.status)}${t.timeRemaining ? ' · ' + esc(t.timeRemaining) : ''}<br>${esc(note)}<br>REQUIREMENT: ${esc(t.requirement || 'No requirement text recorded.')}</span></span>
        </label>`;
        })
        .join('')}</div>`
      : '<div class="small" style="margin-top:12px">No active Training projects.</div>';

    host.innerHTML = characterHtml + trainingHtml;
    host.querySelectorAll('input').forEach((el) => el.addEventListener('input', invalidate));
  }

  function collectChanges() {
    const changes = [];
    document.querySelectorAll('.scStress').forEach((input) => {
      const raw = String(input.value || '').trim();
      if (!raw) return;
      changes.push({
        type: 'STRESS',
        character: input.dataset.character || '',
        value: Number(raw),
      });
    });
    document.querySelectorAll('.scTraining:checked').forEach((input) => {
      changes.push({
        type: 'TRAINING',
        row: Number(input.dataset.row),
        qualifies: true,
      });
    });
    return changes;
  }

  function renderPreview(payload) {
    const box = $('scStatePreview');
    if (!box) return;
    const list = Array.isArray(payload?.stateMutations) ? payload.stateMutations : [];
    STATE.mutations = list;
    if (!list.length) {
      box.innerHTML = '<div class="small">Structured state changes: none.</div>';
      return;
    }
    box.innerHTML = `<div class="label">STRUCTURED STATE CHANGES IN THIS COMMIT</div><ul>${list
      .map((m) => {
        if (String(m.type).toUpperCase() === 'STRESS') {
          return `<li>${esc(m.character)}: Stress ${esc(m.from)} → ${esc(m.to)}${m.minimumStress !== null && m.minimumStress !== undefined ? `; minimum ${esc(m.minimumStress)} preserved` : ''}</li>`;
        }
        if (String(m.type).toUpperCase() === 'TRAINING') {
          return `<li>${esc(m.character)} — ${esc(m.skill)}: ${esc(m.fromCompleted)} / ${esc(m.totalSessions)} → ${esc(m.toCompleted)} / ${esc(m.totalSessions)}${m.complete ? '; completes training and synchronizes Character Skills' : ''}</li>`;
        }
        return `<li>${esc(m.type)}</li>`;
      })
      .join('')}</ul>`;
  }

  function setStatus(text) {
    const el = $('sessionCloseVersion');
    if (el) el.textContent = text;
  }
  async function check() {
    if (checking) return;
    const token = app.session();
    if (!$('sessionCloseVersion')) return;
    if (!token) {
      setStatus('Unlock Warden Console to verify Session Close backend.');
      return;
    }
    checking = true;
    try {
      const r = await app.request('wardenversion', { session: token });
      if (!r?.ok) throw new Error(r?.error || 'Version check failed.');
      setStatus(
        `BACKEND ${r.serviceVersion || '?'} // WARDEN ${r.wardenVersion || '?'} // SESSION CLOSE READY`,
      );
    } catch (e) {
      setStatus('SESSION CLOSE VERSION CHECK UNAVAILABLE');
    } finally {
      checking = false;
    }
  }
  let checking = false;
  installPanel();
  installModal();
  installDom();
  app.onLock(() => {
    closeSessionClose();
    setStatus('Unlock Warden Console to verify Session Close backend.');
  });
  app.onRefresh(check);
  return { open: openSessionClose };
});
