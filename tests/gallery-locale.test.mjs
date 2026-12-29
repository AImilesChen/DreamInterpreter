import test from 'node:test';
import assert from 'node:assert/strict';
import {connectGallery,shareReceipt,mapShareDefaults} from '../public/frontend/gallery.js';
import {translate} from '../public/frontend/zh.js';
import {themes,reasons} from '../public/frontend/gallery-options.js';
import {localeCodes} from '../public/frontend/locale.js';
import {findContact} from '../public/frontend/share-contact.js';

test('Dreams about phones, names and streets do not contain contact details by themselves',()=>{
  for(const line of [
    'At the end of the street, I found a book with my name on the cover.',
    'I saw 3 people on the road. A stranger named Max said he would call me.',
    '我听见有人喊我的姓名，电话响了，我却想不起家里的地址。微信和邮箱都打不开。',
    'En la calle oí mi nombre y sonó el teléfono.',
    'Mein Name stand auf dem Brief. Die Straße war leer.',
    'Le téléphone sonnait au bout de la rue.',
    'Ouvi meu nome na rua e perdi o telefone.',
    '電話が鳴った。手紙には名前と住所が書いてあった。',
    'Ticket 123456 at 12:30 on 2026-12-25. Train 12345\n67890.',
    '25.12.2026 / 12-25-2026'
  ])assert.equal(findContact(line),null,line);
});

test('Share checks locate the first contact in the original editable text',()=>{
  for(const [value,kind] of [
    ['test+book@example.test','email'],['１２３４５６７８９０','phone'],
    ['a＠example．com','email'],['a@exam\u200bple.test','email'],
    ['+1 (416) 555-0100','phone'],['555-1234','phone'],['123 Main Street','other'],
    ['https://example.test/path','other'],['微信号：abc1234','other']
  ]){
    const prefix='📖 café ﬁ 　';
    assert.deepEqual(findContact(prefix+value+' and second@example.test'),{start:prefix.length,end:prefix.length+value.length,kind});
  }
});

test('Contact warnings and the interpretation action are localized',()=>{
  for(const locale of localeCodes.filter(code=>code!=='en')){
    for(const key of ['Check the public text for contact details or links.','Remove the highlighted email address.',
      'Remove the highlighted phone number.','Remove the highlighted text.',
      'The highlighted details are in your interpretation.','Exclude interpretation']){
      assert.notEqual(translate(key,locale),key,locale+' '+key);
    }
  }
});

test('New shares include the complete reading and newest available artwork only',()=>{
  const images=[{id:'first',createdAt:1},{id:'latest',createdAt:5},{id:'older',createdAt:3}];
  const data={images,reading:'Complete'};
  assert.deepEqual(mapShareDefaults(data),{readable:true,include:true,artId:'latest',gallery:true});
  assert.deepEqual(mapShareDefaults({...data,images:[]}),{readable:true,include:true,artId:null,gallery:false});
  assert.equal(mapShareDefaults({...data,locked:true}).include,false);
  assert.equal(mapShareDefaults({...data,reading:'x'.repeat(8001)}).include,false);
  assert.equal(mapShareDefaults({...data,post:{}}).artId,null);
  assert.equal(mapShareDefaults({...data,post:{}}).include,false);
  const post={artId:'first',reading:'Original',gallery:false};
  assert.deepEqual(mapShareDefaults({...data,post}),{readable:true,include:false,artId:'first',gallery:false});
  assert.equal(mapShareDefaults({...data,post,reading:'Original'}).include,true);
});

test('The compact map dialog has local labels for fields, disclosure and controls',()=>{
  for(const locale of localeCodes){
    for(const key of ['Dream title','Dream text','Show full dream','Show less','Country or region',
      'Include my interpretation','Include artwork','Also show in Dream Art',
      "Adjust sharing", "Your dream, interpretation and artwork will be public.",
      "Your dream and interpretation will be public.", "Your dream and artwork will be public.",
      "Only your dream text will be public.", "Also in Dream Art.",
      "No precise location is shown.", "Enlarge artwork",
      'Cancel','Confirm sharing','Close','Save changes']){
      const label=translate(key,locale);
      assert.ok(label?.trim(),locale+' '+key);
      if(locale==='en')assert.equal(label,key);
      else assert.notEqual(label,key,locale+' '+key);
    }
  }
});

test('All public theme and report options have Chinese display names and stable English values',()=>{
  for(const option of [...themes,...reasons,'← Choose another dream','Search my journal','Private dream art','View dream →','Download JPG','Review artwork','Reports']){
    assert.match(translate(option,'zh'),/\p{Script=Han}/u,option);
    assert.equal(translate(option,'en'),option);
  }
});

test('Only confirmed destinations appear in bilingual publication receipts',()=>{
  for(const [status,map,gallery,label] of [
    ['published',true,false,'Shared on Dream Map only'],
    ['published',false,true,'Shared in Dream Art'],
    ['published',true,true,'Shared on Dream Map and Dream Art'],
    ['pending',true,true,'Submitted for review.']
  ]){
    assert.equal(shareReceipt({status,map,gallery}),label);
    assert.match(translate(label,'zh'),/\p{Script=Han}/u);
  }
  for(const label of ['Share on map only','Share on map and in gallery','Update map and gallery','Update map and remove from gallery','Update map only']){
    assert.match(translate(label,'zh'),/\p{Script=Han}/u);
  }
});

// Render interactive labels before MutationObserver runs. The title is deliberately
// identical to a menu label and must still be preserved verbatim.
for(const zh of [true,false])test('Community filters render without review links in the art hero '+zh,async t=>{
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
    assert.deepEqual(intro.children,[]);
    const all=target.all();
    assert.equal(all.find(n=>n.tag==='h3').textContent,'Latest');
    assert.equal(all.find(n=>n.type==='search').placeholder,zh?'按梦境标题搜索画作':'Search artwork by dream title');
    for(const label of ['Community gallery','Latest','Popular','Surprise me','Search the gallery','Country','View dream →','Load more artwork']){
      assert.ok(all.some(n=>n.tag!=='h3'&&n.textContent===translate(label,zh?'zh':'en')),label);
    }
  }
});
