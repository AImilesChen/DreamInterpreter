import test from 'node:test';
import assert from 'node:assert/strict';
import {documentHandler} from '../cloudflare/public-document.mjs';
import {compiledRoute,sharedTemplate} from '../lib/compiled-key.mjs';
import {restoreLanguageLinks} from '../lib/language-links.mjs';
import {localeCodes,localePath} from '../public/frontend/locale.js';

const origin='https://dreaminterpretation.online';
const paths=new Map(localeCodes.map((code,n)=>[localePath('/dream-art',code),String(n)]));
const serve=documentHandler(paths);
function read(path,init,fetch){
  const url=new URL(path,origin);
  return serve(new Request(url,init),url,{ASSETS:{fetch}});
}

test('only versioned public shells can be revalidated, without forwarding visitor headers',async()=>{
  for(const [path,file] of paths){
    const response=await read(path,{},async r=>{
      assert.equal(r.url,origin+'/_compiled/pages/'+file+'.html');
      return new Response('Public',{headers:{ETag:'"v1"','set-cookie':'test=1'}});
    });
    assert.equal(await response.text(),'Public');
    assert.match(response.headers.get('cache-control'),/^public, max-age=120, must-revalidate$/);
    assert.match(response.headers.get('vary'),/rsc/);
    assert.equal(response.headers.get('set-cookie'),null);
    const repeat=await read(path,{headers:{cookie:'visitor=demo'}},r=>{
      assert.equal(r.headers.has('cookie'),false);
      return new Response('Public');
    });
    assert.equal(repeat.headers.get('cache-control'),'private, max-age=120, must-revalidate');
    const head=await read(path,{method:'HEAD',headers:{cookie:'demo=1',authorization:'test','if-none-match':'"v1"'}},r=>{
      assert.equal(r.method,'HEAD');
      assert.deepEqual([...r.headers],[['if-none-match','"v1"']]);
      return new Response(null,{status:304});
    });
    assert.equal(head.status,304);
    assert.equal(head.body,null);
    assert.match(head.headers.get('cache-control'),/private, no-store/);
  }
});

test('bypass unknown, private, filtered, non-document and non-GET requests',async()=>{
  const fail=()=>assert.fail('unexpected asset read');
  for(const path of ['/account','/de/account','/api/session','/dream-art?tab=mine','/dream-art?_rsc=1','/bad']){
    assert.equal(await read(path,{},fail),undefined);
  }
  for(const init of [{method:'POST'},{headers:{rsc:'1'}},{headers:{'Next-Action':'id'}},{headers:{accept:'text/x-component'}}]){
    assert.equal(await read('/dream-art',init,fail),undefined);
  }
  for(const path of ['/_compiled/models/1.json','/%5fcompiled/pages/1.html']){
    assert.equal((await read(path,{},fail)).status,404);
  }
  assert.equal(await read('/dream-art',{},()=>new Response(null,{status:404})),undefined);
});

test('compiled routes preserve locale, filters and the original private URL without reflecting HTML',()=>{
  const route=(path,query)=>compiledRoute({},new Set(['/dream-art/train']),'fr',path,query);
  assert.equal(route('/dream-dictionary',{letter:'D'}).key,'/dream-dictionary?letter=D&page=1');
  assert.equal(route('/dream-dictionary',{letter:'INVALID'}).key,undefined);
  assert.equal(route('/dream-art',{example:'train'}).redirect,'/fr/dream-art/train');
  assert.equal(route('/dream-art',{tab:'mine'}).key,'/dream-art?panel');
  assert.equal(route('/dream-art?panel',{}).key,undefined);
  const uuid=sharedTemplate.slice(0,-1)+'1';
  assert.equal(route(uuid,{}).key,sharedTemplate);
  const html='<details class="language-picker"><a href="/fr'+sharedTemplate+'" lang="fr"></a></details>';
  const actual=restoreLanguageLinks(html,uuid,{q:'"<',date:'today',secret:'not-allowed'},sharedTemplate);
  assert.ok(actual.includes('/fr'+uuid+'?q=%22%3C&amp;date=today" lang='));
  assert.ok(!actual.includes('secret'));
});
