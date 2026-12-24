import {save,work,cacheEntries,cacheFile,localeConfig,catalog,hash,snapshot} from './catalog.mjs';
import {polish,errors,editMap} from './quality.mjs';

const [code='zh',engine='hy15-q4-v1',option]=process.argv.slice(2);
const checking=option==='--check';
const config=localeConfig(code),zh=code==='zh';
const {jobs,sources}=catalog(config);
const {manifest,prior:locked,available,fields}=snapshot(config,engine,jobs);
const cache=cacheEntries(cacheFile(config,engine));
const alternative=cacheEntries(cacheFile(config,'madlad-v1'));
const folder=new URL(code+'/',work);
const content=new URL('../../content/'+code+'/',import.meta.url);
const edits=editMap(['draft-edits.txt','phrase-edits.txt'].map(s=>new URL(s,content)));
const batch={},issues=[],flags=[],stats={engine:0,editorial:0,alternate:0,normalized:0,missing:0};
const jobByPath=new Map(jobs.flatMap(job=>job.paths.map(path=>[path,job])));
const report=(path,why,source,value)=>({path,why,source,value});
for(const key of edits.keys()){
  if(!jobByPath.has(key)&&!config.reviewed?.[key.split('.')[0]])throw Error('Unknown edit '+key);
}
for(const [id,source] of Object.entries(sources)){
  const entry={name:config.names[id],coverAlt:config.covers?.[id],links:source.links};
  function convert(v,key){
    if(Array.isArray(v))return v.map((item,i)=>convert(item,key+'.'+i));
    if(!v)return '';
    const path=id+'.'+key;
    const job=jobByPath.get(path);
    const generated=cache.get(job.key)??available.get(job.key);
    const custom=edits.get(path);
    if(custom&&locked.fields?.[path]&&locked.fields[path]!==job.key&&locked.edits?.[path]===hash(custom))
      issues.push(report(path,'英文原文或术语变更，请复核原有人工修订',v,custom));
    const fallback=alternative.get(job.key);
    const check=t=>zh?errors(t,path,v):!t||t===v?['missing']:[];
    let origin=custom?'editorial':'engine';
    let value=custom??(zh&&cache.has(job.key)?polish(generated,path,v):generated||'');
    if(!custom&&check(value).length&&fallback){
      const other=zh?polish(fallback,path,v):fallback;
      if(!check(other).length){
        origin='alternate';
        value=other;
        flags.push(report(path,'备选译文',v,value));
      }
    }
    if(!value)stats.missing++;
    if(origin==='engine'&&generated&&value!==generated)stats.normalized++;
    stats[origin]++;
    const bad=check(value);
    if(bad.length)issues.push(report(path,bad.join('、'),v,value));
    if(zh&&value&&!custom){
      const suspicious=[
        [/\b(?:not|never|cannot|can't|doesn't|isn't|don't)\b/i.test(v)&&!/[不未没无非别非难勿免缺否莫而非并非避另]|无法|很少|不能|切勿|与其/.test(value),'核对否定语气'],
        [v.length>120&&(value.length/v.length<0.21||value.length/v.length>0.8),'长度异常'],
        [/注定|必将|预示着你会|预言了|一定会|确诊|将会发生|预兆着|治愈疾病/.test(value),'核对断言'],
        [/译文|术语|上下文|翻译成|梦想|醒醒|睡醒的生活|觉醒的生活|清醒的生活|清醒时的生活|受试者|数据包|数据库|字面意义上/.test(value),'疑似直译'],
      ];
      for(const [flag,why] of suspicious)if(flag)flags.push(report(path,why,v,value));
    }
    return value;
  }
  for(const [field,v] of Object.entries(source))if(field!=='links')entry[field]=convert(v,field);
  if(new Set(entry.scenes.map(([title])=>title)).size!==6||new Set(entry.scenes.map(([,body])=>body)).size!==6)issues.push({path:id,why:'重复场景'});
  if(!entry.links.length||!entry.faq.length||!entry.coverAlt||entry.links.some(s=>!config.names[s]))issues.push({path:id,why:'缺少内链、图片说明或 FAQ'});
  batch[id]=entry;
}
const summary={code,engine,sourceHash:hash(sources),articles:Object.keys(batch).length,locked:Object.keys(config.reviewed||{}).length,
  scenes:Object.values(batch).reduce((n,a)=>n+a.scenes.length,0),unique:jobs.length,stats,issues:issues.length,flags:flags.length};
save(new URL('quality.json',folder),{summary,issues,flags});
console.log(summary);
if(issues.length||stats.missing||flags.length)process.exitCode=1;
if(!checking&&!process.exitCode){
  save(new URL('batch.json',content),batch);
  save(manifest,{engine,fields,edits:Object.fromEntries([...edits].map(([k,v])=>[k,hash(v)]))});
}
if(checking)save(new URL('candidate.json',folder),batch);
