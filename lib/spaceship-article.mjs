import {reports} from '../content/dream-reports.mjs';

const interpret=`<a class="button gold" href="/?symbol=spaceship#interpret"><img src="/ui/assets/icons/sparkle.svg" alt="" width="21" height="21">Interpret my dream</a>`;
const chevron=`<svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="m4 7 6 6 6-6"/></svg>`;

export function spaceshipArticle(images,related){
  const art=images.spaceship;
  return `<main class="wide symbol-page flight">
    <article>
      <div class="flight-hero">
        <a class="flight-art" href="/dream-art/spaceship" aria-label="Read Leaving orbit">
          <img src="${art.src}" srcset="${art.thumb} 540w, ${art.src} 1000w" sizes="(max-width: 740px) 100vw, 660px" alt="A ringed planet lit along its edge, seen from space" width="1000" height="1150" fetchpriority="high">
          <span>Read dream <span aria-hidden="true">↗</span></span>
        </a>
        <div class="flight-copy">
          <nav aria-label="Breadcrumb" class="flight-kicker"><a href="/dream-dictionary">Dream Dictionary</a><span>/</span><a href="/dream-dictionary?category=Objects#matches">Objects</a></nav>
          <h1>Spaceship <br>Dream Meaning</h1>
          <p>A spaceship dream can bring the excitement of going somewhere new into conflict with the pull of home. <em>How did it feel to look back?</em></p>
          <div class="flight-links">${interpret}<a href="#dreams">Read the dreams ↓</a></div>
        </div>
      </div>
      <div data-analytics-slot></div>
      <section id="scenes" aria-labelledby="scene-title">
        <h2 id="scene-title">What happened on the spaceship?</h2>
        <div class="flight-scenes">
          <div><h3>Flying the ship</h3><p>Choosing a destination can feel like freedom. Being handed the controls mid-flight might echo a responsibility you never expected.</p></div>
          <div><h3>Looking back at Earth</h3><p>Seeing Earth from above could bring fresh affection for everyday life. Was there someone you wanted to show the view to?</p></div>
          <div><h3>Feeling trapped</h3><p>With the whole universe outside and very little room inside the cabin, even a short stretch of privacy can feel precious.</p></div>
        </div>
      </section>
      <section id="dreams">
        <h2>Dreams about spaceships</h2>
        <div class="flight-cards">
          ${['stranded','orbit-town','spaceship'].map(id=>`<a href="/dream-art/${id}">
            <img src="${images[id].thumb}" alt="" width="540" height="390" loading="lazy">
            <span>${reports[id].title} <span aria-hidden="true">↗</span></span>
          </a>`).join('')}
        </div>
      </section>
      <div class="flight-reading">
      <div id="reflection"><div class="flight-kicker">Reflection</div>
        <h2>What did you want to keep from life back home?</h2>
        <p>Start with the moment you remember most clearly. A sound, a face or a single feeling is enough.</p>
        ${interpret}
      </div>
      <section id="related"><h2>Related symbols</h2><div class="listing">${related}</div></section>
      <section id="questions"><h2>Common questions</h2>
        <details><summary>What if I watched a spaceship take off without me?${chevron}</summary><p>Notice your first reaction as it left. Disappointment might point to a chance you wanted. Relief might suggest that someone else’s idea of adventure didn’t fit what you needed.</p></details>
        <details><summary>Why do I keep dreaming of the same ship?${chevron}</summary><p>A spaceship may combine the thrill of distance with the need for a reliable place to live. On each visit, note who is aboard, where you’re headed and whether you can leave. The detail that changes may tell you more than the familiar ship.</p></details>
      </section>
      </div>
    </article>
  </main>`;
}
