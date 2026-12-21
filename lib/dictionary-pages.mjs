import {articles} from '../content/dictionary-articles.mjs';
import {findStory} from './art-story.mjs';
import {bySlug,categories,entries} from '../backend/dictionary.mjs';
import {dictionaryPath as base} from '../public/frontend/symbol-search.js';
import {origin} from './routes.mjs';

const esc=text=>String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const arrow='<img class="ico" alt="" src="/ui/assets/icons/arrow-up-right.svg" width="22" height="22">';
const symbolLink=entry=>`<a href="${base}/${entry.slug}">${esc(entry.title)} Dream Meaning${arrow}</a>`;
const artLink=entry=>`<a href="/dream-art?symbol=${entry.slug}">Explore ${esc(entry.title)} in Dream Art${arrow}</a>`;
const href=params=>base+'?'+esc(new URLSearchParams(params))+'#matches';
const cta=html=>html.match(/<h2>Curious about the whole dream\?<\/h2>[\s\S]*?(?=<\/article>)/)?.[0]||'';

export const dictionaryMetadata = {
  title: 'Dream Dictionary – Dream Symbols and Meanings',
  description: `Look up ${entries.length} dream symbols, from water and teeth to houses and volcanoes. Explore common dream scenes, possible meanings, and illustrated dream stories.`
};

export function symbolDescription(entry) {
  return articles.get(entry.slug)?.seoDescription || entry.seo.description;
}

const featuredSymbols = [
  ['water', 'A water droplet above concentric ripples.', 'Still water, rising waves, and what changes when you step in.'],
  ['teeth', 'A porcelain model of a molar on a plum-colored plinth.', 'Loose teeth, gaps, and what happens when teeth grow back.'],
  ['snake', 'A green snake coiled on a stone surface.', 'What the snake was doing and how you felt around it.'],
  ['moon', 'A full moon with visible craters against a dark blue sky.', 'Moonlight, unusual skies, and reflections in water.'],
  ['house', 'A scale model of a house with a gabled roof and front porch.', 'Familiar rooms, hidden spaces, and a house that changes.'],
  ['volcano', 'A model of a volcanic cone with lava flowing down one side.', 'The first signs, the eruption, and what comes afterwards.']
];

function featuredCards(){
  return featuredSymbols.map(([slug,alt,description])=>{
    const entry=bySlug.get(slug);
    const titleId=`featured-symbol-${slug}`;
    return `<a class="dictionary-card" href="${base}/${slug}" aria-labelledby="${titleId}">
      <img src="/dictionary-symbols/${slug}.webp" alt="${esc(alt)}" width="480" height="480" loading="lazy" decoding="async">
      <div><h3 id="${titleId}">${esc(entry.title)} <span aria-hidden="true">↗</span></h3><p>${esc(description)}</p></div>
    </a>`;
  }).join('');
}

function browseLinks(selected){
  const labels=['Animals','People','Nature','Places','Objects','Actions','Emotions','Relationships','Events','Body'];
  const active=Boolean(selected.letter);
  return `<section class="dictionary-browse" id="browse-symbols" aria-labelledby="dictionary-browse-title" tabindex="-1">
    <h2 id="dictionary-browse-title">Browse all dream symbols</h2>
    <nav class="cats" aria-label="Browse by category">${labels.filter(label=>categories.has(label)).map(label=>
      `<a data-cat="${label}" href="${href({category:label})}" ${selected.category===label?'aria-current="true"':''}>${label}</a>`).join('')}</nav>
    <details data-dictionary-letters${active?' open':''}>
      <summary id="browse-letters">Browse A–Z <span aria-hidden="true"></span></summary>
      <nav class="letters" aria-label="Browse by letter">${Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ',letter=>
        `<a data-letter="${letter}" aria-label="Browse symbols beginning with ${letter}" href="${href({letter})}" ${selected.letter===letter?'aria-current="true"':''}>${letter}</a>`).join('')}</nav>
    </details>
  </section>`;
}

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
  const guide='/dream-guides/how-to-interpret-dreams';
  const main=`<main class="wide dictionary-home">
    <div class="dictionary-intro">
      <h1>Dream Dictionary</h1>
      <p class="lead">Explore ${entries.length} dream symbols and what they might mean to you.</p>
      <form id="lookup" role="search" action="${base}#browse-symbols" method="get">
        <label for="symbol">Search dream symbols</label>
        <div class="find">
          <input id="symbol" type="search" autocomplete="off" maxlength="100" placeholder="Search for water, teeth, a house…">
          <button class="button gold" type="submit"><img class="ico" alt="" src="/ui/assets/icons/search.svg" width="22" height="22">Search</button>
        </div>
      </form>
      <div id="matches" tabindex="-1" aria-live="polite">${selection?results(selection):''}</div>
    </div>
    <div data-dictionary-explore>
      ${selection?'':`<nav class="dictionary-quick" aria-label="Dictionary shortcuts">
        <div><span>Try</span>
          ${['water','teeth','snake','moon'].map(slug=>`<a href="${base}/${slug}">${bySlug.get(slug).title}</a>`).join('')}
        </div>
        <div class="dictionary-jumps">
          <a href="#browse-symbols">Browse by category <span aria-hidden="true">↓</span></a>
          <a href="#browse-letters">Browse A–Z <span aria-hidden="true">↓</span></a>
        </div>
      </nav>
      <section class="dictionary-featured" aria-labelledby="dictionary-featured-title">
        <h2 id="dictionary-featured-title">Featured dream symbols</h2>
        <div class="dictionary-cards">${featuredCards()}</div>
      </section>`}
      ${browseLinks(selection?.params||{})}
      ${selection?'':`<section class="dictionary-scenes" aria-labelledby="dictionary-scenes-title">
        <h2 id="dictionary-scenes-title">Explore common dream scenarios</h2>
        <div>
          <a href="/dream-scenarios/being-chased">
            <h3>Being chased <span aria-hidden="true">↗</span></h3>
            <p>Did you run, hide, or turn to face whoever was behind you? Start with the moment you made that choice.</p>
          </a>
          <a href="/dream-scenarios/falling">
            <h3>Falling <span aria-hidden="true">↗</span></h3>
            <p>Did the ground give way, or did you let go? How the fall began can help explain why it felt frightening or freeing.</p>
          </a>
          <a href="/dream-themes/recurring-dreams">
            <h3>Recurring dreams <span aria-hidden="true">↗</span></h3>
            <p>Maybe you keep missing the same train, but this time you stayed on the platform by choice. What changed?</p>
          </a>
        </div>
      </section>
      <div class="dictionary-help">
        <section aria-labelledby="dictionary-guide-title">
          <h2 id="dictionary-guide-title">How to use the dream dictionary</h2>
          <ol>
            <li><strong>Pick one detail.</strong> If all you remember is <a href="${base}/water">water</a>, start there. Was it still or moving?</li>
            <li><strong>Recall what you did.</strong> Were you watching a <a href="${base}/river">river</a> from a bridge or swimming against the current?</li>
            <li><strong>Find the feeling.</strong> If you lost sight of land on the <a href="${base}/ocean">ocean</a>, did you feel stranded or finally free? Follow the reading that fits that feeling.</li>
          </ol>
          <a class="dictionary-guide" href="${guide}">How to interpret your dreams <span aria-hidden="true">↗</span></a>
        </section>
        <section aria-labelledby="dictionary-faq-title">
          <h2 id="dictionary-faq-title">Common questions</h2>
          <details><summary>What if I remember only one detail?<span aria-hidden="true"></span></summary><p>Start with an object, place or action you can picture. If you remember an old house, look up <a href="${base}/house">house</a>, then think about the room you remember and whether you wanted to stay or leave.</p></details>
          <details><summary>Can the same symbol mean different things?<span aria-hidden="true"></span></summary><p>Yes. Seeing a snake slip away can feel very different from being followed by one. The setting, what happened next and your own memories can help you decide which reading fits.</p></details>
          <details><summary>How can I look up a recurring dream?<span aria-hidden="true"></span></summary><p>Write one sentence about each version. Underline what repeats and look up that detail first. If the same door is locked one night and open the next, compare what you did each time. Our guide to <a href="/dream-themes/recurring-dreams">recurring dreams</a> can help you trace those changes.</p></details>
          <details><summary>When should I interpret the whole dream?<span aria-hidden="true"></span></summary><p>If what stayed with you was a sequence of events or a change in how you felt, try <a href="/#interpret">describing the whole dream</a>. Exploring the scene together can help you see links between details.</p></details>
        </section>
      </div>`}
      <section class="dictionary-cta">
        <div><h2>Curious about the whole dream?</h2><p>Describe the scene in your own words and explore a possible reading.</p></div>
        <a class="button gold" href="/#interpret"><img class="ico" alt="" src="/ui/assets/icons/sparkle.svg" width="22" height="22">Interpret my dream</a>
      </section>
    </div>
  </main>`;
  return screens.dictionary.html.replace(/<main[\s\S]*?<\/main>/,()=>main);
}

export function symbolPage(screens,entry){
  const {title,category,meaning,scenes,question,related}=entry;
  const label=esc(title)+' Dream Meaning';
  const article=articles.get(entry.slug);
  const template=entry.group==='Featured'?screens[entry.slug]?.html ?? screens.snake.html:screens.snake.html;
  const guides=entry.group==='Featured'?template.match(/<h2>Related<\/h2><div class="listing">([\s\S]*?)<\/div>/)?.[1]||'':'';
  const links=(article?.related || related).map(slug=>symbolLink(bySlug.get(slug))).join('');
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
  const cover=article.coverAlt && `/dictionary-symbols/hero/${slug}`;
  const hero=cover ? undefined : stories.find(s=>s.id===article.hero)??stories[0];
  const heroImage=hero
    ? `<a class="flight-art" href="/dream-art/${hero.id}" aria-label="Read ${esc(hero.title)}">
        <img src="${hero.image.src}" srcset="${hero.image.thumb} 320w, ${hero.image.src} 410w" sizes="(max-width: 740px) 95vw, 50vw" alt="${esc(hero.alt)}" width="410" height="410" fetchpriority="high">
        <span>Read dream <span aria-hidden="true">↗</span></span>
      </a>`
    : cover?`<div class="flight-cover">
        <img src="${cover}.webp" srcset="${cover}-480.webp 480w, ${cover}.webp 896w" sizes="(max-width: 740px) 95vw, (max-width: 1244px) 50vw, 616px"
          alt="${esc(article.coverAlt)}" width="896" height="896" fetchpriority="high">
      </div>`:'';
  const interpret=`<a class="button gold" href="/?symbol=${slug}#interpret"><img src="/ui/assets/icons/sparkle.svg" alt="" width="21" height="21">Interpret my dream</a>`;
  const explore=article.scenarioLink
    ? `<a href="#scenes">${esc(article.scenarioLink)} ↓</a>`
    : hero?`<a href="#dreams">Read the ${stories.length===1?'dream':'dreams'} ↓</a>`:'<a href="#scenes">Explore the scenarios ↓</a>';
  const cards=stories.map(({id,title,alt,image,caption})=>`<a href="/dream-art/${id}">
    <img src="${image.thumb}" alt="${esc(alt)}" width="320" height="320" loading="lazy">
    <div><span>${esc(title)} <span aria-hidden="true">↗</span></span>${caption?`<p>${esc(caption)}</p>`:''}</div>
  </a>`).join('');
  const expanded=Boolean(article.overview);
  const relatedBlock=`<section id="related"><h2>${expanded?'Related reading':entry.group==='Featured'?'Related symbols and guides':'Related symbols'}</h2><div class="listing">${related}</div></section>`;
  return `<main class="wide symbol-page flight${expanded?' long-reading':''}">
    <article>
      <div class="flight-hero${heroImage?'':' text-only'}">
        <div class="flight-copy">
          <nav aria-label="Breadcrumb" class="flight-kicker"><a href="${base}">Dream Dictionary</a><span>/</span><a href="${href({category})}">${esc(category)}</a></nav>
          <h1>${esc(title)} <br>Dream Meaning</h1>
          <p>${esc(intro)} <em>${esc(lead)}</em></p>
          <div class="flight-links">${interpret}${explore}</div>
        </div>
        ${heroImage}
      </div>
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
    {'@type':'DefinedTerm',name:entry.title,url,description:articles.get(entry.slug)?.seoDescription ?? entry.meaning,
      inDefinedTermSet:{'@type':'DefinedTermSet',name:'Dream Dictionary',url:origin+base}},
    {'@type':'BreadcrumbList',itemListElement:[
      {'@type':'ListItem',position:1,name:'Dream Dictionary',item:origin+base},
      {'@type':'ListItem',position:2,name:entry.title,item:url}]}
  ]}).replaceAll('<','\\u003c');
}
