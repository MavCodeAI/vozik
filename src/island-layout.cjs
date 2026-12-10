'use strict';
const WIDTH=244,HEIGHT=54;
function position(area,preferred,width=WIDTH,height=HEIGHT){const x=preferred&&Number.isFinite(preferred.x)?preferred.x:Math.round(area.x+(area.width-width)/2);const y=preferred&&Number.isFinite(preferred.y)?preferred.y:area.y+area.height-height-24;return {x:Math.round(Math.max(area.x,Math.min(x,area.x+area.width-width))),y:Math.round(Math.max(area.y,Math.min(y,area.y+area.height-height)))};}
module.exports={WIDTH,HEIGHT,position};
