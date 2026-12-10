'use strict';
(function(root){
 const constraints=Object.freeze({audio:Object.freeze({echoCancellation:true,noiseSuppression:true,autoGainControl:true}),video:false});
 class CaptureCoordinator{
  constructor(acquire){this.acquire=acquire;this.active=null;}
  begin(kind){if(this.active)throw Error('Finish the active voice session first.');const token={kind,cancelled:false,stream:null};this.active=token;return token;}
  check(token){if(this.active!==token||token.cancelled)throw Error('Recording cancelled.');}
  async open(token){this.check(token);const stream=await this.acquire();if(this.active!==token||token.cancelled){stream.getTracks().forEach(t=>t.stop());throw Error('Recording cancelled.');}token.stream=stream;return stream;}
  cancel(){if(this.active)this.active.cancelled=true;}
  end(token){if(this.active!==token)return false;token.stream?.getTracks().forEach(t=>t.stop());this.active=null;return true;}
 }
 const capture=new CaptureCoordinator(()=>navigator.mediaDevices.getUserMedia(constraints));

 class TurnDetector{
  constructor({threshold=.008,silence=1000,idle=10000,limit=30000,now=Date.now}={}){Object.assign(this,{threshold,silence,idle,limit,now});this.start=now();this.last=this.start;this.heard=false;}
  update(level){const t=this.now();if(Number.isFinite(level)&&level>=this.threshold){this.heard=true;this.last=t;}if(t-this.start>=this.limit)return this.heard?'finish':'cancel';if(this.heard&&t-this.last>=this.silence)return 'finish';if(!this.heard&&t-this.start>=this.idle)return 'cancel';return null;}
 }
 const api={capture,CaptureCoordinator,TurnDetector};if(typeof module==='object')module.exports=api;else root.VozikVoice=api;
})(typeof globalThis==='object'?globalThis:this);
