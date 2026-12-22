Warden.define('console', (app) => {
  const S = {
    feed: null,
    current: null,
    preview: null,
    mode: 'close',
    transaction: '',
    rewardOptions: null,
    rewardOptionsError: '',
  };
  const $ = (x) => document.getElementById(x);
  const money = (v) =>
    (Number(v) || 0).toLocaleString(undefined, {
      minimumFractionDigits: Number.isInteger(Number(v) || 0) ? 0 : 2,
      maximumFractionDigits: 2,
    }) + 'cr';
  const esc = app.esc;
  function show(el, msg, kind = 'warn') {
    el.textContent = msg;
    el.className = 'notice ' + kind;
  }
  function hide(el) {
    el.textContent = '';
    el.className = 'notice hidden';
  }
  function lock() {
    window.HubGscCloseout?.clear();
    ++feedId;
    close();
    app.clear();
    app.connection.set('AUTH');
    S.feed = null;
    S.rewardOptions = null;
    S.rewardOptionsError = '';
    $('console').classList.add('hidden');
    $('auth').classList.remove('hidden');
    $('refresh').classList.add('hidden');
    $('lock').classList.add('hidden');
    $('cards').innerHTML = '';
    $('history').innerHTML = '';
    $('audit').innerHTML = '';
    hide($('consoleResult'));
    $('status').textContent = 'WARDEN AUTHENTICATION REQUIRED';
    $('date').textContent = '';
  }
  function returnToPlayer() {
    lock();
    location.replace('index.html');
  }
  async function enter() {
    $('auth').classList.add('hidden');
    $('console').classList.remove('hidden');
    $('refresh').classList.remove('hidden');
    $('lock').classList.remove('hidden');
    await feed();
  }
  let feedId = 0,
    feedError = '';
  async function feed(manual = false) {
    const id = ++feedId;
    app.connection.set('CONNECTING');
    $('status').textContent = 'LOADING WARDEN RECORDS…';
    try {
      const r = await app.request('wardenfeed', { session: app.session() });
      if (id !== feedId) return;
      if (!r?.ok || !Array.isArray(r.active))
        throw new Error(r?.error || r?.message || 'Could not load Warden records.');
      if (feedError && $('consoleResult').textContent === feedError) hide($('consoleResult'));
      feedError = '';
      S.feed = r;
      render();
      app.refreshed(r, manual);
      app.connection.set('READY');
      $('status').textContent = 'WARDEN CONSOLE READY';
      $('date').textContent = r.campaignDate ? 'CAMPAIGN DATE ' + r.campaignDate : '';
    } catch (e) {
      if (id !== feedId) return;
      app.connection.set('ERROR');
      feedError = String(e.message || e);
      show($('consoleResult'), feedError, 'bad');
      if (/session|auth/i.test(String(e.message || e))) lock();
      else $('status').textContent = 'WARDEN SERVICE ERROR';
    }
  }
  async function ensureRewardOptions() {
    if (S.rewardOptions) return S.rewardOptions;
    if (S.rewardOptionsError) throw new Error(S.rewardOptionsError);
    try {
      const r = await app.request('wardenrewardoptions', { session: app.session() });
      if (!r?.ok) throw new Error(r?.error || r?.message || 'Structured progression options unavailable.');
      app.continuity.options(r);
      S.rewardOptions = r;
      return r;
    } catch (e) {
      S.rewardOptionsError = String(e.message || e);
      throw e;
    }
  }
  function actionHtml(c, i) {
    if ((c.participants || []).includes('GSC'))
      return `<div class="rowactions"><button class="btn mini" data-gsc-reconcile="${i}">GSC · RECONCILE</button></div>`;
    const a = c.audit || {};
    if (!a.canUndo && !a.canAmend) return '<div class="small">LEGACY / NOT AUDITED</div>';
    return `<div class="rowactions">${a.canAmend ? `<button class="btn mini" data-amend="${i}">AMEND</button>` : ''}${a.canUndo ? `<button class="btn mini danger" data-undo="${i}">UNDO CLOSEOUT</button>` : ''}</div>`;
  }
  function render() {
    const a = S.feed?.active || [],
      h = Array.isArray(S.feed?.history) ? S.feed.history : [],
      au = Array.isArray(S.feed?.audit) ? S.feed.audit : [];
    $('ac').textContent = a.length;
    $('hc').textContent = h.length;
    $('auc').textContent = au.length;
    $('cards').innerHTML = a.length
      ? a
          .map(
            (c, i) =>
              `<article class="card"><div class="title">${esc(c.title)}</div><div class="meta">${esc(c.contractId || c.jobId || '')} · ${esc(c.employer || 'Employer withheld')}</div><div class="meta">Participants: ${esc((c.participants || []).join(', '))}</div><div class="pay">${esc(c.basePay || 'Payout per contract closeout')}</div><span class="tag">${esc(c.status)}</span>${c.qualifiedContractorConfirmed ? '<span class="tag warn">CONTRACTOR CONFIRMED</span>' : ''}<div style="margin-top:12px"><button class="btn primary" data-r="${i}">RESOLVE CONTRACT</button></div></article>`,
          )
          .join('')
      : '<div class="empty">No active accepted contracts are awaiting closeout.</div>';
    document
      .querySelectorAll('[data-r]')
      .forEach((b) => (b.onclick = () => open(a[Number(b.dataset.r)], 'close')));
    $('history').innerHTML = h.length
      ? h
          .map(
            (c, i) =>
              `<div class="history"><div><strong>${esc(c.title)}</strong><div class="small">${esc(c.contractId || c.jobId || '')}</div>${c.audit?.transactionId ? `<div class="small">${esc(c.audit.transactionId)}</div>` : ''}</div><div>${esc(c.status)}</div><div>${esc(c.closedDate || '')}</div><div class="money">${money(c.totalPayout)}</div>${actionHtml(c, i)}</div>`,
          )
          .join('')
      : Array.isArray(S.feed.history)
        ? '<div class="empty">No posted contract closeouts yet.</div>'
        : '<div class="empty">Closeouts unavailable. Refresh to retry.</div>';
    document
      .querySelectorAll('[data-amend]')
      .forEach((b) => (b.onclick = () => open(h[Number(b.dataset.amend)], 'amend')));
    document
      .querySelectorAll('[data-undo]')
      .forEach((b) => (b.onclick = () => undo(h[Number(b.dataset.undo)], b)));
    document.querySelectorAll('[data-gsc-reconcile]').forEach((b) =>
      (b.onclick = () => window.HubGscCloseout?.reconcile(h[Number(b.dataset.gscReconcile)])));
    $('audit').innerHTML = au.length
      ? au
          .map(
            (e) =>
              `<div class="auditrow"><div>${esc(e.completedTimestamp || e.timestamp || '')}<div class="auditstate ${esc(String(e.state || '').toLowerCase())}">${esc(e.state || '')}</div></div><div><strong>${esc(e.eventType || '')}</strong><div class="small">${esc(e.campaignDate || '')}</div></div><div><strong>${esc(e.title || e.contractId || e.jobId || 'Contract')}</strong><div class="small">${esc(e.transactionId || '')}</div>${e.targetTransactionId ? `<div class="small">TARGET ${esc(e.targetTransactionId)}</div>` : ''}</div><div>${money(e.netCrewPayout)}${Number(e.structuredRewardCount) > 0 ? `<div class="small">${Number(e.structuredRewardCount)} structured reward action(s)</div>` : ''}${e.note ? `<div class="small">${esc(e.note)}</div>` : ''}</div></div>`,
          )
          .join('')
      : Array.isArray(S.feed.audit)
        ? '<div class="empty">No audited closeout activity yet. Legacy closeouts remain read-only.</div>'
        : '<div class="empty">Audit unavailable. Refresh to retry.</div>';
  }
  function review(c, amend) {
    const r = [];
    if (c.bonusesBenefits) r.push('Existing bonuses / benefits: ' + c.bonusesBenefits);
    if (c.standingTags) r.push('Existing evidence / standing guidance: ' + c.standingTags);
    if (c.credentialRequirement) r.push('Existing credential requirement: ' + c.credentialRequirement);
    return (
      '<div class="label">EXISTING STRUCTURES TO REVIEW</div>' +
      (r.length
        ? '<ul>' + r.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>'
        : '<div class="small">No additional machine-readable progression target is attached. The console will not invent one.</div>') +
      '<div class="small" style="margin-top:8px">Institutional evidence is recorded in the existing Reputation dimensions. Credentials update only existing non-catalog Licenses & Legal records. Equipment must come from a CANON Hub Purchase Catalog entry. Ship contributions update an existing Ship Progression milestone.</div>' +
      (amend
        ? '<div class="small" style="margin-top:8px">AMEND reverses the prior audited payout and progression rewards, restores the transaction baseline, then commits these corrected values as a superseding transaction.</div>'
        : '')
    );
  }
  async function open(c, mode) {
    if ((c?.participants || []).includes('GSC')) {
      if (mode === 'close' && window.HubGscCloseout) {
        await window.HubGscCloseout.open(c);
        return;
      }
      alert('Corporate contracts require corporate settlement or reconciliation.');
      return;
    }
    S.current = c;
    S.preview = null;
    S.mode = mode;
    S.transaction = mode === 'amend' ? c.audit?.transactionId || '' : '';
    $('mtitle').textContent = c.title || 'Contract';
    $('mmeta').textContent = [c.contractId || c.jobId, (c.participants || []).join(', '), S.transaction]
      .filter(Boolean)
      .join(' · ');
    if (mode === 'amend') {
      $('mkicker').textContent = 'AMEND CONTRACT RESOLUTION';
      $('cstatus').value = c.status || 'Completed';
      $('closed').value = c.closedDate || S.feed?.campaignDate || '';
      $('gross').value = String(Number(c.audit?.grossPayout) || 0);
      $('contractor').value = String(Number(c.audit?.contractorCost) || 0);
      $('summary').value = c.audit?.playerSummary || c.closeoutSummary || '';
      $('outcome').value = c.audit?.canonicalOutcome || '';
      $('commit').textContent = 'COMMIT AMENDMENT';
    } else {
      $('mkicker').textContent = 'CONTRACT RESOLUTION';
      $('cstatus').value = 'Completed';
      $('closed').value = S.feed?.campaignDate || '';
      $('gross').value = '';
      $('contractor').value = '0';
      $('summary').value = '';
      $('outcome').value = '';
      $('commit').textContent = 'COMMIT CLOSEOUT';
    }
    $('contractorNote').textContent = c.qualifiedContractorConfirmed
      ? 'A qualified contractor was confirmed at acceptance. Enter agreed compensation; it is deducted before player shares are posted.'
      : 'No qualified contractor is recorded. Leave contractor compensation at 0 unless an obligation was established in play.';
    $('review').innerHTML = review(c, mode === 'amend');
    hide($('result'));
    $('details').classList.add('hidden');
    $('commit').disabled = true;
    calc();
    $('rewardList').innerHTML = '';
    $('rewardAvailability').textContent = 'Loading current progression structures…';
    $('addReward').disabled = true;
    $('modal').classList.remove('hidden');
    window.HubDialog?.open($('modal'), $('x'));
    document.body.style.overflow = 'hidden';
    app.continuity.open(c, mode);
    app.contacts.open(c, mode, S.feed);
    document.dispatchEvent(
      new CustomEvent('warden:contract-open', {
        detail: {
          contract: c,
          mode,
          campaignDate: S.feed?.campaignDate || '',
          serviceVersion: S.feed?.serviceVersion || '',
        },
      }),
    );
    try {
      await ensureRewardOptions();
      if (c !== S.current) return;
      $('rewardAvailability').textContent =
        'Current Progression Ledger options loaded. Structured reward changes will be audited with this closeout.';
      $('addReward').disabled = false;
      const prior = mode === 'amend' ? c.audit?.structuredRewards || [] : [];
      prior
        .filter((x) => !['CONTACT', 'CONTINUITY'].includes(String(x?.type).toUpperCase()))
        .forEach(addReward);
    } catch (e) {
      $('rewardAvailability').textContent =
        'Structured rewards unavailable: ' +
        String(e.message || e) +
        ' Closeout can still proceed with no structured rewards.';
    }
  }
  function close() {
    app.continuity.clear();
    app.contacts.clear();
    app.between.reset();
    S.reviewed = null;
    S.current = null;
    S.preview = null;
    S.mode = 'close';
    S.transaction = '';
    invalidate();
    $('modal').classList.add('hidden');
    window.HubDialog?.close($('modal'));
    document.body.style.overflow = '';
  }
  function calc() {
    const g = Math.max(0, Number($('gross').value) || 0),
      c = Math.max(0, Number($('contractor').value) || 0);
    $('cg').textContent = money(g);
    $('cc').textContent = '−' + money(c);
    $('cn').textContent = money(Math.max(0, g - c));
    invalidate();
  }
  function invalidate() {
    ++serial;
    S.preview = null;
    S.reviewed = null;
    $('commit').disabled = true;
  }
  function opt(value, label, selected) {
    return `<option value="${esc(value)}"${selected ? ' selected' : ''}>${esc(label)}</option>`;
  }
  function rewardTypeOptions(type) {
    return [
      opt('EVIDENCE', 'INSTITUTIONAL EVIDENCE', type === 'EVIDENCE'),
      opt('LEGAL', 'EXISTING LEGAL / CREDENTIAL RECORD', type === 'LEGAL'),
      opt('EQUIPMENT', 'CANON EQUIPMENT AWARD', type === 'EQUIPMENT'),
      opt('SHIP', 'SHIP-PROGRESSION RESERVE', type === 'SHIP'),
    ].join('');
  }
  function addReward(prefill = {}) {
    if (!S.rewardOptions) return;
    const el = document.createElement('div');
    el.className = 'reward';
    el.innerHTML = `<div class="rewardtop"><select class="select rewardType">${rewardTypeOptions(prefill.type || 'EVIDENCE')}</select><button type="button" class="btn mini danger removeReward">REMOVE</button></div><div class="rewardfields"></div><div class="rewardcontext"></div>`;
    $('rewardList').appendChild(el);
    el.querySelector('.removeReward').onclick = () => {
      el.remove();
      invalidate();
    };
    const type = el.querySelector('.rewardType');
    type.onchange = () => {
      renderRewardFields(el, { type: type.value });
      invalidate();
    };
    renderRewardFields(el, prefill);
    invalidate();
  }
  function renderRewardFields(el, data = {}) {
    const type = data.type || el.querySelector('.rewardType').value,
      box = el.querySelector('.rewardfields'),
      ctx = el.querySelector('.rewardcontext'),
      o = S.rewardOptions;
    el.querySelector('.rewardType').value = type;
    if (type === 'EVIDENCE') {
      const inst = data.institution || o.reputation?.[0]?.institution || '';
      box.innerHTML = `<label><span class="label">INSTITUTION</span><select class="select rInstitution">${(o.reputation || []).map((x) => opt(x.institution, x.institution, x.institution === inst)).join('')}</select></label><label><span class="label">EVIDENCE DIMENSION</span><select class="select rDimension">${(o.evidenceDimensions || []).map((x) => opt(x, x, x === (data.dimension || 'Reliability'))).join('')}</select></label><label><span class="label">NEW EVIDENCE STATE</span><select class="select rLevel">${(o.evidenceLevels || []).map((x) => opt(x, x, x === (data.level || 'Demonstrated'))).join('')}</select></label><label class="wide"><span class="label">EVIDENCE / REASON</span><textarea class="textarea rEvidence" maxlength="600" style="min-height:70px">${esc(data.evidence || '')}</textarea></label>`;
      const update = () => {
        const x = o.reputation.find((v) => v.institution === el.querySelector('.rInstitution').value) || {};
        ctx.textContent =
          'CURRENT ACCESS: ' + (x.accessSummary || '—') + '\nNEXT GATE: ' + (x.nextGate || '—');
      };
      el.querySelector('.rInstitution').onchange = () => {
        update();
        invalidate();
      };
      update();
    }
    if (type === 'LEGAL') {
      const key = data.key || o.legal?.[0]?.key || '',
        rec = o.legal.find((x) => x.key === key) || o.legal[0] || {};
      box.innerHTML = `<label class="wide"><span class="label">EXISTING RECORD</span><select class="select rLegal">${(o.legal || []).map((x) => opt(x.key, x.subject + ' // ' + x.credential, x.key === key)).join('')}</select></label><label><span class="label">STATUS</span><input class="field rLegalStatus" maxlength="120" value="${esc(data.status ?? rec.status ?? '')}"></label><label><span class="label">REVIEW / EXPIRY</span><input class="field rReview" maxlength="400" value="${esc(data.reviewExpiry ?? rec.reviewExpiry ?? '')}"></label><label class="wide"><span class="label">CAPABILITIES</span><textarea class="textarea rCapabilities" maxlength="1600" style="min-height:70px">${esc(data.capabilities ?? rec.capabilities ?? '')}</textarea></label><label class="wide"><span class="label">RESTRICTIONS</span><textarea class="textarea rRestrictions" maxlength="1600" style="min-height:70px">${esc(data.restrictions ?? rec.restrictions ?? '')}</textarea></label>`;
      const fill = (force = false) => {
        const x = o.legal.find((v) => v.key === el.querySelector('.rLegal').value) || {};
        ctx.textContent =
          'REQUIREMENTS: ' +
          (x.requirements || '—') +
          '\nCURRENT STATUS: ' +
          (x.status || '—') +
          '\nJURISDICTION: ' +
          (x.jurisdiction || '—');
        if (force) {
          el.querySelector('.rLegalStatus').value = x.status || '';
          el.querySelector('.rReview').value = x.reviewExpiry || '';
          el.querySelector('.rCapabilities').value = x.capabilities || '';
          el.querySelector('.rRestrictions').value = x.restrictions || '';
        }
      };
      el.querySelector('.rLegal').onchange = () => {
        fill(true);
        invalidate();
      };
      fill(false);
    }
    if (type === 'EQUIPMENT') {
      const target = data.target || S.current?.participants?.[0] || 'Crew',
        item = data.item || o.equipment?.[0]?.item || '';
      const targets = [...(S.current?.participants || []), 'Crew'];
      box.innerHTML = `<label><span class="label">AWARD TO</span><select class="select rTarget">${targets.map((x) => opt(x, x, x === target)).join('')}</select></label><label><span class="label">CONDITION</span><select class="select rCondition">${opt('New', 'New', (data.condition || 'Serviceable') === 'New')}${opt('Serviceable', 'Serviceable', (data.condition || 'Serviceable') === 'Serviceable')}</select></label><label class="wide"><span class="label">CANON CATALOG ITEM</span><select class="select rItem">${(o.equipment || []).map((x) => opt(x.item, x.category + ' // ' + x.item, x.item === item)).join('')}</select></label><label class="wide"><span class="label">ACQUIRED FROM</span><input class="field rAcquired" maxlength="200" value="${esc(data.acquiredFrom ?? S.current?.employer ?? '')}"></label>`;
      const update = () => {
        const x = o.equipment.find((v) => v.item === el.querySelector('.rItem').value) || {};
        ctx.textContent =
          'CATALOG PRICE: ' +
          (x.price || '—') +
          '\nMINIMUM ACCESS: ' +
          (x.minimumAccess || '—') +
          '\nPURCHASE CONDITIONS: ' +
          (x.purchaseConditions || '—') +
          '\nCARRY / USE: ' +
          (x.carryUseConditions || '—');
      };
      el.querySelector('.rItem').onchange = () => {
        update();
        invalidate();
      };
      update();
    }
    if (type === 'SHIP') {
      const milestone = data.milestone || o.ship?.[0]?.milestone || '';
      box.innerHTML = `<label class="wide"><span class="label">EXISTING SHIP MILESTONE</span><select class="select rMilestone">${(o.ship || []).map((x) => opt(x.milestone, x.milestone, x.milestone === milestone)).join('')}</select></label><label><span class="label">RESTRICTED CONTRIBUTION (CR)</span><input class="field rShipAmount" type="number" min="0" step="0.01" value="${esc(data.amount ?? 0)}"></label><label class="wide"><span class="label">NOTE (OPTIONAL)</span><textarea class="textarea rShipNote" maxlength="600" style="min-height:65px">${esc(data.note || '')}</textarea></label>`;
      const update = () => {
        const x = o.ship.find((v) => v.milestone === el.querySelector('.rMilestone').value) || {};
        ctx.textContent =
          'CURRENT RESERVED: ' +
          (x.fundsReserved || '0') +
          '\nSTATUS: ' +
          (x.status || '—') +
          '\nACCESS REQUIREMENT: ' +
          (x.accessRequirement || '—') +
          '\nCOMPLICATION / OBLIGATION: ' +
          (x.complication || '—');
      };
      el.querySelector('.rMilestone').onchange = () => {
        update();
        invalidate();
      };
      update();
    }
    el.querySelectorAll('input,select,textarea').forEach((x) => {
      if (!x.classList.contains('rewardType')) x.addEventListener('input', invalidate);
    });
  }
  function collectRewards() {
    if (!S.rewardOptions) return [];
    return [...document.querySelectorAll('#rewardList .reward')].map((el) => {
      const type = el.querySelector('.rewardType').value;
      if (type === 'EVIDENCE')
        return {
          type,
          institution: el.querySelector('.rInstitution').value,
          dimension: el.querySelector('.rDimension').value,
          level: el.querySelector('.rLevel').value,
          evidence: el.querySelector('.rEvidence').value.trim(),
        };
      if (type === 'LEGAL')
        return {
          type,
          key: el.querySelector('.rLegal').value,
          status: el.querySelector('.rLegalStatus').value.trim(),
          reviewExpiry: el.querySelector('.rReview').value.trim(),
          capabilities: el.querySelector('.rCapabilities').value.trim(),
          restrictions: el.querySelector('.rRestrictions').value.trim(),
        };
      if (type === 'EQUIPMENT')
        return {
          type,
          target: el.querySelector('.rTarget').value,
          item: el.querySelector('.rItem').value,
          condition: el.querySelector('.rCondition').value,
          acquiredFrom: el.querySelector('.rAcquired').value.trim(),
        };
      if (type === 'SHIP')
        return {
          type,
          milestone: el.querySelector('.rMilestone').value,
          amount: Number(el.querySelector('.rShipAmount').value),
          note: el.querySelector('.rShipNote').value.trim(),
        };
      return { type };
    });
  }
  function params() {
    const p = {
      session: app.session(),
      job: S.current?.jobId || '',
      contract: S.current?.contractId || '',
      status: $('cstatus').value,
      closed: $('closed').value.trim(),
      gross: String(Number($('gross').value)),
      contractorCost: String(Number($('contractor').value)),
      summary: $('summary').value.trim(),
      outcome: $('outcome').value.trim(),
    };
    if (S.mode === 'amend') p.transaction = S.transaction;
    return {
      ...p,
      contractorName: $('contractorName').value.trim(),
      ...app.payout.fields(),
      rewards: JSON.stringify([...collectRewards(), ...app.contacts.collect(), ...app.continuity.collect()]),
    };
  }
  let serial = 0;
  async function preview() {
    hide($('result'));
    $('details').classList.add('hidden');
    $('commit').disabled = true;
    try {
      invalidate();
      const id = serial,
        fields = params();
      const r = await app.request('wardenpreview', fields);
      if (id !== serial || !S.current || JSON.stringify(fields) !== JSON.stringify(params())) return;
      S.reviewed = fields;
      if (!r?.ok) throw new Error(r?.error || r?.message || 'Preview failed.');
      S.preview = r;
      show(
        $('result'),
        r.amendment ? 'AMENDMENT PREVIEW READY — no records changed.' : 'PREVIEW READY — no records changed.',
        'ok',
      );
      const people = (r.participants || [])
          .map(
            (p) =>
              `<tr><td>${esc(p.name)}</td><td class="num">${money(p.grossShare)}</td><td class="num">${esc(p.mandatoryDebtPercent || '—')}</td><td class="num">${p.estimatedDebtPayment == null ? 'ledger formula' : money(p.estimatedDebtPayment)}</td><td class="num">${p.estimatedPersonalDeposit == null ? 'ledger formula' : money(p.estimatedPersonalDeposit)}</td></tr>`,
          )
          .join(''),
        records = (r.recordsToUpdate || []).map((x) => '<li>' + esc(x) + '</li>').join(''),
        rewards = (r.rewardSummary || []).map((x) => '<li>' + esc(x) + '</li>').join('');
      $('details').innerHTML =
        `<table class="ptable"><thead><tr><th>Participant</th><th class="num">Gross wage</th><th class="num">Debt %</th><th class="num">Est. debt</th><th class="num">Est. personal</th></tr></thead><tbody>${people}</tbody></table>${rewards ? `<div class="review"><div class="label">STRUCTURED PROGRESSION</div><ul>${rewards}</ul></div>` : ''}<div class="review"><div class="label">${r.amendment ? 'AMEND WILL UPDATE' : 'COMMIT WILL UPDATE'}</div><ul>${records}</ul></div>`;
      $('details').classList.remove('hidden');
      app.payout.preview(r);
      $('commit').disabled = false;
    } catch (e) {
      show($('result'), String(e.message || e), 'bad');
    }
  }
  async function commit() {
    if (!S.preview || $('commit').disabled) return;
    if (JSON.stringify(params()) !== JSON.stringify(S.reviewed)) {
      invalidate();
      show($('result'), 'Fields changed. Preview again.', 'warn');
      return;
    }
    const amend = S.mode === 'amend',
      rewardCount = JSON.parse(S.reviewed.rewards).length,
      warning = amend
        ? 'The prior audited payout and progression rewards will be replaced; the superseded transaction remains in the audit trail.'
        : 'This posts ledger transactions, closes campaign records, and applies the selected structured progression rewards.';
    if (
      !confirm(
        `${amend ? 'Amend' : 'Commit'} ${S.preview.status} closeout for ${S.preview.title}?\n\nNet crew payout: ${money(S.preview.netCrewPayout)}\nStructured reward actions: ${rewardCount}\n\n${warning}`,
      )
    )
      return;
    $('commit').disabled = true;
    $('preview').disabled = true;
    show($('result'), amend ? 'COMMITTING AMENDMENT…' : 'COMMITTING CLOSEOUT…', 'warn');
    try {
      const fields = S.reviewed,
        current = S.current;
      const stress = amend ? null : app.between.plan();
      invalidate();
      const r = await app.request(amend ? 'wardenamend' : 'wardenclose', fields);
      if (r?.ok && stress) await app.between.apply(stress, r.transactionId);
      if (!r?.ok) throw new Error(r?.error || r?.message || 'Commit failed.');
      show(
        $('result'),
        `${amend ? 'AMENDMENT' : 'CLOSEOUT'} COMMITTED${r.transactionId ? '\n\nAUDIT TRANSACTION ' + r.transactionId : ''}${Array.isArray(r.structuredRewards) ? '\nSTRUCTURED REWARD ACTIONS ' + r.structuredRewards.length : ''}`,
        'ok',
      );
      setTimeout(async () => {
        if (app.session() !== fields.session) return;
        if (S.current === current) close();
        await feed();
      }, 650);
    } catch (e) {
      show($('result'), String(e.message || e), 'bad');
      invalidate();
    } finally {
      $('preview').disabled = false;
    }
  }
  async function undo(c, b) {
    if (app.between.handles(c)) return app.between.undo(c, b);
    const tx = c?.audit?.transactionId;
    if (!tx) return;
    const n = Array.isArray(c.audit?.structuredRewards) ? c.audit.structuredRewards.length : 0;
    if (
      !confirm(
        `UNDO CLOSEOUT for ${c.title}?\n\nThis removes the audited payout rows and restores the exact pre-closeout campaign state.${n ? `\nIt will also reverse ${n} audited structured progression reward action(s).` : ''}\n\nIf any affected progression record changed afterward, automatic undo will stop rather than overwrite the later change.\n\nThe contract acceptance remains in place and returns to the active Warden dashboard.`,
      )
    )
      return;
    hide($('consoleResult'));
    const old = b.textContent;
    b.disabled = true;
    b.textContent = 'UNDOING…';
    $('status').textContent = 'UNDOING AUDITED CLOSEOUT…';
    try {
      const r = await app.request('wardenundo', { session: app.session(), transaction: tx });
      if (!r?.ok) throw new Error(r?.error || r?.message || 'Undo failed.');
      show(
        $('consoleResult'),
        `CLOSEOUT UNDONE\n\n${c.title}\nRestored status: ${r.restoredStatus || 'pre-closeout state'}\nRemoved payout rows: ${Number(r.removedPayoutRows) || 0}\nReverted reward actions: ${Number(r.revertedRewardActions) || 0}\nAudit transaction: ${r.transactionId || ''}`,
        'ok',
      );
      await feed();
    } catch (e) {
      show($('consoleResult'), String(e.message || e), 'bad');
      $('status').textContent = 'WARDEN SERVICE ERROR';
    } finally {
      b.disabled = false;
      b.textContent = old;
    }
  }
  $('modal').addEventListener('input', invalidate);
  $('modal').addEventListener('change', invalidate);
  $('authForm').onsubmit = async (e) => {
    e.preventDefault();
    hide($('authResult'));
    $('authBtn').disabled = true;
    try {
      const r = await app.request('wardenauth', { pin: $('pin').value });
      if (!r?.ok || !r.session) throw new Error(r?.error || r?.message || 'Warden authentication failed.');
      app.unlock(r.session, r.expiresAt);
      $('pin').value = '';
      await enter();
    } catch (e) {
      show($('authResult'), String(e.message || e), 'bad');
    } finally {
      $('authBtn').disabled = false;
    }
  };
  $('refresh').onclick = () => feed(true);
  $('lock').onclick = lock;
  $('playerPage').onclick = returnToPlayer;
  $('x').onclick = close;
  $('cancel').onclick = close;
  $('preview').onclick = preview;
  $('commit').onclick = commit;
  $('addReward').onclick = () => addReward();
  $('gross').oninput = calc;
  $('contractor').oninput = calc;
  ['cstatus', 'closed', 'summary', 'outcome'].forEach((id) => ($(id).oninput = invalidate));
  $('modal').onclick = (e) => {
    if (e.target === $('modal')) close();
  };
  $('authBtn').disabled = true;
  function start() {
    $('authBtn').disabled = false;
    if (app.restore()) enter().catch(lock);
    else lock();
  }
  function record(card) {
    const index = card.querySelector('[data-r]')?.dataset.r;
    return S.feed?.active?.[index];
  }
  return { start, lock, feed, invalidate, preview, record };
});
