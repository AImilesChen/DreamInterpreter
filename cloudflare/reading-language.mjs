import {inGerman} from './german.mjs';
import {inSpanish} from './spanish.mjs';
import {japaneseSlugs} from '../public/frontend/japanese-symbols.js';
import {germanSlugs} from '../public/frontend/german-symbols.js';
import {spanishSlugs} from '../public/frontend/spanish-symbols.js';

// The narrative, not the interface locale or a quoted name, determines the report.
export const symbolMatchers=Object.freeze({ja:japaneseSlugs,de:germanSlugs,es:spanishSlugs});
const latinSignals={
  en:/^(?:i|my|the|was|dreamed|dreamt|dreaming|woke|saw|felt|and|of|then|with|when|you|me|we|in|had)$/,
  de:/^(?:ich|mir|mein|meine|mich|bin|habe|war|traum|träumte|geträumt|und|sah|eine?|einen|der|die|das)$/,
  es:/^(?:soñé|soñe|soñar|sueño|soñaba|me|mi|con|una?|el|los|estaba|había|las|yo|desperté|tenía|sentía|pero|cuando)$/,
  pt:/^(?:sonhei|sonhava|sonhar|sonho|sonhos|acordei|minha|meu|uma?|com|estava|tinha|vi|não|na|no|mãe|em|era|que)$/,
};
export function languageOf(value){
  const text=value.normalize('NFKC').toLowerCase();
  const kana=text.match(/[\p{Script=Hiragana}\p{Script=Katakana}]/gu)?.length||0;
  const han=text.match(/\p{Script=Han}/gu)?.length||0;
  const ko=text.match(/\p{Script=Hangul}/gu)?.length||0;
  const words=text.match(/\p{Script=Latin}+/gu)||[];
  const strength=lang=>words.filter(w=>latinSignals[lang].test(w)).length;
  const latin=Math.max(...Object.keys(latinSignals).map(strength));
  if(ko>kana&&ko>=han&&ko>=latin)return 'auto';
  if(han>kana && /我(?:梦|夢|在|看|走)|梦见|夢見了/u.test(text) && !/[をはでに]見た/u.test(text))return 'zh';
  if(latin>=2&&words.length>2*(kana+han)&&kana>0&&han+kana<=5){
    // A short station name or Japanese quotation in a longer Latin-script story.
    if(strength('en')===latin)return 'en';
    if(strength('de')===latin)return 'de';
    if(strength('es')===latin)return 'es';
    if(strength('pt')===latin)return 'pt';
  }
  if(kana&&kana+han>=latin && (kana>=han/3||/[はがをにでとしのた]/u.test(text)))return 'ja';
  if(han && han>=words.length && !ko){
    if(!kana&&/電車|終電|歯|駅|飛行機|悪夢|夢占|階段|財布|黒猫|元彼|家族旅行/u.test(text)&&!/[我梦见在了的]/u.test(text))return 'ja';
    return 'zh';
  }
  if(words.some(w=>/^(?:sonhei|sonhava|sonho|sonhar|sonhos|acordei|minha|meu|não|mãe|você|coração|avião)$/u.test(w)) &&
     strength('pt')>=Math.max(strength('es'),strength('de'),strength('en')))return 'pt';
  if(inGerman(text))return 'de';
  if(inSpanish(text))return 'es';
  if(strength('en') && words.length>han)return 'en';
  return 'auto';
}
export function japaneseReport(text){
  const kana=text.match(/[\p{Script=Hiragana}\p{Script=Katakana}]/gu)?.length||0;
  return kana>=Math.max(1,(text.match(/\p{L}/gu)?.length||0)*.16);
}
