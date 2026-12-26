import {germanSlugs} from '../public/frontend/german-symbols.js';

const indicators=/^(ich|mich|mir|du|dich|dir|mein(?:e[rsnm]?)?|dein(?:e[rsnm]?)?|wir|bin|bist|sind|ist|hatte|habe|konnte|wurde|hinter|und|aber|ein(?:e[rsnm]?)?|der|die|das|dem|den|durch|auf|mit|über|aus|im|nicht|von|einem|dann|dass|vor|als|sehr|beim|nach|plötzlich|wieder|noch|dort|sah|fühlte|hat|fiel|lief|wollte|ging|kam)$/;
export function inGerman(value){
  const words=value.toLowerCase().match(/\p{L}+/gu)||[];
  let de=0, other=0;
  for(const w of words){
    if(/^(?:traum|albtraum|traeumte|träumte|träume|geträumt|getraeumt|aufgewacht|erwachte|verfolgt|träumen)$/.test(w))de+=3;
    else if(indicators.test(w))de++;
    else if(/^(war|stand|an)$/.test(w)&&words.includes('ich'))de++;
    if(/^(i|my|me|the|was|and|with|dreamt|dreamed|when|could|saw|from|el|un|una|soñé|estaba|que|cuando|en|con|y|mi|los|las)$/.test(w))other++;
  }
  return de>other && (de>=2 || (de===1 && germanSlugs(value).length>0)) ||
    (!other && words.length<8 && /[äöüß]/i.test(value) && germanSlugs(value).length>0);
}

export function germanReport(text){
  const words=text.toLowerCase().match(/\p{L}+/gu)||[];
  const count=words.filter(w=>indicators.test(w)||/^(traum|vielleicht|könnte|wenn|auch|etwas|oder|sich|wie|was|kann|zu)$/.test(w)).length;
  return count>=Math.max(2,words.length*.045) && !/\p{Script=Han}/u.test(text);
}
