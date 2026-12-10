'use strict';
const fs=require('node:fs/promises'),path=require('node:path');
const {randomUUID}=require('node:crypto');
const MAX_HISTORY=300;
const MODES=['native','clean','roman','english'];
function dateKey(date){return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');}
function words(text){return (String(text).match(/[\p{L}\p{N}]+(?:['’\p{M}][\p{L}\p{M}\p{N}]+)*/gu)||[]).length;}
function stats(rows,now=new Date()){
 const today=dateKey(now),month=today.slice(0,7),days=new Map();let all=0,monthWords=0,seconds=0,sessions=0,todayWords=0;
 for(const r of rows){if(r.kind==='note')continue;const key=dateKey(new Date(r.at));all+=r.words;seconds+=r.seconds;days.set(key,(days.get(key)||0)+r.words);if(key===today){todayWords+=r.words;sessions++;}if(key.startsWith(month))monthWords+=r.words;}
 const chart=[];for(let i=13;i>=0;i--){const d=new Date(now);d.setDate(d.getDate()-i);const key=dateKey(d);chart.push({date:key,words:days.get(key)||0});}
 let streak=0,d=new Date(now);if(!days.has(today))d.setDate(d.getDate()-1);while(days.has(dateKey(d))){streak++;d.setDate(d.getDate()-1);}
 return {todayWords,monthWords,all,sessions,seconds,wpm:seconds?Math.round(all*60/seconds):0,savedMinutes:Math.max(0,Math.round(all/40-seconds/60)),streak,chart};
}
function createStore(dir,secure){
 let key='',mode='native',keepHistory=true,history=[],loaded=false,queue=Promise.resolve();const file=path.join(dir,'dashboard.json');
 const canEncrypt=()=>secure.isEncryptionAvailable()&&secure.getSelectedStorageBackend?.()!=='basic_text';
 async function load(){if(loaded)return;try{const v=JSON.parse(await fs.readFile(file,'utf8'));mode=MODES.includes(v.mode)?v.mode:'native';keepHistory=v.keepHistory!==false;history=Array.isArray(v.history)?v.history.filter(r=>r&&typeof r.text==='string'&&r.text.length<=60000&&Number.isFinite(r.at)&&Number.isFinite(r.seconds)&&Number.isFinite(r.words)).slice(0,MAX_HISTORY):[];if(typeof v.encryptedKey==='string'&&canEncrypt())try{key=secure.decryptString(Buffer.from(v.encryptedKey,'base64'));}catch{} }catch(e){if(e.code!=='ENOENT')throw Error('Dashboard storage cannot be read.');}loaded=true;}
 async function persist(){const snapshot={mode,keepHistory,history:[...history],encryptedKey:key&&canEncrypt()?secure.encryptString(key).toString('base64'):null};queue=queue.catch(()=>{}).then(async()=>{await fs.mkdir(dir,{recursive:true});await fs.writeFile(file+'.tmp',JSON.stringify(snapshot),{mode:0o600});await fs.rename(file+'.tmp',file);});await queue;}
 return {async state(){await load();return {hasKey:!!key,secureStorage:canEncrypt(),mode,keepHistory,history:[...history],stats:stats(history)};},async save(p){await load();if(!p||!MODES.includes(p.mode)||typeof p.keepHistory!=='boolean')throw Error('Invalid settings');if(p.key!==undefined){if(typeof p.key!=='string'||p.key.length>500||/\s/.test(p.key.trim()))throw Error('Invalid Groq API key');key=p.key.trim();}mode=p.mode;keepHistory=p.keepHistory;await persist();return this.state();},async key(){await load();if(!key)throw Error('Add your Groq API key in Settings.');return key;},async add(text,seconds,kind='dictation'){await load();if(!keepHistory||typeof text!=='string'||!text.trim())return;const clean=text.trim().slice(0,60000);history.unshift({id:randomUUID(),text:clean,...(kind==='note'?{kind:'note'}:{}),at:Date.now(),seconds:Math.max(0,Math.min(180,Number(seconds)||0)),words:words(clean)});history=history.slice(0,MAX_HISTORY);await persist();},async clear(){await load();history=[];await persist();return this.state();}};
}
module.exports={createStore,stats,words};
