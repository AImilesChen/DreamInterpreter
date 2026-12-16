import {matchSymbols} from '../backend/dictionary.mjs';
// Editorial prompts adapted from our published dictionary, scenarios,
// themes and emotions (docs/copy/02). Never use another visitor's dreams.
const library=[
  [/\b(?:snakes?|serpents?)\b|蛇/i,'Snake: consider its behaviour and the dreamer’s reaction before suggesting caution, curiosity or change.'],
  [/\b(water|rain|lake|river|ocean|sea|waves?|flood\w*|swim\w*)\b|水|海|河|湖|雨/i,'Water: consider whether the water made movement easier or harder. Calm and rising water can feel different.'],
  [/\b(teeth|tooth|dentist)\b|牙/i,'Teeth: what was the person trying to do when the change happened? Consider speech or vulnerability only if relevant.'],
  [/\b(chased|chasing|pursued|running away)\b|追赶|追逐|被追/i,'Being chased: consider distance, urgency and what the dreamer expected if caught.'],
  [/\b(fall|fell|falling)\b|坠落|掉下|跌落/i,'Falling: distinguish slipping, jumping and a change in the surroundings. Consider what happened just before the fall.'],
  [/\b(afraid|scared|fear|terrified)\b|害怕|恐惧|惊恐/i,'Fear: locate when the feeling appeared and distinguish an event from anticipation.'],
  [/\b(repeating|again|recurring)\b|反复|重复|又梦到/i,'Recurring dreams: notice what repeats and what changes, including the setting and emotion.']
];
export function readingContext(dream){
  const selected=library.filter(([pattern])=>pattern.test(dream)).map(([,note])=>note);
  for(const entry of matchSymbols(dream,4)){
    if(selected.some(note=>note.startsWith(entry.title+':')))continue;
    selected.push(entry.title+': '+entry.meaning);
  }
  selected.length=Math.min(6,selected.length);
  return selected.length?'Optional editorial lenses from our Dream Dictionary and guides. Only use relevant ones. They are not dream facts or fixed meanings. '+selected.join(' '):'';
}
