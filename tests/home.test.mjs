import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {load} from 'cheerio';
import {prepareHome} from '../scripts/home.mjs';
import {symbolPage} from '../lib/dictionary-pages.mjs';
import {chineseMetadata,chineseIndexPages,localizedPage,languageAlternates} from '../lib/chinese-site.mjs';
import {railwayExampleId,railwayExamplePath,railwayStationPath} from '../content/railway-station-example.mjs';
import {preparePublicScreen} from '../scripts/public-screens.mjs';
import {bySlug} from '../backend/dictionary.mjs';
import {homeMetadata,homeSchema} from '../lib/home-seo.mjs';
import {themes} from '../content/dictionary-themes.mjs';
import {scenarios} from '../content/dream-scenarios.mjs';
import {reports} from '../content/dream-reports.mjs';
import {translate} from '../public/frontend/zh.js';
import {readingConsent} from '../public/frontend/reading-consent.js';
import {connectEditor,connectResult,resolveReading,startHomeDraft} from '../public/frontend/integration-reading.js';
import {connectGoogle} from '../public/frontend/integration-account.js';
import {readingTools} from '../public/frontend/reading-tools.js';
import {readHistory,showPreviousReadings,previewReading} from '../public/frontend/reading-offer.js';

test('A language switch can paint the current preview before the other reports arrive',async t=>{
  const old=globalThis.fetch,calls=[],list=Promise.withResolvers(),painted=Promise.withResolvers();
  t.after(()=>{globalThis.fetch=old;});
  globalThis.fetch=async path=>{
    calls.push(path);
    if(path.endsWith('/recent'))return list.promise;
    return Response.json({id:'first',status:'ready',locked:false});
  };
  const current={id:'second',status:'ready',locked:true};
  const history=readHistory('second',item=>painted.resolve(item),Promise.resolve(current));
  assert.equal(await painted.promise,current);
  assert.deepEqual(calls,['/api/interpretations/recent']);
  list.resolve(Response.json({items:[{id:'first',locked:false},current]}));
  assert.equal((await history).full.id,'first');
  assert.deepEqual(calls,['/api/interpretations/recent','/api/interpretations/first']);
});

test('Returning home reads only GET resources and keeps a report when the other request fails',async t=>{
  const previous=globalThis.fetch,calls=[];
  t.after(()=>{globalThis.fetch=previous;});
  const items=[{id:'preview',locked:true},{id:'first',locked:false}];
  let failing='',status=503;
  globalThis.fetch=async(path,options)=>{
    calls.push([options.method,options.cache,path]);
    const id=path.split('/').at(-1);
    if(id===failing)return Response.json({message:'Not available'},{status});
    return Response.json(id==='recent'?{items}:items.find(item=>item.id===id));
  };
  const both=await readHistory('preview');
  assert.equal(both.full.id,'first');
  assert.equal(both.current.id,'preview');
  assert.equal((await readHistory(null)).current.id,'preview');
  failing='recent';
  assert.equal((await readHistory('preview')).current.id,'preview');
  failing='preview';
  const partial=await readHistory('preview');
  assert.equal(partial.incomplete,true);
  assert.equal(partial.full.id,'first');
  status=404;
  const expired=await readHistory('preview');
  assert.equal(expired.incomplete,false);
  assert.equal(expired.full.id,'first');
  failing='obsolete';
  assert.equal((await readHistory('obsolete')).current.id,'preview');
  assert.ok(calls.every(([method,cache,path])=>method==='GET' && cache==='no-store' &&
    ['/api/interpretations/recent','/api/interpretations/first','/api/interpretations/preview','/api/interpretations/obsolete'].includes(path)));
});

test('Returning readers see the entire second dream and both preview sections before the offer, even without a status pointer',async t=>{
  const node=()=>({
    children:[],classList:{add(){}},setAttribute(){},addEventListener(){},
    prepend(...items){this.children.unshift(...items);},
    append(...items){this.children.push(...items);},
    replaceChildren(...items){this.children=items;},
    get firstChild(){return this.children[0]??{textContent:this.textContent};},
    get childElementCount(){return this.children.length;},
    flatten(){return [this,...this.children.flatMap(n=>typeof n==='string'?[]:n.flatten())];},
  });
  const dream=Array.from({length:30},(_,i)=>'Dream paragraph '+i).join('\n\n');
  const item={id:'second',locked:true,status:'ready',originalDream:dream,title:'My second dream',
    result:{summary:'My summary',symbols:'My symbols'}};
  let items=[item];
  const calls=[];
  const fetch=async(path,{method})=>{
    calls.push([method,path]);
    return Response.json(path.endsWith('/recent')?{items}:items.find(i=>path.endsWith('/'+i.id)));
  };
  for(const [key,value] of Object.entries({requestAnimationFrame:()=>{},document:{createElement:node},sessionStorage:{getItem:()=>null},localStorage:{getItem:()=>null},fetch})){
    const original=Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{value,configurable:true});
    t.after(()=>{if(original)Object.defineProperty(globalThis,key,original);else delete globalThis[key];});
  }
  const state={account:{id:'reader'},allowance:{remaining:0,limit:1},services:{stripe:true,map:true,art:true},plans:{annual:{amount:3999},monthly:{amount:499}}};
  async function render(){
    const container=node();
    await showPreviousReadings(container,{state,url:id=>'/'+id},node(),true);
    return container.flatten();
  }
  const first=await render();
  assert.equal(first.find(n=>n.textContent===dream).className,'source-words expanded');
  const lines=first.map(n=>n.textContent);
  assert.equal(lines.includes('Show full dream'),false);
  const positions=[dream,'My summary','My symbols','Read the rest of your dream'].map(s=>lines.indexOf(s));
  assert.ok(positions.every((p,i)=>p>=0 && (!i||p>positions[i-1])));
  // Legacy share preferences must not surface a switch or dialog on a preview.
  const report=node(),dialogs=[];
  document.querySelector=s=>s==='main'?report:null;
  document.createElement=tag=>{
    if(tag==='dialog')dialogs.push(tag);
    return node();
  };
  sessionStorage.getItem=key=>['dreamintegration.result','dreamintegration.mapShareReading'].includes(key)?item.id:null;
  const previousLocation=Object.getOwnPropertyDescriptor(globalThis,'location');
  Object.defineProperty(globalThis,'location',{value:{hash:''},configurable:true});
  t.after(()=>{if(previousLocation)Object.defineProperty(globalThis,'location',previousLocation);else delete globalThis.location;});
  await connectResult({id:'result',state,query:new URLSearchParams(),url:id=>'/'+id});
  assert.deepEqual(dialogs,[]);
  const reportText=report.flatten().map(n=>n.textContent);
  assert.ok(reportText.includes('My summary'));
  assert.ok(!reportText.includes('Share dream text on Dream Map'));
  assert.ok(!reportText.includes('Review map sharing'));
  assert.ok(!reportText.includes('Public sharing'));
  assert.ok(![...first,...report.flatten()].some(n=>n.className==='reading-sharing'));
  assert.ok(![...first,...report.flatten()].some(n=>n.className==='reading-tools'));
  assert.ok(!reportText.includes('Confirm to share on Dream Map'));
  sessionStorage.getItem=()=>null;
  state.services.stripe=false;
  assert.ok((await render()).some(n=>n.textContent==='My symbols'));
  state.services.stripe=true;
  state.allowance={unlimited:true,limit:null,remaining:null};
  const member=await render();
  assert.ok(member.some(n=>n.textContent==='Finish reading'));
  assert.ok(!member.some(n=>n.className==='reading-sharing'));
  assert.ok(!member.some(n=>n.className==='reading-offer'));
  state.allowance={remaining:0,limit:1};
  items.push({...item,id:'first',title:'First',locked:false,result:{summary:'First part',symbols:'Last part'}});
  for(const unlimited of [true,false]){
    state.allowance.unlimited=unlimited;
    const history=await render();
    const shares=history.filter(n=>n.className==='reading-sharing');
    assert.equal(shares.length,1);
    const details=history.find(n=>n.children.some(child=>child.textContent==='Full interpretation'));
    const tools=details.children.at(-1);
    assert.equal(tools.className,'reading-tools');
    assert.equal(tools.children[0].className,'reflections');
    assert.ok(tools.flatten().some(n=>n.textContent==='+ Add reflection'));
    const actions=tools.children[1];
    assert.equal(actions.children[0].textContent,'Create dream image');
    assert.equal(actions.children[1],shares[0]);
    assert.equal(details.children.at(-2).textContent,'Last part');
  }
  items=[];
  const empty=await render();
  assert.ok(empty.some(n=>n.className==='empty-readings'));
  assert.ok(!empty.some(n=>n.className==='reading-offer'));
  assert.ok(calls.every(([method])=>method==='GET'));
});


function home(enabled=true){
  const $=load(readFileSync(new URL('../docs/design/screens/home.html',import.meta.url),'utf8'));
  $('a[href*=".html"]').each((_,el)=>$(el).attr('data-target',$(el).attr('href').split('.')[0]));
  const routes={home:{path:'/'},result:{url:'/dream-interpretation?view=result'}};
  preparePublicScreen($,'home',routes,{
    DREAM_AI_ENABLED:'1',DREAM_GOOGLE_ENABLED:'1',DREAM_ART_ENABLED:'1',DREAM_CHECKOUT_ENABLED:enabled?'1':'0'
  });
  const images=Object.fromEntries(['window','teeth','maze','reef'].map(id=>[id,{src:'/'+id+'.webp',thumb:'/'+id+'-small.webp'}]));
  prepareHome($,{map:enabled,checkout:enabled,images});
  return $;
}

test('Home keeps the original heading, introduction and editor with a simplified toolbar',()=>{
  const $=home();
  assert.match($('.home-hero .center .notice').text(),/Your first full reading is freeNo sign-in or card required/);
  assert.equal($('.home-hero h1').text(),'AI Dream Interpreter');
  assert.equal($('.home-hero h1 i').text(),'Dream');
  assert.equal($('.home-hero .subtitle').text(),'Explore what your dream might mean, from its symbols to how it felt.');
  assert.equal($('#dream').attr('placeholder'),'I dreamed I was waiting for a train, but the platform kept changing…');
  assert.equal($('#interpret').next().text(),'Try it free. Only you can see your dream unless you share it.');
  assert.equal($('.home-hero #example').length,0);
  assert.equal($('#interpret label[for=dream]:not([hidden])').text(),'Your dream');
  assert.equal($('#interpret .tools').children().length,1);
  assert.equal($('#interpret .tools > [type=submit]').length,1);
  assert.equal($('#interpret .tools > [type=submit][disabled]').length,1);
  assert.equal($('#interpret #share-on-map').length,0);
  assert.equal(home(false)('#share-on-map').length,0);
  assert.equal($('dialog#deepseek-consent').length,0);
  assert.equal($('#hint #deepseek-consent[hidden]').length,1);
  assert.doesNotMatch($('#interpret').text(),/18\+|18 or older|Agree &/);
  assert.equal($('.ai-consent').text(),'Submitting sends your dream to DeepSeek in China. Privacy');
  assert.equal($('#interpret [type=submit]').attr('aria-describedby'),'deepseek-consent');
  assert.equal($('#hint a[href="/privacy-policy#s1"]').length,1);
  assert.equal($('footer a[data-target="privacy"]').length,1);
  assert.equal($('#hint .dream-tip').text(),'Skip names and sensitive details.');
  assert.equal($('#interpret [type=submit]').text(),'Interpret dream');
  assert.equal($('.home-sample a').attr('href'),railwayExamplePath);
  const chinese=load(localizedPage($.html(),{path:'/',locale:'zh'}));
  assert.equal(chinese('.home-sample a').attr('href'),'/zh'+railwayExamplePath);
});

test('Privacy policy explains age, AI processing and withdrawal without a second submit',()=>{
  const $=load(readFileSync(new URL('../docs/design/screens/privacy.html',import.meta.url),'utf8'));
  preparePublicScreen($,'privacy',{privacy:{path:'/privacy-policy'}},{DREAM_AI_ENABLED:'1',DREAM_GOOGLE_ENABLED:'1'});
  assert.match($('#s1').next().text(),/DeepSeek in China/);
  assert.match($('article').text(),/18 or older/);
  assert.match($('article').text(),/Account → Privacy settings/);
  for(const locale of ['zh','es','de','pt','fr','ja']){
    const name=translate('Privacy settings',locale);
    const action=translate('Withdraw AI consent',locale);
    assert.notEqual(name,'Privacy settings',locale);
    assert.notEqual(action,'Withdraw AI consent',locale);
    const policy=load(localizedPage($.html(),{path:'/privacy-policy',locale}))('article').text();
    assert.ok(policy.includes(name) && policy.includes(action),locale+' privacy instructions match the controls');
  }
  assert.doesNotMatch($('article').text(),/use the Agree button/);
});

test('Public lookup is separate from interpretation and leads to published articles',()=>{
  const $=home();
  assert.equal($('#interpret #symbol, #lookup #dream, #lookup input[name]').length,0);
  assert.equal($('#lookup #symbol').length,1);
  assert.equal($('#matches .symbol-links a').length,12);
  for(const a of $('.symbol-links a')){
    const path=$(a).attr('href');
    assert.ok(bySlug.has(path.split('/').at(-1))||scenarios.some(s=>s.path===path)||themes.some(t=>'/dream-themes/'+t.slug===path));
  }
  assert.equal($('.home-content > section img.home-painting[loading=lazy]').length,3);
  assert.equal($('.home-map a[href="/dream-map"]').length,1);
  assert.equal($('.home-content details a[href="/subscription"]').length,1);
  const limited=home(false);
  assert.equal(limited('.home-map,.home-content a[href="/subscription"]').length,0);
});

test('Public home includes linked stories, all topics, useful questions and a canonical, anonymous schema',()=>{
  const $=home();
  assert.equal($('h1').length,1);
  assert.equal($('.case-grid article').length,3);
  for(const link of $('.case-grid .home-link'))assert.ok(reports[$(link).attr('href').split('/').at(-1)]);
  for(const s of scenarios)assert.equal($('.scene-grid a[href="'+s.path+'"]').length,1);
  for(const t of themes)assert.equal($('.theme-grid a[href="/dream-themes/'+t.slug+'"]').length,1);
  assert.equal($('.home-faq details').length,15);
  assert.equal($('.home-finish a').attr('href'),'#interpret');
  assert.equal($('#interpret').length,1);
  assert.equal($('.home-content img:not([loading=lazy]):not(.ico)').length,0);
  assert.doesNotMatch($('.home-content').text(),/undefined|letting it expire/);
  const [site,page,app]=JSON.parse(homeSchema())['@graph'];
  assert.equal(page.name,homeMetadata.title);
  assert.equal(page.isPartOf['@id'],site['@id']);
  assert.equal(page.mainEntity['@id'],app['@id']);
  assert.equal(app.offers.price,0);
  assert.ok(!app.aggregateRating);
});

test('One click sends a reading or preview, preserving consent isolation and withdrawal',t=>{
  const storage=()=>{
    const values=new Map();
    return {getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
  };
  globalThis.localStorage=storage();
  globalThis.sessionStorage=storage();
  globalThis.document={createElement:()=>({append(child){this.firstChild??=child;this.lastChild=child;}})};
  const listeners=[];
  globalThis.window={addEventListener(type,fn){if(type==='storage')listeners.push(fn);}};
  t.after(()=>{delete globalThis.document;delete globalThis.sessionStorage;delete globalThis.localStorage;delete globalThis.window;});
  function mount(id,preview=true,offerSave=false){
    let withdraw,retention;
    const submit={lastChild:{},setAttribute(){},removeAttribute(){}};
    const notice={id:'deepseek-consent',querySelector:()=>({}),focus(){this.focused=true;}};
    const controls={'#status':{before:r=>{retention=r;}},'#hint':{append:b=>{withdraw=b;}},'[type=submit]':submit};
    const consent=readingConsent(notice,{querySelector:s=>controls[s],hasAttribute:()=>false},id?{id}:null,preview,offerSave);
    consent.render();
    return {consent,notice,submit,withdraw,retention};
  }
  const first=mount('a');
  assert.equal(first.submit.lastChild.textContent,'Interpret dream');
  assert.equal(first.notice.hidden,false);
  assert.equal(first.consent.confirm(null),false);
  first.submit.disabled=true;
  assert.equal(first.consent.confirm(first.submit),false);
  first.submit.disabled=false;
  assert.equal(globalThis.localStorage.getItem('dreamintegration.aiConsent.v2.a'),null);
  assert.equal(first.consent.confirm(first.submit),true);
  globalThis.sessionStorage=storage();
  const back=mount('a');
  assert.equal(back.notice.hidden,true);
  assert.equal(back.submit.lastChild.textContent,'Interpret dream');
  assert.equal(mount('b',false).submit.lastChild.textContent,'Interpret dream');
  const otherTab=mount('a');
  const syncedTab=mount('a');
  assert.equal(back.withdraw,undefined);
  globalThis.localStorage.removeItem('dreamintegration.aiConsent.v2.a');
  for(const onStorage of listeners.slice(0,2))onStorage({key:'dreamintegration.aiConsent.v2.a'});
  assert.equal(back.notice.hidden,false);
  // If a different tab revoked consent before the storage event reached us,
  // the stale submit must redisplay the disclosure without sending anything.
  assert.equal(otherTab.consent.confirm(otherTab.submit),false);
  assert.equal(otherTab.notice.hidden,false);
  for(const onStorage of listeners)onStorage({key:'dreamintegration.aiConsent.v2.a'});
  assert.equal(syncedTab.notice.hidden,false);
  assert.equal(syncedTab.submit.lastChild.textContent,'Interpret dream');
  assert.equal(syncedTab.consent.confirm(syncedTab.submit),true);
  assert.equal(mount('a').notice.hidden,true);
  const guest=mount();
  assert.equal(guest.consent.confirm(guest.submit),true);
  assert.equal(mount().notice.hidden,true);
  assert.equal(mount('a').submit.lastChild.textContent,'Interpret dream');
  globalThis.sessionStorage=storage();
  assert.equal(mount().submit.lastChild.textContent,'Interpret dream');
  const checking=mount('b');
  checking.consent.render('Check status');
  assert.equal(checking.notice.hidden,true);
  assert.equal(checking.submit.lastChild.textContent,'Check status');
  assert.equal(checking.consent.confirm(checking.submit),false);
  const choice=mount('c',false,true);
  assert.equal(choice.submit.lastChild.textContent,'Interpret dream');
  assert.equal(choice.consent.confirm(null),false);
  assert.equal(choice.consent.keepReading,true);
  assert.equal(choice.retention.textContent,'Saved to your private journal by default.');
  assert.equal(choice.retention.firstChild,undefined);
  assert.equal(choice.submit.lastChild.textContent,'Interpret dream');
  assert.equal(choice.consent.confirm(choice.submit),true);
  const second=mount('c',true,true);
  assert.equal(second.retention,undefined);
  assert.equal(second.submit.lastChild.textContent,'Interpret dream');
  assert.equal(second.consent.keepReading,true);
  assert.equal(second.consent.confirm(second.submit),true);
  const fresh=mount('new',true,true);
  assert.equal(fresh.consent.confirm(fresh.submit),true);
  assert.equal(fresh.consent.keepReading,true);
  const member=mount('paid',false);
  assert.equal(member.consent.confirm(member.submit),true);
  assert.equal(member.consent.keepReading,undefined);
  for(const [lang,expected] of Object.entries({
    en:'Saved to your private journal by default.',
    'zh-Hans':'默认保存到私人日记。',
    es:'Se guarda en tu diario privado de forma predeterminada.',
    de:'Wird standardmäßig in deinem privaten Tagebuch gespeichert.',
    'pt-BR':'Por padrão, a interpretação é salva no seu diário privado.',
    fr:'Enregistrement par défaut dans votre journal privé.',
    ja:'通常は非公開の夢日記に保存されます。'
  })){
    document.documentElement={lang};
    const {retention,consent}=mount('free',false,true);
    assert.equal(retention.textContent,expected,lang);
    assert.equal(retention.firstChild,undefined);
    assert.equal(consent.keepReading,true);
  }
});

function editorFixture(t,zh=false,reading=null){
  const node=tag=>({
    tag,showModal(){this.open=true;},close(){this.open=false;this.onclose?.();},
    prepend(...nodes){this.children.unshift(...nodes);},
    contains(n){return this.flatten().includes(n);},
    hidden:false,children:[],classList:{add(){},remove(){}},focus(){this.focused=true;},remove(){},scrollIntoView(){},
    replaceWith(n){this.replacement=n;},
    get childElementCount(){return this.children.length;},
    flatten(){return [this,...this.children.flatMap(n=>typeof n==='string'?[]:n.flatten())];},
    append(...nodes){this.children.push(...nodes);},after(n){this.next=n;},before(){},replaceChildren(...nodes){this.children=nodes;},
    addEventListener(name,fn){if(name==='close'){this.onclose=fn;return;}const previous=this[name];this[name]=previous?e=>{previous(e);return fn(e);}:fn;},
    removeEventListener(name,fn){if(this[name]===fn)delete this[name];},
    querySelector(){return null;},setAttribute(){},removeAttribute(){},hasAttribute(){return false;},
    get firstChild(){return this.children[0]??{textContent:this.textContent};},get lastChild(){return this.children.at(-1);},
  });
  const controls=Object.fromEntries(['#dream','#hint','#status','#deepseek-consent','.home-hero',
    '.home-hero .composer-links','.center h1','.subtitle','.notice','.dream-privacy','[type=submit]','dialog'].map(key=>[key,node()]));
  controls['.app-screen']={dataset:{localizedPaths:'/ /account /subscription /dream-interpretation'}};
  const querySelector=s=>controls[s]??null;
  const submit=controls['[type=submit]'],field=controls['#dream'];
  submit.append(node());
  field.form=node();field.form.querySelector=querySelector;field.value='';
  field.form.closest=querySelector;
  controls['.home-hero'].querySelector=querySelector;
  controls.dialog.querySelector=node;
  const storage=()=>{
    const m=new Map();
    return {getItem:key=>m.get(key)??null,setItem:(key,v)=>m.set(key,v),removeItem:key=>m.delete(key)};
  };
  const posts=[],destinations=[],gets=[];
  const fetch=async(path,{method,body})=>{
    if(method==='GET'){
      gets.push(path);
      if(path==='/api/interpretations/recent')return Response.json({items:reading?[reading]:[]});
      if(reading&&path==='/api/interpretations/'+reading.id)return Response.json(reading);
      return Response.json({},{status:404});
    }
    posts.push({path,method,body:JSON.parse(body)});
    if(path==='/api/auth/google/start')return Response.json({url:'https://accounts.google.com/test'});
    return Response.json({status:'ready',locked:posts.at(-1).body.preview,id:'local-reading'});
  };
  for(const [key,value] of Object.entries({document:{createElement:node,querySelector,documentElement:{lang:zh?'zh-Hans':'en'}},window:node(),
    location:{hash:'',replace:path=>destinations.push(path),assign:path=>destinations.push(path)},history:{replaceState(){}},sessionStorage:storage(),localStorage:storage(),fetch})){
    const original=Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{value,configurable:true});
    t.after(()=>{if(original)Object.defineProperty(globalThis,key,original);else delete globalThis[key];});
  }
  return {controls,field,submit,posts,destinations,gets,node};
}

for (const typed of ['A dream before the page script ran','我梦见一座桥','']) {
  test('Home draft survives a delayed session, including clearing text: '+typed, async t=>{
    const {field,controls,submit,posts}=editorFixture(t,false);
    const state={mode:'production',account:null,allowance:{limit:1,remaining:1},services:{ai:true},characterLimit:2000};
    const query=new URLSearchParams();
    sessionStorage.setItem('dreamintegration.draft','An older draft');
    sessionStorage.setItem('dreamintegration.reportLayout',String(Date.now()));
    field.maxLength=2000;
    submit.disabled=true;
    field.value='A dream before the page script ran';
    const homeDraft=startHomeDraft(query);
    if(typed!==field.value){field.value=typed;field.input();}
    assert.equal(sessionStorage.getItem('dreamintegration.draft'),typed||null);
    assert.equal(submit.disabled,true);
    assert.equal(homeDraft.count.textContent,typed.length+' / 2,000');
    await connectEditor({id:'home',query,state,homeDraft});
    assert.equal(field.value,typed);
    assert.equal(submit.disabled,false);
    assert.equal(sessionStorage.getItem('dreamintegration.reportLayout'),null);
    assert.equal(controls['#hint'].children.filter(n=>n.tag==='span').length,1);
    field.value='New text';
    field.input();
    assert.equal(sessionStorage.getItem('dreamintegration.draft'),field.value);
    assert.deepEqual(posts,[]);
  });
}

test('Early input cannot replace a journal entry or an in-flight dream',t=>{
  const {field}=editorFixture(t,false);
  field.value='Do not save';
  assert.equal(startHomeDraft(new URLSearchParams('journal=entry')),undefined);
  location.hash='#resume-reading';
  assert.equal(startHomeDraft(new URLSearchParams()),undefined);
  location.hash='';
  sessionStorage.setItem('dreamintegration.request','pending');
  assert.equal(startHomeDraft(new URLSearchParams()),undefined);
  assert.equal(sessionStorage.getItem('dreamintegration.draft'),null);
});

for(const zh of [false,true]){
  for(const action of ['reflect','illustrate']){
    test('Free guest returns to the same report for '+action+' without spending credits '+zh,async t=>{
      const {node,posts,destinations}=editorFixture(t,zh);
      const mount=node('div'),state={services:{map:true,art:true}};
      const item={id:'first',status:'ready',result:{summary:'Full reading'}};
      readingTools(mount,item,{state,url:(route,{next})=>route+'?next='+next});
      const controls=mount.next.flatten();
      const add=controls.find(n=>n.textContent===(zh?'＋ 添加反思':'+ Add reflection'));
      const art=controls.find(n=>n.textContent===(zh?'生成梦境图片':'Create dream image'));
      assert.ok(add && art);
      assert.deepEqual(destinations,[]);
      (action==='reflect'?add:art).click();
      assert.deepEqual(destinations,['signin?next='+action]);
      sessionStorage.setItem('dreamintegration.afterLogin',action);
      state.account={id:'reader'};
      const returns=[];
      await connectGoogle({state,query:new URLSearchParams('google=success'),go:(...args)=>returns.push(args)});
      assert.deepEqual(returns,[['result',{action},true]]);
      assert.equal(sessionStorage.getItem('dreamintegration.result'),'first');
      assert.equal(sessionStorage.getItem('dreamintegration.returnReading'),null);
      assert.deepEqual(posts,[]);
    });
  }
  test('One image click saves the dream and submits a single job even on double click '+zh,async t=>{
    const {node}=editorFixture(t,zh);
    const mount=node('details'),state={account:{id:'owner'},services:{art:true,map:true},imageAllowance:{remaining:1,tier:'free'}};
    const requests=[];
    globalThis.fetch=async(path,{method,body})=>{
      requests.push([path,method,body&&JSON.parse(body)]);
      return Response.json(path.endsWith('/save')?{id:'entry',description:'Rain',updatedAt:7}:{id:'new',status:'ready'});
    };
    let saved;
    const layout=node('div');
    readingTools(mount,{id:'reading',status:'ready',result:{summary:'Full'},originalDream:'Rain'},{state,layout,home:true,markSaved:id=>{saved=id;}});
    await mount.toggle();
    const nodes=mount.flatten(),area=nodes.find(n=>n.id==='dream-art');
    area.parentElement=nodes.find(n=>n.className==='reading-tools');
    assert.equal(area.hidden,true);
    assert.deepEqual(requests,[]);
    const trigger=nodes.find(n=>n.className==='button reading-art-trigger');
    const pending=trigger.click();
    assert.equal(area.hidden,false);
    assert.equal(trigger.disabled,true);
    assert.ok(!area.flatten().some(n=>['button','a'].includes(n.tag)));
    await Promise.all([pending,trigger.click()]);
    assert.equal(layout.firstChild,area);
    assert.equal(trigger.hidden,true);
    assert.equal(trigger.disabled,false);
    trigger.click();
    trigger.click();
    assert.equal(saved,'entry');
    assert.deepEqual(requests.map(r=>r.slice(0,2)),[['/api/interpretations/reading/save','POST'],['/api/art','POST']]);
    assert.equal(requests[1][2].entryId,'entry');
    assert.equal(requests[1][2].version,7);
    assert.equal(requests[1][2].consent,true);
    assert.ok(area.flatten().some(n=>n.src==='/api/art/new/image'));
  });
  test('A return link cannot generate an image, and exhausted credits only show billing '+zh,async t=>{
    const {node,posts}=editorFixture(t,zh);
    for(const remaining of [0,1]){
      const mount=node(),state={account:{id:'owner'},services:{art:true},imageAllowance:{remaining,tier:'member'}};
      readingTools(mount,{id:'first',status:'ready',result:{summary:'Full'}},{state,action:'illustrate'});
      await new Promise(resolve=>setImmediate(resolve));
      const nodes=mount.next.flatten();
      const trigger=nodes.find(n=>n.className==='button reading-art-trigger');
      if(remaining)assert.ok(trigger.focused);
      else{
        await trigger.click();
        assert.ok(nodes.some(n=>n.href?.includes('view=billing')));
      }
      assert.deepEqual(posts,[]);
    }
  });
  test('Home artwork loads once on expansion and is available even with no credits '+zh,async t=>{
    const {node}=editorFixture(t,zh);
    const mount=node('details'),state={account:{id:'owner'},services:{art:true,map:true},imageAllowance:{remaining:0,tier:'free'}};
    const requests=[];
    globalThis.fetch=async(path,{method})=>{
      requests.push([path,method]);
      return Response.json({items:path.startsWith('/api/art?')?[{id:'image',status:'ready'}]:[]});
    };
    readingTools(mount,{id:'first',savedId:'entry',status:'ready',result:{summary:'Full'}},{state,home:true});
    assert.deepEqual(requests,[['/api/journal/entry/reflections','GET'],['/api/gallery/sharing?entry=entry','GET']]);
    await mount.toggle();
    const nodes=mount.flatten();
    assert.ok(nodes.some(n=>n.className==='art-zoom'));
    assert.ok(!nodes.some(n=>n.textContent===(zh?'查看梦境图片':'View dream image')));
    assert.ok(nodes.some(n=>n.src==='/api/art/image/image'));
    assert.deepEqual(requests.slice(2),[['/api/art?entry=entry','GET']]);
  });
  for(const scenario of ['authorized','no-consent','failed','new','other-account']){
    test('Older previews only expand automatically with current consent '+scenario+' '+zh,async t=>{
      const {node}=editorFixture(t,zh);
      const main=node(),requests=[];
      const item={id:'second',locked:true,needsCompletion:scenario!=='new',status:'ready',
        result:{summary:'First insight',symbols:'Another paragraph'}};
      if(scenario==='failed')item.expansionState='retry';
      const state={account:{id:'reader'},allowance:{limit:1,remaining:0},
        services:{ai:true,stripe:true},plans:{annual:{amount:3999},monthly:{amount:499}}};
      if(scenario!=='no-consent')localStorage.setItem('dreamintegration.aiConsent.v2.'+(scenario==='other-account'?'another':'reader'),'yes');
      globalThis.fetch=async (path,options)=>{
        requests.push([path,options.method,options.body&&JSON.parse(options.body)]);
        return Response.json(options.method==='POST'?{expanded:true}:{...item,needsCompletion:false,result:{
          ...item.result,previewBlocks:[{heading:'Another clue',paragraphs:['An extra insight']}]}
        });
      };
      await previewReading(main,{state,home:true,url:id=>'/'+id},item.id,item);
      await new Promise(resolve=>setImmediate(resolve));
      const nodes=main.flatten();
      assert.ok(nodes.some(n=>n.textContent==='First insight'));
      assert.ok(!nodes.some(n=>['补全预览','Extend preview'].includes(n.textContent)));
      assert.ok(nodes.some(n=>n.id==='membership-options'));
      if(scenario==='authorized'){
        assert.deepEqual(requests,[['/api/interpretations/second/expand-preview','POST',{consent:true,consentAccount:'reader',automatic:true}],
          ['/api/interpretations/second','GET',undefined]]);
        assert.ok(nodes.some(n=>n.textContent==='An extra insight'));
        await previewReading(main,{state,home:true,url:id=>'/'+id},item.id,item);
        assert.equal(requests.length,2);
      }else{
        assert.equal(requests.length,0);
        if(scenario==='no-consent' || scenario==='other-account'){
          const panel=nodes.find(n=>n.className==='preview-retention').next;
          const confirm=panel.children.find(n=>n.textContent===(zh?'同意并继续':'Agree and continue'));
          confirm.onclick();
          await new Promise(resolve=>setImmediate(resolve));
          assert.equal(requests[0][2].automatic,false);
          assert.equal(requests[0][2].consentAccount,'reader');
        }
      }
    });
  }
  for(const mode of ['guest','recent']){
    test('Exhausted home keeps the draft and waits for submit: '+mode+(zh?' zh':' en'),async t=>{
      const {controls,field,submit,posts,destinations}=editorFixture(t,zh);
      const state={mode:'production',account:null,allowance:{limit:1,remaining:0},
        services:{ai:true,map:true,stripe:true,google:true},characterLimit:100};
      const prefix=zh?'/zh':'';
      const url=(id,params)=>id==='signin'?'/account?next='+params.next:id==='plans'?'/subscription':'/dream-interpretation';
      if(mode==='recent'){
        sessionStorage.setItem('dreamintegration.result','old');
        sessionStorage.setItem('dreamintegration.resultUntil',String(Date.now()+60000));
      }
      await connectEditor({id:'home',query:new URLSearchParams(),url,state});
      const click=()=>field.form.submit({preventDefault(){},submitter:submit});
      assert.equal(field.form.next,undefined);
      assert.ok(!field.readOnly&&!submit.disabled);
      assert.equal(submit.lastChild.textContent,zh?'开始解梦':'Interpret dream');
      if(mode==='recent')assert.equal(controls['.notice'].firstChild.href,prefix+'/dream-interpretation');
      assert.equal(field.form.replacement,undefined);
      for(const invalid of ['   ','x'.repeat(101)]){
        field.value=invalid;field.input();await click();
        assert.ok(controls['#status'].textContent);
        assert.equal(field.form.next,undefined);
      }
      field.value=zh?'我在等火车。':'I waited for a train.';field.input();
      assert.equal(field.form.next,undefined);
      await click();
      const modal=field.form.next;
      assert.equal(modal.tag,'dialog');
      assert.equal(modal.open,true);
      const login=modal.children.find(n=>n.className==='reading-google');
      assert.equal(login.textContent,zh?'使用 Google 登录':'Continue with Google');
      assert.equal(modal.children.find(n=>n.tag==='h2').textContent,zh?'继续探索你的梦境':'Keep exploring your dreams');
      assert.equal(sessionStorage.getItem('dreamintegration.draft'),field.value);
      assert.equal(sessionStorage.getItem('dreamintegration.request'),null);
      assert.deepEqual(posts,[]);
      assert.deepEqual(destinations,[]);
      modal.firstChild.onclick();
      assert.equal(modal.open,false);
      assert.equal(field.focused,true);
      field.value+='!';field.input();
      await click();
      assert.equal(field.form.next,modal);
      assert.equal(modal.open,true);
      await Promise.all([login.onclick(),login.onclick()]);
      assert.deepEqual(posts,[{path:'/api/auth/google/start',method:'POST',body:{next:'interpret'}}]);
      assert.deepEqual(destinations,['https://accounts.google.com/test']);
      assert.equal(sessionStorage.getItem('dreamintegration.afterLogin'),'interpret');
      const signedIn={...state,account:{id:'reader'},previewAvailable:true};
      location.hash='#resume-reading';
      const draft=field.value;
      assert.equal(sessionStorage.getItem('dreamintegration.draft'),draft);
      field.value='';
      await connectEditor({id:'home',query:new URLSearchParams(),url,state:signedIn});
      assert.equal(field.value,draft);
      assert.equal(sessionStorage.getItem('dreamintegration.afterLogin'),null);
      assert.equal(posts.length,1);
    });
  }
  for(const success of [true,false]){
    test('Resume a consented draft once on successful login only '+zh+' '+success,async t=>{
      const {field,posts,destinations,gets}=editorFixture(t,zh);
      const state={mode:'production',account:{id:'reader'},allowance:{limit:1,remaining:0},previewAvailable:true,
        services:{ai:true,map:true},characterLimit:2000};
      const draft=zh?'我梦见雨停了。':'I dreamed it stopped raining.';
      sessionStorage.setItem('dreamintegration.draft',draft);
      sessionStorage.setItem('dreamintegration.draftMapShare','yes');
      sessionStorage.setItem('dreamintegration.mapShareReading.first','yes');
      sessionStorage.setItem('dreamintegration.afterLogin','interpret');
      localStorage.setItem('dreamintegration.aiConsent.v2.reader','yes');
      location.hash=success?'#resume-reading':'#interpret';
      await connectEditor({id:'home',state,url:id=>'/'+id,go:id=>destinations.push(id),query:new URLSearchParams()});
      await new Promise(resolve=>setImmediate(resolve));
      assert.equal(sessionStorage.getItem('dreamintegration.afterLogin'),null);
      assert.equal(posts.length,success?1:0);
      assert.equal(field.value,draft);
      if(success){
        assert.deepEqual(gets,[]);
        assert.equal(posts[0].body.dream,draft);
        assert.equal(posts[0].body.preview,true);
        assert.deepEqual(destinations,['result']);
        assert.equal(sessionStorage.getItem('dreamintegration.mapShareReading.first'),'yes');
        assert.equal(sessionStorage.getItem('dreamintegration.mapShareReading.local-reading'),null);
      }
    });
  }
  for(const mode of ['ready','recent-only','pending','expired']){
    test('Unpaid return after login replaces the editor: '+mode+(zh?' zh':' en'),async t=>{
      const reading=['ready','recent-only'].includes(mode)?{id:'second',locked:true,status:'ready',
        originalDream:'A lighthouse on an island.',title:'Lighthouse',result:{summary:'A safe place.',symbols:'A beacon.'}}:null;
      if(mode==='ready')Object.assign(reading.result,zh?
        {summary:'海上只有一点光。\n\n你停在了岸边。',symbolHeading:'岸边的光',symbols:'灯光在远处。\n\n你却停在了岸边。',previewQuestions:['灯塔为什么在岛上？']}:
        {summary:'Just one light at sea.\n\nYou paused on the shore.',symbolHeading:'Light at the shore',symbols:'The light is distant.\n\nYou stay on land.',previewQuestions:['Why an island?']});
      const {controls,field,posts,destinations,gets}=editorFixture(t,zh,reading);
      const state={mode:'production',account:{id:'reader'},allowance:{limit:1,remaining:0},previewAvailable:false,
        previewId:mode==='ready'?reading.id:null,previewPending:mode==='pending',characterLimit:2000,
        services:{ai:true,stripe:true},plans:{annual:{amount:3999},monthly:{amount:499}}};
      sessionStorage.setItem('dreamintegration.afterLogin','interpret');
      sessionStorage.setItem('dreamintegration.draft','A different unsent draft.');
      await connectGoogle({state,query:new URLSearchParams('google=success')});
      assert.deepEqual(destinations,[zh?'/zh#interpret':'/#interpret']);
      location.hash='#interpret';
      await connectEditor({id:'home',state,url:id=>'/'+id,query:new URLSearchParams()});
      const report=field.form.replacement;
      assert.equal(report?.id,'interpret');
      assert.ok(Number(sessionStorage.getItem('dreamintegration.reportLayout'))>0);
      assert.ok(!field.focused);
      assert.equal(sessionStorage.getItem('dreamintegration.draft'),'A different unsent draft.');
      assert.deepEqual(posts,[]);
      assert.ok(gets.includes('/api/interpretations/recent'));
      const nodes=report.flatten();
      if(reading){
        assert.equal(nodes.find(n=>n.textContent===reading.originalDream)?.className,'source-words expanded');
        const {summary,symbolHeading,symbols,previewQuestions}=reading.result;
        const fade=nodes.find(n=>n.className==='preview-symbols');
        assert.deepEqual(fade.children.map(n=>n.textContent),symbols.split('\n\n'));
        assert.ok(nodes.find(n=>n.className==='preview-card').flatten().includes(fade));
        assert.equal(nodes.find(n=>n.className==='reading-hook')?.textContent,summary.split('\n')[0]);
        const order=[reading.originalDream,...summary.split('\n\n'),symbolHeading,...symbols.split('\n\n')].filter(Boolean).map(s=>nodes.findIndex(n=>n.textContent===s));
        assert.equal(nodes.some(n=>n.textContent===(zh?'完整解读会继续探索':'What your full reading explores')),false);
        assert.ok(!nodes.some(n=>previewQuestions?.includes(n.textContent)));
        order.push(nodes.findIndex(n=>n.id==='membership-options'));
        assert.ok(order.every((p,i)=>p>=0&&(!i||p>order[i-1])));
      }else if(mode==='pending'){
        assert.equal(controls['.center h1'].textContent,zh?'正在生成预览':'Preparing your preview');
        assert.ok(nodes.some(n=>n.textContent===(zh?'查看进度':'Check status')));
      }else assert.ok(nodes.some(n=>n.className==='empty-readings'));
    });
  }
}

for(const mode of ['guest','guest-zh','first','preview','member']){
test('One click sends exactly one request for '+mode+' and never publishes a dream',async t=>{
  const preview=mode==='preview',member=mode==='member',guest=mode.startsWith('guest'),zh=mode==='guest-zh';
  const {controls,field,submit,posts,destinations}=editorFixture(t,zh);
  await connectEditor({id:'home',query:new URLSearchParams(),url:id=>'/'+id,go:id=>destinations.push(id),
    state:{mode:'production',account:guest?null:{id:'reader'},allowance:member?{unlimited:true}:{limit:1,remaining:preview?0:1},services:{ai:true,map:true},
      characterLimit:2000,previewAvailable:preview}});
  assert.equal(submit.lastChild.textContent,zh?'开始解梦':preview?'Preview dream':'Interpret dream');
  assert.equal(field.form.replacement,undefined);
  assert.equal(controls['#deepseek-consent'].hidden,false);
  const click=()=>field.form.submit({preventDefault(){},submitter:submit});
  await click();
  assert.equal(posts.length,0);
  assert.equal(localStorage.getItem('dreamintegration.aiConsent.v2.reader'),null);
  field.value=zh?'我梦见火车开过一座桥。':'A train crossing a bridge.';field.input();
  assert.equal(posts.length,0);
  const first=click();
  assert.equal(posts.length,1);
  assert.equal(submit.disabled,true);
  await Promise.all([first,click()]);
  // The new document may still be loading even though the POST finished.
  assert.equal(submit.disabled,true);
  assert.equal(submit.lastChild.textContent,zh?'正在打开解读…':'Opening reading…');
  assert.equal(field.readOnly,true);
  await click();
  assert.equal(posts.length,1);
  assert.equal(posts[0].path,'/api/interpretations');
  assert.equal(posts[0].method,'POST');
  assert.equal(posts[0].body.preview,preview);
  assert.equal(posts[0].body.keepReading,member||guest?undefined:true);
  assert.equal(posts[0].body.consentAccount,guest?null:'reader');
  assert.equal(posts[0].body.consent,true);
  assert.equal(sessionStorage.getItem('dreamintegration.mapShareReading.local-reading'),null);
  assert.deepEqual(destinations,['result']);
});
}

test('Interrupted generation recovers the same request with GET only, including on reload',async t=>{
  const original=globalThis.fetch;
  t.after(()=>{globalThis.fetch=original;});
  const actions=[],delays=[];
  const ready={id:'finished',status:'ready'};
  globalThis.fetch=async (path,{method,body})=>{
    actions.push(method);
    if(method==='POST')throw new TypeError('lost response');
    assert.equal(path,'/api/interpretations/by-key/pending-key');
    assert.equal(body,undefined);
    if(actions.length===2)return Response.json({code:'result_unavailable'},{status:404});
    if(actions.length===3)return Response.json({status:'processing'});
    return Response.json(ready);
  };
  const wait=async ms=>delays.push(ms);
  assert.deepEqual(await resolveReading('pending-key',{requestKey:'pending-key'},wait),ready);
  assert.deepEqual(actions,['POST','GET','GET','GET']);
  assert.deepEqual(delays,[1000,2000,4000]);
  assert.deepEqual(await resolveReading('pending-key',null,wait),ready);
  assert.deepEqual(actions,['POST','GET','GET','GET','GET']);
});

test('Recovery is bounded and stops immediately on a definitive failure or authorization error',async t=>{
  const original=globalThis.fetch;
  t.after(()=>{globalThis.fetch=original;});
  let posts=0,checks=0;
  const wait=async()=>{};
  globalThis.fetch=async(path,{method})=>{
    if(method==='POST')posts++;else checks++;
    return Response.json({status:'processing'});
  };
  assert.equal((await resolveReading('key',{},wait)).status,'processing');
  assert.equal(posts,1);
  assert.ok(checks>0 && checks<=23);
  globalThis.fetch=async()=>Response.json({status:'failed'});
  assert.equal((await resolveReading('key',{},assert.fail)).status,'failed');
  globalThis.fetch=async()=>Response.json({code:'free_used'},{status:409});
  await assert.rejects(resolveReading('key',{},assert.fail),{code:'free_used'});
});

test('Server login challenge opens the same modal and a cancelled Google request cannot redirect',async t=>{
  const {field,submit,destinations}=editorFixture(t,true);
  const state={mode:'production',account:null,allowance:{limit:1,remaining:1},characterLimit:2000,services:{ai:true,google:true}};
  await connectEditor({id:'home',state,query:new URLSearchParams()});
  let attempts=0;
  globalThis.fetch=async path=>{
    if(path==='/api/interpretations'){
      attempts++;
      return Response.json({code:'sign_in_required'},{status:401});
    }
    return Response.json({url:'https://accounts.google.com/test'});
  };
  field.value='在花园里看星星';field.input();
  const submitDream=()=>field.form.submit({preventDefault(){},submitter:submit});
  await submitDream();
  const modal=field.form.next;
  assert.equal(modal.open,true);
  assert.equal(sessionStorage.getItem('dreamintegration.request'),null);
  const login=modal.children.find(n=>n.className==='reading-google');
  const opening=login.onclick();
  modal.close();
  await opening;
  assert.equal(sessionStorage.getItem('dreamintegration.afterLogin'),null);
  assert.deepEqual(destinations,[]);
  await submitDream();
  assert.equal(attempts,1);
  assert.equal(modal.open,true);
  globalThis.fetch=async()=>Response.json({},{status:503});
  await login.onclick();
  assert.equal(login.disabled,false);
  assert.match(modal.children.find(n=>n.className==='reading-login-feedback').textContent,/重试/);
  assert.equal(sessionStorage.getItem('dreamintegration.draft'),field.value);
  sessionStorage.setItem('dreamintegration.afterLogin','interpret');
  await connectGoogle({state,query:new URLSearchParams('google=cancelled')});
  assert.deepEqual(destinations,['/zh#interpret']);
});

test('The canonical railway station entries contain the full bilingual report at the home link target',()=>{
  const design=JSON.parse(readFileSync(new URL('../generated/design.json',import.meta.url),'utf8'));
  const entry=bySlug.get('railway-station');
  assert.ok(!entry.noindex && chineseIndexPages.includes(railwayStationPath));
  assert.match(chineseMetadata(railwayStationPath).description,/等车梦案例/);
  assert.ok(languageAlternates(railwayStationPath)['zh-Hans'].endsWith('/zh'+railwayStationPath));
  for(const locale of ['zh','en']){
    const html=symbolPage(design.screens,entry);
    const $=load(localizedPage(html,{path:railwayStationPath,locale,entry}));
    const caseStudy=$('#'+railwayExampleId);
    assert.equal(caseStudy.length,1);
    assert.equal(caseStudy.find('section').length,4);
    assert.equal(caseStudy.find('h4').length,3);
    assert.equal($('.railway-intro h1').length,1);
    assert.equal($('.flight-hero,.reading-overview,.flight-links').length,0);
    assert.equal($('.railway-intro').next().attr('id'),railwayExampleId);
    assert.equal(caseStudy.find('.railway-example-original > img[srcset]').length,1);
    assert.match(caseStudy.find('img').attr('alt'),locale==='zh'?/火车站/:/railway station/);
    assert.equal(caseStudy.find('.railway-example-original').next().find('h3 + .reading-hook').length,1);
    assert.equal($('.flight article a.button').length,1);
    assert.equal(caseStudy.find('.report-body').next('a.button').length,1);
    assert.equal($('#questions details').length,6);
    assert.equal($('#questions details summary svg').length,6);
    assert.equal(caseStudy.find('a').attr('href'),locale==='zh'?'/zh#interpret':'/#interpret');
    assert.match(caseStudy.find('h2').text(),locale==='zh'?/火车站等车/:/waiting for a train/i);
    assert.ok(caseStudy.find('.report-body p').last().text().length>70);
    assert.equal(caseStudy.next().attr('id'),'scenes');
    assert.equal($('#scenes').length,1);
  }
});
