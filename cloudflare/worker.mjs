import {dictionaryAPI} from '../backend/dictionary.mjs';
import next from '../.open-next/worker.js';
import {handleApi,loopback,purge} from './api.mjs';
import {publicAssetCache} from './static-cache.mjs';

function knownToken(request,secret) {
  if (!secret || !/^[A-Za-z0-9_-]{24,}$/.test(secret)) return false;
  const provided=request.headers.get('authorization')||'';
  const expected='Basic '+btoa('preview:'+secret);
  if (provided.length!==expected.length) return false;
  let difference=0;
  for (let index=0;index<expected.length;index++) difference|=provided.charCodeAt(index)^expected.charCodeAt(index);
  return difference===0;
}

export const createWorker=(publicDocument,thumbnail)=>({
  async fetch(request,env,ctx) {
    const url=new URL(request.url);
    const local=env.DREAM_MODE==='local' && loopback(url.hostname);
    const live=env.DREAM_MODE==='production';
    if (live) {
      if (!['dreaminterpretation.online','www.dreaminterpretation.online'].includes(url.hostname)) return new Response(null,{status:404});
      if (url.origin!=='https://dreaminterpretation.online') {
        url.protocol='https:';
        url.host='dreaminterpretation.online';
        return Response.redirect(url.href,308);
      }
      if (/^\/(admin(?:\/|$)|ui-review(?:\/|$))/.test(url.pathname)) return new Response('Not found',{status:404,headers:{'X-Robots-Tag':'noindex'}});
    }
    if (!local && !live && !(url.pathname==='/api/webhooks/stripe' && request.method==='POST')) {
      if (!knownToken(request,env.DREAM_PREVIEW_TOKEN)) return new Response('Preview access is required.',{
        status:401,headers:{'WWW-Authenticate':'Basic realm="DreamInterpreter preview"','Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'},
      });
    }
    if (/^\/api\/dictionary(?:\/|$)/.test(url.pathname)) return dictionaryAPI(request);
    if (url.pathname.startsWith('/api/')) return handleApi(request,env,ctx,thumbnail &&
      ((gallery,id,width)=>thumbnail(request,ctx,gallery,id,width)));
    const page=live && publicDocument && await publicDocument(request,url,env);
    const rendered=page || await next.fetch(request,env,ctx);
    const shared=live && /^\/dreams\/[a-f0-9-]{36}$/.test(url.pathname);
    const missing=shared && !await env.DB.prepare("SELECT 1 FROM shared_posts WHERE id=? AND status='published' AND (in_gallery=1 OR ?=1)").bind(url.pathname.split('/')[2],Number(env.DREAM_MAP_ENABLED==='1')).first();
    const response=new Response(rendered.body,missing?{status:404,headers:rendered.headers}:rendered);
    if(url.pathname.startsWith('/dream-dictionary') && url.search)response.headers.set('X-Robots-Tag','noindex, follow');
    if(shared || (['/dream-art','/dream-map'].includes(url.pathname)&&url.search))response.headers.set('X-Robots-Tag','noindex, nofollow');
    if (!live || url.searchParams.has('view') || rendered.status>=400) response.headers.set('X-Robots-Tag','noindex, nofollow');
    response.headers.set('Referrer-Policy','no-referrer');
    response.headers.set('X-Content-Type-Options','nosniff');
    response.headers.set('X-Frame-Options','DENY');
    if (page) return response;
    const assetCache=live && publicAssetCache(request,url,response);
    if (assetCache) response.headers.set('Cache-Control',assetCache);
    else if (!local && (!live || !url.pathname.startsWith('/_next/static/'))) response.headers.set('Cache-Control','private, no-store, no-transform');
    return response;
  },
  scheduled(_controller,env,ctx) {ctx.waitUntil(purge(env));},
});

export default createWorker();
