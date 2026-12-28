import {cases,lenses,questions,sceneNotes,symbols} from '../content/home.mjs';
import {railwayExamplePath} from '../content/railway-station-example.mjs';
import {reports} from '../content/dream-reports.mjs';
import {themes} from '../content/dictionary-themes.mjs';
import {scenarios} from '../content/dream-scenarios.mjs';
import {bySlug} from '../backend/dictionary.mjs';

// The live home uses the same reading, dictionary and account routes as the rest of the site.
export function prepareHome($,{map,checkout,images}) {
  $('.hero').addClass('home-hero');
  $('.hero .subtitle').text('Explore what your dream might mean, from its symbols to how it felt.');
  $('.notice').html('Your first full reading is free<small>No sign-in or card required.</small>')
    .insertAfter('.subtitle');
  $('#interpret label[for=dream]').addClass('dream-label').text('Your dream')
    .wrap('<div class="dream-label-row"></div>');
  $('.dream-label-row').append(`<span class="dream-privacy" hidden><svg width="15" height="16" viewBox="0 0 16 18" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="2" y="7" width="12" height="9" rx="2"/><path d="M5 7V5a3 3 0 0 1 6 0v2M8 10v3"/></svg>Private unless you share it</span>`);
  $('#interpret').after('<div class="composer-links">Try it free. Only you can see your dream unless you share it.</div>');
  $('#example').remove();
  // Typing is safe before the session arrives. Native form submission is not.
  $('#interpret [type=submit]').attr({'aria-describedby':'deepseek-consent',disabled:''}).contents().last().replaceWith('Interpret dream');
  $('#hint').html('<div class="dream-tip">Skip names and sensitive details.</div>');
  $('#deepseek-consent').attr('hidden','').prependTo('#hint');
  const beneath=$('.beneath').addClass('home-content');
  const faq=beneath.children('.split').last().remove().addClass('home-faq');
  const cover=slug=>{
    if(['snake','teeth','water','house'].includes(slug))return '/dictionary-symbols/'+slug+'.webp';
    if(slug==='flying')return '/scenarios/flying-480.webp';
    if(slug==='ocean')return images.window.thumb;
    return '/dictionary-symbols/hero/'+slug+'-480.webp';
  };
  const arrow='<span aria-hidden="true">↗</span>';
  const photo=(src,size,alt='')=>`<img loading="lazy" decoding="async" src="${src}" width="${size}" height="${size}" alt="${alt}">`;
  const stories=cases.map(([id,name,story,meaning])=>`
    <article><a href="/dream-art/${id}">${photo(images[id].src,410,reports[id].alt)}
      <h3>${name} ${arrow}</h3></a>
      <p class="case-scene">${story}</p><p>${meaning}</p>
      <a class="home-link" href="/dream-art/${id}" aria-label="Read the full interpretation of ${name}">Read full interpretation ${arrow}</a>
    </article>`).join('');
  // The lookup replaces only its own results. Never submit a private dream as a search term.
  beneath.html(`<section class="meaning-intro" id="dream-meaning">
    <div><div class="eyebrow">A guide to dream interpretation</div>
    <h2>What does my dream mean?</h2>
    <p class="meaning-lead">Try finishing the sentence “Everything changed when…”</p>
    <p>You might remember a single image from last night, or a story so detailed you could draw the rooms. Either is enough to begin. The most useful clue is often the moment something familiar starts to feel different.</p>
    <a class="home-link" href="/dream-guides/how-to-interpret-dreams">How to interpret your dreams ${arrow}</a></div>
    <div class="meaning-lenses">${lenses.map(([title,body])=>`<div><h3>${title}</h3><p>${body}</p></div>`).join('')}</div>
  </section>
  <section class="home-stories" id="dream-examples">
    <div class="eyebrow">From the dream gallery</div><h2>Dream interpretation examples</h2>
    <p>Read the scene, explore one possible meaning, then open the full story to see which details shaped the interpretation.</p>
    <div class="case-grid">${stories}</div>
  </section>
  <section class="home-lookup">
    <div class="lookup-head"><div><div class="eyebrow">Dream dictionary</div><h2>Popular dream meanings</h2></div>
    <form id="lookup" role="search" action="/dream-dictionary" method="get">
      <label for="symbol">Search dream symbols</label>
      <div class="find"><input id="symbol" type="search" maxlength="100" placeholder="Try a river, a cat or a key" autocomplete="off" aria-controls="matches">
      <button type="submit" class="button gold">Search</button></div>
    </form></div>
    <div id="matches" tabindex="-1" aria-live="polite">
      <div class="symbol-links">${symbols.map(([slug,name,copy,path])=>
        `<a href="${path||'/dream-dictionary/'+slug}">${photo(cover(slug),88)}<span><strong>${name} ${arrow}</strong>${copy}</span></a>`).join('')}</div>
    </div>
    <a class="home-link" href="/dream-dictionary">Browse all ${bySlug.size} symbols A–Z ${arrow}</a>
  </section>
  <section class="home-scenes">
    <div class="eyebrow">The story you remember</div><h2>Common dream scenarios</h2>
    <div class="scene-grid">${scenarios.map(s=>`<a href="${s.path}"><h3>${s.name} ${arrow}</h3><p>${sceneNotes[s.slug]}</p></a>`).join('')}</div>
  </section>
  <section class="reading-method" id="how-it-works">
    <div><div class="eyebrow">Inside a reading</div><h2>How AI dream interpretation works</h2>
      <p>What you remember shapes the reading. Describe the scene in your own words, including anything surprising or a moment when your mood changed. Leave out names and sensitive details.</p>
      <h3>Start with the sequence</h3><p>The AI follows what happened first, what you did next and where the story ended. A train leaving while you run for it suggests a different experience from watching it leave after you decide to stay.</p>
      <h3>Compare symbols with the story</h3><p>Our dictionary of ${bySlug.size} dream symbols supplies context for matching details. A <a href="/dream-dictionary/train">train</a> might suggest a shared timetable. An unreadable ticket adds a personal question about whether you know where you’re going.</p>
      <h3>Connect the feeling to waking life</h3><p>The full report explores the scenes, emotional shifts and possible links to your day. Keep what fits, question what feels off and add your own thoughts in your <a href="/account?view=journal">private journal</a>.</p>
    </div>
    <div class="home-sample">
      <img class="home-painting" src="/ui/assets/platform.webp" width="1000" height="750" alt="A lamplit train waiting beside a quiet platform under a crescent moon" loading="lazy">
      <div><div class="eyebrow">Sample reading</div><h3>The changing platform</h3>
      <p class="dream-quote">“I was waiting for a train, but the platform number kept changing. Everyone else seemed to know where to go.”</p>
      <p>When the station went quiet, the dreamer felt relieved. That ending changes the emphasis. The hardest part may have been watching everyone else move confidently while the instructions kept changing. Where would a moment without an audience help you decide?</p>
      <a class="home-link" href="${railwayExamplePath}">Read the full example ${arrow}</a></div>
    </div>
  </section>
  <section class="home-themes"><div class="eyebrow">Dream guides</div><h2>Explore dreams by category</h2>
    <div class="theme-grid">${themes.map(t=>`<a href="/dream-themes/${t.slug}">${photo(cover(t.hero),480)}<span>${t.name}</span></a>`).join('')}</div>
  </section>`);
  beneath.append(faq);

  faq.before(`<section class="home-art">
    <div><div class="eyebrow">Dream Art</div><h2>See your dream in a new light</h2>
      <p>Turn a scene from your reading into an AI illustration. Your first image is free after you sign in.</p>
      <a class="home-link" href="/dream-art">Explore Dream Art <span aria-hidden="true">→</span></a></div>
    <figure><img class="home-painting" loading="lazy" width="800" height="800" src="/ui/assets/sky-whale.webp" alt="A whale drifting through stars above mountain peaks"><figcaption>Above the peaks · Illustration example</figcaption></figure>
    <figure><img class="home-painting" loading="lazy" width="800" height="800" src="/ui/assets/tide.webp" alt="A staircase leading through a glowing arch in the sea"><figcaption>A door at sea · Illustration example</figcaption></figure>
  </section>`);
  if(map)faq.before(`<section class="home-map"><div><div class="eyebrow">Dream Map</div>
    <h2>Dreams around the world</h2><p>Explore the globe by country or region. Only dreams people choose to share appear on the map.</p>
    <a class="button" href="/dream-map">Explore the dream map <span aria-hidden="true">→</span></a></div>
    <img loading="lazy" alt="" width="720" height="480" src="/ui/assets/world.webp"></section>`);
  faq.find('details').each((_,el)=>{
    const title=$(el).find('summary').text();
    if(title.includes('for free'))$(el).find('p').text('Yes. Your first full reading is free without signing in. Sign in with Google to save it or create your first image for free.');
    if(title.includes('Who can see'))$(el).find('p').prepend('Your dream is private unless you choose to share it. ');
  });
  if(checkout){
    const membership=faq.find('details').first().clone();
    membership.find('summary').contents().first().replaceWith('What happens after my free reading?');
    membership.find('p').html('Sign in to preview one more dream for free. Subscribe to unlock the full reading. Your second dream and preview stay private in your account until you delete them. Revisit them for free, even if you don’t subscribe. Both <a href="/subscription">membership plans</a> include unlimited dream readings and 30 dream images per month. Your journal and the dictionary remain free.');
    faq.find('details').first().after(membership);
  }
  const extras=questions.map(([question,answer])=>{
    const item=faq.find('details').first().clone();
    item.find('summary').contents().first().replaceWith(question);
    item.find('p').html(answer);
    return item;
  });
  faq.children('h2').wrap('<div class="faq-title"></div>');
  faq.find('h2').after('<p>Explore questions about dreams, then check how free readings, saving and privacy work.</p>');
  faq.find('details').first().before('<h3>Understanding dreams</h3>',...extras,'<h3>Using Dream Interpreter</h3>');
  const keys=new Map([
    ['How accurate is AI dream interpretation?','accuracy'],
    ['Can I interpret a dream for free?','free'],
    ['Can I look up just one symbol?','compare'],
    ['What should I include in my dream description?','description'],
    ['What will the AI interpretation include?','report'],
  ]);
  faq.find('details').each((_,node)=>{
    const key=keys.get($(node).find('summary').text().trim());
    if(key)$(node).attr('data-question',key);
  });
  faq.after(`<section class="home-finish"><div><h2>What stayed with you when you woke up?</h2>
    <p>A detail, a feeling or a whole story can be a starting point.</p></div>
    <a class="button gold" href="#interpret">Go to my reading <span aria-hidden="true">↑</span></a></section>`);
  $('footer [data-target=plans]').before('<a href="/dream-dictionary">Dictionary</a>');
}
