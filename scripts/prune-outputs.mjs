import {lstat,readdir,realpath,unlink} from 'node:fs/promises';
import {join,resolve} from 'node:path';

// Only remove flat, generated files after their replacements have been written.
// Keep unknown files, subdirectories, symlinks and all Wrangler state untouched.
async function prune(directory,stale) {
  directory=resolve(directory);
  if (!(await lstat(directory)).isDirectory() || await realpath(directory)!==directory)
    throw Error('Expected a local build directory without links');
  const entries=await readdir(directory,{withFileTypes:true});
  for(const entry of entries){
    if(entry.isFile() && stale(entry.name)) await unlink(join(directory,entry.name));
  }
}

const fingerprint=/^(?:[\w.-]+\.[0-9a-f]{16}\.(?:js|css|webp)|(?:content|dream-map|part)-[a-z]+\.[A-Z0-9]{8}\.js)$/;
export function pruneAssets(directory,outputs) {
  if(!outputs.size)throw Error('Missing asset outputs');
  return prune(directory,name=>fingerprint.test(name) && !outputs.has(name));
}

export function pruneCovers(directory,works) {
  const current=new Set();
  for(const {src,thumb} of works){
    for(const url of [src,thumb]){
      if(!url?.startsWith('/ui/assets/collection/'))throw Error('Missing collection output');
      current.add(url.split('/').pop());
    }
  }
  if(!current.size)throw Error('Empty collection');
  return prune(directory,name=>/^[a-z0-9-]+-[a-f0-9]{12}(-small)?\.webp$/.test(name) && !current.has(name));
}

export function pruneModels(directory,count) {
  if(!Number.isSafeInteger(count)||count<1)throw Error('Missing model outputs');
  return prune(directory,name=>/^(0|[1-9]\d*)\.json$/.test(name) && parseInt(name,10)>=count);
}
