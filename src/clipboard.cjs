'use strict';
const plain=f=>f.every(x=>['text/plain','text','public.utf8-plain-text','public.utf16-plain-text'].includes(x));
// Never send backspaces, never overwrite rich clipboard data, never refocus for live insertion.
function guardedInsert({clipboard,capture,paste,delay=ms=>new Promise(r=>setTimeout(r,ms))}){
 let busy=false;return async(target,text)=>{if(busy)throw Error('Paste already active');busy=true;try{
  if(await capture()!==target)throw Error('Focus changed');
  if(!plain(clipboard.availableFormats()))throw Error('Rich clipboard; insertion paused');
  const before=clipboard.readText();clipboard.writeText(text);
  const stillOurs=()=>clipboard.readText()===text&&plain(clipboard.availableFormats());
  let attempted=false;
  try{if(await capture()!==target||!stillOurs())throw Error('Focus or clipboard changed');attempted=true;await paste(target);await delay(350);}
  finally{if(stillOurs()&&!attempted)clipboard.writeText(before);}
  // If paste throws, leave our text for recovery; the target may have received it.
  if(stillOurs())clipboard.writeText(before);
 }finally{busy=false;}};
}
module.exports={guardedInsert};
