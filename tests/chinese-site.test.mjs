import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from 'cheerio';
import {directory,bySlug} from '../backend/dictionary.mjs';
import {chineseDictionary as chineseSymbols} from '../content/zh/dictionary.mjs';
import {symbolCoverAlts} from '../content/zh/symbol-covers.mjs';
import {chineseTerms} from '../cloudflare/reading-zh.mjs';
import {chineseIndexPages,chineseMetadata,hasChinesePage,languageAlternates,localizedPage} from '../lib/chinese-site.mjs';
import {basePath,isSharedDreamPath,localePath} from '../public/frontend/locale.js';
import {lookupChinese} from '../public/frontend/symbol-search.js';

test('Chinese search understands full dream queries and both writing systems',()=>{
  for(const [query,slug] of [['蛇','snake'],['梦见自己掉牙','teeth'],['夢見牙齒掉了','teeth'],
    ['梦见前男友','former-partner'],['昨晚梦见以前住过的房子','childhood-home'],['water','water']]){
    assert.equal(lookupChinese(directory,query)[0]?.slug,slug,query);
  }
  assert.equal(directory.filter(entry=>entry.zh).length,503);
});

test('Locale paths preserve edition, safe return destinations and shared endpoints',()=>{
  assert.equal(localePath('/?view=cookies','zh'),'/zh?view=cookies');
  assert.equal(localePath('/#interpret','zh'),'/zh#interpret');
  assert.equal(basePath('/zh?view=cookies'),'/?view=cookies');
  assert.equal(localePath('/zh/account?view=billing','en'),'/account?view=billing');
  assert.equal(localePath('/zhuang','zh'),'/zh/zhuang');
  for(const path of ['/api/interpretations','/ui/content.js','/admin/seo','//example.invalid/','https://example.invalid/']){
    assert.equal(localePath(path,'zh'),path);
  }
});

test('Only localized public pages advertise language alternates',()=>{
  assert.ok(!chineseIndexPages.includes('/account'));
  for(const path of chineseIndexPages){
    assert.ok(hasChinesePage(path));
    assert.match(chineseMetadata(path).title,/\p{Script=Han}/u);
    assert.equal(languageAlternates(path)['zh-Hans'],'https://dreaminterpretation.online'+localePath(path,'zh'));
  }
  assert.equal(languageAlternates('/dream-dictionary/not-a-symbol'),undefined);
  assert.equal(chineseIndexPages.filter(path=>path.startsWith('/dream-dictionary/')).length,503);
  assert.equal(Object.keys(chineseSymbols).length,directory.length);
});

test('Shared dreams retain Chinese navigation without becoming SEO alternates',()=>{
  const path='/dreams/00000000-0000-4000-8000-000000000001';
  assert.ok(isSharedDreamPath(path));
  assert.ok(hasChinesePage(path));
  assert.equal(languageAlternates(path),undefined);
  assert.equal(localePath(path+'?from=map','zh'),'/zh'+path+'?from=map');
  assert.equal(hasChinesePage('/dreams/unknown'),false);
});

test('Chinese symbol markup keeps the actual illustration and its responsive source',()=>{
  const path='/dream-dictionary/forest';
  const template='<main><div class="flight-hero"><img fetchpriority="high" src="/art/forest.webp" srcset="/art/forest-small.webp 320w, /art/forest.webp 410w"></div></main>';
  const $=load(localizedPage(template,{locale:'zh',path,entry:bySlug.get('forest')}));
  assert.equal($('main img').attr('src'),'/art/forest.webp');
  assert.match($('main img').attr('srcset'),/forest-small\.webp/);
});

test('Chinese articles include six fully written scenes and link to published content',()=>{
  for(const [slug,article] of Object.entries(chineseSymbols)){
    const entry=bySlug.get(slug);
    assert.ok(entry,slug);
    for(const link of article.links)assert.ok(bySlug.has(link),slug+' -> '+link);
    const html=localizedPage('<header><a class="brand"></a></header><main></main>',
      {locale:'zh',entry,path:'/dream-dictionary/'+slug});
    const $=load(html);
    assert.equal($('#scenes article').length,6,slug);
    assert.ok(article.scenes.every(([,body])=>body.length>=37));
    assert.equal($('main h1').length,1);
    assert.equal($('main img[fetchpriority="high"]').attr('alt'),symbolCoverAlts[slug],slug);
    assert.equal($('.language-picker [lang="en"]').attr('href'),'/dream-dictionary/'+slug);
    for(const element of $('main a[href*="/dream-dictionary/"]')) {
      const path=$(element).attr('href');
      const id=path.split('/').at(-1);
      assert.ok(bySlug.has(id),path);
      assert.equal(path.startsWith('/zh/'),Object.hasOwn(chineseSymbols,id),path);
    }
  }
});

import {symbolNames} from '../public/frontend/chinese-symbols.js';
import {chineseMentions} from '../public/frontend/symbol-search.js';
import {monthlyReview} from '../cloudflare/journal.mjs';
import {readingSymbols} from '../cloudflare/reading-context.mjs';
import {readFileSync} from 'node:fs';
import {reports} from '../content/dream-reports.mjs';
import {chineseArtStories} from '../content/zh/art.mjs';
import {articles} from '../content/dictionary-articles.mjs';
import sharp from 'sharp';

test('Gallery and supplementary stories have complete Chinese text and reciprocal dictionary links',()=>{
  const {images}=JSON.parse(readFileSync(new URL('../generated/design.json',import.meta.url),'utf8')).screens.story;
  assert.deepEqual(Object.keys(chineseArtStories).sort(),Object.keys(reports).sort());
  for(const [id,story] of Object.entries(chineseArtStories)){
    const path='/dream-art/'+id;
    assert.ok(chineseIndexPages.includes(path),id);
    assert.equal(story.story.length,reports[id].story.length,id);
    assert.equal(story.reading.filter(([title])=>title).length,4,id);
    for(const value of [story.title,story.description,story.alt,story.topic,...story.story,...story.reading.map(([,text])=>text)]){
      assert.match(value,/\p{Script=Han}/u,id);
      assert.doesNotMatch(value,/[a-z]{3}|英文版|�/i,id);
    }
    const slug=images[id].symbol;
    const $=load(localizedPage('<main></main>',{locale:'zh',entry:bySlug.get(slug),path:'/dream-dictionary/'+slug}));
    assert.equal($('#dreams a[href="/zh'+path+'"] h3').text(),story.title,id);
  }
});

test('Replacement covers have matching Chinese and English entries and two square WebP sizes',async()=>{
  const covers=JSON.parse(readFileSync(new URL('../docs/zh-dictionary-prompts.json',import.meta.url),'utf8'));
  assert.equal(Object.keys(covers).length,16);
  for(const slug of Object.keys(covers)){
    assert.ok(articles.get(slug).coverAlt,slug);
    assert.equal(chineseSymbols[slug].coverAlt,symbolCoverAlts[slug],slug);
    for(const side of [896,480]){
      const file=slug+(side===480?'-480':'')+'.webp';
      const image=await sharp(readFileSync(new URL('../public/dictionary-symbols/hero/'+file,import.meta.url))).metadata();
      assert.deepEqual([image.width,image.height,image.format],[side,side,'webp'],file);
    }
  }
});

test('Every Simplified Chinese catalog label resolves to its own entry and agrees with the article',()=>{
  assert.equal(Object.keys(symbolNames).length,directory.length);
  assert.equal(new Set(Object.values(symbolNames)).size,directory.length);
  for(const {slug} of directory){
    const name=symbolNames[slug];
    assert.match(name,/^\p{Script=Han}+$/u,slug);
    assert.equal(lookupChinese(directory,'梦见'+name+'是什么意思？')[0]?.slug,slug,name);
    if(chineseSymbols[slug])assert.equal(chineseSymbols[slug].name,name);
  }
  for(const [query,slug] of [['白鸽','dove'],['鸽子','pigeon'],['野牛','buffalo'],['貓頭鷹','owl'],
    ['梦见猫','cat'],['梦见掉了好多牙','teeth'],['梦见蛇缠身','snake'],['夢見老房子','house'],
    ['梦到和前女友复合','former-partner'],['梦见大熊猫','panda'],['梦到水母','jellyfish'],
    ['夢見火車站','railway-station'],['梦见老家','childhood-home'],['dream about a train','train']]){
    assert.equal(lookupChinese(directory,query)[0]?.slug,slug,query);
  }
  for(const [query,slug] of [['梦见从高处掉下来','falling'],['梦见自己会飞','flying'],['梦见老公出轨','partner-cheating']]){
    const result=lookupChinese(directory,query)[0];
    assert.equal(result?.path,'/dream-scenarios/'+slug);
    assert.ok(hasChinesePage(result.path));
  }
});

test('Chinese hero descriptions cover every entry, including shared illustrations',()=>{
  assert.equal(Object.keys(symbolCoverAlts).length,directory.length);
  for(const {slug} of directory){
    assert.match(symbolCoverAlts[slug],/\p{Script=Han}{5}/u,slug);
    assert.doesNotMatch(symbolCoverAlts[slug],/[a-zA-Z�]|主题图|暂无|待翻译/u,slug);
  }
  assert.match(symbolCoverAlts.anchor,/船锚/);
  assert.match(symbolCoverAlts.alien,/外星人/);
  assert.match(symbolCoverAlts.cricket,/蟋蟀/);
  assert.match(symbolCoverAlts.apartment,/公寓楼/);
});

test('Every Chinese narrative alias is unambiguous and resolves consistently across surfaces',()=>{
  const owners=new Map();
  for(const {slug} of directory){
    for(const alias of chineseTerms[slug].split(' ')){
      assert.match(alias,/^\p{Script=Han}+$/u,slug);
      assert.ok(!owners.has(alias)||owners.get(alias)===slug,alias);
      owners.set(alias,slug);
      assert.deepEqual(chineseMentions(directory,alias).map(hit=>hit.slug),[slug],alias);
      assert.equal(lookupChinese(directory,alias)[0]?.slug,slug,alias);
    }
  }
  for(const [query,slug] of [['第一次約會','first-date'],['婚戒','ring'],['同学聚会','party'],
    ['我生了一个女儿','childbirth'],['夢見生了個寶寶','childbirth'],['蛐蛐','cricket'],
    ['荷蘭豬','guinea-pig'],['鼻涕虫','slug'],['逆戟鯨','orca'],['腕表','watch'],
    ['梦到前男友向我求婚','proposal'],['梦到我穿婚纱','wedding-dress']]){
    assert.equal(lookupChinese(directory,query)[0]?.slug,slug,query);
    for(const hits of [chineseMentions(directory,query),readingSymbols(query)]){
      assert.ok(hits.some(hit=>hit.slug===slug),query);
    }
  }
});

test('Compound Chinese symbols and journal pairs are independent of display name order',()=>{
  const text='在火车站看见猫头鹰，回家又看见猫。';
  for(const hits of [chineseMentions(directory,text),readingSymbols(text)]){
    assert.deepEqual(hits.map(e=>e.slug).sort(),['cat','owl','railway-station']);
  }
  const row={description:'梦见白鸽和海豹',date:'2026-01-05',id:'a'};
  const report=monthlyReview([row,{...row,id:'b'}],'2026-01',[{...row,id:'c'}]);
  for(const pair of [report.patterns[0],report.recurring[0]]){
    assert.deepEqual(pair.slugs.map(s=>symbolNames[s]),['白鸽','海豹']);
    assert.deepEqual(pair.names,['Dove','Seal']);
  }
});

test('Sample report and support screen are translated without changing form payloads',()=>{
  const {screens}=JSON.parse(readFileSync(new URL('../generated/design.json',import.meta.url),'utf8'));
  const report=load(localizedPage(screens.result.html,{locale:'zh',path:'/dream-interpretation'}));
  assert.match(report('main').text(),/站台号/);
  assert.doesNotMatch(report('main').text(),/[A-Za-z]{3,}/);
  const contact=load(localizedPage(screens.contact.html,{locale:'zh',path:'/contact'}));
  assert.deepEqual(contact('select option').map((_,e)=>contact(e).attr('value')).get(),
    ['Account or billing','Privacy request','Something else']);
  assert.equal(contact('select option').eq(1).text(),'隐私请求');
});
