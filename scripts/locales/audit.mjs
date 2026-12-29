import {railwayStationPath,railwayExample} from '../../content/railway-station-example.mjs';
import {load} from 'cheerio';
import {chineseIndexPages,chineseMetadata,languageAlternates} from '../../lib/chinese-site.mjs';
import {chineseDictionary} from '../../content/zh/dictionary.mjs';
import {origin} from '../../lib/routes.mjs';
import {dedicatedCovers} from '../../content/dictionary-articles.mjs';
import {chineseArtStories} from '../../content/zh/art.mjs';
import {save,work} from './catalog.mjs';

const target=process.argv[2]||'3451';
const online=target==='--live';
const port=Number(target);
if(!online&&(!Number.isInteger(port)||port<1||port>65535))throw Error('Invalid local port');
const base=online?origin:'http://127.0.0.1:'+port;
const errors=[], rows=[],images=new Map(),titles=new Set(),descriptions=new Set();
const check=(ok,path,rule)=>{if(!ok)errors.push({path,rule});};
async function get(path) {
  if(!path.startsWith('/')||new URL(path,base).origin!==base)throw Error('Only site paths are allowed');
  const res=await fetch(base+path,{redirect:'error',signal:AbortSignal.timeout(30000)});
  check(res.status===200,path,'HTTP '+res.status);
  return res;
}
const robots=await (await get('/robots.txt')).text();
const maps={};
for(const file of ['/sitemap.xml','/dream-dictionary/sitemap.xml','/zh/sitemap.xml','/zh/dream-dictionary/sitemap.xml']){
  check(robots.includes(origin+file),file,'robots.txt');
  const $=load(await (await get(file)).text(),{xml:true});
  maps[file]=$('url > loc').map((_,el)=>$(el).text()).get();
}
const chinese=Object.entries(maps).filter(([s])=>s.startsWith('/zh/')).flatMap(([,paths])=>paths);
const english=Object.entries(maps).filter(([s])=>!s.startsWith('/zh/')).flatMap(([,paths])=>paths);
check(chinese.length===chineseIndexPages.length && new Set(chinese).size===chinese.length,'/zh','sitemap size or duplicates');
const linked=new Set(),inbound=new Set(),stories=new Set(),gallery=new Set(),storyLinks=new Set();
async function inspect(path){
  const alternates=languageAlternates(path),url=alternates['zh-Hans'],zh=url.slice(origin.length);
  check(chinese.includes(url)&&english.includes(origin+path),path,'sitemap missing');
  for(const [link,lang] of [[zh,'zh-Hans'],[path,'en']]){
    const $=load(await (await get(link)).text());
    check($('html').attr('lang')===lang,link,'html lang');
    check($('main h1').length===1,link,'single h1');
    check(new URL($('link[rel=canonical]').attr('href')).href===origin+link,link,'canonical');
    check(/^index\b/.test($('meta[name=robots]').attr('content')),link,'index');
    for(const [locale,to] of Object.entries(alternates))check(new URL($('link[hreflang="'+locale+'"]').attr('href')).href===to,link,'alternate '+locale);
    if(lang==='en')continue;
    const title=$('title').text(),description=$('meta[name=description]').attr('content');
    check(!titles.has(title)&&title.includes(chineseMetadata(path).title),link,'title');
    check(!descriptions.has(description)&&/\p{Script=Han}/u.test(description||''),link,'description');
    titles.add(title); descriptions.add(description);
    const schemas=$('script[type="application/ld+json"]').map((_,el)=>JSON.parse($(el).html())).get().flatMap(schema=>schema['@graph']??schema);
    check(schemas.some(s=>s.inLanguage===lang&&s.url===url),link,'JSON-LD');
    const visible=$('main').clone().find('a[data-letter],.language-picker').remove().end().text().replace(/DeepSeek|Google|Dream Interpreter|Natural Earth|MapLibre|English|GPS/g,'');
    check(!/[a-z]{3}/i.test(visible),link,'English in main content');
    const slug=path.split('/').at(-1),a=path.startsWith('/dream-dictionary/')&&chineseDictionary[slug];
    const links=$('main a[href^="/zh/dream-dictionary/"]').map((_,el)=>$(el).attr('href').split(/[?#]/)[0]).get();
    for(const item of links){linked.add(item);check(chinese.includes(origin+item),link,'link '+item);if(a)inbound.add(item);}
    for(const el of $('main a[href*="/dream-art/"]')){
      const href=$(el).attr('href');
      check(href.startsWith('/zh/') && chinese.includes(origin+href),link,'story link '+href);
      if(a)storyLinks.add(href);
      if(path==='/dream-art' && $(el).hasClass('print-open'))gallery.add(href);
    }
    if(path.startsWith('/dream-art/')){
      const story=chineseArtStories[slug], img=$('.dream-picture img'), src=img.attr('src');
      check($('main h1').text()===story.title && description===chineseMetadata(path).description,link,'story metadata');
      check($('.dream-text p').length===story.story.length && $('.dream-reading>p').not('.dream-credit').length>=8,link,'story paragraphs');
      check($('.dream-reading>h3').length===4&&links.includes($('.dream-subject').attr('href')),link,'interpretation and symbol');
      check(img.attr('alt')===story.alt&&$('meta[property="og:image:alt"]').attr('content')===story.alt,link,'story alt');
      check(schemas.some(s=>s.image?.contentUrl===origin+src&&s.headline===story.title),link,'story schema');
      const response=await get(src);
      check(response.headers.get('content-type')?.startsWith('image/')&&(await response.arrayBuffer()).byteLength>100,link,'story image');
      stories.add(zh);
    }
    if(!a)continue;
    const hero=$('main img[fetchpriority=high]').first(),src=hero.attr('src');
    check(hero.attr('alt')===a.coverAlt&&Boolean(src),link,'cover');
    if(Object.hasOwn(dedicatedCovers,slug)){
      check(src==='/dictionary-symbols/hero/'+slug+'.webp' && hero.attr('srcset')?.includes(slug+'-480.webp'),link,'dedicated cover');
      check($('meta[property="og:image"]').attr('content')===origin+src && $('meta[property="og:image:alt"]').attr('content')===a.coverAlt,link,'share cover');
    }
    if(src && !images.has(src)){
      images.set(src,(async()=>{
        const res=await get(src);
        check(res.headers.get('content-type')?.startsWith('image/')&&(await res.arrayBuffer()).byteLength>100,link,'image payload');
      })());
    }
    await images.get(src);
    check($('#scenes article').length===6,link,'six scenes');
    const faq=[...a.faq,...(path===railwayStationPath?railwayExample.zh.questions:[])];
    check($('#questions details').length===faq.length,link,'FAQ');
    for(const [q] of faq)check($('#questions').text().includes(q),link,'missing question '+q);
    for(const id of a.links)check(links.includes('/zh/dream-dictionary/'+id),link,'related '+id);
    rows.push({slug,title,description,src,scenes:a.scenes.length,faq:faq.length,links:links.length,preview:'http://127.0.0.1:3442'+zh});
  }
}
let next=0;
await Promise.all(Array.from({length:4},async()=>{
  while(next<chineseIndexPages.length){
    const path=chineseIndexPages[next++];
    try{await inspect(path);}catch(e){errors.push({path,rule:e.message});}
  }
}));
for(const path of ['/zh/account','/zh/account?view=journal','/zh/subscription?view=monthly','/zh/subscription?checkout=retry','/zh/dream-interpretation','/zh/dream-dictionary?q=water','/zh/dream-map?country=JP']){
  const $=load(await (await get(path)).text());
  check($('meta[name=robots]').attr('content')?.includes('noindex'),path,'must not index');
  check(!$('link[hreflang]').length,path,'no alternates for private or filtered pages');
}
check(gallery.size===43 && stories.size===Object.keys(chineseArtStories).length,'/zh/dream-art','gallery and story coverage');
for(const page of stories)check(storyLinks.has(page),page,'no inbound dictionary link');
const summary={pages:chinese.length,gallery:gallery.size,stories:stories.size,storyLinks:storyLinks.size,englishCounterparts:chineseIndexPages.length,dictionary:rows.length,linked:linked.size,inbound:inbound.size,images:images.size,
  scenes:rows.reduce((n,r)=>n+r.scenes,0),faq:rows.reduce((n,r)=>n+r.faq,0),links:rows.reduce((n,r)=>n+r.links,0),errors:errors.length};
save(new URL(online?'zh/live-http-audit.json':'zh/http-audit.json',work),{summary,errors,rows:rows.sort((a,b)=>a.slug.localeCompare(b.slug))});
console.log(summary,errors.slice(0,10));
if(errors.length||rows.length!==503||inbound.size!==rows.length)process.exitCode=1;
