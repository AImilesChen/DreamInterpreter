import {bySlug} from '../backend/dictionary.mjs';
import {expandedDictionaryArticle} from './expanded-dictionary-article.mjs';
import clothingA from './dictionary-articles-15a.mjs';
import clothingB from './dictionary-articles-15b.mjs';
import clothingC from './dictionary-articles-15c.mjs';
import clothingD from './dictionary-articles-15d.mjs';
import clothingE from './dictionary-articles-15e.mjs';
import foodA from './dictionary-articles-16a.mjs';
import foodB from './dictionary-articles-16b.mjs';
import foodC from './dictionary-articles-16c.mjs';
import foodD from './dictionary-articles-16d.mjs';
import foodE from './dictionary-articles-16e.mjs';
import context from './dictionary-clothing-food-context.mjs';

const sections = [
  ['+', 6, 2], // Title and interpretation.
  ['*', 4, 3], // Detail, possible reading, and question.
  ['>', 3, 2], // Waking-life situation and next action.
  ['?', 4, 2], // Frequently asked question and answer.
];
const singularSubjects = new Set([
  'ring','crown','scarf','shirt','bracelet','coat','dress','uniform','belt','hat','jacket','mask',
  'necklace','skirt','swimsuit','veil','wedding-dress','apple','banana','egg','lemon','orange',
  'sandwich','strawberry','watermelon',
]);
const sectionKeys = {'+':'S','*':'D','>':'L'};

function parseArticles(source) {
  return source.trim().split(/^# /m).filter(Boolean).map(block => {
    const [header, ...body] = block.trim().split('\n');
    const fields = header.split('|');
    const [slug, coverAlt, intro, firstReading, secondReading, action, links] = fields;
    const entry = bySlug.get(slug);
    if (fields.length !== 7 || fields.some(field => !field) || !entry) {
      throw new Error('Invalid article heading for ' + slug);
    }
    const extra = context.get(slug);
    const [scenarios, details, life, faq] = sections.map(([marker, count, width]) => {
      const rows = body.filter(line => line.startsWith(marker + ' ')).map(line => line.slice(2).split('|'));
      if (rows.length !== count || rows.some(row => row.length !== width || row.some(cell => !cell))) {
        throw new Error('Invalid section ' + marker + ' for ' + slug);
      }
      const prefix = sectionKeys[marker];
      return rows.map(([label, text, ...rest], index)=>{
        const addition = prefix && extra?.get(prefix + (index + 1));
        return [label, addition ? text + ' ' + addition : text, ...rest];
      });
    });
    const title = entry.title.toLowerCase();
    const article = /^[aeiou]/.test(title) && slug!=='uniform' ? 'an ' : 'a ';
    const subject = singularSubjects.has(slug) ? article + title : title;
    const seoDescription = intro.length >= 103 && intro.length <= 172
      ? intro
      : 'Explore six ' + title + ' dream scenarios, including ' + scenarios[0][0].toLowerCase() +
        '. Consider your feelings and how the details connect to daily life.';
    return [slug, expandedDictionaryArticle(entry, {
      coverAlt, intro, seoDescription, action,
      lead:entry.question, hint:entry.question,
      heading:'Six dreams about ' + subject,
      overview:['What does it mean to dream about ' + subject + '?', firstReading, secondReading],
      scenarios,
      details:['Details that change the reading', ...details],
      life:['Connections to waking life', ...life],
      faq,
      related:links.split(' ').filter(link => bySlug.has(link)),
    }, {includeDictionaryText:false})];
  });
}

export const clothingAndFoodArticles = Object.fromEntries([
  clothingA, clothingB, clothingC, clothingD, clothingE,
  foodA, foodB, foodC, foodD, foodE,
].flatMap(parseArticles));
