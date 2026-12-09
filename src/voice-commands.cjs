'use strict';
const fs=require('node:fs/promises'),path=require('node:path');
const ACTIONS=['stop','cancel','pause','resume'];
const DEFAULTS=Object.freeze({enabled:true,stop:'Voizy Stop',cancel:'Voizy Cancel',pause:'Voizy Pause',resume:'Voizy Resume'});
// Exact, isolated utterances only. No substring matching, fuzzy matching or LLM intent inference.
function normalize(t){return String(t).normalize('NFKC').toLowerCase().replace(/[\p{P}\p{Z}\s]+/gu,' ').trim();}
function validate(p){
 if(!p||typeof p.enabled!=='boolean')throw Error('Invalid voice command settings.');
 const out={enabled:p.enabled},seen=new Set();
 for(const action of ACTIONS){const phrase=p[action];if(typeof phrase!=='string'||phrase.length>80||/[\p{C}]/u.test(phrase))throw Error('Enter a short phrase for each voice command.');
 const n=normalize(phrase);if(!/^[\p{L}\p{M}\p{N} ]+$/u.test(n)||n.split(' ').length<2||n.length<5)throw Error('Use at least two words for each command to avoid accidental activation.');
 if(seen.has(n))throw Error('Voice command phrases must be different.');seen.add(n);out[action]=phrase.trim();}
 return out;
}
function match(text,settings){if(!settings?.enabled)return null;const n=normalize(text);return ACTIONS.find(action=>n===normalize(settings[action]))||null;}
function store(dir){const file=path.join(dir,'voice-commands.json');let current={...DEFAULTS},queue=Promise.resolve();return {async load(){await queue.catch(()=>{});try{current=validate(JSON.parse(await fs.readFile(file,'utf8')));}catch(e){if(e.code!=='ENOENT')throw Error('Voice command settings cannot be read.');}return {...current};},state(){return {...current};},async save(p){const next=validate(p);const work=queue.catch(()=>{}).then(async()=>{await fs.mkdir(dir,{recursive:true});await fs.writeFile(file+'.tmp',JSON.stringify(next),{mode:0o600});await fs.rename(file+'.tmp',file);current=next;return {...current};});queue=work;return work;}};}
module.exports={DEFAULTS,validate,normalize,match,store};
