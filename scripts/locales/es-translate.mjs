import fs from 'node:fs';
import {entries} from '../../backend/dictionary.mjs';
import {sourceFor,hash} from './catalog.mjs';

// Only site-authored copy. Never use a production API, account or reading.
const folder=new URL('../../.wrangler/locales/es/',import.meta.url);
fs.mkdirSync(folder,{recursive:true});
const [group='dictionary',port='3461',parallel='54']=process.argv.slice(2);
if(!/^[a-z-]+$/.test(group)||!/^\d{4,5}$/.test(port))throw Error('Invalid locale work options');
const cache=new URL(group+'.jsonl',folder);
const done=new Set(fs.existsSync(cache)?fs.readFileSync(cache,'utf8').trim().split('\n').filter(Boolean).map(line=>JSON.parse(line)[0]):[]);
const jobs=new Map();
function collect(value,context,path){
  if(Array.isArray(value))return value.forEach((x,i)=>collect(x,context,path+'.'+i));
  if(!value)return;
  if(typeof value!=='string')throw Error(path);
  const key=hash(['en','es','hy15-tú-v1',context,value]);
  if(!done.has(key))jobs.set(key,{key,context,value,path});
}
if(group==='dictionary'){
  for(const e of entries)for(const [field,value] of Object.entries(sourceFor(e))){
    if(field!=='links')collect(value,e.slug,e.slug+'.'+field);
  }
}else{
  const labels=JSON.parse(fs.readFileSync(new URL(group+'.json',folder),'utf8').replace(/^\uFEFF/,''));
  for(const label of labels)collect(label,group,group);
}
const queue=Array.from(jobs.values());
let next=0,count=0,errors=0,tokens=0;
const start=Date.now();
console.log(group,queue.length);
const fd=fs.openSync(cache,'a');
async function work(){
  while(next<queue.length){
    const {key,context,value,path}=queue[next++];
    const prompt='Translate the following segment into Spanish, without additional explanation. Use neutral Spanish and informal tú. Context: '+(group==='dictionary'?'a dream about '+context.replaceAll('-',' '):'a dream interpretation website')+'.\n\n'+value;
    for(let i=0;i<3;i++)try{
      const r=await fetch('http://127.0.0.1:'+port+'/v1/chat/completions',{redirect:'error',method:'POST',signal:AbortSignal.timeout(150000),headers:{'Content-Type':'application/json'},body:JSON.stringify({messages:[{role:'user',content:prompt}],temperature:i?.2:0,max_tokens:Math.min(410,Math.max(40,Math.ceil(value.length*.62)))})});
      if(!r.ok)throw Error('http '+r.status);
      const {usage,choices}=await r.json(),text=choices[0].message.content.trim();
      if(!text||choices[0].finish_reason==='length'||/(.{5,})\1\1/u.test(text))throw Error('Truncated');
      fs.writeSync(fd,JSON.stringify([key,text])+'\n');
      tokens+=usage.completion_tokens;
      if(++count%250===0)console.log(count,queue.length,errors,Math.round(tokens*1000/(Date.now()-start)),path);
      break;
    }catch(e){if(i===2){console.log('failed',path,e.message);if(++errors>60)throw e;}}
  }
}
await Promise.all(Array.from({length:+parallel},work));
fs.closeSync(fd);
console.log({count,errors});
