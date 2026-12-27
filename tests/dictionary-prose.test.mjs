import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {entries} from '../backend/dictionary.mjs';
import {sourceFor} from '../scripts/locales/catalog.mjs';
import {chineseDictionary} from '../content/zh/dictionary.mjs';

const catalogs = {
  en: Object.fromEntries(entries.map(entry => [entry.slug, sourceFor(entry)])),
  zh: chineseDictionary
};
for (const locale of ['es', 'de', 'pt', 'fr', 'ja']) {
  catalogs[locale] = JSON.parse(readFileSync(new URL('../content/' + locale + '/dictionary.json', import.meta.url), 'utf8'));
}

for (const [locale, catalog] of Object.entries(catalogs)) {
  test('Dictionary prose and questions are complete in ' + locale, () => {
    assert.equal(Object.keys(catalog).length, entries.length);
    const paragraphs = new Map();
    for (const {slug} of entries) {
      const article = catalog[slug];
      const id = locale + '/' + slug;
      assert.ok(article?.lead && article.life && article.scenes.length && article.faq.length, id);
      const fields = ['lead', 'focus', 'overview', 'scenes', 'details', 'context', 'life', 'faq'];
      for (const field of fields) {
        for (const text of [article[field] ?? []].flat(Infinity)) {
          const key = id + '.' + field;
          assert.ok(typeof text === 'string' && text.trim(), key);
          assert.doesNotMatch(text, /^[、，。,.]|[，、,;；:]$|[。！？][、，]|[、，]{2}|\uFFFD/u, key);
          if (locale === 'zh') assert.doesNotMatch(text, /部分部分|角色角色|接受接受|被迫被迫|之间之间|封面设计/u, key);
          if (locale === 'es') assert.doesNotMatch(text, /\b(?:se se|usted)\b/i, key);
          if (locale === 'fr') assert.doesNotMatch(text, /\bphysique physique\b/i, key);
          if (text.length < 70) continue;
          const normalized = text.trim().replace(/\s+/gu, ' ');
          assert.ok(!paragraphs.has(normalized), key + ' repeats ' + paragraphs.get(normalized));
          paragraphs.set(normalized, key);
        }
      }
      for (const [question] of article.faq) assert.match(question, /[?？]$/u, id + ' FAQ');
      for (const [, , question] of article.details ?? []) assert.match(question, /[?？]$/u, id + ' detail');
    }
  });
}

test('Context-sensitive translations distinguish natural features from unrelated objects', () => {
  const words = {
    zh: ['路肩', '树杈', '水痕', '缓水'],
    es: ['arcén', 'rama', 'estela', 'remanso'],
    de: ['Seitenstreifen', 'Astgabel', 'Kielwasser', 'Stromschnelle'],
    pt: ['acostamento', 'galho', 'espuma', 'remanso'],
    fr: ['accotement', 'branches', 'sillage', 'eau calme'],
    ja: ['路肩', '枝', '航跡', '流れ']
  };
  const crossroads = {zh: '岔路口', es: 'bifurcación', de: 'Weggabelung', pt: 'bifurcação', fr: 'chemin', ja: '道'};
  for (const [locale, expected] of Object.entries(words)) {
    const {road, koala, ship, salmon} = catalogs[locale];
    assert.ok(catalogs[locale].fork.faq[0][0].includes(crossroads[locale]), locale + ' road fork');
    const labels = [road.details[1][0], koala.details[0][0], ship.details[3][0], salmon.details[3][0]];
    labels.forEach((label, i) => assert.ok(label.includes(expected[i]), locale + ' ' + label));
  }
});
