'use strict';
const AZURE_VOICES=Object.freeze({ur:['ur-PK','ur-PK-UzmaNeural'],ps:['ps-AF','ps-AF-LatifaNeural'],fa:['fa-IR','fa-IR-DilaraNeural']});
const REGIONS=['eastus','eastus2','westus','westus2','westus3','centralus','southcentralus','westeurope','northeurope','uksouth','ukwest','southeastasia','centralindia','uaenorth','australiaeast','canadacentral','swedencentral'];
function settings(p){const enabled=p?.cloudSpeech===true;let azure=null;if(enabled&&p.azureKey){if(typeof p.azureKey!=='string'||p.azureKey.length>500||/\s/.test(p.azureKey)||!REGIONS.includes(p.azureRegion))throw Error('Enter a valid Azure key and resource region.');azure={key:p.azureKey,region:p.azureRegion};}return {enabled,azure};}
function chunks(text){const words=text.trim().split(/\s+/u),out=[];let s='';for(const w of words){if(w.length>200)throw Error('Speech text contains an oversized word.');if((s+' '+w).trim().length>200){out.push(s);s=w;}else s=(s+' '+w).trim();}if(s)out.push(s);if(out.length>5)throw Error('Reply too long for cloud speech. Read the text instead.');return out;}
const xml=t=>t.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
async function audio(r){if(!r.ok)throw Error('Speech service HTTP '+r.status);const b=new Uint8Array(await r.arrayBuffer());if(b.length<44||b.length>8*1024*1024||Buffer.from(b.subarray(0,4)).toString()!=='RIFF'||Buffer.from(b.subarray(8,12)).toString()!=='WAVE')throw Error('Invalid speech audio.');return b;}
async function synthesize({key,config,reply,signal,fetcher=fetch}){
 if(!config.enabled)throw Error('Cloud voice is not authorized.');
 const {answer,language}=reply;const requestSignal=()=>AbortSignal.any([signal,AbortSignal.timeout(30000)]);
 if(Object.hasOwn(AZURE_VOICES,language)&&config.azure){const a=config.azure;const [locale,voice]=AZURE_VOICES[language];const body='<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="'+locale+'"><voice name="'+voice+'">'+xml(answer)+'</voice></speak>';const r=await fetcher('https://'+a.region+'.tts.speech.microsoft.com/cognitiveservices/v1',{method:'POST',headers:{'Ocp-Apim-Subscription-Key':a.key,'Content-Type':'application/ssml+xml','X-Microsoft-OutputFormat':'riff-24khz-16bit-mono-pcm','User-Agent':'Vozik'},body,redirect:'error',signal:requestSignal()});return [await audio(r)];}
 if(!['en','ar'].includes(language))return [];
 const output=[];for(const input of chunks(answer)){if(signal.aborted)throw Error('Conversation stopped.');const r=await fetcher('https://api.groq.com/openai/v1/audio/speech',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({model:language==='en'?'canopylabs/orpheus-v1-english':'canopylabs/orpheus-arabic-saudi',voice:language==='en'?'troy':'fahad',input,response_format:'wav'}),redirect:'error',signal:requestSignal()});output.push(await audio(r));}return output;
}
module.exports={settings,synthesize,chunks,REGIONS};
