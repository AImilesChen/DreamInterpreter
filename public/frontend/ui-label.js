import {japaneseText} from './ja.js';
import {pageLocale} from './locale.js';
import {spanishText} from './es.js';
import {germanText} from './de.js';

const catalogs={es:spanishText,de:germanText,ja:japaneseText};
export function uiLabel(text, locale=pageLocale()){
  return Object.hasOwn(catalogs,locale)?catalogs[locale](text):text;
}
export function formatUSD(cents){
  const amount=(cents/100).toFixed(2);
  return pageLocale()==='de'?amount.replace('.',',')+' US$':'US$'+amount;
}
