'use strict';
(function(root){
 const constraints=Object.freeze({audio:Object.freeze({echoCancellation:true,noiseSuppression:true,autoGainControl:true}),video:false});
 class CaptureCoordinator{
  constructor(acquire){this.acquire=acquire;this.active=null;}
  begin(kind){if(this.active)throw Error('Finish the active voice session first.');const token={kind,cancelled:false,stream:null};this.active=token;return token;}
  check(token){if(this.active!==token||token.cancelled)throw Error('Recording cancelled.');}
  async open(token){this.check(token);const stream=await this.acquire();if(this.active!==token||token.cancelled){stream.getTracks().forEach(t=>t.stop());throw Error('Recording cancelled.');}token.stream=stream;return stream;}
  cancel(){if(this.active)this.active.cancelled=true;}
  end(token){if(this.active!==token)return false;token.stream?.getTracks().forEach(t=>t.stop());this.active=null;return true;}
 }
 let selectedDevice='';const capture=new CaptureCoordinator(()=>navigator.mediaDevices.getUserMedia(selectedDevice?{...constraints,audio:{...constraints.audio,deviceId:{exact:selectedDevice}}}:constraints));
 function setDevice(id){if(typeof id!=='string'||id.length>512||capture.active)throw Error('Finish recording before changing microphone.');selectedDevice=id;}
 function chooseVoice(voices,language,preferred=''){const matches=voices.filter(v=>v.localService&&String(v.lang).toLowerCase().split('-')[0]===language);return matches.find(v=>v.voiceURI===preferred)||matches[0]||null;}
 function replyLanguage(text,requested,ui='en'){if(['en','ur','ar','ps','fa'].includes(requested))return requested;if(!/[\u0600-\u06ff]/u.test(text))return /\b(?:karo|kholo|khol do|kar do|pe jao|par jao|awaz)\b/i.test(text)?'ur':'en';if(/[ټډړږښڅځڼۍې]/u.test(text)||/\b(?:پرانیزه|کړه)\b/u.test(text))return 'ps';if(/(?:افتح|الصوت|ابحث|التقط|اذهب إلى|انتقل إلى)/u.test(text))return 'ar';if(/(?:باز کن|باز کنید|صدا را|جستجو|به .+ برو(?:ید)?)/u.test(text))return 'fa';if(/(?:کھولو|کھولیں|کرو|کریں|آواز)/u.test(text))return 'ur';return ['ur','ar','ps','fa'].includes(ui)?ui:'ur';}
 const responses={ur:['منصوبہ دیکھ کر چلائیں۔','حکم مکمل ہوگیا۔','حکم مکمل نہیں ہوا۔ نتیجہ دیکھیں۔'],ar:['راجع الخطة قبل التنفيذ.','تم تنفيذ الأمر.','لم يكتمل الأمر. راجع النتيجة.'],ps:['پلان له اجرا مخکې وګورئ.','امر بشپړ شو.','امر بشپړ نه شو. پایله وګورئ.'],fa:['پلان را پیش از اجرا بررسی کنید.','فرمان تکمیل شد.','فرمان تکمیل نشد. نتیجه را بررسی کنید.']};
 function feedbackText(message,language){const i=['Review the plan before running.','Command completed.','Command did not complete. Check the result.'].indexOf(message);return responses[language]?.[i]||message;}


 class TurnDetector{
  constructor({threshold=.008,silence=1000,idle=10000,limit=30000,now=Date.now}={}){Object.assign(this,{threshold,silence,idle,limit,now});this.start=now();this.last=this.start;this.heard=false;}
  update(level){const t=this.now();if(Number.isFinite(level)&&level>=this.threshold){this.heard=true;this.last=t;}if(t-this.start>=this.limit)return this.heard?'finish':'cancel';if(this.heard&&t-this.last>=this.silence)return 'finish';if(!this.heard&&t-this.start>=this.idle)return 'cancel';return null;}
 }
 function editIntent(text){const s=String(text).normalize('NFKC').trim().replace(/[.!؟?۔]+$/u,'').toLowerCase();const options={improve:['improve','improve text','بہتر کرو','بہتر کریں','حسن النص','متن ښه کړه','متن را بهتر کن'],shorten:['shorten','make it shorter','مختصر کرو','مختصر کریں','اختصر النص','متن لنډ کړه','متن را کوتاه کن'],formal:['make formal','make it formal','رسمی کرو','رسمی بنائیں','اجعله رسميا','رسمي یې کړه','رسمی کن'],translation:['translate to english','انگریزی میں ترجمہ کرو','ترجم إلى الإنجليزية','انګلیسي ته یې وژباړه','به انگلیسی ترجمه کن']};for(const [kind,words] of Object.entries(options))if(words.includes(s))return {task:kind==='improve'?'smart':kind,target:kind==='translation'?'en':undefined};return null;}
 const api={capture,CaptureCoordinator,TurnDetector,setDevice,chooseVoice,replyLanguage,feedbackText,editIntent};if(typeof module==='object')module.exports=api;else root.VozikVoice=api;
})(typeof globalThis==='object'?globalThis:this);
