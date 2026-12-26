import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from 'cheerio';
import design from '../generated/design.json' with {type:'json'};
import {browse,entries,bySlug} from '../backend/dictionary.mjs';
import {basePath,localeForPath,localePath} from '../public/frontend/locale.js';
import {lookupGerman,germanNames,foldGerman} from '../public/frontend/german-symbols.js';
import {localizedPage,languageAlternates,chineseIndexPages} from '../lib/chinese-site.mjs';
import {dictionaryPage,symbolPage} from '../lib/dictionary-pages.mjs';
import {translate} from '../public/frontend/zh.js';
import {readingPlan,parseReading} from '../cloudflare/deep-reading.mjs';
import {readingSymbols} from '../cloudflare/reading-context.mjs';
import {artSafety} from '../cloudflare/art-safety.mjs';
import {validatedScene,sourceScene} from '../cloudflare/art-scene.mjs';
import {lockedReading} from '../cloudflare/reading-preview.mjs';
import {themes} from '../content/dictionary-themes.mjs';
import {themePage} from '../lib/dictionary-themes.mjs';
import {formatLocale} from '../public/frontend/locale.js';
import {inGerman} from '../cloudflare/german.mjs';
import articles from '../content/de/dictionary.json' with {type:'json'};

test('German paths share the original app, account, API and assets',()=>{
  assert.equal(localeForPath('/de?view=cookies'),'de');
  assert.equal(localeForPath('/desktop'),'en');
  assert.equal(basePath('/de#interpret'),'/#interpret');
  assert.equal(localePath('/zh/account?view=billing','de'),'/de/account?view=billing');
  assert.equal(localePath('/de/dream-art?tab=mine','zh'),'/zh/dream-art?tab=mine');
  for(const url of ['/api/journal','/ui/app.js','/map/centres.json','//external.com','/admin'])assert.equal(localePath(url,'de'),url);
  for(const path of chineseIndexPages){
    const a=languageAlternates(path);
    assert.equal(a.de,'https://dreaminterpretation.online'+localePath(path,'de'));
    assert.equal(a.en,a['x-default']);
    assert.ok(a['zh-Hans']);
  }
});
test('German screens retain functional filters, CTA and report return parameters',()=>{
  const html=(id,path,query)=>load(localizedPage(design.screens[id].html,{path,locale:'de',query}));
  const home=html('home','/');
  assert.match(home('h1').first().text(),/KI-Traumdeutung/);
  assert.ok(home('a[href^="/de/dream-dictionary/railway-station"]').length);
  assert.equal(home('.language-picker [aria-current]').attr('lang'),'de');
  const art=html('art','/dream-art',{tab:'mine',country:'MX'});
  assert.equal(art('.studio-themes button').first().attr('data-theme'),'All');
  assert.equal(art('.studio-themes button').first().text(),'Alle');
  assert.match(art('.language-picker [lang=en]').attr('href'),/tab=mine&country=MX/);
  for(const key of ['Trial ends','Sign in','Create dream image','Public sharing','My reflections','Community gallery','Review artwork','Reject','Accept','Manage','Country','View plans']){
    assert.notEqual(translate(key,'de'),key,key);
    assert.doesNotMatch(translate(key,'de'),/juicio|Compartir|\p{Script=Han}/u);
    assert.equal(translate(key,'en'),key);
  }
});

test('German nouns and aliases are searchable, including umlauts and ß',()=>{
  for(const [q,id] of [['Bahnhof','railway-station'],['Bahnhöfe','railway-station'],['Zähne fallen aus','teeth'],['Zaehne','teeth'],['Straße','road'],['Strasse','road'],['Schlangen','snake'],['Wölfe','wolf']]){
    assert.equal(lookupGerman(entries,q)[0]?.slug,id,q);
  }
  assert.equal(foldGerman('Türen'),foldGerman('Tueren'));
  const selection=browse({letter:'A'},'de');
  const $=load(localizedPage(dictionaryPage(design.screens,selection),{path:'/dream-dictionary',locale:'de',selection}));
  assert.match($('#matches').text(),/Anfangsbuchstabe A/);
  assert.match($('.symbol-pages span').text(),/Seite 1 von/);
});

test('All German entries include scenes, unique leads and localized questions',()=>{
  assert.equal(Object.keys(germanNames).length,entries.length);
  assert.equal(new Set(Object.values(articles).map(a=>a.lead)).size,entries.length);
  for(const {slug} of entries){
    const a=articles[slug];
    assert.ok(germanNames[slug]&&a.lead&&a.faq.length>=2,slug);
    assert.equal(a.scenes.length,6,slug);
    const {links,...visible}=a;
    assert.doesNotMatch(JSON.stringify(visible),/\p{Script=Han}|(?<!\p{L})(?:your|the|you|would|might|could|should|with|when|their|dreams)(?!\p{L})/iu,slug);
  }
  const entry=bySlug.get('railway-station');
  const $=load(localizedPage(symbolPage(design.screens,entry),{path:'/dream-dictionary/'+entry.slug,locale:'de',entry}));
  assert.match($('main h1').text(),/Bahnhof/);
  assert.ok($('.railway-example h3').length>3);
  assert.doesNotMatch($('main').text(),/Plattform|Abflug/);
});
test('German input selects German readings and grounded scenes independently of the interface',()=>{
  const dream='Ich träumte, ich wartete am Bahnhof. Ein Mädchen mit roten Handschuhen sah mich aus dem Zug an.';
  assert.match(readingPlan(dream).prompt,/Output language: German/);
  assert.match(readingPlan('I saw a train following me.').prompt,/Output language: English/);
  assert.match(readingPlan('Soñé que estaba en una estación de tren.').prompt,/Output language: Spanish/);
  assert.match(readingPlan('我梦见在火车站等车。').prompt,/简体中文/);
  assert.ok(readingSymbols(dream).some(e=>e.slug==='railway-station'));
  const quote='Ein Mädchen mit roten Handschuhen';
  const scene='A girl wearing red gloves looks through the window of a train at the platform.';
  assert.equal(validatedScene(dream,{quote,scene}),scene);
  assert.equal(validatedScene(dream,{quote,scene:'A family sits on a sofa in a warm living room.'}),undefined);
  assert.match(sourceScene(dream),/red gloves/);
  assert.match(sourceScene('Ich träumte, ich stand im Theater und aus dem Mikrofon kam Regen.'),/microphone/);
  assert.ok(artSafety('Ein nacktes Kind')?.blocked);
});
test('German locked reports never include the private conclusion',()=>{
  const dream='Ich träumte, ich wartete am Bahnhof und hatte Angst, den Zug zu verpassen.';
  const report={title:'Am Bahnhof',hook:'Vielleicht bist du vom Warten erschöpft.',meaning:'Du könntest eine Pause brauchen.',evidence:'Der Zug kam nicht und du bliebst am Bahnhof.',symbolHeading:'Die lange Pause',recent:'Worauf wartest du gerade?',
    situations:[{heading:'Ein unklarer Termin',reading:'Das Warten kann dich müde machen.',connection:'Denk an eine Entscheidung, die dir schwerfällt.'}],
    needs:'Vielleicht brauchst du etwas Ruhe.',clues:[{heading:'Der Zug',reading:'Du kannst die Abfahrt nicht bestimmen.'}],
    overlooked:'Vielleicht möchtest du in Ruhe entscheiden.',takeaway:'Nimm dir heute Zeit für einen Spaziergang.',questions:['Was würdest du gerne selbst entscheiden?']};
  const locked=lockedReading(parseReading(JSON.stringify(report),dream,[]));
  assert.match(locked.summary,/Vielleicht/);
  assert.ok(locked.previewBlocks.length);
  assert.ok(!JSON.stringify(locked).includes(report.takeaway));
});

test('German theme scenes retain the original symbol links within complete German sentences',()=>{
  for(const topic of themes){
    const path='/dream-themes/'+topic.slug;
    const original=themePage(design.screens,topic);
    const $=load(localizedPage(original,{path,locale:'de'}));
    const links=doc=>doc('.topic-scenes a').map((_,e)=>doc(e).attr('href').split('/').pop()).get().sort();
    assert.deepEqual(links($),links(load(original)),topic.slug);
    assert.equal($('.topic-grid > div').length,6);
    assert.doesNotMatch($('.topic-scenes').text(),/\[|\]|\b(?:you|the|where|dreams|your)\b/i);
  }
});
test('German UI and content handle billing, sharing and bilingual ambiguities',()=>{
  assert.equal(formatLocale('de'),'de-DE');
  assert.equal(formatLocale('en'),'en-US');
  assert.equal(inGerman('An old man and I stand by a lake after the war.'),false);
  for(const [k,v] of Object.entries({'Public sharing':'Öffentlich teilen','Trial ends':'Ende der Testphase','Community gallery':'Community-Galerie','My reflections':'Meine Gedanken','Create dream image':'Traumbild erstellen','Review artwork':'Bilder prüfen'}))assert.equal(translate(k,'de'),v);
  for(const [slug,a] of Object.entries(articles)){
    const {links,...body}=a;
    assert.doesNotMatch(JSON.stringify(body),/\b(?:Geben Sie|Haben Sie|Ihnen|Machen Sie|Dream Meaning|Red marks without comments|An archway)\b/,slug);
  }
});
