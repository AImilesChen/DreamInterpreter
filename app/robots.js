import {indexingEnabled} from '../lib/config.mjs';
import {origin} from '../lib/routes.mjs';

export default function robots() {
  return indexingEnabled
    ? {rules: {userAgent: '*', allow: '/'}, sitemap: ['/sitemap.xml','/dream-dictionary/sitemap.xml','/es/sitemap.xml','/es/dream-dictionary/sitemap.xml','/zh/sitemap.xml','/zh/dream-dictionary/sitemap.xml'].map(path=>origin+path)}
    : {rules: {userAgent: '*', disallow: '/'}};
}
