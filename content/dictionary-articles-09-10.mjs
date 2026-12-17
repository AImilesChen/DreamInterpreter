import {bySlug} from '../backend/dictionary.mjs';
import {expandedDictionaryArticle} from './expanded-dictionary-article.mjs';
import {skyAndLight} from './dictionary-articles-09a.mjs';
import {changingWeather} from './dictionary-articles-09b.mjs';
import {weatherInMotion} from './dictionary-articles-09c.mjs';
import {gatheringsAndBeginnings} from './dictionary-articles-10a.mjs';
import {relationshipsAndOccasions} from './dictionary-articles-10b.mjs';
import {milestonesAndCare} from './dictionary-articles-10c.mjs';

const articles={
  ...skyAndLight,...changingWeather,...weatherInMotion,
  ...gatheringsAndBeginnings,...relationshipsAndOccasions,...milestonesAndCare,
};

export const weatherAndLifeArticles=Object.fromEntries(
  Object.entries(articles).map(([slug,article])=>
    [slug,expandedDictionaryArticle(bySlug.get(slug),article,{includeDictionaryText:false})]
  )
);
