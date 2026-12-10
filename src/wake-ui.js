'use strict';
(()=>{
const $=id=>document.getElementById(id);let id=null,rev=0,deadline=0,timer=null;window.wakeActive=false;
const say=t=>$('wakeStatus').textContent=VozikLocale.t(t);
async function end(){const old=id;id=null;rev++;window.wakeActive=false;clearTimeout(timer);if(recording)stop(true);$('wakeToggle').textContent=VozikLocale.t('Listen for Hey Vozik');if(old)await api.wakeStop(old).catch(()=>{});}
async function listen(token){if(token!==rev||!id)return;if(Date.now()>=deadline){await end();say('Wake listener ended.');return;}await record(false,async blob=>{if(token!==rev||!id)return;if(!blob||!blob.size){if(Date.now()<deadline)setTimeout(()=>void listen(token),200);else await end();return;}try{const r=await api.wakeTurn({id,bytes:new Uint8Array(await blob.arrayBuffer()),mime:blob.type});if(token!==rev)return;if(r.matched){await end();say('Wake phrase recognized.');document.querySelector('[data-page="home"]').click();$('homeTalk').click();}else if(r.ended){await end();say('Wake listener ended.');}else setTimeout(()=>void listen(token),200);}catch(e){await end();say(e.message);}},true,()=>token===rev&&!!id);}
$('wakeToggle').onclick=async()=>{if(window.wakeActive){await end();say('Wake listener stopped.');return;}if(recording||busy||window.talkActive)return;window.wakeActive=true;const token=++rev;try{const next=await api.wakeStart({localConsent:true});if(token!==rev){await api.wakeStop(next);return;}id=next;deadline=Date.now()+60000;timer=setTimeout(()=>{void end();say('Wake listener ended.');},60000);$('wakeToggle').textContent=VozikLocale.t('Stop wake listener');say('Listening locally for Hey Vozik…');void listen(token);}catch(e){await end();say(e.message);}};
api.onWakeStopped(()=>{if(window.wakeActive){void end();say('Wake listener stopped.');}});
})();
