// The private service supplies the authorized form definitions after sign-in.
// No executable markup, session persistence, optimistic writes or automatic retry.
Warden.define('research', (app) => {
  'use strict';
  const root = document.getElementById('researchDesk');
  let epoch = 0, loaded = false;
  function node(parent, tag, text = '', cls = '') {
    const el = document.createElement(tag);
    el.textContent = text;
    el.className = cls;
    parent.append(el);
    return el;
  }
  function button(parent, text, click) {
    const el = node(parent, 'button', text, 'btn');
    el.type = 'button';
    el.onclick = click;
    return el;
  }
  function reset() {
    epoch++;
    loaded = false;
    root.replaceChildren();
  }
  async function request(action, fields = {}) {
    const result = await app.request(action, {session: app.session(), ...fields}, {timeoutMs: 60000});
    if (!result.ok) throw Error(result.error || 'Request failed. Check the source records.');
    return result;
  }
  function render(desk, current, report) {
    node(root, 'h2', desk.heading);
    button(root, 'Reload records', () => load());
    if (report) node(root, 'p', report, 'notice ok');
    for (const [title, rows] of [['Laboratory access',desk.access],['Projects and orders',desk.jobs]]) {
      node(root,'h3',title);
      if (!rows.length) node(root,'p','No records.');
      else {
        const list = node(root,'ul');
        for (const line of rows) node(list,'li',line);
      }
    }
    const notes = node(root,'details');
    node(notes,'summary','Staffing, payment and inventory guidance');
    for (const line of desk.notes) node(notes,'p',line);
    const label = node(root,'label','Action');
    const picker = node(label,'select');
    node(picker,'option','Choose an action').value = '';
    for (const [name] of desk.forms) node(picker,'option',name).value = name;
    const body = node(root,'div');
    picker.onchange = () => {
      body.replaceChildren();
      const spec = desk.forms.find(([op]) => op === picker.value);
      if (!spec) return;
      const form = node(body,'form');
      form.autocomplete = 'off';
      const grid = node(form,'div','','rd-fields');
      const inputs = new Map();
      for (const field of [...spec[1], ...desk.common]) {
        const wrap = node(grid,'label',field.label);
        const el = node(wrap,field.choices ? 'select' : 'input');
        el.required = true;
        if (field.choices) {
          node(el,'option',field.choices.length ? 'Choose…' : 'No eligible records').value = '';
          for (const value of field.choices) node(el,'option',value).value = value;
        } else el.maxLength = 1500;
        inputs.set(field.key,el);
      }
      const confirmation = node(form,'label','','rd-consent');
      const consent = node(confirmation,'input');
      consent.type = 'checkbox';
      consent.required = true;
      node(confirmation,'span',desk.consent);
      const msg = node(form,'p','','notice');
      msg.setAttribute('role','status');
      const preview = node(form,'button','Preview','btn wc-preview');
      preview.type = 'submit';
      const commit = button(form,'Confirm reviewed change',() => send(true));
      commit.classList.add('wc-commit');
      let review;
      function invalidate() {
        review = null;
        commit.disabled = true;
        msg.textContent = '';
      }
      invalidate();
      form.oninput = () => {
        if (review) consent.checked = false;
        invalidate();
      };
      const serialize = () => JSON.stringify({
        op:spec[0], confirmed:consent.checked,
        ...Object.fromEntries([...inputs].map(([k,el])=>[k,el.value]))
      });
      form.onsubmit = e => { e.preventDefault(); send(false); };
      async function send(write) {
        const input = serialize(), ticket = review?.ticket;
        if (preview.disabled || !app.session() || current !== epoch ||
            (write && (!ticket || review.input !== input))) return;
        invalidate();
        preview.disabled = picker.disabled = true;
        root.querySelector('button').disabled = true;
        msg.textContent = write ? 'Recording…' : 'Checking records…';
        try {
          const result = await request(write?'wardenresearchcommit':'wardenresearchpreview',{input,ticket});
          if (current !== epoch) return;
          if (write) return load(result.summary);
          if (input !== serialize()) return;
          msg.textContent = result.summary;
          review = {input, ticket:result.ticket};
          commit.disabled = !review.ticket;
        } catch(error) {
          if (current === epoch) msg.textContent = error.message;
        } finally {
          if (current === epoch) {
            picker.disabled = false;
            root.querySelector('button').disabled = false;
            // Re-read after every write attempt, including an unknown outcome.
            if (write) msg.textContent += ' Reload records and check receipts before retrying.';
            else preview.disabled = false;
          }
        }
      }
    };
  }
  async function load(report = '') {
    if (!app.session()) return;
    reset();
    const current = epoch;
    loaded = true;
    node(root,'p','Loading research records…');
    try {
      const {desk} = await request('wardenresearch');
      if (current !== epoch) return;
      root.replaceChildren();
      render(desk,current,report);
    } catch(error) {
      if (current !== epoch) return;
      root.replaceChildren();
      if (report) node(root,'p',report);
      node(root,'p','Research service unavailable. '+error.message);
      button(root,'Retry read',()=>load());
    }
  }
  document.addEventListener('warden:workspace', e => {
    if (e.detail === 'research' && !loaded) load();
  });
  app.onLock(reset);
});
