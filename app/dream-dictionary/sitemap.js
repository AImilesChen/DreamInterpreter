import {entries} from '../../backend/dictionary.mjs';
import {indexingEnabled} from '../../lib/config.mjs';
import {origin} from '../../lib/routes.mjs';

export default function sitemap() {
  return indexingEnabled ? entries.filter(entry=>!entry.noindex).map(({slug})=>({url:origin+'/dream-dictionary/'+slug})) : [];
}
