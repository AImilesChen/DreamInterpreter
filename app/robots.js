import {indexingEnabled} from '../lib/config.mjs';
import {origin} from '../lib/routes.mjs';

export default function robots() {
  return indexingEnabled
    ? {rules: {userAgent: '*', allow: '/'}, sitemap: [origin + '/sitemap.xml', origin + '/dream-dictionary/sitemap.xml']}
    : {rules: {userAgent: '*', disallow: '/'}};
}
