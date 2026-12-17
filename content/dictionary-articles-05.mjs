import {bySlug} from '../backend/dictionary.mjs';
import {expandedDictionaryArticle} from './expanded-dictionary-article.mjs';
import {keepsakes} from './dictionary-articles-05a.mjs';
import {everydayTools} from './dictionary-articles-05b.mjs';
import {personalEffects} from './dictionary-articles-05c.mjs';

export const personalBelongingsArticles = Object.fromEntries(
  Object.entries({...keepsakes,...everydayTools,...personalEffects}).map(([slug,article])=>
    [slug,expandedDictionaryArticle(bySlug.get(slug),article)]
  )
);
