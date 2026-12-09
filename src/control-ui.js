'use strict';
(()=>{
const el=id=>document.getElementById(id);let current=null,voiceId=null,processing=false,rev=0;
const notice=t=>el('status').textContent=t;
function render(s){if(!s)return;current={...current,...s};const x=current;el('controlBadge').textContent=x.enabled?(x.running?'Running':'Enabled'):'Disabled';el('controlEnable').disabled=!x.supported||!x.emergencyHotkey||x.enabled||processing;el('controlEmergency').disabled=!x.enabled&&!x.running&&!processing&&!voiceId;el('controlRun').disabled=!x.enabled||x.running||processing||!!voiceId;el('controlSpeak').disabled=!x.enabled||x.running||processing;el('controlSpeak').textContent=voiceId?'■ Finish command':'● Speak command';el('controlPolicy').disabled=x.enabled||processing;el('controlReview').hidden=!x.pending;el('controlSteps').replaceChildren();for(const step of x.pending?.steps||[]){const li=document.createElement('li');li.textContent=step;el('controlSteps').append(li);}el('controlApprove').disabled=!x.enabled||processing||x.running;el('controlActivity').replaceChildren();for(const a of x.activity||[]){const p=document.createElement('p');p.className='control-result';p.textContent=(a.ok?'✓ ':'! ')+a.action+' — '+a.result;el('controlActivity').append(p);}if(!x.supported)el('controlHint').textContent='Computer Control is available on Windows only. Dictation remains available.';else if(!x.emergencyHotkey)el('controlHint').textContent='Emergency shortcut unavailable; restart after closing conflicting apps.';else if(!x.hotkey)el('controlHint').textContent='Voice shortcut unavailable; use the Speak command button.';}
const refresh=()=>api.controlState().then(render).catch(e=>notice(e.message));
async function action(fn){if(processing)return;processing=true;render(current);try{render(await fn());}catch(e){notice(e.message);}finally{processing=false;render(current);}}
el('controlEnable').onclick=()=>void action(()=>api.controlEnable(el('controlPolicy').value));el('controlEmergency').onclick=()=>{rev++;void api.controlStop().then(render).catch(e=>notice(e.message));if(voiceId)stop(true);voiceId=null;render(current);notice('Control stopped. Completed actions cannot be undone.');};
el('controlRun').onclick=()=>void action(()=>api.controlSubmit(el('controlText').value));el('controlApprove').onclick=()=>{if(current?.pending)void action(()=>api.controlApprove(current.pending.id));};
document.querySelectorAll('[data-command]').forEach(b=>b.onclick=()=>{el('controlText').value=b.dataset.command;});
async function speak(){
 if(voiceId){stop();return;}if(processing||recording||busy)return;
 if(!current?.enabled){await api.showDashboard();document.querySelector('[data-page="control"]').click();notice('Enable Computer Control for this session first.');return;}
 if(!el('quickConsent').checked){await api.showDashboard();document.querySelector('[data-page="settings"]').click();notice('Allow Groq speech for this session first.');return;}
 processing=true;const epoch=++rev;render(current);
 try{const id=await api.controlVoiceStart({allowCloud:true});if(epoch!==rev){await api.controlVoiceFinish({id,cancel:true}).catch(()=>{});return;}voiceId=id;processing=false;render(current);
 await record(false,async blob=>{const active=voiceId===id&&epoch===rev;voiceId=null;processing=true;render(current);try{if(!blob||!active){await api.controlVoiceFinish({id,cancel:true}).catch(()=>{});notice('Voice command cancelled.');return;}const result=await api.controlVoiceFinish({id,bytes:new Uint8Array(await blob.arrayBuffer()),mime:blob.type,language:el('quickLanguage').value});if(epoch!==rev)return;render(result);el('controlText').value=result.transcript||'';notice('Command processed. Check recent actions or review plan.');}catch(e){notice(e.message);}finally{processing=false;render(current);}});
 }catch(e){notice(e.message);voiceId=null;}finally{processing=false;render(current);}
}
el('controlSpeak').onclick=()=>void speak();api.onControlHotkey(()=>void speak());api.onControlState(render);api.onControlCancel(()=>{rev++;if(voiceId)stop(true);voiceId=null;render(current);notice('Computer control stopped.');});void refresh();
})();
