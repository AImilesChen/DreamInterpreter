// Production smoke only. The full URL and sitemap checks run locally in render-public.mjs.
import assert from 'node:assert/strict';
import {load} from 'cheerio';
import {origin} from '../lib/routes.mjs';
import {localeCodes,localePath,locales} from '../public/frontend/locale.js';

const paths=['/','/dream-dictionary/water','/dream-map','/dream-art/train','/dream-dictionary','/dream-art','/dream-dictionary/railway-station'];
for(const [i,locale] of localeCodes.entries()){
  const path=localePath(paths[i%paths.length],locale);
  const response=await fetch(origin+path,{redirect:'manual',signal:AbortSignal.timeout(20000)});
  assert.equal(response.status,200,path);
  assert.match(response.headers.get('cache-control')||'',/public.*must-revalidate/,path);
  assert(!response.headers.has('set-cookie'),path);
  assert(!/noindex/i.test(response.headers.get('x-robots-tag')||''),path);
  const $=load(await response.text());
  assert.equal($('html').attr('lang'),locales[locale].lang,path);
  assert.equal($('h1').length,1,path);
  assert.equal(new URL($('link[rel=canonical]').attr('href')).href,origin+path,path);
  assert(!/noindex/i.test($('meta[name=robots]').attr('content')),path);
  assert($('link[hreflang]').length>=localeCodes.length,path);
  console.log('OK',path);
}
