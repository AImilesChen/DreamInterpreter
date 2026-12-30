import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, mkdir, readdir, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pruneAssets, pruneCovers, pruneModels} from '../scripts/prune-outputs.mjs';

async function fixture(t,files){
  const dir=await mkdtemp(join(tmpdir(),'dream-output-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  for(const file of files)await writeFile(join(dir,file),'fixture');
  return dir;
}

test('Asset cleanup keeps current chunks, unknown files and directories across repeated builds',async t=>{
  const keep=['part-en.ABCD1234.js','lake.1234567890abcdef.webp','notes.txt','custom.ABCD1234.js'];
  const dir=await fixture(t,[...keep,'content-en.BBBBBBBB.js','old.1234567890abcdef.css']);
  const folder='part-ja.12345678.js';
  await mkdir(join(dir,folder));
  assert.throws(()=>pruneAssets(dir,new Set()));
  for(let i=0;i<2;i++)await pruneAssets(dir,new Set(keep.slice(0,2)));
  assert.deepEqual((await readdir(dir)).sort(),[...keep,folder].sort());
});

test('Model cleanup removes only obsolete numeric output above the new last index',async t=>{
  const keep=['0.json','1.json','notes.json','2.json.bak','002.json'];
  const dir=await fixture(t,[...keep,'2.json','30.json']);
  assert.throws(()=>pruneModels(dir,0));
  await pruneModels(dir,2);
  assert.deepEqual((await readdir(dir)).sort(),keep.sort());
});

test('Collection cleanup keeps both cover sizes and ignores unversioned artwork',async t=>{
  const keep=['train-012345abcdef.webp','train-012345abcdef-small.webp','train.webp'];
  const dir=await fixture(t,[...keep,'train-abcdef012345.webp','train-abcdef012345-small.webp']);
  const prefix='/ui/assets/collection/';
  assert.throws(()=>pruneCovers(dir,[{src:prefix+keep[0]}]));
  await pruneCovers(dir,[{src:prefix+keep[0],thumb:prefix+keep[1]}]);
  assert.deepEqual((await readdir(dir)).sort(),keep.sort());
});
