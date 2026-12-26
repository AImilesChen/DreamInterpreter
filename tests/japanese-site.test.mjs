import jaLabels from '../public/frontend/japanese-copy.js';
import deLabels from '../public/frontend/german-copy.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from 'cheerio';
import design from '../generated/design.json' with {type:'json'};
import {browse,entries,bySlug} from '../backend/dictionary.mjs';
import {basePath,localeForPath,localePath} from '../public/frontend/locale.js';
import {lookupJapanese,jaName,jaInitial,kanaRows,japaneseSlugs} from '../public/frontend/japanese-symbols.js';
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
import {languageOf,japaneseReport} from '../cloudflare/reading-language.mjs';
import articles from '../content/ja/dictionary.json' with {type:'json'};
import editorial from '../content/ja/editorial.json' with {type:'json'};
import extra from '../content/ja/extra.json' with {type:'json'};
import homeCopy from '../content/ja/home.json' with {type:'json'};
import artCopy from '../content/ja/art.json' with {type:'json'};
import themeCopy from '../content/ja/themes.json' with {type:'json'};

test('Japanese translations avoid broken characters and untranslated controls',()=>{
  function check(value){
    if(typeof value==='string')assert.doesNotMatch(value,/\uFFFD|プリムpt|Being chased|\bBilling\b/);
    else if(value && typeof value==='object')Object.values(value).forEach(check);
  }
  check([jaLabels,editorial,extra,homeCopy,artCopy,themeCopy,articles]);
  assert.equal(translate('Being chased','ja'),'追いかけられる夢');
  assert.match(editorial['Do I need to write an image prompt?'],/画像生成用のプロンプト/);
});

test('Japanese copy distinguishes refund requests, renewals, journal entries and usage',()=>{
  assert.match(jaLabels['Ask support to review your latest paid membership. This does not stop automatic renewal.'],/自動更新は停止されません/);
  assert.match(jaLabels['Manage your existing membership from Billing.'],/お支払い/);
  assert.match(jaLabels['Private to your account. Writing here is free and does not send your dream to AI.'],/無料.*AIに送信されることはありません/);
  assert.match(jaLabels['A new interpretation uses one available interpretation when it is ready.'],/完成.*1回減ります/);
});

test('Japanese dictionary keeps ambiguous words in context and identifies the right animal',()=>{
  assert.match(articles.train.details[1][0],/車両/);
  assert.match(articles['wedding-dress'].details[1][0],/ドレスの長い裾/);
  assert.match(articles.whale.faq[1][0],/白いクジラ/);
  assert.match(articles.walrus.faq[1][0],/セイウチ/);
  assert.match(articles.bee.scenes[1][0],/ミツバチの羽音/);
  assert.match(articles.dog.details[3][0],/首輪/);
});

test('Japanese UI covers the shared controls and preserves pricing, consent and privacy',()=>{
  for(const key of Object.keys(deLabels)){
    assert.ok(Object.hasOwn(jaLabels,key)&&jaLabels[key].trim(),key);
  }
  assert.match(translate('Submitting sends your dream to DeepSeek in China. Privacy','ja'),/中国のDeepSeek/);
  assert.match(translate('Try it free. Only you can see your dream unless you share it.','ja'),/自分で公開しない限り/);
  assert.match(translate('7 days free','ja'),/7日間無料/);
  assert.match(translate('30 dream images per month','ja'),/30枚/);
  assert.equal(translate('My reflections','ja'),'私の振り返り');
});

test('Japanese paths share the original app, account, API and assets',()=>{
  assert.equal(formatLocale('ja'),'ja-JP');
  assert.equal(localeForPath('/ja?view=cookies'),'ja');
  assert.equal(localeForPath('/japan'),'en');
  assert.equal(basePath('/ja#interpret'),'/#interpret');
  assert.equal(localePath('/zh/account?view=billing','ja'),'/ja/account?view=billing');
  assert.equal(localePath('/ja/dream-art?tab=mine','zh'),'/zh/dream-art?tab=mine');
  for(const url of ['/api/journal','/ui/app.js','/map/centres.json','//external.com','/admin'])assert.equal(localePath(url,'ja'),url);
  for(const path of chineseIndexPages){
    const a=languageAlternates(path);
    assert.equal(a.ja,'https://dreaminterpretation.online'+localePath(path,'ja'));
    assert.equal(a.en,a['x-default']);
    assert.ok(a['zh-Hans']);
  }
});
test('Japanese screens retain functional filters, CTA and report return parameters',()=>{
  const html=(id,path,query)=>load(localizedPage(design.screens[id].html,{path,locale:'ja',query}));
  const home=html('home','/');
  assert.match(home('h1').first().text(),/AI夢占い/);
  assert.ok(home('[aria-label*="追いかけられる夢"]').length);
  assert.equal(home('[aria-label*="Being chased"]').length,0);
  assert.ok(home('a[href^="/ja/dream-dictionary/railway-station"]').length);
  assert.equal(home('.language-picker [aria-current]').attr('lang'),'ja');
  const art=html('art','/dream-art',{tab:'mine',country:'MX'});
  assert.equal(art('.studio-themes button').first().attr('data-theme'),'All');
  assert.equal(art('.studio-themes button').first().text(),'すべて');
  assert.match(art('.language-picker [lang=en]').attr('href'),/tab=mine&country=MX/);
  for(const key of ['Trial ends','Sign in','Create dream image','Public sharing','My reflections','Community gallery','Review artwork','Reject','Accept','Manage','Country','View plans']){
    assert.notEqual(translate(key,'ja'),key,key);
    assert.doesNotMatch(translate(key,'ja'),/juicio|Compartir|Traum/u);
    assert.equal(translate(key,'en'),key);
  }
});

test('Japanese theme scenes retain the original symbol links within complete Japanese sentences',()=>{
  for(const topic of themes){
    const path='/dream-themes/'+topic.slug;
    const original=themePage(design.screens,topic);
    const $=load(localizedPage(original,{path,locale:'ja'}));
    const links=doc=>doc('.topic-scenes a').map((_,e)=>doc(e).attr('href').split('/').pop()).get().sort();
    assert.deepEqual(links($),links(load(original)),topic.slug);
    assert.equal($('.topic-grid > div').length,6);
    assert.doesNotMatch($('.topic-scenes').text(),/\[|\]|\b(?:you|the|where|dreams|your)\b/i);
  }
});

test('Japanese kana rows partition all entries, including voiced initials and homophones',()=>{
  const rows=new Set();
  for(const key of Object.keys(kanaRows)){
    const first=browse({letter:key},'ja');
    for(let page=1;page<=first.pages;page++){
      const set=browse({letter:key,page:String(page)},'ja');
      for(const entry of set.items){
        assert.equal(jaInitial(entry.slug),key);
        rows.add(entry.slug);
      }
    }
  }
  assert.equal(rows.size,entries.length);
  for(const e of entries)assert.equal(lookupJapanese(entries,jaName(e.slug))[0]?.slug,e.slug);
  for(const [word,slug] of [['へび','snake'],['ﾍﾋﾞ','snake'],['歯が抜ける夢','teeth'],['駅のホーム','railway-station'],['終電','train'],['元カレ','former-partner']])
    assert.equal(lookupJapanese(entries,word)[0]?.slug,slug,word);
  assert.ok(!japaneseSlugs('駅に着いたら雨が降っていました。ありがとう。').includes('ant'));
  const selection=browse({letter:'K'},'ja');
  const $=load(localizedPage(dictionaryPage(design.screens,selection),{path:'/dream-dictionary',locale:'ja',selection}));
  assert.equal($('.letters a').text(),'あ行か行さ行た行な行は行ま行や行ら行わ行');
  assert.match($('#matches').text(),/か行/);
});

test('Every Japanese article has distinct text, matched destinations and a full case study at the station',()=>{
  assert.equal(new Set(Object.values(articles).map(a=>a.lead)).size,entries.length);
  for(const {slug} of entries){
    const {links,...visible}=articles[slug];
    assert.equal(visible.scenes.length,6,slug);
    assert.ok(visible.faq.length>=2&&links.every(id=>bySlug.has(id)),slug);
    for(const text of Object.values(visible).flat(4).filter(Boolean)){
      assert.match(text,/[ぁ-んァ-ヶ一-龯]/u,slug);
      assert.doesNotMatch(text,/[a-zA-Z]{3,}|[а-я]|[\uac00-\ud7ff]/u,slug);
    }
  }
  const entry=bySlug.get('railway-station');
  const $=load(localizedPage(symbolPage(design.screens,entry),{path:'/dream-dictionary/'+entry.slug,locale:'ja',entry}));
  assert.match($('main h1').text(),/駅/);
  assert.ok($('.railway-example h3').length>3);
});
test('Narrative, symbols, report and artwork use a shared language decision',()=>{
  const dream='駅で電車を待っていました。赤い手袋をした女の子が車窓からこちらを見ています。';
  for(const [sentence,code] of [
    [dream,'ja'],['駅','ja'],['歯が抜けた','ja'],['白い犬に追われる夢を見た。','ja'],
    ['東京駅で「Good morning」と言われました。','ja'],['我梦见路边写着「ありがとう」，然后走到火车站。','zh'],
    ['我夢見車站','zh'],['Soñé que estaba en una estación.','es'],['Sonhei que estava na praia.','pt'],
    ['Ich habe von einem Zug geträumt.','de'],['I dreamed about a sign that said さくら.','en'],['꿈에서 친구를 만났어요','auto']
  ]) assert.equal(languageOf(sentence),code,sentence);
  assert.ok(japaneseReport('夢には最近の気持ちが表れているようです。'));
  assert.ok(!japaneseReport('这是中文解读。'));
  assert.match(readingPlan(dream).prompt,/Output language: Japanese/);
  assert.ok(readingSymbols(dream).some(x=>x.slug==='railway-station'));
  assert.match(sourceScene(dream),/red gloves/);
  assert.match(sourceScene('雨の日、駅で青い傘を持っていた。'),/blue umbrella/);
  const quote='赤い手袋をした女の子';
  const scene='A girl wearing red gloves looks through the window of a train at the platform.';
  assert.equal(validatedScene(dream,{quote,scene}),scene);
  assert.equal(validatedScene(dream,{quote,scene:'A family sits on a sofa in a warm living room.'}),undefined);
  assert.ok(artSafety('子どものヌード')?.blocked);
});
test('Japanese paid preview does not expose the ending',()=>{
  const dream='駅で電車を待っていました。';
  const report={title:'駅で',hook:'最近、待つことに疲れていませんか？',meaning:'休む時間が必要かもしれません。',evidence:'電車が来ないのに駅で待ち続けていました。',symbolHeading:'待ち時間',recent:'今は何を待っていますか？',
    situations:[{heading:'予定が決まらない',reading:'待つだけでも疲れるものです。',connection:'最近の決断を振り返りましょう。'}],
    needs:'休む時間も大切です。',clues:[{heading:'電車',reading:'出発時刻は自分で決められません。'}],
    overlooked:'自分のペースで考えたいのかもしれません。',takeaway:'今日は少し散歩をしてみましょう。',questions:['自分で決めたいことはありますか？']};
  const locked=lockedReading(parseReading(JSON.stringify(report),dream,[]));
  assert.ok(locked.previewBlocks.length);
  assert.ok(!JSON.stringify(locked).includes(report.takeaway));
});
