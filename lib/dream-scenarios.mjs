import {scenarios} from '../content/dream-scenarios.mjs';
import {themes} from '../content/dictionary-themes.mjs';
import {bySlug} from '../backend/dictionary.mjs';
import {articles} from '../content/dictionary-articles.mjs';
import {findStory} from './art-story.mjs';
import {origin} from './routes.mjs';

const esc=v=>v.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const arrow='<span aria-hidden="true">↗</span>';
const link=s=>`<a href="${s.path}">${esc(s.name)} ${arrow}</a>`;
export const scenarioByPath=new Map(scenarios.filter(s=>!s.symbol).map(s=>[s.path,s]));
export const symbolFocus=new Map(scenarios.filter(s=>s.symbol).map(s=>[s.slug,s]));
export function scenarioCover(s,images){
  if(s.slug==='teeth'){
    const story=findStory('teeth',images);
    return {url:story.image.src,alt:story.alt,width:story.image.height,height:story.image.height};
  }
  const photo=s.symbol?s.slug:s.photo;
  return photo
    ? {url:'/dictionary-symbols/hero/'+photo+'.webp',alt:articles.get(photo).coverAlt,width:896,height:896}
    : {url:'/scenarios/'+s.slug+'.webp',alt:s.alt,width:896,height:896};
}

export function scenarioDirectory(intro){
  return `<section id="dream-scenarios" class="dictionary-scenes" aria-labelledby="dictionary-scenes-title">
    <h2 id="dictionary-scenes-title">Explore common dream scenarios</h2>
    <p>${esc(intro)}</p>
    <div>${scenarios.slice(0,6).map(s=>`<a href="${s.path}"><h3>${esc(s.name)} ${arrow}</h3><p>${esc(s.blurb)}</p></a>`).join('')}</div>
    <details class="more-scenarios"><summary>More dreams about family, danger and school<span aria-hidden="true"></span></summary>
      <div>${scenarios.slice(6).map(link).join('')}</div>
    </details>
  </section>`;
}

export function scenarioLinks(theme){
  // Avoid listing a dictionary link again when the theme already features that term.
  const linked=new Set(theme.symbols.split(' '));
  for(const text of [theme.intro,...theme.scenes.map(row=>row[1])]){
    for(const [,slug] of text.matchAll(/@([a-z-]+)/g))linked.add(slug);
  }
  return scenarios.filter(s=>s.theme===theme.slug&&!(s.symbol&&linked.has(s.slug))).map(link).join('');
}

export function nearbyScenes(slug){
  // Chases and falls already have links in the original dictionary guides.
  return scenarios.filter(s=>s.terms?.includes(slug)&&!['being-chased','falling'].includes(s.slug)).map(link).join('');
}

function example(s,images){
  if(s.story){
    const [id,caption]=s.story;
    const story=findStory(id,images);
    if(!story)return '';
    return `<section class="topic-example">
      <img alt="${esc(story.alt)}" width="410" height="410" loading="lazy" src="${story.image.src}">
      <div><span class="eyebrow">Dream story</span><h2>${esc(story.title)}</h2>
      <p>${esc(caption)}</p><a href="/dream-art/${id}">Read the dream and interpretation ${arrow}</a></div>
    </section>`;
  }
  if(!s.example)return '';
  const [name,dream,reading]=s.example;
  return `<section class="scene-example"><div><span class="eyebrow">Imagine this scene</span>
    <h2>${esc(name)}</h2></div><div><p>${esc(dream)}</p><p>${esc(reading)}</p></div></section>`;
}

const anchor=label=>label.toLowerCase().replace(/[^a-z0-9]+/g,'-');
function readings(s){
  return `<nav class="scenario-jumps" aria-label="Jump to a dream detail">${s.parts.map(([short])=>
    `<a href="#scene-${anchor(short)}">${esc(short)} <span aria-hidden="true">↓</span></a>`).join('')}</nav>
    <div class="topic-grid">${s.parts.map(([short,title,...body],i)=>`<div id="scene-${anchor(short)}">
      <span class="topic-index" aria-hidden="true">0${i+1}</span>
      <h3>${esc(title)}</h3>${body.map(p=>`<p>${esc(p)}</p>`).join('')}
    </div>`).join('')}</div>`;
}

export function focusSection(s){
  if(!s)return '';
  return `<div class="scenario-focus" id="scene-title"><h2 id="dream-scenario">${esc(s.heading)}</h2><p>${esc(s.lead)}</p>
    ${readings(s)}${example(s)}</div>`;
}

export function scenarioPage(screens,s){
  const cover=scenarioCover(s,screens.story.images);
  const topic=themes.find(t=>t.slug===s.theme);
  const [action,...steps]=s.action;
  const main=`<main class="wide dream-topic scenario-page">
    <article>
      <div class="topic-hero">
        <img class="topic-cover" src="${cover.url}" srcset="${cover.url.replace('.webp','-480.webp')} 480w, ${cover.url} 896w"
          sizes="(max-width: 740px) 92vw, (max-width: 1244px) 49vw, 610px" alt="${esc(cover.alt)}" width="896" height="896" fetchpriority="high">
        <div class="topic-copy">
          <nav aria-label="Breadcrumb" class="eyebrow"><a href="/dream-dictionary">Dream Dictionary</a><span>/</span><a href="/dream-dictionary#dream-scenarios">Scenarios</a></nav>
          <h1>${esc(s.heading)}</h1><p>${esc(s.lead)}</p>
          <div class="topic-actions"><a class="button gold" href="#scenes">Find a scene <span aria-hidden="true">↓</span></a>
            <a href="/#interpret">Interpret my dream ${arrow}</a></div>
        </div>
      </div>
      <section id="scenes" class="topic-scenes"><h2>${esc(s.question)}</h2>${readings(s)}</section>
      <section class="scene-compare long-reading"><h2 id="compare">Three details that change the reading</h2>
        <table aria-labelledby="compare"><thead><tr><th scope="col">Dream detail</th><th scope="col">How it changes the meaning</th><th scope="col">Ask yourself</th></tr></thead>
        <tbody>${s.details.map(([label,reading,prompt])=>`<tr id="${anchor(label)}"><th scope="row">${esc(label)}</th><td>${esc(reading)}</td><td>${esc(prompt)}</td></tr>`).join('')}</tbody></table>
      </section>
      ${example(s,screens.story.images)}
      <section class="topic-life"><h2>${esc(action)}</h2><div>${steps.map(p=>`<p>${esc(p)}</p>`).join('')}</div></section>
      <div class="topic-end">
        <section id="questions"><h2>Common questions</h2>
        ${s.faq.map(([q,a])=>`<details><summary>${esc(q)}<span aria-hidden="true"></span></summary><p>${esc(a)}</p></details>`).join('')}</section>
        <section id="related"><h2>Related reading</h2>
          ${s.compare?`<a href="/dream-scenarios/${s.compare[0]}">${esc(s.compare[1])} ${arrow}</a>`:''}
          <a href="/dream-themes/${s.theme}">${esc(topic.name)} ${arrow}</a>
          ${s.terms.map(slug=>`<a href="/dream-dictionary/${slug}">${esc(bySlug.get(slug).title)} dream meaning ${arrow}</a>`).join('')}
          <a href="/dream-dictionary#dream-scenarios">More dream scenarios ${arrow}</a>
        </section>
      </div>
      <section class="dictionary-cta"><div><h2>What happened in your dream?</h2>
        <p>Describe the moment you remember best, in your own words.</p></div>
        <a href="/#interpret" class="button gold"><img class="ico" alt="" src="/ui/assets/icons/sparkle.svg" width="22" height="22">Interpret my dream</a>
      </section>
    </article>
  </main>`;
  return screens.dictionary.html.replace(/<main[\s\S]*?<\/main>/,()=>main);
}

export function scenarioSchema(s){
  const url=origin+s.path;
  return JSON.stringify({'@context':'https://schema.org','@graph':[
    {'@type':'Article',url,headline:s.heading,description:s.description,inLanguage:'en',
      image:origin+scenarioCover(s).url,mainEntityOfPage:url},
    {'@type':'BreadcrumbList',itemListElement:[
      {'@type':'ListItem',position:1,name:'Dream Dictionary',item:origin+'/dream-dictionary'},
      {'@type':'ListItem',position:2,name:s.name,item:url}
    ]}
  ]}).replaceAll('<','\\u003c');
}
