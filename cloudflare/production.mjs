import {createWorker} from './worker.mjs';
import {serveThumbnail} from './thumbnails.mjs';
import {documentHandler} from './public-document.mjs';
import {localeCodes,localePath} from '../public/frontend/locale.js';
import index from '../generated/page-index.json' with {type:'json'};

const files=new Map();
for(const locale of localeCodes){
  for(const path of index.publicPaths)files.set(localePath(path,locale),index.files[locale][path]);
}
export default createWorker(documentHandler(files),serveThumbnail);
