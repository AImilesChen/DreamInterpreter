import {browserBundles} from './browser-bundles.mjs';
import {pruneAssets,pruneCovers} from './prune-outputs.mjs';
import {fileURLToPath} from 'node:url';
import {mapGuides} from '../content/map-guide/index.mjs';
import {readFile, writeFile, mkdir, copyFile, cp, readdir} from 'node:fs/promises';
import {load} from 'cheerio';
import {prepareHome} from './home.mjs';
import {artPage} from './art-page.mjs';
import {mapPage} from './map-page.mjs';
import {collection} from './art-collection.mjs';
import {renderCollection} from './render-collection.mjs';
import {buildHomeArt} from './home-art.mjs';
import {defaults, viewUrl} from '../lib/routes.mjs';
import {preparePublicScreen} from './public-screens.mjs';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';

const live=process.env.NEXT_PUBLIC_DREAM_LIVE==='1'||process.argv.includes('--production');
const require=createRequire(import.meta.url);
const sharp=require('sharp');
const settings=live ? JSON.parse(await readFile(new URL('../wrangler.production.jsonc',import.meta.url),'utf8')).vars : {};
const liveViews=[...Object.values(defaults).filter(id=>id!=='admin-denied'),'result','contact-privacy','received','cookies','cookie-confirm'];
if (settings.DREAM_GOOGLE_ENABLED==='1') liveViews.push('journal','journal-empty','new','entry','edit-entry','delete-entry','saved');
if (settings.DREAM_CHECKOUT_ENABLED==='1') liveViews.push('monthly','annual','billing','pending-monthly','pending-annual','left');
if (live && (settings.DREAM_EMAIL_ENABLED!=='0' || !['0','1'].includes(settings.DREAM_CHECKOUT_ENABLED) ||
  (settings.DREAM_CHECKOUT_ENABLED==='1' && (settings.DREAM_GOOGLE_ENABLED!=='1'||settings.DREAM_ART_ENABLED!=='1')) ||
  !['0','1'].includes(settings.DREAM_AI_ENABLED) ||
  (settings.DREAM_AI_ENABLED==='1' && settings.DREAM_AI_MODEL!=='deepseek-flash'))) {
  throw new Error('Review live provider, retention and policy settings before changing providers or enabling accounts or payment.');
}

const design = new URL('../docs/design/', import.meta.url);
const source = file => new URL(file, design);
const root = new URL('../', import.meta.url);
const target = file => new URL(file, root);
const assets = {};
const outputs=new Set();
// Keep CSS at the same depth as /ui/system/ so relative asset URLs still resolve.
async function fingerprint(path, bytes) {
  const content = bytes ?? await readFile(target('public'+path));
  const hash = createHash('sha256').update(content).digest('hex').slice(0,16);
  const url = '/ui/build/'+path.split('/').pop().replace(/\.[^.]+$/, '.'+hash+'$&');
  await writeFile(target('public'+url),content);
  outputs.add(url.split('/').pop());
  return url;
}
const routes = JSON.parse(await readFile(source('system/routes.json'), 'utf8'));
const screens = {};
const visibility = {};
if(live){
  await mkdir(target('public/ui/build/'),{recursive:true});
  assets.logo=await fingerprint('/moonwave.webp');
}
for (const route of Object.values(routes)) {
  route.path = route.route === '全站弹层' ? '/' : route.route;
  if (!Object.hasOwn(defaults, route.path)) throw new Error('Missing route: ' + route.path);
  visibility[route.id] = {...route, url: viewUrl(routes, route.id)};
}

for (const route of Object.values(routes)) {
  const $ = load(await readFile(source('screens/' + route.id + '.html'), 'utf8'));
  $('a').each((_, element) => {
    const link = $(element);
    const matched = /^([a-z0-9-]+)\.html(#[a-z0-9-]+)?$/i.exec(link.attr('href'));
    if (matched) {
      if (!Object.hasOwn(visibility, matched[1])) throw new Error('Missing screen ' + matched[1]);
      link.attr('href', visibility[matched[1]].url + (matched[2] || ''));
      link.attr('data-target', matched[1]);
    }
    if (link.attr('href')?.startsWith('../start.html')) link.remove();
  });
  $('img').each((_, element) => {
    const img = $(element);
    img.attr('src', img.attr('src').replace('../assets/', '/ui/assets/'));
    if (img.hasClass('ico')) img.attr({width: '22', height: '22'});
  });
  // Keep the compact brand lockup independent of the website address.
  if (route.group !== '后台') {
    $('header a.brand, footer a.brand').attr('aria-label', 'Dream Interpreter home').each((_, anchor) => {
      $(anchor).contents().filter((_, node) => node.type === 'text').remove();
      $(anchor).find('img').attr({src:assets.logo||'/moonwave.webp',width:'36',height:'36',alt:''});
      $(anchor).append($(anchor).closest('footer').length ? '<span>Dream<br>Interpreter</span>' : 'Dream Interpreter');
    });
  }
  $('footer > small').replaceWith('<small>© 2026 Dream Interpreter</small>');
  if (route.group === '后台') $('footer').html('<small>dreaminterpretation.online · Editorial workspace</small>');
  $('form').attr({method: 'post', action: '/preview-unavailable'});
  $('script').remove();
  if (live) preparePublicScreen($,route.id,visibility,settings);
  if(live && settings.DREAM_ART_ENABLED==='1' && route.group!=='后台') {
    $('header [data-target=dictionary]').before('<a href="/dream-art" data-target="art">Art</a>');
    $('footer [data-target=plans]').before('<a href="/dream-art">Dream Art</a>');
    if(settings.DREAM_MAP_ENABLED==='1'){
      $('header [data-target=dictionary]').before('<a href="/dream-map" data-target="map">Map</a>');
      $('footer [data-target=plans]').before('<a href="/dream-map">Dream Map</a>');
    }
  }
  if (live) $('img[src="/ui/assets/moon-mark.png"]').attr('src','/ui/assets/moon-mark.webp');
  screens[route.id] = {html: $('body').html(), theme: $('body').attr('class')};
  if (live && route.id==='result' && settings.DREAM_AI_ENABLED==='1') {
    $('main .eyebrow').text('Your reading');
    $('main h2 + p,main blockquote').empty();
    screens.result.readingHtml=$('body').html();
  }
}
if(live && settings.DREAM_CHECKOUT_ENABLED==='1'){
  const {pricingCopy}=await import('../content/pricing.mjs');
  const {title,description}=pricingCopy.en;
  Object.assign(visibility.plans,{seo:'index',title,description});
}
if(live && settings.DREAM_ART_ENABLED==='1'){
  const $=load(screens.dictionary.html);
  $('header .current').removeClass('current');
  $('header [data-target=art]').addClass('current').attr('aria-current','page');
  $('main').removeAttr('id').attr('class','gallery-main').html('<div id="gallery-body"><p role="status">Loading artwork…</p></div>');
  screens.art={theme:'inside',tabHtml:$('body').html()};
  visibility.art={id:'art',path:'/dream-art',url:'/dream-art',access:'public',seo:'index',
    title:'AI Dream Art Generator & Dream Gallery | Dream Interpreter',
    description:'Turn your dreams into AI art. Create your first dream image for free with Google sign-in, explore illustrated dreams and read what their symbols might mean.'};
  liveViews.push('art');
  $('main').html('<p role="status">Loading artwork…</p>').addClass('art-detail');
  $('header [data-target=art]').removeClass('current').removeAttr('aria-current');
  screens.shared={theme:'inside',html:$('body').html()};
  visibility.shared={id:'shared',path:'/dreams',url:'/dreams',access:'public',seo:'noindex',title:'Shared Dream · Dream Interpreter'};
  liveViews.push('shared');
  if(settings.DREAM_MAP_ENABLED==='1'){
    $('header .current, header [aria-current]').removeClass('current').removeAttr('aria-current');
    $('header [data-target=map]').addClass('current').attr('aria-current','page');
    $('main').attr('class','dream-map').empty();
    screens.map={theme:'inside',html:$('body').html()};
    visibility.map={id:'map',path:'/dream-map',url:'/dream-map',access:'public',seo:'index',
      title:mapGuides.en.title,description:mapGuides.en.description};
    liveViews.push('map');
  }
}
await mkdir(target('public/ui/assets/'), {recursive: true});
for (const name of await readdir(source('assets/'))) {
  if (/^(home-|direction-)/.test(name)) continue;
  await cp(source('assets/' + name), target('public/ui/assets/' + name), {recursive: true});
}
await mkdir(target('public/ui/system/'), {recursive: true});
await copyFile(source('tokens.css'), target('public/ui/tokens.css'));
await copyFile(source('system/site.css'), target('public/ui/system/site.css'));
if (live) {
  if(screens.art){
    await buildHomeArt(sharp,target,Boolean(visibility.map));
    await renderCollection(sharp,target);
    const $=load(screens.art.tabHtml);
    $('main').html(artPage());
    screens.art.html=$('body').html();
  }
  const {build,transform}=createRequire(require.resolve('wrangler/package.json'))('esbuild');
  const compactCss=async css=>(await transform(css,{loader:'css',minifyWhitespace:true})).code;

  if(visibility.map){
    for(const ext of ['js','css'])await copyFile(target('node_modules/maplibre-gl/dist/maplibre-gl.'+ext),target('public/ui/assets/maplibre-gl.'+ext));
    await copyFile(target('node_modules/maplibre-gl/LICENSE.txt'),target('public/ui/assets/maplibre-license.txt'));
    await writeFile(target('public/ui/dream-map.css'),await compactCss(await readFile(target('app/dream-map.css'),'utf8')));
    assets.engine=await fingerprint('/ui/assets/maplibre-gl.js');
    const $=load(screens.map.html);
    $('main').html(mapPage(await readFile(target('scripts/dream-map.html'),'utf8')));
    for(const link of $('main link[rel=stylesheet]').toArray()){
      $(link).attr('href',await fingerprint($(link).attr('href')));
    }
    screens.map.html=$('body').html();

  }
  const visibleRoutes=Object.fromEntries(liveViews.map(key=>[key,{url:visibility[key].url}]));
  assets.clients=await browserBundles(build,visibleRoutes,assets.engine,outputs);
  for (const name of ['moon-mark','lake-desktop','lake-mobile']) {
    const input=sharp(await readFile(source('assets/'+name+'.png')));
    if (name==='moon-mark') input.resize({width:160,withoutEnlargement:true});
    const image=await input.webp({quality:91}).toBuffer();
    await writeFile(target('public/ui/assets/'+name+'.webp'),image);
  }
  const css=(await readFile(source('system/site.css'),'utf8'))
    .replace(/lake-(desktop|mobile)\.png/g,'lake-$1.webp')
    .replaceAll('@font-face{','@font-face{font-display:swap;')
    .replace('@import url("../tokens.css");',await readFile(source('tokens.css'),'utf8'));
  const compact=await compactCss(css);
  await writeFile(target('public/ui/system/site.css'),compact);
  assets.style=await fingerprint('/ui/system/site.css',compact);
}
// Dictionary stories must also be available in local previews.
const extra=['stranded','orbit-town'].map(id=>({id,asset:id,height:410,symbol:'spaceship'}));
const works=[...collection,...extra];
const missing=works.filter(w=>!w.src);
await renderCollection(sharp,target,missing);
screens.story={
  theme:'inside',html:screens.art?.tabHtml||screens.snake.html,
  images:Object.fromEntries(works.filter(w=>w.src).map(({id,src,thumb,height,symbol})=>[id,{src,thumb,height,symbol}]))
};
// Build the homepage after rendering the gallery so it uses the same versioned story covers.
if(live && screens.art && settings.DREAM_AI_ENABLED==='1'){
  const $=load(screens.home.html);
  prepareHome($,{map:Boolean(visibility.map),checkout:settings.DREAM_CHECKOUT_ENABLED==='1',images:screens.story.images});
  $('.home-content img').attr({loading:'lazy',decoding:'async',fetchpriority:'low'});
  // Use the same artwork at card resolution, preserving high DPI originals.
  for(const img of $('.symbol-links img,.theme-grid img,.case-grid img').toArray()){
    const src=$(img).attr('src');
    const original=await readFile(target('public'+src));
    const sourceImage=sharp(original);
    const {width}=await sourceImage.metadata();
    const story=$(img).closest('.case-grid').length;
    const theme=$(img).closest('.theme-grid').length;
    const size=story?360:theme?256:224;
    if(width<=size)continue;
    const small=await sourceImage.resize(size).webp({quality:84}).toBuffer();
    if(small.length<original.length){
      const url=await fingerprint(src,small);
      $(img).attr({srcset:url+' '+size+'w, '+src+' '+width+'w',sizes:story?'(max-width:760px) 92vw, 354px':theme?'(max-width:700px) 44vw, 210px':'88px'});
    }
  }
  screens.home.html=$('body').html();
}
await copyFile(source('assets/og-image.png'), target('public/og-image.png'));
await writeFile(target('public/ui/routes.json'), JSON.stringify(live?Object.fromEntries(Object.entries(visibility).map(([key,r])=>[key,{url:r.url,path:r.path}])):visibility));
await mkdir(target('generated/'), {recursive: true});
await writeFile(target('generated/design.json'), JSON.stringify({screens, routes: visibility,liveViews,assets}));
// Resolve the page list after design.json exists. Sitemap routes only need paths,
// so they can avoid bundling the full bilingual renderer a second time.
const {chineseIndexPages}=await import('../lib/chinese-site.mjs');
await writeFile(target('generated/zh-index.json'), JSON.stringify(chineseIndexPages.filter(path=>path!=='/subscription'||visibility.plans.seo==='index')));
// Keep small dictionary tiles out of the initial HTML and the JS bundle.
const {coverSources,previewCatalog}=await import('../lib/dictionary-previews.mjs');
const {localeCodes}=await import('../public/frontend/locale.js');
await mkdir(target('public/ui/dict/'),{recursive:true});
// Featured icons differ from the dictionary's editorial hero photographs.
await mkdir(target('public/ui/dict/icons/'),{recursive:true});
for(const slug of ['water','teeth','snake','moon','house','volcano']){
  const input=await readFile(target('public/dictionary-symbols/'+slug+'.webp'));
  const bytes=await sharp(input).resize(224).webp({quality:84}).toBuffer();
  await writeFile(target('public/ui/dict/icons/'+slug+'.webp'),bytes);
}
const {themes}=await import('../content/dictionary-themes.mjs');
for(const {hero} of themes){
  const input=await readFile(target('public/dictionary-symbols/hero/'+hero+'-480.webp'));
  const bytes=await sharp(input).resize(256).webp({quality:84}).toBuffer();
  await writeFile(target('public/ui/dict/icons/theme-'+hero+'.webp'),bytes);
}
const cards=Object.entries(coverSources(screens.story.images));
for(let i=0;i<cards.length;i+=8){
  await Promise.all(cards.slice(i,i+8).map(async ([slug,src])=>{
    if(!src)throw Error('No dictionary image for '+slug);
    const bytes=await readFile(target('public'+src));
    const tile=await sharp(bytes).resize(192,192).webp({quality:80}).toBuffer();
    await writeFile(target('public/ui/dict/'+slug+'.webp'),tile);
  }));
}
for(const locale of localeCodes){
  await writeFile(target('public/ui/dict/'+locale+'.json'),JSON.stringify(previewCatalog(locale)));
}
if(live){
  await pruneCovers(fileURLToPath(target('public/ui/assets/collection/')),works);
  await pruneAssets(fileURLToPath(target('public/ui/build/')),outputs);
}
console.log('Imported', Object.keys(screens).length, 'reviewed UI states');
