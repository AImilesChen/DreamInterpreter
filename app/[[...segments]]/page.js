import {notFound, redirect} from 'next/navigation';
import {bySlug, browse} from '../../backend/dictionary.mjs';
import {dictionaryMetadata, dictionaryPage, symbolPage, symbolDescription, symbolHint, symbolSchema} from '../../lib/dictionary-pages.mjs';
import {artSchema,findStory,storyPage,storyRoute} from '../../lib/art-story.mjs';
import Script from 'next/script';
import design from '../../generated/design.json';
import {getView, integrationView, isAdmin} from '../../lib/routes.mjs';
import {cloudflareBuild, demoEnabled, indexingEnabled, integrationEnabled, productionBuild} from '../../lib/config.mjs';

async function resolvePage({params, searchParams}) {
  const {segments} = await params;
  const query = await searchParams;
  const path = '/' + (segments || []).join('/');
  if(path==='/dream-art' && typeof query.example==='string' && findStory(query.example,design.screens.story.images)){
    redirect('/dream-art/'+query.example);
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
    return {path,id,route,query,entry};
  }
  if(productionBuild && design.routes.art){
    const id=path==='/dream-map'&&design.routes.map?'map':path==='/dream-art'?'art':/^\/dreams\/[a-f0-9-]{36}$/.test(path)?'shared':null;
    if(id)return {path,id,route:design.routes[id],query};
  }
  if (productionBuild && isAdmin(path)) notFound();
  let id = integrationEnabled && !(demoEnabled && query.fixture === '1')
    ? integrationView(design.routes,path,query.view)
    : getView(design.routes,path,query.view,demoEnabled);
  if (!id) notFound();
  if (productionBuild && !design.liveViews.includes(id)) id = getView(design.routes,path,null,false);
  const selection=id==='dictionary'?browse(query):null;
  if(selection===false)notFound();
  const route = id==='dictionary'?{...design.routes[id],...dictionaryMetadata}:design.routes[id];
  return {path, id, route, query, selection};
}

export async function generateMetadata(props) {
  const {path, route, query, entry, story} = await resolvePage(props);
  const publicPage = route.seo === 'index' && !query.view && !(['art','story','map'].includes(route.id) && Object.keys(query).length);
  const index = publicPage && indexingEnabled && !entry?.noindex && !(path.startsWith('/dream-dictionary') && Object.keys(query).length);
  const metadata = {title: route.title, robots: {index, follow: publicPage && indexingEnabled}};
  // Public ownership proof for the canonical production homepage only.
  if (productionBuild && index && path === '/' && !Object.keys(query).length) {
    metadata.other = {'ahrefs-site-verification': 'bf413790e5585012e4b894503f3593ec9acd9a519b03c8c810e848223e9094c2'};
  }
  const cover=story?{url:story.image.src,width:story.image.height,height:story.image.height,alt:story.alt}
    :{url:'/og-image.png',width:1200,height:630,alt:'AI Dream Interpreter'};
  const description=entry ? symbolDescription(entry) : route.description;
  if (publicPage) Object.assign(metadata, {
    description,
    alternates: {canonical: path},
    openGraph: {
      title: route.title, description, url: path, type: 'website',
      images: [cover],
    },
    twitter: {card: 'summary_large_image', title: route.title, description, images: [cover]},
  });
  return metadata;
}

export default async function Page(props) {
  const {path, id, route, query, entry, selection, story} = await resolvePage(props);
  const screen = id==='symbol'?design.screens.snake:design.screens[id];
  const html = story?storyPage(screen.html,story)
    : id==='dictionary'?dictionaryPage(design.screens,selection)
    : entry?symbolPage(design.screens,entry)
    : id==='art' && ['create','mine','review'].includes(query.tab)?screen.tabHtml
    : screen.readingHtml && query.example!=='train' ? screen.readingHtml : screen.html;
  const fixture = demoEnabled && query.fixture === '1';
  return (
    <div className={'app-screen ' + (id === 'cookies' || id === 'cookie-confirm' ? 'inside' : screen.theme)}
      data-ga={productionBuild && indexingEnabled && route.seo==='index' && !Object.keys(query).length &&
        (entry || /^\/dream-(scenarios|themes|emotions|guides)\//.test(path)) ? 'G-GJXQEL24W3' : undefined}
      data-dictionary-entry={entry?.slug}
      data-symbol-hint={id==='home'?symbolHint(query.symbol):undefined}
      data-screen={id} data-route={path} data-access={route.access}
      data-staff={isAdmin(path)} data-demo={demoEnabled || (cloudflareBuild && !productionBuild)} data-fixture={fixture}
      data-integration={integrationEnabled && !fixture}>
      <div className="screen-content" dangerouslySetInnerHTML={{__html: html}} />
      {(story || id==='art') && !Object.keys(query).length && <script type="application/ld+json" dangerouslySetInnerHTML={{__html:artSchema(route,story,design.screens.story.images)}} />}
      {entry && <script type="application/ld+json" dangerouslySetInnerHTML={{__html:symbolSchema(entry)}} />}
      {!productionBuild && (demoEnabled || cloudflareBuild) && <aside className="preview-bar" aria-label="Preview">
        <span>{cloudflareBuild ? 'Staging preview · Use sample data' : integrationEnabled && !fixture ? 'Local integration · Use sample data' : 'Local demo · Use sample data'}</span>
        {demoEnabled && !cloudflareBuild && <a href="/ui-review">Review states</a>}
      </aside>}
      {productionBuild ? <script src="/ui/content.js" type="module" /> :
        <Script src="/frontend/index.js" type="module" strategy="afterInteractive" />}
    </div>
  );
}
