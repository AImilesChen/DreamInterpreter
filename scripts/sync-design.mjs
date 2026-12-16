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

const live=process.env.NEXT_PUBLIC_DREAM_LIVE==='1';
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
const routes = JSON.parse(await readFile(source('system/routes.json'), 'utf8'));
const screens = {};
const visibility = {};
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
      $(anchor).find('img').attr({src:'/moonwave.webp',width:'36',height:'36',alt:''});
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
    if(route.id==='home' && settings.DREAM_AI_ENABLED==='1')prepareHome($,visibility,{
      map:settings.DREAM_MAP_ENABLED==='1',checkout:settings.DREAM_CHECKOUT_ENABLED==='1'
    });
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
  screens.shared={theme:'inside',html:$('body').html()};
  visibility.shared={id:'shared',path:'/dreams',url:'/dreams',access:'public',seo:'noindex',title:'Shared Dream · Dream Interpreter'};
  liveViews.push('shared');
  if(settings.DREAM_MAP_ENABLED==='1'){
    $('header .current, header [aria-current]').removeClass('current').removeAttr('aria-current');
    $('header [data-target=map]').addClass('current').attr('aria-current','page');
    $('main').attr('class','dream-map').empty();
    screens.map={theme:'inside',html:$('body').html()};
    visibility.map={id:'map',path:'/dream-map',url:'/dream-map',access:'public',seo:'index',
      title:'Dream Map – Explore Dreams Around the World',
      description:'Explore an interactive world dream map, read illustrated dream stories, and discover how memories and culture can shape the meaning of familiar places in dreams.'};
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
  const require=createRequire(import.meta.url);
  const sharp=require('sharp');
  if(screens.art){
    await buildHomeArt(sharp,target,Boolean(visibility.map));
    await renderCollection(sharp,target);
    const $=load(screens.art.tabHtml);
    $('main').html(artPage());
    screens.art.html=$('body').html();
  }
  const {build}=createRequire(require.resolve('wrangler/package.json'))('esbuild');
  if(visibility.map){
    const $=load(screens.map.html);
    $('main').html(mapPage(await readFile(target('scripts/dream-map.html'),'utf8')));
    screens.map.html=$('body').html();
    await build({entryPoints:['public/frontend/dream-map.js'],bundle:true,minify:true,format:'esm',target:'es2022',outfile:'public/ui/dream-map.js'});
    for(const ext of ['js','css'])await copyFile(target('node_modules/maplibre-gl/dist/maplibre-gl.'+ext),target('public/ui/assets/maplibre-gl.'+ext));
    await copyFile(target('node_modules/maplibre-gl/LICENSE.txt'),target('public/ui/assets/maplibre-license.txt'));
    await copyFile(target('app/dream-map.css'),target('public/ui/dream-map.css'));
  }
  const visibleRoutes=Object.fromEntries(liveViews.map(key=>[key,{url:visibility[key].url}]));
  await build({entryPoints:['public/frontend/index.js'],bundle:true,minify:true,format:'esm',target:'es2022',
    define:{PUBLIC_ROUTES:JSON.stringify(visibleRoutes)},outfile:'public/ui/content.js'});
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
  await writeFile(target('public/ui/system/site.css'),css);
}
// Dictionary stories must also be available in local previews.
const extra=['stranded','orbit-town'].map(id=>({id,asset:id,height:410,symbol:'spaceship'}));
const works=[...collection,...extra];
const missing=works.filter(w=>!w.src);
await renderCollection(createRequire(import.meta.url)('sharp'),target,missing);
screens.story={
  theme:'inside',html:screens.art?.tabHtml||screens.snake.html,
  images:Object.fromEntries(works.filter(w=>w.src).map(({id,src,thumb,height,symbol})=>[id,{src,thumb,height,symbol}]))
};
await copyFile(source('assets/og-image.png'), target('public/og-image.png'));
await writeFile(target('public/ui/routes.json'), JSON.stringify(live?Object.fromEntries(Object.entries(visibility).map(([key,r])=>[key,{url:r.url,path:r.path}])):visibility));
await mkdir(target('generated/'), {recursive: true});
await writeFile(target('generated/design.json'), JSON.stringify({screens, routes: visibility,liveViews}));
console.log('Imported', Object.keys(screens).length, 'reviewed UI states');
