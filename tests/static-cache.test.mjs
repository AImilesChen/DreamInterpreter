import test from 'node:test';
import assert from 'node:assert/strict';
import {publicAssetCache} from '../cloudflare/static-cache.mjs';

function cache(path,type='text/javascript',{method='GET',status=200,headers={}}={}){
  const url=new URL(path,'https://dreaminterpretation.online');
  return publicAssetCache(new Request(url,{method}),url,new Response(null,{
    status,headers:{'Content-Type':type,...headers},
  }));
}
const script='/ui/build/content.0123456789abcdef.js';

test('Only hashed public bundles and images get immutable caching',()=>{
  for(const [path,type] of [[script,'application/javascript; charset=UTF-8'],
    ['/ui/build/maplibre-gl.aabbccdd11223344.css','text/css'],
    ['/ui/build/moonwave.aabbccdd11223344.webp','image/webp']]){
    assert.equal(cache(path,type,{method:'HEAD'}),'public, max-age=31536000, immutable');
  }
  assert.equal(cache('/ui/assets/fonts/DM.woff2','font/woff2'),'public, max-age=86400');
  assert.equal(cache('/map/centres.json','application/json'),'public, max-age=86400');
  assert.equal(cache('/dictionary-symbols/hero/water.webp','image/webp'),'public, max-age=3600');
  assert.equal(cache('/scenarios/flying-480.webp','image/webp'),'public, max-age=3600');
});

test('Private routes, fallback responses and session cookies never opt into asset caching',()=>{
  for(const path of ['/','/zh','/zh/account','/account?view=billing','/journal','/dreams/example',
    '/api/session','/api/gallery/example/image','/ui/content.js','/ui/build/a.js',script+'?view=private']){
    assert.equal(cache(path),undefined,path);
  }
  assert.equal(cache(script,'text/html'),undefined);
  assert.equal(cache('/ui/assets/missing.webp','text/html'),undefined);
  assert.equal(cache(script,'text/javascript',{headers:{'set-cookie':'session=example'}}),undefined);
  for(const status of [301,401,404,500])assert.equal(cache(script,'text/javascript',{status}),undefined);
  assert.equal(cache(script,'text/javascript',{method:'POST'}),undefined);
});
