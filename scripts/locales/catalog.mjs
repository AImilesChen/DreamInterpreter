import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {entries,bySlug} from '../../backend/dictionary.mjs';
import {articles} from '../../content/dictionary-articles.mjs';
import prompts from '../../content/dictionary-prompts.json' with {type:'json'};
import {symbolNames} from '../../public/frontend/chinese-symbols.js';
import {chineseTerms} from '../../cloudflare/reading-zh.mjs';
import {symbolCoverAlts} from '../../content/zh/symbol-covers.mjs';
import {chineseSymbols as reviewed} from '../../content/zh/symbols.mjs';

export const work = new URL('../../.wrangler/locales/',import.meta.url);
export const hash = data=>createHash('sha256').update(JSON.stringify(data)).digest('hex');
export const read = file=>JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
export function save(file,data) {
  const temp=new URL(file.href+'.tmp');
  fs.mkdirSync(new URL('.',file),{recursive:true});
  fs.writeFileSync(temp,JSON.stringify(data,null,2)+'\n');
  fs.renameSync(temp,file);
}
const overrides={
  airplane:'gate=登机口，climb=飞机爬升，turbulence=飞机颠簸，flight=航班',
  portal:'portal=传送门',packing:'packing=收拾行李',watch:'watch（名词）=手表',bat:'bat=蝙蝠',
  party:'party=聚会',field:'field=田野',nails:'nails=指甲',branch:'branch=树枝，shoot=嫩芽',
  dress:'dress=连衣裙，hem=裙摆',slug:'slug=蛞蝓',arms:'arms=手臂',
  rat:'rat=大老鼠',mouse:'mouse=小老鼠',
  'guinea-pig':'guinea pig=豚鼠',calf:'calf=小牛',stork:'stork=白鹳',
  'haunted-house':'haunted house=闹鬼的房子',orange:'orange=橙子',roots:'roots=树根',
  'traffic-light':'traffic light=红绿灯',painting:'painting=绘画',
  suit:'suit=西装',eclipse:'eclipse=日食或月食',
  waving:'waving=挥手',buffalo:'buffalo=野牛或水牛',
};
export const zh = {code:'zh',language:'简体中文',names:symbolNames,aliases:chineseTerms,covers:symbolCoverAlts,overrides,reviewed};
export function localeConfig(code) {
  if(code==='zh')return zh;
  if(!/^[a-z]{2,3}(-[A-Za-z]{2,4})?$/.test(code))throw Error('Invalid locale');
  return {...read(new URL('terms-'+code+'.json',work)),code};
}
export function sourceFor(e) {
  const a=articles.get(e.slug), scenes=a.scenes??e.scenes;
  const links=[...new Set([...(a.related??e.related),...(prompts[e.slug]?.also??[])])].filter(s=>s!==e.slug&&bySlug.has(s));
  return {lead:a.intro??e.meaning,focus:a.lead,overview:(a.overview?.paragraphs??[]).map(t=>t.replaceAll('**','')),
    scenes:a.titles.map((title,i)=>[title,scenes[i]]),details:a.details?.rows??[],context:a.life?.sections??[],
    life:a.action,faq:a.faq,links};
}
export function catalog(config=zh){
  const sources={},jobs=new Map();
  for(const e of entries){
    const id=e.slug;
    if(config.reviewed?.[id])continue;
    const name=config.names[id];
    if(!name)throw Error('Provide glossary entry for '+id);
    const source=sourceFor(e);
    if(config.extraScenes?.[id])source.scenes.push(...config.extraScenes[id]);
    if(config.code==='zh'){
      const extra={church:'baptism',car:'garage',hugging:'kissing'}[id];
      if(extra&&!source.links.includes(extra))source.links.push(extra);
    }
    if(!config.covers?.[id])source.coverAlt=articles.get(id).coverAlt||e.title;
    if(source.scenes.length!==6)throw Error('Need six scenes: '+id);
    sources[id]=source;
    const term=config.overrides?.[id]||id.replaceAll('-',' ')+'='+name;
    function visit(v,path){
      if(Array.isArray(v))return v.forEach((x,i)=>visit(x,path+'.'+i));
      if(!v)return;
      const key=hash([config.code,config.language,term,v]);
      if(!jobs.has(key))jobs.set(key,{key,text:v,term,name,paths:[]});
      jobs.get(key).paths.push(id+'.'+path);
    }
    for(const [k,v] of Object.entries(source))if(k!=='links')visit(v,k);
  }
  return {sources,jobs:[...jobs.values()]};
}
export function cacheFile(config,engine){
  if(!/^[\w.-]+$/.test(engine))throw Error('Invalid engine name');
  return new URL(config.code+'-'+engine+'.jsonl',work);
}
export function cacheEntries(url,repair=false) {
  const map=new Map();
  if(!fs.existsSync(url))return map;
  const lines=fs.readFileSync(url,'utf8').split('\n');
  for(const [i,line] of lines.entries()){
    if(!line.trim())continue;
    try{let {key,value}=JSON.parse(line);if(key&&value)map.set(key,value);}
    catch(e){
      if(i!==lines.length-1)throw e;
      if(repair){
        fs.writeFileSync(new URL(url.href+'.partial'),line);
        fs.truncateSync(url,Buffer.byteLength(lines.slice(0,i).join('\n')+(i?'\n':'')));
      }
      return map;
    }
  }
  if(repair&&lines.at(-1))fs.appendFileSync(url,'\n');
  return map;
}

// A fresh checkout can reuse the shipped text without the local engine cache.
export function snapshot(config,engine,jobs) {
  const root=new URL('../../content/'+config.code+'/',import.meta.url);
  const manifest=new URL('batch.lock.json',root),file=new URL('batch.json',root);
  const prior=fs.existsSync(manifest)?read(manifest):{};
  const entries=fs.existsSync(file)?read(file):{};
  const fields={},available=new Map();
  for(const job of jobs){
    for(const path of job.paths){
      const value=path.split('.').reduce((a,k)=>a?.[k],entries);
      fields[path]=job.key;
      if(engine===prior.engine && prior.fields?.[path]===job.key && value)available.set(job.key,value);
    }
  }
  return {manifest,prior,available,fields};
}
