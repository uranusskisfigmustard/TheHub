(() => {
'use strict';

let scheduled=false;

function installStyles(){
  if(document.getElementById('wardenParticipantStyles'))return;
  const s=document.createElement('style');
  s.id='wardenParticipantStyles';
  s.textContent=`
    .warden-selected-crew{margin-top:10px;padding:9px 10px;border:1px solid #394239;background:rgba(37,49,34,.22)}
    .warden-selected-crew-label{color:#aaa79f;font-size:.66rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase;margin-bottom:6px}
    .warden-selected-crew-list{display:flex;gap:6px;flex-wrap:wrap}
    .warden-selected-crew-chip{display:inline-flex;align-items:center;padding:4px 7px;border:1px solid #66805b;border-radius:3px;background:rgba(48,66,43,.18);color:#dce8d2;font-size:.75rem;font-weight:800;letter-spacing:.035em}
    .warden-selected-crew-empty{color:#8f8c84;font-size:.75rem}
    @media(max-width:620px){.warden-selected-crew{padding:8px}.warden-selected-crew-chip{flex:1 1 auto;justify-content:center;min-width:0}}
  `;
  document.head.appendChild(s);
}

function participantsFromCard(card){
  const metas=[...card.querySelectorAll('.meta')];
  const line=metas.find(x=>/^participants\s*:/i.test(String(x.textContent||'').trim()));
  if(!line)return[];
  return String(line.textContent||'')
    .replace(/^participants\s*:\s*/i,'')
    .split(',')
    .map(x=>x.trim())
    .filter(Boolean);
}

// This is a pre-closeout correction, not a client-side payout override.
const sessionKey='mothership_hub_warden_session_v1';
async function participantRequest(params){
  const session=localStorage.getItem(sessionKey)||'';
  if(!session)throw new Error('Warden authentication required.');
  if(!window.HubWardenApi?.request)throw new Error('Warden service transport unavailable.');
  const result=await window.HubWardenApi.request('wardenparticipants',{session,...params});
  if(!result?.ok){
    const message=String(result?.error||result?.message||'Participant request failed.');
    throw new Error(/unknown.*action|unsupported.*action/i.test(message)
      ? 'Participant editing requires the updated private Contract Service deployment.' : message);
  }
  return result;
}

function addEditor(card,box){
  const resolve=card.querySelector('[data-r]');
  if(!resolve||box.querySelector('.warden-edit-crew'))return;
  const button=document.createElement('button');
  button.type='button';button.className='btn mini warden-edit-crew';
  button.style.marginTop='8px';button.textContent='EDIT PARTICIPANTS';
  button.title='Correct actual PCs before opening closeout.';
  box.appendChild(button);
  button.addEventListener('click',async()=>{
    const contract=String(card.querySelector('.meta')?.textContent||'').split('·')[0].trim();
    if(!contract)return;
    const wasDisabled=resolve.disabled;
    resolve.disabled=true;button.disabled=true;
    const panel=document.createElement('div');panel.className='warden-crew-editor';
    panel.style.marginTop='8px';panel.setAttribute('aria-live','polite');
    box.appendChild(panel);
    const note=document.createElement('div');note.className='small';note.textContent='Loading current participants…';panel.appendChild(note);
    const close=()=>{panel.remove();button.disabled=false;resolve.disabled=wasDisabled};
    try{
      const data=await participantRequest({mode:'read',contract});
      if(!card.isConnected)return;
      if(!Array.isArray(data.roster)||!Array.isArray(data.participants)||data.contractId!==contract)
        throw new Error('The roster response does not match this mission. Reload and try again.');
      const current=data.participants;
      note.textContent='Select only PCs who actually participated. Saving does not close the mission or post rewards.';
      const choices=document.createElement('div');choices.style.display='grid';choices.style.gap='5px';choices.style.margin='8px 0';
      const inputs=data.roster.map(name=>{
        const label=document.createElement('label');label.style.display='flex';label.style.alignItems='center';label.style.gap='8px';
        const check=document.createElement('input');check.type='checkbox';check.value=name;check.checked=current.includes(name);
        label.append(check,document.createTextNode(name));choices.appendChild(label);return check;
      });
      panel.appendChild(choices);
      const controls=document.createElement('div');controls.style.display='flex';controls.style.gap='8px';controls.style.flexWrap='wrap';
      const save=document.createElement('button');save.type='button';save.className='btn primary';save.textContent='SAVE PARTICIPANTS';
      const cancel=document.createElement('button');cancel.type='button';cancel.className='btn';cancel.textContent='CANCEL';
      controls.append(save,cancel);panel.appendChild(controls);
      const selected=()=>inputs.filter(x=>x.checked).map(x=>x.value);
      const update=()=>{const next=selected();save.disabled=!next.length||(next.length===current.length&&next.every(x=>current.includes(x)))};
      inputs.forEach(x=>x.addEventListener('change',update));update();
      cancel.addEventListener('click',close);
      save.addEventListener('click',async()=>{
        const next=selected();if(!next.length||!card.isConnected)return;
        save.disabled=true;cancel.disabled=true;inputs.forEach(x=>x.disabled=true);
        note.textContent='Saving corrected participants…';
        try{
          const result=await participantRequest({mode:'save',contract,expected:JSON.stringify(current),participants:JSON.stringify(next)});
          if(!Array.isArray(result.participants)||result.participants.length!==next.length||
             !next.every(x=>result.participants.includes(x)))throw new Error('Saved participant readback did not match the selection.');
          // All closeout scripts must initialize from the fresh owner record,
          // including the separate automatic between-session Stress flow.
          note.textContent='Participants saved. Reloading current contract records…';
          window.location.reload();
        }catch(error){
          note.textContent=String(error.message||error)+' Reload the console to verify the recorded roster before resolving this mission.';
          cancel.textContent='RELOAD';cancel.disabled=false;
          cancel.addEventListener('click',e=>{e.stopImmediatePropagation();window.location.reload()},{capture:true,once:true});
        }
      });
    }catch(error){
      note.textContent=String(error.message||error);
      const cancel=document.createElement('button');cancel.type='button';cancel.className='btn';cancel.textContent='CLOSE';
      cancel.addEventListener('click',close);panel.appendChild(cancel);
    }
  });
}

function decorate(card){
  const participants=participantsFromCard(card);
  let box=card.querySelector('.warden-selected-crew');
  if(!box){
    box=document.createElement('div');
    box.className='warden-selected-crew';
    const metas=[...card.querySelectorAll('.meta')];
    const participantMeta=metas.find(x=>/^participants\s*:/i.test(String(x.textContent||'').trim()));
    const anchor=participantMeta||metas[metas.length-1]||card.querySelector('.title');
    if(anchor)anchor.insertAdjacentElement('afterend',box);else card.prepend(box);
  }
  const signature=participants.join('|');
  if(box.dataset.participants===signature){addEditor(card,box);return;}
  box.dataset.participants=signature;
  box.innerHTML='<div class="warden-selected-crew-label">SELECTED CREW</div>'+
    (participants.length
      ? '<div class="warden-selected-crew-list">'+participants.map(name=>`<span class="warden-selected-crew-chip"></span>`).join('')+'</div>'
      : '<div class="warden-selected-crew-empty">No participating character recorded.</div>');
  [...box.querySelectorAll('.warden-selected-crew-chip')].forEach((chip,i)=>{chip.textContent=participants[i]||''});
  addEditor(card,box);
}

function run(){
  installStyles();
  document.querySelectorAll('#cards article.card').forEach(decorate);
}
function schedule(){if(scheduled)return;scheduled=true;setTimeout(()=>{scheduled=false;run()},60)}

installStyles();run();
const cards=document.getElementById('cards');
if(cards)new MutationObserver(schedule).observe(cards,{childList:true,subtree:true});
document.addEventListener('click',e=>{if(e.target.closest('#refresh'))setTimeout(schedule,350)},true);
setTimeout(schedule,450);
setTimeout(schedule,1200);
})();
