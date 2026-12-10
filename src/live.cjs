'use strict';
// Independent, bounded, finalized-segment transcription. Never rewrite text already inserted.
const snippets=require('./snippets.cjs');
const {randomUUID}=require('node:crypto');const commands=require('./voice-commands.cjs');
const MAX_SEGMENTS=40, MAX_BYTES=640000, MAX_TIME=180000;
class LiveSession {
 constructor({transcribe,insert,transform=async x=>x,applyDictionary=async x=>x,now=Date.now}){Object.assign(this,{transcribe,insert,transform,applyDictionary,now});this.active=null;this.retiring=null;}
 start(config,target=null){if(this.active||this.retiring)throw Error('Finish the current live session first.');const id=randomUUID();const voiceCommands=config.voiceCommands?commands.validate(config.voiceCommands):null;this.active={id,config:{...config,voiceCommands},paused:false,terminal:null,target,start:this.now(),next:0,busy:false,text:'',inserted:'',insertionError:null,cancelled:false};return id;}
 async segment({id,index,bytes}){const s=this.active;if(!s||s.id!==id||s.cancelled)throw Error('Live session ended.');if(s.terminal)return {...this.result(s),command:s.terminal};if(s.busy||index!==s.next||index>=MAX_SEGMENTS||this.now()-s.start>MAX_TIME)throw Error('Live segment limit or ordering violation.');if(!(bytes instanceof Uint8Array)||bytes.length<44||bytes.length>MAX_BYTES||Buffer.from(bytes.subarray(0,4)).toString()!=='RIFF'||Buffer.from(bytes.subarray(8,12)).toString()!=='WAVE')throw Error('Expected a bounded WAV segment.');s.busy=true;s.next++;try{const raw=await this.transcribe({...s.config,bytes,mime:'audio/wav'});if(s.cancelled||this.active!==s)return {cancelled:true};const command=commands.match(raw,s.config.voiceCommands);
 if(command){if(command==='pause')s.paused=true;if(command==='resume')s.paused=false;if(command==='stop'||command==='cancel')s.terminal=command;return {...this.result(s),command};}
 if(s.paused)return this.result(s);
 const expansion=snippets.expand(raw,s.config.snippets||[]);const polished=expansion===null?await this.transform(raw,s.config):expansion;if(s.cancelled||this.active!==s)return {cancelled:true};const text=(expansion===null?await this.applyDictionary(polished):polished).trim();if(s.cancelled||this.active!==s)return {cancelled:true};if(!text)return this.result(s);const addition=(s.text?' ':'')+text;s.text+=addition;if(s.target&&!s.insertionError){try{await this.insert(s.target,addition);s.inserted+=addition;}catch{s.insertionError='Destination changed or paste failed. Insertion stopped; transcript retained. Check destination before copying any missing text.';s.target=null;}}return this.result(s);}finally{s.busy=false;if(this.retiring===s)this.retiring=null;}}
 result(s){return {text:s.text,inserted:s.inserted,insertionError:s.insertionError,...(s.config.voiceCommands?.enabled?{paused:s.paused}: {})};}
 finish(id,cancel=false){const s=this.active;if(!s||s.id!==id)return null;if(s.busy&&!cancel)throw Error('Wait for the pending segment.');s.cancelled=cancel||s.terminal==='cancel';if(s.busy)this.retiring=s;this.active=null;return {...this.result(s),...(s.terminal?{command:s.terminal}: {})};}
}
module.exports={LiveSession,MAX_SEGMENTS,MAX_BYTES};
