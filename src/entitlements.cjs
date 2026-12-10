'use strict';
const {createPublicKey}=require('node:crypto');
const PRO=new Set(['voice:talk-start','voice:talk-turn','voice:talk-speech','voice:talk-configure-voice','voice:wake-start','voice:wake-turn','voice:control-enable','voice:control-submit','voice:control-approve','voice:control-voice-start','voice:control-voice-finish','voice:control-feedback','voice:screen-preview','voice:screen-analyze','voice:quick-write','voice:transform','voice:dictionary-learn','voice:dictionary-save','voice:dictionary-apply','voice:recovery-retry','voice:realtime-start']);
function manifest(value){
 if(value===null)return Object.freeze({edition:'beta',publicKey:null});
 if(!value||value.edition!=='commercial'||typeof value.publicKey!=='string'||!value.publicKey.startsWith('-----BEGIN PUBLIC KEY-----')||createPublicKey(value.publicKey).asymmetricKeyType!=='ed25519')throw Error('Invalid commercial trust configuration.');
 return Object.freeze({edition:'commercial',publicKey:value.publicKey});
}
function requiresPro(channel,p){
 if(PRO.has(channel))return true;
 if(channel==='voice:live-start')return p?.config?.quickMode!== 'native'||p?.config?.provider==='local';
 if(channel==='voice:quick-transcribe')return false;
 if(channel==='voice:prefs-save')return p?.offline===true||p?.recovery===true;
 return false;
}
async function authorize(edition,store,channel,p){
 if(edition!=='commercial'||!requiresPro(channel,p))return;
 const s=await store.state();if(!s.active||!['early','pro','business'].includes(s.plan))throw Error('An active Vozik Pro or Business license is required.');
}
module.exports={manifest,requiresPro,authorize};
