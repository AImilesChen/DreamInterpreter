import {notFound} from 'next/navigation';
import Script from 'next/script';
import design from '../../generated/design.json';
import {getView, integrationView, isAdmin} from '../../lib/routes.mjs';
import {cloudflareBuild, demoEnabled, indexingEnabled, integrationEnabled, productionBuild} from '../../lib/config.mjs';

async function resolvePage({params, searchParams}) {
  const {segments} = await params;
  const query = await searchParams;
  const path = '/' + (segments || []).join('/');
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
  return {path, id, route: design.routes[id], query};
}

export async function generateMetadata(props) {
  const {path, route, query} = await resolvePage(props);
  const publicPage = route.seo === 'index' && !query.view && !(['art','map'].includes(route.id) && Object.keys(query).length);
  const index = publicPage && indexingEnabled;
  const metadata = {title: route.title, robots: {index, follow: index}};
  if (publicPage) Object.assign(metadata, {
    description: route.description,
    alternates: {canonical: path},
    openGraph: {
      title: route.title, description: route.description, url: path, type: 'website',
      images: [{url: '/og-image.png', width: 1200, height: 630, alt: 'AI Dream Interpreter'}],
    },
    twitter: {card: 'summary_large_image', title: route.title, description: route.description, images: ['/og-image.png']},
  });
  return metadata;
}

export default async function Page(props) {
  const {path, id, route, query} = await resolvePage(props);
  const screen = design.screens[id];
  const fixture = demoEnabled && query.fixture === '1';
  return (
    <div className={'app-screen ' + (id === 'cookies' || id === 'cookie-confirm' ? 'inside' : screen.theme)}
      data-ga={indexingEnabled && !query.view && route.seo === 'index' ? process.env.DREAM_GA4_ID : undefined}
      data-screen={id} data-route={path} data-access={route.access}
      data-staff={isAdmin(path)} data-demo={demoEnabled || (cloudflareBuild && !productionBuild)} data-fixture={fixture}
      data-integration={integrationEnabled && !fixture}>
      <div className="screen-content" dangerouslySetInnerHTML={{__html: screen.readingHtml && query.example!=='train' ? screen.readingHtml : screen.html}} />
      {!productionBuild && (demoEnabled || cloudflareBuild) && <aside className="preview-bar" aria-label="Preview">
        <span>{cloudflareBuild ? 'Staging preview · Use sample data' : integrationEnabled && !fixture ? 'Local integration · Use sample data' : 'Local demo · Use sample data'}</span>
        {demoEnabled && !cloudflareBuild && <a href="/ui-review">Review states</a>}
      </aside>}
      {productionBuild ? <script src="/ui/content.js" type="module" /> :
        <Script src="/frontend/index.js" type="module" strategy="afterInteractive" />}
    </div>
  );
}
