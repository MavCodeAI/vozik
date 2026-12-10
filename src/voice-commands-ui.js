'use strict';
(()=>{
const $=id=>document.getElementById(id),fields={stop:'voiceStop',cancel:'voiceCancel',pause:'voicePause',resume:'voiceResume'};let busy=false;
function render(s){$('voiceCommandsEnabled').checked=s.enabled;for(const [action,id] of Object.entries(fields))$(id).value=s[action];$('voiceCommandFields').hidden=!s.enabled;}
const say=t=>$('voiceCommandStatus').textContent=VozikLocale.t(t);
$('voiceCommandsEnabled').onchange=()=>{$('voiceCommandFields').hidden=!$('voiceCommandsEnabled').checked;};
$('saveVoiceCommands').onclick=async()=>{if(busy)return;busy=true;$('saveVoiceCommands').disabled=true;try{const p={enabled:$('voiceCommandsEnabled').checked};for(const [action,id] of Object.entries(fields))p[action]=$(id).value;render(await window.voizy.saveCommands(p));say('Voice commands saved.');}catch(e){say(e.message);}finally{busy=false;$('saveVoiceCommands').disabled=false;}};
window.voizy.commandsState().then(render).catch(e=>say(e.message));
})();
