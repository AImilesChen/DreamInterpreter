import {catalogSites} from '../lib/locale-sites.mjs';
import {scenarioByPath,scenarioPage,scenarioCover,scenarioSchema,symbolFocus} from '../lib/dream-scenarios.mjs';
import {notFound, permanentRedirect, redirect} from 'next/navigation.js';
import {homeMetadata,homeSchema,aboutSchema,brand} from '../lib/home-seo.mjs';
import {aboutCopy} from '../content/about.mjs';
import {bySlug, browse} from '../backend/dictionary.mjs';
import {dictionaryMetadata, dictionaryPage, symbolPage, symbolDescription, symbolHint, symbolSchema} from '../lib/dictionary-pages.mjs';
import {artSchema,findStory,storyEdition,storyPage,storyRoute} from '../lib/art-story.mjs';
import {themeByPath,themePage,themeSchema,topicCover} from '../lib/dictionary-themes.mjs';
import design from '../generated/design.json' with {type:'json'};
import {getView, integrationView, isAdmin} from '../lib/routes.mjs';
import {cloudflareBuild, demoEnabled, indexingEnabled, integrationEnabled, productionBuild} from '../lib/config.mjs';
import {pricingPage} from './pricing-page.mjs';
import {pricingCopy} from '../content/pricing.mjs';
import {pricingLabels,chineseIndexPages, chineseMetadata, hasChinesePage, languageAlternates, localizedPage, localizedPaths} from '../lib/chinese-site.mjs';
import {isSharedDreamPath,localePath,locales} from '../public/frontend/locale.js';
import {railwayExamplePath} from '../content/railway-station-example.mjs';
import {dedicatedCovers} from '../content/dictionary-articles.mjs';
import {symbolCoverAlts} from '../content/zh/symbol-covers.mjs';
import {symbolNames} from '../public/frontend/chinese-symbols.js';

async function resolvePage({params, searchParams},locale) {
  const {segments} = await params;
  const query = await searchParams;
  const path = '/' + (segments || []).join('/');
  if(locale!=='en' && !hasChinesePage(path))notFound();
  if(path==='/about'){
    const {title,description}=aboutCopy[locale];
    return {path,id:'about',query,route:{id:'about',path,title,description,access:'public',seo:'index'}};
  }
  if(productionBuild && path==='/dream-interpretation' && query.view==='result' && query.example==='train'){
    permanentRedirect(localePath(railwayExamplePath,locale));
  }
  const scenario=scenarioByPath.get(path);
  if(scenario){
    const route={id:'scenario',path,seo:'index',access:'public',title:scenario.title,description:scenario.description};
    return {path,id:route.id,route,query,scenario};
  }
  const topic=themeByPath.get(path);
  if(topic){
    const route={id:'theme',path,seo:'index',access:'public',title:topic.title,description:topic.description};
    return {path,id:route.id,route,query,topic};
  }
  if(path==='/dream-art' && typeof query.example==='string' && findStory(query.example,design.screens.story.images)){
    redirect(localePath('/dream-art/'+query.example,locale));
  }
  if(segments?.length===2 && segments[0]==='dream-art'){
    const original=findStory(segments[1],design.screens.story.images);
    if(!original)notFound();
    const story=storyEdition(original,locale,catalogSites[locale]?.copy);
    return {path,id:'story',query,story,route:storyRoute(path,story)};
  }
  const match=/^\/dream-dictionary\/([^/]+)$/.exec(path);
  if(match){
    const entry=bySlug.get(match[1]);
    if(!entry)notFound();
    const featured=design.routes[entry.slug]?.path===path;
    const id=featured?entry.slug:'symbol';
    const route=featured?design.routes[id]:{...design.routes.snake,id,path,...entry.seo};
    const focus=symbolFocus.get(entry.slug);
    return {path,id,route:focus?{...route,title:focus.title}:route,query,entry};
  }
  if(productionBuild && design.routes.art){
    const id=path==='/dream-map'&&design.routes.map?'map':path==='/dream-art'?'art':isSharedDreamPath(path)?'shared':null;
    if(id)return {path,id,route:design.routes[id],query};
  }
  if (productionBuild && isAdmin(path)) notFound();
  let id = integrationEnabled && !(demoEnabled && query.fixture === '1')
    ? integrationView(design.routes,path,query.view)
    : getView(design.routes,path,query.view,demoEnabled);
  if (!id) notFound();
  if (productionBuild && !design.liveViews.includes(id)) id = getView(design.routes,path,null,false);
  const selection=id==='dictionary'?browse(query,locale):null;
  if(selection===false){
    // Old bookmarks used 12 results per page. Rescue only previously valid
    // pages that no longer exist after moving to 24, never malformed filters.
    if(typeof query.page==='string' && /^[1-9]\d{0,3}$/.test(query.page)){
      const first=browse({...query,page:'1'},locale);
      if(first && (Number(query.page)-1)*12<first.total){
        const params=new URLSearchParams({...first.params,page:String(Math.ceil(Number(query.page)/2))});
        redirect(localePath(path,locale)+'?'+params+'#matches');
      }
    }
    notFound();
  }
  const route = id==='dictionary'?{...design.routes[id],...dictionaryMetadata}
    :id==='home' && productionBuild?{...design.routes[id],...homeMetadata}:design.routes[id];
  return {path, id, route, query, selection};
}

function metadataFor({path,route,entry,story,topic,scenario},locale,query) {
  const publicPage = route.seo === 'index' && !query.view && !(['art','story','map','plans'].includes(route.id) && Object.keys(query).length);
  const index = publicPage && indexingEnabled && (locale==='en'||chineseIndexPages.includes(path)) && !entry?.noindex && !((scenario || topic || path.startsWith('/dream-dictionary')) && Object.keys(query).length);
  const localized = story?route:catalogSites[locale]?catalogSites[locale].metadata(path,{entry,topic,scenario}):locale==='zh' ? chineseMetadata(path) : {};
  const publishedPath=localePath(path,locale);
  const title=route.id==='plans'?(route.seo==='index'?pricingCopy[locale].title:pricingLabels[locale][1])+' · '+brand:localized.title || route.title;
  const metadata = {title, robots: {index, follow: publicPage && indexingEnabled}};
  // Public ownership proof for the canonical production homepage only.
  if (locale==='en' && productionBuild && index && path === '/' && !Object.keys(query).length) {
    metadata.other = {'ahrefs-site-verification': 'bf413790e5585012e4b894503f3593ec9acd9a519b03c8c810e848223e9094c2'};
  }
  const focus=scenario||symbolFocus.get(entry?.slug);
  const cover=focus?scenarioCover(focus,design.screens.story.images):topic?topicCover(topic):story?{url:story.image.src,width:story.image.height,height:story.image.height,alt:story.alt}
    :entry && Object.hasOwn(dedicatedCovers,entry.slug)
      ? {url:'/dictionary-symbols/hero/'+entry.slug+'.webp',width:896,height:896,alt:locale==='zh'?symbolCoverAlts[entry.slug]:dedicatedCovers[entry.slug]}
    :{url:'/og-image.png',width:1200,height:630,alt:'AI Dream Interpreter'};
  if(!story&&locale==='zh')cover.alt=entry?symbolCoverAlts[entry.slug]:localized.title;
  if(!story&&catalogSites[locale]){
    const alt=catalogSites[locale].copy(cover.alt);
    cover.alt=alt===cover.alt?localized.title:alt;
  }
  const description=localized.description || (entry ? symbolDescription(entry) : route.description);
  if (publicPage) Object.assign(metadata, {
    description,
    alternates: {canonical: publishedPath, languages:index && !Object.keys(query).length ? languageAlternates(path) : undefined},
    openGraph: {
      title, description, siteName:brand, url: publishedPath, locale:locales[locale].og, type: scenario||story?'article':'website',
      images: [cover],
    },
    twitter: {card: 'summary_large_image', title, description, images: [cover]},
  });
  return metadata;
}


export function hintFor(locale,symbol) {
  if(catalogSites[locale] && bySlug.has(symbol))return catalogSites[locale].hint(symbol);
  if(locale==='zh' && bySlug.has(symbol))return '我梦见了'+symbolNames[symbol]+'……';
  return symbolHint(symbol);
}

export async function pageModel(props,locale,compile=false) {
  const page=await resolvePage(props,locale);
  const {path,id,route,query,entry,selection,story,topic,scenario}=page;
  const screen = id==='about'?design.screens.privacy:topic||scenario?design.screens.dictionary:id==='symbol'?design.screens.snake:design.screens[id];
  const html = scenario?scenarioPage(design.screens,scenario)
    : topic?themePage(design.screens,topic)
    : id==='dictionary'?dictionaryPage(design.screens,selection)
    : entry?symbolPage(design.screens,entry)
    : id==='art' && ['create','mine','review'].includes(query.tab)?screen.tabHtml
    : screen.readingHtml && query.example!=='train' ? screen.readingHtml : screen.html;

  const focus=scenario||symbolFocus.get(entry?.slug);
  const cover=focus?scenarioCover(focus,design.screens.story.images).url:topic?topicCover(topic).url:undefined;
  const shell=localizedPage(html,{path,locale,entry,selection,cover,query:compile?{}:query});
  const pricing=id==='plans' && route.seo==='index';
  const markup=pricing?pricingPage(shell,locale,design.screens.story.images.boat.src):story?storyPage(shell,story,screen.images):shell;
  const meta=story?route:catalogSites[locale]?catalogSites[locale].metadata(path,{entry,topic,scenario}):locale==='zh'?chineseMetadata(path):{};
  const localizedSchema=!story && !entry && path!=='/subscription' && path!=='/' && path!=='/about' && locale!=='en' && chineseIndexPages.includes(path) && !Object.keys(query).length
    ? JSON.stringify({'@context':'https://schema.org','@type':topic||scenario?'Article':'WebPage',
      name:meta.title,description:meta.description,inLanguage:locales[locale].lang,url:'https://dreaminterpretation.online'+localePath(path,locale)}).replaceAll('<','\\u003c')
    :null;
  const schemas=[];
  if(!Object.keys(query).length){
    if(localizedSchema)schemas.push(localizedSchema);
    if(pricing)schemas.push(JSON.stringify({'@context':'https://schema.org','@type':'WebPage',
      name:pricingCopy[locale].title,description:pricingCopy[locale].description,inLanguage:locales[locale].lang,
      url:'https://dreaminterpretation.online'+localePath(path,locale)}).replaceAll('<','\\u003c'));
    if(id==='home' && productionBuild)schemas.push(homeSchema(locale));
    if(id==='about' && productionBuild)schemas.push(aboutSchema(locale));
    if(story || (locale==='en' && id==='art'))schemas.push(artSchema(route,story,design.screens.story.images));
    if(entry)schemas.push(symbolSchema(entry,locale,meta.description));
    if(locale==='en' && scenario)schemas.push(scenarioSchema(scenario));
    if(locale==='en' && topic)schemas.push(themeSchema(topic));
  }
  return {
    metadata:metadataFor(page,locale,query),
    ...(compile?{withQuery:metadataFor(page,locale,{q:'x'}),withView:metadataFor(page,locale,{view:'x'})}:{}),
    theme:screen.theme, access:route.access, seo:route.seo,
    id,path,query,slug:entry?.slug,localizedPaths,markup,schemas,
    hint:id==='home'?hintFor(locale,query.symbol):undefined,
  };
}
