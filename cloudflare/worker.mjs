import next from '../.open-next/worker.js';
import {handleApi,loopback,purge} from './api.mjs';

function knownToken(request,secret) {
  if (!secret || !/^[A-Za-z0-9_-]{24,}$/.test(secret)) return false;
  const provided=request.headers.get('authorization')||'';
  const expected='Basic '+btoa('preview:'+secret);
  if (provided.length!==expected.length) return false;
  let difference=0;
  for (let index=0;index<expected.length;index++) difference|=provided.charCodeAt(index)^expected.charCodeAt(index);
  return difference===0;
}

export default {
  async fetch(request,env,ctx) {
    const url=new URL(request.url);
    const local=env.DREAM_MODE==='local' && loopback(url.hostname);
    if (!local && !(url.pathname==='/api/webhooks/stripe' && request.method==='POST')) {
      if (!knownToken(request,env.DREAM_PREVIEW_TOKEN)) return new Response('Preview access is required.',{
        status:401,headers:{'WWW-Authenticate':'Basic realm="DreamInterpreter preview"','Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'},
      });
    }
    if (url.pathname.startsWith('/api/')) return handleApi(request,env);
    const rendered=await next.fetch(request,env,ctx);
    const response=new Response(rendered.body,rendered);
    response.headers.set('X-Robots-Tag','noindex, nofollow');
    response.headers.set('Referrer-Policy','no-referrer');
    if (!local) response.headers.set('Cache-Control','private, no-store');
    return response;
  },
  scheduled(_controller,env,ctx) {ctx.waitUntil(purge(env));},
};
