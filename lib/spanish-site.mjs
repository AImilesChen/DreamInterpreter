import home from '../content/es/home.json' with {type:'json'};
import {railwayExample,railwayStationPath} from '../content/railway-station-example.mjs';
import art from '../content/es/art.json' with {type:'json'};
import {overviewBlock,detailBlocks} from './dictionary-pages.mjs';
import {bySlug} from '../backend/dictionary.mjs';
import {esName,esHeading} from '../public/frontend/spanish-symbols.js';
import {spanishText} from '../public/frontend/es.js';
import articles from '../content/es/dictionary.json' with {type:'json'};
import editorial from '../content/es/editorial.json' with {type:'json'};
import extra from '../content/es/extra.json' with {type:'json'};

const pages={
  '/':['Intérprete de sueños con IA','Escribe tu sueño y descubre cómo podrían relacionarse sus detalles y emociones con tu vida. Tu primera interpretación completa es gratis, sin iniciar sesión.'],
  '/dream-dictionary':['Diccionario de sueños','Busca el significado de tus sueños por símbolo, emoción o situación. Compara escenas y encuentra pistas para relacionarlas con tu vida.'],
  '/dream-map':['Mapa de sueños','Explora los sueños que otras personas han compartido en el mapa. Elige un país o una región para leer sus historias y descubrir temas en común.'],
  '/dream-art':['Arte de los sueños con IA','Explora imágenes inspiradas en sueños, lee las historias que hay detrás y descubre cómo crear una imagen a partir de tu propio sueño.'],
  '/account':['Mi cuenta'],'/subscription':['Planes y suscripciones'],'/dream-interpretation':['Interpretación del sueño'],
  '/privacy-policy':['Política de privacidad'],'/terms':['Términos del servicio'],'/contact':['Contacto'],
  '/dream-emotions/feeling-afraid':['Sentir miedo en un sueño','¿Cuándo empezó el miedo y qué hiciste después? Explora cómo cambia la interpretación según lo que te asustó y cómo reaccionaste.'],
  '/dream-guides/how-to-interpret-dreams':['Cómo interpretar tus sueños','Aprende a identificar una escena, una emoción y un detalle que te importen para entender tu sueño en el contexto de tu vida cotidiana.']
};
const themes={
  'animal-dreams':'Soñar con animales','dreams-about-people':'Soñar con personas','water-dreams':'Sueños con agua',
  nightmares:'Qué significan las pesadillas','relationship-dreams':'Sueños sobre relaciones','dreams-about-death':'Soñar con la muerte',
  'travel-dreams':'Soñar con viajes','house-dreams':'Sueños con casas','spiritual-dreams':'Sueños espirituales',
  'recurring-dreams':'Sueños recurrentes','being-chased':'Soñar que te persiguen',falling:'Soñar que te caes',flying:'Soñar que vuelas',
  'partner-cheating':'Soñar que tu pareja te engaña','talking-to-a-deceased-loved-one':'Soñar que hablas con un ser querido fallecido',
  'snake-bite':'Soñar que te muerde una serpiente','cant-run':'Soñar que no puedes correr',
};
const copy={
  ...art, ...home,
  'Related':'Relacionado','In':'En','In a':'En un','Were you watching a':'¿Observabas un',
  'The':'El','At a':'En un','An':'Un','Each visit to the':'Cada visita a','A name to look up':'Un nombre que buscar',
  'Notice':'Fíjate en','sometimes reveals more than the weather.':'a veces revela algo más que el tiempo que hacía.',
  'AI':'IA','Bear':'Oso','bear':'oso','Rabbit':'Conejo','Wildfire':'Incendio forestal','Drowning':'Ahogarse',
  Snake:'Serpiente',Teeth:'Dientes',Try:'Prueba','Try a':'Prueba con',
  'Choose an illustration to read the dream, explore its meaning, and find a question to carry into your day.':'Elige una imagen para leer el sueño y descubrir qué podría significar para ti.',
  'Open your private dream journal and revisit saved readings.':'Abre tu diario privado y vuelve a leer las interpretaciones guardadas.',
  'Read the train dream example':'Leer el ejemplo de la estación de tren',
  'Surreal':'Surrealista','Try finishing the sentence “Everything changed when…”':'Prueba a completar la frase «Todo cambió cuando…»',
  'Filter this category':'Filtrar por categoría','Browse A to Z':'Explorar de la A a la Z',
  'I dreamed I was waiting for a train, but the platform kept changing…':'Soñé que esperaba un tren, pero el andén cambiaba una y otra vez…',
  'Explore what your dream might mean, from its symbols to how it felt.':'Explora lo que puede significar tu sueño a partir de lo que viste y sentiste.',
  'Try snake, water, or teeth':'Prueba con serpientes, agua o dientes',
  'Find a country':'Buscar país o región','Choose a place on the globe or':'Elige un lugar en el globo o',
  'browse dreams by country':'explora los sueños por país','View all':'Ver todo','On this page':'En esta página',
  'Turn last night’s dream into a picture. Describe what you remember, explore its possible meaning and see the scene come to life.':'Convierte tu sueño en una imagen. Describe lo que recuerdas, explora lo que podría significar y mira cómo cobra vida la escena.',
  'Read the dream ↓':'Leer el sueño ↓','Read the dreams ↓':'Leer los sueños ↓','Explore the scenarios ↓':'Ver escenas ↓',
  'Read the story':'Leer la historia','Read story':'Leer historia','AI Dream Art Generator':'Arte de los sueños con IA',
  'Related symbols':'Símbolos relacionados','Dream scenarios':'Escenas del sueño','Dream interpretation':'Interpretación del sueño',
  'Breadcrumb':'Ruta de navegación','Explore more':'Explorar más','Reflection':'Para reflexionar',
};
export function esCopy(value){
  const key=value.trim().replace(/\s+/g,' ');
  if(!key||key==='Dream Interpreter')return value;
  if(/^Browse symbols beginning with [A-Z]$/.test(key))return 'Ver símbolos que empiezan por '+key.at(-1);
  if(key.startsWith('Read ')&&Object.hasOwn(art,key.slice(5)))return 'Leer «'+art[key.slice(5)]+'»';
  const ui=spanishText(key);
  const text=Object.hasOwn(copy,key)?copy[key]:ui!==key?ui:Object.hasOwn(extra,key)?extra[key]:Object.hasOwn(editorial,key)?editorial[key]:null;
  return text?value.replace(value.trim(),()=>text):value;
}
export function spanishMetadata(path,{entry,story,topic,scenario}={}){
  if(path===railwayStationPath)return {title:esHeading('railway-station'),description:railwayExample.es.description};
  if(entry)return {title:esHeading(entry.slug),description:articles[entry.slug].lead};
  if(story)return {title:esCopy(story.title)+' · Arte de los sueños',description:esCopy(story.description)};
  if(topic||scenario)return {title:themes[path.split('/').at(-1)],description:esCopy((topic||scenario).description)};
  const [title,description]=pages[path]||['Sueño compartido'];
  return {title,description};
}

function label($,target,text){
  target.contents().filter((_,el)=>el.type==='text').remove();
  target.prepend($('<span>').text(text).contents());
}
function symbol($,entry){
  const row=articles[entry.slug];
  $('.flight-copy h1').text(esHeading(entry.slug));
  $('.flight-copy > p').text(row.lead);
  $('.reading-overview,#details,#waking-life').remove();
  if(row.overview.length)$('#scenes').before(overviewBlock({heading:'Cómo interpretar este sueño',paragraphs:row.overview}));
  if(row.details.length)$('#scenes').after(detailBlocks({
    details:{heading:'Detalles que cambian la interpretación',columns:['Detalle','Posible significado','Para reflexionar'],rows:row.details},
    life:{heading:'Cómo se relaciona con tu vida',sections:row.context}
  }));
  $('#scene-title').text('Seis escenas frecuentes');
  const grid=$('.flight-scenes');
  for(let i=grid.children('div').length;i<row.scenes.length;i++)grid.append(grid.children('div').first().clone().attr('id','scene-'+(i+1)));
  grid.children('div').each((i,e)=>{
    const [title,text]=row.scenes[i];
    $(e).find('.scene-number').text(String(i+1).padStart(2,'0'));
    $(e).find('h3').text(title);
    $(e).find('p').text(text);
  });
  $('.scene-question').remove();
  $('#reflection h2').text(row.focus||'¿Qué momento recuerdas mejor?');
  $('#reflection p').text(row.life);
  $('#dreams h2').text('Sueños y sus interpretaciones');
  $('#questions h2').text('Preguntas frecuentes');
  $('#questions details').each((i,e)=>{
    const [q,a]=row.faq[i];
    label($,$(e).find('summary'),q);
    $(e).find('p').text(a);
  });
  $('#related h2').text('Lecturas relacionadas');
  const seen=new Set($('#related a').map((_,el)=>$(el).attr('href')).get());
  for(const id of row.links){
    const url='/dream-dictionary/'+id;
    if(!seen.has(url))$('#related .listing').append($('<a>').attr('href',url).text(esName(id)));
  }
}
export function localizeSpanish($,{path,entry,selection}){
  $('option:not([value])').each((_,el)=>$(el).attr('value',$(el).text().trim()));
  $('.studio-themes button:not([data-theme])').each((_,el)=>$(el).attr('data-theme',$(el).text().trim()));
  if(entry)symbol($,entry);
  $('.home-hero h1').text(pages['/'][0]);
  if(path.startsWith('/dream-themes/')||path.startsWith('/dream-scenarios/'))$('main h1').text(themes[path.split('/').at(-1)]);
  $('a[href^="/dream-dictionary/"]').each((_,el)=>{
    const a=$(el),slug=a.attr('href').split(/[?#]/)[0].split('/').at(-1);
    if(!bySlug.has(slug))return;
    const title=bySlug.get(slug).title;
    for(const child of el.children)if(child.type==='text'){
      const key=child.data.trim();
      if(key===title||/ Dream Meaning$/i.test(key)||a.closest('.listing').length&&key.match(/[A-Za-z]/))child.data=child.data.replace(key,esName(slug));
    }
  });
  $('*').each((_,el)=>{
    if(['script','style','svg'].includes(el.name))return;
    for(const child of el.children)if(child.type==='text')child.data=esCopy(child.data);
    for(const prop of ['alt','placeholder','title','aria-label','aria-description'])if(el.attribs[prop])$(el).attr(prop,esCopy(el.attribs[prop]));
  });
  if(path==='/dream-map'){
    const names=new Intl.DisplayNames('es',{type:'region'});
    $('a[data-country]').each((_,el)=>{const code=$(el).attr('data-country');if(/^[A-Z]{2}$/.test(code))$(el).text(names.of(code));});
  }
  if(selection){
    const {letter,category,group}=selection.params;
    const heading=letter?'Empieza por '+letter:esCopy(group||category||'All symbols');
    const note=$('#matches .note > div');
    note.contents().filter((_,el)=>el.type==='text').remove();
    note.prepend((selection.total?heading+' · '+selection.total:'No hay símbolos para este filtro.')+' ');
    $('.symbol-pages span').text('Página '+selection.page+' de '+selection.pages);
  }
}
