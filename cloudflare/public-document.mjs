// Serve versioned, pre-rendered HTML only for manifest entries. The Next data
// protocol, query-dependent output and every non-public route use the server.
const nextHeaders=['rsc','next-router-prefetch','next-router-state-tree','next-router-segment-prefetch','next-action'];
export function documentHandler(files){
  return async (request,url,env)=>{
    const path=url.pathname;
    if(path.startsWith('/_compiled/') || path==='/_compiled' || (path.includes('%') && internalPath(path))){
      return new Response('Not found',{status:404,headers:{'Cache-Control':'private, no-store'}});
    }
    if(!files.has(path) || url.search || !['GET','HEAD'].includes(request.method)
      || nextHeaders.some(name=>request.headers.has(name)) || request.headers.get('accept')?.includes('text/x-component'))return;
    const headers=new Headers();
    const tag=request.headers.get('if-none-match');
    if(tag)headers.set('If-None-Match',tag);
    const resource=new URL('/_compiled/pages/'+files.get(path)+'.html',url.origin);
    // Never forward cookies, authentication, query parameters or range state.
    const asset=await env.ASSETS.fetch(new Request(resource,{headers,method:request.method}));
    if(asset.status!==200 && asset.status!==304)return;
    const out=new Headers(asset.headers);
    out.set('Content-Type','text/html; charset=utf-8');
    out.set('Vary',nextHeaders.join(', ')+', Accept');
    out.delete('Set-Cookie');
    // Only build-verified, visitor-independent HTML reaches this point.
    // Session/API data is requested separately and never enters this cache.
    const scope=request.headers.has('cookie')?'private':'public';
    out.set('Cache-Control',request.headers.has('authorization')
      ?'private, no-store':scope+', max-age=120, must-revalidate');
    return new Response(request.method==='HEAD'?null:asset.body,{status:asset.status,headers:out});
  };
}
function internalPath(path){
  try{return new URL(decodeURIComponent(path),'https://dreaminterpretation.online').pathname.startsWith('/_compiled/')}
  catch{return false}
}
