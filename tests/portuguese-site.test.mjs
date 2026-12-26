import {preparePublicScreen} from '../scripts/public-screens.mjs';
import ptLabels from '../public/frontend/portuguese-copy.js';
import deLabels from '../public/frontend/german-copy.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from 'cheerio';
import design from '../generated/design.json' with {type:'json'};
import {entries,bySlug} from '../backend/dictionary.mjs';
import {basePath,localeForPath,localePath} from '../public/frontend/locale.js';
import {lookupPortuguese,ptName,ptHeading,portugueseSlugs} from '../public/frontend/portuguese-symbols.js';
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
import articles from '../content/pt/dictionary.json' with {type:'json'};
import editorial from '../content/pt/editorial.json' with {type:'json'};
import extra from '../content/pt/extra.json' with {type:'json'};
import homeCopy from '../content/pt/home.json' with {type:'json'};
import artCopy from '../content/pt/art.json' with {type:'json'};
import themeCopy from '../content/pt/themes.json' with {type:'json'};

import {portugueseReport} from '../cloudflare/portuguese.mjs';

test('Portuguese copy covers controls, billing and private journal actions',()=>{
  for(const key of Object.keys(deLabels))assert.ok(Object.hasOwn(ptLabels,key)&&ptLabels[key].trim(),key);
  assert.match(ptLabels['Ask support to review your latest paid membership. This does not stop automatic renewal.'],/não interrompe a renovação/);
  assert.match(ptLabels['Private to your account. Writing here is free and does not send your dream to AI.'],/grátis.*não envia/);
  assert.match(ptLabels['A new interpretation uses one available interpretation when it is ready.'],/descontado.*pronta/);
  assert.match(translate('Submitting sends your dream to DeepSeek in China. Privacy','pt'),/DeepSeek, na China/);
  assert.equal(translate('7 days free','pt'),'7 dias grátis');
  assert.equal(translate('30 dream images per month','pt'),'30 imagens de sonhos por mês');
  assert.equal(translate('My reflections','pt'),'Minhas reflexões');
  for(const item of [ptLabels,editorial,extra,homeCopy,artCopy,themeCopy,articles]){
    assert.ok(!/[ぁ-龯�]/u.test(JSON.stringify(item)));
  }
});

test('Portuguese paths share the original app, account, API and assets',()=>{
  assert.equal(formatLocale('pt'),'pt-BR');
  assert.equal(localeForPath('/pt?view=cookies'),'pt');
  assert.equal(localeForPath('/ptx'),'en');
  assert.equal(basePath('/pt#interpret'),'/#interpret');
  assert.equal(localePath('/zh/account?view=billing','pt'),'/pt/account?view=billing');
  assert.equal(localePath('/pt/dream-art?tab=mine','zh'),'/zh/dream-art?tab=mine');
  for(const url of ['/api/journal','/ui/app.js','/map/centres.json','//external.com','/admin'])assert.equal(localePath(url,'pt'),url);
  for(const path of chineseIndexPages){
    const a=languageAlternates(path);
    assert.equal(a['pt-BR'],'https://dreaminterpretation.online'+localePath(path,'pt'));
    assert.equal(a.en,a['x-default']);
    assert.ok(a['zh-Hans']);
  }
});
test('Portuguese screens retain functional filters, CTA and report return parameters',()=>{
  const html=(id,path,query)=>load(localizedPage(design.screens[id].html,{path,locale:'pt',query}));
  const home=html('home','/');
  assert.match(home('h1').first().text(),/interpretação|interpretar/i);
  assert.ok(home('[aria-label*="perseguição"]').length);
  assert.equal(home('[aria-label*="Being chased"]').length,0);
  assert.ok(home('a[href^="/pt/dream-dictionary/railway-station"]').length);
  assert.equal(home('.language-picker [aria-current]').attr('lang'),'pt-BR');
  const art=html('art','/dream-art',{tab:'mine',country:'MX'});
  assert.equal(art('.studio-themes button').first().attr('data-theme'),'All');
  assert.equal(art('.studio-themes button').first().text(),'Tudo');
  assert.match(art('.language-picker [lang=en]').attr('href'),/tab=mine&country=MX/);
  for(const key of ['Trial ends','Sign in','Create dream image','Public sharing','My reflections','Community gallery','Review artwork','Reject','Accept','Manage','Country','View plans']){
    assert.notEqual(translate(key,'pt'),key,key);
    assert.doesNotMatch(translate(key,'pt'),/juicio|Compartir|Traum/u);
    assert.equal(translate(key,'en'),key);
  }
});

test('Portuguese theme scenes retain the original symbol links within complete Portuguese sentences',()=>{
  for(const topic of themes){
    const path='/dream-themes/'+topic.slug;
    const original=themePage(design.screens,topic);
    const $=load(localizedPage(original,{path,locale:'pt'}));
    const links=doc=>doc('.topic-scenes a').map((_,e)=>doc(e).attr('href').split('/').pop()).get().sort();
    assert.deepEqual(links($),links(load(original)),topic.slug);
    assert.equal($('.topic-grid > div').length,6);
    assert.doesNotMatch($('.topic-scenes').text(),/\[|\]|\b(?:you|the|where|dreams|your)\b/i);
  }
});

test('Portuguese dictionary names, synonyms and folded accents resolve to the correct entries',()=>{
  for(const {slug} of entries)assert.equal(lookupPortuguese(entries,ptName(slug))[0]?.slug,slug);
  for(const [word,slug] of [['sonhei com um avião','airplane'],['aviao','airplane'],['avô','grandfather'],['avó','grandmother'],['coração','heart'],['agua','water'],['águas-vivas','jellyfish'],['dente caindo','teeth'],['sonhar com estação de trem','railway-station']]){
    assert.equal(lookupPortuguese(entries,word)[0]?.slug,slug,word);
  }
  assert.deepEqual(portugueseSlugs('Sonhei com a estação de trem e um guarda-chuva'),['railway-station','umbrella']);
  assert.equal(ptHeading('snake'),'O que significa sonhar com cobra?');
});

test('Every Portuguese article has distinct text, matched destinations and a full case study at the station',()=>{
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
      assert.doesNotMatch(text,/^O que mudou quando você acordou\?$|^…$/u,slug);
    }
  }
  const entry=bySlug.get('railway-station');
  const $=load(localizedPage(symbolPage(design.screens,entry),{path:'/dream-dictionary/'+entry.slug,locale:'pt',entry}));
  assert.match($('main h1').text(),/estação de trem/);
  assert.ok($('.railway-example h3').length>3);
});

test('Portuguese narratives drive the report and art independently of interface language',()=>{
  const dream='Sonhei que estava na estação de trem. Uma menina de luvas vermelhas olhou pela janela.';
  for(const [text,expected] of [[dream,'pt'],['Estava em uma casa e vi uma cobra','pt'],['Dente caindo','pt'],['Cobra preta','pt'],['Eu estava correndo atrás do ônibus','pt'],
    ['I dreamed about a sign saying estação de trem.','en'],['Soñé con una serpiente.','es'],['Ich habe von einem Zug geträumt.','de'],
    ['Je rêvais de mon chat.','fr'],['電車に乗る夢を見た。','ja'],['我梦见一只猫','zh']])assert.equal(languageOf(text),expected,text);
  assert.ok(portugueseReport('Você pode estar esperando uma resposta há muito tempo.'));
  assert.ok(!portugueseReport('The dog followed your train down the street.'));
  assert.match(readingPlan(dream).prompt,/português do Brasil/);
  assert.ok(readingSymbols(dream).some(x=>x.slug==='railway-station'));
  assert.match(sourceScene(dream),/red gloves/);
  assert.doesNotMatch(sourceScene('Sonhei com um guarda-chuva azul.'),/\brain\b/i);
  const quote='Uma menina de luvas vermelhas';
  const scene='A girl wearing red gloves looks through the window of a train at the platform.';
  assert.equal(validatedScene(dream,{quote,scene}),scene);
  assert.equal(validatedScene(dream,{quote,scene:'A family sits on a sofa in a warm living room.'}),undefined);
  assert.ok(artSafety('Uma menina nua')?.blocked);
});

test('Portuguese previews protect the second half of the reading',()=>{
  const dream='Sonhei que estava esperando o trem na estação.';
  const report={title:'Na estação',hook:'Você tem pressa de sair?',meaning:'Talvez você espere uma decisão.',evidence:'Você está na estação mas o trem não chega.',symbolHeading:'A hora de sair',recent:'O que você espera hoje?',
    situations:[{heading:'Um projeto em espera',reading:'Você se cansa de esperar.',connection:'Pense em uma decisão recente.'}],
    needs:'Talvez você precise de uma pausa.',clues:[{heading:'A plataforma',reading:'Você não escolhe os horários.'}],
    overlooked:'Você talvez queira seguir no seu ritmo.',takeaway:'Reserve um tempo para caminhar hoje.',questions:['Qual decisão depende de você?']};
  const locked=lockedReading(parseReading(JSON.stringify(report),dream,[]));
  assert.ok(locked.previewBlocks.length);
  assert.ok(!JSON.stringify(locked).includes(report.takeaway));
});

test('Brazilian Portuguese dictionary preserves context, negation and animal names',()=>{
  assert.match(articles.bathroom.details[2][0],/nenhuma toalha/i);
  assert.match(articles.letter.details[2][0],/sem assinatura/i);
  assert.match(articles.whale.scenes[4][0],/filhote/i);
  assert.match(articles.fork.faq[0][0],/bifurcação/);
  for(const [slug,expected,unexpected] of [
    ['bathroom',/pia/i,/quarto|sala de trabalho|banca/i],
    ['letter',/carta/i,/abriu o livro|entrada no envelope/i],
    ['nails',/unha/i,/\b(?:pregos?|chips?|engomamento)\b/i],
    ['pufferfish',/baiacu/i,/peixe-(?:puf|pulmão|bolso|buçu)/i],
    ['raccoon',/guaxinim/i,/raposa|coiote|raquopan/i],
    ['grasshopper',/gafanhoto/i,/cigarra|lagarta/i],
    ['palm-tree',/palmeira/i,/palmas? das? mãos?/i],
    ['firefly',/vaga-lume/i,/libélula/i],
    ['hummingbird',/beija-flor/i,/borboleta/i],
  ]){
    const text=JSON.stringify(articles[slug]);
    assert.match(text,expected,slug);
    assert.doesNotMatch(text,unexpected,slug);
  }
});

test('Brazilian notices are translated with navigable headings on the production policy pages',()=>{
  const settings={DREAM_AI_ENABLED:'1',DREAM_GOOGLE_ENABLED:'1',DREAM_CHECKOUT_ENABLED:'1',DREAM_ART_ENABLED:'1'};
  for(const [id,path,notice] of [['privacy','/privacy-policy',/ANPD/],['terms','/terms',/49/]]){
    const $=load(design.screens[id].html);
    preparePublicScreen($,id,{[id]:{path}},settings);
    for(const locale of ['en','zh','es','de','ja','fr','pt']){
      const page=locale==='en'?$:load(localizedPage($.html(),{path,locale,query:{}}));
      const article=page('.reader article');
      const label=locale+path;
      assert.match(article.text(),notice,label);
      assert.equal(article.find('a[href="mailto:support@dreaminterpretation.online"]').length,1,label);
      const last=article.find('h2').last();
      assert.equal(page('.reader aside a').last().text(),last.text(),label);
      assert.equal(page('.reader aside a').last().attr('href').split('#').at(-1),last.attr('id'),label);
      if(locale!=='en')assert.doesNotMatch(article.text(),/Privacy rights in Brazil|Right of withdrawal in Brazil|Unlocking an existing full reading|Under Brazil|If Article 49/,label);
    }
  }
});
