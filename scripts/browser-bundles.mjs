import {basename} from 'node:path';
import {localeCodes} from '../public/frontend/locale.js';

// The Worker and unbundled previews still import every language. A document
// navigation always loads a fresh client entry for the destination locale.
const languages={es:'spanish',de:'german',pt:'portuguese',fr:'french',ja:'japanese'};
function clientLanguage(locale){
  return {name:'client-language',setup(builder){
    if(locale!=='zh')builder.onLoad({filter:/[\\/]frontend[\\/]zh\.js$/},()=>({
      contents:"export {uiLabel as translate} from './ui-label.js'; export function setupChineseControls(){}"
    }));
    // The same language guards used by dictionary, journal and map also
    // protect these imports. Keep Chinese recognition for mixed-language input.
    for(const [code,name] of Object.entries(languages)){
      if(code===locale)continue;
      const capital=name[0].toUpperCase()+name.slice(1);
      builder.onLoad({filter:new RegExp('[\\\\/]frontend[\\\\/]'+code+'[.]js$')},()=>({
        contents:'export const '+name+'Text=text=>text'
      }));
      builder.onLoad({filter:new RegExp('[\\\\/]frontend[\\\\/]'+name+'-symbols[.]js$')},()=>({
        contents:'export const '+code+'Name=undefined, '+name+'Slugs=undefined, lookup'+capital+'=undefined'
      }));
    }
  }};
}

export async function browserBundles(build,routes,engine,outputs){
  const clients={};
  for(const code of localeCodes){
    if(!['zh','en'].includes(code)&&!languages[code])throw Error('Missing client language '+code);
    const {metafile}=await build({
      entryPoints:{content:'public/frontend/index.js',...(engine?{'dream-map':'public/frontend/dream-map.js'}:{})},
      bundle:true,minify:true,splitting:true,format:'esm',target:'es2022',metafile:true,
      entryNames:'[name]-'+code+'.[hash]',chunkNames:'part-'+code+'.[hash]',outdir:'public/ui/build',
      define:{PUBLIC_ROUTES:JSON.stringify(routes),MAP_ENGINE_URL:JSON.stringify(engine||'')},
      plugins:[clientLanguage(code)]
    });
    const output=Object.entries(metafile.outputs);
    // Include lazy imports as well as the entry points and their preloads.
    for(const [path] of output)outputs.add(basename(path));
    const url=path=>'/ui/build/'+basename(path);
    const entry=name=>output.find(([,meta])=>meta.entryPoint==='public/frontend/'+name+'.js')[0];
    const script=entry('index');
    const preloads=new Set();
    function visit(key){
      for(const dep of metafile.outputs[key].imports){
        if(dep.kind!=='import-statement'||preloads.has(dep.path))continue;
        preloads.add(dep.path);
        visit(dep.path);
      }
    }
    visit(script);
    clients[code]={script:url(script),preloads:[...preloads].map(url),map:engine?url(entry('dream-map')):undefined};
  }
  return clients;
}
