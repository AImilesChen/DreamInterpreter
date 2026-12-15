import design from '../generated/design.json';
import {indexingEnabled} from '../lib/config.mjs';
import {origin} from '../lib/routes.mjs';

export default function sitemap() {
  return indexingEnabled
    ? Object.values(design.routes).filter(route => route.seo === 'index').map(route => ({url: origin + route.path}))
    : [];
}
