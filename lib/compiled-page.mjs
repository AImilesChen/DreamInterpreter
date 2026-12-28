import {cache} from 'react';
import {notFound,permanentRedirect,redirect} from 'next/navigation';
import {getCloudflareContext} from '@opennextjs/cloudflare';
import design from '../generated/design.json' with {type:'json'};
import index from '../generated/page-index.json' with {type:'json'};
import {compiledRoute,sharedTemplate} from './compiled-key.mjs';
import {restoreLanguageLinks} from './language-links.mjs';

const paths=new Set(index.publicPaths);
// Metadata and the page share one read per React request. No visitor data is stored.
const readModel=cache(async file=>{
  if(globalThis.__dreamBuildModel)return globalThis.__dreamBuildModel(file);
  const {env}=getCloudflareContext();
  const response=await env.ASSETS.fetch('https://dreaminterpretation.online/_compiled/models/'+file+'.json');
  if(response.status!==200)throw Error('Missing compiled view');
  return response.json();
});

export async function pageModel({params,searchParams},locale) {
  const {segments}=await params;
  const path='/'+(segments||[]).join('/');
  const query=await searchParams;
  const route=compiledRoute(design,paths,locale,path,query);
  if(route.permanent)permanentRedirect(route.permanent);
  if(route.redirect)redirect(route.redirect);
  const {key}=route;
  if(!key || !Object.hasOwn(index.files[locale],key))notFound();
  const model=await readModel(index.files[locale][key]);
  const filtered=Object.keys(query).length>0;
  const hint=model.id==='home' && typeof query.symbol==='string' && Object.hasOwn(index.hints[locale],query.symbol)
    ?index.hints[locale][query.symbol]:undefined;
  return {...model,path,query,hint,
    metadata:!filtered?model.metadata:query.view?model.withView:model.withQuery,
    schemas:filtered?[]:model.schemas,
    markup:restoreLanguageLinks(model.markup,path,query,key===sharedTemplate?sharedTemplate:null),
  };
}
