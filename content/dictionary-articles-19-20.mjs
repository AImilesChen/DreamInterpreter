import {parseEditorialArticles} from './parse-editorial-dictionary-articles.mjs';
import birdsA from './dictionary-articles-19a.mjs';
import birdsB from './dictionary-articles-19b.mjs';
import birdsC from './dictionary-articles-19c.mjs';
import birdsD from './dictionary-articles-19d.mjs';
import birdsE from './dictionary-articles-19e.mjs';
import waterA from './dictionary-articles-20a.mjs';
import waterB from './dictionary-articles-20b.mjs';
import waterC from './dictionary-articles-20c.mjs';
import waterD from './dictionary-articles-20d.mjs';
import waterE from './dictionary-articles-20e.mjs';

export const birdAndAquaticArticles = Object.fromEntries([
  birdsA, birdsB, birdsC, birdsD, birdsE,
  waterA, waterB, waterC, waterD, waterE,
].flatMap(parseEditorialArticles));
