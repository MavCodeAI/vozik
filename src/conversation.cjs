'use strict';
const {randomUUID}=require('node:crypto');
const {transcribe}=require('./engine.cjs');const speech=require('./speech-output.cjs');
const URL='https://api.groq.com/openai/v1/chat/completions';
const LANGS=['ur','en','ps','fa','ar'];
const SYSTEM='You are Vozik, a concise conversational assistant. Answer naturally in the language the user speaks, ideally under 600 characters. You cannot operate the computer in conversation mode. Never claim to have executed actions. Return a JSON object with answer (plain speech-friendly text) and language (ur, en, ps, fa or ar).';
function checkedText(t){if(typeof t!=='string'||!t.trim()||t.length>4000)throw Error('Enter a question of up to 4000 characters.');return t.trim();}
async function askGroq(key,history,text,{fetcher=fetch,signal}={}){
 const r=await fetcher(URL,{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({model:'openai/gpt-oss-20b',messages:[{role:'system',content:SYSTEM},...history,{role:'user',content:checkedText(text)}],response_format:{type:'json_object'},max_completion_tokens:1200}),redirect:'error',signal:signal?AbortSignal.any([signal,AbortSignal.timeout(45000)]):AbortSignal.timeout(45000)});
 if(!r.ok)throw Error('Groq chat HTTP '+r.status+'. Check your key and quota.');
 let data;try{data=JSON.parse((await r.json()).choices[0].message.content);}catch{throw Error('Invalid conversation response.');}
 if(!LANGS.includes(data.language))throw Error('Unsupported reply language.');return {answer:checkedText(data.answer),language:data.language};
}
class Conversation{
 constructor({getKey,asr=transcribe,ask=askGroq,synthesize=speech.synthesize}={}){Object.assign(this,{getKey,asr,ask,synthesize});this.active=null;this.retiring=false;}
 start(p){if(p?.allowCloud!==true)throw Error('Allow Groq speech and chat first.');if(this.active||this.retiring)throw Error('Finish the previous conversation.');const id=randomUUID();this.active={id,history:[],count:0,busy:false,speech:speech.settings(p),last:null,abort:new AbortController()};return id;}
 stop(id){const s=this.active;if(!s||id&&s.id!==id)return false;this.active=null;s.abort.abort();if(s.busy)this.retiring=true;return true;}
 async turn(p){const s=this.active;if(!s||p?.id!==s.id||s.busy||s.count>=10)throw Error('Conversation is stopped, busy or at its limit.');s.busy=true;s.last=null;const check=()=>{if(this.active!==s||s.abort.signal.aborted)throw Error('Conversation stopped.');};try{const key=await this.getKey();check();const text=p.text!==undefined?checkedText(p.text):checkedText(await this.asr({provider:'groq',model:'whisper-large-v3-turbo',key,allowCloud:true,language:p.language,bytes:p.bytes,mime:p.mime}));check();const result=await this.ask(key,s.history.slice(-12),text,{signal:s.abort.signal});check();s.history.push({role:'user',content:text},{role:'assistant',content:result.answer});s.history=s.history.slice(-12);s.count++;s.last=result;return {question:text,...result,remaining:10-s.count};}finally{s.busy=false;this.retiring=false;}}
 async voice(id){const s=this.active;if(!s||s.id!==id||s.busy||!s.last)throw Error('No current reply to speak.');if(!s.speech.enabled)return [];const reply=s.last;s.last=null;s.busy=true;try{const key=await this.getKey();if(this.active!==s)throw Error('Conversation stopped.');const result=await this.synthesize({key,config:s.speech,reply,signal:s.abort.signal});if(this.active!==s)throw Error('Conversation stopped.');return result;}finally{s.busy=false;this.retiring=false;}}
}
module.exports={Conversation,askGroq};
