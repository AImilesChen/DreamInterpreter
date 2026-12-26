import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from 'cheerio';
import design from '../generated/design.json' with {type:'json'};
import {browse,entries,bySlug} from '../backend/dictionary.mjs';
import {basePath,localeForPath,localePath} from '../public/frontend/locale.js';
import {lookupSpanish,subjects,foldSpanish} from '../public/frontend/spanish-symbols.js';
import {localizedPage,languageAlternates,chineseIndexPages} from '../lib/chinese-site.mjs';
import {dictionaryPage,symbolPage} from '../lib/dictionary-pages.mjs';
import {translate} from '../public/frontend/zh.js';
import {readingPlan,parseReading} from '../cloudflare/deep-reading.mjs';
import {readingSymbols} from '../cloudflare/reading-context.mjs';
import {artSafety} from '../cloudflare/art-safety.mjs';
import {validatedScene,sourceScene} from '../cloudflare/art-scene.mjs';
import {lockedReading} from '../cloudflare/reading-preview.mjs';
import articles from '../content/es/dictionary.json' with {type:'json'};

test('Spanish paths share the original app, account, API and assets',()=>{
  assert.equal(localeForPath('/es?view=cookies'),'es');
  assert.equal(localeForPath('/escape'),'en');
  assert.equal(basePath('/es#interpret'),'/#interpret');
  assert.equal(localePath('/zh/account?view=billing','es'),'/es/account?view=billing');
  assert.equal(localePath('/es/dream-art?tab=mine','zh'),'/zh/dream-art?tab=mine');
  for(const url of ['/api/journal','/ui/app.js','/map/centres.json','//external.com','/admin'])assert.equal(localePath(url,'es'),url);
  for(const path of chineseIndexPages){
    const a=languageAlternates(path);
    assert.equal(a.es,'https://dreaminterpretation.online'+localePath(path,'es'));
    assert.equal(a.en,a['x-default']);
    assert.ok(a['zh-Hans']);
  }
});
test('Spanish screens retain functional filters, CTA and report return parameters',()=>{
  const html=(id,path,query)=>load(localizedPage(design.screens[id].html,{path,locale:'es',query}));
  const home=html('home','/');
  assert.match(home('h1').first().text(),/sueños con IA/);
  assert.ok(home('a[href^="/es/dream-dictionary/railway-station"]').length);
  assert.equal(home('.language-picker [aria-current]').attr('lang'),'es');
  const art=html('art','/dream-art',{tab:'mine',country:'MX'});
  assert.equal(art('.studio-themes button').first().attr('data-theme'),'All');
  assert.equal(art('.studio-themes button').first().text(),'Todo');
  assert.match(art('.language-picker [lang=en]').attr('href'),/tab=mine&country=MX/);
  for(const key of ['Trial ends','Sign in','Create dream image','Public sharing','My reflections','Community gallery','Review artwork','Reject','Accept','Manage','Country','View plans']){
    assert.notEqual(translate(key,'es'),key,key);
    assert.doesNotMatch(translate(key,'es'),/juicio|\p{Script=Han}/u);
    assert.equal(translate(key,'en'),key);
  }
});
test('Spanish dictionary search, alphabet and pagination',()=>{
  for(const [q,id] of [['estación de tren','railway-station'],['estacion de tren','railway-station'],['soñar con serpientes','snake'],['coche','car'],['carro','car'],['se me caían los dientes','teeth'],['mi ex','former-partner'],['araña','spider']]){
    assert.equal(lookupSpanish(entries,q)[0]?.slug,id,q);
  }
  assert.notEqual(foldSpanish('año'),foldSpanish('ano'));
  const selection=browse({letter:'A'},'es');
  assert.ok(selection.items.every(item=>lookupSpanish(entries,'a').some(e=>item.slug===e.slug)));
  const $=load(localizedPage(dictionaryPage(design.screens,selection),{path:'/dream-dictionary',locale:'es',selection}));
  assert.match($('#matches').text(),/Empieza por A/);
  assert.match($('.symbol-pages span').text(),/Página 1 de/);
  assert.doesNotMatch($('#matches').text(),/Dream Meaning|Page 1/);
});
test('Spanish dictionary covers every symbol and the full railway case study',()=>{
  assert.equal(Object.keys(subjects).length,entries.length);
  for(const {slug} of entries){
    assert.ok(subjects[slug]);
    const a=articles[slug];
    assert.equal(a.scenes.length,6,slug);
    assert.ok(a.lead&&a.faq.length>=2,slug);
    assert.doesNotMatch(JSON.stringify(a),/\p{Script=Han}|\b(?:your|the|you|would|might|could)\b/iu,slug);
  }
  const entry=bySlug.get('railway-station');
  const $=load(localizedPage(symbolPage(design.screens,entry),{path:'/dream-dictionary/'+entry.slug,locale:'es',entry}));
  assert.match($('main h1').text(),/estación de tren/);
  assert.ok($('.railway-example h3').length>3);
  assert.equal($('.flight-scenes > div').length,6);
});
test('Spanish dream controls language, local symbol matching and image grounding',()=>{
  const dream='Soñé que estaba en una estación de tren. Una niña con guantes rojos me miraba por la ventanilla.';
  const {prompt}=readingPlan(dream);
  assert.match(prompt,/Output language: Spanish/);
  assert.match(prompt,/Spanish words/);
  assert.match(readingPlan('I saw a train following me.').prompt,/Output language: English/);
  assert.match(readingPlan('我梦见在火车站等车。').prompt,/简体中文/);
  assert.ok(readingSymbols(dream).some(e=>e.slug==='railway-station'));
  const quote='Una niña con guantes rojos';
  const scene='A girl wearing red gloves looks through the window of a train at the platform.';
  assert.equal(validatedScene(dream,{quote,scene}),scene);
  assert.equal(validatedScene(dream,{quote,scene:'A family sits on a sofa in a warm living room.'}),undefined);
  assert.match(sourceScene(dream),/red gloves/);
  assert.match(sourceScene('Soñé que en el teatro el micrófono emitía el sonido de la lluvia.'),/microphone/);
  assert.ok(artSafety('Un niño desnudo')?.blocked);
});
test('Spanish full readings keep their private half and artwork out of previews',()=>{
  const dream='Soñé que esperaba un tren y tenía miedo de perderlo.';
  const report={title:'La espera',hook:'Quizá te agote estar pendiente de cada cambio.',meaning:'Puede que necesites una pausa.',evidence:'La espera del tren te inquietaba.',symbolHeading:'Un viaje en pausa',recent:'¿Hay algo que no depende de ti?',
    situations:[{heading:'Un plazo incierto',reading:'A veces la espera pesa más que el resultado.',connection:'Piensa en una decisión que no depende de ti.'}],
    needs:'Tal vez te haga falta algo de calma.',clues:[{heading:'El tren',reading:'La hora de salida la fija otra persona.'}],
    overlooked:'Quizá te preocupe más decidir que esperar.',takeaway:'Reserva un momento para descansar.',questions:['¿Qué te gustaría decidir hoy?']};
  const full=parseReading(JSON.stringify(report),dream,[]);
  const locked=lockedReading(full);
  assert.match(locked.summary,/Quizá/);
  assert.ok(locked.previewBlocks.length);
  assert.ok(!JSON.stringify(locked).includes(report.takeaway));
});

test('Spanish controls preserve meaning and the homepage keeps the original scenes',()=>{
  for(const [key,expected] of [
    ['Google sign-in is temporarily unavailable. Please try again later.',/no está disponible/],
    ['characters',/^caracteres$/],['Journal settings',/^Ajustes del diario$/],
    ['Auto-save readings',/Guardar interpretaciones/],['Opening Stripe…',/Stripe/],
    ['Like dream',/Me gusta/],['Remove from map',/del mapa/],
    ['This image is no longer available.',/no está disponible/],
    ['My reflection',/^Mi reflexión$/],['Export journal',/^Exportar diario$/],
    ['Your dream stays private. Signing in links this reading to your account.',/privado.*vincula.*cuenta/],
    ['Unlimited dream readings and 30 dream images per month. Unused image credits expire at each monthly reset. Generation may pause when daily site capacity is reached.',/ilimitadas.*30.*caducan.*límite diario/]
  ])assert.match(translate(key,'es'),expected,key);
  const home=load(localizedPage(design.screens.home.html,{path:'/',locale:'es'}))('main').text();
  assert.match(home,/padre fallecido/);
  assert.match(home,/varios dientes en la mano/);
  assert.match(home,/telaraña/);
  assert.doesNotMatch(home,/padre anciano|encías del sueño|plataforma/);
  assert.doesNotMatch(JSON.stringify(articles['railway-station']),/plataforma|boleto sin punta/);
});
