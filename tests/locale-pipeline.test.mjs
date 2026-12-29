import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog,zh,snapshot,sourceFor,cacheFile,localeConfig} from '../scripts/locales/catalog.mjs';
import {chineseDictionary as all} from '../content/zh/dictionary.mjs';
import {errors,polish} from '../scripts/locales/quality.mjs';
import {entries} from '../backend/dictionary.mjs';
import {load} from 'cheerio';
import {localizedPage} from '../lib/chinese-site.mjs';
import {translate} from '../public/frontend/zh.js';
import {locales,localeCodes,localePath} from '../public/frontend/locale.js';

test('The language picker pairs each locale with a distinct decorative flag and keeps its route',()=>{
  const header='<header><a class="brand" href="/">Dream Interpreter</a><details id="menu"></details></header>';
  for(const locale of localeCodes){
    const $=load(localizedPage(header,{locale,path:'/dream-art',query:{tab:'mine'}}));
    const picker=$('.language-picker');
    const icons=new Set();
    assert.equal(picker.attr('name'),$('#menu').attr('name'));
    assert.equal(picker.find('summary').text(),locales[locale].short);
    assert.equal(picker.find('a[aria-current]').attr('lang'),locales[locale].lang);
    for(const code of localeCodes){
      const link=picker.find(`a[lang="${locales[code].lang}"]`);
      const icon=link.find('svg.language-flag[aria-hidden=true]');
      assert.equal(icon.length,1,code);
      assert.equal(link.text(),locales[code].name);
      assert.equal(link.attr('href'),localePath('/dream-art',code)+'?tab=mine');
      if(code===locale)assert.equal(icon.html(),picker.find('summary svg').html());
      icons.add(icon.html());
    }
    assert.equal(icons.size,localeCodes.length);
  }
});

test('Dictionary batches skip reviewed articles and have portable source fingerprints',()=>{
  const {sources,jobs}=catalog();
  assert.equal(Object.keys(sources).length,452);
  assert.equal(Object.keys(zh.reviewed).length,51);
  for(const [id,entry] of Object.entries(zh.reviewed)){
    assert.equal(all[id],entry);
    assert.ok(!sources[id]);
  }
  const lock=snapshot(zh,'hy15-q4-v1',jobs);
  assert.equal(lock.available.size,jobs.length);
  assert.deepEqual(lock.fields,lock.prior.fields);
  assert.equal(snapshot(zh,'other-model',jobs).available.size,0);
  assert.equal(snapshot(zh,'hy15-q4-v1',[{...jobs[0],key:'changed'}]).available.size,0);
  assert.equal(new Set(jobs.map(j=>j.key)).size,jobs.length);
  assert.throws(()=>localeConfig('../outside'));
  assert.throws(()=>cacheFile(zh,'../outside'));
  for(const e of entries){
    if(!zh.reviewed[e.slug])assert.equal(sourceFor(e).scenes.length,6,e.slug);
    assert.equal(all[e.slug].scenes.length,6,e.slug);
  }
});

test('All Chinese articles have inbound links, distinct scenarios and complete FAQ',()=>{
  const inbound=new Set();
  for(const [slug,a] of Object.entries(all)){
    assert.equal(a.name,zh.names[slug]);
    assert.ok(a.faq.length>=2 && a.faq.every(([q,answer])=>q&&answer),slug);
    assert.equal(new Set(a.scenes.map(s=>s[0])).size,6,slug);
    assert.equal(new Set(a.scenes.map(s=>s[1])).size,6,slug);
    assert.ok(!a.links.includes(slug),slug);
    for(const id of a.links)inbound.add(id);
    for(const [i,[title,text]] of a.scenes.entries()){
      assert.doesNotMatch(title+text,/[A-Za-z\uFFFD]|清醒的生活|醒醒状态|翻译结果/,slug+'.'+i);
    }
  }
  assert.deepEqual(inbound,new Set(Object.keys(all)));
  assert.match(all.tulip.details[0][0],/种球/);
  assert.match(all.rope.details[1][1],/绳子/);
});

test('Local checks flag broken output and apply sense-specific vocabulary',()=>{
  assert.ok(errors('Here is the translation','item.scenes.0.1','text').length);
  assert.ok(errors('缺少内容，','item.lead','text').length);
  assert.ok(errors('太短了。','item.scenes.0.1','text').length);
  assert.equal(polish('棒球棒','bat.lead','a bat'),'蝙蝠');
  assert.equal(polish('棒球棒','stadium.lead','a bat'),'棒球棒');
});

test('Chinese plan selector preserves billing targets and localized links',()=>{
  const html='<main><h1>Membership plans</h1><p>No subscription</p><a href="/terms#s4">Cancellations and refunds</a><button data-target="annual">Try free for 7 days</button></main>';
  const $=load(localizedPage(html,{locale:'zh',path:'/subscription'}));
  assert.equal($('h1').text(),'会员方案');
  assert.equal($('button[data-target=annual]').text(),'免费试用 7 天');
  assert.equal($('a').attr('href'),'/zh/terms#s4');
  assert.equal(translate('Continue with monthly','zh'),'选择月付');
  assert.equal(translate('Continue with monthly','en'),'Continue with monthly');
});

test('Pricing follows Dictionary in both menus and matches the localized footer',()=>{
  const labels={en:'Pricing',zh:'价格',de:'Preise',fr:'Tarifs',es:'Precios',pt:'Preços',ja:'料金'};
  const dictionary='<a data-target="dictionary" href="/dream-dictionary">Dictionary</a>';
  const html='<header><a class="brand" href="/">Dream Interpreter</a><nav>'+dictionary+'</nav>'+
    '<details id="menu"><summary>Menu</summary><div>'+dictionary+'<a data-target="signin">Account</a></div></details></header>'+
    '<main><h1>Membership</h1></main><footer><a data-target="plans" href="/subscription">Membership</a></footer>';
  for(const locale of localeCodes){
    for(const [path,pricing] of [['/',false],['/subscription',true],['/subscription',false]]){
      const $=load(localizedPage(pricing?html.replace('</main>','<div class="tiers"></div></main>'):html,{locale,path}));
      for(const container of ['header nav','header #menu','footer']){
        const link=$(container).find('[data-target=plans]');
        assert.equal(link.length,1);
        assert.equal(link.text(),labels[locale]);
        assert.equal(link.attr('href'),localePath('/subscription',locale));
        if(container==='footer')continue;
        assert.equal(link.prev().attr('data-target'),'dictionary');
        assert.equal(link.hasClass('current'),pricing);
        assert.equal(link.attr('aria-current'),pricing?'page':undefined);
      }
      assert.equal($('#menu [data-target=plans]').next().attr('data-target'),'signin');
    }
  }
});
