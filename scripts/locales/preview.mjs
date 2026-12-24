import {createServer} from 'node:http';
import {directory} from '../../backend/dictionary.mjs';

const listen=Number(process.env.PREVIEW_PORT||3442);
const upstream=process.env.PREVIEW_UPSTREAM?'http://127.0.0.1:'+Number(process.env.PREVIEW_UPSTREAM):process.argv.includes('--production')?'http://127.0.0.1:3451':'http://127.0.0.1:3441';
const account={id:'00000000-0000-4000-8000-000000000099',email:'reader@example.invalid'};
const records=new Map();
const readingId='00000000-0000-4000-8000-000000000098';
if(process.argv.includes('--returning'))records.set(readingId,{
  id:readingId,status:'ready',title:'雾中的白狼与湖泊 · 模拟解读',createdAt:Date.now(),locked:true,
  originalDream:'我在一片起雾的树林里遇到一只白狼。它没有靠近我，往前走了几步，又停下来看着我。我跟着它走到湖边，月光照在水面上。\n\n我在水里看见自己的倒影，转眼却变成了一个很久没见的朋友。我想追上白狼，腿却沉得迈不动。',
  result:{summary:'你从害怕白狼，到主动跟随它。转折发生在它停下来等你的时候，你第一次有了决定是否继续的余地。',symbols:'雾让你只能看清眼前短短的一段路，可到了湖边，月光却让你连水里的倒影都看得一清二楚。你跟着狼一路向前，看到的却是一个来自过去的人。也许有一段经历，在你尝试新方向时重新浮现。你最想问那位朋友的是什么？如果最难忘的是脚步突然变沉的时刻，也可以想想，当你想赶上别人时，自己是否还有时间停下来看看那片湖。'}
});
const state=()=>({mode:'production',account,characterLimit:2000,
  services:{ai:true,art:true,map:true,google:true,stripe:true},allowance:{remaining:0,limit:1},previewAvailable:!records.size,
  previewId:records.size?readingId:null,plans:{monthly:{amount:499},annual:{amount:3999,trialDays:7}},
  imageAllowance:{tier:'free',remaining:1,limit:1},agreementVersion:'preview'});

async function payload(req){
  let body='';
  for await(const chunk of req){
    body+=chunk;
    if(body.length>10000)throw Error('Preview input too large');
  }
  return JSON.parse(body||'{}');
}

createServer(async(req,res)=>{
  const method=req.method;
  const path=new URL(req.url,upstream).pathname;
  function json(value,status=200){
    res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'});
    res.end(JSON.stringify(value));
  }
  try{
    if(req.headers.host!=='127.0.0.1:'+listen)return json({message:'Local preview'},404);
    if(path==='/api/session')return json(state());
    if(path==='/api/account/readings')return json({owner:account.id,items:[...records.values()].map(r=>({...r,excerpt:r.originalDream.slice(0,80)}))});
    if(path==='/api/dictionary')return json({items:directory});
    if(path==='/api/journal'&&method==='GET')return json({entries:[],preferences:{autoSave:false,moods:[]}});
    if(path==='/api/map/summary')return json({total:0,countries:[],recentCount:0});
    if(path==='/api/interpretations'&&method==='POST'){
      const {dream,requestKey}=await payload(req);
      if(typeof dream!=='string'||dream.length>2000)return json({message:'请输入最多 2,000 字。'},400);
      const reading={id:readingId,requestKey,status:'ready',title:'潮水到达门口 · 模拟解读',createdAt:Date.now(),originalDream:dream,
        locked:true,result:{
          summary:'在这份模拟报告里，门槛把我们留心的两部分分开。水还在门外时，你可以决定是靠近还是等待。水漫进屋后，问题变成你最想保护什么。',
          symbols:'旧屋可以使人想到一种熟悉的生活方式。梦里的水缓慢上涨，当它靠近门槛，原本可以分开放的两件事情开始相互影响。你也可以回想，是看见水位在涨时就已经担心，还是必须等它真正碰到脚下，才意识到需要做出回应。这个时间差，有时像我们处理日常压力时的节奏。',
        }};
      records.set(readingId,reading);
      return setTimeout(()=>json(reading),900);
    }
    if(path==='/api/interpretations/recent')return json({items:[...records.values()]});
    if(path.startsWith('/api/interpretations/by-key/')){
      const value=[...records.values()].find(row=>row.requestKey===path.split('/').at(-1));
      return value?json(value):json({message:'没有找到该解读。',code:'result_unavailable'},404);
    }
    if(path==='/api/interpretations/'+readingId){
      if(method==='DELETE'){records.clear();return json({deleted:true});}
      return records.has(readingId)?json(records.get(readingId)):json({message:'暂无预览。'},404);
    }
    if(path.startsWith('/api/')){
      return method==='GET'?json({items:[]}):json({message:'这是本地演示，登录、付款和公开分享未连接正式服务。'},409);
    }
    if(method!=='GET')return json({message:'本地预览。'},405);
    const target=new URL(req.url,upstream);
    if(target.origin!==upstream)return json({message:'Local preview'},400);
    const r=await fetch(target,{redirect:'manual'});
    const mime=r.headers.get('content-type')||'text/plain';
    const headers={'Content-Type':mime,'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'};
    if(r.headers.has('location'))headers.Location=r.headers.get('location');
    res.writeHead(r.status,headers);
    if(mime.startsWith('text/html')){
      const marker='<aside style="position:fixed;z-index:120;bottom:0;right:0;background:#14263f;color:#fff5df;padding:8px 12px;border-radius:8px 0 0 0;font:13px system-ui">本地预览 · 模拟数据</aside>';
      res.end((await r.text()).replace('</body>',marker+'</body>'));
    }else res.end(Buffer.from(await r.arrayBuffer()));
  }catch{
    if(!res.headersSent)json({message:'本地预览暂时无法加载。'},503);
    else res.end();
  }
}).listen(listen,'127.0.0.1',()=>console.log('Chinese preview http://127.0.0.1:'+listen+'/zh'));
