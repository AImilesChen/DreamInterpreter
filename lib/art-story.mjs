import {origin} from './routes.mjs';
import {collection} from '../scripts/art-collection.mjs';
import {reports} from '../content/dream-reports.mjs';

const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const paragraphs=lines=>lines.map(line=>`<p>${escape(line)}</p>`).join('');

export function findStory(id,images){
  if(!/^[a-z0-9-]+$/.test(id)||!Object.hasOwn(images,id))return;
  if(!Object.hasOwn(reports,id))return;
  return {...reports[id],id,image:images[id]};
}

export function storyRoute(path,story){
  const topic=story.topic[0].toUpperCase()+story.topic.slice(1);
  return {id:'story',path,access:'public',seo:'index',
    title:topic+' meaning – '+story.title,description:story.description};
}

export function artSchema(route,story,images){
  const gallery=origin+'/dream-art',url=origin+route.path;
  const page=story?{
    '@type':'Article',headline:story.title,about:story.topic,url,description:story.description,
    author:{'@type':'Organization',name:'Dream Interpreter',url:origin},
    image:{'@type':'ImageObject',contentUrl:origin+story.image.src,description:story.alt}
  }:{
    '@type':'CollectionPage',name:'Dream Art Gallery',url,description:route.description,
    mainEntity:{'@type':'ItemList',itemListElement:collection.map(({id,title},i)=>({
      '@type':'ListItem',position:i+1,name:title,url:gallery+'/'+id,image:origin+images[id].src
    }))}
  };
  const trail=[{'@type':'ListItem',position:1,name:'Dream Art',item:gallery}];
  if(story)trail.push({'@type':'ListItem',position:2,name:story.title,item:url});
  return JSON.stringify({'@context':'https://schema.org','@graph':story?
    [page,{'@type':'BreadcrumbList',itemListElement:trail}]:[page]}).replaceAll('<','\\u003c');
}

export function storyPage(template,entry){
  const {title,story,reading,image}=entry;
  const {src,thumb,height,symbol}=image;
  const symbolName=symbol[0].toUpperCase()+symbol.slice(1).replaceAll('-',' ');
  const back=symbol==='spaceship'?'/dream-dictionary/spaceship#dreams':'/dream-art';
  const main=`<main class="wide dream-detail">
    <a class="dream-back" href="${back}">← ${symbol==='spaceship'?'Spaceship dreams':'Dream Art'}</a>
    <article>
      <div class="dream-picture">
        <img src="${src}" srcset="${thumb} 320w, ${src} 410w" sizes="(max-width:760px) 90vw, 480px" width="${height}" height="${height}" fetchpriority="high" alt="${escape(entry.alt)}">
      </div>
      <div class="dream-narrative">
        <p class="dream-topic">${escape(entry.topic)}</p>
        <h1>${escape(title)}</h1>
        <a class="dream-subject" href="/dream-dictionary/${symbol}">${escape(symbolName)} dream meaning ↗</a>
        <section class="dream-text" aria-label="The dream">${paragraphs(story)}</section>
        <section class="dream-reading">
          <h2>Dream Interpretation</h2>
          ${reading.map(([label,body])=>`${label?`<h3>${escape(label)}</h3>`:''}<p>${escape(body)}</p>`).join('')}
        </section>
        <p class="dream-credit">Anonymized dream account. Illustration by Dream Interpreter.</p>
        <a class="button gold" href="${symbol==='spaceship'?'/?symbol=spaceship#interpret':'/#interpret'}"><img src="/ui/assets/icons/sparkle.svg" alt="" width="21" height="21">Interpret my dream</a>
      </div>
    </article>
  </main>`;
  return template.replace(/<main[\s\S]*?<\/main>/,()=>main);
}
