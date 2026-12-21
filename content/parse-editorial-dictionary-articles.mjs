import {bySlug} from '../backend/dictionary.mjs';
import {expandedDictionaryArticle} from './expanded-dictionary-article.mjs';
const sections = [
  ['+', 6, 2],
  ['*', 4, 3],
  ['>', 3, 2],
  ['?', 4, 2],
];
const takesAn = new Set(['alpaca', 'elephant', 'eagle', 'owl', 'ostrich', 'octopus', 'eel', 'orca', 'ant', 'iguana', 'angel', 'alien']);
const uncountable = new Set(['sheep', 'buffalo', 'time-travel']);

export function parseEditorialArticles(source) {
  return source.trim().split(/^# /m).filter(Boolean).map(block => {
    const [header, ...body] = block.trim().split('\n');
    const fields = header.split('|');
    const [slug, coverAlt, intro, firstReading, secondReading, action, links] = fields;
    const entry = bySlug.get(slug);
    if (!entry || fields.length !== 7 || fields.some(field => !field)) {
      throw new Error('Invalid editorial article heading for ' + slug);
    }
    const [scenarios, details, life, faq] = sections.map(([marker, count, width]) => {
      const rows = body.filter(line => line.startsWith(marker + ' ')).map(line => line.slice(2).split('|'));
      if (rows.length !== count || rows.some(row => row.length !== width || row.some(cell => !cell))) {
        throw new Error('Invalid editorial article section ' + marker + ' for ' + slug);
      }
      return rows;
    });

    const title = entry.title.toLowerCase();
    const subject = uncountable.has(slug) ? title : (takesAn.has(slug) ? 'an ' : 'a ') + title;
    const related = links.split(' ');
    if (related.includes(slug) || related.some(link => !bySlug.has(link))) {
      throw new Error('Invalid related symbol for ' + slug);
    }
    return [slug, expandedDictionaryArticle(entry, {
      coverAlt, intro, seoDescription: intro, action,
      lead: entry.question, hint: entry.question,
      heading: 'Six dreams about ' + subject,
      overview: ['What does it mean to dream about ' + subject + '?', firstReading, secondReading],
      scenarios,
      details: ['Details that change the reading', ...details],
      life: ['Connections to waking life', ...life],
      faq, related,
    }, {includeDictionaryText:false})];
  });
}
