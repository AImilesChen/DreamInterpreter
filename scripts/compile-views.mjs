// Compile only checked-in content and empty UI shells. Never connect to D1 or a provider.
import {mkdir,writeFile} from 'node:fs/promises';
import {pruneModels} from './prune-outputs.mjs';
import design from '../generated/design.json' with {type:'json'};
import publicPaths from '../generated/zh-index.json' with {type:'json'};
import {localeCodes} from '../public/frontend/locale.js';
import {pageModel,hintFor} from '../lib/page-model.mjs';
import {compiledRoute,sharedTemplate} from '../lib/compiled-key.mjs';
import {entries,browse,categories} from '../backend/dictionary.mjs';
import {productionBuild} from '../lib/config.mjs';

if(!productionBuild)throw Error('Production build required');
const index={publicPaths,files:{},hints:{}};
const paths=new Set(publicPaths);
const directory='generated/models';
await mkdir(directory,{recursive:true});
let count=0;
for(const locale of localeCodes){
  const files=index.files[locale]={};
  index.hints[locale]=Object.fromEntries(entries.map(({slug})=>[slug,hintFor(locale,slug)]));
  async function compile(path,query={}){
    const {key}=compiledRoute(design,paths,locale,path,query);
    if(!key)throw Error('Unexpected build route '+path);
    if(Object.hasOwn(files,key))return;
    const model=await pageModel({params:{segments:path.slice(1).split('/')}, searchParams:query},locale,true);
    if(paths.has(path)&&!Object.keys(query).length && (!model.metadata.robots.index || model.access!=='public')){
      throw Error('Not a public page '+path);
    }
    const file=String(count++);
    files[key]=file;
    await writeFile(directory+'/'+file+'.json',JSON.stringify(model));
  }
  for(const path of [...publicPaths,'/account','/dream-interpretation','/subscription','/privacy-policy','/terms','/contact',sharedTemplate])await compile(path);
  for(const view of design.liveViews){
    const path=design.routes[view].path;
    if(['/account','/','/contact','/dream-interpretation','/subscription'].includes(path))await compile(path,{view});
  }
  await compile('/dream-art',{tab:'mine'});
  async function listing(filter){
    const first=browse({...filter,page:'1'},locale);
    if(!first)return;
    for(let i=1;i<=Math.max(first.pages,1);i++)await compile('/dream-dictionary',{...filter,page:String(i)});
  }
  await listing({});
  for(const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ')await listing({letter});
  for(const category of categories){
    await listing({category});
    for(const group of browse({category},locale).subgroups)await listing({category,group});
  }
  for(const group of new Set(entries.map(e=>e.group)))await listing({group});
  console.log(locale,Object.keys(files).length,'views');
}
await writeFile('generated/page-index.json',JSON.stringify(index));
await pruneModels(directory,count);
console.log('Compiled',count,'views');
