import guide from '../content/art-guide/en.json' with {type:'json'};
import {collection,featured,themes} from './art-collection.mjs';

const escape=value=>value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const create=`<a class="button gold" data-illustrate href="/#interpret"><img class="ico" src="/ui/assets/icons/sparkle.svg" width="22" height="22" alt=""><span>Create Dream Art</span></a>`;
const chevron=`<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m6 3 6 6-6 6"/></svg>`;
function card(item){
  return `<article class="print" data-themes="${item.tags.join(' ')}" data-art-id="${item.id}">
    <a href="/dream-art/${item.id}" data-image="${item.src}" class="print-open">
      <div class="print-image"><img src="${item.thumb}" alt="${escape(item.alt)}" width="320" height="320" loading="lazy" decoding="async" fetchpriority="low"></div>
      <div class="print-caption">
        <div><small>${escape(item.topic)}</small><h3>${escape(item.title)}</h3></div>
        <span class="print-expand" aria-hidden="true">↗</span>
      </div>
    </a>
  </article>`;
}

// Translate complete text nodes without matching English fragments or changing links.
const copy=key=>`<span data-art-text="${key}">${escape(guide[key])}</span>`;
const work=id=>collection.find(item=>item.id===id);
const styles=['house','aurora','butterfly','castle'];
const symbols={snake:'snake',floating:'hot-air-balloon',water:'river',moon:'moon',spaceship:'spaceship',butterfly:'butterfly',train:'train',forest:'forest'};
const thumbnail=id=>`<img src="${work(id).thumb}" loading="lazy" decoding="async" width="320" height="320" alt="">`;
const iconPaths=[
  'M4 16 16 4a2.8 2.8 0 0 1 4 4L8 20l-5 1z M14 6l4 4 M13 21h8',
  'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  'M4 3h16q1 0 1 1v16q0 1-1 1H4q-1 0-1-1V4q0-1 1-1 M3 17l6-6 5 5 3-3 4 4 M15 8a1 1 0 1 0 2 0 1 1 0 1 0-2 0',
];
export function artPage(){
  const first=collection.find(item=>item.id===featured[0]);
  return `<section class="art-intro">
    <div class="studio-welcome">
      <h1>AI Dream Art Generator</h1>
      <p class="lead">${copy('lead')}</p>
      <div class="row">${create}<a class="button" href="/dream-art?tab=mine">My artwork</a></div>
    </div>
    <div class="studio-feature" data-featured="${featured.join(' ')}" aria-label="Featured illustrations" role="region">
      <a class="feature-open" href="/dream-art/${first.id}">
        <img width="410" height="410" fetchpriority="high" src="${first.src}" alt="${escape(first.alt)}">
        <span><small>Featured dream</small><strong>${escape(first.title)}</strong></span>
      </a>
      <div class="feature-controls" hidden>
        <button type="button" aria-label="Previous illustration">${chevron}</button>
        <button type="button" aria-label="Pause slideshow" class="feature-toggle">Ⅱ</button>
        <button type="button" aria-label="Next illustration">${chevron}</button>
      </div>
    </div>
  </section>
  <section class="studio-steps" aria-labelledby="steps-heading">
    <h2 id="steps-heading">${copy('steps')}</h2>
    <ol>${['write','read','keep'].map((key,i)=>`<li>
      <h3><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="${iconPaths[i]}"/></svg>${copy(key)}</h3>
      <p>${copy(key+'Body')}</p></li>`).join('')}</ol>
  </section>
  <section class="studio-collection" aria-labelledby="collection-title">
    <div class="studio-line"><h2 id="collection-title">Dream Art Gallery</h2>
      <a href="#gallery-body" hidden>Community gallery ↓</a></div>
    <p>Choose an illustration to read the dream, explore its meaning and find a question to take into your day.</p>
    <div class="studio-themes" role="group" aria-label="Filter illustrations by theme">
      ${['All',...themes].map(theme=>`<button type="button" data-theme="${escape(theme)}" aria-pressed="${theme==='All'}">${theme}</button>`).join('')}
    </div>
    <div class="studio-grid">${collection.map(card).join('')}</div>
    <div class="studio-more"><button type="button" class="button" hidden>Show more illustrations</button>
    <span role="status"></span></div>
  </section>
  <section id="gallery-body" aria-label="Community gallery" tabindex="-1" hidden></section>
  <section class="studio-case" aria-labelledby="case-heading">
    <figure>
      <img src="${work('train').src}" width="410" height="410" loading="lazy" decoding="async" alt="${escape(work('train').alt)}">
      <figcaption><strong>${escape(work('train').title)}</strong><p>${copy('moment')}</p></figcaption>
    </figure>
    <div>
      <h2 id="case-heading">${copy('example')}</h2>
      ${['trainIntro','trainLight','trainFrame','trainTip'].map(key=>`<p>${copy(key)}</p>`).join('')}
      <a href="/dream-art/train">${copy('story')} <span aria-hidden="true">↗</span></a>
    </div>
  </section>
  <section class="studio-styles" aria-labelledby="styles-heading">
    <h2 id="styles-heading">${copy('styles')}</h2>
    <p>${copy('stylesLead')}</p>
    <div>${styles.map(id=>`<article>
      <a href="/dream-art/${id}">${thumbnail(id)}<h3>${copy(id)} <span aria-hidden="true">↗</span></h3></a>
      <p>${copy(id+'Body')}</p></article>`).join('')}</div>
  </section>
  <section class="studio-symbols" aria-labelledby="symbol-title">
    <div class="studio-line"><h2 id="symbol-title">${copy('symbols')}</h2>
      <a href="/dream-dictionary">${copy('dictionary')} <span aria-hidden="true">↗</span></a></div>
    <div class="symbol-entries">${Object.entries(symbols).map(([slug,id])=>{
      const key=slug==='butterfly'?'wings':slug;
      return `<a href="/dream-dictionary/${slug}">${thumbnail(id)}<span><strong>${copy(key)}</strong>
        ${copy(key+'Body')}</span><span aria-hidden="true">↗</span></a>`;
    }).join('')}</div>
  </section>
  <section class="studio-guide">
    <div class="studio-faq"><h2>Frequently asked questions</h2>
      <details><summary>Can I make dream art for free?</summary><p>Yes. Your first full reading is free without signing in. Sign in with Google to save it or create your first image for free.</p></details>
      <details><summary>Can AI recreate my dream exactly?</summary><p>The AI draws from your description. It may imagine details you left out, like the shape of a window or the light outside. If a detail matters to you, include it when you write the dream.</p></details>
      <details><summary>Do I need to write an image prompt?</summary><p>No. Write the dream in your own words. The generator uses that description to guide the scene and style. You don’t need a separate prompt or a list of art terms.</p></details>
      <details><summary>Can I illustrate a nightmare?</summary><p>Often, yes. A dark corridor or a shadow outside a door can suggest fear without showing graphic details. Some scenes may be simplified or unavailable.</p></details>
      <details><summary>What if I only remember part of a dream?</summary><p>Start with the fragment you remember. Was the boat drifting away or coming closer? Include what felt important and leave uncertain details open.</p></details>
      <details><summary>Who can see my artwork?</summary><p>Your image stays private unless you choose to share it. You can review the public details before sharing and withdraw a post later.</p></details>
      <details><summary>Can I download my dream image?</summary><p>Open <a href="/dream-art?tab=mine">My artwork</a> or revisit the reading in your journal to download a JPG. You can save a copy without posting it to the gallery.</p></details>
      <details><summary>Does browsing use image credits?</summary><p>No. Reading the stories and looking at art is free. Generating a new illustration uses an image credit, separate from your reading allowance.</p></details>
      ${['lang','saved','style'].map(key=>`<details><summary>${copy(key+'Q')}</summary><p>${copy(key+'A')}${key==='saved'?` <a href="/account?view=journal">${copy('journal')}</a>`:''}</p></details>`).join('')}
    </div>
  </section>
  <div class="studio-finish"><h2>${copy('finish')}</h2>${create}</div>`;
}
