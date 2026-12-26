import frLabels from '../public/frontend/french-copy.js';
import deLabels from '../public/frontend/german-copy.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from 'cheerio';
import design from '../generated/design.json' with {type:'json'};
import {entries,bySlug} from '../backend/dictionary.mjs';
import {basePath,localeForPath,localePath} from '../public/frontend/locale.js';
import {lookupFrench,frName,frHeading,frenchSlugs} from '../public/frontend/french-symbols.js';
import {localizedPage,languageAlternates,chineseIndexPages} from '../lib/chinese-site.mjs';
import {symbolPage} from '../lib/dictionary-pages.mjs';
import {translate} from '../public/frontend/zh.js';
import {readingPlan,parseReading} from '../cloudflare/deep-reading.mjs';
import {readingSymbols} from '../cloudflare/reading-context.mjs';
import {artSafety} from '../cloudflare/art-safety.mjs';
import {validatedScene,sourceScene} from '../cloudflare/art-scene.mjs';
import {lockedReading} from '../cloudflare/reading-preview.mjs';
import {themes} from '../content/dictionary-themes.mjs';
import {themePage} from '../lib/dictionary-themes.mjs';
import {formatLocale} from '../public/frontend/locale.js';
import {languageOf} from '../cloudflare/reading-language.mjs';
import articles from '../content/fr/dictionary.json' with {type:'json'};
import editorial from '../content/fr/editorial.json' with {type:'json'};
import extra from '../content/fr/extra.json' with {type:'json'};
import homeCopy from '../content/fr/home.json' with {type:'json'};
import artCopy from '../content/fr/art.json' with {type:'json'};
import themeCopy from '../content/fr/themes.json' with {type:'json'};

import {frenchReport} from '../cloudflare/french.mjs';

test('French copy covers controls, billing and private journal actions',()=>{
  for(const key of Object.keys(deLabels))assert.ok(Object.hasOwn(frLabels,key)&&frLabels[key].trim(),key);
  assert.match(frLabels['Ask support to review your latest paid membership. This does not stop automatic renewal.'],/ne désactive pas le renouvellement/);
  assert.match(frLabels['Private to your account. Writing here is free and does not send your dream to AI.'],/gratuit.*n’est pas envoyé/);
  assert.match(frLabels['A new interpretation uses one available interpretation when it is ready.'],/déduite.*prêt/);
  assert.match(translate('Submitting sends your dream to DeepSeek in China. Privacy','fr'),/DeepSeek en Chine/);
  assert.equal(translate('7 days free','fr'),'7 jours gratuits');
  assert.equal(translate('30 dream images per month','fr'),'30 images par mois');
  assert.equal(translate('My reflections','fr'),'Mes réflexions');
  for(const item of [frLabels,editorial,extra,homeCopy,artCopy,themeCopy,articles]){
    assert.ok(!/[ぁ-龯�]/u.test(JSON.stringify(item)));
  }
});

test('French paths share the original app, account, API and assets',()=>{
  assert.equal(formatLocale('fr'),'fr-FR');
  assert.equal(localeForPath('/fr?view=cookies'),'fr');
  assert.equal(localeForPath('/france'),'en');
  assert.equal(basePath('/fr#interpret'),'/#interpret');
  assert.equal(localePath('/zh/account?view=billing','fr'),'/fr/account?view=billing');
  assert.equal(localePath('/fr/dream-art?tab=mine','zh'),'/zh/dream-art?tab=mine');
  for(const url of ['/api/journal','/ui/app.js','/map/centres.json','//external.com','/admin'])assert.equal(localePath(url,'fr'),url);
  for(const path of chineseIndexPages){
    const a=languageAlternates(path);
    assert.equal(a.fr,'https://dreaminterpretation.online'+localePath(path,'fr'));
    assert.equal(a.en,a['x-default']);
    assert.ok(a['zh-Hans']);
  }
});
test('French screens retain functional filters, CTA and report return parameters',()=>{
  const html=(id,path,query)=>load(localizedPage(design.screens[id].html,{path,locale:'fr',query}));
  const home=html('home','/');
  assert.match(home('h1').first().text(),/interprétation|interpréter/i);
  assert.ok(home('[aria-label*="rêve de poursuite"]').length);
  assert.equal(home('[aria-label*="Being chased"]').length,0);
  assert.ok(home('a[href^="/fr/dream-dictionary/railway-station"]').length);
  assert.equal(home('.language-picker [aria-current]').attr('lang'),'fr');
  const art=html('art','/dream-art',{tab:'mine',country:'MX'});
  assert.equal(art('.studio-themes button').first().attr('data-theme'),'All');
  assert.equal(art('.studio-themes button').first().text(),'Tout');
  assert.match(art('.language-picker [lang=en]').attr('href'),/tab=mine&country=MX/);
  for(const key of ['Trial ends','Sign in','Create dream image','Public sharing','My reflections','Community gallery','Review artwork','Reject','Accept','Manage','Country','View plans']){
    assert.notEqual(translate(key,'fr'),key,key);
    assert.doesNotMatch(translate(key,'fr'),/juicio|Compartir|Traum/u);
    assert.equal(translate(key,'en'),key);
  }
});

test('French theme scenes retain the original symbol links within complete French sentences',()=>{
  for(const topic of themes){
    const path='/dream-themes/'+topic.slug;
    const original=themePage(design.screens,topic);
    const $=load(localizedPage(original,{path,locale:'fr'}));
    const links=doc=>doc('.topic-scenes a').map((_,e)=>doc(e).attr('href').split('/').pop()).get().sort();
    assert.deepEqual(links($),links(load(original)),topic.slug);
    assert.equal($('.topic-grid > div').length,6);
    assert.doesNotMatch($('.topic-scenes').text(),/\[|\]|\b(?:you|the|where|dreams|your)\b/i);
  }
});

test('French dictionary names, synonyms and folded accents resolve to the correct entries',()=>{
  for(const {slug} of entries)assert.equal(lookupFrench(entries,frName(slug))[0]?.slug,slug);
  for(const [word,slug] of [['rêver d’une gare','railway-station'],['cœur','heart'],['coeur','heart'],['araignee','spider'],['dents qui tombent','teeth']]){
    assert.equal(lookupFrench(entries,word)[0]?.slug,slug,word);
  }
  assert.ok(!frenchSlugs('Je suis en train de courir').includes('train'));
  assert.match(frHeading('train'),/Rêver d’un train/);
  assert.match(articles.train.details[1][0],/wagon|voiture/);
  assert.match(articles['wedding-dress'].details[1][0],/traîne/);
  assert.match(articles.whale.faq[1][0],/baleine blanche/);
  assert.match(articles.walrus.faq[1][0],/morse/);
  assert.match(articles.dog.details[3][0],/collier/);
});

test('French dictionary terms preserve the meaning of the scene and its questions',()=>{
  assert.match(articles.adoption.details[0][0],/lit déjà fait/);
  assert.match(articles.tree.details[2][0],/écorce/);
  assert.match(articles['washing-machine'].faq[0][0],/essorage/);
  assert.match(articles.hammer.faq[2][0],/clou/);
  assert.match(articles.kangaroo.faq[3][0],/son petit/);
  assert.match(articles.elephant.details[1][0],/éléphanteau/);
  assert.match(articles.whale.scenes[4][0],/baleineau/);
  assert.match(articles.umbrella.details[1][1],/tout en voyant qui approche/);
  assert.match(articles['wedding-dress'].faq[3][1],/robe de mariée.*voile/);
  assert.match(articles.key.faq[0][1],/pensez rarement à utiliser/);
  assert.match(articles.baptism.scenes[4][0],/fonts baptismaux/);
  assert.match(articles.egg.scenes[1][0],/Casser un œuf/);
  assert.match(articles.egg.details[3][0],/au chaud/);
  assert.match(articles.salt.scenes[3][0],/sel pour du sucre/);
});

test('Every French article has distinct text, matched destinations and a full case study at the station',()=>{
  assert.equal(new Set(Object.values(articles).map(a=>a.lead)).size,entries.length);
  for(const {slug} of entries){
    const {links,...visible}=articles[slug];
    assert.equal(visible.scenes.length,6,slug);
    assert.ok(visible.faq.length>=2&&links.every(id=>bySlug.has(id)),slug);
    for(const [question,answer] of visible.faq){
      assert.match(question,/\?$/u,slug);
      assert.ok(answer.trim(),slug);
    }
    for(const text of Object.values(visible).flat(4).filter(Boolean)){
      assert.doesNotMatch(text,/(?<!\p{L})(?:your|you|the|when|what|with|from|dreams?|which|this|toi|tes|tu)(?!\p{L})/iu,slug);
      assert.doesNotMatch(text,/(?<!\p{L})(?:bark|awe|twin|joey|pouch|spinning|duckweed|handoff|blackout|wonder|tornado|pollen-like|cracking|trading|lifting|monitoring)(?!\p{L})/iu,slug);
      assert.doesNotMatch(text,/(?<!\p{L})(?:la intimité|le étage|c’objet|prochain étape|son carapace)(?!\p{L})/iu,slug);
    }
  }
  const entry=bySlug.get('railway-station');
  const $=load(localizedPage(symbolPage(design.screens,entry),{path:'/dream-dictionary/'+entry.slug,locale:'fr',entry}));
  assert.match($('main h1').text(),/gare/);
  assert.ok($('.railway-example h3').length>3);
});

test('French narratives drive the report and art independently of interface language',()=>{
  const dream='Je rêvais que j’attendais à la gare. Une fille avec des gants rouges me regardait par la fenêtre du train.';
  for(const [text,expected] of [[dream,'fr'],['Un chat noir','fr'],['J’ai rêvé d’un serpent','fr'],['Gare','fr'],['Dents qui tombent','fr'],
    ['I dreamed I saw a sign saying gare de Lyon.','en'],['Soñé con un perro.','es'],['Ich habe von einem Zug geträumt.','de'],
    ['Sonhei que estava na praia.','pt'],['電車に乗る夢を見た。','ja'],['我梦见一只猫','zh']])assert.equal(languageOf(text),expected,text);
  assert.ok(frenchReport('Vous cherchez peut-être à vous reposer après une longue attente.'));
  assert.ok(!frenchReport('The dog followed your train down the street.'));
  assert.match(readingPlan(dream).prompt,/Output language: French/);
  assert.ok(readingSymbols(dream).some(x=>x.slug==='railway-station'));
  assert.match(sourceScene(dream),/red gloves/);
  const quote='Une fille avec des gants rouges';
  const scene='A girl wearing red gloves looks through the window of a train at the platform.';
  assert.equal(validatedScene(dream,{quote,scene}),scene);
  assert.equal(validatedScene(dream,{quote,scene:'A family sits on a sofa in a warm living room.'}),undefined);
  assert.ok(artSafety('Une fille mineure nue')?.blocked);
});

test('French previews protect the second half of the reading',()=>{
  const dream='Je rêvais que je devais attendre le train à la gare.';
  const report={title:'À la gare',hook:'Avez-vous hâte de partir ?',meaning:'Vous attendez peut-être une décision.',evidence:'Vous êtes à la gare mais le train n’arrive pas.',symbolHeading:'Le temps du départ',recent:'Qu’attendez-vous ces jours-ci ?',
    situations:[{heading:'Un projet en suspens',reading:'L’attente vous fatigue.',connection:'Pensez à une décision récente.'}],
    needs:'Vous avez peut-être besoin de repos.',clues:[{heading:'Le quai',reading:'Vous ne décidez pas des horaires.'}],
    overlooked:'Vous aimeriez peut-être avancer à votre rythme.',takeaway:'Prenez le temps de marcher cet après-midi.',questions:['Quelle décision vous appartient ?']};
  const locked=lockedReading(parseReading(JSON.stringify(report),dream,[]));
  assert.ok(locked.previewBlocks.length);
  assert.ok(!JSON.stringify(locked).includes(report.takeaway));
});
