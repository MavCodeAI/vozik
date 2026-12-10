'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),{execFile}=require('node:child_process'),{promisify}=require('node:util'),{randomUUID}=require('node:crypto');
const exec=promisify(execFile);
const {validatePlan}=require('./computer-control.cjs');
function windowsActions({app,shell,desktopCapturer,screen,platform=process.platform,env=process.env,run=exec,files=fs,spawn=require('node:child_process').spawn}){
 async function launch(file,args=[]){await files.access(file);return new Promise((resolve,reject)=>{const child=spawn(file,args,{detached:true,stdio:'ignore',windowsHide:false,shell:false});child.once('error',reject);child.once('spawn',()=>{child.unref();resolve();});});}
 return async a=>{
  [a]=validatePlan([a]);if(platform!=='win32')throw Error('Windows action unavailable on this platform.');
  const root=env.SystemRoot||'C:\\Windows',sys=path.win32.join(root,'System32');
  if(a.type==='open_app'){
   if(a.value==='browser'){await shell.openExternal('https://www.google.com/');return 'Browser opened';}
   const sites={youtube:'https://www.youtube.com/',whatsapp:'https://web.whatsapp.com/',chatgpt:'https://chatgpt.com/',facebook:'https://www.facebook.com/',gmail:'https://mail.google.com/',x:'https://x.com/'};if(Object.hasOwn(sites,a.value)){await shell.openExternal(sites[a.value]);return 'Website launch requested in your browser';}
   if(a.value==='settings'){await shell.openExternal('ms-settings:');return 'Settings opened';}
   if(a.value==='chrome'){const dirs=[env.ProgramFiles,env['ProgramFiles(x86)'],env.LOCALAPPDATA].filter(Boolean);for(const d of dirs){const p=path.win32.join(d,'Google','Chrome','Application','chrome.exe');try{await files.access(p);}catch{continue;}await launch(p);return 'Chrome launched';}throw Error('Chrome not found in standard installation folders.');}
   const known={notepad:path.win32.join(sys,'notepad.exe'),calculator:path.win32.join(sys,'calc.exe'),explorer:path.win32.join(root,'explorer.exe'),paint:path.win32.join(sys,'mspaint.exe')};await launch(known[a.value]);return 'App launched';
  }
  if(a.type==='open_folder'){const result=await shell.openPath(app.getPath(a.value));if(result)throw Error('Could not open the folder.');return 'Folder opened';}
  if(a.type==='search_web'||a.type==='search_youtube'){const url=new URL(a.type==='search_web'?'https://www.google.com/search':'https://www.youtube.com/results');url.searchParams.set(a.type==='search_web'?'q':'search_query',a.value);await shell.openExternal(url.href);return 'Search opened in your browser';}
  if(a.type==='screenshot'){
   const display=screen.getPrimaryDisplay(),scale=display.scaleFactor||1;
   const sources=await desktopCapturer.getSources({types:['screen'],thumbnailSize:{width:Math.round(display.size.width*scale),height:Math.round(display.size.height*scale)},fetchWindowIcons:false});
   const source=sources.find(s=>s.display_id===String(display.id));if(!source||source.thumbnail.isEmpty())throw Error('Primary screen capture unavailable.');
   const dir=path.join(app.getPath('pictures'),'Voizy Screenshots');await files.mkdir(dir,{recursive:true});const file=path.join(dir,'Screenshot-'+new Date().toISOString().replace(/[:.]/g,'-')+'-'+randomUUID()+'.png');await files.writeFile(file,source.thumbnail.toPNG(),{flag:'wx',mode:0o600});return 'Saved to Pictures / Voizy Screenshots';
  }
  const codes={volume_up:175,volume_down:174,volume_mute:173};const code=codes[a.type];if(!code)throw Error('Unsupported action');
  // Only fixed media-key commands; no spoken or AI text enters PowerShell.
  const script=String.raw`$ErrorActionPreference='Stop'
Add-Type @'
using System.Runtime.InteropServices;
public static class VoizyVolume {
 [DllImport("user32.dll")] public static extern void keybd_event(byte key,byte scan,uint flags,System.UIntPtr extra);
}
'@
[VoizyVolume]::keybd_event(`+code+String.raw`,0,0,[System.UIntPtr]::Zero)
[VoizyVolume]::keybd_event(`+code+String.raw`,0,2,[System.UIntPtr]::Zero)`;
  await run(path.win32.join(sys,'WindowsPowerShell','v1.0','powershell.exe'),['-NoProfile','-NonInteractive','-EncodedCommand',Buffer.from(script,'utf16le').toString('base64')],{windowsHide:true,timeout:8000});return 'Volume key sent';
 };
}
module.exports={windowsActions};
