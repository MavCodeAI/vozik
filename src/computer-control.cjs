'use strict';
const {randomUUID}=require('node:crypto');
const APPS=Object.freeze(['browser','chrome','notepad','calculator','explorer','settings','paint','youtube','whatsapp']);
const FOLDERS=Object.freeze(['downloads','documents','desktop','pictures','home']);
const ACTIONS=Object.freeze(['open_app','open_folder','search_web','search_youtube','volume_up','volume_down','volume_mute','screenshot']);
const MAX_STEPS=5;
const normalize=t=>t.normalize('NFKC').replace(/[،,۔.!?؟]+$/u,'').replace(/\s+/g,' ').trim();
function parseStep(input){
 const text=normalize(input).replace(/^(?:please|kindly|براہ کرم|مہربانی کرکے)\s+/iu,'').replace(/\s+(?:please|پلیز|مہربانی)$/iu,'').trim(),s=text.toLowerCase();
 const groups={
  browser:['browser','براؤزر','browser kholo'],chrome:['chrome','کروم','google chrome'],notepad:['notepad','نوٹ پیڈ'],calculator:['calculator','calc','کیلکولیٹر'],explorer:['file explorer','explorer','فائل ایکسپلورر'],settings:['settings','سیٹنگز','ترتیبات'],paint:['paint','پینٹ'],youtube:['youtube','یوٹیوب'],whatsapp:['whatsapp','واٹس ایپ']
 };
 const folderNames={downloads:['downloads','download folder','ڈاؤن لوڈ','ڈاؤن لوڈ فولڈر'],documents:['documents','documents folder','دستاویزات'],desktop:['desktop','ڈیسک ٹاپ'],pictures:['pictures','photos','تصاویر'],home:['home folder','home','ہوم فولڈر']};
 for(const [app,names] of Object.entries(groups))for(const n of names){if(['open '+n,'launch '+n,n+' کھولو',n+' کھولیں',n+' کھول دو',n+' کھول دیں',n+' kholo',n+' khol do',n+' open karo'].includes(s))return {type:'open_app',value:app};}
 for(const [folder,names] of Object.entries(folderNames))for(const n of names){if(['open '+n,n+' کھولو',n+' کھولیں',n+' کھول دو',n+' کھول دیں',n+' kholo',n+' khol do',n+' open karo'].includes(s))return {type:'open_folder',value:folder};}
 if(['volume up','increase volume','آواز بڑھاؤ','آواز بڑھائیں','awaz barhao','awaz badhao'].includes(s))return {type:'volume_up'};
 if(['volume down','decrease volume','lower volume','آواز کم کرو','آواز کم کریں','awaz kam karo'].includes(s))return {type:'volume_down'};
 if(['mute volume','mute sound','mute','آواز بند کرو','آواز بند کریں','awaz band karo'].includes(s))return {type:'volume_mute'};
 if(['take a screenshot','take screenshot','screenshot','اسکرین شاٹ لو','اسکرین شاٹ لیں','screenshot lo'].includes(s))return {type:'screenshot'};
 const patterns=[['search_youtube',/^(?:search youtube for|youtube search|یوٹیوب پر تلاش کرو|یوٹیوب پر تلاش کریں|youtube par search karo)\s+(.+)$/iu],['search_web',/^(?:search(?: the web)? for|google search|search google for|گوگل پر تلاش کرو|گوگل پر تلاش کریں|google par search karo)\s+(.+)$/iu]];
 for(const [type,re] of patterns){const m=text.match(re);if(m)return {type,value:m[1].trim()};}
 throw Error('Unsupported command. Use a listed action; nothing was executed.');
}
function validatePlan(plan){
 if(!Array.isArray(plan)||plan.length<1||plan.length>MAX_STEPS)throw Error('Choose 1–5 supported actions.');
 return plan.map(a=>{if(!a||typeof a!=='object'||Array.isArray(a)||!ACTIONS.includes(a.type)||Object.keys(a).some(k=>!['type','value'].includes(k)))throw Error('Unsupported action');
  const requires=['open_app','open_folder','search_web','search_youtube'].includes(a.type);
  if(!requires){if(a.value!==undefined)throw Error('Unexpected action parameter');return {type:a.type};}
  if(typeof a.value!=='string'||!a.value.trim()||a.value.length>240||/[\u0000-\u001f\u007f]/u.test(a.value))throw Error('Invalid action parameter');
  if(a.type==='open_app'&&!APPS.includes(a.value)||a.type==='open_folder'&&!FOLDERS.includes(a.value))throw Error('Unsupported target');
  return {type:a.type,value:a.value.trim()};
 });
}
function parseCommand(text){
 if(typeof text!=='string'||!text.trim()||text.length>1200||/[\u0000-\u001f\u007f]/u.test(text))throw Error('Enter a short command.');
 // Full match, all steps validated before any effects; no partial fallback.
 const steps=text.trim().split(/\s*;\s*|\s+(?:then|and then|پھر|phir)\s+/iu);
 return validatePlan(steps.map(parseStep));
}
function describe(a){return ({open_app:'Open app',open_folder:'Open folder',search_web:'Search Google',search_youtube:'Search YouTube',volume_up:'Increase volume',volume_down:'Decrease volume',volume_mute:'Toggle mute',screenshot:'Save screenshot locally'}[a.type])+(a.value?': '+a.value:'');}
class Controller{
 constructor({execute,platform=process.platform,now=Date.now}){Object.assign(this,{execute,platform,now});this.enabled=false;this.policy='automatic';this.epoch=0;this.pending=null;this.running=false;this.activity=[];this.lastRun=null;}
 state(){return {supported:this.platform==='win32',enabled:this.enabled,policy:this.policy,running:this.running,pending:this.pending?{id:this.pending.id,steps:this.pending.plan.map(describe)}:null,activity:this.activity.slice(0,15),lastRun:this.lastRun};}
 enable(policy){if(this.platform!=='win32')throw Error('Computer Control requires Windows.');if(this.running)throw Error('Wait for the active action to finish.');if(!['automatic','review'].includes(policy))throw Error('Invalid control policy');this.stop();this.enabled=true;this.policy=policy;return this.state();}
 stop(){this.enabled=false;this.epoch++;this.pending=null;return this.state();}
 ticket(){if(!this.enabled||this.running)throw Error('Enable Computer Control first, or wait for the current command.');return this.epoch;}
 async submit(text,epoch=this.ticket()){if(!this.enabled||epoch!==this.epoch||this.running)throw Error('Computer Control is stopped or busy.');this.pending=null;const plan=parseCommand(text);if(this.policy==='review'){this.pending={id:randomUUID(),plan,epoch,expires:this.now()+60000};return this.state();}return this.run(plan,epoch);}
 async approve(id){const p=this.pending;if(!p||p.id!==id||p.epoch!==this.epoch||this.now()>p.expires)throw Error('Review expired. Submit again.');this.pending=null;return this.run(p.plan,p.epoch);}
 async run(plan,epoch){if(!this.enabled||epoch!==this.epoch||this.running)throw Error('Computer Control is stopped or busy.');plan=validatePlan(plan);this.running=true;this.lastRun=null;let completed=0;try{for(const a of plan){if(!this.enabled||epoch!==this.epoch)break;try{const message=await this.execute(a);completed++;this.activity.unshift({at:this.now(),action:describe(a),result:message||'Completed',ok:true});}catch(e){this.activity.unshift({at:this.now(),action:describe(a),result:String(e.message||'Action failed').slice(0,300),ok:false});break;}finally{this.activity=this.activity.slice(0,15);}}}finally{this.running=false;this.lastRun={ok:completed===plan.length,completed,total:plan.length};}return this.state();}
}
module.exports={Controller,parseCommand,validatePlan,describe};
