import {scenarios} from '../content/dream-scenarios.mjs';
import {reports} from '../content/dream-reports.mjs';
import design from '../generated/design.json';
import {indexingEnabled} from '../lib/config.mjs';
import {origin} from '../lib/routes.mjs';
import {themes} from '../content/dictionary-themes.mjs';

export default function sitemap() {
  if (!indexingEnabled) return [];
  const pages=Object.values(design.routes)
    .filter(route=>route.seo==='index' && !route.path.startsWith('/dream-dictionary/'))
    .map(route=>({url:origin+route.path}));
  pages.push({url:origin+'/about'});
  for(const topic of themes){
    const url=origin+'/dream-themes/'+topic.slug;
    if(!pages.some(page=>page.url===url))pages.push({url});
  }
  for(const s of scenarios){
    if(!s.symbol&&!pages.some(page=>page.url===origin+s.path))pages.push({url:origin+s.path});
  }
  if (design.routes.art?.seo==='index'){
    for(const id of Object.keys(reports)){
      const image=design.screens.story.images[id];
      if(image)pages.push({url:origin+'/dream-art/'+id,images:[origin+image.src]});
    }
  }
  return pages;
}
