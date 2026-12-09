'use strict';
const bars=[...document.querySelectorAll('.wave i')];window.meter.onLevel(levels=>bars.forEach((bar,i)=>bar.style.transform='scaleY('+Math.max(.12,Math.min(1,levels[i]??0))+')'));let started=Date.now();window.meter.onStarted(t=>{started=t;document.getElementById('clock').textContent='0:00';});setInterval(()=>{const n=Math.max(0,Math.floor((Date.now()-started)/1000));document.getElementById('clock').textContent=Math.floor(n/60)+':'+String(n%60).padStart(2,'0');},250);for(const [id,action] of [['cancel','cancel'],['done','stop'],['dashboard','dashboard']])document.getElementById(id).onclick=()=>void window.meter.action(action).catch(()=>{});

window.meter.onPaused(paused=>{document.querySelector('.live').textContent=paused?'Paused':'Listening';});
