import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from 'cheerio';
import {bySlug,directory} from '../backend/dictionary.mjs';
import {articles} from '../content/dictionary-articles.mjs';
import {personalBelongingsArticles} from '../content/dictionary-articles-05.mjs';
import {bodyArticles} from '../content/dictionary-articles-06.mjs';
import {plantAndMovementArticles} from '../content/dictionary-articles-07-08.mjs';
import {weatherAndLifeArticles} from '../content/dictionary-articles-09-10.mjs';
import {peopleAndTravelArticles} from '../content/dictionary-articles-11-12.mjs';
import {objectsAndPlacesArticles} from '../content/dictionary-articles-13-14.mjs';
import {clothingAndFoodArticles} from '../content/dictionary-articles-15-16.mjs';
import {animalArticles} from '../content/dictionary-articles-17-18.mjs';
import {birdAndAquaticArticles} from '../content/dictionary-articles-19-20.mjs';
import {smallCreaturesAndFantasyArticles} from '../content/dictionary-articles-21-22.mjs';
import {reports} from '../content/dream-reports.mjs';
import {symbolPage,symbolHint} from '../lib/dictionary-pages.mjs';

const images=Object.fromEntries(Object.keys(reports).map(id=>[id,{src:id+'.webp',thumb:id+'-small.webp'}]));
const render=(slug,assets=images)=>load(symbolPage({snake:{html:'<main></main>'},story:{images:assets}},bySlug.get(slug)));
const firstBatch=['snake','water','teeth','moon','house','train','mountain','koi','forest','door'];
const secondBatch='window clock stairs boat castle whale aurora butterfly comet eclipse floating jellyfish lighthouse lotus maze'.split(' ');
const landscapes='ocean river beach pond meadow field desert hill cave island valley lake reef cliff glacier oasis canyon jungle prairie stream swamp volcano waterfall'.split(' ');
const batch=[...firstBatch,...secondBatch,...landscapes];

test('first three batches have distinct scenes, tailored prompts and accessible FAQ',()=>{
  const questions=new Set(),actions=new Set();
  for(const slug of batch){
    const entry=bySlug.get(slug),$=render(slug);
    assert.equal($('h1').text(),entry.title+' Dream Meaning');
    assert.equal($('.flight-scenes h3').length,6);
    assert.equal(new Set($('.flight-scenes h3').toArray().map(h=>$(h).text())).size,6);
    assert.equal($('#questions details').length,6);
    assert.equal($('.long-reading').length,1);
    for(const summary of $('#questions summary').toArray()){
      assert.match($(summary).text(),/\?$/);
      assert.ok($(summary).next('p').text().length>80);
      questions.add($(summary).text());
    }
    for(const text of [entry.meaning,...entry.scenes,entry.question])assert.ok($('article').text().includes(text),slug);
    for(const a of $('article a[href^="#"]').toArray())assert.equal($($(a).attr('href')).length,1);
    actions.add($('#reflection p').text());
    assert.equal($('a[href="/?symbol='+slug+'#interpret"]').length,2);
    assert.ok(symbolHint(slug).endsWith('?'));
    assert.doesNotMatch($('main').text(),/undefined|null|\$\{/);
  }
  assert.equal(questions.size,batch.length*6);
  assert.equal(actions.size,batch.length);
  for(const key of ['constructor','__proto__','fake',null,['water']])assert.equal(symbolHint(key),undefined);
  assert.ok(directory.every(item=>!item.cases&&!item.faq&&!item.hint));
});

test('landscapes have individual readings and questions even without a gallery story',()=>{
  const readings=new Set(),prompts=new Set(),scenes=new Set();
  for(const slug of landscapes){
    const article=articles.get(slug),entry=bySlug.get(slug);
    assert.equal(entry.group,'Landscapes');
    assert.equal(entry.scenes.length,6);
    for(const scene of entry.scenes)scenes.add(scene);
    for(const [label,reading,prompt] of article.details.rows){
      assert.ok(reading.split(/\s+/).length>=32,slug+' '+label);
      assert.match(prompt,/\?$/);
      readings.add(reading);
      prompts.add(prompt);
    }
    const $=render(slug,{});
    assert.equal($('.flight-hero a[href="#scenes"]').length,1,slug);
    assert.equal($('.flight-hero.text-only').length,article.coverAlt?0:1,slug);
    if(article.coverAlt)assert.equal($('.flight-cover img').attr('src'),'/dictionary-symbols/hero/'+slug+'.webp');
    assert.equal($('#dreams,.flight-art,[href="#dreams"]').length,0);
    assert.equal($('#details tbody tr').length,6);
  }
  for(const items of [scenes,readings,prompts])assert.equal(items.size,landscapes.length*6);
});

test('story cards reference real reports once per page with a matching cover and caption',()=>{
  for(const [slug,article] of articles){
    const $=render(slug);
    const links=$('.flight-cards a').toArray();
    assert.equal(links.length,article.cases.length);
    assert.equal(new Set(links.map(a=>$(a).attr('href'))).size,links.length);
    if(links.length && !article.coverAlt)assert.ok(links.some(a=>$(a).attr('href')===$('.flight-art').attr('href')));
    for(const link of links){
      const id=$(link).attr('href').split('/').pop();
      assert.ok($(link).text().includes(reports[id].title));
      assert.equal($(link).find('img').attr('alt'),reports[id].alt);
      if(batch.includes(slug))assert.ok($(link).find('p').text().length>40);
    }
  }
  assert.deepEqual(articles.get('water').cases.map(([id])=>id),['window','lotus','koi']);
  assert.equal(render('teeth',{})('#dreams,.flight-art,[href="#dreams"]').length,0);
  for(const slug of [...batch,'spaceship'])assert.ok(articles.get(slug).cases.length,slug);
});

for(const [group,expected,items] of [
  ['personal belongings',24,personalBelongingsArticles],
  ['body',25,bodyArticles],
  ['plants and movement',48,plantAndMovementArticles],
  ['weather and life events',48,weatherAndLifeArticles],
]) test(group+' entries show a dedicated symbol image alongside six complete readings',()=>{
  const subjects=Object.entries(items);
  assert.equal(subjects.length,expected);
  for(const [slug,article] of subjects){
    // Baby and child received a new editorial pass in the people batch.
    if(items===weatherAndLifeArticles && (slug==='baby'||slug==='child'))continue;
    const entry=bySlug.get(slug),$=render(slug,{}),cover=$('.flight-cover img');
    assert.equal(cover.attr('src'),'/dictionary-symbols/hero/'+slug+'.webp',slug);
    assert.equal(cover.attr('alt'),article.coverAlt,slug);
    assert.equal($('.flight-hero.text-only,.flight-art').length,0,slug);
    assert.equal($('.flight-links a[href="#scenes"]').length,1,slug);
    assert.equal(new Set($('.flight-scenes h3').toArray().map(h=>$(h).text())).size,6,slug);
    for(const scene of $('.flight-scenes p').toArray())assert.ok($(scene).text().trim().split(/\s+/).length>=40,slug);
    assert.deepEqual($('.flight-scenes p').toArray().map(p=>$(p).text()),article.scenes,slug);
    if(items===plantAndMovementArticles || items===weatherAndLifeArticles){
      const overview=$('.reading-overview p').toArray().map(p=>$(p).text());
      assert.deepEqual(overview,article.overview.paragraphs.map(p=>p.replaceAll('**','')),slug);
      assert.equal(overview.length,3,slug);
      assert.ok(overview.every(p=>!p.includes(entry.meaning)),slug);
    }else{
      for(const text of [entry.meaning,...entry.scenes])assert.ok($('article').text().includes(text),slug);
    }
    assert.equal($('#reflection h2').text(),entry.question,slug);
    assert.equal($('#details tbody tr').length,4,slug);
    assert.equal($('#waking-life h3').length,3,slug);
    assert.equal($('#questions details').length,4,slug);
    if(items===weatherAndLifeArticles){
      const details=$('#details tbody tr').toArray().map(row=>$(row).children().toArray().map(cell=>$(cell).text()));
      const life=$('#waking-life > div').toArray().map(row=>[$(row).find('h3').text(),$(row).find('p').text()]);
      assert.deepEqual(details,article.details.rows,slug);
      assert.deepEqual(life,article.life.sections,slug);
    }
  }
});

test('people and travel entries render complete, distinct long readings with their own covers',()=>{
  const subjects=Object.entries(peopleAndTravelArticles);
  const descriptions=new Set();
  assert.equal(subjects.length,48);
  assert.equal(subjects.filter(([slug])=>bySlug.get(slug).group==='Travel').length,23);
  for(const [slug,article] of subjects){
    const $=render(slug,{});
    assert.equal($('.flight-cover img').attr('src'),'/dictionary-symbols/hero/'+slug+'.webp',slug);
    assert.equal($('.flight-cover img').attr('alt'),article.coverAlt,slug);
    assert.equal($('.flight-hero.text-only,.reading-overview nav').length,0,slug);
    assert.equal($('.flight-scenes h3').length,6,slug);
    assert.equal(new Set(article.titles).size,6,slug);
    assert.ok(article.scenes.every(scene=>scene.split(/\s+/).length>=40),slug);
    assert.equal($('#details tbody tr').length,4,slug);
    assert.ok(article.details.rows.every(([,reading])=>reading.split(/\s+/).length>=24),slug);
    assert.equal($('#waking-life h3').length,3,slug);
    assert.equal($('#questions details').length,4,slug);
    assert.ok(article.seoDescription.length>=105 && article.seoDescription.length<=170,slug);
    assert.ok($('#related .listing a').length>=3,slug);
    descriptions.add(article.seoDescription);
    assert.doesNotMatch($('article').text(),/(?:^|[.!?])\s*undefined\s*(?:$|[.!?])|\$\{/);
  }
  assert.equal(descriptions.size,48);
});

for (const [name, batch, groups] of [
  ['objects and places', objectsAndPlacesArticles, [['Everyday objects',25],['Buildings',23]]],
  ['clothing and food', clothingAndFoodArticles, [['Clothing',25],['Food and drink',25]]],
  ['domestic and wild animals', animalArticles, [['Domestic animals',25],['Wild animals',25]]],
  ['birds and aquatic life', birdAndAquaticArticles, [['Birds',25],['Aquatic life',22]]],
  ['small creatures and fantasy', smallCreaturesAndFantasyArticles, [['Small creatures',24],['Mystery and fantasy',23]]],
]) test(name+' retain their indexed routes and render detailed, illustrated readings',()=>{
  const subjects=Object.entries(batch);
  const scenes=new Set();
  const descriptions=new Set();
  assert.equal(subjects.length,groups.reduce((sum,[,count])=>sum+count,0));
  for(const [group,count] of groups){
    assert.equal(subjects.filter(([slug])=>bySlug.get(slug).group===group).length,count);
  }
  for(const [slug,article] of subjects){
    const $=render(slug,{});
    assert.equal($('h1').text(),bySlug.get(slug).title+' Dream Meaning',slug);
    assert.equal($('.flight-cover img').attr('src'),'/dictionary-symbols/hero/'+slug+'.webp',slug);
    assert.match($('.flight-cover img').attr('srcset'),/-480\.webp 480w, .+\.webp 896w$/,slug);
    assert.equal($('.flight-cover img').attr('alt'),article.coverAlt,slug);
    assert.equal($('.flight-hero.text-only,.reading-overview nav,main aside').length,0,slug);
    assert.equal($('.reading-overview p').length,2,slug);
    assert.equal($('.flight-scenes h3').length,6,slug);
    assert.equal(new Set(article.titles).size,6,slug);
    for(const x of article.scenes){
      assert.ok(x.trim().split(/\s+/).length>=40,slug);
      scenes.add(x);
    }
    assert.equal($('#details tbody tr').length,4,slug);
    assert.ok(article.details.rows.every(([,text])=>text.trim().split(/\s+/).length>=26),slug);
    assert.equal($('#waking-life h3').length,3,slug);
    assert.ok(article.life.sections.every(([,text])=>text.trim().split(/\s+/).length>=24),slug);
    assert.equal($('#questions details').length,4,slug);
    assert.ok($('#related .listing a').length>=3,slug);
    assert.equal($('.flight-copy em').text(),bySlug.get(slug).question,slug);
    assert.ok(article.seoDescription.length>=103&&article.seoDescription.length<=172,slug);
    descriptions.add(article.seoDescription);
  }
  assert.equal(scenes.size,subjects.length*6);
  assert.equal(descriptions.size,subjects.length);
});

test('each new story links back to its symbol with a distinct reading and a practical close',()=>{
  const ids='teeth river meadow field desert cave island valley lake reef cliff glacier oasis canyon jungle prairie stream swamp volcano'.split(' ');
  const readings=new Set();
  for(const id of ids){
    const $=render(id);
    if(id==='jungle')assert.equal($('.flight-cover img').attr('src'),'/dictionary-symbols/hero/jungle.webp');
    else assert.equal($('.flight-art').attr('href'),'/dream-art/'+id);
    assert.equal($('#dreams .flight-cards a').attr('href'),'/dream-art/'+id);
    assert.equal($('#dreams .flight-cards a').length,1);
    const report=reports[id];
    assert.equal(report.reading.length,5);
    assert.ok(report.reading.map(([,p])=>p).join(' ').split(/\s+/).length>=200,id);
    for(const [,p] of report.reading)readings.add(p);
  }
  assert.equal(readings.size,ids.length*5);
});

test('unavailable case assets never leave broken links or remove the reading',()=>{
  const partial=render('water',{lotus:images.lotus});
  assert.equal(partial('.flight-cards a').length,1);
  assert.equal(partial('.flight-art').attr('href'),'/dream-art/lotus');
  const empty=render('water',{});
  assert.equal(empty('#dreams,.flight-art,[href="#dreams"]').length,0);
  assert.equal(empty('#scenes h3').length,6);
  assert.equal(empty('#reflection a').length,1);
});

for(const slug of batch)test(slug+' introduces the full reading directly with highlighted text',()=>{
  const $=render(slug);
  assert.equal($('.reading-overview p').length,3);
  assert.equal($('.reading-overview nav').length,0);
  assert.equal($('.reading-overview > h2 + div > p strong').length,3);
  assert.doesNotMatch($('.reading-overview').text(),/On this page|\*\*/i);
  assert.equal($('#details thead th[scope=col]').length,3);
  assert.equal($('#details tbody th[scope=row]').length,6);
  assert.equal($('#details tbody td').length,12);
  for(const row of $('#details tbody tr').toArray()){
    const reading=$(row).find('td').first().text();
    assert.ok(reading.split(/\s+/).length>=25,slug+' detail needs context: '+reading);
    assert.match(reading,/[.!?] .+[.!?]$/,slug);
  }
  assert.equal($('#waking-life h3').length,3);
  assert.equal($('#questions + #related').length,1);
  assert.equal(new Set($('.flight-scenes > div').toArray().map(el=>el.attribs.id)).size,6);
  assert.equal($('.scene-number').text(),'010203040506');
  const prose=$('article p, #details tbody td').toArray().map(el=>$(el).text()).join(' ');
  assert.ok(prose.trim().split(/\s+/).length>=1200);
});

test('previously published featured anchors are preserved',()=>{
  for(const [slug,anchors] of Object.entries({
    water:['looking-at-calm-water','waves-or-rising-water','swimming-or-crossing'],
    teeth:['loose-or-missing-teeth','a-chipped-or-broken-tooth','teeth-growing-back'],
    snake:['seeing-a-snake-nearby','being-chased-or-bitten-by-a-snake','watching-a-snake-shed-its-skin']
  })){
    const $=render(slug);
    for(const id of anchors)assert.equal($('#'+id).length,1);
  }
});
