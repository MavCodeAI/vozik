'use strict';
const {randomUUID}=require('node:crypto');
const {normalize}=require('./voice-commands.cjs');
class WakeSession{
 constructor({transcribe,now=Date.now}){Object.assign(this,{transcribe,now});this.active=null;this.retiring=false;}
 start(prefs){if(this.active||this.retiring)throw Error('Wake listener already active.');const id=randomUUID();this.active={id,prefs,at:this.now(),count:0,busy:false};return id;}
 stop(id){const s=this.active;if(!s||id&&s.id!==id)return false;this.active=null;if(s.busy)this.retiring=true;return true;}
 async turn(p){const s=this.active;if(!s||s.id!==p?.id||s.busy)throw Error('Wake listener stopped.');if(this.now()-s.at>=60000||s.count>=6){this.stop(s.id);return {matched:false,ended:true};}s.count++;s.busy=true;try{const text=await this.transcribe({provider:'local',model:s.prefs.asrModel,localPort:s.prefs.asrPort,language:'en',allowCloud:false,bytes:p.bytes,mime:p.mime});if(this.active!==s)return {matched:false,ended:true};const matched=normalize(text)==='hey vozik';const ended=matched||s.count>=6||this.now()-s.at>=60000;if(ended)this.stop(s.id);return {matched,ended};}finally{s.busy=false;this.retiring=false;}}
}
module.exports={WakeSession};
