// Explicit editorial handoff for the 500 reviewed entries. Normal builds use
// only content/dictionary.json. Never import an entire working directory.
import {createHash} from 'node:crypto';
import {readFile, writeFile} from 'node:fs/promises';
import {compile,saveCatalog} from './dictionary-release.mjs';
import assert from 'node:assert/strict';
import {load} from 'cheerio';
import {candidates} from '../backend/editorial.mjs';

const root=new URL('../',import.meta.url);
const read=file=>readFile(new URL(file,root),'utf8');
const snapshot=await read('.dream-data/knowledge/modern/plan-500.jsonl');
const revision=createHash('sha256').update(snapshot).digest('hex');
assert.equal(revision,'21621c5eeaeb1f76363aa6b97b593370910ebba33612e41567cc1e1e58b61c32',
  'Only the reviewed 500-entry snapshot is approved for this site build');
const batch=snapshot.trim().split(/\r?\n/).map(line=>JSON.parse(line));
assert.equal(batch.length,500);
const expected=new Map(candidates.map(c=>[c.slug,c.category]));
const categories={
  Animals:['Wild animals','Domestic animals','Birds','Aquatic life','Small creatures'],
  People:['People'], Nature:['Landscapes','Sky and weather','Plants'], Places:['Home','Buildings'],
  Objects:['Personal belongings','Clothing','Food and drink','Everyday objects'],
  Actions:['Movement','Travel'], Events:['Life events']
};
const overrides={
  Animals:'dragon unicorn dinosaur',
  Nature:'shadow',
  Objects:'door elevator escalator traffic-light car truck bicycle motorcycle bus taxi airplane helicopter submarine ship boat train suitcase map passport robot crystal-ball magic-wand treasure spaceship',
  Places:'road highway parking-lot railway-station intersection bridge tunnel airport maze haunted-house secret-room portal',
  Actions:'time-travel moving-house',
  Relationships:'marriage divorce reunion adoption proposal first-date kissing hugging fighting anniversary',
  Emotions:'laughing crying screaming hiding',
  Body:'pregnancy childbirth'
};
function category(slug,group) {
  return Object.keys(overrides).find(name=>overrides[name].split(' ').includes(slug)) ||
    Object.keys(categories).find(name=>categories[name].includes(group)) ||
    ({Body:'Body','Mystery and fantasy':'People'})[group];
}
const entries=batch.map(r=>{
  const {slug,title,aliases,meaning,scenes,question,related,seo}=r;
  const primary=category(slug,r.category);
  assert.equal(expected.get(slug),r.category);
  assert(primary && scenes.length===2 && related.every(s=>expected.has(s)));
  assert(['candidate-draft','project-plan','original-draft'].includes(r.origin));
  // Local draft flags, private review notes and third-party text stay out of the site.
  return {slug,title,category:primary,group:r.category,aliases,meaning,scenes,question,related,seo};
});
assert.equal(new Set(entries.map(e=>e.slug)).size,500);
const featured=[
  ['snake','Animals',['snake','snakes','serpent','serpents'],['lizard','crocodile','garden']],
  ['water','Nature',['water','rain','waves','wave','flood','flooding','sea'],['ocean','river','swimming']],
  ['teeth','Body',['teeth','tooth','losing teeth','teeth falling out','dentist'],['mouth','mirror','face']]
];
const routes=JSON.parse(await read('docs/design/system/routes.json'));
for (const [slug,category,aliases,related] of featured) {
  const $=load(await read('docs/design/screens/'+slug+'.html'));
  const scenes=$('article h2[id]').toArray().map(el=>$(el).next('p').text().trim());
  const {title,description}=routes[slug];
  $('article blockquote small').remove();
  entries.push({slug,title:slug[0].toUpperCase()+slug.slice(1),category,group:'Featured',aliases,
    meaning:$('article p').first().text().trim(),scenes,question:$('article blockquote').text().trim(),related,seo:{title,description}});
}
assert(entries.every(e=>e.meaning && e.scenes.length>=2 && e.question && e.seo.description));
const records=entries.map((entry,i)=>{
  const draft=batch[i];
  return {entry,status:'staged',review:'reviewed',ai:draft?'AI-assisted editorial copy':'Unspecified in design handoff',
    source:draft?'plan-500.jsonl#'+entry.slug:'docs/design/screens/'+entry.slug+'.html',
    license:'Project copy',attribution:'Dream Interpreter',
    ...(draft?{snapshot:revision,originalStatus:draft.review,origin:draft.origin,
      topicReferences:draft.source_ids,topicReferenceLicense:draft.source_ids.length?'Miller structured headings · CC0 1.0':null}:{})};
});
const output=compile(records);
// Never overwrite a working editor file when re-importing the frozen snapshot.
if(process.argv.includes('--init')){
  await writeFile(new URL('.dream-data/dictionary-editor.json',root),JSON.stringify(records,null,2)+'\n',{flag:'wx'});
  await saveCatalog(output);
}
console.log('Prepared',entries.length,'symbols from reviewed project copy.');
