import {load} from 'cheerio';
import {chineseIndexPages as paths,languageAlternates} from '../../lib/chinese-site.mjs';
import {origin} from '../../lib/routes.mjs';
import {save,work} from './catalog.mjs';
import {locales} from '../../public/frontend/locale.js';
import {catalogSites} from '../../lib/locale-sites.mjs';
const locale=process.argv[3]||'es';
if(!Object.hasOwn(catalogSites,locale))throw Error('Unknown locale');
const language=locales[locale].lang;
const prefix='/'+locale;
const port=Number(process.argv[2]||3451);
if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid local port');
const errors=[], titles=new Set(),descriptions=new Set(),seen=new Set(),links=new Set(),images=new Set();
const check=(ok,path,rule)=>{if(!ok)errors.push({path,rule});};
async function get(path){
  const r=await fetch('http://127.0.0.1:'+port+path,{redirect:'manual'});
  check(r.status===200,path,'HTTP '+r.status);
  return load(await r.text(),path.endsWith('.xml')?{xml:true}:{});
}
const robots=(await get('/robots.txt')).text();
for(const file of [prefix+'/sitemap.xml',prefix+'/dream-dictionary/sitemap.xml']){
  check(robots.includes(origin+file),file,'robots');
  const $=await get(file);
  $('url > loc').each((_,el)=>{
    const url=$(el).text();
    check(!seen.has(url),file,'duplicate '+url);
    seen.add(url);
  });
}
check(seen.size===paths.length,prefix,'sitemap count');
async function inspect(path){
  const alternates=languageAlternates(path),url=alternates[language],p=new URL(url).pathname;
  check(seen.has(url),p,'missing');
  const $=await get(p);
  check($('html').attr('lang')===language,p,'lang');
  check($('main h1').length===1,p,'single h1');
  check($('link[rel=canonical]').attr('href')===url,p,'canonical');
  check(/^index\b/.test($('meta[name=robots]').attr('content')),p,'index');
  for(const [lang,to] of Object.entries(alternates))check(new URL($('link[hreflang="'+lang+'"]').attr('href')||'about:blank').href===new URL(to).href,p,'alternate '+lang);
  const title=$('title').text(),description=$('meta[name=description]').attr('content');
  check(title&&!titles.has(title),p,'title');
  check(description&&!descriptions.has(description),p,'description');
  titles.add(title);descriptions.add(description);
  const schemas=$('script[type="application/ld+json"]').map((_,el)=>JSON.parse($(el).html())).get();
  check(schemas.some(s=>s.inLanguage===language&&s.url===url),p,'JSON-LD');
  $('.language-picker,script,style,svg').remove();
  for(const el of $('main a[href^="/"],footer a[href^="/"]')){
    const href=$(el).attr('href').split(/[?#]/)[0];
    check(href===prefix||href.startsWith(prefix+'/')||/^\/(?:api|ui)\//.test(href),p,'link '+href);
    if(href.startsWith(prefix+'/dream-dictionary/'))links.add(href);
  }
  for(const el of $('main img[src^="/"]'))images.add($(el).attr('src'));
  const text=[title,description,$('main').text(),...$('[alt],[aria-label],[placeholder]').map((_,e)=>e.attribs.alt||e.attribs['aria-label']||e.attribs.placeholder).get()].join(' ');
  for(const m of text.replaceAll("Dream Interpreter","").matchAll(/\p{Script=Han}|(?<!\p{L})(?:your|the|dreams|you|when|what|while|which|with|should|readings|could|might|from|always|yourself|click|meaning|before|sharing|search|loading|choose|their|here|only|settings)(?!\p{L})/giu))
    if(locale!=='ja'||!/^\p{Script=Han}$/u.test(m[0]))check(false,p,text.slice(Math.max(0,m.index-20),m.index+25));
  if(p.startsWith(prefix+'/dream-dictionary/'))check($('.flight-scenes > div').length===6,p,'scene count');
}
async function pool(queue,job){
  let pos=0;
  await Promise.all(Array.from({length:5},async()=>{while(pos<queue.length)await job(queue[pos++]);}));
}
await pool(paths,inspect);
for(const p of paths.filter(p=>p.startsWith('/dream-dictionary/')))check(links.has(prefix+p),p,'no incoming links');
await pool([...images],async img=>{
  const r=await fetch('http://127.0.0.1:'+port+img,{method:'HEAD'});
  check(r.ok,img,'missing image');
});
for(const p of [prefix+'/account',prefix+'/subscription?view=monthly',prefix+'/subscription?checkout=retry',prefix+'/dream-dictionary?letter=A',prefix+'/dream-interpretation?view=result']){
  const $=await get(p);
  check(/noindex/.test($('meta[name=robots]').attr('content')),p,'noindex');
}
for(const route of ['/account','/account?view=journal','/subscription','/privacy-policy','/terms','/contact','/dream-interpretation?view=result','/dream-dictionary?q=agua','/dream-art?tab=mine','/dream-map?country=CN']){
  const p=prefix+route,$=await get(p);
  $('.language-picker,script,style,svg').remove();
  const copy=$('body').text().replaceAll('Dream Interpreter','').replaceAll('Cloudflare Workers AI','').replaceAll('fal.ai','').replace(/\bAI\b/g,locale==='ja'?'':'AI');
  check($('html').attr('lang')===language,p,'language');
  for(const m of copy.matchAll(/\p{Script=Han}|(?<!\p{L})(?:the|your|when|would|choose|please|dreams?|reading|you|we|free|using|paid|of|account|review|click|learn|help|AI|membreo)(?!\p{L})/giu))
    if(locale!=='ja'||!/^\p{Script=Han}$/u.test(m[0]))check(false,p,copy.slice(Math.max(0,m.index-18),m.index+20));
}
save(new URL(locale+'-audit.json',work),errors);
console.log({urls:seen.size,images:images.size,titles:titles.size,descriptions:descriptions.size,links:links.size,errors:errors.length},errors.slice(0,6));
if(errors.length)process.exitCode=1;
