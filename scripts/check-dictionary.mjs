// Verify a live-mode build on loopback. No credentials, model calls or external requests.
import assert from 'node:assert/strict';
import {load} from 'cheerio';
import {entries,aliases} from '../backend/dictionary.mjs';
import {articles} from '../content/dictionary-articles.mjs';
import {origin} from '../lib/routes.mjs';

const port=Number(process.argv[2]||3348);
assert(Number.isInteger(port)&&port>=1024&&port<=65535);
const root='http://127.0.0.1:'+port,base='/dream-dictionary';
async function get(path,status=200){
  const r=await fetch(root+path,{redirect:'manual'});
  assert.equal(r.status,status,path);
  return r.text();
}
const sitemap=base+'/sitemap.xml';
assert.ok((await get('/robots.txt')).includes(origin+sitemap));
const main=await get('/sitemap.xml');
assert.ok(main.includes(origin+base+'</loc>')&&!main.includes(origin+base+'/'));
const xml=load(await get(sitemap),{xml:true});
assert.deepEqual(xml('loc').toArray().map(e=>xml(e).text()).sort(),entries.filter(e=>!e.noindex).map(e=>origin+base+'/'+e.slug).sort());
const home=load(await get(base));
assert.equal(home('a[data-letter]').length,26);
assert.equal(home('a[data-cat]').length,10);
assert.equal(home('main a[href="/#interpret"]').length,1);
const filtered=load(await get(base+'?category=Animals&group=Birds&page=2'));
assert.match(filtered('meta[name=robots]').attr('content'),/noindex/);
assert.equal(filtered('#matches .listing a').length,12);
assert.equal(filtered('link[rel=canonical]').attr('href'),origin+base);
await get(base+'/symbol-not-found',404);
await get(base+'?letter=XXX',404);
assert.equal(JSON.parse(await get('/api/dictionary')).items.length,entries.length);
await get('/api/dictionary?q=sample',400);
let links=0;
const tasks=entries.map(entry=>async()=>{
  const path=base+'/'+entry.slug;
  const $=load(await get(path));
  assert.equal($('h1').length,1,path);
  assert.equal($('title').text(),entry.seo.title,path);
  assert.equal($('meta[name=description]').attr('content'),entry.seo.description,path);
  assert.equal($('link[rel=canonical]').attr('href'),origin+path,path);
  assert.equal($('meta[property="og:url"]').attr('content'),origin+path,path);
  assert.match($('meta[name=robots]').attr('content'),entry.noindex?/^noindex/:/^index/,path);
  const schema=JSON.parse($('script[type="application/ld+json"]').first().html());
  assert.equal(schema['@graph'][0].name,entry.title,path);
  for(const paragraph of [entry.meaning,...entry.scenes,entry.question])
    assert.ok($('article').text().includes(paragraph),path);
  for(const slug of entry.related){
    assert.ok($('article a[href="'+base+'/'+slug+'"]').length,path+' -> '+slug);
    links++;
  }
  const article=articles.get(entry.slug);
  if(article){
    assert.equal($('article a[href="/?symbol='+entry.slug+'#interpret"]').length,2,path);
    assert.equal($('.flight-scenes h3').length,article.titles.length,path);
    assert.equal($('#questions details').length,article.faq.length,path);
    assert.deepEqual($('.flight-cards a').toArray().map(a=>$(a).attr('href')),article.cases.map(([id])=>'/dream-art/'+id),path);
    assert.equal($('#dreams').length,article.cases.length?1:0,path);
    assert.equal($('.flight-case,.dream-reading').length,0,path);
    for(const link of $('.flight-cards a').toArray()){
      const detail=load(await get($(link).attr('href')));
      assert.ok($(link).text().includes(detail('h1').text()),path);
      assert.equal(detail('h2').text(),'Dream Interpretation',path);
      assert.equal(detail('.dream-text').length,1,path);
      assert.equal(detail('.dream-reading').length,1,path);
      assert.ok(detail('.dream-reading h3').length>=4,path);
    }
  }else{
    assert.equal($('article a[href="/#interpret"]').length,1,path);
    assert.ok($('article a[href="/dream-art?symbol='+entry.slug+'"]').length,path);
  }
  assert.equal(JSON.parse(await get('/api/dictionary/'+entry.slug)).slug,entry.slug);
});
for(const [alias,slug] of aliases)tasks.push(async()=>{
  const r=await fetch(root+base+'/'+alias,{redirect:'manual'});
  assert.equal(r.status,301,alias);
  assert.equal(new URL(r.headers.get('location'),root).pathname,base+'/'+slug,alias);
  await r.text();
});
await Promise.all(Array.from({length:6},async()=>{while(tasks.length)await tasks.shift()();}));
console.log('Verified',entries.length,'HTML + API entries,',links,'related links,',aliases.size,'redirects, metadata and sitemaps.');
