(()=>{
'use strict';
const q=selector=>document.querySelector(selector);
const all=selector=>Array.from(document.querySelectorAll(selector));
const photo=q('#portrait');
function useEngraving(){
  photo.hidden=true;
  q('.plate svg').removeAttribute('hidden');
  q('.portrait').classList.add('engraving')
}
photo.addEventListener('error',useEngraving);
if(photo.complete&&!photo.naturalWidth)useEngraving();
function compose(on){
  // Keep the last word with its reference. Restore the entire editable paragraph before export.
  for(const b of all('.cite')){
    const wrap=b.parentElement;
    if(!on && wrap.classList.contains('with-ref')){
      const field=wrap.previousElementSibling;
      field.append(wrap.firstChild);
      wrap.replaceWith(b);
      field.normalize()
    }else if(on && wrap.matches('p')){
      const t=b.previousElementSibling.lastChild;
      if(!t || t.nodeType!==3)continue;
      const end=t.data.match(/[^ \n]{1,28}\s*$/u);
      if(!end || !end[0].trim())continue;
      const group=document.createElement('span');
      group.className='with-ref';
      b.before(group);
      group.append(t.splitText(end.index),b)
    }
  }
}
compose(true);
// Przypisy
function reveal(button,open){
  const note=document.getElementById(button.getAttribute('aria-controls'));
  button.setAttribute('aria-expanded',String(open));
  note.classList.toggle('open',open);note.toggleAttribute('inert',!open);
  note.setAttribute('aria-hidden',String(!open))
}
all('.cite').forEach(button=>button.addEventListener('click',()=>reveal(button,button.getAttribute('aria-expanded')!=='true')));
// Redakcja. Oddzielne pola chronią odsyłacze i skład przypisów przed usunięciem.
let editing=false,changes=false,prior=[],revision=0;
const bar=q('#toolbar'),save=q('#save'),point=q('#point');
function switchMode(){
  editing=!editing;compose(!editing);
  document.body.classList.toggle('editing',editing);bar.hidden=!editing;
  if(editing)prior=all('.cite').map(b=>b.getAttribute('aria-expanded')==='true');
  all('.cite').forEach((b,i)=>reveal(b,editing||prior[i]));
  all('[data-edit]').forEach(node=>{
    if(editing){node.setAttribute('contenteditable','true');node.setAttribute('spellcheck','true')}
    else{node.removeAttribute('contenteditable');node.removeAttribute('spellcheck')}
  });
}
point.addEventListener('dblclick',e=>{e.preventDefault();if(Date.now()-lastTouch>550)switchMode()});
let tap=0,lastTouch=0;
point.addEventListener('pointerup',e=>{
  if(e.pointerType!=='touch')return;
  const now=Date.now();lastTouch=now;if(now-tap<390){tap=0;switchMode()}else tap=now
});
document.addEventListener('keydown',e=>{
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='e'&&!e.altKey&&!e.shiftKey){
    e.preventDefault();if(!e.repeat)switchMode();return
  }
  if(e.key==='Escape'&&editing){e.preventDefault();switchMode();return}
  if(!editing)return;
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='s'){
    e.preventDefault();save.click()
  }
  if(e.key==='Enter'&&!e.isComposing&&e.target.closest('[data-edit]')){
    e.preventDefault();document.execCommand('insertLineBreak')
  }
});
document.addEventListener('paste',e=>{
  if(!editing||!e.target.closest('[data-edit]'))return;
  e.preventDefault();
  const t=e.clipboardData.getData('text/plain');
  if(t)document.execCommand('insertText',false,t)
});
document.addEventListener('drop',e=>{if(editing)e.preventDefault()});
document.addEventListener('click',e=>{
  if(editing&&e.target.closest('a')&&e.target!==save)e.preventDefault()
});
document.addEventListener('input',e=>{
  if(!editing||!e.target.closest('[data-edit]'))return;
  const mail=e.target.closest('.contact a');
  if(mail){
    const value=mail.textContent.trim();
    if(/^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(value))mail.setAttribute('href','mailto:'+value);
    else mail.removeAttribute('href')
  }
  changes=true;revision++;save.textContent='Zapisz index.html';
});
window.addEventListener('beforeunload',event=>{
  if(changes){event.preventDefault();event.returnValue=''}
});
// Zapisuje HTML wraz z odwołaniami względnymi do CSS, JS, fontów i obrazów.
function portableCopy(){
  const root=document.documentElement.cloneNode(true);
  root.querySelector('body').removeAttribute('class');
  root.querySelectorAll('script:not(#edition),iframe,object,embed').forEach(node=>node.remove());
  root.querySelectorAll('body > :not(main):not(#toolbar):not(#edition)').forEach(node=>node.remove());
  root.querySelectorAll('[data-edit]').forEach(node=>{
    node.removeAttribute('contenteditable');node.removeAttribute('spellcheck');
    node.querySelectorAll('*').forEach(child=>{
      if(!['I','EM','B','STRONG','BR','SPAN','A','SUP','SUB','CODE'].includes(child.tagName)){child.replaceWith(...child.childNodes);return}
      for(const attr of [...child.attributes]){
        if((child.tagName==='SPAN'&&attr.name==='class'&&['opening','break','verse','pair','unit'].includes(attr.value))||(attr.name==='rel'&&['author','noreferrer'].includes(attr.value))||(attr.name==='aria-hidden'&&attr.value==='true'&&child.tagName==='SPAN')||attr.name==='lang'||(attr.name==='href'&&/^(https:\/\/|mailto:)/i.test(attr.value)))continue;
        child.removeAttribute(attr.name)
      }
    })
  });
  root.querySelectorAll('aside').forEach(a=>{a.classList.remove('open');a.setAttribute('inert','');a.setAttribute('aria-hidden','true')});
  root.querySelectorAll('.cite').forEach(b=>b.setAttribute('aria-expanded','false'));
  root.querySelector('#toolbar').hidden=true;root.querySelector('#save').setAttribute('href','#');
  root.querySelector('#save').textContent='Zapisz index.html';
  root.querySelector('.plate img').hidden=false;root.querySelector('.plate svg').setAttribute('hidden','');
  root.querySelector('.credit').hidden=false;root.querySelector('.portrait').classList.remove('engraving');
  root.querySelector('title').textContent=root.querySelector('h1').textContent+' — '+root.querySelector('.deck').textContent+' | '+root.querySelector('.author').textContent.trim();
  root.querySelector('meta[name="author"]').content=root.querySelector('.author').textContent.trim();
  const socialTitle = root.querySelector('meta[property="og:title"]');
  if (socialTitle) socialTitle.content = root.querySelector('h1').textContent.trim() + '. ' + root.querySelector('.deck').textContent.trim() + '.';
  return root
}
let objectURL;
function prepareCopy(){
  const root=portableCopy();
  const data='<!doctype html>\n'+root.outerHTML;
  const url=URL.createObjectURL(new Blob([data],{type:'text/html;charset=utf-8'}));
  const previous=objectURL;
  save.href=objectURL=url;
  if(previous)setTimeout(()=>URL.revokeObjectURL(previous),45000)
}
save.addEventListener('click',event=>{
  try{
    const snapshot=revision;
    prepareCopy();
    changes=snapshot!==revision;
    save.textContent=changes?'Zapisz index.html':'Pobierz ponownie'
  }catch{
    event.preventDefault();
    save.textContent='Ponów zapis'
  }
});
save.addEventListener('contextmenu',prepareCopy);
})();
