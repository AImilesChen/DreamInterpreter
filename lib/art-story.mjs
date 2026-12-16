import {reports} from '../content/dream-reports.mjs';

const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const paragraphs=lines=>lines.map(line=>`<p>${escape(line)}</p>`).join('');

export function findStory(id,images){
  if(!/^[a-z0-9-]+$/.test(id)||!Object.hasOwn(images,id))return;
  if(!Object.hasOwn(reports,id))return;
  return {...reports[id],id,image:images[id]};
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
        <img src="${src}" srcset="${thumb} 540w, ${src} 1000w" sizes="(max-width:760px) 90vw, 480px" width="1000" height="${height}" fetchpriority="high" alt="${escape(title)}">
      </div>
      <div class="dream-narrative">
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
