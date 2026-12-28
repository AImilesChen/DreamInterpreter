import {origin} from './routes.mjs';
import {collection} from '../scripts/art-collection.mjs';
import {reports} from '../content/dream-reports.mjs';
import {chineseArtStories} from '../content/zh/art.mjs';
import {readings,labels,related} from '../content/art-readings/index.mjs';
import {locales,localePath} from '../public/frontend/locale.js';
import {symbolName} from './dictionary-guide.mjs';

const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const paragraphs=lines=>lines.map(line=>`<p>${escape(line)}</p>`).join('');

export function findStory(id,images){
  if(!/^[a-z0-9-]+$/.test(id)||!Object.hasOwn(images,id))return;
  if(!Object.hasOwn(reports,id))return;
  return {...reports[id],id,image:images[id]};
}

// Only the curated articles use these editions. Public shares and private readings have their own routes.
export function storyEdition(entry,locale='en',copy=text=>text){
  const {id,image}=entry;
  const base=locale==='zh'?chineseArtStories[id]:entry;
  const extra=readings[locale][id];
  const title=slug=>readings[locale][slug].title??(locale==='zh'?chineseArtStories[slug].title:copy(reports[slug].title));
  const sections=extra.sections??base.reading.filter(([heading])=>heading).map(row=>row.map(s=>copy(s)));
  const opening=base.reading.find(([heading])=>!heading);
  return {id,image,locale,title:title(id),alt:extra.alt??copy(base.alt),topic:copy(base.topic),
    story:extra.story??base.story.map(s=>copy(s)),intro:extra.intro??(opening?copy(opening[1]):''),
    sections:sections.map(([heading,text],i)=>[heading,text,extra.insights[i]]),
    seo:extra.seo,hook:extra.hook,question:extra.question,
    more:related[id].map(slug=>({slug,title:title(slug)}))};
}

export function storyRoute(path,story){
  const {seo,hook}=story.seo?story:readings.en[story.id];
  return {id:'story',path,access:'public',seo:'index',title:seo,description:hook};
}

export function artSchema(route,story,images){
  const locale=story?.locale||'en';
  const gallery=origin+localePath('/dream-art',locale),url=origin+localePath(route.path,locale);
  const page=story?{
    '@type':'Article',headline:story.title,about:story.topic,url,description:route.description,
    name:route.title,inLanguage:locales[locale].lang,
    author:{'@type':'Organization',name:'Dream Interpreter',url:origin},
    image:{'@type':'ImageObject',contentUrl:origin+story.image.src,description:story.alt}
  }:{
    '@type':'CollectionPage',name:'Dream Art Gallery',url,description:route.description,
    mainEntity:{'@type':'ItemList',itemListElement:collection.map(({id,title},i)=>({
      '@type':'ListItem',position:i+1,name:title,url:gallery+'/'+id,image:origin+images[id].src
    }))}
  };
  const trail=[{'@type':'ListItem',position:1,name:labels[locale][0],item:gallery}];
  if(story)trail.push({'@type':'ListItem',position:2,name:story.title,item:url});
  return JSON.stringify({'@context':'https://schema.org','@graph':story?
    [page,{'@type':'BreadcrumbList',itemListElement:trail}]:[page]}).replaceAll('<','\\u003c');
}

export function storyPage(template,entry,images){
  const article=entry.locale?entry:storyEdition(entry);
  const {title,story,sections,intro,image,locale,hook,question,more}=article;
  const {src,thumb,height,symbol}=image;
  const [gallery,account,interpretation,reflect,explore,cta,credit,dictionary]=labels[locale];
  const path=p=>localePath(p,locale);
  const subject=escape(symbolName(locale,symbol));
  const galleryUrl=path('/dream-art');
  const dictionaryUrl=path('/dream-dictionary/'+symbol);
  const back=symbol==='spaceship'&&locale!=='zh'?dictionaryUrl+'#dreams':galleryUrl;
  const cards=images?more.map(({slug,title})=>`
    <a href="${galleryUrl}/${slug}"><img src="${images[slug].thumb}" alt="" width="320" height="320" loading="lazy">
      <span>${escape(title)}</span></a>`).join(''):'';
  const main=`<main class="wide dream-detail">
    <a class="dream-back" href="${back}"><span aria-hidden="true">←</span> ${back===galleryUrl?gallery:subject}</a>
    <article>
      <div class="dream-opening">
        <div class="dream-heading">
          <h1>${escape(title)}</h1>
          <p class="dream-hook">${escape(hook)}</p>
        </div>
        <div class="dream-picture">
          <img src="${src}" srcset="${thumb} 320w, ${src} 410w" sizes="(max-width:760px) 90vw, 450px" width="${height}" height="${height}" fetchpriority="high" alt="${escape(article.alt)}">
        </div>
        <section class="dream-text" aria-labelledby="story-title">
          <h2 id="story-title">${account}</h2>
          ${paragraphs(story)}
        </section>
      </div>
      <section class="dream-reading">
        <h2>${interpretation}</h2>
        ${intro?paragraphs([intro]):''}
        ${sections.map(([heading,...lines])=>`<h3>${escape(heading)}</h3>${paragraphs(lines)}`).join('')}
        <div class="dream-reflect"><h3>${reflect}</h3><p>${escape(question)}</p></div>
        <div class="story-actions">
          <a class="button gold" href="${path('/')}${symbol==='spaceship'?'?symbol=spaceship':''}#interpret"><img src="/ui/assets/icons/sparkle.svg" alt="" width="21" height="21">${cta}</a>
          <a class="dream-subject" href="${dictionaryUrl}">${dictionary} · ${subject} <span aria-hidden="true">→</span></a>
        </div>
        <p class="dream-credit">${credit}</p>
      </section>
    </article>
    ${cards?`<section class="story-more"><h2>${explore}</h2><div>${cards}</div></section>`:''}
  </main>`;
  return template.replace(/<main[\s\S]*?<\/main>/,()=>main);
}
