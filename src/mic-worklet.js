'use strict';
class VoizyMic extends AudioWorkletProcessor {
 constructor(){super();this.frame=new Float32Array(Math.round(sampleRate/10));this.offset=0;this.port.onmessage=e=>{if(e.data==='flush'){if(this.offset){const tail=this.frame.slice(0,this.offset);this.port.postMessage(tail,[tail.buffer]);this.offset=0;}this.port.postMessage('flushed');this.finished=true;}};}
 process(inputs){if(this.finished)return true;const channel=inputs[0]?.[0];if(channel)for(const sample of channel){this.frame[this.offset++]=sample;if(this.offset===this.frame.length){const frame=this.frame;this.port.postMessage(frame,[frame.buffer]);this.frame=new Float32Array(Math.round(sampleRate/10));this.offset=0;}}return true;}
}
registerProcessor('voizy-mic',VoizyMic);
