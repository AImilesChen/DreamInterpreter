import {reports} from '../content/dream-reports.mjs';
import design from '../generated/design.json';
import {indexingEnabled} from '../lib/config.mjs';
import {origin} from '../lib/routes.mjs';

export default function sitemap() {
  if (!indexingEnabled) return [];
  const pages=Object.values(design.routes)
    .filter(route=>route.seo==='index' && !route.path.startsWith('/dream-dictionary/'))
    .map(route=>({url:origin+route.path}));
  if (design.routes.art?.seo==='index'){
    for(const id of Object.keys(reports)){
      const image=design.screens.story.images[id];
      if(image)pages.push({url:origin+'/dream-art/'+id,images:[origin+image.src]});
    }
  }
  return pages;
}
