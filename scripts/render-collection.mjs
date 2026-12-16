// Curated, square WebP covers are committed with their stories. No remote generation.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {collection} from './art-collection.mjs';

export async function renderCollection(sharp,target,items=collection){
  const dir=target('public/ui/assets/collection/');
  await mkdir(dir,{recursive:true});
  for(const entry of items){
    const source=await readFile(new URL('../content/artwork/'+entry.id+'.webp',import.meta.url));
    const {width,height}=await sharp(source).metadata();
    if(width!==height || width!==entry.height)throw new Error('Unexpected artwork dimensions for '+entry.id);
    const name=entry.id+'-'+createHash('sha256').update(source).digest('hex').slice(0,12);
    entry.src='/ui/assets/collection/'+name+'.webp';
    entry.thumb='/ui/assets/collection/'+name+'-small.webp';
    await writeFile(target('public'+entry.src),source);
    await writeFile(target('public'+entry.thumb),await sharp(source).resize(320,320).webp({quality:86}).toBuffer());
  }
}
