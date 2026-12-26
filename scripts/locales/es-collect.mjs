import fs from 'node:fs';
import {parse} from 'acorn';
import {load} from 'cheerio';
import design from '../../generated/design.json' with {type:'json'};
import {entries,browse} from '../../backend/dictionary.mjs';
import {dictionaryPage,symbolPage} from '../../lib/dictionary-pages.mjs';
import {storyPage,findStory} from '../../lib/art-story.mjs';
import {scenarioByPath,scenarioPage} from '../../lib/dream-scenarios.mjs';
import {themeByPath,themePage} from '../../lib/dictionary-themes.mjs';
import {localizedPage,chineseIndexPages} from '../../lib/chinese-site.mjs';
import {sourceFor,save,work} from './catalog.mjs';

const ui=new Set(),editorial=new Set();
function add(target,value){
  const s=value.trim().replace(/\s+/g,' ');
  if(/[a-z]{2}/i.test(s)&&!/[\u4e00-\u9fff]/.test(s)&&!/^https?:|^\S+@\S+|^Dream Interpreter$/.test(s))target.add(s);
}
function labels(node){
  if(!node||typeof node!=='object')return;
  if(node.type==='Literal'&&typeof node.value==='string'){
    const v=node.value;
    if((/^[^a-z]*[A-Z][a-z]|^[a-z]+ [a-z]+/.test(v)||/\s[A-Za-z]+/.test(v))&&!/[<>{}=\\/]|^[.#]|\[|\]|^data-|\.(js|css)|^[a-z-]+ [a-z-]+$/.test(v))add(ui,v);
  }
  for(const value of Object.values(node))labels(value);
}
const front=new URL('../../public/frontend/',import.meta.url);
for(const f of fs.readdirSync(front).filter(f=>f.endsWith('.js')&&!/^(es|spanish|chinese|demo)/.test(f))){
  labels(parse(fs.readFileSync(new URL(f,front),'utf8'),{ecmaVersion:'latest',sourceType:'module'}));
}
for(const line of fs.readFileSync(new URL('zh.js',front),'utf8').matchAll(/(['"])([^'"\n]+)\1\s*:\s*['"]/g))add(ui,line[2]);
const screens=design.screens;
function collect(html,target,entry){
  const $=load(html,{},false);
  const known=new Set();
  if(entry){
    const data=sourceFor(entry);
    for(const field of Object.values(data).flat(Infinity))if(typeof field==='string')known.add(field.trim().replace(/\s+/g,' '));
    $('.flight-copy h1,.scene-question,.reading-overview h2,#reflection h2,#scene-title,#detail-title,#life-title').remove();
  }
  $('script,style,svg,.language-picker').remove();
  $('*').each((_,n)=>{
    const collectOne=text=>{if(!known.has(text.trim().replace(/\s+/g,' '))&&!/ Dream Meaning$/.test(text.trim()))add(target,text)};
    for(const child of n.children)if(child.type==='text')collectOne(child.data);
    for(const prop of ['aria-label','title','alt','placeholder','aria-description'])if(n.attribs[prop])collectOne(n.attribs[prop]);
  });
}
for(const id of design.liveViews){
  const screen=screens[id];
  if(!screen||['snake','teeth','water'].includes(id))continue;
  for(const prop of ['html','tabHtml','readingHtml'])if(screen[prop])collect(screen[prop],editorial);
}
collect(dictionaryPage(screens,null),editorial);
for(const e of entries){add(editorial,e.category);add(editorial,e.group);}
for(const path of chineseIndexPages){
  const theme=themeByPath.get(path),scenario=scenarioByPath.get(path);
  if(theme)collect(themePage(screens,theme),editorial);
  if(scenario)collect(scenarioPage(screens,scenario),editorial);
  if(path.startsWith('/dream-art/')){
    const story=findStory(path.split('/').at(-1),screens.story.images);
    collect(storyPage(screens.story.html,story),editorial);
    for(const field of [story.description,story.title,story.alt])add(editorial,field);
  }
}
for(const entry of entries){
  const path='/dream-dictionary/'+entry.slug;
  const raw=symbolPage(screens,entry);
  collect(entry.slug==='railway-station'?localizedPage(raw,{path,locale:'en',entry}):raw,editorial,entry);
}
const extra=new Set();
for(const page of [...themeByPath.values(),...scenarioByPath.values()])add(extra,page.description);
for(const key of ui)editorial.delete(key);
for(const [name,set] of Object.entries({ui,editorial,extra})){
  save(new URL('es/'+name+'.json',work),[...set]);
  console.log(name,set.size,[...set].join('').length);
}
