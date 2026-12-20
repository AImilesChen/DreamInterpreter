import {chineseTerms} from '../cloudflare/reading-zh.mjs';
import data from '../content/dictionary.json' with {type:'json'};
import {dictionaryPath,normalize,makeMatcher,pageSize} from '../public/frontend/symbol-search.js';

export const entries=[...data].sort((a,b)=>a.title.localeCompare(b.title,'en'));
export const bySlug=new Map(entries.map(entry=>[entry.slug,entry]));
export const directory=entries.map(({slug,title,aliases,category,group,question})=>({slug,title,aliases,category,group,question,zh:chineseTerms[slug]||''}));
export const matchSymbols=makeMatcher(entries);
export const symbolSlugs=entries.map(e=>e.slug);
export const categories=new Set(directory.map(r=>r.category));
const letters=new Set('ABCDEFGHIJKLMNOPQRSTUVWXYZ');
const groups=new Set(directory.map(r=>r.group));
export const aliases=new Map();
for(const record of entries){
  for(const phrase of record.aliases){
    const alias=normalize(phrase).replaceAll(' ','-');
    if(!alias||bySlug.has(alias))continue;
    if(aliases.has(alias)&&aliases.get(alias)!==record.slug)throw Error('Duplicate dictionary alias '+alias);
    aliases.set(alias,record.slug);
  }
}

// Return only validated labels. URL input never becomes HTML.
export function browse(query){
  const {letter,category,group,page='1'}=query;
  if([letter,category,group].every(x=>x===undefined) && query.page===undefined)return null;
  if((letter!==undefined&&!letters.has(letter)) || (category!==undefined&&!categories.has(category))
    || (group!==undefined&&!groups.has(group)) || !/^[1-9]\d{0,3}$/.test(String(page)) || typeof page!=='string'
    || (letter && (category||group)))return false;
  const matches=directory.filter(r=>(!letter||r.title.startsWith(letter))&&(!category||category===r.category));
  const subgroups=[...new Set(matches.map(r=>r.group))].filter(s=>s!=='Featured');
  if(group&&!subgroups.includes(group))return false;
  const filtered=matches.filter(r=>!group||group===r.group);
  const offset=(Number(page)-1)*pageSize;
  if(offset && offset>=filtered.length)return false;
  const params={};
  for(const [key,value] of Object.entries({letter,category,group}))if(value)params[key]=value;
  return {items:filtered.slice(offset,offset+pageSize),page:Number(page),total:filtered.length,params,
    pages:Math.ceil(filtered.length/pageSize),subgroups:category?subgroups:[]};
}

export function dictionaryAPI(request){
  const {pathname,searchParams}=new URL(request.url);
  const headers={'X-Robots-Tag':'noindex','X-Content-Type-Options':'nosniff'};
  const fail=(status,code)=>Response.json({code},{status,headers:{...headers,'Cache-Control':'no-store'}});
  if(!['GET','HEAD'].includes(request.method))return fail(405,'method_not_allowed');
  const match=/^\/api\/dictionary(?:\/([a-z0-9-]+))?\/?$/.exec(pathname);
  if(!match)return fail(404,'symbol_not_found');
  const slug=match[1];
  const query=Object.fromEntries(searchParams);
  if([...searchParams.keys()].some(k=>slug||!['letter','category','group','page'].includes(k)||searchParams.getAll(k).length>1))
    return fail(400,'invalid_filter');
  const value=slug?bySlug.get(aliases.get(slug)||slug):browse(query)??{total:directory.length,items:directory};
  if(value===false)return fail(400,'invalid_filter');
  if(!value)return fail(404,'symbol_not_found');
  return new Response(request.method==='HEAD'?null:JSON.stringify(value),{headers:{
    ...headers,'Content-Type':'application/json; charset=utf-8','Cache-Control':'public, max-age=300'}});
}
export function aliasRedirects(){
  return [...aliases].map(([alias,slug])=>({source:dictionaryPath+'/'+alias,destination:dictionaryPath+'/'+slug,statusCode:301}));
}
