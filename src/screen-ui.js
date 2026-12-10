'use strict';
(()=>{
const $=id=>document.getElementById(id);let id=null,url=null,rev=0,busy=false;
function cleanup(){if(url)URL.revokeObjectURL(url);url=null;id=null;$('screenImage').removeAttribute('src');$('screenPanel').hidden=true;}
async function clear(){rev++;cleanup();await api.screenClear().catch(()=>{});}
$('screenPreview').onclick=async()=>{if(busy)return;await clear();const token=rev;busy=true;$('screenPreview').disabled=true;try{const r=await api.screenPreview();if(token!==rev){await api.screenClear();return;}id=r.id;url=URL.createObjectURL(new Blob([r.bytes],{type:'image/jpeg'}));$('screenImage').src=url;$('screenPanel').hidden=false;$('screenResult').textContent=VozikLocale.t('Preview locally captured. Nothing sent.');}catch(e){$('screenResult').textContent=VozikLocale.t(e.message);}finally{busy=false;$('screenPreview').disabled=false;}};
$('screenSend').onclick=async()=>{if(busy||!id)return;busy=true;const token=rev;$('screenSend').disabled=true;try{const text=await api.screenAnalyze({id,question:$('screenQuestion').value,allowCloud:true});if(token===rev)$('screenResult').textContent=text;}catch(e){if(token===rev)$('screenResult').textContent=VozikLocale.t(e.message);}finally{cleanup();busy=false;$('screenSend').disabled=false;}};
$('screenDiscard').onclick=()=>void clear();$('screenDetails').ontoggle=()=>{if(!$('screenDetails').open)void clear();};document.querySelectorAll('.nav').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.page!=='home')void clear();}));
})();
