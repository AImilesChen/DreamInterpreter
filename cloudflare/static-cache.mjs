// Only successful public files can opt in. Leave compression negotiation to
// Cloudflare, and never let fallbacks (including HTML errors) become immutable.
const versioned=/^\/ui\/build\/[a-z0-9-]+\.[a-f0-9]{16}\.(?:css|js|webp)$/;
const illustration=/^\/(?:dictionary-symbols\/(?:hero\/)?|scenarios\/)[a-z0-9-]+\.webp$/;
const types={
  css:['text/css'], js:['text/javascript','application/javascript'], webp:['image/webp'],
};

export function publicAssetCache(request,url,response){
  if(!['GET','HEAD'].includes(request.method) || response.status!==200 ||
      response.headers.has('set-cookie') || url.search) return;
  const path=url.pathname;
  const type=response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if(!type || type==='text/html')return;
  if(versioned.test(path)||/^\/ui\/build\/(?:content|dream-map|part)-[a-z]+\.[A-Z0-9]{8}\.js$/.test(path)){
    const ext=path.split('.').pop();
    if(types[ext].includes(type))return 'public, max-age=31536000, immutable';
  }
  if(path.startsWith('/ui/assets/') || path.startsWith('/map/'))return 'public, max-age=86400';
  if(type==='image/webp' && illustration.test(path))return 'public, max-age=3600';
}
