import {mapText} from '../content/map-guide/index.mjs';
import {collection} from './art-collection.mjs';

const stories=[
  ['island','A town on a tiny island connects places from dreams that seemed years apart.'],
  ['desert','Daylight fades. A lone walker climbs a dune and sees another ridge in every direction.'],
  ['maze','The city keeps changing as the dreamer tries to lead someone else to safety.'],
  ['train','At a station one stop too far, a stranger seems to recognize the dreamer.'],
  ['forest','A wish to return to a forest clearing turns into the realization that this is a dream.'],
  ['river','A traveler who can go anywhere in an instant gets stuck in the rapids.']
];
const themes=[
  ['Falling','/dream-scenarios/falling','Did you slip, jump, or feel the ground give way?', 'M3 4h8v7H3m12-5c4 1 4 4 4 7v7m-4-4 4 4 3-4'],
  ['Flying','/dream-art#theme-flying','See the world from above in illustrated dreams of flight.', 'M3 19C5 8 11 3 22 3c-2 10-6 14-15 14m-4 4L16 9m-6 6h6'],
  ['Being chased','/dream-scenarios/being-chased','What changed when you ran, hid, or turned around?', 'M2 12h11m-4-4 4 4-4 4m4-12h7v16h-7'],
  ['Water','/dream-dictionary/water','Compare watching a river with trying to cross it.', 'M2 7q2-3 5 0t5 0 5 0 5 0M2 12q2-3 5 0t5 0 5 0 5 0M2 17q2-3 5 0t5 0 5 0 5 0'],
  ['Nightmares','/dream-art#theme-nightmares','Read stories about frightening encounters and narrow escapes.', 'M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11ZM17 3v6m-3-3h6'],
  ['Recurring dreams','/dream-themes/recurring-dreams','Trace the details that change each time you return.', 'M4 10a8 8 0 0 1 14-3l2 3m0-6v6h-6M20 14a8 8 0 0 1-14 3l-2-3m0 6v-6h6']
];
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const arrow='<span aria-hidden="true">↗</span>';
function work(id){
  const item=collection.find(w=>w.id===id);
  if(!item?.src)throw Error('Missing Dream Map story image for '+id);
  return item;
}
function image(item,small=false){
  return `<img src="${small?item.thumb:item.src}" alt="${esc(item.alt)}" width="${item.height}" height="${item.height}" loading="lazy" decoding="async" fetchpriority="low">`;
}
function feature(id,topics,research){
  const item=work(id);
  const sections=topics.map(([heading,first,second])=>`
    <div>
      <h3 data-map-text="${heading}"></h3>
      <p data-map-text="${first}"></p>
      <p data-map-text="${second}"></p>
    </div>`).join('');
  return `<div class="dm-essay">
    <figure>
      <a href="/dream-art/${id}">${image(item)}<span>${esc(item.title)} ${arrow}</span></a>
      <figcaption data-map-text="${id}Caption"></figcaption>
    </figure>
    <div class="dm-reading">${sections}</div>
    <p class="dm-research" data-map-text="${research}"></p>
  </div>`;
}
const questions=['browse','empty','location','source','gallery','cost','post','privacy','withdraw'];
export function mapPage(template){
  const regions=new Intl.DisplayNames(['en'],{type:'region'});
  const places='US GB CA AU IN BR JP DE FR MX PH IT ZA KR ES NZ'.split(' ').map(code=>
    `<a data-country="${code}" href="/dream-map?country=${code}">${esc(regions.of(code))}</a>`);
  const picks=['aurora','koi','stairs'].map(id=>{
    const item=work(id);
    return `<a href="/dream-art/${id}">${image(item,true)}<span>${esc(item.title)}</span>${arrow}</a>`;
  });
  const cards=stories.map(([id,summary])=>{
    const item=work(id);
    return `<a href="/dream-art/${id}" aria-labelledby="dm-story-${id}">
      ${image(item)}<div><h3 id="dm-story-${id}">${esc(item.title)}${arrow}</h3><p>${esc(summary)}</p></div>
    </a>`;
  });
  const links=themes.map(([name,url,text,path])=>`<a href="${url}">
    <svg aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg>
    <div><h3>${name}${arrow}</h3><p>${text}</p></div></a>`);
  return template.replace('<!-- stories -->',()=>cards.join(''))
    .replace('<!-- picks -->',()=>picks.join(''))
    .replace('<!-- places -->',()=>places.join(''))
    .replace('<!-- themes -->',()=>links.join(''))
    .replace('<!-- features -->',()=>[
      feature('train',[['same','train','contrast'],['culture','door','compare']],'cultureResearch'),
      feature('island',[['places','city','details'],['recurring','island','route']],'memoryResearch')
    ].join(''))
    .replace('<!-- questions -->',()=>questions.map(id=>
      `<details><summary data-map-text="${id}Q"></summary><p data-map-text="${id}A"></p></details>`).join(''))
    .replace(/(data-map-text="(\w+)">)/g,(_,tag,key)=>tag+mapText('en',key));
}
