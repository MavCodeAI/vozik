'use strict';
const {createPublicKey,createPrivateKey,sign,verify,randomUUID}=require('node:crypto');
const fs=require('node:fs/promises'),path=require('node:path');
const DAY=86400000;
const PLANS=Object.freeze({
 free:Object.freeze({name:'Free',cents:0,seats:0,term:'free'}),
 early:Object.freeze({name:'Early Access Pro',cents:1999,seats:2,term:'major',limit:100}),
 pro:Object.freeze({name:'Pro',cents:2999,seats:2,term:'major'}),
 business:Object.freeze({name:'Business',cents:19900,seats:5,term:'annual'})
});
const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(s);
const key=(pem,privateKey=false)=>{const k=privateKey?createPrivateKey(pem):createPublicKey(pem);if(k.asymmetricKeyType!=='ed25519')throw Error('Invalid license signing key.');return k;};
function claims(p){
 if(!p||![1,2].includes(p.v)||p.product!=='Vozik'||!uuid(p.order)||!uuid(p.activation)||!uuid(p.device)||!Object.hasOwn(PLANS,p.plan)||p.plan==='free'||![1,2].includes(p.major)||!Number.isSafeInteger(p.issued)||p.issued<0||!(p.expires===null||Number.isSafeInteger(p.expires)))throw Error('Invalid license claims.');
 if(PLANS[p.plan].term==='annual'?(p.expires===null||p.expires<=p.issued||p.expires-p.issued>366*DAY):p.expires!==null)throw Error('Invalid license term.');
 if(p.v===2&&(!Number.isSafeInteger(p.leaseUntil)||p.leaseUntil<=p.issued||p.leaseUntil-p.issued>7*DAY||p.expires!==null&&p.leaseUntil>p.expires))throw Error('Invalid license lease.');
 return p;
}
function issue(p,privatePem){const body=Buffer.from(JSON.stringify(claims(p))).toString('base64url');return body+'.'+sign(null,Buffer.from(body),key(privatePem,true)).toString('base64url');}
function validate(token,publicPem,device,now=Date.now()){
 if(typeof token!=='string'||token.length>4096||!uuid(device)||!publicPem)throw Error('License verification unavailable.');
 const parts=token.trim().split('.');if(parts.length!==2||parts.some(x=>!/^[A-Za-z0-9_-]+$/.test(x)))throw Error('Invalid license.');
 const [body,sig]=parts;if(!verify(null,Buffer.from(body),key(publicPem),Buffer.from(sig,'base64url')))throw Error('Invalid license signature.');
 const p=claims(JSON.parse(Buffer.from(body,'base64url').toString('utf8')));
 if(p.device!==device)throw Error('License belongs to a different installation.');
 if(p.issued>now+300000||p.expires!==null&&p.expires<=now||p.v===2&&p.leaseUntil<=now)throw Error('License expired or system clock invalid.');
 return p;
}
function store(dir,publicPem,{now=Date.now}={}){
 if(publicPem&&(typeof publicPem!=='string'||!publicPem.startsWith('-----BEGIN PUBLIC KEY-----')))throw Error('Only a public verification key is permitted.');
 const deviceFile=path.join(dir,'license-device.json'),tokenFile=path.join(dir,'license-token.txt');let queue=Promise.resolve();
 const serial=fn=>{const next=queue.catch(()=>{}).then(fn);queue=next;return next;};
 async function device(){await fs.mkdir(dir,{recursive:true});try{const d=JSON.parse(await fs.readFile(deviceFile,'utf8'));if(!uuid(d))throw Error('Invalid installation identity.');return d;}catch(e){if(e.code!=='ENOENT')throw e;const d=randomUUID();await fs.writeFile(deviceFile,JSON.stringify(d),{mode:0o600,flag:'wx'});return d;}}
 async function state(){if(!publicPem)return {configured:false,plan:'beta',active:false};const id=await device();try{const token=await fs.readFile(tokenFile,'utf8');const p=validate(token,publicPem,id,now());return {configured:true,device:id,plan:p.plan,major:p.major,active:true,expires:p.expires,leaseUntil:p.leaseUntil??null};}catch(e){return {configured:true,device:id,plan:'free',active:false,error:e.code==='ENOENT'?null:e.message};}}
 return {state:()=>serial(state),activate:token=>serial(async()=>{if(!publicPem)throw Error('License verification unavailable.');const id=await device();validate(token,publicPem,id,now());await fs.writeFile(tokenFile+'.tmp',token.trim(),{mode:0o600});await fs.rename(tokenFile+'.tmp',tokenFile);return state();})};
}
module.exports={PLANS,DAY,uuid,issue,validate,store};
