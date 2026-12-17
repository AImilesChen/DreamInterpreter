import {bySlug} from '../backend/dictionary.mjs';
import {expandedDictionaryArticle} from './expanded-dictionary-article.mjs';
import {firstBodyArticles} from './dictionary-articles-06a.mjs';
import {secondBodyArticles} from './dictionary-articles-06b.mjs';
import {thirdBodyArticles} from './dictionary-articles-06c.mjs';

export const bodyArticles = Object.fromEntries(
  Object.entries({...firstBodyArticles,...secondBodyArticles,...thirdBodyArticles}).map(([slug,article])=>
    [slug,expandedDictionaryArticle(bySlug.get(slug),article)]
  )
);
