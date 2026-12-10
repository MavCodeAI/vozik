'use strict';
(function(root){
 const constraints=Object.freeze({audio:Object.freeze({echoCancellation:true,noiseSuppression:true,autoGainControl:true}),video:false});
 function microphone(){return navigator.mediaDevices.getUserMedia(constraints);}
 class TurnDetector{
  constructor({threshold=.008,silence=1000,idle=10000,limit=30000,now=Date.now}={}){Object.assign(this,{threshold,silence,idle,limit,now});this.start=now();this.last=this.start;this.heard=false;}
  update(level){const t=this.now();if(Number.isFinite(level)&&level>=this.threshold){this.heard=true;this.last=t;}if(t-this.start>=this.limit)return this.heard?'finish':'cancel';if(this.heard&&t-this.last>=this.silence)return 'finish';if(!this.heard&&t-this.start>=this.idle)return 'cancel';return null;}
 }
 const api={microphone,TurnDetector};if(typeof module==='object')module.exports=api;else root.VozikVoice=api;
})(typeof globalThis==='object'?globalThis:this);
