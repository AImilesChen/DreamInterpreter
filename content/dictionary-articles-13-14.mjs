import {bySlug} from '../backend/dictionary.mjs';
import {expandedDictionaryArticle} from './expanded-dictionary-article.mjs';
import objectsA from './dictionary-articles-13a.mjs';
import objectsB from './dictionary-articles-13b.mjs';
import objectsC from './dictionary-articles-13c.mjs';
import objectsD from './dictionary-articles-13d.mjs';
import placesA from './dictionary-articles-14a.mjs';
import placesB from './dictionary-articles-14b.mjs';
import placesC from './dictionary-articles-14c.mjs';
import placesD from './dictionary-articles-14d.mjs';
import context from './dictionary-objects-places-context.mjs';
import detailNotes from './dictionary-objects-places-detail-notes.mjs';

const related = new Map(`table chair plate restaurant office
bed pillow bedroom hotel sofa
bowl plate spoon cup sink
box suitcase warehouse closet drawer
plate table bowl fork restaurant
spoon bowl cup fork kitchen
chair table sofa office school
cup bottle bowl cafe spoon
fork plate knife spoon restaurant
ladder stairs tower barn roof
sink bathtub washing-machine kitchen bucket
sofa chair bed living-room pillow
anchor ship boat harbor rope
bathtub sink toilet bathroom water
bottle cup bowl bucket refrigerator
broom bucket sink warehouse kitchen
bucket bowl bottle sink water
hammer ladder rope factory warehouse
knife fork spoon plate table
oven refrigerator kitchen restaurant plate
pillow bed bedroom sofa hotel
refrigerator oven kitchen supermarket bottle
rope anchor ladder ship bridge
toilet bathroom sink bathtub door
washing-machine sink bathtub refrigerator bucket
office boss colleague factory school
school teacher classmate exam library
hospital nurse doctor bed elevator
museum library school cathedral theater
stadium theater competition crowd performance
airport airplane passport suitcase railway-station
barn farm horse ladder warehouse
cafe cup restaurant table stranger
church cathedral temple wedding grandmother
library school museum book teacher
cathedral church temple tower bell
factory office laboratory warehouse truck
hotel bed suitcase airport elevator
laboratory hospital factory school museum
mall supermarket restaurant office cafe
palace castle tower bride groom
prison police-officer wall gate door
restaurant cafe plate fork table
supermarket mall refrigerator plate bottle
temple church cathedral garden priest
theater stadium performance concert celebrity
tower ladder stairs cathedral mountain
warehouse factory box truck barn`.split('\n').map(line => {
  const [slug, ...links] = line.split(' ');
  return [slug, links.filter(link => bySlug.has(link))];
}));

function parseArticles(source) {
  return source.trim().split(/^# /m).filter(Boolean).map(block => {
    const [header, ...body] = block.trim().split('\n');
    const [slug, coverAlt, intro, overview, action] = header.split('|');
    const entry = bySlug.get(slug);
    const read = mark => body
      .filter(line => line.startsWith(mark + ' '))
      .map(line => line.slice(2).split('|'));
    const {overview: contrast, scenarioQuestions} = context.get(slug);
    const scenes = read('+');
    const details = read('*');
    const life = read('>');
    const notes = detailNotes.get(slug);
    const faq = read('?');
    if (!entry || !coverAlt || !intro || !overview || !action ||
        scenes.length !== 6 || details.length !== 4 || life.length !== 3 || faq.length !== 4 ||
        [...scenes, ...life, ...faq].some(row => row.length !== 2 || row.some(value => !value)) ||
        details.some(row => row.length !== 3 || row.some(value => !value))) {
      throw new Error('Invalid dictionary article for ' + slug);
    }
    const title = entry.title.toLowerCase();
    const subject = (/^[aeiou]/.test(title) ? 'an ' : 'a ') + title;
    const scenarios = scenes.map(([label, interpretation], index) => {
      const question = scenarioQuestions.get(index + 1);
      return [label, question ? interpretation + ' ' + question : interpretation];
    });
    const seoDescription = intro.length >= 103 && intro.length <= 172
      ? intro
      : 'Explore six ' + title + ' dream scenarios, including ' + scenarios[0][0].toLowerCase() +
        '. Compare emotional cues and everyday situations.';
    const content = {
      coverAlt, intro, seoDescription, action,
      lead: entry.question,
      hint: entry.question,
      heading: 'Six dreams about ' + subject,
      overview: ['What does it mean to dream about ' + subject + '?', overview, contrast],
      scenarios,
      details: ['Details that change the reading', ...details.map(([label, text, prompt], index) =>
        [label, text + ' ' + notes.details[index], prompt])],
      life: ['Connections to waking life', ...life.map(([label, text], index) =>
        [label, text + ' ' + notes.life[index]])],
      faq,
      related: related.get(slug),
    };
    return [slug, expandedDictionaryArticle(entry, content, {includeDictionaryText:false})];
  });
}

export const objectsAndPlacesArticles = Object.fromEntries([
  objectsA, objectsB, objectsC, objectsD, placesA, placesB, placesC, placesD,
].flatMap(parseArticles));
