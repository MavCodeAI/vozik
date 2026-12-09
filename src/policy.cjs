'use strict';
const CAPABILITIES=Object.freeze({openai:['audio','chat'],groq:['audio','chat'],openrouter:['chat'],local:['audio','chat']});
const POLICIES=['manual','automatic','offline','free','balanced','quality'];
function candidatesFor(kind, profiles, policy='manual') {
 if(!['audio','chat'].includes(kind)||!POLICIES.includes(policy)||!Array.isArray(profiles)||profiles.length>40)throw Error('Invalid routing configuration');
 return profiles.filter(p=>p&&Object.hasOwn(CAPABILITIES,p.provider)&&CAPABILITIES[p.provider].includes(kind)&&typeof p.model==='string'&&p.model.trim()&&p.model.length<=150&&(p.provider==='local'||p.allowCloud===true)&& (policy!=='offline'||p.provider==='local')&&(policy!=='free'||p.provider==='local'||(p.provider==='openrouter'&&p.model.endsWith(':free'))));
}
function route(kind,profiles,policy='manual'){
 const list=candidatesFor(kind,profiles,policy);if(!list.length)throw Error('No eligible configured model. No request sent.');
 if(policy==='manual'||policy==='offline'||policy==='free')return list[0];
 // Quality ranks are user supplied, never inferred from a model name. No failover.
 return [...list].sort((a,b)=>policy==='quality'?rank(b)-rank(a):Number(b.provider==='local')-Number(a.provider==='local')||rank(b)-rank(a))[0];
}
function rank(p){return Number.isFinite(p.quality)?Math.min(100,Math.max(0,p.quality)):0;}
function validateDictionary(entries){if(!Array.isArray(entries)||entries.length>200)throw Error('Dictionary limit: 200 entries');const seen=new Set();return entries.map(e=>{if(!e||typeof e.from!=='string'||typeof e.to!=='string'||!e.from.trim()||!e.to.trim()||e.from.length>100||e.to.length>200)throw Error('Invalid dictionary entry');const from=e.from.trim().normalize('NFC');if(seen.has(from))throw Error('Duplicate dictionary entry');seen.add(from);return {from,to:e.to.trim().normalize('NFC')};});}
function applyDictionary(text,entries){const map=new Map(validateDictionary(entries).map(e=>[e.from,e.to]));if(!map.size)return text;const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');const pattern=[...map.keys()].sort((a,b)=>b.length-a.length).map(esc).join('|');return text.normalize('NFC').replace(new RegExp(`(?<![\\p{L}\\p{M}\\p{N}_])(?:${pattern})(?![\\p{L}\\p{M}\\p{N}_])`,'gu'),x=>map.get(x));}
function parseDictionary(text){if(typeof text!=='string'||text.length>60000)throw Error('Invalid dictionary');return validateDictionary(text.split(/\r?\n/).filter(l=>l.trim()).map(l=>{const i=l.indexOf('=>');if(i<1)throw Error('Use one correction per line: original => replacement');return {from:l.slice(0,i),to:l.slice(i+2)};}));}
module.exports={route,candidatesFor,validateDictionary,applyDictionary,parseDictionary};
