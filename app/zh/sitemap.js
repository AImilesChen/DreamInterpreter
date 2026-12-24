import design from '../../generated/design.json';
import chineseIndexPages from '../../generated/zh-index.json';
import {indexingEnabled} from '../../lib/config.mjs';
import {origin} from '../../lib/routes.mjs';

export default function sitemap() {
  return indexingEnabled ? chineseIndexPages.filter(path=>!path.startsWith('/dream-dictionary/')).map(path=>{
    const image=path.startsWith('/dream-art/') && design.screens.story.images[path.split('/').at(-1)];
    return {url:origin+'/zh'+(path==='/'?'':path),...(image?{images:[origin+image.src]}:{})};
  }) : [];
}
