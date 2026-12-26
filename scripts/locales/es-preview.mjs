// Local visual preview of the production build. No account, writes or external inference.
import {createServer} from 'node:http';
import next from 'next';
process.env.NEXT_PUBLIC_DREAM_LIVE='1';
process.env.NEXT_PUBLIC_DREAM_CF_BUILD='1';
process.env.NODE_ENV='production';
const hostname='127.0.0.1',port=3451;
const app=next({dev:false,hostname,port});
await app.prepare();
const handle=app.getRequestHandler();
createServer((req,res)=>{
  const path=new URL(req.url,'http://'+hostname).pathname;
  if(req.headers.host!==hostname+':'+port){res.writeHead(400);res.end();return;}
  if(path.startsWith('/api/')&&!path.startsWith('/api/dictionary')){
    const send=(body,status=200)=>{
      res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});
      res.end(JSON.stringify(body));
    };
    if(req.method==='GET'){
      if(path==='/api/session')return send({account:null,mode:'production',plans:{
        annual:{amount:3999,trialDays:7,interval:'year'},monthly:{amount:499,interval:'month'}},
        characterLimit:2000,allowance:{limit:1,remaining:1},services:{google:true,ai:true,art:true,map:true,stripe:true},
        imageAllowance:{tier:'free',remaining:1,limit:1}});
      if(path==='/api/gallery')return send({items:[],more:false});
      if(path==='/api/map/summary')return send({countries:[],recentCount:0,recent:[],total:0});
    }
    return send({code:'preview_only',message:'Local preview only.'},403);
  }
  return handle(req,res);
}).listen(port,hostname,()=>console.log('Local read-only preview http://'+hostname+':'+port+'/es',process.pid));
