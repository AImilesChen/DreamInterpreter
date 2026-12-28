// Check the server-rendered pages, including the layout shell and localized metadata.
import {load} from 'cheerio';
import assert from 'node:assert/strict';
import {origin} from '../../lib/routes.mjs';
import {locales,localePath} from '../../public/frontend/locale.js';
import {readings,related} from '../../content/art-readings/index.mjs';
import {reports} from '../../content/dream-reports.mjs';
import {storyEdition} from '../../lib/art-story.mjs';
import {catalogSites} from '../../lib/locale-sites.mjs';

const live=process.argv.includes('--live');
const base=live?origin:'http://127.0.0.1:3451';
const jobs=Object.entries(readings).flatMap(([locale,stories])=>
  Object.entries(stories).filter(([id])=>!live||process.argv.includes('--all')||['train','spaceship','koi'].includes(id))
    .map(([id,entry])=>({locale,id,entry})));
const photos=new Set(),failures=[];
let verified=0;
async function request(path){
  for(let attempt=1;;attempt++){
    try{
      const res=await fetch(base+path,{redirect:'error',signal:AbortSignal.timeout(20000)});
      if(res.status!==200)throw Error(path+' HTTP '+res.status);
      return res;
    }catch(error){
      if(attempt>=3)throw error;
      await new Promise(resolve=>setTimeout(resolve,attempt*750));
    }
  }
}
async function verify({locale,id,entry}){
  const path=localePath('/dream-art/'+id,locale);
  const $=load(await (await request(path)).text());
  const url=origin+path;
  assert.equal($('link[rel=canonical]').attr('href'),url);
  assert.equal($('html').attr('lang'),locales[locale].lang);
  assert.doesNotMatch($('meta[name=robots]').attr('content')||'',/noindex/);
  assert.equal($('meta[name=description]').attr('content'),entry.hook);
  assert.ok($('title').text().includes(entry.seo),$('title').text());
  const versions=$('link[hreflang]').map((_,e)=>$(e).attr('href')).get();
  for(const code of Object.keys(locales))assert.ok(versions.includes(origin+localePath('/dream-art/'+id,code)),code);
  const schema=$('script[type="application/ld+json"]').toArray().flatMap(e=>JSON.parse($(e).html())['@graph']||[]);
  const article=schema.find(s=>s['@type']==='Article');
  assert.equal(article?.url,url);
  assert.equal(article.headline,$('h1').text());
  assert.equal(article.inLanguage,locales[locale].lang);
  assert.equal($('.dream-hook').text(),entry.hook);
  assert.equal($('.dream-reflect p').text(),entry.question);
  const edition=storyEdition({...reports[id],id},locale,catalogSites[locale]?.copy);
  const lines=selector=>$(selector).map((_,e)=>$(e).text()).get();
  assert.deepEqual(lines('.dream-text p'),edition.story);
  assert.deepEqual(lines('.dream-reading>h3,.dream-reading>p:not(.dream-credit)'),
    [edition.intro,...edition.sections.flat()]);
  assert.deepEqual($('.story-more a').map((_,e)=>$(e).attr('href')).get(),related[id].map(s=>localePath('/dream-art/'+s,locale)));
  assert.equal($('.story-actions a').length,2);
  for(const e of $('.story-more img,.dream-picture img').toArray()){
    const src=$(e).attr('src');
    assert.match(src,/^\/ui\//);
    if(!photos.has(src)){
      photos.add(src);
      const image=await request(src);
      assert.match(image.headers.get('content-type'),/^image\//);
      assert.ok((await image.arrayBuffer()).byteLength>100);
    }
  }
}
async function work(){
  while(jobs.length){
    const job=jobs.shift();
    try{await verify(job);verified++;if(verified%45===0)console.log('Verified',verified)}
    catch(e){failures.push([job.locale,job.id,e.message.slice(0,180),e.cause?.code]);}
  }
}
await Promise.all(Array.from({length:4},work));
console.log({base,verified,images:photos.size,errors:failures.length},failures.slice(0,6));
if(failures.length)process.exitCode=1;
