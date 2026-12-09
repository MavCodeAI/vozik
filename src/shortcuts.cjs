'use strict';
const fs=require('node:fs/promises'),path=require('node:path');
const DEFAULTS=Object.freeze({dictation:'CommandOrControl+Alt+Space',control:'CommandOrControl+Alt+Shift+Space'});
const EMERGENCY='CommandOrControl+Alt+Shift+Escape';
const modifiers=['CommandOrControl','Alt','Shift'];
function normalize(value){
 if(typeof value!=='string'||value.length>80)throw Error('Invalid keyboard shortcut.');
 const tokens=value.split('+').map(x=>x.trim());const key=tokens.pop();const mods=tokens.map(x=>({ctrl:'CommandOrControl',control:'CommandOrControl',commandorcontrol:'CommandOrControl',cmdorctrl:'CommandOrControl',alt:'Alt',shift:'Shift'}[x.toLowerCase()]));
 if(!mods.length||mods.some(x=>!modifiers.includes(x))||new Set(mods).size!==mods.length||!mods.some(x=>x==='CommandOrControl'||x==='Alt'))throw Error('Use Ctrl (Command on Mac) or Alt, plus a key.');
 let k=/^[a-z0-9]$/i.test(key)?key.toUpperCase():/^f(?:[1-9]|1[0-2])$/i.test(key)?key.toUpperCase():({space:'Space',tab:'Tab',enter:'Enter',escape:'Escape',esc:'Escape',backspace:'Backspace',delete:'Delete',up:'Up',down:'Down',left:'Left',right:'Right'}[key.toLowerCase()]);
 if(typeof k!=='string'||!k)throw Error('Choose a letter, number, F1–F12 or supported special key.');
 const out=[...modifiers.filter(m=>mods.includes(m)),k].join('+');if(out===EMERGENCY)throw Error('Emergency stop shortcut is reserved.');return out;
}
function validate(p){const dictation=normalize(p?.dictation),control=normalize(p?.control);if(dictation===control)throw Error('Choose different shortcuts for dictation and computer control.');return {dictation,control};}
function manager({globalShortcut,dir,handlers}){
 const file=path.join(dir,'shortcuts.json');let active={...DEFAULTS},registered=new Set(),busy=false;
 function bind(next){const desired=new Set(Object.values(next));const added=[];try{for(const key of desired){if(registered.has(key)&&globalShortcut.isRegistered(key))continue;const ok=globalShortcut.register(key,()=>{const role=Object.keys(active).find(r=>active[r]===key);if(role)handlers[role]();});if(!ok)throw Error('Shortcut unavailable: '+key);added.push(key);}}catch(e){for(const key of added)globalShortcut.unregister(key);throw e;}return {added,desired};}
 function apply(next,change){active=next;for(const key of registered)if(!change.desired.has(key))globalShortcut.unregister(key);registered=change.desired;}
 function state(){return {...active,dictationRegistered:registered.has(active.dictation)&&globalShortcut.isRegistered(active.dictation),controlRegistered:registered.has(active.control)&&globalShortcut.isRegistered(active.control)};}
 return {state,async init(){let desired=DEFAULTS;try{desired=validate(JSON.parse(await fs.readFile(file,'utf8')));}catch{}active={...desired};for(const [role,key] of Object.entries(active)){try{if(globalShortcut.register(key,()=>{const current=Object.keys(active).find(r=>active[r]===key);if(current)handlers[current]();}))registered.add(key);}catch{}}return state();},async save(p){if(busy)throw Error('Shortcut update in progress.');const next=validate(p);busy=true;let change;try{change=bind(next);await fs.mkdir(dir,{recursive:true});await fs.writeFile(file+'.tmp',JSON.stringify(next),{mode:0o600});await fs.rename(file+'.tmp',file);apply(next,change);return state();}catch(e){if(change)for(const key of change.added)globalShortcut.unregister(key);throw e;}finally{busy=false;}}};
}
module.exports={DEFAULTS,EMERGENCY,normalize,validate,manager};
