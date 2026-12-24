// No network fallback: talk only to an explicitly started local inference server.
import fs from 'node:fs';
import {setTimeout as sleep} from 'node:timers/promises';
import {catalog,cacheEntries,cacheFile,localeConfig,work,save,snapshot} from './catalog.mjs';
const [code='zh',engine='hy15-q4-v1',port='3457',parallel='48',filter='.',limit='Infinity']=process.argv.slice(2);
if(!/^\d{1,5}$/.test(port)||!/^\d+$/.test(parallel)||+parallel<1||+parallel>256)throw Error('Invalid inference options');
const config=localeConfig(code);
const {sources,jobs}=catalog(config);
const folder=new URL(code+'/',work);
save(new URL('sources.json',folder),sources);
save(new URL('jobs.json',folder),jobs);
save(new URL('terms.json',folder),{names:config.names,aliases:config.aliases,overrides:config.overrides});
const url=cacheFile(config,engine),done=cacheEntries(url,true);
const {available}=snapshot(config,engine,jobs);
const weight=p=>p.includes('.scenes.')?0:p.endsWith('.lead')?1:p.includes('.faq.')?2:p.includes('.overview.')?3:p.includes('.details.')?4:5;
const selection=new RegExp(filter);
const pending=jobs.filter(j=>!done.has(j.key)&&!available.has(j.key)&&j.paths.some(path=>selection.test(path))).sort((a,b)=>weight(a.paths[0])-weight(b.paths[0])||a.text.length-b.text.length).slice(0,+limit);
console.log({articles:Object.keys(sources).length,unique:jobs.length,cached:done.size,pending:pending.length});
if(!pending.length)process.exit(0);
const endpoint='http://127.0.0.1:'+port;
const health=await fetch(endpoint+'/health',{redirect:'error',signal:AbortSignal.timeout(5000)});
if(!health.ok)throw Error('Local model offline');
const start=Date.now();
let next=0,count=0,tokens=0,failed=0;
const fd=fs.openSync(url,'a');
async function run(){
  while(next<pending.length){
    const job=pending[next++];
    const message='以下是关于梦见「'+job.name+'」的解读，术语：'+job.term+'。\n将以下文本翻译为自然流畅的'+config.language+'，注意只需要输出翻译后的结果，不要额外解释：\n\n'+job.text;
    for(let attempt=1;attempt<=3;attempt++){
      try{
        const r=await fetch(endpoint+'/v1/chat/completions',{method:'POST',redirect:'error',signal:AbortSignal.timeout(180000),
          headers:{'Content-Type':'application/json'},body:JSON.stringify({temperature:attempt===1?0:0.25,max_tokens:Math.min(300,Math.max(48,Math.ceil(job.text.length*.95))),messages:[{role:'user',content:message}]})});
        if(!r.ok)throw Error('http '+r.status);
        const {choices,usage}=await r.json();
        const value=choices[0].message.content.trim();
        if(!value||choices[0].finish_reason==='length'||/(.{4,})\1\1/u.test(value))throw Error('Invalid translation');
        fs.writeSync(fd,JSON.stringify({key:job.key,value})+'\n');
        count++;tokens+=usage.completion_tokens;
        if(count%100===0)console.log(count,pending.length,failed,Math.round(tokens*1000/(Date.now()-start))+' tok/s',job.paths[0]);
        break;
      }catch(e){
        if(attempt===3){console.warn(job.paths[0],e.message);failed++;if(failed>=40&&failed>count/10)throw e;}
        else await sleep(250*attempt);
      }
    }
  }
}
await Promise.all(Array.from({length:+parallel},run));
fs.closeSync(fd);
console.log({count,failed,elapsed:(Date.now()-start)/1000});
if(failed)process.exitCode=1;
