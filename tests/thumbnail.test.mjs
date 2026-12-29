import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {resizeJpeg,serveThumbnail} from '../cloudflare/thumbnails.mjs';
import {makeHandler} from '../backend/http.mjs';
import {ApiError} from '../backend/policy.mjs';

test('published thumbnails scale once, revalidate, and cannot escape withdrawal or replacement',async t=>{
  const original=await sharp('public/dictionary-symbols/hero/railway-station.webp').jpeg({quality:92}).toBuffer();
  const previous=globalThis.caches;
  t.after(()=>{if(previous)globalThis.caches=previous;else delete globalThis.caches;});
  const cache=new Map();
  globalThis.caches={open:async()=>({
    match:async key=>cache.get(key)?.clone(),
    put:async (key,response)=>{cache.set(key,response);}
  })};
  let published='a', reads=0;
  const gallery={publicArtId:async()=>{if(!published)throw new ApiError(404,'not_found','Hidden');return published;},
    image:async(_i,_p,review,art)=>{assert.equal(review,false);assert.equal(art,published);reads++;return original;}};
  const ctx={waitUntil:task=>task};
  const get=(w,tag)=>{
    const request=new Request('https://example.com/api/gallery/test/image?w='+w,{headers:tag?{'If-None-Match':tag}:{}});
    return makeHandler({service:{gallery},thumbnail:(...args)=>serveThumbnail(request,ctx,...args)})(request,['gallery','test','image']);
  };
  const first=await get(128),tag=first.headers.get('etag');
  assert.match(first.headers.get('cache-control'),/private, no-cache/);
  assert.ok(tag);
  assert.equal(first.headers.get('set-cookie'),null);
  const bytes=Buffer.from(await first.arrayBuffer());
  assert.equal((await sharp(bytes).metadata()).width,128);
  assert.ok(bytes.length<original.length/3);
  assert.deepEqual(Buffer.from(await (await get(128)).arrayBuffer()),bytes);
  assert.equal((await get(128,tag)).status,304);
  assert.equal(reads,1);
  for(const w of [192,480,768]){
    const img=await get(w,tag);
    assert.equal((await sharp(Buffer.from(await img.arrayBuffer())).metadata()).width,w);
  }
  published='b';
  assert.notEqual((await get(128,tag)).headers.get('etag'),tag);
  published=null;
  assert.equal((await get(128,tag)).status,404);
  assert.equal((await get(128)).status,404);
  const broken=Buffer.from('invalid');
  assert.equal(await resizeJpeg(broken,128),broken);
});
