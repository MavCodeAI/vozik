'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),{randomUUID}=require('node:crypto');
const MAX=8,MAX_BYTES=640000;
function valid(bytes){return bytes instanceof Uint8Array&&bytes.length>=44&&bytes.length<=MAX_BYTES&&Buffer.from(bytes.subarray(0,4)).toString()==='RIFF'&&Buffer.from(bytes.subarray(8,12)).toString()==='WAVE';}
function createRecovery(){let rows=[],busy=false;return {
 list:()=>rows.map(({id,at,language,provider})=>({id,at,language,provider})),
 add(bytes,config){if(!valid(bytes)||config.recovery!==true||rows.length>=MAX)return false;rows.push({id:randomUUID(),at:Date.now(),language:config.language,provider:config.provider,bytes:Uint8Array.from(bytes)});return true;},
 clear(){if(busy)throw Error('Retry in progress.');rows=[];},
 async retry(id,config,transcribe){if(busy)throw Error('Retry in progress.');const row=rows.find(r=>r.id===id);if(!row)throw Error('Recording no longer available.');if(config.provider!==row.provider)throw Error('Select the original speech provider before retrying.');busy=true;try{const text=await transcribe({...config,language:row.language,bytes:row.bytes,mime:'audio/wav'});rows=rows.filter(r=>r!==row);return text;}finally{busy=false;}}
};}
module.exports={createRecovery};
