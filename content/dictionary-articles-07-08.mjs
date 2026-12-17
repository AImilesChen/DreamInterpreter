import {bySlug} from '../backend/dictionary.mjs';
import {expandedDictionaryArticle} from './expanded-dictionary-article.mjs';
import {earlyPlants} from './dictionary-articles-07a.mjs';
import {gardenPlants} from './dictionary-articles-07b.mjs';
import {otherPlants} from './dictionary-articles-07c.mjs';
import {earlyMovements} from './dictionary-articles-08a.mjs';
import {otherMovements} from './dictionary-articles-08b.mjs';
import {laterMovements} from './dictionary-articles-08c.mjs';

const articles={
  ...earlyPlants,...gardenPlants,...otherPlants,
  ...earlyMovements,...otherMovements,...laterMovements,
};

export const plantAndMovementArticles=Object.fromEntries(
  Object.entries(articles).map(([slug,article])=>
    [slug,expandedDictionaryArticle(bySlug.get(slug),article,{includeDictionaryText:false})]
  )
);
