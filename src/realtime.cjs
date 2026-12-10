'use strict';
const {randomUUID}=require('node:crypto');
const MAX_AUDIO=120*48000, MAX_FRAME=24000, MAX_TEXT=60000;
const types='conversation.item.input_audio_transcription.';
function configFor(p){
 if(!p||!['openai','local'].includes(p.provider)||!['auto','ps','fa','ur','ar','en'].includes(p.language))throw Error('Select OpenAI or a compatible loopback realtime server and language.');
 if(p.provider==='openai'){
  if(p.allowCloud!==true||['offline','free'].includes(p.policy)||typeof p.key!=='string'||!p.key.trim()||/[\r\n]/.test(p.key)||p.key.length>1000)throw Error('Explicit realtime cloud consent and key required.');
  if(p.model!=='gpt-live-transcribe')throw Error('Realtime mode requires gpt-live-transcribe.');
  return {url:'wss://api.openai.com/v1/realtime?intent=transcription',key:p.key,model:p.model,language:p.language};
 }
 const port=Number(p.localPort);if(!Number.isInteger(port)||port<1024||port>65535||typeof p.model!=='string'||!p.model.trim()||p.model.length>150)throw Error('Invalid loopback realtime configuration.');
 return {url:`ws://127.0.0.1:${port}/v1/realtime?intent=transcription`,model:p.model,language:p.language};
}
function socketFor(c){const WS=require('ws');return new WS(c.url,{...(c.key?{headers:{Authorization:`Bearer ${c.key}`}}:{}),followRedirects:false,maxPayload:256000,handshakeTimeout:10000,perMessageDeflate:false});}
class RealtimeSession {
 constructor({connect=socketFor,notify=()=>{},insert=async()=>{},dictionary=async t=>t,timeout=15000}={}){Object.assign(this,{connect,notify,insert,dictionary,timeout});this.active=null;this.retiring=null;}
 snapshot(s){const draft=s.order.filter(i=>!i.done).map(i=>i.final??i.partial).concat([...s.items.values()].filter(i=>!i.bound).map(i=>i.final??i.partial)).filter(Boolean).join(' ');return {id:s.id,text:s.text,draft,inserted:s.inserted,error:s.error,insertionError:s.insertionError};}
 emit(s){this.notify(this.snapshot(s));}
 send(s,event){if(s.closed||s.socket.readyState!==1||s.socket.bufferedAmount>512000)throw Error('Realtime connection unavailable or congested.');s.socket.send(JSON.stringify(event));}
 close(s,error=null){if(s.closed)return;s.closed=true;s.error=error;clearTimeout(s.timer);clearTimeout(s.deadline);if(this.active===s)this.active=null;if(s.draining){this.retiring=s;s.draining.finally(()=>{if(this.retiring===s)this.retiring=null;});}try{s.socket?.close();}catch{}s.readyReject?.(Error(error||'Session closed'));s.finishResolve?.(this.snapshot(s));this.emit(s);}
 async start(p,target=null){if(this.active||this.retiring)throw Error('Finish the current realtime session.');const c=configFor(p),s={id:randomUUID(),target,items:new Map(),order:[],events:new Set(),text:'',inserted:'',bytes:0,turnBytes:0,commits:0,closed:false,ready:false,finishing:false,error:null,insertionError:null};this.active=s;
  try{const ws=s.socket=this.connect(c);const ready=new Promise((resolve,reject)=>{s.readyResolve=resolve;s.readyReject=reject;});s.timer=setTimeout(()=>this.close(s,'Realtime connection timed out.'),this.timeout);s.deadline=setTimeout(()=>this.close(s,'Realtime session time limit reached.'),145000);
   ws.addEventListener('message',e=>{try{if(typeof e.data!=='string'||e.data.length>256000)throw Error();this.event(s,JSON.parse(e.data),c);}catch{this.close(s,'Invalid realtime server response.');}});ws.addEventListener('error',()=>this.close(s,'Realtime connection failed.'));ws.addEventListener('close',()=>this.close(s,'Realtime connection closed.'));await ready;return s.id;
  }catch(e){this.close(s,'Could not start realtime transcription.');throw Error('Could not start realtime transcription. Check the selected server, model and credentials.');}
 }
 event(s,e,c){if(s.closed||!e||typeof e.type!=='string')return;if(e.event_id){if(typeof e.event_id!=='string'||e.event_id.length>200)throw Error();if(s.events.has(e.event_id))return;if(s.events.size>=20000)throw Error();s.events.add(e.event_id);}
  if(e.type==='session.created'){if(s.configured)return;s.configured=true;const transcription={model:c.model};if(c.language!=='auto')transcription.languages=[c.language];this.send(s,{type:'session.update',session:{type:'transcription',audio:{input:{format:{type:'audio/pcm',rate:24000},transcription,turn_detection:null}}}});return;}
  if(e.type==='session.updated'){if(!s.configured)throw Error();if(!s.ready){s.ready=true;clearTimeout(s.timer);s.readyResolve();}return;}
  if(e.type==='error'||e.type===types+'failed'){this.close(s,'Realtime server rejected the session or transcription.');return;}
  if(!['input_audio_buffer.committed',types+'delta',types+'completed'].includes(e.type))return;
  if(!s.ready||typeof e.item_id!=='string'||!e.item_id||e.item_id.length>200)throw Error();let i=s.items.get(e.item_id);if(!i){if(s.items.size>=100)throw Error();i={id:e.item_id,partial:'',bound:false,done:false,final:null};s.items.set(e.item_id,i);}
  if(e.type==='input_audio_buffer.committed'){if(!i.bound){if(s.order.length>=s.commits)throw Error();i.bound=true;s.order.push(i);}}
  else if(!i.done&&i.final===null){if(e.content_index!==undefined&&e.content_index!==0)throw Error();const t=e.type===types+'delta'?e.delta:e.transcript;if(typeof t!=='string'||t.length>MAX_TEXT)throw Error();if(e.type===types+'delta'){i.partial+=t;if(i.partial.length>MAX_TEXT)throw Error();}else i.final=t;}
  if([...s.items.values()].reduce((n,v)=>n+(v.final??v.partial).length,0)>MAX_TEXT)throw Error();this.emit(s);this.drain(s);
 }
 drain(s){if(s.closed||s.draining)return;s.draining=(async()=>{for(const i of s.order){if(i.done)continue;if(i.final===null)break;const text=(await this.dictionary(i.final)).trim();if(s.closed)return;const addition=text?(s.text?' ':'')+text:'';if(s.text.length+addition.length>MAX_TEXT)throw Error();s.text+=addition;i.done=true;if(addition&&s.target&&!s.insertionError){try{await this.insert(s.target,addition);s.inserted+=addition;}catch{s.target=null;s.insertionError='Insertion stopped; focus or clipboard could not be verified. Review destination before copying.';}}this.emit(s);}})().catch(()=>this.close(s,'Realtime transcript processing failed.')).finally(()=>{s.draining=null;if(!s.closed){if(s.order.some(i=>!i.done)&&s.order.find(i=>!i.done)?.final!==null)this.drain(s);else this.maybeFinish(s);}});}
 frame({id,bytes}){const s=this.active;if(!s||s.id!==id||!s.ready||s.finishing)throw Error('No active realtime session.');if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length%2||bytes.length>MAX_FRAME||s.bytes+bytes.length>MAX_AUDIO)throw Error('Invalid or excessive PCM audio.');try{this.send(s,{type:'input_audio_buffer.append',audio:Buffer.from(bytes).toString('base64')});s.bytes+=bytes.length;s.turnBytes+=bytes.length;return true;}catch(e){this.close(s,e.message);throw e;}}
 commit(s){if(s.turnBytes<4800)return false;if(s.commits>=40)throw Error('Realtime commit limit reached.');this.send(s,{type:'input_audio_buffer.commit'});s.commits++;s.turnBytes=0;return true;}
 boundary(id){const s=this.active;if(!s||s.id!==id||s.finishing)throw Error('No active realtime session.');try{return this.commit(s);}catch(e){this.close(s,e.message);throw e;}}
 async finish(id,cancel=false){const s=this.active;if(!s||s.id!==id)return null;if(cancel){this.close(s);return this.snapshot(s);}if(s.finishing)throw Error('Already finishing.');s.finishing=true;const result=new Promise(resolve=>{s.finishResolve=resolve;});try{this.commit(s);s.timer=setTimeout(()=>this.close(s,'Timed out waiting for final transcript.'),this.timeout);this.maybeFinish(s);}catch(e){this.close(s,e.message);}return result;}
 maybeFinish(s){if(s.finishing&&!s.closed&&!s.draining&&s.order.length===s.commits&&s.order.every(i=>i.done))this.close(s);}
}
module.exports={RealtimeSession,configFor};
