import localizedPages from '../../../generated/zh-index.json';
import {indexingEnabled} from '../../../lib/config.mjs';
import {origin} from '../../../lib/routes.mjs';

export default function sitemap() {
  return indexingEnabled ? localizedPages.filter(path=>path.startsWith('/dream-dictionary/')).map(path=>({url:origin+'/es'+path})) : [];
}
