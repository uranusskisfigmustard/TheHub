Warden.define('npcs', (app) => {
  'use strict';
  const S = { feed: null, ready: false, current: null, preview: null, loading: false };
  const $ = (x) => document.getElementById(x),
    esc = (s) =>
      String(s ?? '').replace(
        /[&<>"']/g,
        (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
      );
  function installDom() {
    if ($('npcManager')) return;
    const anchor = $('progressionManager') || $('wardenAdjustPanel') || $('audit')?.closest('.panel');
    if (!anchor) return;
    const p = document.createElement('section');
    p.id = 'npcManager';
    p.className = 'panel';
    p.innerHTML = `<div class="npchead"><div><h2 style="margin-bottom:4px">NPC Manager</h2><div class="small">Operational state for existing CANON Hub NPC Roster entries. Core canon fields are read-only here.</div></div><button id="npcEdit" class="btn primary" disabled>UPDATE SELECTED NPC</button></div><div id="npcStatus" class="small" style="margin-top:8px">Backend 7.2+ required.</div><div class="npcgrid"><div id="npcList" class="npclist"></div><div id="npcDetail" class="npcdetail"><div class="empty">SELECT AN NPC</div></div></div><div class="npcdetail" style="margin-top:10px"><div class="label">RECENT NPC OPERATIONAL UPDATES</div><div id="npcHistory"></div></div>`;
    anchor.insertAdjacentElement('afterend', p);
    const m = document.createElement('div');
    m.id = 'npcModal';
    m.className = 'npcmodal hidden';
    m.innerHTML = `<div class="npcshell"><div class="mhead"><div><div class="label">NPC MANAGER</div><h2 id="npcModalTitle">UPDATE NPC</h2><div id="npcModalSub" class="small"></div></div><button id="npcX" class="btn">×</button></div><div class="npcform"><label class="npcwide"><span class="label">CURRENT STATE</span><textarea id="npcState" class="textarea"></textarea></label><label><span class="label">AVAILABILITY</span><select id="npcAvailability" class="select"><option>UNKNOWN</option><option>AVAILABLE</option><option>LIMITED</option><option>UNAVAILABLE</option></select></label><label><span class="label">LAST CAMPAIGN BEAT</span><textarea id="npcBeat" class="textarea"></textarea></label><label class="npcwide"><span class="label">OPEN OBLIGATION / PRESSURE</span><textarea id="npcObligation" class="textarea"></textarea></label><label class="npcwide"><span class="label">OPERATIONAL NOTES</span><textarea id="npcNotes" class="textarea"></textarea></label><label class="npcwide"><span class="label">FACTUAL UPDATE REASON</span><textarea id="npcReason" class="textarea"></textarea></label></div><div id="npcResult" class="notice hidden"></div><div id="npcPreviewBox" class="review hidden"></div><div class="mactions"><button id="npcCancel" class="btn">CANCEL</button><button id="npcPreview" class="btn primary">PREVIEW</button><button id="npcCommit" class="btn primary" disabled>COMMIT</button></div></div>`;
    document.body.appendChild(m);
    $('npcEdit').onclick = open;
    $('npcX').onclick = close;
    $('npcCancel').onclick = close;
    $('npcPreview').onclick = preview;
    $('npcCommit').onclick = commit;
  }
  function selectNpc(name) {
    S.current = (S.feed?.npcs || []).find((x) => x.name === name) || null;
    renderList();
    renderDetail();
    $('npcEdit').disabled = !S.ready || !S.current;
  }
  function renderList() {
    const list = $('npcList'),
      n = S.feed?.npcs || [];
    list.innerHTML = n.length
      ? n
          .map(
            (x) =>
              `<div class="npcitem${S.current?.name === x.name ? ' active' : ''}" data-npc="${esc(x.name)}"><strong>${esc(x.name)}</strong><div class="small">${esc(x.role)} · ${esc(x.faction)}</div><div class="small">${esc(x.availability || 'UNKNOWN')} ${x.currentState ? '· ' + esc(x.currentState) : ''}</div></div>`,
          )
          .join('')
      : '<div class="empty">NO CANON NPCS</div>';
    list.querySelectorAll('[data-npc]').forEach((x) => (x.onclick = () => selectNpc(x.dataset.npc)));
  }
  function renderDetail() {
    const d = $('npcDetail'),
      x = S.current;
    if (!x) {
      d.innerHTML = '<div class="empty">SELECT AN NPC</div>';
      return;
    }
    d.innerHTML = `<div class="title">${esc(x.name)}</div><div class="meta">${esc(x.authorityStatus)} · ${esc(x.knowledge)} · ${esc(x.location)}</div><div class="npcfacts"><div><span class="label">ROLE</span><div>${esc(x.role)}</div></div><div><span class="label">FACTION / INSTITUTION</span><div>${esc(x.faction)}</div></div><div class="wide"><span class="label">CORE PERSONALITY</span><div>${esc(x.corePersonality)}</div></div><div class="wide"><span class="label">ROLEPLAYING MANNER</span><div>${esc(x.roleplayingManner)}</div></div><div><span class="label">MOTIVATION</span><div>${esc(x.motivation)}</div></div><div><span class="label">PRESSURE / FEAR</span><div>${esc(x.pressureFear)}</div></div><div><span class="label">LEVERAGE / OFFER</span><div>${esc(x.leverage)}</div></div><div><span class="label">IMMEDIATE NEED</span><div>${esc(x.immediateNeed)}</div></div></div><div class="npcop"><div class="label">CURRENT OPERATIONAL STATE</div><div><strong>${esc(x.currentState || '—')}</strong></div><div class="small">Availability: ${esc(x.availability || 'UNKNOWN')} · Last updated: ${esc(x.lastUpdated || '—')}</div><div style="margin-top:7px"><span class="label">LAST CAMPAIGN BEAT</span><div>${esc(x.lastCampaignBeat || '—')}</div></div><div style="margin-top:7px"><span class="label">OPEN OBLIGATION / PRESSURE</span><div>${esc(x.openObligation || '—')}</div></div><div style="margin-top:7px"><span class="label">OPERATIONAL NOTES</span><div>${esc(x.operationalNotes || '—')}</div></div></div><div class="small" style="margin-top:10px">Detail status: ${esc(x.detailStatus || '—')}<br>Primary source: ${esc(x.primarySource || '—')}</div>`;
  }
  function open() {
    if (!S.current || !S.ready) return;
    S.preview = null;
    $('npcCommit').disabled = true;
    $('npcPreviewBox').classList.add('hidden');
    $('npcResult').className = 'notice hidden';
    $('npcModalTitle').textContent = S.current.name;
    $('npcModalSub').textContent = S.current.role + ' · ' + S.current.faction;
    $('npcState').value = S.current.currentState || '';
    $('npcAvailability').value = (S.current.availability || 'UNKNOWN').toUpperCase();
    if (!['UNKNOWN', 'AVAILABLE', 'LIMITED', 'UNAVAILABLE'].includes($('npcAvailability').value))
      $('npcAvailability').value = 'UNKNOWN';
    $('npcBeat').value = S.current.lastCampaignBeat || '';
    $('npcObligation').value = S.current.openObligation || '';
    $('npcNotes').value = S.current.operationalNotes || '';
    $('npcReason').value = '';
    document
      .querySelectorAll('#npcModal input,#npcModal textarea,#npcModal select')
      .forEach((x) => (x.oninput = invalidate));
    $('npcModal').classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }
  function close() {
    $('npcModal').classList.add('hidden');
    document.body.style.overflow = '';
    S.preview = null;
  }
  function invalidate() {
    S.preview = null;
    $('npcCommit').disabled = true;
    $('npcPreviewBox').classList.add('hidden');
    $('npcResult').className = 'notice hidden';
  }
  function params() {
    return {
      name: S.current.name,
      currentState: $('npcState').value,
      availability: $('npcAvailability').value,
      lastCampaignBeat: $('npcBeat').value,
      openObligation: $('npcObligation').value,
      operationalNotes: $('npcNotes').value,
      reason: $('npcReason').value,
    };
  }
  function show(msg, kind) {
    $('npcResult').textContent = msg;
    $('npcResult').className = 'notice ' + kind;
  }
  async function preview() {
    try {
      $('npcPreview').disabled = true;
      const r = await app.request('wardennpcpreview', { session: app.session(), ...params() });
      if (!r?.ok) throw new Error(r?.error || 'NPC Preview failed.');
      S.preview = r;
      $('npcPreviewBox').innerHTML =
        '<div class="label">PREVIEW</div><ul>' +
        r.summary.map((x) => '<li>' + esc(x) + '</li>').join('') +
        '</ul>';
      $('npcPreviewBox').classList.remove('hidden');
      $('npcCommit').disabled = false;
      show('Preview current.', 'ok');
    } catch (e) {
      show(e.message || String(e), 'bad');
    } finally {
      $('npcPreview').disabled = false;
    }
  }
  async function commit() {
    if (!S.preview) return;
    try {
      $('npcCommit').disabled = true;
      const r = await app.request('wardennpccommit', {
        session: app.session(),
        ...params(),
        stateToken: S.preview.stateToken,
      });
      if (!r?.ok) throw new Error(r?.error || 'NPC update failed.');
      show('NPC update committed: ' + r.transactionId, 'ok');
      await load();
      selectNpc(S.current?.name || '');
      setTimeout(close, 350);
    } catch (e) {
      show(e.message || String(e), 'bad');
    }
  }
  async function undo(tx) {
    if (
      !confirm(
        'Undo NPC operational update ' +
          tx +
          '?\n\nUndo will refuse if that NPC operational state changed afterward.',
      )
    )
      return;
    try {
      const r = await app.request('wardennpcundo', { session: app.session(), transaction: tx });
      if (!r?.ok) throw new Error(r?.error || 'NPC Undo failed.');
      await load();
    } catch (e) {
      alert(e.message || String(e));
    }
  }
  function renderHistory() {
    const h = S.feed?.history || [];
    $('npcHistory').innerHTML = h.length
      ? h
          .map(
            (x) =>
              `<div class="npchistory"><div><strong>${esc(x.timestamp)}</strong><div class="small">${esc(x.transactionId)}</div></div><div>${esc(x.title)}<div class="small">${esc(x.reason || '')}</div></div><div>${x.canUndo ? `<button class="btn mini danger" data-nundo="${esc(x.transactionId)}">UNDO</button>` : '<span class="small">UNDONE</span>'}</div></div>`,
          )
          .join('')
      : '<div class="empty">NO NPC OPERATIONAL UPDATES</div>';
    $('npcHistory')
      .querySelectorAll('[data-nundo]')
      .forEach((b) => (b.onclick = () => undo(b.dataset.nundo)));
  }
  async function load() {
    if (S.loading || !app.session()) return;
    S.loading = true;
    const prior = S.current?.name || '';
    try {
      const r = await app.request('wardennpcfeed', { session: app.session() });
      if (!r?.ok) throw new Error(r?.error || 'NPC feed unavailable.');
      S.feed = r;
      S.ready = app.atLeast(r.serviceVersion, '7.2');
      $('npcStatus').textContent = S.ready
        ? `BACKEND ${r.serviceVersion} // WARDEN ${r.wardenVersion} // ${r.npcs.length} CANON NPCs // ${r.excluded.length} non-CANON rows excluded`
        : 'Backend 7.2+ required.';
      S.current = (r.npcs || []).find((x) => x.name === prior) || (r.npcs || [])[0] || null;
      renderList();
      renderDetail();
      renderHistory();
      $('npcEdit').disabled = !S.ready || !S.current;
    } catch (e) {
      S.ready = false;
      $('npcStatus').textContent = 'NPC Manager requires backend 7.2.';
      $('npcEdit').disabled = true;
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

Warden.define('portraits', (app) => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const portraitCache = new Map();
  const pending = new Map();
  const npcMeta = new Map();
  let observer = null,
    attachTimer = null,
    feedLoading = false,
    manifestLoading = false,
    prefetchRunning = false,
    prefetchGeneration = 0;
  async function portraitRead(action, params, onStage) {
    const started = Date.now();
    const timers = [5, 15, 25].map((sec) =>
      setTimeout(() => onStage?.('WAITING ' + sec + 'S', Date.now() - started), sec * 1000),
    );
    try {
      return await app.request(action, params);
    } finally {
      timers.forEach(clearTimeout);
    }
  }
  async function portraitRequest(name, refresh = false, onStage = null) {
    const params = { session: app.session(), name, ...(refresh ? { refresh: '1' } : {}) };
    let r = await portraitRead('wardennpcportrait', params, (stage, ms) =>
      onStage?.((refresh ? 'REFRESH ' : 'INITIAL ') + stage, ms),
    );
    onStage?.(
      `INITIAL RESPONSE · OK=${r?.ok ? 'YES' : 'NO'} · FOUND=${r?.found ? 'YES' : 'NO'} · DATA=${r?.dataUri ? 'YES' : 'NO'}${r?.sourceName ? ' · ' + r.sourceName : ''}`,
      0,
    );
    if (!refresh && r?.ok && !r?.found) {
      onStage?.('INITIAL MISS · FORCED REFRESH STARTING', 0);
      r = await portraitRead('wardennpcportrait', { ...params, refresh: '1' }, (stage, ms) =>
        onStage?.('REFRESH ' + stage, ms),
      );
      onStage?.(
        `REFRESH RESPONSE · OK=${r?.ok ? 'YES' : 'NO'} · FOUND=${r?.found ? 'YES' : 'NO'} · DATA=${r?.dataUri ? 'YES' : 'NO'}${r?.sourceName ? ' · ' + r.sourceName : ''}`,
        0,
      );
    }
    return r;
  }
  function releaseEntry(entry) {
    if (entry?.objectUrl) {
      try {
        URL.revokeObjectURL(entry.objectUrl);
      } catch (_) {}
    }
  }
  function clearPortraitCache() {
    portraitCache.forEach(releaseEntry);
    portraitCache.clear();
  }
  function portraitEntryFromResponse(r) {
    if (!r?.found || !r?.dataUri)
      return {
        uri: null,
        sourceName: String(r?.sourceName || ''),
        found: Boolean(r?.found),
        hasData: Boolean(r?.dataUri),
      };
    const raw = String(r.dataUri);
    const marker = ';base64,';
    const markerAt = raw.indexOf(marker);
    if (!raw.startsWith('data:') || markerAt < 5)
      return { uri: raw, sourceName: String(r.sourceName || ''), objectUrl: '', found: true, hasData: true };
    const mime = String(r.mimeType || raw.slice(5, markerAt) || 'image/jpeg');
    const encoded = raw.slice(markerAt + marker.length);
    const binary = atob(encoded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const objectUrl = URL.createObjectURL(new Blob([bytes], { type: mime }));
    return {
      uri: objectUrl,
      sourceName: String(r.sourceName || ''),
      objectUrl,
      mimeType: mime,
      byteLength: bytes.length,
      found: true,
      hasData: true,
    };
  }
  function selected() {
    const detail = $('npcDetail'),
      title = detail?.querySelector('.title');
    return { name: title?.textContent?.trim() || '', detail };
  }
  function statusHost(name) {
    const s = selected();
    if (!s.detail || s.name !== name) return null;
    let el = s.detail.querySelector('.npcportrait-status');
    if (!el) {
      el = document.createElement('div');
      el.className = 'npcportrait-status';
      const meta = s.detail.querySelector('.meta');
      if (meta) meta.insertAdjacentElement('afterend', el);
      else s.detail.prepend(el);
    }
    return el;
  }
  function setStatus(name, text, bad = false) {
    const el = statusHost(name);
    if (!el) return;
    el.textContent = text || '';
    el.className = 'npcportrait-status' + (bad ? ' bad' : '');
  }
  function clearStatus(name) {
    const s = selected();
    if (s.name !== name) return;
    s.detail?.querySelector('.npcportrait-status')?.remove();
  }
  function insertPortrait(name, entry) {
    const s = selected();
    if (!s.detail || s.name !== name || !entry?.uri) return;
    let wrap = s.detail.querySelector('.npcportrait-wrap');
    if (wrap?.dataset?.npcName === name) return;
    if (wrap) wrap.remove();
    wrap = document.createElement('div');
    wrap.className = 'npcportrait-wrap';
    wrap.dataset.npcName = name;
    const img = document.createElement('img');
    img.className = 'npcportrait';
    img.alt = name + ' portrait';
    img.decoding = 'async';
    const stalled = setTimeout(() => {
      if (!img.complete) setStatus(name, 'PORTRAIT IMAGE LOAD STALLED', true);
    }, 8000);
    img.onload = () => {
      clearTimeout(stalled);
      setStatus(name, `PORTRAIT LOADED · ${img.naturalWidth}×${img.naturalHeight}`, false);
    };
    img.onerror = () => {
      clearTimeout(stalled);
      wrap.remove();
      setStatus(name, 'PORTRAIT IMAGE DECODE FAILED', true);
    };
    img.src = entry.uri;
    wrap.appendChild(img);
    const facts = s.detail.querySelector('.npcfacts');
    if (facts) s.detail.insertBefore(wrap, facts);
    else s.detail.appendChild(wrap);
  }
  function annotateHeaderMeta(name) {
    const s = selected();
    if (!s.detail || s.name !== name) return;
    const el = s.detail.querySelector('.meta'),
      meta = npcMeta.get(name);
    if (!el || !meta) return;
    const authority = String(meta.authorityStatus || '—').trim() || '—',
      knowledge = String(meta.knowledge || '—').trim() || '—',
      location = String(meta.location || '—').trim() || '—';
    el.textContent = `AUTHORITY: ${authority} · KNOWLEDGE: ${knowledge} · PRIMARY LOCATION: ${location}`;
  }
  function annotateCulturalOrigin(name) {
    const s = selected();
    if (!s.detail || s.name !== name) return;
    const facts = s.detail.querySelector('.npcfacts');
    if (!facts) return;
    const meta = npcMeta.get(name),
      value = String(meta?.culturalOrigin || '').trim();
    const prior = facts.querySelector('.npccultural-origin');
    if (!value) {
      if (prior) prior.remove();
      return;
    }
    if (prior && prior.dataset.npcName === name && prior.querySelector('div')?.textContent === value) return;
    if (prior) prior.remove();
    const box = document.createElement('div');
    box.className = 'npccultural-origin';
    box.dataset.npcName = name;
    box.innerHTML = '<span class="label">CULTURAL / ANCESTRAL ORIGIN</span><div></div>';
    box.querySelector('div').textContent = value;
    const factionLabel = [...facts.children].find(
      (x) => x.querySelector?.('.label')?.textContent?.trim() === 'FACTION / INSTITUTION',
    );
    if (factionLabel) factionLabel.insertAdjacentElement('afterend', box);
    else facts.prepend(box);
  }
  async function requestPortrait(name, { refresh = false, foreground = false } = {}) {
    if (!name || !app.session()) return null;
    if (refresh) {
      releaseEntry(portraitCache.get(name));
      portraitCache.delete(name);
    }
    if (!refresh && portraitCache.has(name)) {
      const cached = portraitCache.get(name);
      if (cached?.uri) return cached;
      portraitCache.delete(name);
    }
    if (pending.has(name)) return pending.get(name);
    if (foreground) setStatus(name, 'PORTRAIT DIAGNOSTIC: STARTING');
    const stage = (text, ms) => {
      if (foreground)
        setStatus(name, `PORTRAIT DIAGNOSTIC: ${text}${ms ? ` · ${Math.round(ms / 1000)}S` : ''}`, false);
    };
    const p = (async () => {
      try {
        const r = await portraitRequest(name, refresh, stage);
        if (!r?.ok) throw new Error(r?.error || 'Portrait backend error.');
        const entry = portraitEntryFromResponse(r);
        if (entry.uri) portraitCache.set(name, entry);
        else portraitCache.delete(name);
        if (foreground) {
          if (entry.uri) {
            setStatus(
              name,
              `PORTRAIT RESPONSE: FOUND=YES · DATA=YES · BYTES=${entry.byteLength || '?'}${entry.sourceName ? ' · ' + entry.sourceName : ''}`,
              false,
            );
            insertPortrait(name, entry);
          } else
            setStatus(
              name,
              `PORTRAIT RESPONSE: FOUND=${entry.found ? 'YES' : 'NO'} · DATA=${entry.hasData ? 'YES' : 'NO'}${entry.sourceName ? ' · ' + entry.sourceName : ''}`,
              true,
            );
        }
        return entry;
      } catch (e) {
        portraitCache.delete(name);
        const entry = { uri: null, error: String(e?.message || e) };
        if (foreground) setStatus(name, 'PORTRAIT ERROR: ' + entry.error, true);
        return entry;
      } finally {
        pending.delete(name);
      }
    })();
    pending.set(name, p);
    return p;
  }
  async function syncSelected({ refresh = false } = {}) {
    const s = selected();
    if (!s.name || !s.detail || !app.session()) return;
    annotateHeaderMeta(s.name);
    annotateCulturalOrigin(s.name);
    const existing = s.detail.querySelector('.npcportrait-wrap');
    if (existing?.dataset?.npcName === s.name && !refresh) return;
    if (existing) existing.remove();
    const cached = !refresh && portraitCache.get(s.name);
    if (cached?.uri) {
      insertPortrait(s.name, cached);
      return;
    }
    if (cached) portraitCache.delete(s.name);
    await requestPortrait(s.name, { refresh, foreground: true });
  }
  async function loadNpcMeta() {
    if (feedLoading || !app.session()) return;
    feedLoading = true;
    try {
      const r = await app.request('wardennpcfeed', { session: app.session() });
      if (r?.ok) {
        npcMeta.clear();
        (r.npcs || []).forEach((x) => npcMeta.set(String(x.name || ''), x));
        syncSelected();
      }
    } catch (_) {
      /* base NPC Manager owns feed errors */
    } finally {
      feedLoading = false;
    }
  }
  function sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }
  async function runPrefetch(names, generation) {
    if (prefetchRunning) return;
    prefetchRunning = true;
    try {
      for (const name of names) {
        if (generation !== prefetchGeneration || !app.session()) break;
        if (!name || portraitCache.has(name) || pending.has(name)) continue;
        if (selected().name === name) continue;
        const entry = await requestPortrait(name, { foreground: false });
        if (!entry?.uri) portraitCache.delete(name);
        await sleep(300);
      }
    } finally {
      prefetchRunning = false;
    }
  }
  async function loadManifest({ refresh = false } = {}) {
    if (manifestLoading || !app.session()) return;
    manifestLoading = true;
    const generation = ++prefetchGeneration;
    try {
      const r = await app.request('wardennpcportraitmanifest', {
        session: app.session(),
        ...(refresh ? { refresh: '1' } : {}),
      });
      if (!r?.ok || !app.atLeast(r.serviceVersion, '7.7')) return;
      const names = (r.available || []).map((x) => String(x.name || '')).filter(Boolean);
      setTimeout(() => runPrefetch(names, generation), 650);
    } catch (_) {
      /* selected portrait still works without manifest */
    } finally {
      manifestLoading = false;
    }
  }
  function attachObserver() {
    const detail = $('npcDetail');
    if (!detail) {
      clearTimeout(attachTimer);
      attachTimer = setTimeout(attachObserver, 300);
      return;
    }
    if (observer) return;
    observer = new MutationObserver(() => setTimeout(() => syncSelected(), 30));
    observer.observe(detail, { childList: true, subtree: true });
    syncSelected();
  }
  function clearAll() {
    prefetchGeneration++;
    clearPortraitCache();
    pending.clear();
    npcMeta.clear();
    const d = $('npcDetail');
    d?.querySelector('.npcportrait-wrap')?.remove();
    d?.querySelector('.npcportrait-status')?.remove();
    d?.querySelector('.npccultural-origin')?.remove();
  }
  attachObserver();
  app.onRefresh((feed, manual) => {
    if (manual) clearAll();
    loadNpcMeta();
    loadManifest({ refresh: manual });
    syncSelected({ refresh: manual });
  });
  app.onLock(clearAll);
});

Warden.define('portraitGuard', (app) => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  function ensureStatus() {
    const detail = $('npcDetail');
    if (!detail) return null;
    let el = detail.querySelector('.npcportrait-render-status');
    if (!el) {
      el = document.createElement('div');
      el.className = 'npcportrait-render-status';
      el.style.cssText = 'margin-top:5px;color:var(--muted);font-size:.7rem;letter-spacing:.02em';
      const meta = detail.querySelector('.meta');
      if (meta) meta.insertAdjacentElement('afterend', el);
      else detail.prepend(el);
    }
    return el;
  }
  function inspect() {
    const detail = $('npcDetail');
    if (!detail) return;
    const img = detail.querySelector('img.npcportrait');
    const status = ensureStatus();
    if (!img) {
      if (status) status.textContent = 'PORTRAIT RENDER GUARD: NO IMAGE ELEMENT';
      return;
    }
    const wrap = img.closest('.npcportrait-wrap');
    if (wrap) {
      wrap.style.setProperty('display', 'flex', 'important');
      wrap.style.setProperty('align-items', 'flex-start', 'important');
      wrap.style.setProperty('justify-content', 'flex-start', 'important');
      wrap.style.setProperty('min-height', '1px', 'important');
      wrap.style.setProperty('overflow', 'visible', 'important');
    }
    img.style.setProperty('display', 'block', 'important');
    img.style.setProperty('visibility', 'visible', 'important');
    img.style.setProperty('opacity', '1', 'important');
    img.style.setProperty('filter', 'none', 'important');
    img.style.setProperty('transform', 'none', 'important');
    img.style.setProperty('position', 'relative', 'important');
    img.style.setProperty('z-index', '1', 'important');
    img.style.setProperty('width', '240px', 'important');
    img.style.setProperty('max-width', '100%', 'important');
    img.style.setProperty('height', 'auto', 'important');
    img.style.setProperty('max-height', '340px', 'important');
    img.style.setProperty('object-fit', 'contain', 'important');
    if (!status) return;
    const report = () => {
      if (img.complete && img.naturalWidth > 0) {
        status.textContent = `PORTRAIT RENDER: DECODED ${img.naturalWidth}×${img.naturalHeight}`;
        status.style.color = 'var(--ok)';
      } else if (img.complete) {
        status.textContent = 'PORTRAIT RENDER: IMAGE COMPLETE WITH ZERO PIXELS';
        status.style.color = 'var(--danger)';
      } else {
        status.textContent = 'PORTRAIT RENDER: IMAGE ELEMENT PRESENT / WAITING FOR PIXELS';
        status.style.color = 'var(--muted)';
      }
    };
    report();
    img.addEventListener('load', report, { once: true });
    img.addEventListener(
      'error',
      () => {
        status.textContent = 'PORTRAIT RENDER: BROWSER IMAGE ERROR';
        status.style.color = 'var(--danger)';
      },
      { once: true },
    );
    setTimeout(report, 1500);
  }
  const attach = () => {
    const d = $('npcDetail');
    if (!d) {
      setTimeout(attach, 300);
      return;
    }
    new MutationObserver(() => setTimeout(inspect, 20)).observe(d, {
      childList: true,
      subtree: true,
      attributes: true,
    });
    inspect();
  };
  attach();
});
