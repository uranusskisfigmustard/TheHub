// The private service supplies the authorized form definitions after sign-in.
// No executable markup, session persistence, optimistic writes or automatic retry.
Warden.define('research', (app) => {
  'use strict';
  const root = document.getElementById('researchDesk');
  const queue = document.getElementById('rdQueue');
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
    queue.replaceChildren();
    root.replaceChildren();
  }
  async function request(action, fields = {}) {
    const result = await app.request(action, {session: app.session(), ...fields}, {timeoutMs: 60000});
    if (!result.ok) throw Error(result.error || 'Request failed. Check the source records.');
    return result;
  }
  // Derive choices only from the signed-in desk. The service repeats every
  // access, payment and prerequisite check on preview and on commit.
  function startFields(form, desk, spec) {
    const catalog = window.HubResearchCatalog;
    const choices = key => spec[1].find(f => f.key === key).choices;
    const people = choices('payer').filter(p => p !== 'GSC');
    const sites = [];
    for (const row of desk.access) {
      const parts = row.split(' · ');
      if (parts.length < 4) continue;
      const person = parts.shift();
      parts.pop(); // Ownership label
      const labs = parts.pop().split(', ');
      sites.push({person, site:parts.join(' · '), labs});
    }
    const begun = new Set(), learned = new Set(), used = new Set();
    for (const row of desk.jobs) {
      const [id,kind,tech,state] = row.split(' · ');
      used.add(id);
      if (kind !== 'Research' || state === 'Cancelled') continue;
      begun.add(tech);
      if (state === 'Completed') learned.add(tech);
    }
    const allowed = new Set(choices('tech'));
    const title = n => n.id+' · '+n.name;
    const recipes = catalog.filter(n => allowed.has(title(n)) && !begun.has(n.id) && n.pre.every(id=>learned.has(id)));
    const supports = (site,n) => n.labs.every(l => site.labs.includes(l));
    const researchers = [...new Set(sites.filter(s=>recipes.some(n=>supports(s,n))).map(s=>s.person))];

    // Retain a single ID across edits and retries. The ledger also enforces uniqueness.
    let code;
    do {
      const bytes = crypto.getRandomValues(new Uint8Array(10));
      code = Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('').toUpperCase();
    } while (used.has('RD-'+code));
    const tracking = 'RD-'+code;
    const grid = node(form,'div','','rd-fields');
    function select(parent,label) {
      const wrap = node(parent,'label',label);
      const el = node(wrap,'select');
      el.required = true;
      return {wrap,el};
    }
    function options(control,list,placeholder,selected='') {
      const el = control.el;
      el.replaceChildren();
      node(el,'option',list.length ? placeholder : 'None available').value = '';
      for (const value of list) node(el,'option',value).value = value;
      el.value = list.includes(selected) ? selected : '';
    }
    const lead = select(grid,'Researcher / player');
    const tech = select(grid,'Technology');
    const facility = select(grid,'Laboratory location');
    const quote = node(form,'div','','rd-quote');
    quote.setAttribute('aria-live','polite');
    const cost = node(node(quote,'div','Total research cost'),'strong');
    node(node(quote,'div','Tracking number'),'strong',tracking);
    const allocation = node(form,'p','','rd-allocation');
    const other = node(form,'details');
    node(other,'summary','Change payer or first-unit recipient');
    const fields = node(other,'div','','rd-fields');
    const payer = select(fields,'Payer');
    const owner = select(fields,'First-unit recipient');
    const selected = () => recipes.find(n=>title(n)===tech.el.value);
    const locations = () => sites.filter(s=>s.person===lead.el.value);
    const money = n => n.cost.toLocaleString('en-US')+' cr';
    function updateAllocation() {
      const who = payer.el.value;
      if (!who || !owner.el.value) {
        allocation.textContent = 'Choose who pays and receives the first unit.';
      } else {
        const payment = who === 'GSC' ? 'GSC expense PAY-'+tracking : who+' pays';
        allocation.textContent = who === owner.el.value && who !== 'GSC'
          ? who+' pays and receives the first unit after validation.'
          : payment+' · First unit after validation goes to '+owner.el.value+'.';
      }
    }
    function updateQuote() {
      const n = selected();
      cost.textContent = n ? money(n) : '—';
      const matches = n ? locations().filter(s=>supports(s,n)).map(s=>s.site) : [];
      options(facility,matches,'Choose location',matches.length===1 ? matches[0] : '');
      facility.wrap.hidden = matches.length < 2;
      facility.el.required = matches.length > 1;
    }
    function updateLead() {
      const eligible = recipes.filter(n=>locations().some(s=>supports(s,n)));
      options(tech,eligible.map(title),'Choose technology',tech.el.value);
      const player = people.includes(lead.el.value) ? lead.el.value : '';
      options(payer,choices('payer'),'Choose payer',player);
      options(owner,choices('owner'),'Choose recipient',player);
      other.open = !!lead.el.value && !player;
      other.hidden = !lead.el.value;
      updateQuote();
      updateAllocation();
      if (!lead.el.value) allocation.textContent = researchers.length
        ? 'Choose a researcher to see available technologies.'
        : 'No new projects match the recorded lab access and completed prerequisites.';
    }
    options(lead,researchers,'Choose researcher',researchers.length===1 ? researchers[0] : '');
    lead.el.onchange = updateLead;
    tech.el.onchange = updateQuote;
    payer.el.onchange = owner.el.onchange = updateAllocation;
    updateLead();
    node(form,'p','By previewing, you confirm authorization, staffing, lab access, inputs and funding. Only confirmation starts the project.','small');
    return {
      input() {
        const n = selected();
        if (!n || !lead.el.value || !facility.el.value || !payer.el.value || !owner.el.value) return null;
        return {
          op:spec[0], confirmed:true, tech:title(n), lead:lead.el.value, site:facility.el.value,
          payer:payer.el.value, owner:owner.el.value, code,
          terms:lead.el.value+' · '+n.days+' active days · first unit to '+owner.el.value+' after validation',
          evidence:'Warden confirmation at authorized start · '+tracking
        };
      },
      review(result) {
        // The installed service returns the authoritative charge as a summary.
        // Refuse a mismatched quote rather than presenting a stale total.
        const n = selected(), corporate = payer.el.value === 'GSC';
        const parts = result.summary.split(' · ');
        const amount = (corporate ? 'Verify expense ' : 'Spend ')+n.cost+'cr';
        const receipt = parts.indexOf('PAY-'+tracking);
        if (!result.ticket || parts[1] !== tracking || parts[2] !== n.id || receipt < 3 ||
            parts[receipt-2] !== amount || parts[receipt-1] !== payer.el.value ||
            parts[receipt+1] !== 'To '+owner.el.value) {
          throw Error('Research quote changed. Reload records before starting.');
        }
        return {
          button:(corporate ? 'Confirm expense and start · ' : 'Confirm and spend ')+money(n),
          summary:n.name+' · '+n.days+' active days · '+facility.el.value
        };
      }
    };
  }
  // Private player text is always rendered as text, including history and receipts.
  function inbox(desk,current) {
    if (desk.inboxError || !Array.isArray(desk.inbox)) {
      node(queue,'p',desk.inboxError || 'Research requests unavailable. Refresh to retry.','notice');
      return;
    }
    const pending = desk.inbox.filter(r=>r[2]==='Pending');
    const history = desk.inbox.filter(r=>r[2]!=='Pending');
    const panel = node(queue,'section','','rd-inbox');
    node(panel,'h3','Research, labs & ideas · '+pending.length+' pending');
    if (pending.length) node(panel,'p','Decisions update the inbox only. Verify the sender, funding and facility terms before a separate start or purchase.');
    function entry(parent,row) {
      const [ref,stamp,stage,person,kind,target,name,details,modules,cost,days]=row;
      const card=node(parent,'article');
      Object.assign(card.dataset,{request:ref,person,kind,stage});
      node(card,'strong',person+' · '+kind);
      node(card,'h4',(target?target+' · ':'')+name);
      if (details) node(card,'p',details,'rd-idea');
      if (modules) node(card,'p','Missing modules · '+modules);
      if (cost!=='') node(card,'p',Number(cost).toLocaleString('en-US')+'cr'+(days?' · '+days+' active days':''));
      node(card,'small',stage+' · '+ref+' · '+stamp);
      if (stage!=='Pending') return;
      const controls=node(card,'div');
      const msg=node(card,'p','','notice');
      msg.setAttribute('role','status');
      let busy=false;
      function choices() {
        controls.replaceChildren();
        const idea=kind==='Idea';
        button(controls,idea?'Mark reviewed':'Approve request',()=>review(idea?'Reviewed':'Approved'));
        button(controls,'Decline',()=>review('Declined'));
      }
      async function review(decision,ticket) {
        if (busy||!app.session()||current!==epoch) return;
        busy=true;
        controls.replaceChildren();
        msg.textContent=ticket?'Saving decision…':'Checking request…';
        try {
          const input=JSON.stringify({op:'Review request',ref,decision});
          const result=await request(ticket?'wardenresearchcommit':'wardenresearchpreview',{input,ticket});
          if (current!==epoch) return;
          if (ticket) return load(result.summary,true);
          if (!result.ticket||!result.summary) throw Error('Preview unavailable. Reload records.');
          msg.textContent=result.summary;
          button(controls,'Confirm decision',()=>review(decision,result.ticket));
          button(controls,'Back',()=>{msg.textContent='';choices();});
        } catch(error) {
          if (current!==epoch) return;
          msg.textContent=error.message;
          if (ticket) button(controls,'Check records',()=>load());
          else choices();
        } finally {busy=false;}
      }
      choices();
    }
    pending.forEach(row=>entry(panel,row));
    history.forEach(row=>entry(panel,row));
  }
  function render(desk, current, report) {
    node(root, 'h2', desk.heading);
    button(root, 'Reload records', () => load());
    if (report) node(root, 'p', report, 'notice ok');
    const see = button(root,'Player requests',()=>app.briefing.go('requests'));
    see.classList.add('rd-see');
    inbox(desk,current);
    for (const [title, rows] of [['Laboratory access',desk.access],['Projects and orders',desk.jobs]]) {
      node(root,'h3',title);
      if (!rows.length) node(root,'p','No records.');
      else {
        const list = node(root,'ul');
        for (const line of rows) {
          const item=node(list,'li',line);
          if (rows===desk.jobs) item.dataset.job=line.split(' · ')[0];
        }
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
      const start = spec[0] === 'Start research';
      let quick, consent, fields;
      if (start) {
        try { quick = startFields(form,desk,spec); }
        catch (error) {
          form.replaceChildren();
          node(form,'p','Research choices unavailable. Reload the console.','notice');
          return;
        }
      } else {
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
        consent = node(confirmation,'input');
        consent.type = 'checkbox';
        consent.required = true;
        node(confirmation,'span',desk.consent);
        fields = () => ({
          op:spec[0], confirmed:consent.checked,
          ...Object.fromEntries([...inputs].map(([k,el])=>[k,el.value]))
        });
      }
      const msg = node(form,'p','','notice');
      msg.setAttribute('role','status');
      const preview = node(form,'button',quick?'Verify & preview':'Preview','btn wc-preview');
      preview.type = 'submit';
      const commit = button(form,'Confirm reviewed change',() => send(true));
      commit.classList.add('wc-commit');
      let review;
      function invalidate() {
        review = null;
        commit.hidden = !!quick;
        if (quick) preview.hidden = false;
        commit.disabled = true;
        msg.textContent = '';
      }
      invalidate();
      form.oninput = form.onchange = () => {
        if (review && consent) consent.checked = false;
        invalidate();
      };
      function serialize() {
        const values = quick ? quick.input() : fields();
        return values && JSON.stringify(values);
      }
      form.onsubmit = e => { e.preventDefault(); send(false); };
      async function send(write) {
        const input = serialize(), ticket = review?.ticket;
        if (!input || preview.disabled || !app.session() || current !== epoch ||
            (write && (!ticket || review.input !== input))) return;
        invalidate();
        preview.disabled = picker.disabled = true;
        root.querySelector('button').disabled = true;
        if (quick) for (const el of form.querySelectorAll('select')) el.disabled = true;
        msg.textContent = write ? 'Recording…' : 'Checking records…';
        try {
          const result = await request(write?'wardenresearchcommit':'wardenresearchpreview',{input,ticket});
          if (current !== epoch) return;
          if (write) return load(result.summary);
          if (input !== serialize()) return;
          if (quick) {
            const checked = quick.review(result);
            commit.textContent = checked.button;
            msg.textContent = checked.summary;
            commit.hidden = false;
            preview.hidden = true;
          } else msg.textContent = result.summary;
          review = {input, ticket:result.ticket};
          commit.disabled = !review.ticket;
        } catch(error) {
          if (current === epoch) msg.textContent = error.message;
        } finally {
          if (current === epoch) {
            picker.disabled = false;
            root.querySelector('button').disabled = false;
            // Re-read after every write attempt, including an unknown outcome.
            if (write) {
              msg.textContent += ' Reload records and check receipts before retrying.';
              form.oninput = form.onchange = null;
            }
            else {
              if (quick) for (const el of form.querySelectorAll('select')) el.disabled = false;
              preview.disabled = false;
            }
          }
        }
      }
    };
  }
  async function load(report = '', decision = false) {
    if (!app.session()) return;
    reset();
    const current = epoch;
    loaded = true;
    app.briefing?.research(undefined);
    if (decision) node(queue,'p',report,'notice ok');
    const checking=node(queue,'p','Checking research requests…');
    node(root,'p','Loading research records…');
    try {
      const {desk} = await request('wardenresearch');
      if (current !== epoch) return;
      root.replaceChildren();
      checking.remove();
      render(desk,current,decision ? '' : report);
      app.briefing?.research(desk);
    } catch(error) {
      if (current !== epoch) return;
      root.replaceChildren();
      queue.replaceChildren();
      if (report) node(decision ? queue : root,'p',report);
      node(queue,'p','Research requests unavailable. Refresh to retry.','notice');
      app.briefing?.research(null);
      node(root,'p','Research service unavailable. '+error.message);
      button(root,'Retry read',()=>load());
    }
  }
  document.addEventListener('warden:workspace', e => {
    if (e.detail === 'research' && !loaded) load();
  });
  app.onRefresh?.(()=>load());
  app.onLock(reset);
});
