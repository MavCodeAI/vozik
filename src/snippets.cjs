'use strict';
const fs=require('node:fs/promises'),path=require('node:path');
const normalize=t=>t.normalize('NFKC').trim().replace(/[.!؟?۔،]+$/u,'').replace(/\s+/gu,' ').toLocaleLowerCase('en');
function validate(rows){if(!Array.isArray(rows)||rows.length>50)throw Error('Use up to 50 snippets.');const seen=new Set();return rows.map(r=>{if(typeof r?.phrase!=='string'||typeof r?.text!=='string'||r.phrase.length>100||!r.text.trim()||r.text.length>2000)throw Error('Invalid snippet.');const phrase=normalize(r.phrase);if(!phrase||phrase.split(' ').length<2||seen.has(phrase))throw Error('Use distinct snippet phrases of at least two words.');seen.add(phrase);return {phrase,text:r.text};});}
function expand(text,rows){return rows.find(r=>r.phrase===normalize(text))?.text??null;}
function store(dir){const file=path.join(dir,'snippets.json');return {async load(){try{return validate(JSON.parse(await fs.readFile(file,'utf8')));}catch(e){if(e.code==='ENOENT')return [];throw e;}},async save(rows){const v=validate(rows);await fs.mkdir(dir,{recursive:true});await fs.writeFile(file+'.tmp',JSON.stringify(v),{mode:0o600});await fs.rename(file+'.tmp',file);return v;}};}
module.exports={validate,expand,store};
