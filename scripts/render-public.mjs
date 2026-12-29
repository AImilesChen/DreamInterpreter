// Use the actual production Next server on loopback only. No runtime bindings or user sessions.
import {createServer} from 'node:http';
import {once} from 'node:events';
import {mkdir,readFile,writeFile,copyFile,readdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import next from 'next';
import index from '../generated/page-index.json' with {type:'json'};
import {localeCodes,localePath,locales} from '../public/frontend/locale.js';
import {origin} from '../lib/routes.mjs';
import {load} from 'cheerio';

process.env.NODE_ENV='production';
const root='.open-next/assets';
const out=root+'/_compiled';
await mkdir(out+'/pages',{recursive:true});
await mkdir(out+'/models',{recursive:true});
const read=async file=>JSON.parse(await readFile('generated/models/'+file+'.json','utf8'));
globalThis.__dreamBuildModel=read;
const serverApp=next({dev:false,hostname:'127.0.0.1'});
await serverApp.prepare();
const handle=serverApp.getRequestHandler();
const server=createServer((req,res)=>handle(req,res));
server.listen(0,'127.0.0.1');
await once(server,'listening');
const base='http://127.0.0.1:'+server.address().port;

async function render(path,file,locale){
  const response=await fetch(base+path,{redirect:'manual'});
  assert.equal(response.status,200,path);
  assert(!response.headers.has('set-cookie'),path);
  const html=await response.text();
  const $=load(html);
  assert.equal($('html').attr('lang'),locales[locale].lang,path);
  assert.equal($('h1').length,1,path);
  assert($('title').text().trim() && $('meta[name="description"]').attr('content'),path);
  assert.equal(new URL($('link[rel="canonical"]').attr('href')).href,origin+path,path);
  assert(!/noindex/i.test($('meta[name="robots"]').attr('content')),path);
  const languages=$('link[hreflang]').toArray().map(node=>new URL($(node).attr('href')).href);
  const bare=locale==='en'?path:path.slice(locale.length+1)||'/';
  for(const code of localeCodes)assert(languages.includes(origin+localePath(bare,code)),path+' '+code);
  for(const node of $('script[type="application/ld+json"]'))JSON.parse($(node).text());
  assert.equal($('.app-screen').attr('data-access'),'public',path);
  assert(!html.includes('__next_error__'),path);
  assert(!/https?:\/\/(?:localhost|127\.0\.0\.1)(?:[:/]|$)/.test(html),path);
  // These complete public documents use ordinary anchors and an independent
  // module client. Never strip framework code from streamed or dynamic views.
  const module=$('script[type="module"][src^="/ui/build/"]');
  const standalone=module.length===1 && $('.app-screen').parent().is('body') &&
    !$('template[id^="B:"],[id^="S:"],next-error').length;
  if(standalone){
    $('link[as="script"][href^="/_next/"],script[src^="/_next/"]').remove();
    $('script:not([src]):not([type])').each((_,node)=>{
      if(/^(?:\(self\.__next_f=|self\.__next_f\.push\(|\(globalThis\["TURBOPACK"\])/.test($(node).text().trim()))$(node).remove();
    });
  }
  await writeFile(out+'/pages/'+file+'.html',standalone?$.html():html);
}

let count=0;
try {
  for(const locale of localeCodes){
    const prefix=locale==='en'?'':'/'+locale;
    const targets=new Set();
    for(const suffix of ['/sitemap.xml','/dream-dictionary/sitemap.xml']){
      const path=prefix+suffix;
      const xml=await readFile('.next/server/app'+path+'.body','utf8');
      for(const [,url] of xml.matchAll(/<loc>([^<]+)<\/loc>/g)){
        assert.equal(new URL(url).origin,origin);
        targets.add(new URL(url).pathname);
      }
    }
    assert.deepEqual(targets,new Set(index.publicPaths.map(path=>localePath(path,locale))));
    const jobs=Object.entries(index.files[locale]);
    await Promise.all(Array.from({length:4},async()=>{
      while(jobs.length){
        const [key,file]=jobs.shift();
        await copyFile('generated/models/'+file+'.json',out+'/models/'+file+'.json');
        if(!index.publicPaths.includes(key))continue;
        await render(localePath(key,locale),file,locale);
        count++;
      }
    }));
    console.log(locale,targets.size,'pages verified');
  }
  // Canonical host redirects for documents stay in the Worker. Asset rules cannot match a host.
  // Exact paths prevent a missing chunk (404) from receiving a year of immutable caching.
  let headers=await readFile('cloudflare/_headers','utf8');
  // Incremental builds can retain old fingerprints. Allocate exact header
  // rules only to the bundles and images referenced by this design.
  const currentDesign=await readFile('generated/design.json','utf8');
  for(const dir of ['_next/static','ui/build']){
    const files=await readdir(root+'/'+dir,{recursive:true,withFileTypes:true});
    for(const entry of files.filter(e=>e.isFile())){
      const path=(entry.parentPath+'/'+entry.name).replaceAll('\\','/').slice(root.length);
      assert(path.startsWith('/'+dir+'/'),path);
      if(dir==='ui/build'&&!currentDesign.includes(path))continue;
      if(dir==='ui/build')assert(/\.[0-9a-f]{16}\.(?:js|css|webp)$/.test(path)||/\/(?:content|dream-map|part)-[a-z]+\.[A-Z0-9]{8}\.js$/.test(path),path);
      headers+='\n'+path+'\n  Cache-Control: public, max-age=31536000, immutable\n';
    }
  }
  assert(headers.match(/^\//gm).length<=100,'Too many asset header rules');
  await writeFile(root+'/_headers',headers);
  console.log('Verified',count,'public HTML pages and',localeCodes.length*2,'sitemaps');
} finally {
  server.close();
  server.closeAllConnections();
  await serverApp.close();
  delete globalThis.__dreamBuildModel;
}
