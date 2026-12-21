import {parseEditorialArticles} from './parse-editorial-dictionary-articles.mjs';
import smallA from './dictionary-articles-21a.mjs';
import smallB from './dictionary-articles-21b.mjs';
import smallC from './dictionary-articles-21c.mjs';
import smallD from './dictionary-articles-21d.mjs';
import smallE from './dictionary-articles-21e.mjs';
import fantasyA from './dictionary-articles-22a.mjs';
import fantasyB from './dictionary-articles-22b.mjs';
import fantasyC from './dictionary-articles-22c.mjs';
import fantasyD from './dictionary-articles-22d.mjs';
import fantasyE from './dictionary-articles-22e.mjs';

export const smallCreaturesAndFantasyArticles = Object.fromEntries([
  smallA, smallB, smallC, smallD, smallE,
  fantasyA, fantasyB, fantasyC, fantasyD, fantasyE,
].flatMap(parseEditorialArticles));
