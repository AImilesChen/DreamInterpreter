// The live home uses the same reading, dictionary and account routes as the rest of the site.
export function prepareHome($, routes, {map,checkout}) {
  $('.hero').addClass('home-hero');
  $('.subtitle').text('Discover what your dreams might mean and turn them into art.');
  $('.notice').html('Free dictionary preview<small>Your first full reading and image are free with Google sign-in. No card required.</small>')
    .insertAfter('.subtitle');
  $('#dream').before(`<span class="dream-privacy"><svg width="15" height="16" viewBox="0 0 16 18" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="2" y="7" width="12" height="9" rx="2"/><path d="M5 7V5a3 3 0 0 1 6 0v2M8 10v3"/></svg>Private unless you share it</span>`);
  $('#interpret label[for=dream]').addClass('dream-label').text('Your dream');
  $('.dream-label,.dream-privacy').wrapAll('<div class="dream-label-row"></div>');
  $('#example span').text('View sample');
  $('#deepseek-consent').attr('hidden','');
  $('#interpret [type=submit]').removeAttr('aria-describedby').contents().last().replaceWith('Preview dream');
  $('#hint').text('Skip names and sensitive details.');
  const sample=new URL(routes.result.url,'https://dreaminterpretation.online');
  sample.searchParams.set('example','train');
  const beneath=$('.beneath').addClass('home-content');
  const steps=beneath.children('.split').first();
  const faq=beneath.children('.split').last();
  steps.before(`<section class="home-sample">
    <img class="home-painting" src="/ui/assets/platform.webp" width="1000" height="750" alt="A lamplit train waiting beside a quiet platform under a crescent moon" loading="lazy">
    <div><div class="eyebrow">Sample reading</div>
      <h2>The changing platform</h2>
      <p class="dream-quote">“I was waiting for a train, but the platform number kept changing. Everyone else seemed to know where to go.”</p>
      <h3>One possible meaning</h3>
      <p>The changing platform might capture the feeling of trying to make a decision while the information you need keeps shifting.</p>
      <a class="home-link" href="${sample.pathname+sample.search}">Read the full example <span aria-hidden="true">→</span></a>
    </div></section>`);
  steps.find('.eyebrow').remove();
  steps.find('h2').after('<p>Use the reading to reflect on your experience. It can’t predict the future or diagnose a condition.</p>');
  steps.find('a.button').contents().last().replaceWith('Start a reading');
  const instructions=[
    ['Describe your dream','A single scene is enough. Include what changed and how you felt.'],
    ['Explore the symbols','Explore dictionary clues in this tab. Sign in with Google for your first full AI reading.'],
    ['Create a picture or save a note','Illustrate the scene or add a reflection to your <a href="/account?view=journal">private journal</a>. Sharing is optional.']
  ];
  steps.find('.step').each((i,step)=>{
    $(step).find('h3').text(instructions[i][0]);
    $(step).find('p').html(instructions[i][1]);
  });

  // Never put a symbol query in a URL or post the dream to the lookup endpoint.
  const explore=beneath.find('.explore');
  const guide=beneath.children('.feature').first();
  const popular=explore.children().last();
  explore.before(`<section class="home-lookup">
    <div class="eyebrow">Dream Dictionary</div>
    <h2>What stood out in your dream?</h2>
    <form id="lookup" role="search" action="/dream-dictionary" method="get">
      <label for="symbol">Search dream symbols</label>
      <div class="find"><input id="symbol" type="search" maxlength="100" placeholder="Try a river, a cat or a key" autocomplete="off" aria-controls="matches">
      <button type="submit" class="button gold">Search</button></div>
    </form>
    <div id="matches" tabindex="-1" aria-live="polite">
      <h3>Common dream symbols</h3>
      <div class="symbol-links">${['Snake','Water','Teeth','Train','House','Dog','Moon','Cat','River','Key','Horse','Spider'].map(title=>
        `<a href="/dream-dictionary/${title.toLowerCase()}">${title}</a>`).join('')}</div>
    </div>
    <a class="home-link" href="/dream-dictionary">Browse the dictionary A–Z <span aria-hidden="true">→</span></a></section>`);
  popular.find('h3').first().replaceWith('<h2>Common dream meanings</h2>');
  popular.find('h3').wrap('<div class="home-scenarios"></div>');
  const scenarios=popular.find('.home-scenarios');
  scenarios.append(scenarios.nextAll()).find('h3').replaceWith('<h2>Dream scenarios</h2>');
  explore.empty().append(popular,scenarios);
  steps.find('a.button').after(guide.find('a[data-target="how-to-interpret-dreams"]').addClass('home-link').text('Read the guide'));
  guide.remove();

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
    if(title.includes('for free'))$(el).find('p').text('Yes. Start with a free dictionary preview in your browser. Sign in with Google to get your first full interpretation and image without a card.');
    if(title.includes('Who can see'))$(el).find('p').prepend('Your dream is private unless you choose to share it. ');
  });
  if(checkout){
    const membership=faq.find('details').first().clone();
    membership.find('summary').contents().first().replaceWith('What happens after my free reading?');
    membership.find('p').html('You can preview one more dream for free. Subscribe to unlock the full reading. Deleting a dream or letting it expire won’t reset the free allowance. Both <a href="/subscription">membership plans</a> include unlimited dream readings and 30 dream images per month. Your journal and the dictionary remain free.');
    faq.find('details').first().after(membership);
  }
  $('footer [data-target=plans]').before('<a href="/dream-dictionary">Dictionary</a>');
}
