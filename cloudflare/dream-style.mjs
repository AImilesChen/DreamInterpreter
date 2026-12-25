// Local, deterministic art direction. Only inspect the scene approved for the image provider.
// Score independent visual cues once each so repetition does not drown out the setting.
const media=[
  ['submerged','Volumetric underwater 3D render, refracted light, fine suspended detail and layered depth.',[
    /\b(underwater|submerged|beneath the (sea|waves)|ocean floor|scuba|diving)\b|海底|水下|潜水|水底/i,
    /\b(jellyfish|coral|reefs?|seabed)\b|水母|珊瑚|海床/i]],
  ['space','Cinematic science-fiction VFX, physically shaded surfaces, vast scale and precise rim lighting.',[
    /\b(planets?|asteroids?|orbit(?:ing)?|astronauts?|spaceships?|spacecraft|outer space|galax(?:y|ies)|nebulae?|comets?)\b|行星|星球|太空|宇航|飞船|宇宙|星系|彗星/i,
    /\b(zero gravity|weightless|milky way|starship)\b|失重|银河|星舰/i]],
  ['impossible','Surreal sculptural 3D scene, tactile materials, dramatic perspective and convincing contact shadows.',[
    /\b(upside down|defied gravity|levitat\w*|float(?:ed|ing)? (?:above|over|in (?:midair|the (?:air|sky)))|flew|flying|hover\w*|in midair)\b|倒悬|颠倒|悬浮|漂浮在空中|飞起来|飞过|空中飘/i,
    /\b(endless (?:stairs|staircase|corridor)|impossible|shapeshift\w*|melt(?:ing|ed) clocks?|walls? moved|maze|labyrinth)\b|无尽的楼梯|无限循环|迷宫|穿墙|变成了/i]],
  ['memory','Analog 16mm film still, fine grain, soft halation and intimate framing.',[
    /\b(childhood|grew up|as a (?:child|kid)|old home|nostalgi\w*|long ago|memories|hometown|used to live)\b|小时候|童年|故乡|老家|老宅|怀念|儿时|回忆/i,
    /\b(grandparents?|grandma|grandpa|grandmother|grandfather|grandad|late (?:father|mother|sister|brother))\b|爷爷|奶奶|外婆|外公|祖父|祖母|已故的/i]],
  ['city','Cinematic street film still, 35mm lens perspective, natural surface textures and optical depth.',[
    /\b(cit(?:y|ies)|urban|streets?|neon|alley\w*|traffic|subway|train|station|platform|skyscrapers?|highway|airport)\b|城市|街道|街头|小巷|霓虹|地铁|列车|火车|车站|高楼|机场/i,
    /\b(taxi|cars?|buses|bus|tram|motorcycle|rain[- ]soaked|headlights?)\b|出租车|汽车|公交|电车|车灯/i]],
  ['watercolor','Translucent watercolor on textured paper, wet edges, delicate pigment blooms and fine botanical detail.',[
    /\b(blossoms?|flowers?|petals?|garden|meadow|roses?|lotus|lilies|orchids?|butterfl(?:y|ies))\b|花园|花瓣|花朵|花海|开花|荷花|莲花|蝴蝶|草甸/i,
    /\b(bloom\w*|sprout\w*|budding|pollen|dew)\b|绽放|发芽|盛开|露珠/i]],
  ['landscape','Wide landscape cinematography, layered atmospheric perspective, crisp natural textures and light falloff.',[
    /\b(mountains?|peaks?|forest|pines?|woods|valley|hills?|volcano|desert|glacier|canyon|cliffs?|fields?)\b|山顶|山峰|山谷|群山|森林|树林|松树|沙漠|冰川|峡谷|悬崖|田野/i,
    /\b(lakes?|rivers?|waves?|ocean|beach|coast|shore|sea|waterfall|aurora|sunrise|sunset)\b|湖|江边|河流|瀑布|大海|海边|海面|海浪|海滩|极光|日出|日落/i]],
  ['suspense','Neo-noir film still with expressive shadow shapes, directional light and tight framing.',[
    /\b(chased|pursued|chasing me|trapped|hiding|fleeing|nightmare|panic\w*|terrified)\b|追赶|逃跑|追逐|被困|躲藏|恐慌|噩梦/i]]
];
const fallback='Cinematic still, tactile surfaces, natural light and selective focus. Let the described setting determine the visual treatment.';
const moods=[
  [/\b(afraid|anxious|frightened|terrified|panic\w*|chased|pursued|scared|uneasy)\b|害怕|恐惧|焦虑|惊慌|追赶|不安/i,'Use tighter framing and stronger contrast without adding threats.'],
  [/\b(calm|peaceful|quiet|tranquil|safe|relieved|serene)\b|平静|宁静|安静|安心|放松/i,'Use spacious framing and gentle tonal transitions.'],
  [/\b(joy\w*|happy|laugh\w*|excited|delighted)\b|开心|欢笑|兴奋|快乐/i,'Use fluid movement and lively highlights.']
];

export function artDirection(scene){
  let medium='cinema',render=fallback,best=0;
  for(const [key,description,cues] of media){
    const score=cues.filter(cue=>cue.test(scene)).length;
    if(score>best || (score===best && best>0 && medium==='memory')){medium=key;render=description;best=score;}
  }
  // Avoid imposing a single mood on a mixed or explicitly negated emotional arc.
  const feelings=moods.filter(([cue])=>cue.test(scene));
  const mood=feelings.length===1 && !/\b(not|never|no longer|wasn['’]t|without)\b|不再|没有|并不|不害怕/i.test(scene)
    ?feelings[0][1]:'';
  return {medium,direction:[render,mood].filter(Boolean).join(' ')};
}
