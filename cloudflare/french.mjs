import {foldFrench,frenchSlugs} from '../public/frontend/french-symbols.js';

const strong=/^(?:reve|reves|revais|reveill[ea]|reveillais|cauchemar|cauchemars|rever|etais|etait|avais|voyais|marchais|courais|sentais|poursuivait|tombais|perdais|trouvais|cherchais|suis|j|je|moi|nous|vous|quelqu|puis|derriere|soudain|lorsque|peur|nuit|chez|dans|avec|quand|sous|mais|tres|apres|devant|sans|elle|une|mes|mon|aux|des|les)$/;
const common=/^(?:le|la|un|ai|ma|de|du|en|par|qui|qu|ne|me|ce|sur|se|au|quai|et|il|ses|son|avait|vu|sa|pas|plus|pour|cette|est|vers|meme|tous|tout|peut|comme|aussi|votre|vos|dont|avez|fait|toujours|encore|c|s|d|l|quels?)$/;
export function inFrench(value,other){
  const words=foldFrench(value).split(' ');
  const hits=words.filter(w=>strong.test(w)).length;
  const weak=words.filter(w=>common.test(w)).length;
  // A quoted place name or one shared article is insufficient in a longer foreign narrative.
  if(hits>=2 && hits+weak>other)return true;
  if(hits && weak>=1 && hits+weak>other && words.length<=(hits+weak)*6)return true;
  if(words.length>9||other>1)return false;
  const symbols=frenchSlugs(value);
  const hasSymbol=symbols.length>0;
  if(hasSymbol && words[0]==='un' && other===1)return true;
  if(!other && words.length===1 && hasSymbol &&
    /^(?:gare|chat|chien|cheval|dents?|maison|araignee|papillon|serpent|oiseau|ciel|reveil|voiture|pluie|soleil|lune|eau|chute|noyade|neige|mer|foret)$/.test(words[0]))return true;
  return hasSymbol && (hits>0 || (weak>0 && other===0) || /[çèœêàé]/i.test(value)&&!other) ||
    (!other && words.some(w=>/^(?:cauchemar|revais|reve|reves|rever)$/.test(w)));
}
export function frenchReport(text){
  const words=foldFrench(text).split(' ');
  return words.filter(w=>strong.test(w)||common.test(w)).length>=Math.max(2,words.length*.08)
    && words.some(w=>strong.test(w)||/^(?:votre|vos|avez|cette|peut|pourrait|qui|que|est|une|vous|dans|quand|semble|fait|et|le|il)$/.test(w));
}
