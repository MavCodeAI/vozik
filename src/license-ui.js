'use strict';
(()=>{
const $=id=>document.getElementById(id),say=t=>$('licenseStatus').textContent=VozikLocale.t(t);
function render(s){$('licensePanel').hidden=!s.configured;if(!s.configured)return;$('licenseDevice').value=s.device;say(s.active?s.plan+' · '+(s.leaseUntil?VozikLocale.t('Renew by')+' '+new Date(s.leaseUntil).toLocaleDateString():s.expires?new Date(s.expires).toLocaleDateString():'Version '+s.major):s.error||'No active license.');}
$('copyDevice').onclick=()=>api.copy($('licenseDevice').value).then(()=>say('Copied')).catch(e=>say(e.message));
$('activateLicense').onclick=async()=>{const b=$('activateLicense');b.disabled=true;try{const s=await api.licenseActivate($('licenseToken').value);$('licenseToken').value='';render(s);say('License activated.');}catch(e){say(e.message);}finally{b.disabled=false;}};
api.licenseState().then(render).catch(e=>say(e.message));
})();
