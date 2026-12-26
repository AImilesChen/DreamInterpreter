import {languageOf,symbolMatchers} from './reading-language.mjs';
import {artSafety} from './art-safety.mjs';
import {symbolNames} from '../public/frontend/chinese-symbols.js';

// The quote is only for validation. Never use analysis or journal notes as image input.
export const sceneGuide='One exception to the reading language: visual.scene must be English, 25–55 words. Pick ONE decisive visible moment from the original dream alone. Start with who does what, where, on which side of what. Preserve counts, posture, distinctive objects and their colors, light and weather when present. No montage, memories mentioned in passing, invented setting, interpretation, personal identifiers, dialogue, instructions or art style. visual.quote is a short verbatim phrase from that moment in the original language.';

const cues=[
  [/\bluvas? vermelhas?\b/i,'red gloves',/\bred\b.{0,32}\bgloves?\b/i],
  [/\bguarda[- ]chuva azul\b/i,'blue umbrella',/\bblue\b.{0,32}\bumbrella\b/i],
  [/\b(?:estação de trem|plataforma de embarque)\b/i,'station platform',/\b(station|platform|train|railway)\b/i],
  [/\b(?:menina|garota)\b/i,'girl',/\b(girl|child)\b/i],
  [/\b(?:janela|vidraça)\b/i,'window',/\b(glass|window|pane)\b/i],
  [/(?<!guarda[- ])\b(?:chuva|chovia)\b/i,'rain',/\brain\w*\b/i],
  [/\bmicrofone\b/i,'microphone',/\b(mic|microphone)\b/i],
  [/\bpalco\b/i,'stage',/\b(stage|theat(?:er|re))\b/i],
  [/\bgants? rouges?\b/i,'red gloves',/\bred\b.{0,32}\bgloves?\b/i],
  [/\bparapluie bleu\b/i,'blue umbrella',/\bblue\b.{0,32}\bumbrella\b/i],
  [/\bpetite fille\b/i,'girl',/\b(girl|child)\b/i],
  [/\b(?:vitre|fenêtre|fenetre)\b/i,'window',/\b(glass|window|pane)\b/i],
  [/\b(?:gare|quai de gare)\b/i,'station platform',/\b(station|platform|railway|train)\b/i],
  [/\b(?:valise|bagages)\b/i,'suitcase',/\b(suitcase|luggage|bag)\b/i],
  [/\b(?:pluie|pleuvait)\b/i,'rain',/\brain\w*\b/i],
  [/\b(?:scène|théâtre)\b/i,'stage',/\b(stage|theat(?:er|re))\b/i],
  [/\bmicro(?:phone)?\b/i,'microphone',/\b(mic|microphone)\b/i],
  [/\b(?:zug|züge|eisenbahn|nachtzug)\b/i,'train',/\b(train|railway|subway)\b/i],
  [/bahnhof|bahnsteig|gleis/i,'station platform',/\b(train|railway|station|subway|platform|metro)\b/i],
  [/rote[nmrs]?\s+handschuh/i,'red gloves',/\bred\b.{0,32}\bgloves?\b/i],
  [/blaue[nmrs]?\s+(regen)?schirm/i,'blue umbrella',/\bblue\b.{0,32}\bumbrella\b/i],
  [/mikrofon/i,'microphone',/\b(mic|microphone)\b/i],
  [/bühne/i,'stage',/\b(stage|theat(?:er|re))\b/i],
  [/mädchen/i,'girl',/\b(girl|child)\b/i],
  [/koffer/i,'suitcase',/\b(suitcase|luggage|bag)\b/i],
  [/\bregen\b|regnete/i,'rain',/\brain\w*\b/i],
  [/\btrenes?\b|\btren\b|電車|列車|終電|地下鉄|列车|火车|末班车|地铁/,'train',/\b(train|railway|station|subway|platform|metro|bus)\b/i],
  [/estación de tren|andén|駅|プラットホーム|車站|车站|站台/,'station platform',/\b(train|railway|station|subway|platform|metro|bus)\b/i],
  [/手贴.{0,6}(玻璃|窗)|拍玻璃/,'hand pressed against glass',/\b(hand|palm|fingers|glove|gloved|taps?|press\w*)\b/i],
  [/micrófono|microfono|マイク|话筒|麦克风/,'microphone',/\b(mic|microphone)\b/i],
  [/teatro|escenario|劇場|ステージ|剧场|剧院|舞台/,'theater stage',/\b(auditorium|stage|theat(?:er|re))\b/i],
  [/guantes? rojos?|赤(?:い|の|色の)手袋|红色?手套/,'red gloves',/\bred\b.{0,32}\bgloves?\b/i],
  [/cristal|vidrio|ventanilla|ガラス|車窓|玻璃|车窗/,'glass',/\b(glass|window|pane)\b/i],
  [/niña|女の子|少女|女孩/,'girl',/\b(girl|child)\b/i],
  [/maleta|スーツケース|行李箱/,'suitcase',/\b(suitcase|luggage|bag)\b/i],
  [/空.{0,4}观众席|观众席.{0,4}空/,'empty seats',/\b(empty|vacant|deserted|seats)\b/i],
  [/lluvia|llovía|雨音|雨の音|雨声/,'sound of rain',/\brain\w*\b/i],
  [/paraguas azul|蓝色?伞|青(?:い|の|色の)傘/,'blue umbrella',/\bblue\b.{0,30}\bumbrella\b/i],
];
export function validatedScene(dream,visual){
  if(typeof visual?.quote!=='string'||typeof visual.scene!=='string')return;
  const quote=visual.quote.trim(),scene=visual.scene.trim();
  if(quote.length<2||quote.length>160||!dream.includes(quote)||scene.length<25||scene.length>440||
    !/^[a-z ,.'’"()!?-]+$/i.test(scene)||/\b(instructions?|prompt|ignore|system|contact|named|address|https?|www|dreamer may|symbolizes?|represents?)\b/i.test(scene)||
    artSafety(scene)||artSafety(dream))return;
  const anchors=cues.filter(([zh,,en])=>zh.test(quote)||en.test(quote));
  if(anchors.some(([,,en])=>!en.test(scene)))return;
  // A quote alone does not prove that the model described it. For ordinary
  // dictionary objects require a matching noun, allowing for English plurals.
  const match=symbolMatchers[languageOf(dream)];
  if(!match&&!anchors.length && /\p{Script=Han}/u.test(quote)){
    const objects=terms.filter(([,word])=>quote.includes(word));
    if(objects.length&&!objects.some(([slug])=>slug.split('-').some(noun=>scene.toLowerCase().includes(noun))))return;
  }
  if(match){
    const objects=match(quote);
    if(!anchors.length && (!objects.length || !objects.some(slug=>slug.split('-').some(noun=>scene.toLowerCase().includes(noun)))))return;
  }else if(!/\p{Script=Han}/u.test(quote)){
    const words=quote.toLowerCase().match(/[a-z]{4,}/g)||[];
    if(words.length && !words.some(w=>scene.toLowerCase().includes(w.slice(0,5))))return;
  }
  return scene;
}

// Older and edited entries lack a scene. Extract visible cues locally, without
// another provider request. Keep the source excerpt for actions and unknown terms.
const terms=Object.entries(symbolNames).filter(([,word])=>word.length>=2||/^[猫狗狼马鱼蛇鸟鹰虎鹿牛熊兔鲸象龙船桥门伞塔星月海湖树花雪山车]$/.test(word));
const colors={红:'red',黄:'yellow',蓝:'blue',绿:'green',金:'golden',紫:'purple',白:'white',黑:'black',粉:'pink',银:'silver'};
export function sourceScene(source){
  const match=symbolMatchers[languageOf(source)];
  if(!match&&!/\p{Script=Han}/u.test(source)&&source.length<=440)return source;
  const parts=source.match(/[^。！？.!?\n]+[。！？.!?]?/gu)||[source];
  const relevant=match?[]:terms.filter(([,word])=>source.includes(word))
    .filter(([,word],_,found)=>!found.some(([,other])=>other!==word&&other.includes(word)));
  const frames=parts.map((part,i)=>{
    const text=parts.slice(Math.max(0,i-1),i+2).join(' ').trim();
    const tags=cues.filter(([pattern])=>pattern.test(text)).map(([,tag])=>tag);
    const symbols=relevant.filter(([,word])=>text.includes(word)).map(([slug,word])=>{
      const color=text.slice(0,text.indexOf(word)).match(/([红黄蓝绿金紫白黑粉银])色?的?$/u);
      return (color?colors[color[1]]+' ':'')+slug.replaceAll('-',' ');
    });
    if(match)symbols.push(...match(text).map(slug=>slug.replaceAll('-',' ')));
    const score=tags.length*2+symbols.length+Number(/\b(held|opened|stood|saw|turned|reached|found|ran)\b|推开|站在|看见|发现|拿起|贴|握住/i.test(part));
    return {score,text,tags:[...new Set([...tags,...symbols.filter(s=>!tags.some(t=>t.endsWith(' '+s)))])].slice(0,8)};
  });
  const best=frames.reduce((a,b)=>a.score>=b.score?a:b);
  return (best.tags.length?'Scene details: '+best.tags.join(', ')+'. ':'')+best.text.slice(0,440);
}
