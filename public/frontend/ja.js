import copy from './japanese-copy.js';

// Only site-authored strings are translated. Report text and journal entries retain their original language.
export function japaneseText(text){
  if(typeof text!=='string')return text;
  const key=text.trim().replace(/\s+/g,' ');
  return Object.hasOwn(copy,key)?text.replace(text.trim(),()=>copy[key]):text;
}
