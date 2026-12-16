import {spaceshipArticle} from './spaceship-article.mjs';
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
  const main=entry.slug==='spaceship'?spaceshipArticle(screens.story.images,related.map(slug=>symbolLink(bySlug.get(slug))).join('')):`<main class="wide symbol-page">
    <div class="eyebrow" aria-label="Breadcrumb"><a href="${base}">Dream Dictionary</a> &nbsp; / &nbsp; <a href="${href({category})}">${esc(category)}</a></div>
    <h1>${label}</h1>
    <div class="reader"><aside><div class="eyebrow">On this page</div>
      <a href="#scenes">Dream scenarios</a><a href="#reflection">Reflection question</a><a href="#related">Related symbols</a>
    </aside><article><p>${esc(meaning)}</p>
      <h2 id="scenes">Dream scenarios</h2>${scenes.map(s=>'<p>'+esc(s)+'</p>').join('')}
      <blockquote id="reflection"><small>Reflection question</small>${esc(question)}</blockquote>
      <h2 id="related">Related symbols</h2><div class="listing">${related.map(slug=>symbolLink(bySlug.get(slug))).join('')}${artLink(entry)}</div>
      ${cta(screens.snake.html)}</article></div></main>`;
  return screens.snake.html.replace(/<main[\s\S]*?<\/main>/,()=>main);
}

export function featuredPage(html,entry){
  return html.replace('<h2>Related</h2><div class="listing">',mark=>mark+entry.related.map(k=>symbolLink(bySlug.get(k))).join('')+artLink(entry));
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
