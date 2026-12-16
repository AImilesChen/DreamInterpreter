// Private editorial records never enter a web bundle. Compile only a local
// release candidate. This script has no network or deployment operations.
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile,rename} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {normalize} from '../public/frontend/symbol-search.js';

const root=new URL('../',import.meta.url);
const categories=new Set('Animals People Nature Places Objects Actions Emotions Relationships Events Body'.split(' '));
const visible=['staged','published','noindex'];
const pinned=['snake','water','teeth'];
const line=s=>typeof s==='string'&&s.length>0&&s===s.trim()&&!/[\u0000-\u001F<>]/.test(s);
const phrase=s=>normalize(s).replaceAll(' ','-');

export function compile(records){
  const slugs=new Set(),terms=new Map(),titles=new Set(),summaries=new Set(),copy=new Set(),out=[];
  for(const {entry,status,source,license,attribution,ai,review} of records){
    const {slug,title,category,group,aliases,meaning,scenes,question,related,seo}=entry;
    assert(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)&&!slugs.has(slug),'Invalid or duplicate slug '+slug);
    slugs.add(slug);
    assert([...visible,'draft','needs_review'].includes(status),'Invalid status '+slug);
    if(!visible.includes(status))continue;
    assert([source,license,attribution,ai,review].every(line),'Missing provenance '+slug);
    assert(['reviewed','approved'].includes(review),'Review required for '+slug);
    assert(categories.has(category)&&[title,group,meaning,question,seo.title,seo.description].every(line),slug);
    assert(/^[A-Z]/.test(title)&&question.endsWith('?')&&Array.isArray(scenes)&&scenes.length>=2&&scenes.every(line),slug);
    assert(Array.isArray(aliases)&&aliases.every(line)&&Array.isArray(related)&&new Set(related).size===related.length&&related.length>=2,slug);
    assert(!titles.has(normalize(seo.title))&&!summaries.has(normalize(seo.description)),'Duplicate metadata '+slug);
    titles.add(normalize(seo.title));summaries.add(normalize(seo.description));
    for(const text of [meaning,...scenes,question]){
      assert(!copy.has(normalize(text)),'Repeated copy '+slug);
      copy.add(normalize(text));
    }
    for(const key of [slug,phrase(title),...aliases.map(phrase)]){
      assert(key&&(!terms.has(key)||terms.get(key)===slug),'Ambiguous alias '+key+' for '+slug);
      terms.set(key,slug);
    }
    out.push({slug,title,category,group,aliases,meaning,scenes,question,related,
      seo:{description:seo.description,title:seo.title},...(status==='noindex'?{noindex:true}:{})});
  }
  const included=new Set(out.map(e=>e.slug));
  for(const slug of pinned)assert(included.has(slug),'Update the featured UI before removing '+slug);
  for(const entry of out)for(const key of entry.related)
    assert(included.has(key)&&key!==entry.slug,'Broken link '+entry.slug+' -> '+key);
  // Flag near duplicates, even when the first and last sentence differ.
  const grams=new Map(),sizes=[],overlap=new Map();
  for(const [i,e] of out.entries()){
    const words=normalize([e.meaning,...e.scenes,e.question].join(' ')).split(' ');
    const parts=new Set(words.slice(3).map((_,j)=>words.slice(j,j+4).join(' ')));
    sizes.push(parts.size);
    overlap.clear();
    for(const part of parts){
      if(!grams.has(part))grams.set(part,[]);
      for(const j of grams.get(part))overlap.set(j,(overlap.get(j)||0)+1);
      grams.get(part).push(i);
    }
    for(const [j,n] of overlap)assert(n/(sizes[i]+sizes[j]-n)<0.6,'Similar articles '+e.slug+' and '+out[j].slug);
  }
  return out;
}

export async function saveCatalog(entries){
  await mkdir(new URL('content/',root),{recursive:true});
  const path=new URL('content/dictionary.json',root);
  const temp=new URL('content/dictionary.tmp-'+process.pid,root);
  await writeFile(temp,'[\n'+entries.map(e=>JSON.stringify(e)).join(',\n')+'\n]\n',{flag:'wx'});
  await rename(temp,path);
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const file=new URL('.dream-data/dictionary-editor.json',root);
  const records=JSON.parse(await readFile(file,'utf8'));
  const entries=compile(records);
  console.log(entries.length,'visible entries,',records.length-entries.length,'withheld.');
  if(process.argv[2]==='--write')await saveCatalog(entries);
}
