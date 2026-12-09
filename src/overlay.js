'use strict';
const bars=[...document.querySelectorAll('.wave i')];window.meter.onLevel(levels=>{bars.forEach((bar,i)=>{bar.style.transform=`scaleY(${Math.max(.12,Math.min(1,levels[i]??0))})`;});});
