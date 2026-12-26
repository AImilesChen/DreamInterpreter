import copy from './portuguese-copy.js';

// Only site-authored strings are translated. Report text and journal entries retain their original language.
export function portugueseText(text){
  if(typeof text!=='string')return text;
  const key=text.trim().replace(/\s+/g,' ');
  return Object.hasOwn(copy,key)?text.replace(text.trim(),()=>copy[key]):text;
}
