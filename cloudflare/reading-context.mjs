import {inGerman} from './german.mjs';
import {germanSlugs} from '../public/frontend/german-symbols.js';
import {inSpanish} from './spanish.mjs';
import {spanishSlugs} from '../public/frontend/spanish-symbols.js';
import {bySlug,matchSymbols} from '../backend/dictionary.mjs';
import {chineseTerms} from './reading-zh.mjs';

const aliases = new Map(Object.entries(chineseTerms).flatMap(([slug, terms]) =>
  terms.split(' ').map(name => [name, slug])));
// Names in this index are literal Han characters. Match compound nouns before their parts.
const chinesePattern = new RegExp([...aliases.keys()].sort((a,b)=>b.length-a.length).join('|'), 'gu');
const contextPhrases = [
  ['childhood-home', /(?:小时候|小时住|童年|从小|小時候).{0,12}(?:老家|房子|旧宅|老宅|的家)/u],
  ['secret-room', /(?:从未|一直没有|从没|从来没|不曾).{0,6}(?:开过|打开|进去|发现|见过).{0,4}(?:房间|屋子)|房间.{0,6}(?:从未|一直没有|从没|从来没).{0,4}(?:开过|打开|进去)/u],
  ['water', /水.{0,4}(?:涨|淹|涌|退去)|涨潮/u],
  ['ocean', /海边|海面|海洋|海岸/u],
  ['ship', /艘.{0,5}船|船.{0,5}(?:驶|离岸|远去)/u],
];
export function readingSymbols(dream) {
  const hits = new Map();
  const add = (slug, score) => hits.set(slug,(hits.get(slug)||0)+score);
  for(const [slug, pattern] of contextPhrases) if(pattern.test(dream))add(slug,2);
  for(const match of dream.matchAll(chinesePattern)){
    const slug=aliases.get(match[0]);
    add(slug,slug==='tea'||slug==='window'?0.5:1);
  }
  if(inGerman(dream))for(const slug of germanSlugs(dream))add(slug,1);
  else if(inSpanish(dream))for(const slug of spanishSlugs(dream))add(slug,1);
  else for(const entry of matchSymbols(dream,16))add(entry.slug,1);
  if(hits.has('childhood-home'))hits.delete('house');
  return [...hits].sort((a,b)=>b[1]-a[1]).slice(0,10).map(([slug])=>bySlug.get(slug));
}
// Editorial prompts adapted from our published dictionary, scenarios,
// themes and emotions (docs/copy/02). Never use another visitor's dreams.
const library=[
  [/\b(?:snakes?|serpents?)\b|蛇/i,'Snake: consider its behaviour and the dreamer’s reaction before suggesting caution, curiosity or change.'],
  [/\b(water|rain|lake|river|ocean|sea|waves?|flood\w*|swim\w*)\b|水|海|河|湖|雨/i,'Water: consider whether the water made movement easier or harder. Calm and rising water can feel different.'],
  [/\b(teeth|tooth|dentist)\b|牙/i,'Teeth: what was the person trying to do when the change happened? Consider speech or vulnerability only if relevant.'],
  [/\b(chased|chasing|pursued|running away)\b|追赶|追逐|被追/i,'Being chased: consider distance, urgency and what the dreamer expected if caught.'],
  [/\b(fall|fell|falling)\b|坠落|掉下|跌落/i,'Falling: distinguish slipping, jumping and a change in the surroundings. Consider what happened just before the fall.'],
  [/\b(afraid|scared|fear|terrified)\b|miedo|temor|asustad[oa]|害怕|恐惧|惊恐/i,'Fear: locate when the feeling appeared and distinguish an event from anticipation.'],
  [/\b(repeating|again|recurring)\b|otra vez|repetía|反复|重复|又梦到/i,'Recurring dreams: notice what repeats and what changes, including the setting and emotion.']
];
export function readingContext(dream, matches=readingSymbols(dream)){
  const selected=library.filter(([pattern])=>pattern.test(dream)).map(([,note])=>note);
  const sharedScenes=[];
  for(const entry of matches){
    const note = entry.title+': '+entry.meaning+' '+entry.question;
    const existing=selected.findIndex(line=>line.startsWith(entry.title+':'));
    if(existing<0)selected.push(note);
    else selected[existing]=note;
    // Prefer editorial examples that connect two independently matched symbols.
    // These are private prompt references, never additions to the original dream.
    for(const scene of entry.scenes){
      const terms=' '+scene.toLowerCase().replace(/[^a-z]+/g,' ')+' ';
      const overlaps=matches.filter(other=>other!==entry && other.aliases.some(alias=>
        alias.length>=3 && terms.includes(' '+alias.toLowerCase()+' ')));
      if(overlaps.length && /\?|\b(?:recall|consider|notice|compare|think about|ask yourself)\b/i.test(scene)){
        sharedScenes.push({entry,scene,overlaps});
      }
    }
  }
  const examples=new Map();
  for(const {entry,scene,overlaps} of sharedScenes.sort((a,b)=>b.overlaps.length-a.overlaps.length)){
    if(examples.has(entry.slug))continue;
    const cue=scene.split(/(?<=[.!?])\s+/).find(line=>/\?|\b(?:recall|consider|notice|compare|think about|ask yourself)\b/i.test(line));
    examples.set(entry.slug,entry.title+' / '+overlaps.map(item=>item.title).join(', ')+' (illustrative only): '+cue);
    if(examples.size===3)break;
  }
  return selected.length?'Optional editorial lenses from our Dream Dictionary and guides. Use only what fits the action and the person’s own associations. Never import a detail, feeling or event from these examples. '+[...selected.slice(0,12),...examples.values()].join(' '):'';
}
