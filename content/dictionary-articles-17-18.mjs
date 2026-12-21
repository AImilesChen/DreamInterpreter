import {parseEditorialArticles} from './parse-editorial-dictionary-articles.mjs';
import domesticA from './dictionary-articles-17a.mjs';
import domesticB from './dictionary-articles-17b.mjs';
import domesticC from './dictionary-articles-17c.mjs';
import domesticD from './dictionary-articles-17d.mjs';
import domesticE from './dictionary-articles-17e.mjs';
import wildA from './dictionary-articles-18a.mjs';
import wildB from './dictionary-articles-18b.mjs';
import wildC from './dictionary-articles-18c.mjs';
import wildD from './dictionary-articles-18d.mjs';
import wildE from './dictionary-articles-18e.mjs';

export const animalArticles = Object.fromEntries([
  domesticA, domesticB, domesticC, domesticD, domesticE,
  wildA, wildB, wildC, wildD, wildE,
].flatMap(parseEditorialArticles));
