import {scenarioLinks} from './dream-scenarios.mjs';
import {themes} from '../content/dictionary-themes.mjs';
import {articles} from '../content/dictionary-articles.mjs';
import {bySlug} from '../backend/dictionary.mjs';
import {origin} from './routes.mjs';
import {findStory} from './art-story.mjs';

const esc=value=>value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const path=slug=>'/dream-themes/'+slug;
const dictionary='/dream-dictionary';
const topicBySlug=new Map(themes.map(t=>[t.slug,t]));
export const themeByPath=new Map(themes.map(t=>[path(t.slug),t]));
const arrow='<span aria-hidden="true">↗</span>';
const photo=(slug,small=false)=>'/dictionary-symbols/hero/'+slug+(small?'-480':'')+'.webp';
export function topicCover(t){
  return {url:photo(t.hero),alt:articles.get(t.hero).coverAlt,width:896,height:896};
}
const termPath=slug=>dictionary+'/'+slug;
const terms=t=>t.symbols.split(' ');
const text=value=>esc(value).replace(/@([a-z-]+)/g,(_,slug)=>
  `<a href="${termPath(slug)}">${esc(bySlug.get(slug).title.toLowerCase())}</a>`);

const parents=new Map();
for(const t of themes){
  const symbols=new Set([...terms(t),t.hero]);
  if(t.slug==='recurring-dreams'){
    for(const s of ['teacher','childhood-home','former-partner','airport','running','chasing','teeth'])symbols.add(s);
  }
  for(const passage of [t.intro,...t.scenes.map(([,body])=>body)]){
    for(const [,slug] of passage.matchAll(/@([a-z-]+)/g))symbols.add(slug);
  }
  for(const slug of symbols){
    if(!parents.has(slug))parents.set(slug,[]);
    parents.get(slug).push(t);
  }
}
export function topicLinks(slug){
  return (parents.get(slug)??[]).map(t=>
    `<a href="${path(t.slug)}">${esc(t.name)} ${arrow}</a>`).join('');
}

export function topicDirectory(intro){
  return `<section id="themes" class="topic-directory" aria-labelledby="themes-heading">
    <h2 id="themes-heading">Explore dreams by theme</h2>
    <p>${esc(intro)}</p>
    <div class="topic-tiles">${themes.map(t=>`<a href="${path(t.slug)}">
      <img width="480" height="480" loading="lazy" decoding="async" alt="" src="${photo(t.hero,true)}"
        srcset="/ui/dict/icons/theme-${t.hero}.webp 256w, ${photo(t.hero,true)} 480w" sizes="(max-width:700px) 44vw, 208px" fetchpriority="low">
      <span>${esc(t.name)} ${arrow}</span></a>`).join('')}</div>
  </section>`;
}

function symbolCards(t,images){
  return terms(t).map(slug=>{
    const article=articles.get(slug);
    const src=article.coverAlt?photo(slug,true):slug==='water'?'/dictionary-symbols/water.webp':images[slug].thumb;
    return `<a href="${termPath(slug)}"><img loading="lazy" decoding="async" width="320" height="320" src="${src}" alt="">
      <span>${esc(bySlug.get(slug).title)} ${arrow}</span></a>`;
  }).join('');
}

const guides={
  nightmares:['/dream-emotions/feeling-afraid','Feeling afraid in a dream'],
  'animal-dreams':['/dream-scenarios/being-chased','Being chased in a dream'],
  'water-dreams':['/dream-scenarios/falling','Falling in a dream']
};
export function themePage(screens,t){
  const [id,caption]=t.story;
  const story=findStory(id,screens.story.images);
  const cover=topicCover(t);
  const [guide,title]=guides[t.slug]??['/dream-guides/how-to-interpret-dreams','How to interpret your dreams'];
  // Keep existing bookmarks for the original recurring dreams guide.
  const anchor=name=>t.slug==='recurring-dreams'?` id="${name}"`:'';
  const main=`<main class="wide dream-topic">
    <article>
      <div class="topic-hero">
        <img class="topic-cover" src="${cover.url}" srcset="${photo(t.hero,true)} 480w, ${cover.url} 896w"
          sizes="(max-width: 740px) 92vw, (max-width: 1244px) 49vw, 610px" alt="${esc(cover.alt)}" width="896" height="896" fetchpriority="high">
        <div class="topic-copy">
          <nav aria-label="Breadcrumb" class="eyebrow"><a href="${dictionary}">Dream Dictionary</a><span>/</span><a href="${dictionary}#themes">Themes</a></nav>
          <h1>${esc(t.name)}</h1>
          <p>${esc(t.lead)}</p>
          <div class="topic-actions"><a class="button gold" href="#scenes">Explore the scenes <span aria-hidden="true">↓</span></a>
            <a href="/#interpret">Interpret my dream ${arrow}</a></div>
        </div>
      </div>
      <section class="topic-picks" aria-labelledby="pick-title">
        <h2 id="pick-title">Find a symbol from your dream</h2>
        <div class="topic-tiles">${symbolCards(t,screens.story.images)}</div>
      </section>
      <section id="scenes" class="topic-scenes">
        <h2>${esc(t.heading)}</h2>
        <p${anchor('start-with-three-notes')}>${text(t.intro)}</p>
        <div class="topic-grid">${t.scenes.map(([title,body],i)=>`<div>
          <span class="topic-index" aria-hidden="true">0${i+1}</span>
          <h3>${esc(title)}</h3><p>${text(body)}</p>
        </div>`).join('')}</div>
      </section>
      <section class="topic-example">
        <img alt="${esc(story.alt)}" width="410" height="410" loading="lazy" src="${story.image.src}">
        <div><span class="eyebrow">Dream story</span><h2>${esc(story.title)}</h2>
        <p>${esc(caption)}</p><a href="/dream-art/${id}">Read the dream and interpretation ${arrow}</a></div>
      </section>
      <section class="topic-life">
        <h2${anchor('give-changes-their-own-line')}>${esc(t.lifeTitle)}</h2>
        <div><p>${esc(t.life[0])}</p><p${anchor('try-one-question-at-a-time')}>${esc(t.life[1])}</p></div>
      </section>
      <div class="topic-end">
        <section><h2>Common questions</h2>
        ${t.faq.map(([q,a])=>`<details><summary>${esc(q)}<span aria-hidden="true"></span></summary><p>${esc(a)}</p></details>`).join('')}</section>
        <section><h2>Related reading</h2>
          ${scenarioLinks(t)}
          ${t.related.map(s=>`<a href="${path(s)}">${esc(topicBySlug.get(s).name)} ${arrow}</a>`).join('')}
          <a href="${guide}">${title} ${arrow}</a>
          <a href="${dictionary}#themes">All dream themes ${arrow}</a>
        </section>
      </div>
      <section class="dictionary-cta"><div><h2>What happened in your dream?</h2>
        <p>Bring the details together in a reading of your own.</p></div>
        <a href="/#interpret" class="button gold"><img class="ico" alt="" src="/ui/assets/icons/sparkle.svg" width="22" height="22">Interpret my dream</a>
      </section>
    </article>
  </main>`;
  return screens.dictionary.html.replace(/<main[\s\S]*?<\/main>/,()=>main);
}

export function themeSchema(t){
  const url=origin+path(t.slug);
  const graph=[
    {'@type':'CollectionPage',url,name:t.name,description:t.description,inLanguage:'en',image:origin+photo(t.hero),
      mainEntity:{'@type':'ItemList',itemListElement:terms(t).map((s,i)=>({
        '@type':'ListItem',position:i+1,name:bySlug.get(s).title,url:origin+termPath(s)
      }))}},
    {'@type':'BreadcrumbList',itemListElement:[
      {'@type':'ListItem',position:1,name:'Dream Dictionary',item:origin+dictionary},
      {'@type':'ListItem',position:2,name:t.name,item:url}
    ]}
  ];
  return JSON.stringify({'@context':'https://schema.org','@graph':graph}).replaceAll('<','\\u003c');
}
