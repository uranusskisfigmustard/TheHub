Warden.define('classifieds', (app) => {
  'use strict';

  const PANEL_ID = 'wardenClassifiedRequestsPanel';
  let installed = false,
    busy = false;

  const esc = (s) =>
    String(s ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const money = (v) => (Number(v) || 0).toLocaleString(undefined, { maximumFractionDigits: 2 }) + 'cr';

  function panel() {
    let p = document.getElementById(PANEL_ID);
    if (p) return p;

    p = document.createElement('section');
    p.id = PANEL_ID;
    p.className = 'panel hidden';
    p.innerHTML = `<h2>Classified Purchase Requests</h2><div class="small" style="margin:-6px 0 12px">Approve deducts the listed price and records the item. Deny makes no financial change. Either decision keeps the listing off-market for at least six months.</div><div id="wcrResult" class="notice hidden"></div><div id="wcrCards"></div>`;
    const host = document.getElementById('console');
    const first = host?.querySelector('.metrics')?.nextSibling;
    if (host) {
      const metrics = host.querySelector('.metrics');
      metrics?.insertAdjacentElement('afterend', p);
    }
    return p;
  }

  function showResult(msg, kind = 'warn') {
    const el = document.getElementById('wcrResult');
    if (!el) return;
    el.textContent = msg;
    el.className = 'notice ' + kind;
  }
  function hideResult() {
    const el = document.getElementById('wcrResult');
    if (el) {
      el.textContent = '';
      el.className = 'notice hidden';
    }
  }

  function render(r) {
    const p = panel();
    const cards = p.querySelector('#wcrCards');
    const pending = Array.isArray(r.pending) ? r.pending : [];
    p.classList.remove('hidden');
    if (!pending.length) {
      cards.innerHTML = '<div class="wcr-empty">NO PENDING CLASSIFIED PURCHASE REQUESTS</div>';
      return;
    }
    cards.innerHTML =
      '<div class="wcr-grid">' +
      pending
        .map(
          (x) =>
            `<article class="wcr-card" data-request="${esc(x.requestId)}"><div class="wcr-title">${esc(x.title)}</div><div class="wcr-price">${esc(x.price)}</div><div class="wcr-meta">REQUESTED BY ${esc(x.character)}${x.campaignDate ? ' // ' + esc(x.campaignDate) : ''}</div><div class="wcr-meta">${esc(x.category || '')}</div><div class="wcr-balance">PERSONAL BALANCE: <strong>${money(x.personalBalance)}</strong></div>${Number(x.personalBalance) < Number(x.numericPrice) ? '<div class="wcr-note" style="color:#c86655">INSUFFICIENT CASH // add cash first or deny.</div>' : ''}<div class="wcr-actions"><button class="btn mini primary" data-decision="approve">APPROVE</button><button class="btn mini danger" data-decision="deny">DENY</button></div></article>`,
        )
        .join('') +
      '</div>';
    cards
      .querySelectorAll('button[data-decision]')
      .forEach((btn) =>
        btn.addEventListener('click', () =>
          resolve(btn.closest('[data-request]')?.dataset.request || '', btn.dataset.decision),
        ),
      );
  }

  async function load() {
    const s = app.session();
    if (!s) return;
    try {
      const r = await app.request('wardenclassifiedrequests', { session: s });
      if (!r?.ok) {
        if (String(r?.error || r?.message || '').includes('Unknown contract-service action')) return;
        throw new Error(r?.error || r?.message || 'Could not load classified requests.');
      }
      hideResult();
      render(r);
    } catch (e) {
      if (
        document.getElementById(PANEL_ID) &&
        !document.getElementById(PANEL_ID).classList.contains('hidden')
      )
        showResult(String(e?.message || e), 'bad');
    }
  }

  async function resolve(id, decision) {
    if (!id || busy) return;
    const s = app.session();
    if (!s) {
      showResult('Warden authentication required.', 'bad');
      return;
    }
    const verb = decision === 'approve' ? 'APPROVE' : 'DENY';
    if (!confirm(verb + ' this classified request?')) return;
    busy = true;
    document.querySelectorAll('#' + PANEL_ID + ' button[data-decision]').forEach((b) => (b.disabled = true));
    try {
      const r = await app.request('wardenclassifiedresolve', { session: s, request: id, decision });
      if (!r?.ok) throw new Error(r?.error || r?.message || 'Request could not be resolved.');
      showResult(r.message || 'REQUEST ' + verb + 'D', 'ok');
      await load();
    } catch (e) {
      showResult(String(e?.message || e), 'bad');
    } finally {
      busy = false;
      document
        .querySelectorAll('#' + PANEL_ID + ' button[data-decision]')
        .forEach((b) => (b.disabled = false));
    }
  }

  panel();
  app.onRefresh(() => load());
});

Warden.define('reject', (app) => {
  'use strict';

  function showResult(message, kind = 'ok') {
    const el = document.getElementById('consoleResult');
    if (!el) return;
    el.textContent = message;
    el.classList.remove('hidden', 'ok', 'bad', 'warn');
    el.classList.add(kind);
  }

  function contractIdFromCard(card) {
    const firstMeta = card.querySelector('.meta');
    const text = String(firstMeta?.textContent || '').trim();
    return text.split('·')[0].trim();
  }

  async function rejectMission(card, button) {
    const title = String(card.querySelector('.title')?.textContent || 'this mission').trim();
    const contract = contractIdFromCard(card);
    const session = app.session();

    if (!session) {
      showResult('WARDEN AUTHENTICATION REQUIRED.', 'bad');
      return;
    }
    if (!contract) {
      showResult('MISSION REJECTION ERROR // Contract identifier unavailable.', 'bad');
      return;
    }

    const confirmed = window.confirm(
      `Reject ${title}?\n\n` +
        'This cancels the current crew acceptance and returns the mission to the public board.\n\n' +
        'This is only allowed before closeout or payment processing has begun.',
    );
    if (!confirmed) return;

    const oldText = button.textContent;
    button.disabled = true;
    button.textContent = 'REJECTING…';
    const status = document.getElementById('status');
    if (status) status.textContent = 'REJECTING ACCEPTED MISSION…';

    try {
      const response = await app.request('wardenreject', { session, contract });
      if (!response?.ok) throw new Error(response?.error || response?.message || 'Mission rejection failed.');
      showResult(
        `MISSION REJECTED\n\n${response.title || title}\nReturned to the public Mission Board.`,
        'ok',
      );
      const refresh = document.getElementById('refresh');
      if (refresh) refresh.click();
      else window.location.reload();
    } catch (error) {
      const message = String(error?.message || error);
      showResult(
        /unknown.*action/i.test(message)
          ? 'MISSION REJECTION BACKEND NOT DEPLOYED // The Warden control is installed, but the contract service still needs the rejection endpoint.'
          : message,
        'bad',
      );
      if (status) status.textContent = 'WARDEN SERVICE ERROR';
    } finally {
      button.disabled = false;
      button.textContent = oldText;
    }
  }

  function attachRejectButtons() {
    document.querySelectorAll('#cards article.card').forEach((card) => {
      if (card.querySelector('[data-warden-reject]')) return;
      const resolve = card.querySelector('[data-r]');
      if (!resolve) return;

      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn danger';
      button.dataset.wardenReject = '1';
      button.textContent = 'REJECT MISSION';
      button.title = 'Cancel this acceptance and return the mission to the public board.';
      button.addEventListener('click', () => rejectMission(card, button));

      const actionHost = resolve.parentElement;
      if (actionHost) {
        actionHost.style.display = 'flex';
        actionHost.style.gap = '8px';
        actionHost.style.flexWrap = 'wrap';
        actionHost.appendChild(button);
      }
    });
  }

  app.onRefresh(attachRejectButtons);
});

Warden.define('participants', (app) => {
  'use strict';

  let scheduled = false;

  function participantsFromCard(card) {
    const metas = [...card.querySelectorAll('.meta')];
    const line = metas.find((x) => /^participants\s*:/i.test(String(x.textContent || '').trim()));
    if (!line) return [];
    return String(line.textContent || '')
      .replace(/^participants\s*:\s*/i, '')
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean);
  }

  // This is a pre-closeout correction, not a client-side payout override.
  async function participantRequest(params) {
    const session = app.session();
    if (!session) throw new Error('Warden authentication required.');
    if (!window.HubWardenApi?.request) throw new Error('Warden service transport unavailable.');
    const result = await app.request('wardenparticipants', { session, ...params });
    if (!result?.ok) {
      const message = String(result?.error || result?.message || 'Participant request failed.');
      throw new Error(
        /unknown.*action|unsupported.*action/i.test(message)
          ? 'Participant editing requires the updated private Contract Service deployment.'
          : message,
      );
    }
    return result;
  }

  function addEditor(card, box) {
    const resolve = card.querySelector('[data-r]');
    if (!resolve || box.querySelector('.warden-edit-crew')) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn mini warden-edit-crew';
    button.style.marginTop = '8px';
    button.textContent = 'EDIT PARTICIPANTS';
    button.title = 'Correct actual PCs before opening closeout.';
    box.appendChild(button);
    button.addEventListener('click', async () => {
      const contract = String(card.querySelector('.meta')?.textContent || '')
        .split('·')[0]
        .trim();
      if (!contract) return;
      const wasDisabled = resolve.disabled;
      resolve.disabled = true;
      button.disabled = true;
      const panel = document.createElement('div');
      panel.className = 'warden-crew-editor';
      panel.style.marginTop = '8px';
      panel.setAttribute('aria-live', 'polite');
      box.appendChild(panel);
      const note = document.createElement('div');
      note.className = 'small';
      note.textContent = 'Loading current participants…';
      panel.appendChild(note);
      const close = () => {
        panel.remove();
        button.disabled = false;
        resolve.disabled = wasDisabled;
      };
      try {
        const data = await participantRequest({ mode: 'read', contract });
        if (!card.isConnected) return;
        if (!Array.isArray(data.roster) || !Array.isArray(data.participants) || data.contractId !== contract)
          throw new Error('The roster response does not match this mission. Reload and try again.');
        const current = data.participants;
        note.textContent =
          'Select only PCs who actually participated. Saving does not close the mission or post rewards.';
        const choices = document.createElement('div');
        choices.style.display = 'grid';
        choices.style.gap = '5px';
        choices.style.margin = '8px 0';
        const inputs = data.roster.map((name) => {
          const label = document.createElement('label');
          label.style.display = 'flex';
          label.style.alignItems = 'center';
          label.style.gap = '8px';
          const check = document.createElement('input');
          check.type = 'checkbox';
          check.value = name;
          check.checked = current.includes(name);
          label.append(check, document.createTextNode(name));
          choices.appendChild(label);
          return check;
        });
        panel.appendChild(choices);
        const controls = document.createElement('div');
        controls.style.display = 'flex';
        controls.style.gap = '8px';
        controls.style.flexWrap = 'wrap';
        const save = document.createElement('button');
        save.type = 'button';
        save.className = 'btn primary';
        save.textContent = 'SAVE PARTICIPANTS';
        const cancel = document.createElement('button');
        cancel.type = 'button';
        cancel.className = 'btn';
        cancel.textContent = 'CANCEL';
        controls.append(save, cancel);
        panel.appendChild(controls);
        const selected = () => inputs.filter((x) => x.checked).map((x) => x.value);
        const update = () => {
          const next = selected();
          save.disabled =
            !next.length || (next.length === current.length && next.every((x) => current.includes(x)));
        };
        inputs.forEach((x) => x.addEventListener('change', update));
        update();
        cancel.addEventListener('click', close);
        save.addEventListener('click', async () => {
          const next = selected();
          if (!next.length || !card.isConnected) return;
          save.disabled = true;
          cancel.disabled = true;
          inputs.forEach((x) => (x.disabled = true));
          note.textContent = 'Saving corrected participants…';
          try {
            const result = await participantRequest({
              mode: 'save',
              contract,
              expected: JSON.stringify(current),
              participants: JSON.stringify(next),
            });
            if (
              !Array.isArray(result.participants) ||
              result.participants.length !== next.length ||
              !next.every((x) => result.participants.includes(x))
            )
              throw new Error('Saved participant readback did not match the selection.');
            // All closeout scripts must initialize from the fresh owner record,
            // including the separate automatic between-session Stress flow.
            note.textContent = 'Participants saved. Reloading current contract records…';
            window.location.reload();
          } catch (error) {
            note.textContent =
              String(error.message || error) +
              ' Reload the console to verify the recorded roster before resolving this mission.';
            cancel.textContent = 'RELOAD';
            cancel.disabled = false;
            cancel.addEventListener(
              'click',
              (e) => {
                e.stopImmediatePropagation();
                window.location.reload();
              },
              { capture: true, once: true },
            );
          }
        });
      } catch (error) {
        note.textContent = String(error.message || error);
        const cancel = document.createElement('button');
        cancel.type = 'button';
        cancel.className = 'btn';
        cancel.textContent = 'CLOSE';
        cancel.addEventListener('click', close);
        panel.appendChild(cancel);
      }
    });
  }

  function decorate(card) {
    const participants = participantsFromCard(card);
    let box = card.querySelector('.warden-selected-crew');
    if (!box) {
      box = document.createElement('div');
      box.className = 'warden-selected-crew';
      const metas = [...card.querySelectorAll('.meta')];
      const participantMeta = metas.find((x) =>
        /^participants\s*:/i.test(String(x.textContent || '').trim()),
      );
      const anchor = participantMeta || metas[metas.length - 1] || card.querySelector('.title');
      if (anchor) anchor.insertAdjacentElement('afterend', box);
      else card.prepend(box);
    }
    const signature = participants.join('|');
    if (box.dataset.participants === signature) {
      addEditor(card, box);
      return;
    }
    box.dataset.participants = signature;
    box.innerHTML =
      '<div class="warden-selected-crew-label">SELECTED CREW</div>' +
      (participants.length
        ? '<div class="warden-selected-crew-list">' +
          participants.map((name) => `<span class="warden-selected-crew-chip"></span>`).join('') +
          '</div>'
        : '<div class="warden-selected-crew-empty">No participating character recorded.</div>');
    [...box.querySelectorAll('.warden-selected-crew-chip')].forEach((chip, i) => {
      chip.textContent = participants[i] || '';
    });
    addEditor(card, box);
  }

  function run() {
    document.querySelectorAll('#cards article.card').forEach(decorate);
  }
  app.onRefresh(() => run());
});

Warden.define('submissions', (app) => {
  'use strict';

  const POST_MESSAGE_SOURCE = 'mothership-contract-service-post';
  const $ = (id) => document.getElementById(id);
  let submissions = [],
    loading = false,
    scheduled = false;

  function esc(s) {
    return String(s ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  }
  function norm(s) {
    return String(s || '')
      .trim()
      .toUpperCase();
  }

  function cardIdentifier(card) {
    const meta = card?.querySelector('.meta');
    return String(meta?.textContent || '')
      .split(' · ')[0]
      .trim();
  }
  function groupFor(identifier, title) {
    const id = norm(identifier),
      t = norm(title);
    const direct = submissions.filter((x) => norm(x.contractId) === id || norm(x.jobId) === id);
    if (direct.length) return direct;
    return t ? submissions.filter((x) => norm(x.title) === t) : [];
  }
  function displayTimestamp(item) {
    const parts = [];
    if (item.campaignDate) parts.push(item.campaignDate);
    if (item.submittedAt) {
      const d = new Date(item.submittedAt);
      if (!Number.isNaN(d.getTime())) parts.push(d.toLocaleString());
    }
    return parts.join(' · ');
  }
  function render() {
    const cards = [...document.querySelectorAll('#cards article.card')];
    cards.forEach((card) => {
      const title = String(card.querySelector('.title')?.textContent || '').trim();
      const group = groupFor(cardIdentifier(card), title);
      const prior = card.querySelector('.warden-submissions');
      if (!group.length) {
        if (prior) prior.remove();
        return;
      }
      const signature = group.map((x) => x.submissionId || x.submittedAt || x.text).join('|');
      if (prior?.dataset.signature === signature) return;
      if (prior) prior.remove();
      const details = document.createElement('details');
      details.className = 'warden-submissions';
      details.dataset.signature = signature;
      details.innerHTML = `<summary>PLAYER SUBMISSIONS · ${group.length}</summary><div class="warden-submission-list">${group.map((item, index) => `<div class="warden-submission-entry"><div class="warden-submission-head">SUBMISSION ${index + 1}${displayTimestamp(item) ? ' · ' + esc(displayTimestamp(item)) : ''}</div><div class="warden-submission-text">${esc(item.text)}</div></div>`).join('')}</div>`;
      const resolve = card.querySelector('[data-r]')?.parentElement;
      if (resolve) card.insertBefore(details, resolve);
      else card.appendChild(details);
    });
  }
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    setTimeout(() => {
      scheduled = false;
      render();
    }, 40);
  }
  async function load() {
    const token = app.session();
    const consoleEl = $('console');
    if (!token || !consoleEl || consoleEl.classList.contains('hidden') || loading) return;
    loading = true;
    try {
      const response = await app.request('wardensubmissions', { session: token });
      if (!response?.ok)
        throw new Error(response?.error || response?.message || 'Could not load player submissions.');
      submissions = Array.isArray(response.submissions) ? response.submissions : [];
      render();
    } catch (_) {
      /* Base Warden console owns authentication and service errors. */
    } finally {
      loading = false;
    }
  }

  app.onRefresh(() => load());
  app.onLock(() => {
    submissions = [];
  });
});
