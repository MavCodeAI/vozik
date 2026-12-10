'use strict';
const bars=[...document.querySelectorAll('.wave i')],island=document.querySelector('.island'),state=document.getElementById('state');let started=Date.now();
const label={listening:'Listening — microphone active',paused:'Paused · mic on',processing:'Processing…',thinking:'Thinking…',speaking:'Speaking',done:'Ready',inserted:'Paste sent',error:'Review result'};
function phase(p){island.dataset.phase=p==='inserted'?'done':p;state.textContent=VozikLocale.t(label[p]||'');document.getElementById('done').setAttribute('aria-label',VozikLocale.t(p==='speaking'?'Interrupt response':'Finish recording'));}
window.meter.onLevel(levels=>bars.forEach((bar,i)=>bar.style.transform='scaleY('+Math.max(.12,Math.min(1,levels[i]??0))+')'));
window.meter.onStarted(t=>{started=t;document.getElementById('clock').textContent='0:00';phase('listening');});
window.meter.onPhase(phase);window.meter.onPaused(paused=>phase(paused?'paused':'listening'));
setInterval(()=>{const n=Math.max(0,Math.floor((Date.now()-started)/1000));document.getElementById('clock').textContent=Math.floor(n/60)+':'+String(n%60).padStart(2,'0');},250);
for(const [id,action] of [['cancel','cancel'],['done','stop'],['dashboard','preview'],['openApp','dashboard']])document.getElementById(id).onclick=()=>void window.meter.action(action).catch(()=>{});

window.meter.onPreview(p=>{document.getElementById('preview').hidden=!p.open;document.getElementById('previewText').textContent=p.open?(p.text||VozikLocale.t('No text yet.')):' ';});

window.meter.onLocale(l=>{VozikLocale.apply(document,l);phase(island.dataset.phase);});
