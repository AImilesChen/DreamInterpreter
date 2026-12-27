import {articles} from '../content/dictionary-articles.mjs';
import {chineseDictionary} from '../content/zh/dictionary.mjs';
import {chineseTopics} from '../content/zh/topics.mjs';
import {catalogSites} from './locale-sites.mjs';
import {symbolName} from './dictionary-guide.mjs';
import {translate} from '../public/frontend/zh.js';
import {scenarioByPath,scenarioCover} from './dream-scenarios.mjs';
import {entries} from '../backend/dictionary.mjs';

// Use the same covers as the full articles, including older illustrated stories.
export function coverSources(images){
  const sources={};
  for(const {slug} of entries){
    const article=articles.get(slug);
    const story=article.hero||article.cases[0]?.[0];
    sources[slug]=article.coverAlt?'/dictionary-symbols/hero/'+slug+'-480.webp':images[story]?.thumb;
  }
  for(const scenario of scenarioByPath.values())sources['scene-'+scenario.slug]=scenarioCover(scenario,images).url;
  return sources;
}

export function preview(entry,locale){
  const {slug,category}=entry;
  const site=catalogSites[locale];
  const article=articles.get(slug);
  const text=locale==='en'?article.intro||entry.meaning:locale==='zh'?chineseDictionary[slug].lead:
    site.metadata('/dream-dictionary/'+slug,{entry,preview:true}).description;
  return {
    name:symbolName(locale,slug),
    category:site?site.copy(category):locale==='zh'?translate(category,'zh'):category,
    summary:firstSentence(text),
    image:'/ui/dict/'+slug+'.webp'
  };
}

function firstSentence(text){
  return text.trim().match(/^.+?[。！？]|^.+?[.!?](?=\s|$)/u)?.[0]||text.trim();
}

// Generate a small public file per language. Typed queries stay in the browser.
export function previewCatalog(locale){
  const data=Object.fromEntries(entries.map(e=>[e.slug,preview(e,locale)]));
  if(locale==='zh'){
    for(const {slug} of scenarioByPath.values()){
      const [name,summary]=chineseTopics[slug];
      data['scene-'+slug]={name,category:'梦境场景',summary:firstSentence(summary),image:'/ui/dict/scene-'+slug+'.webp'};
    }
  }
  return data;
}
