import {articles} from '../content/dictionary-articles.mjs';
import {findStory} from './art-story.mjs';
import {bySlug} from '../backend/dictionary.mjs';
import {dictionaryPath as base} from '../public/frontend/symbol-search.js';
import {origin} from './routes.mjs';

const esc=text=>String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const arrow='<img class="ico" alt="" src="/ui/assets/icons/arrow-up-right.svg" width="22" height="22">';
const symbolLink=entry=>`<a href="${base}/${entry.slug}">${esc(entry.title)} Dream Meaning${arrow}</a>`;
const artLink=entry=>`<a href="/dream-art?symbol=${entry.slug}">Explore ${esc(entry.title)} in Dream Art${arrow}</a>`;
const href=params=>base+'?'+esc(new URLSearchParams(params))+'#matches';
const cta=html=>html.match(/<h2>Curious about the whole dream\?<\/h2>[\s\S]*?(?=<\/article>)/)?.[0]||'';

function results({items,page,total,params,pages,subgroups}){
  const {letter,category,group}=params;
  const label=letter?'Starts with '+letter:category?'Category · '+category:group||'All symbols';
  const message=total?esc(label)+' · '+total:letter?'No published symbols begin with '+letter+' yet.':'No published symbols are available in this category yet.';
  const filters=subgroups.length>1?`<div class="cats subgroups" aria-label="Filter this category">${[null,...subgroups].map(name=>
    `<a href="${href(name?{category,group:name}:{category})}" ${(group||null)===name?'aria-current="true"':''}>${esc(name||'All')}</a>`).join('')}</div>`:'';
  const move=(n,text)=>`<a class="button" href="${href({...params,page:n})}">${text}</a>`;
  return `<div class="note"><img src="/ui/assets/icons/moon.svg" class="ico" alt="" width="22" height="22"><div>${message}
    <a href="${total?base:href({page:1})}">${total?'Clear search':'Browse all symbols'}</a></div></div>${filters}
    <div class="listing">${items.map(symbolLink).join('')}</div>
    ${pages>1?`<div class="row symbol-pages">${page>1?move(page-1,'Previous'):''}<span>Page ${page} of ${pages}</span>${page<pages?move(page+1,'Next'):''}</div>`:''}`;
}

export function dictionaryPage(screens,selection){
  const selected=selection?.params||{};
  return screens.dictionary.html
    .replace(/<button([^>]*?)data-(letter|cat)="([A-Za-z]+)"([^>]*)>([^<]+)<\/button>/g,
      (_,before,type,label,after,caption)=>{
        const key=type==='cat'?'category':'letter';
        return `<a${before}data-${type}="${label}"${after} href="${href({[key]:label})}" ${selected[key]===label?'aria-current="true"':''}>${caption}</a>`;
      })
    .replace('id="symbol"', 'id="symbol" type="search" autocomplete="off" maxlength="100"')
    .replace('<div id="matches" role="status"></div>',`<div id="matches" tabindex="-1" aria-live="polite">${selection?results(selection):''}</div>`)
    .replace('</main>',`<section class="dictionary-cta">${cta(screens.snake.html)}</section></main>`);
}

export function symbolPage(screens,entry){
  const {title,category,meaning,scenes,question,related}=entry;
  const label=esc(title)+' Dream Meaning';
  const article=articles.get(entry.slug);
  const template=entry.group==='Featured'?screens[entry.slug]?.html ?? screens.snake.html:screens.snake.html;
  const guides=entry.group==='Featured'?template.match(/<h2>Related<\/h2><div class="listing">([\s\S]*?)<\/div>/)?.[1]||'':'';
  const links=related.map(slug=>symbolLink(bySlug.get(slug))).join('');
  const main=article?illustratedPage(entry,article,screens.story.images,links+guides):`<main class="wide symbol-page">
    <div class="eyebrow" aria-label="Breadcrumb"><a href="${base}">Dream Dictionary</a> &nbsp; / &nbsp; <a href="${href({category})}">${esc(category)}</a></div>
    <h1>${label}</h1>
    <div class="reader"><aside><div class="eyebrow">On this page</div>
      <a href="#scenes">Dream scenarios</a><a href="#reflection">Reflection question</a><a href="#related">Related symbols</a>
    </aside><article><p>${esc(meaning)}</p>
      <h2 id="scenes">Dream scenarios</h2>${scenes.map(s=>'<p>'+esc(s)+'</p>').join('')}
      <blockquote id="reflection"><small>Reflection question</small>${esc(question)}</blockquote>
      <h2 id="related">Related symbols</h2><div class="listing">${links}${artLink(entry)}</div>
      ${cta(screens.snake.html)}</article></div></main>`;
  return template.replace(/<main[\s\S]*?<\/main>/,()=>main);
}

export function symbolHint(slug){
  return bySlug.has(slug)?articles.get(slug)?.hint:undefined;
}

const chevron='<svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="m4 7 6 6 6-6"/></svg>';

function overviewBlock({heading,paragraphs}){
  const highlight=text=>esc(text).replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>');
  return `<section class="reading-overview" aria-labelledby="overview-title">
    <h2 id="overview-title">${esc(heading)}</h2>
    <div>
      ${paragraphs.map(text=>`<p>${highlight(text)}</p>`).join('')}
    </div>
  </section>`;
}

function detailBlocks({details,life}){
  return `<section id="details" aria-labelledby="detail-title">
    <h2 id="detail-title">${esc(details.heading)}</h2>
    <table aria-labelledby="detail-title">
      <thead><tr>${details.columns.map(col=>`<th scope="col">${esc(col)}</th>`).join('')}</tr></thead>
      <tbody>${details.rows.map(([label,reading,prompt])=>`<tr>
        <th scope="row">${esc(label)}</th><td>${esc(reading)}</td><td>${esc(prompt)}</td>
      </tr>`).join('')}</tbody>
    </table>
  </section>
  <section id="waking-life" aria-labelledby="life-title">
    <h2 id="life-title">${esc(life.heading)}</h2>
    ${life.sections.map(([label,body])=>`<div><h3>${esc(label)}</h3><p>${esc(body)}</p></div>`).join('')}
  </section>`;
}

function illustratedPage(entry,article,images,related){
  const {slug,title,category,meaning,question}=entry;
  const {intro=meaning,lead,heading,titles,scenes=entry.scenes,action,faq}=article;
  const stories=article.cases.flatMap(([id,caption])=>{
    const story=findStory(id,images);
    return story?[{...story,caption}]:[];
  });
  const hero=stories.find(s=>s.id===article.hero)??stories[0];
  const interpret=`<a class="button gold" href="/?symbol=${slug}#interpret"><img src="/ui/assets/icons/sparkle.svg" alt="" width="21" height="21">Interpret my dream</a>`;
  const cards=stories.map(({id,title,alt,image,caption})=>`<a href="/dream-art/${id}">
    <img src="${image.thumb}" alt="${esc(alt)}" width="320" height="320" loading="lazy">
    <div><span>${esc(title)} <span aria-hidden="true">↗</span></span>${caption?`<p>${esc(caption)}</p>`:''}</div>
  </a>`).join('');
  const expanded=Boolean(article.overview);
  const relatedBlock=`<section id="related"><h2>${expanded?'Related reading':entry.group==='Featured'?'Related symbols and guides':'Related symbols'}</h2><div class="listing">${related}</div></section>`;
  return `<main class="wide symbol-page flight${expanded?' long-reading':''}">
    <article>
      <div class="flight-hero${hero?'':' text-only'}">
        <div class="flight-copy">
          <nav aria-label="Breadcrumb" class="flight-kicker"><a href="${base}">Dream Dictionary</a><span>/</span><a href="${href({category})}">${esc(category)}</a></nav>
          <h1>${esc(title)} <br>Dream Meaning</h1>
          <p>${esc(intro)} <em>${esc(lead)}</em></p>
          <div class="flight-links">${interpret}${hero?`<a href="#dreams">Read the ${stories.length===1?'dream':'dreams'} ↓</a>`:'<a href="#scenes">Explore the scenarios ↓</a>'}</div>
        </div>
        ${hero?`<a class="flight-art" href="/dream-art/${hero.id}" aria-label="Read ${esc(hero.title)}">
          <img src="${hero.image.src}" srcset="${hero.image.thumb} 320w, ${hero.image.src} 410w" sizes="(max-width: 740px) 95vw, 50vw" alt="${esc(hero.alt)}" width="410" height="410" fetchpriority="high">
          <span>Read dream <span aria-hidden="true">↗</span></span>
        </a>`:''}
      </div>
      <div data-analytics-slot></div>
      ${expanded?overviewBlock(article.overview):''}
      <section id="scenes" aria-labelledby="scene-title">
        <h2 id="scene-title">${esc(heading)}</h2>
        <div class="flight-scenes">
          ${scenes.map((body,i)=>`<div id="${titles[i].toLowerCase().replace(/[^a-z0-9]+/g,'-')}">
            ${expanded?`<span class="scene-number" aria-hidden="true">${String(i+1).padStart(2,'0')}</span>`:''}
            <h3>${esc(titles[i])}</h3><p>${esc(body)}</p>
          </div>`).join('')}
        </div>
      </section>
      ${expanded?detailBlocks(article):''}
      ${cards?`<section id="dreams">
        <h2>${esc(article.dreams)}</h2>
        <div class="flight-cards">${cards}</div>
      </section>`:''}
      <div class="flight-reading">
        <div id="reflection"><div class="flight-kicker">Reflection</div>
          <h2>${esc(question)}</h2><p>${esc(action)}</p>${interpret}
        </div>
        ${expanded?'':relatedBlock}
        <section id="questions"><h2>${expanded?'Frequently asked questions':'Common questions'}</h2>
          ${faq.map(([q,a])=>`<details><summary>${esc(q)}${chevron}</summary><p>${esc(a)}</p></details>`).join('')}
        </section>
        ${expanded?relatedBlock:''}
      </div>
    </article>
  </main>`;
}

export function symbolSchema(entry){
  const url=origin+base+'/'+entry.slug;
  return JSON.stringify({'@context':'https://schema.org','@graph':[
    {'@type':'DefinedTerm',name:entry.title,url,description:entry.meaning,
      inDefinedTermSet:{'@type':'DefinedTermSet',name:'Dream Dictionary',url:origin+base}},
    {'@type':'BreadcrumbList',itemListElement:[
      {'@type':'ListItem',position:1,name:'Dream Dictionary',item:origin+base},
      {'@type':'ListItem',position:2,name:entry.title,item:url}]}
  ]}).replaceAll('<','\\u003c');
}
