import {dateField} from './local-forms.js';
import {findContact} from './share-contact.js';
import {ptName} from './portuguese-symbols.js';
import {frName} from './french-symbols.js';
import {jaName} from './japanese-symbols.js';
import {deName} from './german-symbols.js';
import {esName} from './spanish-symbols.js';
import {uiLabel} from './ui-label.js';
import {element as el,entryTitle,link,note,formatDate} from './dom.js';
import {api,resource,tab} from './integration-api.js';
import {countries,symbolName,reasons,themes} from './gallery-options.js';
import {loadDictionary} from './dictionary.js';
import {updateArtLinks} from './art-collection.js';
import {connectArt} from './integration-art.js';
import {readingText,restoreReading} from './reading-text.js';
import {reportBody,readingParagraphs} from './deep-reading.js';
import {rememberReading} from './reading-history.js';
import {basePath,pageLocale,translatedPath} from './locale.js';
import {translate} from './zh.js';
import {symbolNames} from './chinese-symbols.js';

const displaySymbol=slug=>pageLocale()==='pt'?ptName(slug):pageLocale()==='fr'?frName(slug):pageLocale()==='ja'?jaName(slug):pageLocale()==='de'?deName(slug):pageLocale()==='es'?esName(slug):pageLocale()==='zh'?symbolNames[slug]||symbolName(slug):symbolName(slug);
const main=()=>document.querySelector('.gallery-main');
const regionNames=new Intl.DisplayNames([pageLocale()==='zh'?'zh-Hans':pageLocale()],{type:'region'});
const day=t=>formatDate.format(new Date(t));
const count=n=>pageLocale()==='pt'?n+(n===1?' curtida':' curtidas'):pageLocale()==='fr'?n+' J’aime':pageLocale()==='ja'?'いいね '+n+'件':pageLocale()==='de'?n+(n===1?' Like':' Likes'):pageLocale()==='es'?n+' Me gusta':pageLocale()==='zh'?`${n} 个赞`:n+(n===1?' like':' likes');
const back=()=>link('/dream-art',translate('Back to art gallery'),'back');
const dreamURL=id=>'/dreams/'+resource(id);
const imageURL=id=>'/api/gallery/'+resource(id)+'/image';
const privateURL=id=>'/api/art/'+resource(id)+'/image';
function box(...parts){const row=el('div',null,'row');row.append(...parts);return row;}
function action(label,fn,style='button'){
  const b=el('button',translate(label),style);b.type='button';
  b.addEventListener('click',async()=>{
    if(b.disabled)return;
    b.disabled=true;
    try{await fn(b);}catch(e){note(b.closest('form,article,section,main')||main(),e.message,'bad');}
    finally{b.disabled=false;}
  });
  return b;
}
function photo(url,title,card=false){
  const img=el('img');img.alt=title;img.loading='lazy';img.decoding='async';
  if(card)img.srcset=url+'?w=480 1x, '+url+'?w=768 2x';
  img.src=card?url+'?w=480':url;
  img.addEventListener('error',()=>{img.replaceWith(el('p',translate('Image unavailable.')));});
  return img;
}
function field(label,input){
  const l=el('label',translate(label));l.append(input);return l;
}
function toggle(label){
  const l=el('label',null,'art-check'),c=el('input');c.type='checkbox';l.append(c,translate(label));
  return {l,c};
}
function closeSharing(close){
  const button=action('×',close,'art-action share-close');
  button.setAttribute('aria-label',translate('Close'));
  return button;
}
function mapLocationNote(){
  return el('p',translate('The map shows only the country or region you choose. We don’t collect your precise location.'),'art-meta');
}
function countryList(all=false){
  const select=el('select');select.add(new Option(translate(all?uiLabel('All countries'):uiLabel('Choose a country or region')),''));
  const names=countries.map(code=>[regionNames.of(code),code]).sort((a,b)=>a[0].localeCompare(b[0]));
  for(const pair of names)select.add(new Option(...pair));
  return select;
}
// Older snapshots can remain public after the original report expires.
// Preserve all paragraphs even when exact section boundaries are unavailable.
export function publicReport(item,data){
  const section=el('section',null,'public-reading deep-reading');
  section.append(el('p',translate('AI-generated interpretation'),'owner-label'));
  if(data){
    if(data.title!==item.title)section.append(el('h2',data.title));
    section.append(reportBody(data,null,null,{publicCopy:true}));
    return section;
  }
  const body=el('div',null,'report-body');
  const blocks=item.reading.trim().split(/\n{2,}/);
  if(blocks.length>1 && blocks[0]===item.title)blocks.shift();
  const questions=[];
  while(blocks.length>1 && /^[^\n]+[?？]$/u.test(blocks.at(-1)))questions.unshift(blocks.pop());
  for(const [index,block] of blocks.entries()){
    const [head,...lines]=block.split('\n');
    if(index && lines.length && head.length<=100 && !/[。.!！]$/u.test(head)){
      body.append(el('h3',head,'reflection-heading'));
      readingParagraphs(body,lines.join('\n'));
    }else readingParagraphs(body,block,index===0);
  }
  if(questions.length){
    const box=el('blockquote'),list=el('ol');
    for(const q of questions)list.append(el('li',q));
    box.append(el('small',pageLocale()==='zh'?'留给自己的问题':uiLabel('Questions to sit with')),list);
    body.append(box);
  }
  section.append(body);
  return section;
}
function textParts(item,detail=false){
  const parts=[];
  if(item.country){
    const place=regionNames.of(item.country);
    parts.push(el('p',pageLocale()==='zh'?`分享自${place}`:pageLocale()==='pt'?'Local de publicação: '+place:pageLocale()==='fr'?'Lieu de partage : '+place:pageLocale()==='ja'?place+'からの投稿':pageLocale()==='de'?'Geteilt aus '+place:pageLocale()==='es'?'Compartido desde '+place:`Shared from ${place}`,'art-meta'));
  }
  if(item.story)parts.push(el(detail?'h2':'h3',translate('Dream as shared')),el('p',item.story,'art-text'));
  if(item.reading)parts.push(el('h3',translate('AI-generated interpretation')),el('p',item.reading,'art-text'));
  if(item.symbols?.length)parts.push(el('h3',translate('Dream symbols')),box(...item.symbols.map(s=>link('/dream-dictionary/'+s,displaySymbol(s),'art-tag'))));
  if(item.themes?.length)parts.push(el('h3',translate('Dream themes')),el('p',item.themes.map(theme=>translate(theme)).join(' · ')));
  return parts;
}
function publicCard(p){
  const a=link(dreamURL(p.id),'','art-tile');
  const body=el('div');
  body.append(el('small',translate('AI-generated artwork')),el('h3',p.title),el('p',day(p.publishedAt)+(p.country?' · '+regionNames.of(p.country):''),'art-meta'),
    box(el('span','♡ '+count(p.likes)),el('span',translate('View dream →'))));
  a.append(photo(imageURL(p.id),p.title,true),body);
  return a;
}
async function browse(target,query){
  const search=el('input');search.type='search';search.name='q';search.maxLength=120;search.placeholder=translate('Search artwork by dream title');search.value=query.get('q')||'';
  const country=countryList(true);country.name='country';country.value=query.get('country')||'';
  const date=el('input');date.name='date';
  const dateFilter=dateField(date,el('label',translate('Date')),query.get('date'));
  const filters=el('form',null,'gallery-filters');
  const submit=el('button',translate('Search'),'button');submit.type='submit';
  const sorts=box();sorts.classList.add('art-sorts');
  const list=el('div',null,'art-grid');
  const status=el('div',null,'art-results');status.setAttribute('role','status');
  const results=el('section');
  const heading=el('div',null,'art-line');heading.append(el('h2',translate('Community gallery')),sorts);
  filters.append(field(uiLabel('Search the gallery'),search),field(uiLabel('Country'),country),dateFilter,submit);
  const symbol=query.get('symbol');
  if(symbol&&/^[a-z0-9-]{1,80}$/.test(symbol)){
    const tag=el('input');
    tag.type='hidden';tag.name='symbol';tag.value=symbol;
    filters.append(tag);
    heading.querySelector('h2').textContent=translate('Dream artwork · ')+displaySymbol(symbol);
  }
  const footer=el('div',null,'art-line');
  results.append(list,status);
  filters.hidden=sorts.hidden=true;
  target.replaceChildren(heading,filters,footer,results);
  let sort=query.get('sort')==='popular'?'popular':'latest',version=0,offset=0;
  for(const [s,label] of [['latest',uiLabel('Latest')],['popular',uiLabel('Popular')],['random',uiLabel('Surprise me')]]){
    const b=action(label,()=>load(s),'art-sort');b.dataset.sort=s;sorts.append(b);
  }
  const jump=document.querySelector('.studio-line a[href="#gallery-body"]');
  function showCommunity(visible){
    target.hidden=!visible;
    if(jump)jump.hidden=!visible;
  }
  async function load(order,more=false){
    if(!filters.hidden&&!filters.reportValidity())return;
    const seq=++version;
    if(order!=='random')sort=order;
    if(!more){offset=0;list.replaceChildren();}
    for(const b of sorts.children)b.setAttribute('aria-pressed',String(b.dataset.sort===order));
    const q=new URLSearchParams(new FormData(filters));
    for(const name of ['q','date','country'])if(!q.get(name))q.delete(name);
    const filtered=!!q.size;
    if(sort==='popular')q.set('sort',sort);
    history.replaceState({},'',location.pathname+(q.size?'?'+q:'')+location.hash);
    q.set('sort',order);q.set('offset',String(offset));
    footer.replaceChildren();
    if(filtered)footer.append(link('/dream-art',translate('Clear filters')));
    status.replaceChildren(el('p',translate('Loading artwork…')));
    try{
      const data=await api('gallery?'+q);
      if(seq!==version)return;
      status.replaceChildren();
      if(data.items.length && order==='random')return location.assign(translatedPath(dreamURL(data.items[0].id)));
      filters.hidden=sorts.hidden=!(filtered||offset||data.items.length);
      list.append(...data.items.map(publicCard));
      offset+=data.items.length;
      showCommunity(!!offset||filtered);
      if(!offset && !filtered)return;
      if(!offset){
        const empty=el('div',null,'art-empty');
        const message=date.value?(pageLocale()==='zh'?day(date.value)+' 没有公开画作。':uiLabel('No artwork was shared on ')+day(date.value)+'.'):translate('No artwork matches these filters.');
        empty.append(el('h3',message));
        const row=box(link('/dream-art',translate('See latest artwork')));
        if(data.nearby)row.append(link('/dream-art?date='+new Date(data.nearby).toISOString().slice(0,10),pageLocale()==='zh'?'查看 '+day(data.nearby)+' 的画作':uiLabel('See artwork from ')+day(data.nearby)));
        empty.append(row);
        status.append(empty);
      }else if(data.more)status.append(action(uiLabel('Load more artwork'),()=>load(sort,true)));
    }catch{
      if(seq!==version)return;
      showCommunity(true);
      status.replaceChildren(el('p',translate("We couldn't load the gallery.")),action(uiLabel('Try again'),()=>load(order,more)));
    }
  }
  filters.addEventListener('submit',e=>{e.preventDefault();load(sort);});
  for(const input of [country,date])input.addEventListener('change',()=>load(sort));
  await load(sort);
  if(['symbol','q','country','date','sort'].some(k=>query.has(k))||location.hash==='#gallery-body')target.scrollIntoView();
}

export function shareSection(item,from){
  if(item?.map && !item.gallery)return 'map';
  if(item?.gallery && !item.map)return 'art';
  return from==='map'?'map':'art';
}
function selectSection(section){
  for(const a of document.querySelectorAll('header [data-target=map],header [data-target=art]')){
    const active=a.dataset.target===section;
    a.classList.toggle('current',active);
    if(active)a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  }
}
async function detail(state,url){
  const from=new URLSearchParams(location.search).get('from');
  let section=shareSection(null,from);
  if(from==='map')selectSection(section);
  const root=main(),id=location.pathname.split('/').pop(),path='gallery/'+resource(id);
  const back=()=>{
    if(section!=='map')return link('/dream-art',translate('Back to art gallery'),'back');
    const a=link('/dream-map',translate('Back to dream map'),'back');
    if(tab.get('mapDetail')===id&&history.length>1){
      tab.drop('mapDetail');
      a.onclick=e=>{e.preventDefault();history.back();};
    }
    return a;
  };
  let item;
  try{item=await api(path);}catch(e){
    if(e.status!==404)throw e;
    root.replaceChildren(el('h1',translate('This dream is unavailable.')),back());return;
  }
  section=shareSection(item,from);
  selectSection(section);
  document.title=item.title+' – '+translate('Shared Dream');
  const article=el('article',null,'art-story');
  const sharedDate=day(item.publishedAt);
  const meta=el('p',(pageLocale()==='zh'?`${sharedDate}分享`:pageLocale()==='pt'?'Publicado em '+sharedDate:pageLocale()==='fr'?'Publié le '+sharedDate:pageLocale()==='ja'?sharedDate+'に公開':pageLocale()==='de'?'Geteilt am '+sharedDate:pageLocale()==='es'?'Compartido el '+sharedDate:`Shared on ${sharedDate}`)+
    (item.hasArt?' · '+translate('AI-generated artwork'):''),'art-meta');
  const likes=el('span',count(item.likes));
  const label=()=>translate(item.liked?uiLabel('Remove like'):uiLabel('Like dream'));
  const like=action(label(),async b=>{
    if(!state.account)return note(article,translate('Sign in to like this dream.'),'',[link('/account',translate('Sign in'))]);
    const r=await api(path+'/like',item.liked?'DELETE':'POST',{});
    item.liked=r.liked;likes.textContent=count(r.likes);b.textContent=label();
  });
  const report=action(uiLabel('Report this dream'),b=>{
    if(!state.account)return note(article,translate('Sign in to report or contact us with a link to this page.'),'',[link('/account',translate('Sign in')),link('/contact',translate('Contact'))]);
    const form=el('form',null,'panel');
    const reason=el('select'),details=el('textarea');details.maxLength=800;
    for(const name of reasons)reason.add(new Option(translate(name),name));
    form.append(el('h3',translate('Tell us what concerns you.')),field(uiLabel('Reason'),reason),field(uiLabel('Additional details (optional)'),details),
      el('p',translate('Include only the details needed to explain the report.')),
      box(action(uiLabel('Send report'),async()=>{
        const r=await api(path+'/report','POST',{reason:reason.value,details:details.value});
        if(r.received)root.replaceChildren(el('h1',translate('We received your report.')),back());
      },'button gold'),action(uiLabel('Cancel'),()=>{form.remove();b.hidden=false;})));
    b.hidden=true;article.append(form);reason.focus();
  },'art-action');
  const own=state.account && item.owner;
  const actions=box(like,likes);
  const session=el('section',null,'owner-reading deep-reading');
  const published=el('div',null,'published-dream');
  const structured=restoreReading(item.reading,item.readingLayout);
  published.append(...textParts({...item,reading:null},true));
  if(item.reading)published.append(publicReport(item,structured));
  if(own){
    const manage=action(uiLabel('Manage sharing'),b=>showEntrySharing(own.entryId,b,undefined,section==='map'?'map':undefined));
    actions.append(manage,el('span',translate(shareReceipt(item)),'art-meta'));
  }else actions.append(report);
  article.append(el('h1',item.title),meta,...(item.hasArt?[photo(imageURL(id),item.title)]:[]),actions,published,session);
  root.replaceChildren(back(),article);
  if(!own){
    root.append(link('/#interpret',pageLocale()==='zh'?'解读我的梦':uiLabel('Interpret my dream'),'button gold'));
    return;
  }
  const reading=own.reading;
  if(!reading){
    root.append(link(url('entry',{entry:own.entryId}),translate('View journal entry'),'button'));
    return;
  }
  if(structured && reading.locked)return;
  const open=link(url('result'),translate(reading.locked?uiLabel('View preview'):uiLabel('Open report')),'button');
  open.onclick=()=>rememberReading(reading);
  root.append(open);
  if(reading.locked || structured)return;
  // Keep private text out of the public snapshot. Read the owner's existing
  // result via the normal authenticated GET, never a generation endpoint.
  try{
    const saved=await api('interpretations/'+resource(reading.id));
    if(saved.locked || !saved.result || saved.status!=='ready')return;
    const data=saved.result,copy=readingText(data).trim();
    const same=copy===item.reading;
    if(same)published.replaceChildren(...textParts({...item,reading:null},true));
    session.append(el('p',translate(same?uiLabel('Shared interpretation'):uiLabel('Your interpretation · Only you can see this section')),'owner-label'));
    if([2,3].includes(data.version))session.append(reportBody(data,null,url));
    else session.append(el('p',copy,'art-text'));
  }catch{note(session,translate('Open your report to view the saved interpretation.'),'bad');}
}
async function choose(target,state,query){
  const id=query.get('entry');
  if(id){
    const entry=await api('journal/'+resource(id));
    const part=el('div',null,'art-studio');
    const mount=el('section');part.append(mount);
    mount.append(link('/dream-art?tab=create',translate('← Choose another dream')),el('h2',entryTitle(entry)),el('p',entry.description,'art-text'));
    target.replaceChildren(part);connectArt(entry,mount);return;
  }
  const {entries}=await api('journal');
  target.append(el('h2',translate('Choose a dream to illustrate')));
  if(!entries.length){
    target.append(el('p',translate('Save a reading or write a dream in your journal first.')),box(link('/#interpret',translate('Start with a dream'),'button gold'),link('/account?view=new',translate('Write a dream'),'button')));return;
  }
  target.append(link('/#interpret',translate('Start with a new dream'),'button'));
  const input=el('input');input.type='search';input.placeholder=translate('Search my journal');input.setAttribute('aria-label',translate('Search my journal'));
  const list=el('div',null,'art-choices');
  const balance=state.imageAllowance;
  if(balance)target.append(el('p',balance.tier==='member'?
    (pageLocale()==='zh'?'本月剩余画作额度 '+balance.remaining+' / '+balance.limit:pageLocale()==='pt'?'Imagens disponíveis neste mês: '+balance.remaining+' de '+balance.limit:pageLocale()==='fr'?'Images disponibles ce mois-ci : '+balance.remaining+' / '+balance.limit:pageLocale()==='ja'?'今月の画像生成残り枚数：'+balance.remaining+' / '+balance.limit+'枚':pageLocale()==='de'?'Diesen Monat noch '+balance.remaining+' von '+balance.limit+' Bildern verfügbar':pageLocale()==='es'?'Imágenes disponibles este mes: '+balance.remaining+' de '+balance.limit:balance.remaining+' of '+balance.limit+' images available this month.'):
    translate(balance.remaining?uiLabel('Your first image is free.'):uiLabel("You've used your free image.")),'art-meta'));
  target.append(input,list);
  function render(){
    const matches=entries.filter(e=>(e.title+' '+e.description).toLowerCase().includes(input.value.trim().toLowerCase()));
    list.replaceChildren(...matches.map(e=>{
      const a=link('/dream-art?tab=create&entry='+resource(e.id),'','art-choice');
      a.append(el('small',e.date||day(e.updatedAt)),el('h3',entryTitle(e)),el('p',e.description.slice(0,120)),el('span',translate('Create dream art →')));
      return a;
    }));
    if(!matches.length)list.append(el('p',translate('No matching dreams.')));
  }
  input.addEventListener('input',render);render();
}
export async function showSharing(id,control,onItems){
  const {items}=await api('gallery/mine?art='+resource(id));
  const item=items.find(i=>i.id===id);
  if(!item)throw Error(translate('This image is no longer available.'));
  return showEntrySharing(item.entryId,control,id,undefined,onItems);
}
export function sharingButton(resolve,label=uiLabel('Sharing settings')){
  return action(label,async b=>showEntrySharing(await resolve(),b),'button');
}
export function shareReceipt(post){
  if(post.status && post.status!=='published')return uiLabel('Submitted for review.');
  if(post.gallery)return post.map?uiLabel('Shared on Dream Map and Dream Art'):uiLabel('Shared in Dream Art');
  return uiLabel('Shared on Dream Map only');
}
const destinations=p=>translate(p.map&&p.gallery?uiLabel('Dream Art and Dream Map'):p.map?uiLabel('Dream Map'):uiLabel('Dream Art'));
const notice=uiLabel('Remove names, addresses and identifying details. Anyone who can see a public dream may save or share a copy.');
const previewParts=p=>[
  el('h3',p.title),...(p.artId?[photo(privateURL(p.artId),p.title)]:[]),...textParts(p)
];
function destinationNote(p){
    if(pageLocale()==='pt')return el('p','Visível na página pública'+(p.map?', no mapa':'')+(p.gallery?' e na galeria':'')+'.','art-meta');
  if(pageLocale()==='fr')return el('p','Visible sur la page publique'+(p.map?' et sur la carte':'')+(p.gallery?' et dans la galerie':'')+'.','art-meta');
  if(pageLocale()==='ja')return el('p',(p.map&&p.gallery?'夢マップとギャラリー':p.map?'夢マップ':'ギャラリー')+'と公開ページに掲載されます。','art-meta');
  if(pageLocale()==='de')return el('p',(p.map&&p.gallery?'Karte und Galerie':p.map?'Traumkarte':'Galerie')+' · Mit öffentlicher Detailseite.','art-meta');
  if(pageLocale()==='es')return el('p',(p.map&&p.gallery?'Mapa y galería':p.map?'Mapa de sueños':'Galería')+' · Incluye una página pública con los detalles.','art-meta');
  if(pageLocale()==='zh'){
    const where=p.map&&p.gallery?'梦境地图和梦境艺术':p.map?'梦境地图':'梦境艺术';
    const country=p.map&&p.gallery?(p.shareCountry||p.galleryCountry?'画廊列表也会显示国家或地区。':'画廊列表不显示国家或地区。'):'';
    return el('p',where+' · 包含公开详情页。'+country,'art-meta');
  }
  return el('p',destinations(p)+(p.map&&p.gallery?
    ' · Both use this public detail page. '+(p.shareCountry||p.galleryCountry?uiLabel('The country also appears in the gallery list.'):uiLabel('The gallery list omits the country.')):
    ' · Includes a public detail page.'),'art-meta');
}

export async function showEntrySharing(entryId,control,artId,initialDestination,onItems){
  const dialog=el('dialog',null,'gallery-main share-dialog');
  dialog.setAttribute('aria-label',translate('Sharing settings'));
  const target=el('section');
  const close=()=>dialog.close();
  let changed=false;
  dialog.append(closeSharing(close),target);
  dialog.addEventListener('close',()=>{
    dialog.remove();
    if(changed && basePath(location.pathname).startsWith('/dreams/'))location.reload();
    else if(changed&&basePath(location.pathname)==='/dream-art'&&new URLSearchParams(location.search).get('tab')==='mine')location.reload();
    else control?.focus();
  },{once:true});
  // Assemble the first view off screen. Don't open a late dialog if the
  // reader has pressed Escape, moved on or navigated away while we fetch.
  const waiting=new AbortController();
  let dismissed=false;
  const dismiss=()=>{dismissed=true;waiting.abort();};
  document.addEventListener('keydown',e=>{if(e.key==='Escape')dismiss();},{signal:waiting.signal});
  document.addEventListener('pointerdown',e=>{if(!control?.contains(e.target))dismiss();},{signal:waiting.signal});
  const obsolete=()=>dismissed || (control && !control.isConnected);
  const render=async message=>{
    const {items,source}=await api('gallery/sharing?entry='+resource(entryId)).catch(error=>{
      if(!obsolete())onItems?.(null);
      throw error;
    });
    if(obsolete())return;
    onItems?.(items);
    const existing=artId&&items.find(p=>p.artId===artId);
    const mapped=items.some(p=>p.map);
    if(!items.length&&!message)return create(null,source,items);
    target.replaceChildren(el('h2',translate('Sharing settings')));
    if(message)target.append(el('p',translate(message)));
    for(const p of items){
      const card=el('article',null,'panel art-share');
      card.append(el('small',translate({published:uiLabel('Public'),pending:uiLabel('Under review'),hidden:uiLabel('Hidden')}[p.status])),destinationNote(p),...previewParts(p));
      if(p.status==='published')card.append(link(dreamURL(p.id)+(p.map && (!p.gallery || initialDestination==='map')?'?from=map':''),translate('View public dream')));
      const controls=box();
      const path='gallery/'+resource(p.id);
      function remove(label,destination){
        controls.append(action(label,()=>{
          const prompt=el('section');
          prompt.append(el('h3',translate('Stop sharing this dream?')),el('p',translate('People may still have copies they saved earlier.')),
            box(action(label,async()=>{
              await api(path+(destination?'?destination='+destination:''),'DELETE');
              changed=true;
              await render(destination?(pageLocale()==='zh'?'已从'+(destination==='map'?'梦境地图':'梦境艺术')+'移除。':uiLabel('Removed from the ')+destination+'.'):uiLabel('Sharing stopped for this post.'));
            },'button gold'),action(uiLabel('Keep'),()=>{prompt.remove();controls.hidden=false;})));
          controls.hidden=true;card.append(prompt);prompt.scrollIntoView({block:'nearest'});
        },'art-action'));
      }
      if(p.map&&p.gallery){remove(uiLabel('Remove from map'),'map');remove(uiLabel('Remove from gallery'),'gallery');}
      remove(uiLabel('Stop all sharing'),'');
      if(p.status!=='hidden'&&((!mapped&&!p.map)||(!p.gallery&&p.artId))){
        const dest=p.map?'gallery':'map';
        controls.prepend(action(dest==='map'?uiLabel('Add to Dream Map'):uiLabel('Add to Dream Art'),()=>{
          const country=countryList(),consent=toggle(uiLabel('I agree to share this preview in both places.'));
          const panel=el('section',null,'panel art-share');
          const next={...p,map:true,gallery:true};
          const details=el('div');
          function update(){
            next.country=p.country||country.value;
            consent.c.checked=false;
            details.replaceChildren(destinationNote(next),...previewParts(next));
          }
          panel.append(el('h2',translate('Public preview')));
          if(!p.country){panel.append(field(uiLabel('Choose a country to show with your dream.'),country),mapLocationNote());country.onchange=update;}
          update();
          panel.append(details,el('p',translate(notice)),consent.l,box(action(uiLabel('Confirm sharing'),async()=>{
            if(!next.country||!consent.c.checked)return note(panel,translate('Choose a country and confirm the preview.'),'bad');
            for(const [label,value] of [['Dream title',next.title],['Dream text',next.story],['AI interpretation',next.reading]]){
              const hit=findContact(value);
              if(!hit)continue;
              const status=note(panel,translate(label)+' · '+translate('Check the public text for contact details or links.'),'bad');
              status.append(el('mark',value.slice(hit.start,hit.end)));
              status.scrollIntoView({block:'nearest'});
              return;
            }
            await api(path,'PATCH',{destination:dest,country:next.country,consent:true});
            changed=true;await render(shareReceipt(next));
          },'button gold'),action(uiLabel('Cancel'),()=>render())));
          target.replaceChildren(panel);dialog.scrollTop=0;
        }));
      }
      if(p.map && p.story && p.status==='published'){
        const replaceArt=artId && !existing && artId!==p.artId;
        controls.prepend(action(replaceArt?uiLabel('Use this artwork on the map'):!p.artId?uiLabel('Edit dream or add artwork'):uiLabel('Edit public dream'),
          ()=>create(p,source,items,replaceArt?artId:null),'button gold'));
      }
      card.append(controls);target.append(card);
    }
    if(!existing&&(!mapped||artId))target.append(action(items.length?uiLabel('Share another version'):uiLabel('Share this dream'),()=>create(null,source,items)));
    dialog.scrollTop=0;
  };
  async function create(post,source,items,requestedArt){
    if(post || (initialDestination==='map' && !artId)){
      const [entry,art,saved]=await Promise.all([
        api('journal/'+resource(entryId)),api('art?entry='+resource(entryId)),
        source && !source.locked?api('interpretations/'+resource(source.id)):null
      ]);
      const images=art.items.filter(a=>a.status==='ready' && !items.some(p=>p.id!==post?.id && p.artId===a.id));
      if(requestedArt && !images.some(a=>a.id===requestedArt))throw Error(translate('This image is no longer available.'));
      const reading=saved && !saved.locked && saved.result?readingText(saved.result).trim():'';
      if(obsolete())return;
      const fitStory=mapPreview(target,entry,close,async result=>{
        changed=true;
        if(!post && !items.length && onItems){
          onItems([result]);
          close();
          return;
        }
        await render(shareReceipt(result));
      },{post,reading,images,requestedArt,locked:!!source?.locked});
      dialog.scrollTop=0;
      return fitStory;
    }
    const [entry,art]=await Promise.all([api('journal/'+resource(entryId)),api('art?entry='+resource(entryId))]);
    const ready=art.items.filter(a=>a.status==='ready');
    await sharing(target,entry,ready,artId,close,async p=>{
      changed=true;
      if(control&&artId)control.textContent=translate('Manage sharing');
      await render(shareReceipt(p));
    });
    dialog.scrollTop=0;
  }
  try{
    const fitStory=await render();
    if(obsolete())return;
    document.body.append(dialog);
    dialog.showModal();
    fitStory?.();
  }catch(e){
    dialog.remove();
    if(!obsolete())throw e;
  }finally{waiting.abort();}
}

// A new share includes the newest available image. Editing a public snapshot
// must never opt a reader into publishing new private content.
export function mapShareDefaults({post,reading,locked,images,requestedArt}){
  const readable=!!reading && !locked && reading.length<=8000;
  const newest=images.reduce((latest,image)=>!latest || image.createdAt>latest.createdAt?image:latest,null);
  const chosen=requestedArt || (post?post.artId:newest?.id);
  const artId=images.some(image=>image.id===chosen)?chosen:null;
  return {readable,include:readable && (!post || post.reading===reading),
    artId,gallery:!!artId && (!post || !!post.gallery)};
}

// The editable form is the public preview. Existing posts start from their
// public snapshot, never from later private edits to the journal.
function checkPublicText(status,title,story,reading,include,showReading){
  status.querySelector(':scope > .slot-feedback')?.remove();
  for(const [label,input] of [['Dream title',title],['Dream text',story]]){
    const hit=findContact(input?.value);
    if(!hit)continue;
    const message=hit.kind==='email'?'Remove the highlighted email address.':
      hit.kind==='phone'?'Remove the highlighted phone number.':'Remove the highlighted text.';
    const warning=note(status,translate(label)+' · '+translate(message),'bad');
    input.setAttribute('aria-invalid','true');
    input.focus();
    input.setSelectionRange(hit.start,hit.end);
    input.scrollIntoView({block:'nearest'});
    input.addEventListener('input',()=>{
      input.removeAttribute('aria-invalid');
      warning.remove();
    },{once:true});
    return false;
  }
  const hit=include.checked&&findContact(reading);
  if(!hit)return true;
  const warning=note(status,translate('The highlighted details are in your interpretation.'),'bad',[
    action('Exclude interpretation',()=>include.click(),'art-action')
  ]);
  include.addEventListener('change',()=>warning.remove(),{once:true});
  showReading(hit);
  return false;
}

function mapPreview(target,entry,close,onShared,{post,reading='',images=[],saveDraft,temporaryId,requestedArt,locked}){
  const form=el('form',null,'art-share map-preview');
  const title=el('input'),story=el('textarea'),country=countryList();
  title.maxLength=100;story.maxLength=2000;
  title.value=post?.title||(entry.title||'').slice(0,100);
  story.value=post?.story||entry.description;
  if(post)country.value=post.country;
  title.required=story.required=country.required=true;
  const publish=el('button',null,'button gold');
  publish.type='submit';
  const body=el('div',null,'map-fields');
  const footer=el('div',null,'map-confirm');
  form.append(el('h2',translate(post?'Edit public dream':'Share on Dream Map')),body,footer);
  story.rows=3;
  story.id='map-story';
  function fitStory(){
    story.style.height='';
    if(story.classList.contains('expanded')){
      story.style.height=(story.scrollHeight+story.offsetHeight-story.clientHeight)+'px';
    }else expand.hidden=story.scrollHeight<=story.clientHeight+1;
  }
  const expand=action('Show full dream',button=>{
    const expanded=story.classList.toggle('expanded');
    button.setAttribute('aria-expanded',String(expanded));
    button.textContent=translate(expanded?'Show less':'Show full dream');
    fitStory();
    story.scrollTop=0;
  },'art-action');
  expand.setAttribute('aria-controls',story.id);
  expand.setAttribute('aria-expanded','false');
  const text=el('div',null,'map-story');
  const frame=el('span',null,'map-story-frame');
  frame.append(story);
  text.append(field('Dream text',frame),expand);
  body.append(field('Dream title',title),text,field('Country or region',country));
  const defaults=mapShareDefaults({post,reading,locked,images,requestedArt});
  const adjust=el('details',null,'map-adjust');
  adjust.append(el('summary',translate('Adjust sharing')));
  const include=toggle('Include my interpretation');
  const preview=el('details',null,'map-reading'),copy=el('div',reading,'art-text');
  if(defaults.readable){
    include.c.checked=defaults.include;
    preview.append(el('summary',translate('Preview')),copy);
    preview.hidden=!include.c.checked;
    include.c.onchange=()=>{preview.hidden=!include.c.checked;preview.open=false;copy.textContent=reading;};
    adjust.append(include.l,preview);
  }else if(reading && !locked)body.append(el('p',translate('This interpretation exceeds the 8,000-character sharing limit and will stay private.')));
  if(post?.reading && !include.c.checked){
    body.append(el('p',translate('The previously shared interpretation will be removed unless you select the current one.')));
  }
  const attach=toggle('Include artwork'),gallery=toggle('Also show in Dream Art');
  const showCountry=toggle('Show country in the gallery list');
  const picture=el('select');
  if(images.length){
    const art=el('div',null,'map-selection');
    const thumb=el('span',null,'map-thumb');
    const options=el('div',null,'map-art-options');
    images.forEach((a,i)=>picture.add(new Option(a.id===post?.artId
      ?translate('Currently shared'):translate('Artwork')+' '+(i+1),a.id)));
    attach.c.checked=!!defaults.artId;
    if(attach.c.checked)picture.value=defaults.artId;
    gallery.c.checked=defaults.gallery;
    showCountry.c.checked=!!post?.galleryCountry;
    function reflectArt(){
      if(!attach.c.checked)gallery.c.checked=false;
      if(!gallery.c.checked)showCountry.c.checked=false;
      options.hidden=!attach.c.checked;
      showCountry.l.hidden=!gallery.c.checked;
      art.hidden=!attach.c.checked;
    }
    function previewArt(){
      const src=privateURL(picture.value)+(temporaryId?'?reading='+resource(temporaryId):'');
      thumb.replaceChildren(photo(src,translate('Selected artwork')));
    }
    attach.c.onchange=gallery.c.onchange=reflectArt;
    picture.onchange=previewArt;
    art.append(thumb,images.length>1?field('Artwork',picture):el('span',translate('Artwork')));
    body.append(art);
    options.append(gallery.l,showCountry.l);
    adjust.append(attach.l,options);
    reflectArt();
    previewArt();
  }
  if(defaults.readable||images.length)body.append(adjust);
  const disclosure=el('p',null,'art-meta');
  disclosure.setAttribute('role','status');
  function describe(){
    const scope=attach.c.checked
      ?include.c.checked?'Your dream, interpretation and artwork will be public.':'Your dream and artwork will be public.'
      :include.c.checked?'Your dream and interpretation will be public.':'Only your dream text will be public.';
    disclosure.textContent=[translate(scope),gallery.c.checked?translate('Also in Dream Art.'):'',
      translate('No precise location is shown.')].filter(Boolean).join(['zh','ja'].includes(pageLocale())?'':' ');
    publish.textContent=translate(!post?'Confirm sharing':post.gallery && !gallery.c.checked
      ?'Update map and remove from gallery':'Save changes');
  }
  describe();form.addEventListener('change',describe);
  footer.append(disclosure);
  if(saveDraft)body.append(el('p',translate('Confirming also saves a private copy in your journal.'),'art-meta'));
  footer.append(box(action('Cancel',close),publish));
  let requestKey=crypto.randomUUID();
  form.addEventListener('input',()=>{requestKey=crypto.randomUUID();});
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    if(publish.disabled)return;
    const payload={requestKey,map:true,gallery:gallery.c.checked,consent:true,shareText:true,
      ...(post && {revision:post.revision}),
      ...(include.c.checked && {shareReading:true,reading}),
      ...(attach.c.checked && picture.value && {artwork:true,artId:picture.value,shareCountry:gallery.c.checked && showCountry.c.checked}),
      title:title.value.trim(),story:story.value.trim(),country:country.value};
    if(!payload.title||!payload.story)return note(footer,translate('Add a title and dream text.'),'bad');
    if(!checkPublicText(footer,title,story,reading,include.c,({start,end})=>{
      adjust.open=preview.open=true;
      const mark=el('mark',reading.slice(start,end));
      copy.replaceChildren(reading.slice(0,start),mark,reading.slice(end));
      mark.scrollIntoView({block:'center'});
    }))return;
    const fields=Array.from(form.elements);
    for(const input of fields)input.disabled=true;
    try{
      const saved=entry.id?entry:await saveDraft();
      if(!form.isConnected)return;
      const result=await api(post?'gallery/'+resource(post.id):'gallery',post?'PATCH':'POST',
        {...payload,entryId:saved.id,version:saved.updatedAt});
      await onShared({...result,map:true,gallery:payload.gallery});
    }catch(error){note(footer,error.message,'bad');}
    finally{for(const input of fields)input.disabled=false;}
  });
  target.replaceChildren(form);
  story.addEventListener('input',fitStory);
  const dialog=form.closest('dialog');
  function mounted(){
    fitStory();
    window.addEventListener('resize',fitStory);
    dialog.addEventListener('close',()=>window.removeEventListener('resize',fitStory),{once:true});
  }
  if(dialog.open)mounted();
  else return mounted;
}

export function showMapDraftSharing(reading,control,accountId,onItems,save){
  const dialog=el('dialog',null,'gallery-main share-dialog');
  dialog.setAttribute('aria-label',translate('Share on Dream Map'));
  const target=el('section');
  const close=()=>dialog.close();
  dialog.append(closeSharing(close),target);
  dialog.addEventListener('close',()=>{dialog.remove();control.focus();},{once:true});
  const draft={title:(reading.title||'').slice(0,120),description:reading.originalDream};
  const mounted=mapPreview(target,draft,close,post=>{
    onItems([{...post,map:true}]);
    close();
  },{
    reading:!reading.locked && reading.result?readingText(reading.result).trim():'',
    images:reading.temporaryArt?.status==='ready'?[reading.temporaryArt]:[],
    temporaryId:reading.id,locked:reading.locked,
    saveDraft:async()=>{
      if(save)return save();
      const saved=await api('journal','POST',{
        requestKey:reading.id,expectedOwner:accountId,title:draft.title,description:draft.description,
      });
      reading.mapEntryId=saved.id;
      return saved;
    }
  });
  document.body.append(dialog);
  dialog.showModal();
  mounted();
}

function symbolPicker(){
  const selected=new Map();
  const picker=el('select'),chips=box();
  const container=el('div');
  container.append(field(uiLabel('Related symbols (optional, up to 3)'),picker),chips);
  picker.disabled=true;
  picker.add(new Option(translate('Loading symbols…'),''));
  function refresh(){
    chips.replaceChildren();
    for(const [slug,name] of selected){
      const remove=action(name+' ×',()=>{selected.delete(slug);refresh();picker.focus();},'art-tag');
      remove.setAttribute('aria-label',(pageLocale()==='zh'?'移除':uiLabel('Remove '))+name);
      chips.append(remove);
    }
    for(const option of picker.options)option.disabled=selected.has(option.value);
    picker.value='';
    picker.disabled=selected.size===3;
  }
  picker.addEventListener('change',()=>{
    if(picker.value)selected.set(picker.value,picker.selectedOptions[0].text);
    refresh();
  });
  loadDictionary().then(entries=>{
    picker.replaceChildren(new Option(translate('Choose a symbol'),''));
    for(const {slug,title} of entries)picker.add(new Option(pageLocale()==='pt'?ptName(slug):pageLocale()==='fr'?frName(slug):pageLocale()==='ja'?jaName(slug):pageLocale()==='de'?deName(slug):pageLocale()==='es'?esName(slug):pageLocale()==='zh'?symbolNames[slug]||title:title,slug));
    refresh();
  }).catch(()=>{picker.replaceChildren(new Option(translate('Symbols unavailable'),''));});
  return {container,selected};
}
async function sharing(target,entry,images,artId,close,onShared){
  const form=el('form',null,'panel art-share');
  const title=el('input');title.maxLength=100;title.placeholder=translate('A public title');title.required=true;
  const story=el('textarea'),reading=el('textarea'),region=countryList();
  story.maxLength=2000;reading.maxLength=8000;
  const text=toggle(uiLabel('Dream text')),ai=toggle(uiLabel('AI interpretation')),country=toggle(uiLabel('Show country in the gallery list'));
  const map=toggle(uiLabel('Share on Dream Map')),gallery=toggle(uiLabel('Share in the art gallery'));
  const tags=symbolPicker(),topics=themes.map(t=>toggle(t));
  const consent=toggle(uiLabel('I agree to make this preview public in the places I selected.'));
  form.append(el('h2',translate('Sharing settings')),el('p',translate('Sharing is off by default. Your private reflections are never included.')),map.l);
  if(images.length)form.append(gallery.l);
  const place=field(uiLabel('Choose a country to show with your dream.'),region);
  const locationNote=mapLocationNote();
  form.append(country.l,place,locationNote,field(uiLabel('Public title (required)'),title));
  function destinationsChanged(){
    country.l.hidden=!gallery.c.checked;
    const needed=map.c.checked||(gallery.c.checked&&country.c.checked);
    locationNote.hidden=!map.c.checked;place.hidden=!needed;region.required=needed;
  }
  map.c.onchange=gallery.c.onchange=country.c.onchange=destinationsChanged;
  destinationsChanged();
  const picture=el('select'),thumb=el('div');
  if(images.length){
    picture.add(new Option(translate('No artwork'),''));
    images.forEach((a,i)=>picture.add(new Option(translate('Artwork')+' '+(i+1),a.id)));
    picture.value=artId||'';
    picture.onchange=()=>thumb.replaceChildren(...(picture.value?[photo(privateURL(picture.value),translate('Selected artwork'))]:[]));
    picture.onchange();form.append(field(uiLabel('Artwork'),picture),thumb);
  }
  function option(toggle,input){
    input.hidden=true;
    input.setAttribute('aria-label',(pageLocale()==='zh'?'公开':uiLabel('Public '))+toggle.l.textContent);
    toggle.c.onchange=()=>{input.hidden=!toggle.c.checked;input.required=toggle.c.checked;};
    form.append(toggle.l,input);
  }
  story.value=entry.description;
  option(text,story);
  if(entry.latestInterpretationId){
    const {result,locked}=await api('interpretations/'+resource(entry.latestInterpretationId));
    if(!locked){
      reading.value=readingText(result);
      if(reading.value.length>reading.maxLength){
        form.append(el('p',translate('This interpretation exceeds the 8,000-character sharing limit and will stay private.'),'art-meta'));
      } else {
        reading.readOnly=true;option(ai,reading);
      }
    }
  }
  form.append(tags.container,el('p',translate('Themes (optional)')),box(...topics.map(t=>t.l)),el('p',translate(notice),'art-meta'));
  const confirm=el('section',null,'panel art-share');confirm.hidden=true;
  const preview=el('button',translate('Preview public dream'),'button gold');preview.type='submit';
  form.append(box(preview,action(uiLabel('Cancel'),close)));
  form.addEventListener('submit',event=>{
    event.preventDefault();
    const payload={requestKey:crypto.randomUUID(),entryId:entry.id,artId:picture.value||undefined,version:entry.updatedAt,title:title.value.trim(),artwork:!!picture.value,
      map:map.c.checked,gallery:gallery.c.checked,shareText:text.c.checked,shareReading:ai.c.checked,shareCountry:gallery.c.checked&&country.c.checked,
      story:text.c.checked?story.value.trim():undefined,reading:ai.c.checked?reading.value:undefined,country:region.required?region.value:undefined,
      symbols:[...tags.selected.keys()],themes:themes.filter((t,i)=>topics[i].c.checked)};
    if(!payload.map&&!payload.gallery)return note(form,translate('Choose where to share this dream.'),'bad');
    if(!payload.title)return note(form,translate('Enter a public title.'),'bad');
    if(payload.gallery&&!payload.artwork)return note(form,translate('Choose an artwork for the gallery.'),'bad');
    if(!payload.artwork&&!payload.story&&!payload.reading)return note(form,translate('Include dream text, an interpretation or artwork.'),'bad');
    if(payload.map&&!checkPublicText(form,title,text.c.checked?story:null,reading.value,ai.c,({start,end})=>{
      reading.focus();
      reading.setSelectionRange(start,end);
      reading.scrollIntoView({block:'center'});
    }))return;
    consent.c.checked=false;
    confirm.replaceChildren(el('h2',translate('Public preview')),destinationNote(payload),...previewParts(payload),
      el('p',translate(notice),'art-meta'),el('p',translate('Dreams that pass automatic checks go public immediately. Other submissions stay private during review.')),consent.l,
      box(action(uiLabel('Confirm sharing'),async()=>{
        if(!consent.c.checked)return note(confirm,translate('Confirm your preview before sharing.'),'bad');
        const r=await api('gallery','POST',{...payload,consent:true});
        await onShared({...r,map:payload.map,gallery:payload.gallery});
      },'button gold'),action(uiLabel('Edit selection'),()=>{confirm.hidden=true;form.hidden=false;title.focus();})));
    form.hidden=true;confirm.hidden=false;target.closest('dialog').scrollTop=0;
  });
  target.replaceChildren(form,confirm);
}
async function mine(target,query){
  const selected=query.get('art');
  const grid=el('div',null,'art-grid'),more=el('div',null,'art-results');
  target.append(el('h2',translate('My artwork')),el('p',translate('Only you can see private artwork. Sharing is optional.'),'art-meta'),grid,more);
  let offset=0;
  async function load(){
    const r=await api('gallery/mine?offset='+offset+(selected?'&art='+resource(selected):''));
    more.replaceChildren();
    if(!r.items.length && !offset)more.append(el('p',selected?translate('Artwork unavailable.'):translate('No saved artwork yet.')),link('/dream-art?tab=create',translate('Choose a dream to illustrate'),'button gold'));
    if(selected&&query.get('share')==='1'&&r.items[0]?.id===selected&&!r.items[0].post)await showSharing(selected);
    for(const item of r.items){
      const a=el('article',null,'art-tile');
      const body=el('div');
      const status={published:uiLabel('Public'),pending:uiLabel('Under review'),hidden:uiLabel('Hidden')}[item.status]||uiLabel('Private');
      body.append(el('small',translate(status)+' · '+day(item.createdAt)),el('h3',item.title||translate('Untitled dream')));
      const actions=box(link('/account?view=entry&entry='+resource(item.entryId)+'#art',translate('Open dream')),link(privateURL(item.id)+'?download=1',translate('Download JPG')));
      body.append(actions);
      if(item.post){
        body.append(el('p',destinations(item)+' · '+item.publicTitle,'art-meta'));
        if(item.status==='published')body.append(link(dreamURL(item.post),translate('View public dream')));
      }
      body.append(action(item.post?uiLabel('Manage sharing'):uiLabel('Share artwork'),b=>showSharing(item.id,b)));
      a.append(photo(privateURL(item.id),item.title||translate('My dream illustration')),body);grid.append(a);
    }
    if(selected)more.append(link('/dream-art?tab=mine',translate('View all my artwork')));
    offset+=r.items.length;
    if(r.more)more.append(action(uiLabel('Load more artwork'),load));
  }
  await load();
}
async function review(target,query){
  const reports=query.get('queue')==='reports';
  target.append(el('h2',translate('Gallery review')),box(link('/dream-art?tab=review',translate('Flagged submissions'),reports?'':'current'),
    link('/dream-art?tab=review&queue=reports',translate('Reports'),reports?'current':'')));
  const list=el('div',null,'art-review');target.append(list);
  const selected=new Map();
  const batch=action(uiLabel('Approve selected'),async()=>{
    for(const [item,card] of selected)await decide(item,card,'approve');
  },'button gold');
  if(!reports)target.append(batch);
  function refresh(){
    batch.textContent=translate('Approve selected')+' ('+selected.size+')';
    batch.hidden=!selected.size;
  }
  refresh();
  async function decide(item,card,action){
    await api('gallery/'+item.id+'/review','POST',{action,reportIds:item.reports?.map(r=>r.id)});
    selected.delete(item);card.remove();refresh();
    if(!list.children.length)location.reload();
  }
  const offset=Number(query.get('offset'))||0;
  const {items,more}=await api('gallery/review?queue='+(reports?'reports':'pending')+'&offset='+offset);
  if(!items.length)list.append(el('p',translate('Nothing waiting for review.')));
  for(const item of items){
    const card=el('article',null,'panel');
    card.append(el('small',translate(item.status==='published'?uiLabel('Public · reported'):item.reason||uiLabel('Pending review'))),el('h3',item.title),
      el('p',destinations(item)),...(item.hasArt?[photo('/api/gallery/'+item.id+'/preview',item.title)]:[]),...textParts(item));
    for(const report of item.reports||[])card.append(el('strong',translate(report.reason)),el('p',report.details||translate('No additional details.')));
    if(!reports){
      const choice=toggle(uiLabel('Select for approval'));
      choice.c.addEventListener('change',()=>{if(choice.c.checked)selected.set(item,card);else selected.delete(item);refresh();});
      card.append(choice.l);
    }
    card.append(box(action(reports?uiLabel('Dismiss reports'):uiLabel('Approve'),()=>decide(item,card,reports?'dismiss':'approve'),'button gold'),
      action(reports?uiLabel('Take down'):uiLabel('Reject'),()=>decide(item,card,reports?'hide':'reject'))));
    list.append(card);
  }
  const path='/dream-art?tab=review&queue='+(reports?'reports':'pending')+'&offset=';
  if(offset)target.append(link(path+Math.max(0,offset-12),translate('Previous page'),'button'));
  if(more)target.append(link(path+(offset+12),translate('Next page'),'button'));
}
export async function connectGallery({id,state,query,url}){
  if(id==='shared')return detail(state,url);
  const requested=query.get('tab');
  const target=document.querySelector('#gallery-body');
  if(document.querySelector('.studio-collection')){
    updateArtLinks(state);
    return browse(target,query);
  }
  const nav=box(back(),link('/dream-art?tab=create',translate('Create')),link('/dream-art?tab=mine',translate('My artwork')));
  target.before(nav);target.replaceChildren();
  if(!state.account){
    if(requested==='create'){
      const recent=tab.get('result')&&Number(tab.get('resultUntil'))>Date.now();
      target.append(el('h1',translate('Create dream art')),el('p',translate('Read your first interpretation without signing in. Sign in to save it and create your first picture for free.'),'lead'),
        box(link(recent?'/dream-interpretation?view=result':'/#interpret',recent?translate('Open my reading'):translate('Start with a dream'),'button gold'),link('/account?next=create',translate('Sign in to open my journal'))));
      return;
    }
    target.append(el('h1',translate('Dream Art')),el('p',translate('Sign in to continue.'),'lead'),
      box(link('/account?next='+requested,translate('Sign in'),'button gold'),link('/#interpret',translate('Start with a dream'))));return;
  }
  if(requested==='mine')return mine(target,query);
  if(requested==='review'&&state.canReviewArt)return review(target,query);
  if(requested==='create')return choose(target,state,query);
  target.append(el('h1',translate('This page is unavailable.')));
}
