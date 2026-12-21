/** Local journal review. In-memory, fictional account, no external services. */
import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {extname} from 'node:path';
import {connectD1} from '../cloudflare/d1.mjs';
import {createD1Service} from '../cloudflare/service.mjs';
import {makeHandler} from '../backend/http.mjs';
import {directory} from '../backend/dictionary.mjs';
const port=Number(process.argv[2]||3378),origin='http://127.0.0.1:'+port;
const accountMode=process.argv[3]||'member';
const sqlite=new DatabaseSync(':memory:');
for(const file of readdirSync('cloudflare/migrations').filter(f=>f.endsWith('.sql')).sort())sqlite.exec(readFileSync('cloudflare/migrations/'+file,'utf8'));
const db=connectD1({
  prepare(sql){
    const s=sqlite.prepare(sql);
    return {bind:(...values)=>({
      first:()=>s.get(...values),all:()=>({results:s.all(...values)}),run:()=>({meta:s.run(...values)})
    })};
  },
  batch(commands){
    sqlite.exec('BEGIN IMMEDIATE');
    try{const results=commands.map(c=>c.run());sqlite.exec('COMMIT');return results;}
    catch(e){sqlite.exec('ROLLBACK');throw e;}
  }
});
const {screens,routes}=JSON.parse(readFileSync('generated/design.json','utf8'));
const formats={'.js':'text/javascript','.css':'text/css','.woff2':'font/woff2','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml'};
const samples=[
  ['The train that waited for me','I ran down a deserted platform under the moon. The train waited until I could catch my breath. Through the window I could see the lake.','Hopeful','platform.webp','Everyone else was seated, yet the train waited. The relief of being expected stands out more than the fear of arriving late.'],
  ['Two moons over the bay','One moon was in the sky and one in the water. A train crossed the bridge as I watched the reflection disappear.','Curious','collection/moon-0c9ddc76a582-small.webp','You could watch both moons until the train passed. What can you see when you have time to pause?'],
  ['A whale above the clouds','From the boat I watched a whale drift over the stars. I was surprised that I could hear its song.','Calm','sky-whale.webp','The whale is far away but its song reaches you. The distance felt comfortable in this dream.'],
  ['The room filled with water','I opened a glass door and watched the water rush toward the window. The room stayed dry.','Anxious','tide.webp','The glass gave you protection and a view of the approaching water at the same time.'],
  ['A quiet path','I followed a path through the forest. A silver moon rose above the lake.','Calm','collection/forest-1b1c6a28cb9f-small.webp'],
  ['My grandfather’s key','He handed me a key and pointed to a door. Behind it I could hear water.','Curious'],
  ['A boat at dawn','I was in a boat on a lake when the sun came out.','Calm']
];
const now=Date.now();
const svc=createD1Service(db,{local:true,artists:{},production:true,model:async dream=>{
  const [title,,,,summary]=samples.find(row=>row[1]===dream)||[];
  return {model:'fictional',result:{title:title||'Local sample',summary:summary||'Local preview using fictional data.',symbols:'Notice the detail you returned to.',questions:['What did you feel when the scene changed?'],emotion:'Recall how the dream ended.',scenes:'Which moment would you like to revisit?',details:dream}};
}});
const guest=await svc.identify();
const token=await svc.finishLogin(guest,(await svc.requestLogin(guest,'sample@example.test')).localToken);
const person=await svc.identify(guest.visitor,token);
const owner=person.account.id;
if(accountMode==='member')await db.exec("INSERT INTO subscriptions VALUES (?,'local','fixture',NULL,'annual','active',1,?,?,?)",owner,now-86400000,now+300*86400000,now);
if(accountMode!=='empty'){
  const day=new Date(now);
  if(accountMode==='member'){
    const previous=new Date(now);
    previous.setUTCDate(0);
    await svc.writeEntry(person,null,{title:'The last train home',description:'The moon was rising as I watched the train leave without me.',
      mood:'Anxious',date:previous.toISOString().slice(0,10)});
  }
  for(const [i,[title,description,mood,image,summary]] of samples.entries()){
    const d=new Date(day);
    d.setUTCDate(Math.max(1,day.getUTCDate()-[0,1,3,5,7,9,12][i]));
    const e=await svc.writeEntry(person,null,{title,description,mood,date:d.toISOString().slice(0,10)});
    if(summary&&(!i||accountMode==='member'))await svc.interpret(person,{entryId:e.id,dream:description,requestKey:crypto.randomUUID(),consent:true});
    if(i===1||i===4)await svc.journalTools.favorite(person,e.id,{favorite:true,expectedOwner:owner});
    if(!i)await svc.reflections(person,e.id,'POST',{id:crypto.randomUUID(),text:'I remember the relief when the driver smiled. I have been rushing through the mornings lately.'});
    if(image){
      const id=crypto.randomUUID();
      await db.exec(`INSERT INTO dream_art(id,account_id,entry_id,entry_version,request_key,quota_key,style,model,created_at,consent_version,status,image_data)
        VALUES(?,?,?,?,?,'demo','auto','local',?,'demo','ready',?)`,id,owner,e.id,e.updatedAt,id,now,readFileSync('public/ui/assets/'+image,'base64'));
    }
  }
}
const handler=makeHandler({service:svc,origin,production:true});
createServer(async(req,res)=>{
  const send=(code,type,data)=>{res.writeHead(code,{'content-type':type,'cache-control':'private,no-store','content-security-policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'self'; form-action 'self'; base-uri 'none'"});res.end(data);};
  const json=(data,code=200)=>send(code,'application/json',JSON.stringify(data));
  if(req.headers.host!=='127.0.0.1:'+port)return send(403,'text/plain','Local preview only');
  const {pathname:path,searchParams:q}=new URL(req.url,origin);
  try{
    if(path==='/ui/routes.json')return json(routes);
    if(path==='/api/dictionary')return json({items:directory});
    if(path==='/api/session')return json({...await svc.status(person),mode:'production'});
    if(path==='/api/gallery/mine')return json({items:[],more:false});
    if(path.startsWith('/api/')){
      if(!/^\/api\/(journal|account\/readings|art|interpretations|gallery)(\/|$)/.test(path)||
        (req.method!=='GET'&&!path.startsWith('/api/journal')&&path!=='/api/interpretations'))return json({message:'Local preview only.'},403);
      let body='';
      for await(const chunk of req)body+=chunk;
      const request=new Request(origin+req.url,{method:req.method,headers:{origin:req.headers.origin||'','content-type':req.headers['content-type']||'',
        cookie:'dream_visitor='+guest.visitor+'; dream_session='+token},body:body||undefined});
      const result=await handler(request,path.slice(5).split('/'));
      return send(result.status,path.endsWith('/image')?'image/webp':result.headers.get('content-type'),Buffer.from(await result.arrayBuffer()));
    }
    if(/^\/(?:ui|frontend|app|dictionary-symbols)\/[\w\-/]+\.[a-z0-9]+$/i.test(path)||path==='/moonwave.webp'||path==='/google-signin.png'){
      const type=formats[extname(path)];if(type)return send(200,type,readFileSync(path.startsWith('/app/')?path.slice(1):'public'+path));
    }
    if(path==='/mobile')return send(200,'text/html','<style>body{background:#081425;margin:0}iframe{border:0}</style>'+[390,320].map(w=>'<iframe src="/account?view=journal" width="'+w+'" height="950"></iframe>').join(''));
    const id=path==='/account'?q.get('view')||'signin':path==='/dream-interpretation'?q.get('view')||'result':path==='/'?'home':null;
    if(['journal','journal-empty','entry','edit-entry','new','delete-entry','signin','saved','result','home'].includes(id)){
      const s=screens[id],styles=['globals','art-center','art-collection','dictionary','spaceship','dream-detail','home','deep-reading','account','journal'];
      return send(200,'text/html; charset=utf-8','<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Dream Journal · Sample data</title><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/ui/system/site.css">'+styles.map(n=>'<link rel="stylesheet" href="/app/'+n+'.css">').join('')+'</head><body><div class="app-screen '+s.theme+'" data-screen="'+id+'" data-staff="false" data-access="account" data-integration="true"><div class="screen-content">'+(id==='result'?s.readingHtml:s.html)+'</div></div><script type="module" src="/frontend/index.js"></script></body></html>');
    }
  }catch{return json({message:'Preview resource unavailable.'},404);}
  return send(404,'text/html','Local journal preview only. <a href="/account?view=journal">Back to journal</a>');
}).listen(port,'127.0.0.1',()=>console.log(origin+'/account?view=journal'));
