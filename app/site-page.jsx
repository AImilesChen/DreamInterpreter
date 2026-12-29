import Script from 'next/script';
import design from '../generated/design.json';
import {isAdmin} from '../lib/routes.mjs';
import {cloudflareBuild, demoEnabled, indexingEnabled, integrationEnabled, productionBuild} from '../lib/config.mjs';
import {pageModel} from 'dream-page-model';

export async function siteMetadata(props,locale='en') {
  return (await pageModel(props,locale)).metadata;
}

export async function SitePage({locale="en",...props}) {
  const {path,id,query,slug,theme,access,seo,localizedPaths,hint,markup,schemas}=await pageModel(props,locale);
  const client=productionBuild && design.assets.clients[locale];
  const fixture = demoEnabled && query.fixture === '1';
  return (
    <div className={'app-screen ' + (id === 'cookies' || id === 'cookie-confirm' ? 'inside' : theme)}
      data-ga={productionBuild && indexingEnabled && seo==='index' && !Object.keys(query).length &&
        (slug || /^\/dream-(scenarios|themes|emotions|guides)\//.test(path)) ? 'G-GJXQEL24W3' : undefined}
      data-dictionary-entry={slug}
      data-localized-paths={locale!=='en'?localizedPaths:undefined}
      data-symbol-hint={hint}
      data-map-module={productionBuild && id==="map"?client.map:undefined} data-screen={id} data-route={path} data-access={access}
      data-staff={isAdmin(path)} data-demo={demoEnabled || (cloudflareBuild && !productionBuild)} data-fixture={fixture}
      data-integration={integrationEnabled && !fixture}>
      {productionBuild && ['home','art','map','plans'].includes(id) && <script data-initial-reads="" dangerouslySetInnerHTML={{__html:`
        try {
          const node=document.currentScript, screen=node.parentElement.dataset.screen;
          const reads=node.reads=new Map();
          function start(path) {
            const response=fetch('/api/'+path,{credentials:'same-origin',cache:'no-store',
              signal:AbortSignal.timeout(15000)}).catch(()=>null);
            reads.set(path,response);
          }
          if(screen==='map'){
            start('map/summary?load=1');
            if(!location.search&&!history.state?.dreamMap?.nearby)start('map/dreams?country=&offset=0');
          }
          else {
            start('session');
            if(screen==='art'&&!location.search)start('gallery?sort=latest&offset=0');
          }
          setTimeout(()=>reads.clear(),15000);
        } catch {}
      `}} />}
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
        <link rel="modulepreload" href={client.map} />
        <link rel="preload" as="script" href={design.assets.engine} />
        <link rel="preload" as="fetch" crossOrigin="anonymous" href="/map/centres.json" />
        <link rel="preload" as="fetch" crossOrigin="anonymous" href="/map/countries.geojson" />
      </>}
      <div className="screen-content" dangerouslySetInnerHTML={{__html: markup}} />
      {schemas.map((schema,index)=><script key={index} type="application/ld+json" dangerouslySetInnerHTML={{__html:schema}} />)}
      {!productionBuild && (demoEnabled || cloudflareBuild) && <aside className="preview-bar" aria-label="Preview">
        <span>{cloudflareBuild ? 'Staging preview · Use sample data' : integrationEnabled && !fixture ? 'Local integration · Use sample data' : 'Local demo · Use sample data'}</span>
        {demoEnabled && !cloudflareBuild && <a href="/ui-review">Review states</a>}
      </aside>}
      {productionBuild ? <script src={client.script} type="module" /> :
        <Script src="/frontend/index.js" type="module" strategy="afterInteractive" />}
    </div>
  );
}
