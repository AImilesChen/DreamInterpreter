import {homeCopy} from '../content/home-copy.mjs';
import {aboutCopy} from '../content/about.mjs';

// Apply after the shared navigation has been translated and before links are localized.
export function editorialPages($,path,locale){
  const about=aboutCopy[locale];
  const privacy=$('footer a[href="/privacy-policy"]').first();
  if(privacy.length)privacy.before($('<a href="/about">').text(about.label));
  if(path==='/about'){
    const main=$('main').empty();
    const aside=$('<aside>'),article=$('<article>');
    main.append($('<h1>').text(about.title),$('<div class="reader">').append(aside,article));
    const links=['/','/#how-it-works','/dream-dictionary','/privacy-policy','/contact'];
    const labels=[homeCopy[locale].title.split(/ [|–] |｜/)[0],
      homeCopy[locale].method,homeCopy[locale].answer.match(/\{(.+?)\}/)[1],privacy.text(),$('footer a[href="/contact"]').first().text()];
    about.sections.forEach(([heading,text],i)=>{
      const id=['operator','method','examples','privacy','contact'][i];
      aside.append($('<a>').attr('href','#'+id).text(heading));
      const link=$('<a>').attr('href',links[i]).text(labels[i]);
      article.append($('<h2>').attr('id',id).text(heading),$('<p>').text(text),$('<p>').append(link));
    });
    return;
  }
  if(path!=='/' || !$('.home-content').length)return;
  const copy=homeCopy[locale];
  $('.home-hero .subtitle').text(copy.subtitle);
  $('.meaning-intro .meaning-lead').next('p').text(copy.intro);
  $('.home-stories h2').text(copy.stories);
  $('.home-stories > p').text(copy.cases);
  $('.reading-method h2').text(copy.method).next('p').text(copy.steps);
  $('.home-finish h2').text(copy.finish);
  $('.home-map img').attr('alt',copy.mapAlt);
  const faq=key=>$('.home-faq details[data-question="'+key+'"]');
  for(const key of ['accuracy','free','compare']){
    const summary=faq(key).find('summary');
    summary.contents().filter((_,node)=>node.type==='text').remove();
    summary.prepend($('<span>').text(copy[key]).contents());
  }
  const [before,label,after]=copy.answer.split(/[{}]/);
  const answer=faq('compare').find('p');
  const dictionary=answer.find('a').first().clone().text(label);
  answer.text(before).append(dictionary,$('<span>').text(after).contents());

  if(locale!=='en')return;
  $('.home-lookup h2').after('<p>Look up one symbol here, or use Dream Interpreter to explore the whole scene.</p>');
  $('.home-scenes h2').after('<p>Which detail changed the dream for you? When you use the dream interpreter, include that moment, even if the rest is hazy.</p>');
  $('.reading-method h3').first().next('p').text('Dream Interpreter follows the events in order. Running to catch a train and watching it leave after deciding to stay tell two different stories.');
  $('.home-sample .eyebrow').text('Dream Interpreter sample reading');
  $('.home-art p').first().text('After using Dream Interpreter, choose a scene to illustrate. Sign in to create your first dream image for free.');
  $('.home-map p').text('Explore dreams by country or region. Dream Interpreter keeps your reading private unless you choose to share it.');
  faq('accuracy').find('p').text('AI can miss personal associations. If a reading describes a wave as frightening and you remember laughing as you rode it, trust your memory. Ask what made the wave fun. A reading cannot diagnose a condition or predict the future.');
  faq('report').find('p').text('Dream Interpreter connects the scenes and symbols you describe with shifts in emotion. You’ll get possible interpretations and questions to help you decide which, if any, fit your life.');
  faq('description').find('summary').contents().first().replaceWith('What should I tell the online dream interpreter?');
  $('.home-finish p').text('Start with the one detail you can still picture. Your first full dream interpretation is free.');
}
