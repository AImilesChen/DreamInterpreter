import {collection,featured,themes} from './art-collection.mjs';

const escape=value=>value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const create=`<a class="button gold" data-illustrate href="/#interpret"><img class="ico" src="/ui/assets/icons/sparkle.svg" width="22" height="22" alt=""><span>Create Dream Art</span></a>`;
const chevron=`<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m6 3 6 6-6 6"/></svg>`;
function card(item){
  return `<article class="print" data-themes="${item.tags.join(' ')}" data-art-id="${item.id}">
    <a href="${item.src}" aria-haspopup="dialog" class="print-open">
      <img src="${item.thumb}" alt="" width="1000" height="${item.height}" loading="lazy" decoding="async">
      <h3>${escape(item.title)}</h3>
      <span class="print-expand" aria-hidden="true">↗</span>
    </a>
    <div class="print-text" hidden>
      <h3>The dream</h3><p>“${escape(item.dream)}”</p>
      <h3>One possible meaning</h3><p>${escape(item.reading)}</p>
      <a class="symbol-link" href="/dream-dictionary/${item.symbol}">Explore ${item.symbol} dreams →</a>
    </div></article>`;
}

export function artPage(){
  const first=collection.find(item=>item.id===featured[0]);
  return `<section class="art-intro">
    <div class="studio-welcome">
      <h1>Dream Art</h1>
      <p class="lead">Turn your dream into art. Your scene and its mood guide the style, from a film still to soft watercolor.</p>
      <div class="row">${create}<a class="button" href="/dream-art?tab=mine">My artwork</a></div>
      <p class="studio-credit">Your first image is free with Google sign-in.</p>
      <p class="studio-private"><svg width="15" height="16" viewBox="0 0 16 18" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="2" y="7" width="12" height="9" rx="2"/><path d="M5 7V5a3 3 0 0 1 6 0v2M8 10v3"/></svg>Private unless you share it</p>
    </div>
    <div class="studio-feature" data-featured="${featured.join(' ')}" aria-label="Featured illustrations" role="region">
      <a class="feature-open" href="${first.src}" aria-haspopup="dialog">
        <img width="1000" height="${first.height}" fetchpriority="high" src="${first.src}" alt="">
        <span><small>Studio example</small><strong>${escape(first.title)}</strong></span>
      </a>
      <div class="feature-controls" hidden>
        <button type="button" aria-label="Previous illustration">${chevron}</button>
        <button type="button" aria-label="Pause slideshow" class="feature-toggle">Ⅱ</button>
        <button type="button" aria-label="Next illustration">${chevron}</button>
      </div>
    </div>
  </section>
  <section class="studio-collection" aria-labelledby="collection-title">
    <div class="studio-line"><h2 id="collection-title">Dream Art Collection</h2>
      <a href="#gallery-body">Community gallery ↓</a></div>
    <p>Explore studio examples based on fictional dreams. Open a piece to read the story behind it.</p>
    <div class="studio-themes" role="group" aria-label="Filter illustrations by theme">
      ${['All',...themes].map(theme=>`<button type="button" aria-pressed="${theme==='All'}">${theme}</button>`).join('')}
    </div>
    <div class="studio-grid">${collection.map(card).join('')}</div>
    <div class="studio-more"><button type="button" class="button" hidden>Show more illustrations</button>
    <span role="status"></span></div>
  </section>
  <section id="gallery-body" aria-label="Community gallery" tabindex="-1">
    <h2>Community gallery</h2><p role="status">Loading shared artwork…</p>
  </section>
  <section class="studio-guide">
    <div><h2>How it works</h2><ol>
      <li><strong>Start with your dream</strong><p>Write what you remember or pick a dream from your private journal.</p></li>
      <li><strong>Bring the scene to life</strong><p>Choose Create dream art on your reading or journal entry. No image prompt needed.</p></li>
      <li><strong>Keep it or share it</strong><p>Download the image or choose what to share in the community gallery.</p></li>
    </ol>${create}</div>
    <div><h2>Frequently asked questions</h2>
      <details><summary>Can I try Dream Art for free?</summary><p>Yes. Preview your dream, then sign in with Google to get your first full reading and illustration free. No card required.</p></details>
      <details><summary>Who can see my artwork?</summary><p>Only you can see it on the site unless you choose to share it. You can review the public details before sharing and withdraw a post later.</p></details>
      <details><summary>Where are my images saved?</summary><p>Open <a href="/dream-art?tab=mine">My artwork</a> or revisit the dream in your <a href="/account?view=journal">private journal</a>. You can download a JPG there.</p></details>
      <details><summary>How is the style chosen?</summary><p>When you create an image, we use the setting and feelings you describe to guide the AI. A childhood memory might get soft film grain, while a floating house might become a sculptural 3D scene. You don’t need to pick a style.</p></details>
      <details><summary>Does browsing use image credits?</summary><p>No. Viewing examples and shared artwork is free. Generating an illustration uses an image credit, separate from your reading allowance.</p></details>
    </div>
  </section>
  <dialog class="studio-viewer" aria-labelledby="studio-title">
    <button type="button" aria-label="Close illustration" class="studio-close" autofocus>×</button>
    <div class="studio-view"><img alt=""><div class="studio-description">
      <small>Dream Art Collection · Example</small><h2 id="studio-title"></h2>
      <div class="studio-story"></div><div class="studio-nav"><button type="button">← Previous</button><button type="button">Next →</button></div>
      ${create}</div>
    </div>
  </dialog>`;
}
