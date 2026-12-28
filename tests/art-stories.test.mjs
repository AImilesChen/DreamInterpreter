import {test} from 'node:test';
import assert from 'node:assert/strict';
import {load} from 'cheerio';
import design from '../generated/design.json' with {type:'json'};
import {reports} from '../content/dream-reports.mjs';
import {readings} from '../content/art-readings/index.mjs';
import {artSchema,findStory,storyEdition,storyPage,storyRoute} from '../lib/art-story.mjs';
import {catalogSites} from '../lib/locale-sites.mjs';
import {locales,localePath} from '../public/frontend/locale.js';
import {origin} from '../lib/routes.mjs';
import {bySlug} from '../backend/dictionary.mjs';

const images=design.screens.story.images;
const ids=Object.keys(reports);
for(const [locale,{lang}] of Object.entries(locales)){
  test('Illustrated readings, metadata and navigation in '+lang,()=>{
    assert.deepEqual(Object.keys(readings[locale]).sort(),[...ids].sort());
    const titles=new Set(),hooks=new Set(),questions=new Set(),paragraphs=new Map();
    for(const id of ids){
      const entry=findStory(id,images);
      const article=storyEdition(entry,locale,catalogSites[locale]?.copy);
      assert.equal(article.story.length,entry.story.length,id);
      assert.ok(article.intro.trim(),id+' missing opening interpretation');
      assert.equal(article.sections.length,4,id);
      for(const text of [article.hook,...article.story,article.intro,...article.sections.flat(),article.question]){
        const key=text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
        assert.ok(key,id+' empty text');
        if(locale==='zh'||locale==='ja')assert.match(text,/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u,id);
        else assert.doesNotMatch(text,/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u,id);
        // Short section titles can legitimately recur across stories.
        if(key.length<24)continue;
        assert.ok(!paragraphs.has(key),id+' repeats a paragraph in '+paragraphs.get(key));
        paragraphs.set(key,id);
      }
      const path='/dream-art/'+id;
      const route=storyRoute(path,article);
      const $=load(storyPage('<main></main>',article,images));
      const [schema,trail]=JSON.parse(artSchema(route,article,images))['@graph'];
      assert.equal(schema.inLanguage,lang);
      assert.equal(schema.url,origin+localePath(path,locale));
      assert.equal(trail.itemListElement.at(-1).item,schema.url);
      assert.equal(schema.name,article.seo);
      assert.equal(schema.description,$('.dream-hook').text());
      assert.equal(schema.headline,$('h1').text());
      assert.ok($('.dream-picture img').attr('alt').length>4,id);
      assert.equal($('.dream-reading>h3+p+p').length,4,id);
      assert.equal($('.dream-reflect p').text(),article.question);
      assert.match(article.question,/[?？]/,id);
      assert.doesNotMatch($('main').text(),/undefined|\$\{|\[object Object\]|<[^>]*>|�/,id);
      assert.ok(bySlug.has(entry.image.symbol),id);
      assert.equal($('.dream-subject').attr('href'),localePath('/dream-dictionary/'+entry.image.symbol,locale));
      assert.ok($('.story-actions .button').attr('href').startsWith(localePath('/',locale)));
      const links=$('.story-more a').toArray();
      assert.equal(links.length,3);
      assert.equal(new Set([id,...article.more.map(item=>item.slug)]).size,4,id);
      links.forEach((link,i)=>{
        const slug=article.more[i].slug;
        assert.equal($(link).attr('href'),localePath('/dream-art/'+slug,locale));
        assert.equal($(link).find('img').attr('src'),images[slug].thumb);
      });
      titles.add(route.title);
      hooks.add(route.description);
      questions.add(article.question);
      if(locale!=='en'){
        const en=storyEdition(entry);
        const originals=new Set([en.alt,en.intro,...en.story,...en.sections.flat(),en.question,en.hook]);
        for(const line of [article.alt,article.intro,...article.story,...article.sections.flat(),article.question,article.hook]){
          assert.ok(line.trim()&&!originals.has(line),id+' '+line);
        }
      }
    }
    for(const set of [titles,hooks,questions])assert.equal(set.size,ids.length);
  });
}
