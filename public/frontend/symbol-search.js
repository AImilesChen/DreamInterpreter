import {symbolNames} from './chinese-symbols.js';
// These functions run in the browser and the Worker. Only public catalog
// records enter the index. The text being looked up never enters the index.
export const dictionaryPath='/dream-dictionary';
export const pageSize=12;
export const normalize=value=>String(value).normalize('NFKC').toLowerCase()
  .replace(/[’']/g,'').replace(/[^a-z0-9]+/g,' ').trim();

export function lookup(entries,query) {
  const q=normalize(query).replace(/^dreams? (?:of|about) /,'').replace(/ dreams?( meanings?)?$/,'').replace(/^(?:a|an|the) /,'');
  if (!q) return query.trim() ? [] : entries;
  const scored=[];
  for(const record of entries){
    const terms=[record.title, ...record.aliases].map(normalize);
    const score=terms[0]===q?0:terms.includes(q)?1:terms.some(t=>t.startsWith(q))?2:
      terms.some(t=>t.includes(' '+q))?3:q.length>=3&&terms.some(t=>t.includes(q))?4:5;
    if(score<5)scored.push({record,score});
  }
  return scored.sort((a,b)=>a.score-b.score).map(({record})=>record);
}


// Short lookup queries may contain ambiguous characters that would be too
// broad for a narrative (e.g. 马 in 马上 or 门 in 专门).
const searchOnly={
  teeth:['牙','掉了很多牙','掉了好多牙','牙都掉了','牙齒掉光','牙齿掉光','牙掉光了'],
  water:['水','大水'],ocean:['海'],cat:['貓'],door:['门','門'],ghost:['鬼'],
  'childhood-home':['以前住过的房子','小时候住的老房子','童年老屋','小時候的家'],
  chasing:['追','追杀','追殺'],exam:['没写完','考试没考好'],snake:['被蛇咬','蛇咬'],
  'former-partner':['前对象','前男友复合','前女友复合'],grandfather:['爷爷','外公'],grandmother:['奶奶','外婆'],
  dog:['犬'],fish:['魚'],horse:['馬'],tree:['樹'],chicken:['雞'],blood:['血液'],
  pregnancy:['自己怀孕了','懷孕'],flower:['花儿'],drowning:['落水','掉进水里'],koi:['锦鲤鱼'],
  wedding:['自己结婚','辦喜事','办喜事','結婚了'],childbirth:['生娃','生了娃','生了小孩','生小孩了','生兒子','生儿子','生女儿','生女兒'],
  'first-date':['第一次和他约会','第一次和她约会','約會','约会'],
  party:['同学聚会','同學聚會','朋友聚会','朋友聚會','聚餐'],
  'wedding-dress':['穿婚纱','穿婚紗','试婚纱','試婚紗'],
  proposal:['被求婚','向我求婚','跟我求婚','向她求婚','向他求婚'],
  baby:['小宝宝','小寶寶','小婴儿','小嬰兒'],mantis:['螳郎'],
  running:['跑','跑不动了'],bee:['蜂'],train:['火車'],stairs:['爬楼梯'],school:['上学'],
  shirt:['衬衣'],lion:['狮'],dove:['白鴿'],pig:['豬'],shrimp:['蝦'],
  coffee:['咖啡豆'],bridge:['橋'],boat:['船'],snow:['下雪了'],wind:['風'],worm:['蟲子'],
  firefly:['螢火蟲'],ring:['戒子'],goose:['鵝'],
};
const topics=[
  ['falling','坠落','坠落 墜落 掉下去 跌落 坠楼 跌下去 高空坠落 从高处掉下来 墜樓 摔下去'],
  ['flying','自己会飞','会飞 飞 飞行 在天上飞 飞起来 飛行 會飛 飛起來 飛'],
  ['partner-cheating','伴侣出轨','出轨 老公出轨 老婆出轨 另一半出轨 出軌'],
  ['talking-to-a-deceased-loved-one','和已故亲人说话','已故亲人 去世的亲人 过世的亲人 已故親人 去世的親人'],
].map(([slug,title,zh])=>({slug,title,zh,path:'/dream-scenarios/'+slug}));
const cache=new WeakMap();
function narrativeIndex(entries){
  if(!cache.has(entries)){
    const words=new Map();
    for(const entry of entries){
      for(const term of (entry.zh||'').split(' '))if(/^\p{Script=Han}+$/u.test(term))words.set(term,entry);
    }
    const keys=[...words.keys()].sort((a,b)=>b.length-a.length);
    cache.set(entries,{words,pattern:new RegExp(keys.join('|')||'(?!)','gu')});
  }
  return cache.get(entries);
}

export function chineseMentions(entries,text){
  const {words,pattern}=narrativeIndex(entries);
  return Array.from(text.matchAll(pattern),m=>words.get(m[0]));
}

export function lookupChinese(entries,query){
  const phrase=query.normalize('NFKC').trim().replace(/[\s\p{P}]/gu,'')
    .replace(/^(?:昨晚|昨天|总是|總是|反复|反覆|我|做梦|做夢|梦见|夢見|梦到|夢到)+/u,'')
    .replace(/(?:是什么意思|是什麼意思|什么意思|什麼意思|是什么预兆|是什麼預兆|有什么含义|代表什么|意味着什么|怎么解|怎麼解)$/u,'');
  if(!phrase)return query.trim()?[]:entries;
  if(!/\p{Script=Han}/u.test(phrase))return lookup(entries,query);
  const matches=[];
  const mentions=new Set(chineseMentions(entries,phrase));
  for(const entry of [...entries,...topics]){
    const name=symbolNames[entry.slug]||entry.title;
    const aliases=[name,...(entry.zh||'').split(' '),...(searchOnly[entry.slug]||[])].filter(Boolean);
    let best=mentions.has(entry)?35:0;
    for(const alias of aliases){
      if(phrase===alias)best=Math.max(best,alias===name?120:110);
      else if(alias.length>=2 && phrase.includes(alias))best=Math.max(best,40+alias.length*3);
      else if(alias.length===1 && (phrase==='自己'+alias||phrase===alias+'了'||phrase.endsWith('只'+alias)||phrase.endsWith('隻'+alias)))best=Math.max(best,42);
      else if(phrase.length>=2 && alias.includes(phrase))best=Math.max(best,20+phrase.length);
    }
    if(best)matches.push({entry,best});
  }
  return matches.sort((a,b)=>b.best-a.best).map(({entry})=>entry);
}

const ambiguous=new Set('back left right head arms face hands hand feet legs mouth skin eyes body nose hair heart neck foot nail watch ring floor orange party pen cup plate rose kid flat coat light cap lift suit date lap top wave fall key press'.split(' '));
export function makeMatcher(entries){
  const phrases=new Map();
  let longest=1;
  for(const record of entries){
    for(const phrase of new Set([...record.aliases,record.title])){
      const term=normalize(phrase);
      if(!term)continue;
      longest=Math.max(longest,term.split(' ').length);
      phrases.set(term,record);
    }
  }
  return function match(text,limit=4){
    const words=normalize(text).split(' ');
    const results=new Set();
    for(let start=0;start<words.length && results.size<limit;start++){
      for(let size=Math.min(longest,words.length-start);size;size--){
        const key=words.slice(start,start+size).join(' ');
        const record=phrases.get(key);
        if(!record)continue;
        const prior=words[start-1]||'';
        if(ambiguous.has(key) && !/^(?:the|an?|my|your|his|her|their|our|its|this|that|one|both|silver|gold|old|front|wedding|wooden|broken)$/.test(prior))continue;
        if(record.slug==='chasing' && /^(?:me|us|her|him|them)$/.test(words[start+size]||''))continue;
        if(record.slug==='knife' && !/\b(dinner|kitchen|table|cutlery|fork|meal)\b/.test(normalize(text)))continue;
        results.add(record);
        start+=size-1;
        break;
      }
    }
    return [...results];
  };
}
