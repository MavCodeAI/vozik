'use strict';
(()=>{
const $=id=>document.getElementById(id);let rows=[],saving=false;
const say=t=>$('snippetStatus').textContent=VozikLocale.t(t);
function render(){const root=$('snippetRows');root.replaceChildren();rows.forEach((r,i)=>{const line=document.createElement('div'),label=document.createElement('p'),edit=document.createElement('button'),remove=document.createElement('button');label.dir='auto';label.textContent=r.phrase;edit.textContent=VozikLocale.t('Edit');remove.textContent=VozikLocale.t('Delete');edit.className=remove.className='secondary';edit.onclick=()=>{$('snippetPhrase').value=r.phrase;$('snippetText').value=r.text;};remove.onclick=()=>{if(confirm(VozikLocale.t('Delete snippet?')))void save(rows.filter((_,j)=>i!==j));};line.append(label,edit,remove);root.append(line);});}
async function save(next){if(saving)return;saving=true;$('snippetSave').disabled=true;try{rows=await api.saveSnippets(next);render();say('Saved.');$('snippetPhrase').value='';$('snippetText').value='';}catch(e){say(e.message);}finally{saving=false;$('snippetSave').disabled=false;}}
$('snippetSave').onclick=()=>{const phrase=$('snippetPhrase').value.trim().normalize('NFKC').toLocaleLowerCase('en').replace(/[.!؟?۔،]+$/u,'').replace(/\s+/gu,' ');void save([...rows.filter(r=>r.phrase!==phrase),{phrase,text:$('snippetText').value}]);};
api.snippets().then(r=>{rows=r;render();}).catch(e=>say(e.message));
})();
