(() => {
'use strict';

const raw=`B01|Adaptive Dressing|5|500||medical|Stops continuing external Bleeding when properly applied; no Health restoration or Wound removal. Single-use.
B02|Metabolic Reserve|7|600||medical|Ignores Disadvantage caused solely by ordinary physical exhaustion for 30 minutes. Does not replace sleep or recovery. One exhaustion-suppression course per character per mission across B02 and BS03.
B03|Biological Assay Kit|5|2400||scan|Distinguishes living, dormant and dead collected tissue where the underlying biology is understood.
M01|Reactive Polymer Patch|3|300||shield|Automatically seals one small puncture in compatible sealed equipment. Single-use; does not restore AP or cancel damage.
M02|Impact Lining|5|5000||shield|Halves damage from the first qualifying noncombat fall or collision per mission while worn, rounding up. No AP or weapon protection; does not stack with equivalent protection.
M03|Adaptive Grip|5|3000||tool|Advantage on Checks primarily about maintaining a secure grip; glove or tool attachment. No broad Strength increase.
E01|Multispectral Lens|5|2400||scan|Shows selected studied chemical, biological or material traces normally invisible to ordinary sight. Compatible eyewear required.
E02|Signal Isolation Module|3|3000||signal|Advantage when distinguishing a known electronic or acoustic signal from ordinary interference. No jamming or encryption bypass.
E03|Motor Feedback Band|7|8000||chip|Advantage when involuntary hand movement is the actual difficulty in exceptionally steady-hand work. Excludes combat and general technical bonuses.
BM01|Regenerative Scaffold|14|8000|B01 M01|medical|Single supervised treatment: Advantage on an appropriate medical Check for a stabilized irregular soft-tissue Wound. No Wound removal or accelerated recovery.
BM02|Myofiber Assist Harness|14|20000|B02 M03|tool|Powered external assistance grants Advantage on sustained lifting or carrying Checks. No attack bonus, flat Stat increase or added personal capacity.
BM03|Selective Filtration Cartridge|7|800|B01 M01|shield|Advantage on a related Body Save against one configured airborne contaminant using a compatible intact respirator. Severe exposure saturates it. No oxygen or vacuum protection.
BM04|Adaptive Rehabilitation Brace|7|3000|B01 M03|medical|Supports an injured joint or limb for safe light use where instability is the difficulty. Does not bypass recovery, pain or heavy-load limitations.
BM05|Biochemical Exposure Film|7|100|B03 M01|scan|Disposable strip changes color on contact with one studied chemical or biological marker. Warning only, no protection or unknown identification.
BE01|Biosignal Monitor|10|6000|B03 E02|pulse|Paired wearable and receiver monitor vital trends and critical status of a consenting subject within 100m under normal conditions. No precise diagnosis or location.
BE02|Neural Sensory Bridge|14|70000|B03 E03|chip|Grade 4 implant, 1 slot, Standard recovery. Translates one compatible external sensor feed into tactile cues, hands and eyes free. Clinical fitting required. No additional Actions.
BE03|Memory Indexer|7|4000|B03 E03|data|Wearable indexes deliberate recordings by tagged context. Retrieves recorded detail only, not unrecorded memories, Skills or Sanity bonuses.
BE04|Sensory Translator|14|10000|B03 E01|signal|Converts one studied nonhuman visible or near-visible signaling pattern into readable cues. Does not automatically translate language or intent.
BE05|Fatigue Warning Band|7|1500|B02 E02|pulse|Alerts wearer to a measured dangerous fatigue threshold. No bonus or exhaustion removal.
ME01|Configurable Tool|7|1000|M03 E02|tool|Powered tool switches between three predefined compatible tool heads; ordinary tool functionality, not universal repair.
ME02|Structural Resonance Imager|10|6000|M02 E02|scan|Detects local hidden voids, cracks or vibration anomalies in accessible material. Interpretation requires evidence and appropriate competence.
ME03|Active Thermal Lining|10|6000|M02 E02|shield|Powered insert grants Advantage on Body Saves against rated ambient heat or cold. Not fire, vacuum or radiation protection.
ME04|Seal Integrity Monitor|7|1600|M01 E02|signal|Continuously warns of developing pressure leaks in instrumented seals and reports rough location. Does not repair.
ME05|Spectral Hazard Mapper|10|8000|M03 E01|scan|Maps one studied material or chemical signature across visible surfaces. No through-wall detection or unknown identification.
BS01|Regenerative Matrix|28|24000|BM01 BE01|medical|Supervised treatment advances one eligible stabilized soft-tissue Wound recovery stage after three full safe rest days. Once per Wound. Do not count the same rest twice. No direct Health restoration or unrelated treatment.
BS02|Motor Synchronization Interface|21|80000|BM02 BE02|chip|Grade 4 Bridge upgrade, no additional slots, Major recovery. Once per scene, Advantage on a Speed Check to regain balance, catch a perceived falling object or evade a visible mechanical hazard. No extra Actions or combat bonus.
BS03|Metabolic Regulation Pack|14|2000|BM02 BE05|medical|Suppresses Disadvantage from ordinary physical exhaustion for up to two hours; exhaustion returns afterward. One suppression course across B02 and BS03 per character per mission; no sleep or injury recovery.
BS04|Automated Stabilization Harness|14|16000|BM04 BE01|medical|Automatically applies one preloaded Adaptive Dressing to accessible compatible external Bleeding. No Health or immediate Death Save protection. Manual reload; first dressing included.
BS05|Biochemical Diagnostic Array|21|16000|BM05 BE04|scan|Identifies a sampled known marker from a validated library and estimates low, moderate or severe concentration. Unknowns remain unidentified.
AE01|Self-Sealing Suit System|14|10000|BM03 ME04|shield|Compatible suit upgrade detects and seals up to three small punctures. Three initial seal charges included. No AP restoration, major breach repair or damage negation.
AE02|Environmental Adaptation Suit|21|16000|BM03 ME03|shield|Compatible insert grants Advantage on relevant Body Saves against one configured airborne contaminant and one ambient extreme within ratings. Initial filter included. No oxygen, vacuum, fire or radiation protection.
AE03|Active Impact Frame|21|36000|BM04 ME02|shield|Powered heavy external frame halves noncombat falling, collision and structural crushing Damage, rounding up. No stacking with equivalent protection; armor unchanged.
AE04|Powered Rescue Frame|21|50000|BM02 ME01|tool|Portable powered lifting frame with suitable footing and anchors moves casualties or heavy equipment beyond ordinary unaided capability. Advantage only where it addresses uncertainty. No unlimited lift or extra Actions.
AE05|Contamination Isolation Kit|14|1200|BM05 ME05|shield|Disposable batch locates and encapsulates one validated surface contaminant on compatible equipment for sealed removal. No neutralization, internal or person treatment.
II01|Shared Perception Hub|14|10000|BE02 ME05|signal|Existing Neural Sensory Bridge switches among three paired compatible feeds, one active at a time. Sensors separate; links and consent required. No additional Actions.
II02|Spatial Reference System|21|24000|BE03 ME02|scan|Deployable anchors and indexed records grant Advantage on Sanity Saves solely against spatial or temporal disorientation when reliable external comparison exists.
II03|Predictive Hazard Monitor|14|10000|BE05 ME02|pulse|Warns of collapse or mechanical failure when a valid measurable precursor exists. Not precognition or a guarantee.
II04|Field Triage Network|14|12000|BE01 ME04|pulse|Base station monitors up to six paired consenting wearers and instrumented suits within 100m normally. Vital and seal warnings, rough direction; wearer kits and seal modules separate.
II05|Remote Tactile Manipulator|21|40000|BE02 ME01|tool|Operate one compatible remote camera and tactile tool using an installed Bridge, normally within 100m. No extra Action, automatic Skill or security bypass.
X01|Tissue Reconstruction|56|300000|BS01 II05|medical|Specialist treatment reconstructs one otherwise irreparable localized tissue injury where supporting anatomy remains, over 14 days supervised recovery. No resurrection, entire missing organ or limb replacement, unrelated Wound cure or automatic Health restoration.
X02|Critical Care Cocoon|28|90000|BS04 II04|medical|Portable medical enclosure sustains a stabilized patient with monitored life support for up to 12 hours during transport. Does not cancel Death Saves or reverse terminal injuries.
X03|Adaptive Exosuit|42|180000|BS02 AE03 AE04|tool|Powered external frame grants Advantage for lifting, bracing, moving heavy obstacles and balance under load. Halves qualifying noncombat impact Damage. No combat or Stat increase; no implant required.
X04|Self-Restoring Armor System|35|70000|AE01 II03|shield|Compatible external armor mod restores 1 lost AP after 30 minutes of uninterrupted post-encounter repair and one charge. Three charges included; no AP beyond original rating or repair of destroyed armor.
X05|Emergency Pressure Cocoon|28|36000|AE01 II04|shield|Intact emergency envelope deploys on sudden depressurization, granting one minute of pressure and breathable air for escape. No AP or other environmental protection. One pack included. No simultaneous activation with a Pressure Reserve Bladder. Professional repack required after use.
X06|Closed-Loop Expedition System|35|24000|BS03 AE02 II04|shield|Compatible suit life-support upgrade quadruples rated breathing duration while intact and powered; 48 hours normal or 16 stressful on a 12/4-hour supply. One cartridge included; no stacking or oxygen from nothing.
X07|Cognitive Anchor Implant|42|150000|BS02 II02|chip|Grade 5 Bridge upgrade, +1 slot, Major recovery. Once per mission, Advantage on a qualifying Sanity Save against contradictory sensory memory or spatial/temporal disorientation, with a validated independent reference. No general horror immunity. Cannot stack with II02.
X08|Distributed Sensor Awareness|42|120000|BS02 II01|chip|Grade 5 Bridge upgrade, +1 slot, Major recovery. Passive awareness of a second compatible paired feed and detectable configured warnings. One task or Action at a time.
X09|Anomaly Mapping Array|49|130000|BS05 AE05 II02|scan|Compares readings and reference records to map measurable anomalous boundaries. Advantage on a relevant scientific Check to characterize a measured boundary; no guaranteed explanation or safe passage.
X10|Remote Rescue System|35|90000|AE04 II05 BS04|tool|Ground or anchored remote rescue platform with tactile control, rated lifting and one dressing. Installed Bridge for operator; normal 100m link. Uses operator Actions and Skills; no autonomous rescue or combat.`;
const labData=[['LAB01','Basic Research Laboratory',5000,3,[],[], 'Shared research preparation and sample analysis.'],
  ['LAB02','Biological Laboratory',12000,7,['LAB01'],['B'],'Biological foundational research.'],
  ['LAB03','Materials Laboratory',10000,5,['LAB01'],['M'],'Materials foundational research.'],
  ['LAB04','Electronics Laboratory',10000,5,['LAB01'],['E'],'Electronics foundational research.'],
  ['LAB05','Biomaterials Laboratory',15000,7,['LAB02','LAB03'],['B','M'],'Biomaterials research; contributes to two advanced branches.'],
  ['LAB06','Bioelectronics Laboratory',20000,10,['LAB02','LAB04'],['B','E'],'Bioelectronics research; contributes to two advanced branches.'],
  ['LAB07','Electromechanical Laboratory',15000,7,['LAB03','LAB04'],['M','E'],'Electromechanical research; contributes to two advanced branches.'],
  ['LAB08','Experimental Research Laboratory',60000,21,['LAB05','LAB06','LAB07'],['B','M','E'],'Experimental research across all disciplines.']];
const labs=Object.fromEntries(labData.map(([id,name,price,days,pre,disc,desc])=>[id,{id,name,price,days,pre,disc,desc,access:false}]));
const colors={B:'#D64C4C',M:'#399D68',E:'#4386D9'},prefixLabs={B:['LAB01','LAB02'],M:['LAB01','LAB03'],E:['LAB01','LAB04'],BM:['LAB05'],BE:['LAB06'],ME:['LAB07'],BS:['LAB05','LAB06'],AE:['LAB05','LAB07'],II:['LAB06','LAB07'],X:['LAB08']};
const groups={B:'Biological',M:'Materials',E:'Electronics',BM:'Biomaterials',BE:'Bioelectronics',ME:'Electromechanical',BS:'Biomedical systems',AE:'Adaptive equipment',II:'Integrated instrumentation',X:'Experimental'};
const data=raw.split('\n').map(line=>{const [id,name,d,c,pre,icon,effect]=line.split('|'),prefix=id.replace(/\d/g,''),tier=prefix==='X'?4:prefix.length===1?1:['BM','BE','ME'].includes(prefix)?2:3,disc=tier>=3?['B','M','E']:prefix.split('');
const req=prefixLabs[prefix];
return {id,name,days:+d,cost:+c,unit:+c/2,pre:pre?pre.split(' '):[],icon,effect,prefix,tier,disc,labs:req,status:'Locked',progress:0};});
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
async function refresh() {
  const button=document.getElementById('refresh'),label=document.getElementById('sync');
  if(button.disabled)return;
  button.disabled=true;
  label.textContent=live?'Refreshing…':'25 Dec 2026 snapshot · checking for updates';
  try {
    const feed=await window.HubApi.requestOnce('researchfeed',{},{timeoutMs:15000});
    apply(feed);
    live=true;
    render();
    label.textContent='Synced · '+new Date().toLocaleTimeString();
  } catch(e) {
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
panel.querySelector('#closeDetail').onclick=()=>{selected=null;
panel.classList.add('empty');
elById[id].focus();
panel.innerHTML='<div class="detailbody"><h2 style="font-size:17px">Select a technology</h2><p class="muted">Click a node to inspect its requirements.</p></div>';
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
  module.exports={data,labs,apply,initial,render,glyph,ring};
  return;
}
apply(initial);
render();
document.getElementById('refresh').onclick=refresh;
refresh();
})();
