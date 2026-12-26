import design from '../generated/design.json' with {type:'json'};
import paths from '../generated/zh-index.json' with {type:'json'};
import {indexingEnabled} from './config.mjs';
import {origin} from './routes.mjs';
import {localePath} from '../public/frontend/locale.js';

export function localizedSitemap(locale, dictionary = false) {
  if (!indexingEnabled) return [];
  return paths.filter(path=>path.startsWith('/dream-dictionary/')===dictionary).map(path=>{
    const image=path.startsWith('/dream-art/') && design.screens.story.images[path.split('/').at(-1)];
    return {url:origin+localePath(path,locale),...(image?{images:[origin+image.src]}:{})};
  });
}
