'use strict';
// Loaded after renderer.js. Stream audio on a dedicated AudioWorklet; bounded IPC queue.
window.rtRun=null;
async function startRealtime(fromShortcut){
 if(recording||busy||window.talkActive||window.wakeActive||window.controlActive)return;const epoch=++captureEpoch;recording=true;controls();let mic,ctx,id;
 try{
  if(!fromShortcut)await api.clearTarget();const p=config('asr');p.allowCloud=$('liveConsent').checked;$('liveConsent').checked=false;p.language=$('language').value;
  // Acquire mic before starting billable stream; require direct 24 kHz context, no hidden resampling.
  mic=await VozikVoice.microphone();if(epoch!==captureEpoch)throw Error('Recording cancelled.');ctx=new AudioContext({sampleRate:24000});if(ctx.sampleRate!==24000)throw Error('24 kHz audio context unavailable');await ctx.audioWorklet.addModule('mic-worklet.js');await ctx.resume();
  if(epoch!==captureEpoch)throw Error('Recording cancelled.');id=await api.realtimeStart({config:p,insert:fromShortcut});if(epoch!==captureEpoch)throw Error('Recording cancelled.');
  const source=ctx.createMediaStreamSource(mic),worklet=new AudioWorkletNode(ctx,'voizy-mic'),mute=ctx.createGain();mute.gain.value=0;
  const r={id,ctx,mic,source,worklet,mute,queue:Promise.resolve(),pending:0,stopping:false,failed:false,ms:0,quiet:0,spoken:false,closed:false};window.rtRun=r;stream=mic;
  worklet.port.onmessage=e=>{if(e.data==='flushed'){r.flushDone?.();return;}if((r.stopping&&!r.flushing)||r.failed||r.closed)return;const samples=e.data;if(!(samples instanceof Float32Array))return;const level=VoizyPCM.rms(samples),ms=samples.length/24;r.ms+=ms;if(level>=.008){r.spoken=true;r.quiet=0;}else r.quiet+=ms;
   if(r.pending>=12){r.failed=true;status('Audio queue overloaded. Stream stopped; review partial transcript.');void stopRealtime(true);return;}
   const bytes=new Uint8Array(samples.length*2),view=new DataView(bytes.buffer);for(let i=0;i<samples.length;i++){const x=Math.max(-1,Math.min(1,samples[i]));view.setInt16(i*2,Math.round(x*(x<0?32768:32767)),true);}
   const boundary=(r.spoken&&r.ms>=1200&&r.quiet>=450)||r.ms>=8000;if(boundary){r.ms=0;r.quiet=0;r.spoken=false;}
   void api.level(VoizyPCM.envelope(samples)).catch(()=>{});r.pending++;r.queue=r.queue.then(async()=>{if(r.failed||r.closed)return;await api.realtimeFrame({id,bytes});if(boundary)await api.realtimeBoundary({id});}).catch(()=>{r.failed=true;status('Realtime stream interrupted. Review received text.');void stopRealtime(true);}).finally(()=>r.pending--);
  };
  $('text').value='';source.connect(worklet);worklet.connect(mute);mute.connect(ctx.destination);startTime=Date.now();timer=setInterval(()=>{const n=Math.floor((Date.now()-startTime)/1000);$('timer').textContent=`${String(Math.floor(n/60)).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`;if(n>=119)void stopRealtime(false);},250);await api.recording(true);controls();status('Realtime streaming: draft words may change; only final text is inserted externally.');
 }catch(e){mic?.getTracks().forEach(t=>t.stop());await ctx?.close().catch(()=>{});if(id)await api.realtimeFinish({id,cancel:true}).catch(()=>{});window.rtRun=null;release();status(e.message||'Realtime unavailable');}
}
api.onRealtime(p=>{const r=window.rtRun;if(!r||p.id!==r.id)return;$('text').value=[p.text,p.draft].filter(Boolean).join(' ');if(p.error){r.closed=true;r.failed=true;status(p.error+' Review received text.');void stopRealtime(true);}else status(p.insertionError||'Realtime transcription — draft is provisional.');});
async function stopRealtime(cancel){const r=window.rtRun;if(!r||r.stopping)return;r.stopping=true;controls();clearInterval(timer);if(!cancel&&!r.failed&&!r.closed){r.flushing=true;await new Promise(resolve=>{const timeout=setTimeout(resolve,500);r.flushDone=()=>{clearTimeout(timeout);resolve();};r.worklet.port.postMessage('flush');});r.flushing=false;}r.worklet.port.onmessage=null;r.source.disconnect();r.worklet.disconnect();r.mute.disconnect();r.mic.getTracks().forEach(t=>t.stop());void r.ctx.close().catch(()=>{});if(cancel)r.failed=true;else await r.queue;const p=await api.realtimeFinish({id:r.id,cancel:cancel||r.failed}).catch(()=>null);if(p){$('text').value=[p.text,p.draft].filter(Boolean).join(' ');}window.rtRun=null;release();status(p?.error||p?.insertionError||(!p&&!cancel?'Final acknowledgement unavailable. Review received text.':r.failed?'Stream stopped; review any received draft.':cancel?'Cancelled. Previously inserted text was not undone.':'Realtime finished. Review transcript.'));}
