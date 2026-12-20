Warden.define('adjustments', (app) => {
  'use strict';
  const S = { feed: null, ready: false, preview: null, loading: false };
  const $ = (id) => document.getElementById(id);
  const esc = (s) =>
    String(s ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  function installDom() {
    if ($('wardenAdjustPanel')) return;
    const audit = $('audit')?.closest('.panel');
    if (!audit) return;
    const panel = document.createElement('section');
    panel.id = 'wardenAdjustPanel';
    panel.className = 'panel';
    panel.innerHTML = `<div class="adjhead"><div><h2 style="margin-bottom:4px">Audited Warden Adjustment</h2><div class="small">Constrained correction tool over existing authoritative state. Derived finance and catalog-definition fields are excluded.</div></div><button id="openAdjustment" class="btn primary" disabled>ADJUST CAMPAIGN STATE</button></div><div id="adjustStatus" class="small" style="margin-top:9px">Backend 6.9+ required.</div><div id="adjustHistory" style="margin-top:10px"></div>`;
    audit.parentElement.insertBefore(panel, audit);
    const modal = document.createElement('div');
    modal.id = 'adjustModal';
    modal.className = 'adjmodal hidden';
    modal.innerHTML = `<div class="adjshell"><div class="mhead"><div><div class="label">AUDITED WARDEN ADJUSTMENT</div><h2>Correct Existing Campaign State</h2><div class="small">Every change records exact before/after state and a required reason. Undo is allowed only while the target still matches the audited after-state.</div></div><button id="adjX" class="btn">×</button></div><div class="adjgrid"><label class="adjwide"><span class="label">TARGET</span><select id="adjTarget" class="select"></select></label><div class="adjwide"><span class="label">CURRENT VALUE</span><div id="adjCurrent" class="adjbefore">—</div><div id="adjContext" class="small"></div></div><label class="adjwide"><span class="label">CORRECTED VALUE</span><textarea id="adjValueText" class="textarea"></textarea><input id="adjValueNumber" class="field hidden" type="number" step="1"></label><label class="adjwide"><span class="label">REASON / SOURCE OF CORRECTION</span><textarea id="adjReason" class="textarea" maxlength="1600" placeholder="Why is this correction necessary, and what establishes the corrected value?"></textarea></label></div><div id="adjResult" class="notice hidden"></div><div id="adjPreviewBox" class="review hidden"></div><div class="adjactions"><button id="adjCancel" class="btn">CANCEL</button><button id="adjPreview" class="btn primary">PREVIEW ADJUSTMENT</button><button id="adjCommit" class="btn primary" disabled>COMMIT ADJUSTMENT</button></div></div>`;
    document.body.appendChild(modal);
    $('openAdjustment').onclick = openModal;
    $('adjX').onclick = closeModal;
    $('adjCancel').onclick = closeModal;
    $('adjTarget').onchange = targetChanged;
    $('adjValueText').oninput = invalidate;
    $('adjValueNumber').oninput = invalidate;
    $('adjReason').oninput = invalidate;
    $('adjPreview').onclick = preview;
    $('adjCommit').onclick = commit;
  }
  function groupedOptions() {
    const groups = {};
    (S.feed?.targets || []).forEach((t) => (groups[t.domain] || (groups[t.domain] = [])).push(t));
    return (
      '<option value="">SELECT AUTHORITATIVE FIELD</option>' +
      Object.keys(groups)
        .sort()
        .map(
          (g) =>
            `<optgroup label="${esc(g)}">${groups[g].map((t) => `<option value="${esc(t.id)}">${esc(t.label)}</option>`).join('')}</optgroup>`,
        )
        .join('')
    );
  }
  function target() {
    return (S.feed?.targets || []).find((t) => t.id === $('adjTarget').value) || null;
  }
  function targetChanged() {
    const t = target();
    $('adjCurrent').textContent = t ? String(t.currentValue ?? '') : '—';
    $('adjContext').textContent = t?.context || '';
    const num = t?.inputType === 'number';
    $('adjValueNumber').classList.toggle('hidden', !num);
    $('adjValueText').classList.toggle('hidden', num);
    if (t) {
      if (num) {
        $('adjValueNumber').min = t.min ?? 0;
        $('adjValueNumber').max = t.max ?? 20;
        $('adjValueNumber').value = t.currentValue ?? '';
      } else $('adjValueText').value = t.currentValue ?? '';
    }
    invalidate();
  }
  function value() {
    const t = target();
    return t?.inputType === 'number' ? $('adjValueNumber').value : $('adjValueText').value;
  }
  function invalidate() {
    S.preview = null;
    $('adjCommit').disabled = true;
    $('adjPreviewBox').classList.add('hidden');
    $('adjPreviewBox').innerHTML = '';
    $('adjResult').className = 'notice hidden';
    $('adjResult').textContent = '';
  }
  function openModal() {
    if (!S.ready) return;
    $('adjTarget').innerHTML = groupedOptions();
    $('adjTarget').value = '';
    $('adjCurrent').textContent = '—';
    $('adjValueText').value = '';
    $('adjValueNumber').value = '';
    $('adjReason').value = '';
    invalidate();
    $('adjustModal').classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }
  function closeModal() {
    $('adjustModal').classList.add('hidden');
    document.body.style.overflow = '';
    invalidate();
  }
  async function preview() {
    const t = target();
    if (!t) {
      show('Select an adjustment target.', 'bad');
      return;
    }
    try {
      $('adjPreview').disabled = true;
      const r = await app.request('wardenadjustpreview', {
        session: app.session(),
        target: t.id,
        value: value(),
        reason: $('adjReason').value,
      });
      if (!r?.ok) throw new Error(r?.error || 'Adjustment preview failed.');
      S.preview = r;
      $('adjPreviewBox').innerHTML =
        '<div class="label">PREVIEW</div><ul>' +
        r.summary.map((x) => '<li>' + esc(x) + '</li>').join('') +
        '</ul>';
      $('adjPreviewBox').classList.remove('hidden');
      $('adjCommit').disabled = false;
      show('Preview is current. Commit will write this exact change.', 'ok');
    } catch (e) {
      show(e.message || String(e), 'bad');
    } finally {
      $('adjPreview').disabled = false;
    }
  }
  async function commit() {
    if (!S.preview) return;
    try {
      $('adjCommit').disabled = true;
      const t = target();
      const r = await app.request('wardenadjustcommit', {
        session: app.session(),
        target: t.id,
        value: value(),
        reason: $('adjReason').value,
        stateToken: S.preview.stateToken,
      });
      if (!r?.ok) throw new Error(r?.error || 'Adjustment commit failed.');
      show('Adjustment committed: ' + r.transactionId, 'ok');
      await loadFeed();
      setTimeout(closeModal, 350);
    } catch (e) {
      show(e.message || String(e), 'bad');
    }
  }
  function show(msg, kind) {
    $('adjResult').textContent = msg;
    $('adjResult').className = 'notice ' + (kind || 'warn');
  }
  async function undo(tx) {
    if (
      !confirm(
        'Undo audited adjustment ' +
          tx +
          '?\n\nThis will restore the exact prior value only if no later change touched that target.',
      )
    )
      return;
    try {
      const r = await app.request('wardenadjustundo', { session: app.session(), transaction: tx });
      if (!r?.ok) throw new Error(r?.error || 'Adjustment Undo failed.');
      await loadFeed();
    } catch (e) {
      alert(e.message || String(e));
    }
  }
  function renderHistory() {
    const el = $('adjustHistory');
    if (!el) return;
    const h = S.feed?.history || [];
    if (!h.length) {
      el.innerHTML = '<div class="empty">NO AUDITED MANUAL ADJUSTMENTS</div>';
      return;
    }
    el.innerHTML = h
      .map(
        (x) =>
          `<div class="adjrow"><div><strong>${esc(x.timestamp || x.campaignDate || '')}</strong><div class="small">${esc(x.transactionId)}</div></div><div><strong>${esc(x.after?.label || x.title || 'Adjustment')}</strong><div class="small">${esc(x.reason || '')}</div></div><div><span class="label">BEFORE</span> ${esc(x.before?.value ?? '')}<br><span class="label">AFTER</span> ${esc(x.after?.value ?? '')}</div><div>${x.canUndo ? `<button class="btn mini danger" data-adjundo="${esc(x.transactionId)}">UNDO</button>` : '<span class="small">UNDONE</span>'}</div></div>`,
      )
      .join('');
    el.querySelectorAll('[data-adjundo]').forEach((b) => (b.onclick = () => undo(b.dataset.adjundo)));
  }
  async function loadFeed() {
    if (S.loading) return;
    const ses = app.session();
    if (!ses) return;
    S.loading = true;
    try {
      const r = await app.request('wardenadjustfeed', { session: ses });
      if (!r?.ok) throw new Error(r?.error || 'Adjustment feed unavailable.');
      S.feed = r;
      S.ready = app.atLeast(r.serviceVersion, '6.9');
      $('openAdjustment').disabled = !S.ready;
      $('adjustStatus').textContent = S.ready
        ? `${r.targets.length} safe authoritative field target(s) available // BACKEND ${r.serviceVersion} // WARDEN ${r.wardenVersion}`
        : 'Backend 6.9+ required.';
      renderHistory();
    } catch (e) {
      S.ready = false;
      $('openAdjustment').disabled = true;
      $('adjustStatus').textContent = 'Adjustment service unavailable until backend 6.9 is deployed.';
    } finally {
      S.loading = false;
    }
  }
  installDom();
  app.onRefresh(() => loadFeed());
  app.onLock(() => {
    closeModal();
    S.feed = null;
    S.current = null;
    S.preview = null;
    S.ready = false;
  });
});

Warden.define('progression', (app) => {
  'use strict';
  const S = { feed: null, ready: false, preview: null, action: '', loading: false };
  const $ = (x) => document.getElementById(x),
    esc = (s) =>
      String(s ?? '').replace(
        /[&<>"']/g,
        (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
      );
  function installDom() {
    if ($('progressionManager')) return;
    const adj = $('wardenAdjustPanel');
    const anchor = adj || $('audit')?.closest('.panel');
    if (!anchor) return;
    const p = document.createElement('section');
    p.id = 'progressionManager';
    p.className = 'panel';
    p.innerHTML = `<div class="proghead"><div><h2 style="margin-bottom:4px">Progression Manager</h2><div class="small">Current progression authority across existing ledgers. New training and credentials only use existing CANON registries.</div></div><div class="actions"><button id="progTraining" class="btn primary" disabled>START TRAINING</button><button id="progCredential" class="btn primary" disabled>ISSUE CREDENTIAL</button></div></div><div id="progStatus" class="small" style="margin-top:8px">Backend 7.0+ required.</div><div id="progCharacters" class="progcards"></div><div class="progsections"><div class="progcard"><div class="label">INSTITUTIONAL EVIDENCE / ACCESS</div><div id="progRep"></div></div><div class="progcard"><div class="label">SHIP PROGRESSION</div><div id="progShip"></div></div></div><div class="progcard" style="margin-top:10px"><div class="label">RECENT PROGRESSION ACTIONS</div><div id="progHistory"></div></div>`;
    anchor.parentElement.insertBefore(p, anchor);
    const m = document.createElement('div');
    m.id = 'progModal';
    m.className = 'progmodal hidden';
    m.innerHTML = `<div class="progshell"><div class="mhead"><div><div class="label">PROGRESSION MANAGER</div><h2 id="progModalTitle">ACTION</h2><div id="progModalSub" class="small"></div></div><button id="progX" class="btn">×</button></div><div id="progFields" class="proggrid"></div><div id="progResult" class="notice hidden"></div><div id="progPreviewBox" class="review hidden"></div><div class="mactions"><button id="progCancel" class="btn">CANCEL</button><button id="progPreview" class="btn primary">PREVIEW</button><button id="progCommit" class="btn primary" disabled>COMMIT</button></div></div>`;
    document.body.appendChild(m);
    $('progTraining').onclick = () => open('START_TRAINING');
    $('progCredential').onclick = () => open('ISSUE_CREDENTIAL');
    $('progX').onclick = close;
    $('progCancel').onclick = close;
    $('progPreview').onclick = preview;
    $('progCommit').onclick = commit;
  }
  function pcOptions() {
    return (S.feed?.characters || [])
      .map((c) => `<option value="${esc(c.name)}">${esc(c.name)}</option>`)
      .join('');
  }
  function skillOptions() {
    return (S.feed?.skillCatalog || [])
      .map((x) => `<option value="${esc(x.skill)}">${esc(x.skill)} — ${esc(x.level)}</option>`)
      .join('');
  }
  function credOptions() {
    return (S.feed?.credentialCatalog || [])
      .map((x) => `<option value="${esc(x.name)}">${esc(x.name)}</option>`)
      .join('');
  }
  function open(action) {
    if (!S.ready) return;
    S.action = action;
    S.preview = null;
    $('progCommit').disabled = true;
    $('progPreviewBox').classList.add('hidden');
    $('progResult').className = 'notice hidden';
    if (action === 'START_TRAINING') {
      $('progModalTitle').textContent = 'Start Training Project';
      $('progModalSub').textContent =
        'Uses the existing Rapid Skill Learning rule; prerequisites remain authoritative.';
      $('progFields').innerHTML =
        `<label><span class="label">CHARACTER</span><select id="pfCharacter" class="select">${pcOptions()}</select></label><label><span class="label">CANON SKILL</span><select id="pfSkill" class="select">${skillOptions()}</select></label><label><span class="label">SCHEDULE</span><select id="pfSchedule" class="select"><option value="BASE">BASE — 3 / 5 / 10</option><option value="PRIOR_SKILLSLICK">PRIOR SAME-SKILL SKILLSLICK — 2 / 4 / 9</option><option value="ADAPTIVE_TRAINING_SUITE">ADAPTIVE TRAINING SUITE — 2 / 3 / 7</option></select></label><label><span class="label">COST / MATERIAL TERMS</span><input id="pfCost" class="field" placeholder="0cr or stated cost"></label><label class="progwide"><span class="label">TRAINER / FACILITY</span><input id="pfTrainer" class="field"></label><label class="progwide"><span class="label">PRACTICAL REQUIREMENT / COMPLICATION</span><textarea id="pfRequirement" class="textarea"></textarea></label><label class="progwide"><span class="label">START BASIS</span><textarea id="pfBasis" class="textarea" placeholder="What established access to this training now?"></textarea></label><label class="progwide"><input id="pfPrereq" type="checkbox"> I CONFIRM ALL NORMAL SKILL PREREQUISITES ARE SATISFIED.</label>`;
    } else {
      $('progModalTitle').textContent = 'Issue Existing Catalog Credential';
      $('progModalSub').textContent =
        'Creates a holder-specific record from an existing SYSTEM CATALOG definition. It cannot invent a credential.';
      $('progFields').innerHTML =
        `<label><span class="label">HOLDER</span><select id="pfHolder" class="select"><option value="Crew">Crew</option>${pcOptions()}</select></label><label><span class="label">SYSTEM CATALOG CREDENTIAL</span><select id="pfCredential" class="select">${credOptions()}</select></label><label><span class="label">COST / OBLIGATION TERMS</span><input id="pfCost" class="field" placeholder="0cr or stated obligation"></label><label><span class="label">REVIEW / EXPIRY OVERRIDE (OPTIONAL)</span><input id="pfReview" class="field"></label><label class="progwide"><span class="label">ISSUE BASIS / EVIDENCE</span><textarea id="pfBasis" class="textarea"></textarea></label><label class="progwide"><input id="pfReq" type="checkbox"> I CONFIRM THE CATALOG REQUIREMENTS ARE SATISFIED FOR THIS HOLDER.</label>`;
    }
    document
      .querySelectorAll('#progFields input,#progFields textarea,#progFields select')
      .forEach((x) => x.addEventListener('input', invalidate));
    $('progModal').classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }
  function close() {
    $('progModal').classList.add('hidden');
    document.body.style.overflow = '';
    S.preview = null;
  }
  function invalidate() {
    S.preview = null;
    $('progCommit').disabled = true;
    $('progPreviewBox').classList.add('hidden');
    $('progResult').className = 'notice hidden';
  }
  function params() {
    if (S.action === 'START_TRAINING')
      return {
        progressionAction: S.action,
        character: $('pfCharacter').value,
        skill: $('pfSkill').value,
        scheduleMode: $('pfSchedule').value,
        cost: $('pfCost').value,
        trainer: $('pfTrainer').value,
        requirement: $('pfRequirement').value,
        basis: $('pfBasis').value,
        prerequisitesConfirmed: $('pfPrereq').checked ? 'true' : 'false',
      };
    return {
      progressionAction: S.action,
      holder: $('pfHolder').value,
      credential: $('pfCredential').value,
      cost: $('pfCost').value,
      reviewExpiry: $('pfReview').value,
      basis: $('pfBasis').value,
      requirementsConfirmed: $('pfReq').checked ? 'true' : 'false',
    };
  }
  function show(msg, kind) {
    $('progResult').textContent = msg;
    $('progResult').className = 'notice ' + kind;
  }
  async function preview() {
    try {
      $('progPreview').disabled = true;
      const r = await app.request('wardenprogressionpreview', { session: app.session(), ...params() });
      if (!r?.ok) throw new Error(r?.error || 'Progression preview failed.');
      S.preview = r;
      $('progPreviewBox').innerHTML =
        '<div class="label">PREVIEW</div><ul>' +
        r.summary.map((x) => '<li>' + esc(x) + '</li>').join('') +
        '</ul>';
      $('progPreviewBox').classList.remove('hidden');
      $('progCommit').disabled = false;
      show('Preview current.', 'ok');
    } catch (e) {
      show(e.message || String(e), 'bad');
    } finally {
      $('progPreview').disabled = false;
    }
  }
  async function commit() {
    if (!S.preview) return;
    try {
      $('progCommit').disabled = true;
      const r = await app.request('wardenprogressioncommit', {
        session: app.session(),
        ...params(),
        stateToken: S.preview.stateToken,
      });
      if (!r?.ok) throw new Error(r?.error || 'Progression commit failed.');
      show('Progression committed: ' + r.transactionId, 'ok');
      await load();
      setTimeout(close, 350);
    } catch (e) {
      show(e.message || String(e), 'bad');
    }
  }
  async function undo(tx) {
    if (
      !confirm(
        'Undo progression transaction ' +
          tx +
          '?\n\nUndo will refuse if the training or credential record has changed since issuance.',
      )
    )
      return;
    try {
      const r = await app.request('wardenprogressionundo', { session: app.session(), transaction: tx });
      if (!r?.ok) throw new Error(r?.error || 'Progression Undo failed.');
      await load();
    } catch (e) {
      alert(e.message || String(e));
    }
  }
  function render() {
    const f = S.feed;
    if (!f) return;
    $('progCharacters').innerHTML = (f.characters || [])
      .map((c) => {
        const skills =
            (f.skills || [])
              .filter((x) => x.character === c.name)
              .map((x) => x.skill + ' (' + x.level + ')')
              .join(', ') || '—',
          tr =
            (f.activeTraining || [])
              .filter((x) => x.character === c.name)
              .map((x) => x.skill + ' — ' + x.status)
              .join('; ') || 'none',
          legal =
            (f.legal || [])
              .filter((x) => x.holder === c.name)
              .map((x) => x.name + ' [' + x.status + ']')
              .join('; ') || 'none';
        return `<div class="progcard"><strong>${esc(c.name)}</strong><div class="progmini">Debt ${esc(c.debt || '—')} · withholding ${esc(c.withholding || '—')}</div><div class="progmini">${esc(c.stressRecovery || '')}</div><div class="progmini"><span class="label">Credential stage</span> ${esc(c.credentialStage || '—')}</div><div class="progmini"><span class="label">Skills</span> ${esc(skills)}</div><div class="progmini"><span class="label">Active training</span> ${esc(tr)}</div><div class="progmini"><span class="label">Legal</span> ${esc(legal)}</div></div>`;
      })
      .join('');
    $('progRep').innerHTML =
      '<table class="progtable">' +
      (f.reputation || [])
        .map(
          (x) =>
            `<tr><td><strong>${esc(x.name)}</strong><div class="small">${esc(x.access)}</div></td><td>${esc(x.reliability)}/${esc(x.safety)}/${esc(x.workerFairness)}/${esc(x.discretion)}/${esc(x.legalCommercial)}</td></tr>`,
        )
        .join('') +
      '</table>';
    $('progShip').innerHTML =
      '<table class="progtable">' +
      (f.ship || [])
        .map(
          (x) =>
            `<tr><td><strong>${esc(x.name)}</strong><div class="small">${esc(x.accessRequirement)}</div></td><td>${esc(x.status)}<br>${esc(x.fundsReserved)} / ${esc(x.targetCost)}</td></tr>`,
        )
        .join('') +
      '</table>';
    const h = f.history || [];
    $('progHistory').innerHTML = h.length
      ? h
          .map(
            (x) =>
              `<div class="proghistory"><div><strong>${esc(x.timestamp)}</strong><div class="small">${esc(x.transactionId)}</div></div><div>${esc(x.title)}<div class="small">${esc(x.note || '')}</div></div><div>${x.canUndo ? `<button class="btn mini danger" data-pundo="${esc(x.transactionId)}">UNDO</button>` : '<span class="small">UNDONE</span>'}</div></div>`,
          )
          .join('')
      : '<div class="empty">NO STANDALONE PROGRESSION ACTIONS</div>';
    $('progHistory')
      .querySelectorAll('[data-pundo]')
      .forEach((b) => (b.onclick = () => undo(b.dataset.pundo)));
  }
  async function load() {
    if (S.loading || !app.session()) return;
    S.loading = true;
    try {
      const r = await app.request('wardenprogressionfeed', { session: app.session() });
      if (!r?.ok) throw new Error(r?.error || 'Progression feed unavailable.');
      S.feed = r;
      S.ready = app.atLeast(r.serviceVersion, '7.0');
      $('progTraining').disabled = !S.ready;
      $('progCredential').disabled = !S.ready;
      $('progStatus').textContent = S.ready
        ? `BACKEND ${r.serviceVersion} // WARDEN ${r.wardenVersion} // ${r.skillCatalog.length} CANON skills // ${r.credentialCatalog.length} catalog credentials`
        : 'Backend 7.0+ required.';
      render();
    } catch (e) {
      S.ready = false;
      $('progTraining').disabled = true;
      $('progCredential').disabled = true;
      $('progStatus').textContent = 'Progression Manager requires backend 7.0.';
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
