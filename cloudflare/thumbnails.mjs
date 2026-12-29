// Bound the decoded allocation before passing a stored JPEG to WebAssembly.
function safeDimensions(data){
  if(data.length>2_000_000||data[0]!==255||data[1]!==216)return false;
  for(let i=2;i+9<data.length;){
    if(data[i++]!==255)return false;
    while(data[i]===255)i++;
    const marker=data[i++],length=data[i]*256+data[i+1];
    if(length<2||i+length>data.length||marker===218)return false;
    if([192,193,194].includes(marker)){
      const h=data[i+3]*256+data[i+4],w=data[i+5]*256+data[i+6];
      return length>=8&&w>0&&h>0&&w<=2048&&h<=2048;
    }
    i+=length;
  }
  return false;
}

export async function resizeJpeg(data,width){
  if(!safeDimensions(data))return data;
  const {PhotonImage,resize,SamplingFilter}=await import('@cf-wasm/photon');
  const source=PhotonImage.new_from_byteslice(data);
  let reduced;
  try{
    if(source.get_width()<=width)return data;
    const height=Math.max(1,Math.round(source.get_height()*width/source.get_width()));
    reduced=resize(source,width,height,SamplingFilter.Triangle);
    const jpeg=reduced.get_bytes_jpeg(width<=192?80:85);
    return jpeg.length<data.length?jpeg:data;
  }finally{
    reduced?.free();
    source.free();
  }
}

// The named cache is internal only. Recheck publication, ownership and artwork
// identity even for a browser revalidation or an edge hit.
export async function serveThumbnail(request,ctx,gallery,id,width){
  const art=await gallery.publicArtId(id);
  const version=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(['thumb1',id,art,width].join('/')));
  const token=Array.from(new Uint8Array(version),v=>v.toString(16).padStart(2,'0')).join('');
  const headers={'Cache-Control':'private, no-cache, must-revalidate','ETag':'"'+token+'"',
    'Content-Type':'image/jpeg','X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff',
    'Cross-Origin-Resource-Policy':'same-origin','Content-Security-Policy':"default-src 'none'"};
  if(request.headers.get('If-None-Match')===headers.ETag)return new Response(null,{status:304,headers});
  const key=new URL('/thumbnail/'+token,request.url).href;
  let cache;
  try{
    cache=await caches.open('published-thumbnails');
    const hit=await cache.match(key);
    if(hit)return new Response(hit.body,{headers});
  }catch{/* The optional edge cache may be unavailable. */}
  const source=await gallery.image(null,id,false,art);
  let bytes;
  try{bytes=await resizeJpeg(source,width);}catch{/* Fall through to the original. */}
  if(!bytes||bytes===source){
    delete headers.ETag;
    headers['Cache-Control']='private, no-store';
    return new Response(source,{headers});
  }
  if(cache)ctx.waitUntil(cache.put(key,new Response(bytes,{headers:{
    'Content-Type':'image/jpeg','Cache-Control':'public, max-age=86400'
  }})).catch(()=>{}));
  return new Response(bytes,{headers});
}
