import {localeCodes} from '../public/frontend/locale.js';
import {indexingEnabled} from '../lib/config.mjs';
import {origin} from '../lib/routes.mjs';

export default function robots() {
  return indexingEnabled
    ? {rules: {userAgent: '*', allow: '/'}, sitemap: localeCodes.flatMap(code=>['/sitemap.xml','/dream-dictionary/sitemap.xml'].map(path=>origin+(code==='en'?'':'/'+code)+path))}
    : {rules: {userAgent: '*', disallow: '/'}};
}
