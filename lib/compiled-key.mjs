import {browse} from '../backend/dictionary.mjs';
import {integrationView} from './routes.mjs';
import {isSharedDreamPath,localePath} from '../public/frontend/locale.js';
import {railwayExamplePath} from '../content/railway-station-example.mjs';

export const sharedTemplate='/dreams/00000000-0000-4000-8000-000000000000';

// Keys are only used for exact manifest lookups, never as filenames.
export function compiledRoute({routes,liveViews},paths,locale,path,query) {
  if(/[?#]/.test(path))return {};
  if(isSharedDreamPath(path))return {key:sharedTemplate};
  if(path==='/dream-interpretation'&&query.view==='result'&&query.example==='train'){
    return {permanent:localePath(railwayExamplePath,locale)};
  }
  if(path==='/dream-art'){
    const story='/dream-art/'+query.example;
    if(typeof query.example==='string' && paths.has(story))return {redirect:localePath(story,locale)};
    if(['create','mine','review'].includes(query.tab))return {key:path+'?panel'};
  }
  if(path==='/dream-dictionary'){
    const selection=browse(query,locale);
    if(selection===false){
      if(typeof query.page==='string' && /^[1-9]\d{0,3}$/.test(query.page)){
        const first=browse({...query,page:'1'},locale);
        if(first && (Number(query.page)-1)*12<first.total){
          const params=new URLSearchParams({...first.params,page:String(Math.ceil(Number(query.page)/2))});
          return {redirect:localePath(path,locale)+'?'+params+'#matches'};
        }
      }
      return {};
    }
    if(selection)return {key:path+'?'+new URLSearchParams({...selection.params,page:String(selection.page)})};
  }
  if(query.view && ['/','/account','/subscription','/contact','/dream-interpretation'].includes(path)){
    const id=integrationView(routes,path,query.view);
    if(id && liveViews.includes(id) && id!==integrationView(routes,path,null))return {key:path+'?view='+id};
  }
  return {key:path};
}
