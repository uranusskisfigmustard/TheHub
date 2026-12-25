// No network, credentials, browser or production state.
const assert = require('node:assert/strict');
const {data,labs,apply,initial,render,glyph,ring}=require('../research.js');
const node=id=>data.find(n=>n.id===id);
const sum=field=>data.reduce((s,n)=>s+n[field],0);
const projects=ids=>ids.map(id=>({id,state:'Completed',days:node(id).days}));
const all=Object.keys(labs);
assert.equal(new Set(data.map(n=>n.id)).size,49);
assert.deepEqual([1,2,3,4].map(i=>data.filter(n=>n.tier===i).length),[9,15,15,10]);
assert.equal(data.flatMap(n=>n.pre).length,84);
assert.equal(sum('cost'),1708400);
assert.equal(sum('unit'),854200);
assert.equal(sum('days'),855);
assert.equal(all.length,8);
assert.equal(Object.values(labs).reduce((s,l)=>s+l.price,0),147000);
assert.equal(Object.values(labs).reduce((s,l)=>s+l.days,0),65);
apply(initial);
assert.deepEqual(data.filter(n=>n.status==='Available').map(n=>n.id),['B01','B02','B03']);
assert.match(glyph(node('M01')),/#55565b.*corner/);
assert.match(glyph(node('B01')),/#a3a4a8/);
assert.match(ring(labs.LAB08.disc),/#D64C4C.*#399D68.*#4386D9/);
const fixture=(ids,access=[all])=>({...initial,free:[],access,projects:projects(ids)});
for (const n of data) {
  assert.ok(n.pre.every(id=>node(id).tier===n.tier-1));
  assert.ok(n.labs.every(l=>labs[l]));
  assert.equal(n.disc.length,Math.min(n.tier,3));
  const prior=data.filter(x=>x.tier<n.tier).map(x=>x.id);
  apply(fixture(prior,[n.labs]));
  assert.equal(n.status,'Available');
  for(const id of n.pre){
    apply(fixture(prior.filter(p=>p!==id)));
    assert.equal(n.status,'Locked');
  }
  for(const id of n.labs){
    apply(fixture(prior,[all.filter(l=>l!==id)]));
    assert.equal(n.status,'Locked');
  }
  if(n.labs.length>1){
    apply(fixture(prior,n.labs.map(x=>[x])));
    assert.equal(n.status,'Locked');
  }
}
class Element {
  constructor(){this.children=[];this.value='';this.dataset={};this.style={setProperty:(k,v)=>this.style[k]=v};
    this.flags={};this.classList={toggle:(k,v)=>this.flags[k]=v,remove:k=>delete this.flags[k],add:k=>this.flags[k]=true};}
  append(x){this.children.push(x)}
  replaceChildren(){this.children=[]}
  setAttribute(k,v){this[k]=v}
  addEventListener(k,fn){this[k]=fn}
  querySelector(){return new Element()}
  querySelectorAll(){return []}
  scrollIntoView(){this.scrolled=true}
}
const elements={};
const el=id=>elements[id]??=new Element();
global.document={getElementById:el,createElement:()=>new Element(),createElementNS:()=>new Element(),body:new Element()};
for(const width of [1280,390,320]){
  global.innerWidth=width;
  apply(initial);render();
  const buttons=el('tree').children.filter(x=>x.className==='tech');
  assert.equal(buttons.length,49);
  assert.equal(el('tree').children.find(x=>x.class==='edges').children.length,84);
  const cards=el('labGrid').children;
  assert.equal(cards.length,8);
  assert.deepEqual(cards.map(c=>c.innerHTML.includes('class="lab-check"')),
    [true,true,false,false,false,false,false,false]);
  assert.match(cards[4].innerHTML,/Still needed · Materials Laboratory<\/p>/);
  assert.doesNotMatch(cards[2].innerHTML,/Still needed/);
  for(const btn of buttons){
    const n=node(btn.id.slice(5));
    assert(n.x+236<=1200&&n.y+62<=1290);
    btn.click();
    assert.equal((el('details').innerHTML.match(/class="lab-check"/g)||[]).length,
      n.labs.filter(id=>labs[id].access).length);
    for(const t of [n.effect,n.name,n.days+'',n.cost.toLocaleString('en-US')+'cr',n.unit.toLocaleString('en-US')+'cr',...n.pre.map(p=>node(p).name),...n.labs.map(l=>labs[l].name)])assert(el('details').innerHTML.includes(t));
  }
  assert.equal(!!el('details').scrolled,width<=850);
  assert.ok(buttons.find(x=>x.id==='node-II05').flags.related);
  el('search').value='X10';el('search').oninput();
  assert.equal(buttons.filter(x=>x.flags.match).length,1);
  el('labTab').onclick();assert(el('treeView').flags.hide);
  el('treeTab').onclick();assert(!el('treeView').flags.hide);
}
// Fee status never determines a lab check. Revocation must remove it on refresh.
apply(fixture([], [all]));render();
assert(el('labGrid').children.every(c=>c.innerHTML.includes('class="lab-check"')&&!c.innerHTML.includes('No-fee')));
apply(fixture([], []));render();
assert(el('labGrid').children.every(c=>!c.innerHTML.includes('class="lab-check"')));
apply({...initial,projects:[{id:'B01',state:'Paused',days:2}]});render();
const b=el('tree').children.find(x=>x.id==='node-B01');
assert.match(b.innerHTML,/#ff771c.*meter.*40%/);b.click();assert.match(el('details').innerHTML,/Paused/);
assert.throws(()=>apply({...initial,private:true}));
assert.throws(()=>apply(fixture(['X01'])));
assert.throws(()=>apply(fixture(['B01','B01'])));
apply({...fixture(data.map(n=>n.id)),revision:100});render();
assert(data.every(n=>n.status==='Completed'&&glyph(n).includes('#ffdf38')&&glyph(n).includes('corner')));
assert.throws(()=>apply(initial));
console.log('PASS research catalog, eligibility, progress, rendering branches, selection, search and feed guards');
