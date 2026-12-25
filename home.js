// Home is a read-only view. R&D may display this choice for explicit requests. It never authorizes access or selects a buyer.
(() => {
  'use strict';
  if (document.body.dataset.page !== 'home') return;
  const key = 'thehub.home.character.v1';
  const $ = (id) => document.getElementById(id);
  const viewer = $('viewer');
  // Both pickers follow the surname order in the Home dropdown.
  const names = Object.fromEntries(
    Array.from(viewer.options)
      .filter((option) => option.value)
      .map((option) => [option.value, option.textContent]),
  );
  const valid = (id) => Object.hasOwn(names, id);
  const text = (tag, value) => {
    const el = document.createElement(tag);
    el.textContent = value;
    return el;
  };
  const header = document.querySelector('.hub-shell-top');
  if (header) {
    header.append($('homeTools'));
    header.querySelector('.hub-shell-title').innerHTML =
      '<svg aria-hidden="true" viewBox="0 0 48 36"><circle cx="24" cy="18" r="15"/><ellipse cx="24" cy="18" rx="23" ry="4" transform="rotate(-9 24 18)"/><path fill="currentColor" d="M21 14h6v7h-6z"/></svg><b>THE HUB</b> // PLAYER CONSOLE';
  }
  function storageWarning() {
    $('storageNote').hidden = false;
    $('storageNote').textContent = 'Home cannot save this choice in this browser.';
  }
  function restore() {
    try {
      const saved = localStorage.getItem(key);
      viewer.value = valid(saved) ? saved : '';
    } catch {
      storageWarning();
    }
  }
  const reader = $('reader');
  function read(title, content) {
    $('readerTitle').textContent = title;
    $('reading').replaceChildren(...content);
    reader.showModal();
    reader.scrollTop = 0;
  }
  reader.addEventListener('close', () => {
    $('reading').replaceChildren();
    $('readerTitle').textContent = '';
  });
  // Teasers describe released scenes only. New periods default to a neutral prompt.
  const teasers = {
    'Talking Shop': 'Mirek wants to hear about your repair work.',
    'The First Day': 'Meet the repair crew aboard the ship.',
    'Checking In': 'Visit the lab to see how the organism is doing.',
  };
  function showStories(id) {
    const period = Object.values(window.BETWEEN_SESSION_PERIODS || {}).at(-1);
    const record = period?.characters?.[id];
    const scenes =
      record?.name === names[id] && Array.isArray(record?.scenes)
        ? record.scenes
            .filter(
              (s) =>
                s &&
                typeof s.title === 'string' &&
                s.title.trim() &&
                Array.isArray(s.paragraphs) &&
                s.paragraphs.length &&
                s.paragraphs.every((p) => typeof p === 'string'),
            )
            .slice()
            .reverse()
        : [];
    const story = scenes[0];
    for (const image of document.querySelectorAll('.drawing[data-character]')) {
      image.hidden = image.dataset.character !== (id || 'prue');
    }
    $('interval').textContent = id
      ? ['Between sessions', period?.label].filter(Boolean).join('  /  ')
      : 'Player console';
    $('feature').textContent = id ? story?.title || 'Between sessions' : 'Choose your character';
    $('summary').textContent = !id
      ? 'Choose your character for scenes, statements and research requests. Purchases use a separate buyer.'
      : !story
        ? 'No current scene available here. Check Between Sessions for earlier records.'
        : period.label === 'M10 → M11' && Object.hasOwn(teasers, story.title)
          ? teasers[story.title]
          : 'Read your latest scene.';
    const open = (s) =>
      read(
        s.title,
        s.paragraphs.map((p, i) => {
          const el = text('p', p);
          if (['letter-heading', 'letter-determination'].includes(s.paragraphStyles?.[i]))
            el.className = 'emphasis';
          return el;
        }),
      );
    $('openStory').hidden = !story;
    $('openStory').onclick = story ? () => open(story) : null;
    const list = $('otherScenes');
    list.replaceChildren();
    if (!id) {
      for (const [value, name] of Object.entries(names)) {
        const button = text('button', name);
        button.onclick = () => {
          viewer.value = value;
          choose();
          $('viewer').focus();
        };
        list.append(button);
      }
      return;
    }
    for (const s of scenes.slice(1)) {
      const button = text('button', s.title);
      button.className = 'row';
      button.append(text('span', 'Read scene →'));
      button.onclick = () => open(s);
      list.append(button);
    }
  }
  let accounts;
  function amount(body, label) {
    const lines = body.split('\n').filter((l) => l.startsWith(label + ':'));
    if (lines.length !== 1) return null;
    const value = lines[0].split(':')[1].trim();
    return /^-?(?:\d+|\d{1,3}(?:,\d{3})+)\.\d{2} CR$/.test(value) ? value : null;
  }
  function showAccount(id) {
    const row = accounts?.find((r) => r.key === id);
    const cash = row && amount(row.statementText, 'PERSONAL');
    const owed = row && amount(row.statementText, 'TOTAL');
    const ready = !!(cash && owed);
    $('accountStatus').textContent = !id
      ? 'Select a character to view your statement.'
      : accounts === undefined
        ? 'Checking statement…'
        : ready
          ? 'Statement balance · ' + row.asOf
          : 'Balance unavailable. Check Statements.';
    $('amounts').hidden = !ready;
    $('cash').textContent = ready ? cash : '';
    const paid =
      ready && owed === '0.00 CR' && /^MILESTONE:\s*PAID \/ SATISFACTION$/m.test(row.statementText);
    const pending =
      ready && owed === '0.00 CR' && /^NEXT:\s*FINANCIAL TERMS PENDING$/m.test(row.statementText);
    $('debt').textContent = paid ? 'Paid in full ✓' : pending ? 'Terms pending' : ready ? owed : '';
    $('debt').classList.toggle('paid', !!paid);
    $('statement').hidden = !row;
    $('statement').onclick = row
      ? () => read(names[id] + ' · ' + row.asOf, [text('pre', window.HubStatementsContent.displayText(row))])
      : null;
    $('allAccounts').hidden = !!row;
  }
  function render() {
    if (reader.open) reader.close();
    const id = valid(viewer.value) ? viewer.value : '';
    showStories(id);
    showAccount(id);
  }
  function choose() {
    try {
      if (valid(viewer.value)) localStorage.setItem(key, viewer.value);
      else localStorage.removeItem(key);
      $('storageNote').hidden = true;
    } catch {
      storageWarning();
    }
    render();
  }
  viewer.addEventListener('change', choose);
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) {
      projects();
      restore();
      render();
    }
  });
  window.addEventListener('storage', (e) => {
    if (e.key === key || e.key === null) {
      restore();
      render();
    }
  });
  restore();
  render();
  async function statements() {
    try {
      const data = await window.HubData.read('player-statements');
      if (data?.ok !== true || data.count !== 3) throw Error();
      accounts = window.HubStatementsContent.personalBatch(data.statements);
    } catch {
      accounts = null;
    }
    showAccount(viewer.value);
  }
  async function news() {
    const list = $('headlines');
    try {
      const today = await window.HubNewsFeed.currentDate();
      $('today').textContent = today;
      const posts = await window.HubNewsFeed.posts(today);
      list.replaceChildren();
      for (const post of posts.slice(0, 2)) {
        const a = text('a', post.title);
        a.className = 'row';
        a.href = 'news.html#post-' + post.id;
        a.append(text('span', '→'));
        list.append(a);
      }
      if (!posts.length) list.textContent = 'No posts yet.';
    } catch {
      list.textContent = 'Station feed unavailable.';
    }
  }
  async function commitments() {
    const list = $('commitments');
    try {
      const data = await window.HubApi.requestOnce('contractfeed', {}, { timeoutMs: 10000 });
      if (
        data?.ok !== true ||
        ![data.active, data.history].every(
          (rows) =>
            Array.isArray(rows) &&
            rows.every(
              (row) =>
                row &&
                typeof row === 'object' &&
                !Array.isArray(row) &&
                (row.participants == null ||
                  (Array.isArray(row.participants) && !row.participants.includes('GSC'))),
            ),
        ) ||
        data.active.some((row) => typeof row.title !== 'string' || !row.title.trim())
      )
        throw Error();
      list.replaceChildren();
      for (const row of data.active.slice(0, 3)) list.append(text('p', row.title));
      if (data.active.length > 3)
        list.append(text('p', '+' + (data.active.length - 3) + ' more in Contract Logs'));
      if (!data.active.length) list.textContent = 'No active contracts.';
    } catch {
      list.textContent = 'Active contracts unavailable. Check Contract Logs.';
    }
  }
  // Only public read calls. Refresh independently so a failure in one service
  // cannot hide the other project's progress or imply zero recorded work.
  function meter(label, value, max, display) {
    const block = text('div', '');
    block.className = 'project-meter';
    const line = text('div', label);
    line.append(text('strong', display));
    const bar = document.createElement('progress');
    bar.setAttribute('aria-label', label);
    bar.max = max;
    bar.value = value;
    block.append(line, bar);
    return block;
  }
  function showRepairs(feed) {
    const result = window.HubProjectStatus.shipSummary(feed);
    const label = result.complete + ' of ' + result.count + ' systems complete';
    const summary = result.partial.length ? result.partial.join(' · ') : label;
    $('repairProgress').replaceChildren(
      meter('Cost-weighted progress', result.percent, 100, result.percent + '%'),
      text('p', summary + ' · As of ' + result.date),
    );
  }
  function showResearch(feed) {
    const { nodes } = window.HubProjectStatus.research(feed, window.HubResearchCatalog);
    const active = nodes.filter(n => n.status === 'In progress');
    const completed = nodes.filter(n => n.status === 'Completed').length;
    const available = nodes.filter(n => n.status === 'Available').length;
    const content = active.map(n => meter(n.name + ' · ' + (n.phase || 'Active'), n.progress, n.days,
      n.progress + ' / ' + n.days + ' days'));
    if (!active.length) content.push(text('strong', completed === nodes.length
      ? 'All technologies completed' : 'No active research'));
    content.push(text('p', completed + ' of ' + nodes.length + ' completed · ' + available + ' available for review'));
    $('researchProgress').replaceChildren(...content);
  }
  let projectCycle = 0;
  function projects() {
    const cycle = ++projectCycle;
    async function load(id, action, show, message) {
      $(id).textContent = 'Checking progress…';
      try {
        const feed = await window.HubApi.requestOnce(action, {}, { timeoutMs: 15000 });
        if (cycle === projectCycle) show(feed);
      } catch {
        if (cycle === projectCycle) $(id).textContent = message;
      }
    }
    load('repairProgress', 'shiprepairsfeed', showRepairs, 'Live progress unavailable. Open Ship repairs for the last record.');
    load('researchProgress', 'researchfeed', showResearch, 'Live progress unavailable. Open Research & development to refresh.');
  }
  statements();
  news();
  commitments();
  projects();
})();
