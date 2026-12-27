import {catalogSites} from '../lib/locale-sites.mjs';
import {scenarioByPath,scenarioPage,scenarioCover,scenarioSchema,symbolFocus} from '../lib/dream-scenarios.mjs';
import {notFound, permanentRedirect, redirect} from 'next/navigation';
import {homeMetadata,homeSchema} from '../lib/home-seo.mjs';
import {bySlug, browse} from '../backend/dictionary.mjs';
import {dictionaryMetadata, dictionaryPage, symbolPage, symbolDescription, symbolHint, symbolSchema} from '../lib/dictionary-pages.mjs';
import {artSchema,findStory,storyPage,storyRoute} from '../lib/art-story.mjs';
import {themeByPath,themePage,themeSchema,topicCover} from '../lib/dictionary-themes.mjs';
import Script from 'next/script';
import design from '../generated/design.json';
import {getView, integrationView, isAdmin} from '../lib/routes.mjs';
import {cloudflareBuild, demoEnabled, indexingEnabled, integrationEnabled, productionBuild} from '../lib/config.mjs';
import {chineseIndexPages, chineseMetadata, hasChinesePage, languageAlternates, localizedPage, localizedPaths} from '../lib/chinese-site.mjs';
import {isSharedDreamPath,localePath,locales} from '../public/frontend/locale.js';
import {railwayExamplePath} from '../content/railway-station-example.mjs';
import {dedicatedCovers} from '../content/dictionary-articles.mjs';
import {symbolCoverAlts} from '../content/zh/symbol-covers.mjs';
import {symbolNames} from '../public/frontend/chinese-symbols.js';
import {chineseArtStories} from '../content/zh/art.mjs';

async function resolvePage({params, searchParams},locale) {
  const {segments} = await params;
  const query = await searchParams;
  const path = '/' + (segments || []).join('/');
  if(locale!=='en' && !hasChinesePage(path))notFound();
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
    const story=findStory(segments[1],design.screens.story.images);
    if(!story)notFound();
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

export async function siteMetadata(props,locale='en') {
  const {path, route, query, entry, story, topic, scenario} = await resolvePage(props,locale);
  const publicPage = route.seo === 'index' && !query.view && !(['art','story','map'].includes(route.id) && Object.keys(query).length);
  const index = publicPage && indexingEnabled && (locale==='en'||chineseIndexPages.includes(path)) && !entry?.noindex && !((scenario || topic || path.startsWith('/dream-dictionary')) && Object.keys(query).length);
  const localized = catalogSites[locale]?catalogSites[locale].metadata(path,{entry,story,topic,scenario}):locale==='zh' ? chineseMetadata(path) : {};
  const publishedPath=localePath(path,locale);
  const title=localized.title || route.title;
  const metadata = {title, robots: {index, follow: publicPage && indexingEnabled}};
  // Public ownership proof for the canonical production homepage only.
  if (locale==='en' && productionBuild && index && path === '/' && !Object.keys(query).length) {
    metadata.other = {'ahrefs-site-verification': 'bf413790e5585012e4b894503f3593ec9acd9a519b03c8c810e848223e9094c2'};
  }
  const focus=scenario||symbolFocus.get(entry?.slug);
  const cover=focus?scenarioCover(focus,design.screens.story.images):topic?topicCover(topic):story?{url:story.image.src,width:story.image.height,height:story.image.height,alt:locale==='zh'?chineseArtStories[story.id].alt:story.alt}
    :entry && Object.hasOwn(dedicatedCovers,entry.slug)
      ? {url:'/dictionary-symbols/hero/'+entry.slug+'.webp',width:896,height:896,alt:locale==='zh'?symbolCoverAlts[entry.slug]:dedicatedCovers[entry.slug]}
    :{url:'/og-image.png',width:1200,height:630,alt:'AI Dream Interpreter'};
  if(locale==='zh')cover.alt=entry?symbolCoverAlts[entry.slug]:story?chineseArtStories[story.id].alt:localized.title;
  if(catalogSites[locale]){
    const alt=catalogSites[locale].copy(cover.alt);
    cover.alt=alt===cover.alt?localized.title:alt;
  }
  const description=localized.description || (entry ? symbolDescription(entry) : route.description);
  if (publicPage) Object.assign(metadata, {
    description,
    alternates: {canonical: publishedPath, languages:index && !Object.keys(query).length ? languageAlternates(path) : undefined},
    openGraph: {
      title, description, url: publishedPath, locale:locales[locale].og, type: scenario||story?'article':'website',
      images: [cover],
    },
    twitter: {card: 'summary_large_image', title, description, images: [cover]},
  });
  return metadata;
}


export async function SitePage({locale,...props}) {
  const {path, id, route, query, entry, selection, story, topic, scenario} = await resolvePage(props,locale);
  const screen = topic||scenario?design.screens.dictionary:id==='symbol'?design.screens.snake:design.screens[id];
  const html = scenario?scenarioPage(design.screens,scenario)
    : topic?themePage(design.screens,topic)
    : story?storyPage(screen.html,locale==='zh'?{...story,...chineseArtStories[story.id]}:story)
    : id==='dictionary'?dictionaryPage(design.screens,selection)
    : entry?symbolPage(design.screens,entry)
    : id==='art' && ['create','mine','review'].includes(query.tab)?screen.tabHtml
    : screen.readingHtml && query.example!=='train' ? screen.readingHtml : screen.html;
  const fixture = demoEnabled && query.fixture === '1';
  const focus=scenario||symbolFocus.get(entry?.slug);
  const cover=focus?scenarioCover(focus,design.screens.story.images).url:topic?topicCover(topic).url:undefined;
  const markup=localizedPage(html,{path,locale,entry,selection,cover,query});
  const meta=catalogSites[locale]?catalogSites[locale].metadata(path,{entry,story,topic,scenario}):locale==='zh'?chineseMetadata(path):{};
  const localizedSchema=!entry && locale!=='en' && chineseIndexPages.includes(path) && !Object.keys(query).length
    ? JSON.stringify({'@context':'https://schema.org','@type':path==='/'?'WebSite':entry||topic||scenario||story?'Article':'WebPage',
      ...(story?{headline:catalogSites[locale]?catalogSites[locale].copy(story.title):chineseArtStories[story.id].title,image:'https://dreaminterpretation.online'+story.image.src,about:catalogSites[locale]?catalogSites[locale].copy(story.topic):chineseArtStories[story.id].topic}:{}),
      name:meta.title,description:meta.description,inLanguage:locales[locale].lang,url:'https://dreaminterpretation.online'+localePath(path,locale)}).replaceAll('<','\\u003c')
    :null;
  return (
    <div className={'app-screen ' + (id === 'cookies' || id === 'cookie-confirm' ? 'inside' : screen.theme)}
      data-ga={productionBuild && indexingEnabled && route.seo==='index' && !Object.keys(query).length &&
        (entry || /^\/dream-(scenarios|themes|emotions|guides)\//.test(path)) ? 'G-GJXQEL24W3' : undefined}
      data-dictionary-entry={entry?.slug}
      data-localized-paths={locale!=='en'?localizedPaths:undefined}
      data-symbol-hint={id==='home'?(catalogSites[locale]&&bySlug.has(query.symbol)?catalogSites[locale].hint(query.symbol):locale==='zh'&&bySlug.has(query.symbol)?'我梦见了'+symbolNames[query.symbol]+'……':symbolHint(query.symbol)):undefined}
      data-screen={id} data-route={path} data-access={route.access}
      data-staff={isAdmin(path)} data-demo={demoEnabled || (cloudflareBuild && !productionBuild)} data-fixture={fixture}
      data-integration={integrationEnabled && !fixture}>
      {productionBuild && id==='home' && <>
        {/* A same-tab layout hint only. The session still determines access and content. */}
        <script suppressHydrationWarning dangerouslySetInnerHTML={{__html:`
          try {
            const age = Date.now() - Number(sessionStorage.getItem('dreamintegration.reportLayout'));
            if ((age >= 0 && age < 1800000) || sessionStorage.getItem('dreamintegration.request') ||
                new URLSearchParams(location.search).get('journal') || location.hash === '#resume-reading') {
              document.currentScript.dataset.waitForReading = 'true';
            }
          } catch {}
        `}} />
        <link rel="preload" as="image" media="(max-width:699px)" href="/ui/assets/lake-mobile.webp" fetchPriority="high" />
        <link rel="preload" as="image" media="not all and (max-width:699px)" href="/ui/assets/lake-desktop.webp" fetchPriority="high" />
      </>}
      {productionBuild && id==='map' && <>
        <link rel="modulepreload" href={design.assets.map} />
        <link rel="preload" as="script" href={design.assets.engine} />
        <link rel="preload" as="fetch" crossOrigin="anonymous" href="/map/centres.json" />
      </>}
      <div className="screen-content" dangerouslySetInnerHTML={{__html: markup}} />
      {localizedSchema && <script type="application/ld+json" dangerouslySetInnerHTML={{__html:localizedSchema}} />}
      {locale==='en' && id==='home' && productionBuild && !Object.keys(query).length && <script type="application/ld+json" dangerouslySetInnerHTML={{__html:homeSchema()}} />}
      {locale==='en' && (story || id==='art') && !Object.keys(query).length && <script type="application/ld+json" dangerouslySetInnerHTML={{__html:artSchema(route,story,design.screens.story.images)}} />}
      {entry && !Object.keys(query).length && <script type="application/ld+json" dangerouslySetInnerHTML={{__html:symbolSchema(entry,locale,meta.description)}} />}
      {locale==='en' && scenario && !Object.keys(query).length && <script type="application/ld+json" dangerouslySetInnerHTML={{__html:scenarioSchema(scenario)}} />}
      {locale==='en' && topic && !Object.keys(query).length && <script type="application/ld+json" dangerouslySetInnerHTML={{__html:themeSchema(topic)}} />}
      {!productionBuild && (demoEnabled || cloudflareBuild) && <aside className="preview-bar" aria-label="Preview">
        <span>{cloudflareBuild ? 'Staging preview · Use sample data' : integrationEnabled && !fixture ? 'Local integration · Use sample data' : 'Local demo · Use sample data'}</span>
        {demoEnabled && !cloudflareBuild && <a href="/ui-review">Review states</a>}
      </aside>}
      {productionBuild ? <script src={design.assets.script} type="module" /> :
        <Script src="/frontend/index.js" type="module" strategy="afterInteractive" />}
    </div>
  );
}
