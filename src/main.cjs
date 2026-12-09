'use strict';
const {app,BrowserWindow,ipcMain,session,clipboard,globalShortcut,screen,Tray,Menu,nativeImage,safeStorage,shell,desktopCapturer}=require('electron');
const path=require('node:path');const fs=require('node:fs/promises');const {pathToFileURL}=require('node:url');
const engine=require('./engine.cjs'),policy=require('./policy.cjs'),native=require('./native.cjs');
const {LiveSession}=require('./live.cjs');
const {RealtimeSession}=require('./realtime.cjs');const {guardedInsert}=require('./clipboard.cjs');const {createStore}=require('./dashboard-store.cjs');const {Controller}=require('./computer-control.cjs');const {windowsActions}=require('./windows-actions.cjs');
let controller,controlVoice=null,controlHotkey=false,emergencyHotkey=false,dashboard,quickSession=null,externalSession=false,win,overlay,tray,recording=false,target=null,targetAt=0,hotkeyBusy=false,quitting=false;
const page=pathToFileURL(path.join(__dirname,'index.html')).href;
function trusted(e){if(!win||e.sender!==win.webContents||e.senderFrame?.url!==page||e.senderFrame!==win.webContents.mainFrame)throw Error('Untrusted request');}
function locked(w){w.webContents.setWindowOpenHandler(()=>({action:'deny'}));w.webContents.on('will-navigate',e=>e.preventDefault());}
const secure={contextIsolation:true,nodeIntegration:false,sandbox:true,webSecurity:true};
function stopControl(){controlVoice=null;const state=controller?.stop();send('voice:control-state',state);send('voice:control-cancel',true);return state;}
function show(){if(!win||win.isDestroyed())return;win.show();win.focus();}
function send(event,p){if(win&&!win.isDestroyed())win.webContents.send(event,p);}
function setRecording(active){recording=active;if(active){const d=screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;overlay.setPosition(Math.round(d.x+(d.width-340)/2),d.y+14);overlay.webContents.send('voice:level',Array(12).fill(0));overlay.webContents.send('voice:started',Date.now());overlay.showInactive();}else overlay.hide();}
async function toggle(){if(hotkeyBusy||!win||win.isDestroyed())return;hotkeyBusy=true;try{if(controlVoice||controller?.running)return;if(recording){send('voice:shortcut','stop');return;}target=null;targetAt=0;if(!win.isFocused()){try{const t=await native.capture();if(t!==String(process.pid)&&!t.endsWith(':'+process.pid)){target=t;targetAt=Date.now();}}catch{}}send('voice:shortcut','start');}finally{hotkeyBusy=false;}}
function register(accelerator){if(typeof accelerator!=='string'||accelerator.length>100)throw Error('Invalid shortcut');const previous=appShortcut;if(accelerator===previous&&globalShortcut.isRegistered(accelerator))return true;let ok=false;try{ok=globalShortcut.register(accelerator,()=>void toggle());}catch{}if(!ok)throw Error('Shortcut unavailable. Try a different combination.');if(previous)globalShortcut.unregister(previous);appShortcut=accelerator;return true;}
let appShortcut='';
async function readDictionary(){try{return policy.validateDictionary(JSON.parse(await fs.readFile(path.join(app.getPath('userData'),'dictionary.json'),'utf8')));}catch(e){if(e.code==='ENOENT')return [];throw Error('Saved dictionary cannot be read.');}}
const insert=guardedInsert({clipboard,capture:()=>native.capture(),paste:destination=>native.paste(destination,process.platform,false)});
const dictionary=async t=>policy.applyDictionary(t,await readDictionary());
const live=new LiveSession({transcribe:engine.transcribe,transform:async (raw,p)=>{
 if(!p.quickMode||p.quickMode==='native')return raw;
 return engine.transform({provider:'groq',key:p.key,model:'openai/gpt-oss-20b',allowCloud:true,language:p.language,target:p.quickMode==='english'?'en':p.quickMode==='roman'?'ur':'auto',mode:p.quickMode==='english'?'translation':p.quickMode==='roman'?'roman':'dictation',text:raw});
},applyDictionary:dictionary,insert});
const realtime=new RealtimeSession({notify:p=>send('voice:realtime-update',p),dictionary,insert});
function takeTarget(request){if(typeof request.insert!=='boolean')throw Error('Invalid live configuration');const dest=request.insert&&target&&Date.now()-targetAt<10000?target:null;if(request.insert&&!dest)throw Error('Start live insertion with the shortcut in the destination app.');target=null;targetAt=0;return dest;}
const dashboardCheck=process.argv.includes('--voizy-dashboard-check');
let testDir;
if(dashboardCheck){testDir=require('node:fs').mkdtempSync(path.join(require('node:os').tmpdir(),'voizy-dashboard-check-'));app.setPath('userData',testDir);}
const smoke=process.argv.includes('--voizy-smoke-test');
if(smoke){
 // Isolated packaged launch check, never opens a microphone or makes AI calls.
 app.whenReady().then(async()=>{
  const timer=setTimeout(()=>app.exit(1),30000);
  try{
   win=new BrowserWindow({show:false,webPreferences:{...secure,preload:path.join(__dirname,'preload.cjs')}});locked(win);
   win.webContents.on('render-process-gone',()=>app.exit(1));
   await win.loadFile(path.join(__dirname,'index.html'));
   const ready=await win.webContents.executeJavaScript('Boolean(document.body && window.voizy && typeof window.voizy.realtimeStart === "function")');
   clearTimeout(timer);app.exit(ready?0:1);
  }catch{clearTimeout(timer);app.exit(1);}
 }).catch(()=>app.exit(1));
}else app.whenReady().then(()=>{
 session.defaultSession.setPermissionRequestHandler((wc,permission,callback,details)=>callback(wc===win?.webContents&&permission==='media'&&details.mediaTypes?.includes('audio')&&!details.mediaTypes?.includes('video')&&details.requestingUrl===page));
 session.defaultSession.setPermissionCheckHandler((wc,permission,origin,details)=>wc===win?.webContents&&permission==='media'&&details?.mediaType==='audio'&&wc.getURL()===page);
 win=new BrowserWindow({show:!dashboardCheck,width:1000,height:720,minWidth:760,minHeight:560,webPreferences:{...secure,backgroundThrottling:false,preload:path.join(__dirname,'preload.cjs')}});locked(win);
 overlay=new BrowserWindow({width:340,height:58,frame:false,transparent:true,backgroundColor:'#00000000',resizable:false,focusable:false,alwaysOnTop:true,skipTaskbar:true,show:false,webPreferences:{...secure,preload:path.join(__dirname,'overlay-preload.cjs')}});locked(overlay);overlay.setIgnoreMouseEvents(false);overlay.loadFile(path.join(__dirname,'overlay.html'));
 dashboard=createStore(app.getPath('userData'),safeStorage);
 controller=new Controller({execute:windowsActions({app,shell,desktopCapturer,screen})});
 const overlayPage=pathToFileURL(path.join(__dirname,'overlay.html')).href;
 ipcMain.handle('voice:island-action',(e,action)=>{if(e.sender!==overlay?.webContents||e.senderFrame?.url!==overlayPage||e.senderFrame!==overlay.webContents.mainFrame)throw Error('Untrusted island');if(!['stop','cancel','dashboard'].includes(action))throw Error('Invalid action');if(action==='dashboard')show();else if(action==='cancel'&&controlVoice)stopControl();else send('voice:shortcut',action);return true;});
 const bind=(channel,fn)=>ipcMain.handle(channel,(e,p)=>{trusted(e);return fn(p);});
 bind('voice:control-state',()=>({...controller.state(),hotkey:controlHotkey,emergencyHotkey}));
 bind('voice:control-enable',p=>{if(recording||live.active||realtime.active||controlVoice||controller.running)throw Error('Finish active recording or action first.');if(!emergencyHotkey)throw Error('Emergency stop shortcut unavailable. Close conflicting shortcut apps and restart Voizy.');return controller.enable(p);});
 bind('voice:control-stop',()=>stopControl());
 bind('voice:control-submit',async t=>{if(recording||controlVoice||live.active||realtime.active)throw Error('Finish recording first.');const result=await controller.submit(t);send('voice:control-state',result);return result;});
 bind('voice:control-approve',async id=>{if(recording||controlVoice||live.active||realtime.active)throw Error('Finish recording first.');const result=await controller.approve(id);send('voice:control-state',result);return result;});
 bind('voice:control-voice-start',async p=>{if(recording||controlVoice||live.active||realtime.active)throw Error('Finish existing recording.');if(p?.allowCloud!==true)throw Error('Allow Groq speech first.');const epoch=controller.ticket();const id=require('node:crypto').randomUUID();const v={id,epoch,key:null,at:Date.now()};controlVoice=v;try{v.key=await dashboard.key();if(controlVoice!==v||epoch!==controller.ticket())throw Error('Control stopped.');return id;}catch(e){if(controlVoice===v)controlVoice=null;throw e;}});
 bind('voice:control-voice-finish',async p=>{const v=controlVoice;if(!v||v.id!==p?.id)throw Error('Voice command cancelled.');if(p.cancel===true){controlVoice=null;return controller.state();}if(!v.key||v.processing)throw Error('Voice command not ready or already processing.');v.processing=true;try{if(Date.now()-v.at>45000)throw Error('Command expired.');const text=await engine.transcribe({provider:'groq',model:'whisper-large-v3-turbo',key:v.key,allowCloud:true,language:p.language,bytes:p.bytes,mime:p.mime});if(controlVoice!==v||v.epoch!==controller.ticket())throw Error('Voice command cancelled.');const result=await controller.submit(text,v.epoch);send('voice:control-state',result);return {...result,transcript:text};}finally{if(controlVoice===v)controlVoice=null;}});
 bind('voice:dashboard-show',()=>{show();return true;});bind('voice:groq-key-link',()=>shell.openExternal('https://console.groq.com/keys'));bind('voice:dashboard-state',()=>dashboard.state());bind('voice:dashboard-save',p=>dashboard.save(p));bind('voice:history-clear',()=>dashboard.clear());
 bind('voice:transcribe',p=>engine.transcribe(p));bind('voice:transform',p=>engine.transform(p));bind('voice:discover',p=>engine.discover(p));
 bind('voice:copy',t=>{if(typeof t!=='string'||t.length>60000)throw Error('Invalid text');clipboard.writeText(t);return true;});
 bind('voice:realtime-start',p=>{if(controlVoice||controller?.running||live.active||live.retiring)throw Error('Finish existing dictation or command');const dest=takeTarget(p);externalSession=!!dest;return realtime.start(p.config,dest);});
 bind('voice:realtime-frame',p=>realtime.frame(p));bind('voice:realtime-boundary',p=>realtime.boundary(p.id));bind('voice:realtime-finish',p=>realtime.finish(p.id,p.cancel===true));
 bind('voice:level',p=>{if(!Array.isArray(p)||p.length!==12||p.some(x=>typeof x!=='number'||!Number.isFinite(x)||x<0||x>1))throw Error('Invalid meter');if(recording&&overlay&&!overlay.isDestroyed())overlay.webContents.send('voice:level',p);return true;});
 bind('voice:live-start',async p=>{if(controlVoice||controller?.running||realtime.active||realtime.retiring)throw Error('Finish realtime session or command');if(!p||typeof p.insert!=='boolean')throw Error('Invalid live configuration');const dest=p.insert&&target&&Date.now()-targetAt<10000?target:null;if(p.insert&&!dest)throw Error('Start live insertion with the shortcut in the destination app.');let config=p.config;if(config?.quickMode!==undefined){if(!['native','clean','roman','english'].includes(config.quickMode)||config.provider!=='groq'||config.allowCloud!==true)throw Error('Authorize Groq dictation first.');config={provider:'groq',model:'whisper-large-v3-turbo',key:await dashboard.key(),language:config.language,allowCloud:true,quickMode:config.quickMode};}engine.validateAudioConfig(config);const id=live.start(config,dest);quickSession=config.quickMode?{id,start:Date.now()}:null;externalSession=!!dest;target=null;targetAt=0;return id;});
 bind('voice:live-segment',p=>live.segment(p));bind('voice:live-finish',async p=>{const result=live.finish(p.id,p.cancel===true);if(quickSession?.id===p.id){const q=quickSession;quickSession=null;if(result&&!p.cancel&&result.text)try{await dashboard.add(result.text,(Date.now()-q.start)/1000);send('voice:dashboard-refresh',true);}catch{send('voice:notice','Dictation finished; local history could not be saved.');}}return result;});
 bind('voice:recording',p=>{if(typeof p!=='boolean')throw Error('Invalid recording state');setRecording(p);if(!p&&!live.active&&!realtime.active&&!externalSession&&!controlVoice)show();if(!p)externalSession=false;return true;});
 bind('voice:shortcut-set',register);
 bind('voice:dictionary-get',readDictionary);bind('voice:dictionary-save',async p=>{const entries=policy.validateDictionary(p);const dir=app.getPath('userData');await fs.mkdir(dir,{recursive:true});const file=path.join(dir,'dictionary.json');await fs.writeFile(file+'.tmp',JSON.stringify(entries,null,2),{mode:0o600});await fs.rename(file+'.tmp',file);return entries;});
 bind('voice:dictionary-apply',async t=>{if(typeof t!=='string'||t.length>60000)throw Error('Invalid text');return policy.applyDictionary(t,await readDictionary());});
 bind('voice:target-clear',()=>{target=null;targetAt=0;return true;});
 bind('voice:target',()=>({available:!!target&&Date.now()-targetAt<600000,platform:process.platform}));
 bind('voice:paste',async t=>{if(typeof t!=='string'||!t.trim()||t.length>60000)throw Error('Invalid text');if(!target||Date.now()-targetAt>=600000)throw Error('No recent captured target. Start with the global shortcut in the destination app.');const captured=target;target=null;clipboard.writeText(t);win.hide();try{await native.paste(captured);return true;}catch{show();throw Error('Could not verify target focus or paste. Text remains in clipboard for manual paste.');}});
 win.on('close',e=>{if(!quitting&&tray){e.preventDefault();if(controlVoice||controller?.enabled)stopControl();if(recording)send('voice:shortcut','cancel');win.hide();}});win.on('closed',()=>{win=null;});
 try{const icon=nativeImage.createFromPath(path.join(__dirname,'tray.png'));tray=new Tray(icon);tray.setToolTip('Voizy Pro');tray.setContextMenu(Menu.buildFromTemplate([{label:'Open Voizy Pro',click:show},{label:'Start / stop recording',click:()=>{show();void toggle();}},{label:'Quit',click:()=>app.quit()}]));tray.on('click',show);}catch{}
 win.webContents.once('did-finish-load',async()=>{if(dashboardCheck){const timer=setTimeout(()=>app.exit(1),15000);try{
 const result=await win.webContents.executeJavaScript(`(async()=>{const delay=ms=>new Promise(r=>setTimeout(r,ms));await delay(500);const s=await window.voizy.dashboardState();if(s.hasKey||s.history.length)throw Error('Nonisolated test');document.getElementById('tryNow').click();await delay(150);if(document.getElementById('settingsPage').hidden)throw Error('Missing key did not open settings');document.getElementById('groqKey').value='test-fixture-key';document.getElementById('saveGroq').click();await delay(350);const saved=await window.voizy.dashboardState();if(!saved.hasKey||JSON.stringify(saved).includes('test-fixture-key'))throw Error('Key state failed');document.querySelector('[data-page="home"]').click();document.getElementById('tryNow').click();await delay(200);if(document.getElementById('settingsPage').hidden||!document.getElementById('status').textContent.includes('Allow Groq'))throw Error('Consent gate failed');document.querySelector('[data-page="history"]').click();if(document.getElementById('historyPage').hidden)throw Error('History navigation failed');document.querySelector('[data-page="control"]').click();if(document.getElementById('controlPage').hidden)throw Error('Control navigation failed');const ctrl=await window.voizy.controlState();if(ctrl.enabled)throw Error('Control enabled without permission');try{await window.voizy.controlSubmit('Open Chrome');throw Error('Disabled command accepted');}catch(e){if(!String(e.message).includes('Enable Computer Control'))throw e;}document.querySelector('[data-page="home"]').click();return 'Dashboard, key storage, navigation, control disabled gate and consent verified (no cloud calls)';})()`);
 console.log(result);clearTimeout(timer);app.exit(0);
 }catch(e){console.error(e.message);clearTimeout(timer);app.exit(1);}return;}
 try{controlHotkey=globalShortcut.register('CommandOrControl+Alt+Shift+Space',()=>{if(controlVoice&&recording){send('voice:shortcut','stop');return;}if(!recording&&!controlVoice&&!controller.running)send('voice:control-hotkey',true);});emergencyHotkey=globalShortcut.register('CommandOrControl+Alt+Shift+Escape',()=>stopControl());send('voice:control-state',{...controller.state(),hotkey:controlHotkey,emergencyHotkey});register('CommandOrControl+Alt+Space');send('voice:notice','Shortcut: Ctrl/⌘ + Alt + Space');}catch(e){send('voice:notice',e.message);}});
 win.loadFile(path.join(__dirname,'index.html'));
});app.on('activate',show);app.on('before-quit',()=>{quitting=true;controller?.stop();controlVoice=null;if(realtime.active)void realtime.finish(realtime.active.id,true);globalShortcut.unregisterAll();});app.on('window-all-closed',()=>app.quit());
