'use strict';
const fs=require('node:fs'),path=require('node:path');
const commercial=process.env.VOZIK_COMMERCIAL_BUILD==='true';
const trustFile=path.join(__dirname,'src','license-trust.json');
if(commercial){if(process.env.VOIZY_SIGNED_RELEASE!=='true')throw Error('Commercial builds require signing.');require('./src/entitlements.cjs').manifest(JSON.parse(fs.readFileSync(trustFile,'utf8')));}
else if(fs.existsSync(trustFile))throw Error('Remove commercial trust configuration before building a beta.');
const signed=process.env.VOIZY_SIGNED_RELEASE==='true';
const requireEnv=(names)=>{for(const name of names)if(!process.env[name])throw Error(`Missing signing configuration: ${name}`);};
if(signed&&process.platform==='win32')requireEnv(['CSC_LINK','CSC_KEY_PASSWORD']);
if(signed&&process.platform==='darwin')requireEnv(['CSC_LINK','CSC_KEY_PASSWORD','APPLE_ID','APPLE_APP_SPECIFIC_PASSWORD','APPLE_TEAM_ID']);
module.exports={appId:'com.mavcodeai.voizypro',productName:'Vozik',asar:true,files:['src/**/*','package.json'],directories:{output:'dist'},forceCodeSigning:signed,publish:null,dmg:{sign:signed},win:{icon:'build/icon.ico',target:[{target:'nsis',arch:['x64']}],signAndEditExecutable:signed},nsis:{installerIcon:'build/icon.ico',uninstallerIcon:'build/icon.ico',artifactName:'vozik-windows-setup.${ext}',shortcutName:'Vozik',uninstallDisplayName:'Vozik',createStartMenuShortcut:true,deleteAppDataOnUninstall:false,oneClick:true,perMachine:false,allowToChangeInstallationDirectory:false,createDesktopShortcut:true},mac:{target:['dmg','zip'],category:'public.app-category.productivity',hardenedRuntime:true,identity:signed?undefined:null,notarize:signed,entitlements:'build/entitlements.mac.plist',entitlementsInherit:'build/entitlements.mac.plist',extendInfo:{NSMicrophoneUsageDescription:'Record speech for dictation when you start recording.',NSAppleEventsUsageDescription:'Insert dictated text into the application you selected.'}}};
