(() => {
'use strict';

const labData=[['LAB01','Basic Research Laboratory',5000,3,[],[], 'Shared research preparation and sample analysis.'],
  ['LAB02','Biological Laboratory',12000,7,['LAB01'],['B'],'Biological foundational research.'],
  ['LAB03','Materials Laboratory',10000,5,['LAB01'],['M'],'Materials foundational research.'],
  ['LAB04','Electronics Laboratory',10000,5,['LAB01'],['E'],'Electronics foundational research.'],
  ['LAB05','Biomaterials Laboratory',15000,7,['LAB02','LAB03'],['B','M'],'Biomaterials research; contributes to two advanced branches.'],
  ['LAB06','Bioelectronics Laboratory',20000,10,['LAB02','LAB04'],['B','E'],'Bioelectronics research; contributes to two advanced branches.'],
  ['LAB07','Electromechanical Laboratory',15000,7,['LAB03','LAB04'],['M','E'],'Electromechanical research; contributes to two advanced branches.'],
  ['LAB08','Experimental Research Laboratory',60000,21,['LAB05','LAB06','LAB07'],['B','M','E'],'Experimental research across all disciplines.']];
const labs=Object.fromEntries(labData.map(([id,name,price,days,pre,disc,desc])=>[id,{id,name,price,days,pre,disc,desc,access:false}]));
const colors={B:'#D64C4C',M:'#399D68',E:'#4386D9'};
const groups={B:'Biological',M:'Materials',E:'Electronics',BM:'Biomaterials',BE:'Bioelectronics',ME:'Electromechanical',BS:'Biomedical systems',AE:'Adaptive equipment',II:'Integrated instrumentation',X:'Experimental'};
const catalog=typeof module!=='undefined' && module.exports ? require('./research-catalog.js') : window.HubResearchCatalog;
const data=catalog.map(n=>({...n,status:'Locked',progress:0}));
const map=Object.fromEntries(data.map(n=>[n.id,n]));
const fmt=n=>n.toLocaleString('en-US')+'cr';
const stateColors={Locked:'#55565b',Available:'#a3a4a8','In progress':'#ff771c',Completed:'#ffdf38'};
const icons={
  medical:'<path d="M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6z"/>',
  scan:'<circle cx="12" cy="12" r="7"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/>',
  shield:'<path d="M12 3 20 6v7c0 4-4 7-8 9-4-2-8-5-8-9V6z"/><path d="M12 8v8m-4-4h8"/>',
  tool:'<path d="m14 6 4 4 3-3c1 4-1 7-5 7l-7 7-4-4 7-7c-1-4 2-7 6-6z"/>',
  signal:'<path d="M3 16c3-5 5-5 9 0s6 5 9 0M3 8c3-5 5-5 9 0s6 5 9 0"/>',
  chip:'<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4m6-4v4M9 18v4m6-4v4M2 9h4m-4 6h4m12-6h4m-4 6h4"/>',
  pulse:'<path d="M2 12h5l3-7 4 14 3-7h5"/>',
  data:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 8h8M8 12h8m-8 4h5"/>'};
const sv=(body,view='0 0 24 24')=>`<svg aria-hidden="true" viewBox="${view}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const ring=disc=>disc.length===1?colors[disc[0]]:`conic-gradient(${disc.map((x,i)=>`${colors[x]} ${i*100/disc.length}% ${(i+1)*100/disc.length}%`).join(',')})`;
const goldCheck = sv('<path d="m5 12 4 4 10-10"/>');
function labCheck(lab) {
  return lab.access ? `<span class="lab-check" aria-hidden="true">${goldCheck}</span>` : '';
}
function glyph(n){
  const indicator=n.status==='Locked'?`<span class="corner">${sv('<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 018 0v3"/>')}</span>`:n.status==='Completed'?`<span class="corner" style="color:#ffdf38">${goldCheck}</span>`:'';
return `<span class="nodeicon" style="--ring:${ring(n.disc)};--state:${stateColors[n.status]}"><span class="glyphbox">${sv(icons[n.icon])}</span>${indicator}</span>`}
// Four tiers, grouped branches; all 84 approved edges are drawn behind the nodes.
// Verified opening snapshot. Never use a partial feed to infer completed research.
const initial={ok:true,version:1,revision:0,access:[['LAB01','LAB02']],free:['LAB01','LAB02'],projects:[]};
let selected=null, revision=0, live=false;
function apply(feed) {
  const check=ok=>{if(!ok)throw Error('Invalid research state')};
  const exact=(o,list)=>o&&Object.keys(o).sort().join(',')===list;
  check(exact(feed,'access,free,ok,projects,revision,version')&&feed.ok===true&&feed.version===1);
  check(Number.isSafeInteger(feed.revision)&&feed.revision>=revision);
  check(Array.isArray(feed.projects)&&Array.isArray(feed.access)&&Array.isArray(feed.free));
  check(feed.access.every(a=>Array.isArray(a)&&a.every(i=>typeof i==='string'&&Object.hasOwn(labs,i))));
  const access=new Set(feed.access.flat());
  check(feed.free.every(i=>access.has(i)));
  const jobs=new Map();
  for(const p of feed.projects) {
    check(exact(p,'days,id,state')&&typeof p.id==='string'&&Object.hasOwn(map,p.id)&&!jobs.has(p.id));
    check(['Active','Paused','Blocked','Awaiting validation','Completed'].includes(p.state));
    check(Number.isInteger(p.days)&&p.days>=0&&p.days<=map[p.id].days);
    if(['Completed','Awaiting validation'].includes(p.state))check(p.days===map[p.id].days);
    jobs.set(p.id,p);
  }
  const learned=id=>jobs.get(id)?.state==='Completed';
  for(const id of jobs.keys())check(map[id].pre.every(learned));
  for(const l of Object.values(labs)) {
    l.access=access.has(l.id);
    l.free=feed.free.includes(l.id);
  }
  for(const n of data) {
    const job=jobs.get(n.id), joint=feed.access.some(a=>n.labs.every(i=>a.includes(i)));
    n.split=!joint&&n.labs.every(i=>access.has(i));
    n.status=learned(n.id)?'Completed':job?'In progress':joint&&n.pre.every(learned)?'Available':'Locked';
    n.progress=job?.days||0;
    n.phase=job&&job.state!=='Active'?job.state:'';
  }
  revision=feed.revision;
}
// The saved Home character is attribution only. Board authorization is separate.
const rqPeople={prue:'Prudence Greymore',john:'John Sobieski',cassidy:'Cassidy Wright'};
const rqKey='thehub.home.character.v1';
const rqEl=id=>document.getElementById('rq'+id);
let rqReady=false, rqDraft=null, rqSending=false;
function requester(){
  try {
    const id=localStorage.getItem(rqKey);
    return Object.hasOwn(rqPeople,id)?id:'';
  } catch {return '';}
}
function rqBusy(){return data.some(n=>n.status==='In progress');}
function labPackage(id) {
  const needed=new Set();
  function add(code) {
    if(labs[code].access||needed.has(code))return;
    labs[code].pre.forEach(add);
    needed.add(code);
  }
  add(id);
  const modules=[...needed].sort();
  return {modules,cost:modules.reduce((sum,k)=>sum+labs[k].price,0)};
}
function rqAccess(force=false){
  try {
    const key='mothership_hub_board_session_v1';
    const expiry=Number(localStorage.getItem('mothership_hub_board_session_expiry_v1'));
    if(!force&&expiry>Date.now()+5000)return localStorage.getItem(key)||'';
  } catch {}
  return '';
}
function rqAskPin(show) {
  rqEl('Auth').hidden=!show;
  rqEl('Pin').required=show;
  rqEl('Pin').disabled=!show;
  rqEl('Pin').value='';
}
function rqBar(){
  rqEl('Bar').hidden=!rqReady;
  if(!rqReady)return;
  const id=requester();
  rqEl('Character').textContent=id?'Requesting as '+rqPeople[id]:'Select a character to send requests';
  rqEl('Home').textContent=id?'Change on Home':'Choose on Home';
  rqEl('Idea').disabled=!id;
  rqEl('Hint').textContent=rqBusy()
    ?'Research is open. Lab requests and custom ideas are still welcome.'
    :'Select an available technology, request a laboratory or send the Warden an idea.';
}
function rqAction(parent,kind,id) {
  if(!rqReady||!requester())return;
  const btn=document.createElement('button');
  btn.className='rq-action';
  btn.type='button';
  btn.textContent=kind==='Technology'?'Request research':'Request laboratory';
  btn.onclick=()=>rqOpen(kind,id);
  parent.append(btn);
}
function rqOpen(kind,target='') {
  const character=requester(), idea=kind==='Idea';
  if(!rqReady||!character||rqSending)return;
  const draft={character,kind,target};
  let heading='Suggest custom research', quote='Describe the effect you have in mind. The Warden will review it as a proposal.';
  if(kind==='Technology') {
    const n=map[target];
    if(rqBusy()||n.status!=='Available')return;
    heading=n.name;
    draft.cost=n.cost;
    draft.days=n.days;
    quote=fmt(n.cost)+' · '+n.days+' active days · First unit included';
  } else if(kind==='Laboratory') {
    const pack=labPackage(target);
    if(!pack.modules.length)return;
    heading=labs[target].name;
    draft.cost=pack.cost;
    draft.modules=pack.modules.join(', ');
    quote='Total '+fmt(pack.cost)+' · Existing access counts.\n'+pack.modules.map(k=>labs[k].name+' · '+fmt(labs[k].price)).join('\n');
  }
  draft.ref='RQ-'+Array.from(crypto.getRandomValues(new Uint8Array(12)),b=>b.toString(16).padStart(2,'0')).join('').toUpperCase();
  rqDraft=draft;
  rqEl('Heading').textContent=heading;
  rqEl('By').textContent='From '+rqPeople[character];
  rqEl('Quote').textContent=quote;
  rqEl('Fields').hidden=rqEl('Fields').disabled=!idea;
  rqEl('Name').value=rqEl('Details').value=rqEl('Status').textContent='';
  rqEl('Ref').textContent=draft.ref;
  rqEl('Send').hidden=rqEl('Send').disabled=false;
  rqEl('Close').textContent='Cancel';
  rqAskPin(!rqAccess());
  rqEl('Dialog').showModal();
}
async function rqSubmit(e) {
  e.preventDefault();
  const draft=rqDraft;
  if(!draft||rqSending||!rqReady)return;
  const valid=()=>rqDraft===draft&&requester()===draft.character&&rqReady;
  const message=rqEl('Status');
  if(!valid()){message.textContent='Home selection changed. Reopen the request.';return;}
  if(draft.kind==='Idea') {
    draft.title=rqEl('Name').value.trim();
    draft.details=rqEl('Details').value.trim();
    if(!draft.title||!draft.details){message.textContent='Enter a name and details.';return;}
  }
  rqSending=rqEl('Send').disabled=rqEl('Fields').disabled=rqEl('Close').disabled=true;
  message.textContent='Sending…';
  try {
    let session=rqEl('Auth').hidden?rqAccess():'';
    if(!session){
      const pin=rqEl('Pin').value.trim();
      rqAskPin(true);
      if(!pin){message.textContent='Enter the Board access code.';return;}
      const auth=await window.HubApi.requestOnce('authenticate',{pin},{timeoutMs:30000});
      if(!valid())return;
      if(!auth?.ok||!auth.authenticated||!auth.sessionToken||!(auth.expiresAtMs>Date.now())){
        message.textContent='Check your Board access code.';return;
      }
      session=auth.sessionToken;
      try {
        localStorage.setItem('mothership_hub_board_session_v1',session);
        localStorage.setItem('mothership_hub_board_session_expiry_v1',String(auth.expiresAtMs));
      } catch {}
      rqAskPin(false);
    }
    if(!valid())return;
    const r=await window.HubApi.requestOnce('researchrequest',{...draft,session},{timeoutMs:60000});
    if(!valid())return;
    if(!r?.ok){
      if(/authentication required|invalid board session/i.test(r?.error||''))rqAskPin(true);
      message.textContent=r?.error||'Request unavailable. Refresh and try again.';
      return;
    }
    if(r.ref!==draft.ref)throw Error('Receipt mismatch');
    rqDraft=null;
    rqEl('Send').hidden=true;
    rqEl('Close').textContent='Done';
    message.textContent='Sent to the Warden. Keep the tracking number above.';
    rqEl('Fields').hidden=true;
    rqEl('Name').value=rqEl('Details').value='';
  } catch {
    if(valid())message.textContent='Could not confirm. Check with the Warden or retry with this tracking number.';
  } finally {
    rqSending=rqEl('Close').disabled=rqEl('Send').disabled=false;
    rqEl('Fields').disabled=rqEl('Fields').hidden;
    if(!rqDraft&&rqEl('Dialog').open)rqEl('Close').focus();
  }
}
function rqInit(){
  rqEl('Idea').onclick=()=>rqOpen('Idea');
  rqEl('Close').onclick=()=>rqEl('Dialog').close();
  rqEl('Dialog').oncancel=e=>{if(rqSending)e.preventDefault();};
  rqEl('Dialog').onclose=()=>{
    rqDraft=null;
    rqEl('Name').value=rqEl('Details').value=rqEl('Pin').value='';
  };
  rqEl('Form').onsubmit=rqSubmit;
  const changed=()=>{
    if(rqEl('Dialog').open)rqEl('Dialog').close();
    rqDraft=null;
    rqBar();
    render();
  };
  window.addEventListener('storage',e=>{if(!e.key||e.key===rqKey)changed();});
  window.addEventListener('pageshow',e=>{if(e.persisted){changed();refresh();}});
}

async function refresh() {
  const button=document.getElementById('refresh'),label=document.getElementById('sync');
  if(button.disabled)return;
  button.disabled=true;
  label.textContent=live?'Refreshing…':'25 Dec 2026 snapshot · checking for updates';
  try {
    const response=await window.HubApi.requestOnce('researchfeed',{inbox:'1'},{timeoutMs:25000});
    const {inbox,...feed}=response;
    apply(feed);
    live=true;
    rqReady=inbox===1;
    rqBar();
    render();
    label.textContent='Synced · '+new Date().toLocaleTimeString();
  } catch(e) {
    rqReady=false;
    rqBar();
    render();
    label.textContent=live?'Refresh failed · last synced view':'Live status unavailable · 25 Dec 2026 snapshot';
  } finally {button.disabled=false}
}

function render(){
for(const [key,status] of [['done','Completed'],['available','Available'],['running','In progress']])document.getElementById(key).textContent=data.filter(n=>n.status===status).length+(key==='done'?' / 49':'');
document.getElementById('access').textContent=Object.values(labs).filter(l=>l.access).length+' / 8';
document.getElementById('tree').replaceChildren();
document.getElementById('labGrid').replaceChildren();
const tree=document.getElementById('tree'),ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
svg.setAttribute('class','edges');
svg.setAttribute('width','1200');
svg.setAttribute('height','1290');
svg.setAttribute('aria-hidden','true');
const colX=[16,318,620,922],tierLabels=['I · Foundational','II · Applied','III · Advanced','IV · Experimental'];
for(let i=0;i<4;i++){
  let shade=document.createElement('div');
shade.className='colshade';
shade.style.left=colX[i]-3+'px';
tree.append(shade);
let el=document.createElement('div');
el.className='tierhead';
el.style.left=colX[i]+'px';
el.innerHTML=tierLabels[i]+`<small>${data.filter(n=>n.tier===i+1).length} technologies</small>`;
tree.append(el)}tree.append(svg);
const byTier=[['B','M','E'],['BM','BE','ME'],['BS','AE','II'],['X']];
const elById={};
for(let t=0;t<4;t++){
  let y=66;
for(const g of byTier[t]){
  let group=document.createElement('div');
group.className='group';
group.style.left=colX[t]+'px';
group.style.top=y+'px';
group.textContent=groups[g];
tree.append(group);
y+=21;
for(const n of data.filter(n=>n.prefix===g)){n.x=colX[t];n.y=y;
const btn=document.createElement('button');
btn.className='tech';
btn.id='node-'+n.id;
btn.style.left=n.x+'px';
btn.style.top=n.y+'px';
btn.type='button';
btn.setAttribute('aria-label',`${n.name}, ${n.phase||n.status}, ${n.days} days, ${fmt(n.cost)}`);
btn.setAttribute('aria-pressed','false');
btn.innerHTML=glyph(n)+(n.status==='In progress'?`<span class="meter"><i style="width:${100*n.progress/n.days}%"></i></span>`:'')+`<span><span class="techname">${n.name}</span><span class="techmeta"><span>${n.days}d</span><span>·</span><span>${fmt(n.cost)}</span><span>·</span><span class="state ${n.status==="In progress"?"running":n.status.toLowerCase()}">${n.status}</span></span></span>`;
btn.addEventListener('click',()=>select(n.id));
tree.append(btn);
elById[n.id]=btn;
y+=t===0?116:t===3?111:72;}y+=t===0?9:13;}}
const edges=[];
for(const n of data)for(const p of n.pre){
  const a=map[p],edge=document.createElementNS(ns,'path');
const x=a.x+236,y=a.y+31,x2=n.x,y2=n.y+31;
edge.setAttribute('d',`M${x} ${y} C${x+35} ${y},${x2-35} ${y2},${x2} ${y2}`);
edge.setAttribute('class','edge');
svg.append(edge);
edges.push({from:p,to:n.id,el:edge})}
function ancestors(id,s=new Set()){for(const p of map[id].pre)if(!s.has(p)){s.add(p);
ancestors(p,s)}return s}
function renderHighlight(){
  const query=document.getElementById('search').value.trim().toLowerCase(),matches=new Set(data.filter(n=>!query||`${n.id} ${n.name} ${groups[n.prefix]}`.toLowerCase().includes(query)).map(n=>n.id));
const ancestorsOf=selected?ancestors(selected):new Set(),children=new Set(selected?data.filter(n=>n.pre.includes(selected)).map(n=>n.id):[]);
for(const n of data){
  const el=elById[n.id];
el.classList.toggle('selected',n.id===selected);
el.setAttribute('aria-pressed',String(n.id===selected));
el.classList.toggle('related',ancestorsOf.has(n.id)||children.has(n.id));
el.classList.toggle('dim',!!query&&!matches.has(n.id));
el.classList.toggle('match',!!query&&matches.has(n.id));}for(const e of edges){
  const active=selected&&(ancestorsOf.has(e.from)&&(ancestorsOf.has(e.to)||e.to===selected));e.el.classList.toggle('active',!!active);e.el.classList.toggle('downstream',e.from===selected);e.el.classList.toggle('hidden',!document.getElementById('allLines').checked)}document.getElementById('searchResult').textContent=query?`${matches.size} matching technologies`:'49 technologies · 84 connections';}
const extra={BS02:'Actual upgrade requires Neural Sensory Bridge; fitting fee guideline 4,000cr, provider quote controls.',BE02:'Hardware includes the implant, not surgery. Fitting guideline 3,500cr, provider quote controls.',X07:'Requires an installed Neural Sensory Bridge. Fitting guideline 7,500cr, provider quote controls.',X08:'Requires an installed Neural Sensory Bridge. Fitting guideline 6,000cr, provider quote controls.',AE01:'Replacement seal load (three): 450cr. Host suit separate.',AE02:'Replacement filter: 400cr. Host suit separate.',BS04:'Replacement Adaptive Dressing: 250cr.',II04:'Biosignal Monitor kit: 3,000cr per wearer; seal module: 800cr each.',X04:'Repair charge: 3,000cr. Host armor separate.',X05:'Replacement pack: 3,000cr; professional repack separate.',X06:'Replacement cartridge: 500cr. Host suit separate.',X10:'Replacement Adaptive Dressing: 250cr.'};
function select(id,focus=true){selected=id;
const n=map[id],panel=document.getElementById('details');
panel.scrollTop=0;
panel.classList.remove('empty');
panel.innerHTML=`<div class="detailtop">${glyph(n)}<div><small>${n.id} · Tier ${n.tier}</small><h2>${n.name}</h2><div class="status">${n.phase||n.status}</div></div><button class="close" id="closeDetail" aria-label="Close details">×</button></div>
<div class="detailbody"><p class="effect">${n.effect}</p>
<div class="detailstats"><div><span>Research · first unit included</span><strong>${fmt(n.cost)}</strong></div><div><span>Active research days</span><strong>${n.days}</strong></div><div><span>Additional unit</span><strong>${fmt(n.unit)}</strong></div><div><span>Progress</span><strong>${n.progress}/${n.days}</strong></div></div>
<h3>Research prerequisites</h3>${n.pre.length?n.pre.map(p=>`<div class="requirement"><button data-node="${p}">${map[p].name}</button><small>${map[p].status==='Completed'?'Completed':'Not completed'}</small></div>`).join(''):'<div class="requirement">None</div>'}<h3>Required laboratories</h3>${n.labs.map(l=>`<div class="requirement"><span>${labs[l].name}</span><small class="${labs[l].access?'granted':''}">${labCheck(labs[l])}${labs[l].access?'Access granted':'Not granted'}</small></div>`).join('')}${extra[id]?`<h3>Additional costs / requirements</h3><p class="effect">${extra[id]}</p>`:''}<p class="note">First functional unit included after validated completion. ${n.status==='Available'?'Available for Warden review. ':n.split?'Joint laboratory access required. ':''}Discuss research requirements with the Warden.</p></div>`;
if(n.status==='Available'&&!rqBusy())rqAction(panel.querySelector('.detailbody'),'Technology',n.id);
panel.querySelector('#closeDetail').onclick=()=>{selected=null;
panel.classList.add('empty');
elById[id].focus();
panel.innerHTML='<div class="detailbody"><h2>Select a technology</h2><p class="muted">Click a node to inspect its requirements.</p></div>';
renderHighlight()};
panel.querySelectorAll('[data-node]').forEach(b=>b.onclick=()=>{select(b.dataset.node);
if(innerWidth>850)elById[b.dataset.node].scrollIntoView({block:'nearest',inline:'nearest',behavior:'smooth'})});
renderHighlight();
if(focus&&innerWidth<=850)panel.scrollIntoView({block:'start',behavior:'smooth'});}
if(selected)select(selected,false);
const labGrid=document.getElementById('labGrid');
for(const l of Object.values(labs)){
  let el=document.createElement('article');
el.className='labcard';
el.style.setProperty('--lab',l.disc.length===0?'linear-gradient(#a3a4a8,#a3a4a8)':l.disc.length===1?`linear-gradient(${ring(l.disc)},${ring(l.disc)})`:ring(l.disc));
const missing = l.pre.filter(id=>!labs[id].access);
const needed = !l.access && missing.length
  ? `<p class="lab-missing">Still needed · ${missing.map(id=>labs[id].name).join(' + ')}</p>`
  : '';
el.innerHTML=`<div class="labcode">${l.id}${labCheck(l)}</div>
<h3>${l.name}</h3><p>${l.desc}</p><div class="labprice">${fmt(l.price)} <small>· ${l.days} days setup</small></div><p>${l.pre.length?'Requires '+l.pre.map(x=>labs[x].name).join(' + '):'No laboratory prerequisites'}</p><div class="open">${l.access?(l.free?'No-fee access granted':'Access granted'):'Access not granted'}</div>${needed}`;
if(!l.access)rqAction(el,'Laboratory',l.id);
labGrid.append(el)}
function tab(lab){document.getElementById('treeView').classList.toggle('hide',lab);
document.getElementById('labView').classList.toggle('hide',!lab);
document.getElementById('tools').classList.toggle('hide',lab);
document.getElementById('treeTab').setAttribute('aria-selected',String(!lab));
document.getElementById('labTab').setAttribute('aria-selected',String(lab))}for(const key of ['treeTab','labTab']){
  document.getElementById(key).onkeydown=e=>{
    if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){
      e.preventDefault();
      const lab=e.key==='End'||(e.key!=='Home'&&key==='treeTab');
      tab(lab);
      document.getElementById(lab?'labTab':'treeTab').focus();
    }
  };
}
document.getElementById('treeTab').onclick=()=>tab(false);
document.getElementById('labTab').onclick=()=>tab(true);
document.getElementById('allLines').onchange=renderHighlight;
document.getElementById('search').oninput=renderHighlight;
document.getElementById('search').onkeydown=e=>{if(e.key==='Enter'){
  const q=e.target.value.toLowerCase();
const n=data.find(n=>`${n.id} ${n.name}`.toLowerCase().includes(q));
if(n){select(n.id);
if(innerWidth>850)elById[n.id].scrollIntoView({block:'nearest',inline:'nearest'})}}};
renderHighlight();
// Expose read-only test summary in DOM for validation, never a write interface.
document.body.dataset.nodeCount=data.length;
document.body.dataset.edgeCount=edges.length;
document.body.dataset.researchTotal=data.reduce((s,n)=>s+n.cost,0);
document.body.dataset.activeDays=data.reduce((s,n)=>s+n.days,0);
document.body.dataset.availableCount=data.filter(n=>n.status==='Available').length;

}
if(typeof module!=='undefined'&&module.exports) {
  module.exports={data,labs,apply,initial,render,glyph,ring,labPackage,rqBusy,requester};
  return;
}
rqInit();
apply(initial);
render();
document.getElementById('refresh').onclick=refresh;
refresh();
})();
