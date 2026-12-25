import test from 'node:test';
import assert from 'node:assert/strict';
import {connectGallery} from '../public/frontend/gallery.js';
import {translate} from '../public/frontend/zh.js';
import {themes,reasons} from '../public/frontend/gallery-options.js';

test('All public theme and report options have Chinese display names and stable English values',()=>{
  for(const option of [...themes,...reasons,'← Choose another dream','Search my journal','Private dream art','View dream →','Download JPG','Review artwork','Reports']){
    assert.match(translate(option,'zh'),/\p{Script=Han}/u,option);
    assert.equal(translate(option,'en'),option);
  }
});

// Render interactive labels before MutationObserver runs. The title is deliberately
// identical to a menu label and must still be preserved verbatim.
for(const zh of [true,false])test('Community filters and reviewer-only links render in the selected language '+zh,async t=>{
  function node(tag){
    return {tag,children:[],dataset:{},classList:{add(){}},setAttribute(){},addEventListener(){},add(){},
      append(...children){this.children.push(...children);},replaceChildren(...children){this.children=children;},
      all(){return [this,...this.children.flatMap(child=>child.all?.()||[])];}};
  }
  const target=node('section'),intro=node('div'),jump=node('div');
  const elements={'#gallery-body':target,'.studio-collection':node('div'),'.art-intro .row':intro,
    '.studio-welcome':{querySelector:()=>jump}};
  const globals={
    document:{documentElement:{lang:zh?'zh-Hans':'en'},createElement:node,querySelector:k=>elements[k],querySelectorAll:()=>[]},
    location:{hash:'',pathname:'/dream-art'},history:{replaceState(){}},sessionStorage:{getItem:()=>null},
    Option:class {},FormData:class extends URLSearchParams {constructor(){super();}},
    fetch:async()=>Response.json({items:[{title:'Latest',id:'test',likes:1,publishedAt:12345}],more:true}),
  };
  for(const [k,v] of Object.entries(globals)){
    const old=Object.getOwnPropertyDescriptor(globalThis,k);
    Object.defineProperty(globalThis,k,{value:v,configurable:true});
    t.after(()=>{if(old)Object.defineProperty(globalThis,k,old);else delete globalThis[k];});
  }
  for(const canReviewArt of [false,true]){
    await connectGallery({id:'art',state:{account:{},canReviewArt,galleryQueue:{pending:2,reports:0}},query:new URLSearchParams()});
    assert.deepEqual(intro.children.map(a=>a.textContent),!canReviewArt?[]:zh?['审核画作 (2)','举报管理 (0)']:['Review artwork (2)','Reports (0)']);
    const all=target.all();
    assert.equal(all.find(n=>n.tag==='h3').textContent,'Latest');
    assert.equal(all.find(n=>n.type==='search').placeholder,zh?'按梦境标题搜索画作':'Search artwork by dream title');
    for(const label of ['Community gallery','Latest','Popular','Surprise me','Search the gallery','Country','View dream →','Load more artwork']){
      assert.ok(all.some(n=>n.tag!=='h3'&&n.textContent===translate(label,zh?'zh':'en')),label);
    }
  }
});
