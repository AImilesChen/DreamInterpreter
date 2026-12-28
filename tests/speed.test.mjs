import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeHandler} from '../backend/http.mjs';
import {api} from '../public/frontend/integration-api.js';
import {publicAssetCache} from '../cloudflare/static-cache.mjs';
import {localeCodes} from '../public/frontend/locale.js';

test('public gallery browsing neither initializes a visitor nor sets a competing cookie',async()=>{
  const handle=makeHandler({service:{gallery:{browse:q=>({items:[],offset:q.get('offset')})}}});
  const result=await handle(new Request('https://dreaminterpretation.online/api/gallery?offset=0'),['gallery']);
  assert.equal(result.status,200);
  assert.equal(result.headers.get('set-cookie'),null);
  assert.equal(result.headers.get('cache-control'),'private, no-store');
  assert.deepEqual(await result.json(),{items:[],offset:'0'});
});

test('early reads can only be consumed once for the exact GET, never for a mutation',async t=>{
  const {document,fetch}=globalThis;
  t.after(()=>{globalThis.fetch=fetch;if(document)globalThis.document=document;else delete globalThis.document;});
  const reads=new Map([['session',Promise.resolve(Response.json({state:'initial'}))]]);
  globalThis.document={querySelector:()=>({reads})};
  globalThis.fetch=async(path,options)=>Response.json({state:options.method+' '+path});
  assert.equal((await api('session','POST',{})).state,'POST /api/session');
  assert.equal((await api('session?refresh=1')).state,'GET /api/session?refresh=1');
  assert.equal((await api('session')).state,'initial');
  assert.equal((await api('session')).state,'GET /api/session');
  reads.set('session',Promise.resolve(null));
  assert.equal((await api('session')).state,'GET /api/session');
});

test('each language has a small map module, a single copy of shared resources and immutable JS',()=>{
  const {assets:{clients}}=JSON.parse(readFileSync('generated/design.json'));
  for(const locale of localeCodes){
    const {script,preloads,map}=clients[locale];
    const files=[script,...preloads,map];
    assert.equal(new Set(files).size,files.length);
    let bytes=0;
    for(const path of files){
      assert.ok(path.includes('-'+locale+'.'),path);
      const size=readFileSync('public'+path).length;
      if(path===map)assert.ok(size<60000,path);
      bytes+=size;
      const url=new URL(path,'https://dreaminterpretation.online');
      assert.match(publicAssetCache(new Request(url),url,new Response('',{headers:{'content-type':'application/javascript'}})),/immutable/);
    }
    assert.ok(bytes<520000,locale+' '+bytes);
  }
});
