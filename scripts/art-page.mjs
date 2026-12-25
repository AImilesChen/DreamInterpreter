import {collection,featured,themes} from './art-collection.mjs';

const escape=value=>value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const create=`<a class="button gold" data-illustrate href="/#interpret"><img class="ico" src="/ui/assets/icons/sparkle.svg" width="22" height="22" alt=""><span>Create Dream Art</span></a>`;
const chevron=`<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m6 3 6 6-6 6"/></svg>`;
function card(item){
  return `<article class="print" data-themes="${item.tags.join(' ')}" data-art-id="${item.id}">
    <a href="/dream-art/${item.id}" data-image="${item.src}" class="print-open">
      <div class="print-image"><img src="${item.thumb}" alt="${escape(item.alt)}" width="320" height="320" loading="lazy" decoding="async"></div>
      <div class="print-caption">
        <div><small>${escape(item.topic)}</small><h3>${escape(item.title)}</h3></div>
        <span class="print-expand" aria-hidden="true">↗</span>
      </div>
    </a>
  </article>`;
}

export function artPage(){
  const first=collection.find(item=>item.id===featured[0]);
  return `<section class="art-intro">
    <div class="studio-welcome">
      <h1>AI Dream Art Generator</h1>
      <p class="lead">Turn last night’s dream into a picture. Describe what you remember, explore its possible meaning and see the scene come to life.</p>
      <div class="row">${create}<a class="button" href="/dream-art?tab=mine">My artwork</a></div>
      <p class="studio-credit">Your first image is free with Google sign-in.</p>
      <p class="studio-private"><svg width="15" height="16" viewBox="0 0 16 18" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="2" y="7" width="12" height="9" rx="2"/><path d="M5 7V5a3 3 0 0 1 6 0v2M8 10v3"/></svg>Private unless you share it</p>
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
  <section class="studio-symbols" aria-labelledby="symbol-title">
    <h2 id="symbol-title">Explore dream art by symbol</h2>
    <p>Remember one detail more clearly than the rest? Look it up in the <a href="/dream-dictionary">Dream Dictionary</a> to see how its meaning can change with the scene.</p>
    <div>${['snake','floating','water','moon','spaceship','butterfly','train','forest'].map(slug=>
      `<a href="/dream-dictionary/${slug}">${slug[0].toUpperCase()+slug.slice(1)} dreams <span aria-hidden="true">↗</span></a>`).join('')}</div>
  </section>
  <section class="studio-guide">
    <div>
      <h2>What is dream art?</h2>
      <p>Dream art gives a moment from sleep a form you can revisit. A picture can hold on to the scale of a moon, the color of a hallway or the distance between you and someone you recognized.</p>
      <p>In <a href="/dream-art/aurora">Pull over for the lights</a>, a green sky draws two people’s attention. The picture captures the view. The story adds what happened between them when one picked up the phone. Read both and notice which detail stays with you.</p>
      <h2>How to turn a dream into a picture</h2>
      <ol>
        <li><strong>Describe the moment</strong><p>Start with a place, an action and a feeling. A few words about a paper boat at dusk can tell us more about the scene than a long list of objects.</p></li>
        <li><strong>Open your reading</strong><p>Read your first interpretation for free, then sign in to save it and choose Create Dream Art. You can also start from a saved reading in your <a href="/account?view=journal">private journal</a>.</p></li>
        <li><strong>Keep it or share it</strong><p>Download the image or leave it in <a href="/dream-art?tab=mine">My artwork</a>. If you decide to share, review the picture and choose which details other people can see.</p></li>
      </ol>
      <h2>How the dream shapes the style</h2>
      <p>The scene and mood you describe guide the art direction automatically. An old kitchen might look like a frame from a family film, while a forest at first light might open into a wide cinematic landscape.</p>
      <p>Small details matter too. Translucent watercolor can bring out the veins of a flower. A house suspended in the sky might appear in surreal 3D, while an underwater scene might use beams of light to suggest depth. The gallery above features editorial illustrations. Your own image can look quite different.</p>
    </div>
    <div class="studio-faq"><h2>Frequently asked questions</h2>
      <details><summary>Can I make dream art for free?</summary><p>Yes. Your first full reading is free without signing in. Sign in with Google to save it or create your first image for free.</p></details>
      <details><summary>Can AI recreate my dream exactly?</summary><p>The AI draws from your description. It may imagine details you left out, like the shape of a window or the light outside. If a detail matters to you, include it when you write the dream.</p></details>
      <details><summary>Do I need to write an image prompt?</summary><p>No. Write the dream in your own words. The generator uses that description to guide the scene and style. You don’t need a separate prompt or a list of art terms.</p></details>
      <details><summary>Can I illustrate a nightmare?</summary><p>Often, yes. A dark corridor or a shadow outside a door can suggest fear without showing graphic details. Some scenes may be simplified or unavailable.</p></details>
      <details><summary>What if I only remember part of a dream?</summary><p>Start with the fragment you remember. Was the boat drifting away or coming closer? Include what felt important and leave uncertain details open.</p></details>
      <details><summary>Who can see my artwork?</summary><p>Your image stays private unless you choose to share it. You can review the public details before sharing and withdraw a post later.</p></details>
      <details><summary>Can I download my dream image?</summary><p>Open <a href="/dream-art?tab=mine">My artwork</a> or revisit the reading in your journal to download a JPG. You can save a copy without posting it to the gallery.</p></details>
      <details><summary>Does browsing use image credits?</summary><p>No. Reading the stories and looking at art is free. Generating a new illustration uses an image credit, separate from your reading allowance.</p></details>
    </div>
  </section>
  <div class="studio-finish">${create}</div>`;
}
