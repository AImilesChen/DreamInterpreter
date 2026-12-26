import {portugueseText} from './pt.js';
import {frenchText} from './fr.js';
import {japaneseText} from './ja.js';
import {pageLocale} from './locale.js';
import {spanishText} from './es.js';
import {germanText} from './de.js';

const catalogs={pt:portugueseText,fr:frenchText,es:spanishText,de:germanText,ja:japaneseText};
export const hasUiCatalog=locale=>Object.hasOwn(catalogs,locale);
export function uiLabel(text, locale=pageLocale()){
  return hasUiCatalog(locale)?catalogs[locale](text):text;
}
export function formatUSD(cents){
  const amount=(cents/100).toFixed(2);
  if(pageLocale()==='pt')return 'US$ '+amount.replace('.',',');
  if(pageLocale()==='fr')return amount.replace('.',',')+' $US';
  return pageLocale()==='de'?amount.replace('.',',')+' US$':'US$'+amount;
}
