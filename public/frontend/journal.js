import {ptName} from './portuguese-symbols.js';
import {frName} from './french-symbols.js';
import {jaName} from './japanese-symbols.js';
import {deName} from './german-symbols.js';
import {esName} from './spanish-symbols.js';
import {uiLabel} from './ui-label.js';
import {symbolNames} from './chinese-symbols.js';
import {element as el,link,note} from './dom.js';
import {api,resource} from './integration-api.js';
import {readingSharing} from './reading-sharing.js';
import {readingParagraphs,reportBody} from './deep-reading.js';

import {formatLocale,pageLocale} from './locale.js';
import {translate} from './zh.js';

const dateLabel=(day,options={dateStyle:'medium'})=>new Date(day+'T12:00:00Z').toLocaleDateString(formatLocale(),{...options,timeZone:'UTC'});
const dreamCount=count=>pageLocale()==='pt'?count+(count===1?' sonho':' sonhos'):pageLocale()==='fr'?count+(count>1?' rêves':' rêve'):pageLocale()==='ja'?count+'件の夢':pageLocale()==='de'?count+(count===1?' Traum':' Träume'):pageLocale()==='es'?count+(count===1?' sueño':' sueños'):pageLocale()==='zh'?`${count} 条梦境`:count+(count===1?' dream':' dreams');
const dayOf=e=>e.date||new Date(e.recordedAt||e.updatedAt).toISOString().slice(0,10);
const titleOf=e=>e.title.trim()||e.description.trim().split(/[.!?。！？\n]/)[0].slice(0,54)||translate('Untitled dream');
function button(text,run,cls='jr-link'){
  const b=el('button',translate(text),cls);
  b.type='button';
  b.addEventListener('click',run);
  return b;
}
function labelled(control,label){
  control.setAttribute('aria-label',translate(label));
  return control;
}
function select(label,items){
  const s=labelled(el('select'),label);
  for(const [value,text] of items)s.add(new Option(translate(text),value));
  return s;
}
function download(name,body,type='text/plain'){
  const path=URL.createObjectURL(new Blob([body],{type:type+';charset=utf-8'}));
  const a=link(path,translate('Download'));
  a.download=name;
  a.click();
  setTimeout(()=>URL.revokeObjectURL(path),30000);
}

function favorite(entry,state,mount,refresh){
  const b=button('',async()=>{
    b.disabled=true;
    try{
      const result=await api('journal/'+resource(entry.id)+'/favorite','PATCH',{
        expectedOwner:state.account.id,favorite:!entry.favorite
      });
      entry.favorite=result.favorite;
      update();
      refresh?.();
    }catch(err){note(mount,err.message,'bad');}
    finally{b.disabled=false;}
  },'jr-star');
  const update=()=>{
    b.textContent=entry.favorite?'★':'☆';
    b.title=entry.favorite?translate('Remove from favorites'):translate('Add to favorites');
    labelled(b,translate('Favorite')+' '+titleOf(entry)).setAttribute('aria-pressed',String(entry.favorite));
  };
  update();
  return b;
}

function settings(state,preferences,entries){
  const section=el('section',null,'jr-box jr-settings');
  section.id='journal-settings';
  const label=el('label',translate('Auto-save readings')),check=el('input');
  check.type='checkbox';
  check.checked=preferences.autoSave;
  label.append(check);
  const hint=el('p',translate('Save new full readings here until you delete them. You can choose 24 hours for an individual reading. Saved previews stay in your account until completed or deleted.'));
  hint.id='jr-save-help';
  check.setAttribute('aria-describedby',hint.id);
  check.onchange=async()=>{
    check.disabled=true;
    try{
      const data=await api('journal/preferences','PATCH',{autoSave:check.checked,expectedOwner:state.account.id});
      preferences.autoSave=data.autoSave;
      note(section,check.checked?translate('New full readings will be saved.'):translate('Auto-save is off. Existing entries are unchanged.'));
    }catch(error){note(section,error.message,'bad');}
    finally{check.checked=preferences.autoSave;check.disabled=false;}
  };
  section.append(label,hint);
  if(entries.length){
    const exportBox=el('details');
    exportBox.append(el('summary',translate('Export journal')),el('p',translate('Download all dream texts, dates, moods and favorites as a private file. Download art and complete readings from each entry.')));
    exportBox.append(button(uiLabel('Download JSON'),()=>download('dream-journal.json',JSON.stringify(entries.map(e=>({
      date:dayOf(e),title:e.title,dream:e.description,mood:e.mood,favorite:e.favorite
    })),null,2),'application/json')));
    section.append(exportBox);
  }
  return section;
}

function calendar(month,entries,selected,changeMonth,chooseDay){
  const box=el('section',null,'jr-box jr-calendar');
  const header=el('div',null,'jr-month');
  const label=dateLabel(month+'-01',{month:'long',year:'numeric'});
  const start=new Date(month+'-01T00:00:00Z');
  const move=n=>{
    const d=new Date(start);
    d.setUTCMonth(d.getUTCMonth()+n);
    changeMonth(d.toISOString().slice(0,7));
  };
  header.append(labelled(button('‹',()=>move(-1)),uiLabel('Previous month')),el('h2',label),labelled(button('›',()=>move(1)),uiLabel('Next month')));
  const grid=el('div',null,'jr-days');
  const weekdays=pageLocale()==='pt'?['dom.','seg.','ter.','qua.','qui.','sex.','sáb.']:pageLocale()==='fr'?['dim.','lun.','mar.','mer.','jeu.','ven.','sam.']:pageLocale()==='ja'?['日','月','火','水','木','金','土']:pageLocale()==='de'?['So','Mo','Di','Mi','Do','Fr','Sa']:pageLocale()==='es'?['Do','Lu','Ma','Mi','Ju','Vi','Sá']:pageLocale()==='zh'?['日','一','二','三','四','五','六']:['Su','Mo','Tu','We','Th','Fr','Sa'];
  for(const day of weekdays)grid.append(el('small',day));
  for(let i=0;i<start.getUTCDay();i++)grid.append(el('span'));
  const dates=new Map();
  for(const entry of entries)dates.set(dayOf(entry),(dates.get(dayOf(entry))||0)+1);
  const end=new Date(start);
  end.setUTCMonth(end.getUTCMonth()+1,0);
  for(let d=1;d<=end.getUTCDate();d++){
    const day=month+'-'+String(d).padStart(2,'0'),count=dates.get(day);
    if(!count){grid.append(el('span',String(d)));continue;}
    const b=button(String(d),()=>chooseDay(selected===day?'':day));
    b.title=dateLabel(day)+' · '+dreamCount(count);
    labelled(b,b.title).setAttribute('aria-pressed',String(day===selected));
    grid.append(b);
  }
  box.append(header,grid);
  return box;
}

async function review(target,month,entries,url,state){
  const portuguese=pageLocale()==='pt';
  const french=pageLocale()==='fr';
  const japanese=pageLocale()==='ja';
  const german=pageLocale()==='de';
  const spanish=pageLocale()==='es';
  const chinese=pageLocale()==='zh';
  const heading=dateLabel(month+'-01',{month:'long',year:'numeric'});
  target.append(el('h2',translate('Monthly review')),el('small',heading));
  if(state.membership?.status!=='active'){
    target.append(el('p',translate('Explore recurring scenes, feelings and symbols across your saved dreams with membership.')),link(url('plans'),translate('View plans ↗')));
    return;
  }
  const status=el('p',translate('Finding patterns…'));
  target.append(status);
  try{
    const report=await api('journal/insights?month='+month);
    status.remove();
    if(!report.total){
      target.append(el('p',translate('No dreams recorded this month. Choose another month or write a dream.')));
      return;
    }
    const {total,nights,moods,symbols,patterns}=report;
    const summary=portuguese?dreamCount(total)+' em '+nights+(nights===1?' noite':' noites'):french?dreamCount(total)+' sur '+nights+(nights>1?' nuits':' nuit'):japanese?nights+'晩で'+dreamCount(total)+'を記録':german?dreamCount(total)+' in '+nights+(nights===1?' Nacht':' Nächten'):spanish?dreamCount(total)+' en '+nights+(nights===1?' noche':' noches'):chinese?`${nights} 晚记录了 ${dreamCount(total)}`:dreamCount(total)+' across '+nights+(nights===1?' night':' nights');
    const lines=[heading,summary];
    target.append(el('p',summary,'jr-total'));
    const previous=new Date(month+'-01T00:00:00Z');
    previous.setUTCMonth(previous.getUTCMonth()-1);
    const prior=previous.toISOString().slice(0,7);
    const older=entries.filter(e=>dayOf(e).startsWith(prior)).length;
    if(older){
      const difference=Math.abs(total-older);
      const trend=portuguese?(total===older?'Mesmo número de sonhos do mês passado.':dreamCount(difference)+(total>older?' a mais':' a menos')+' em relação ao mês passado.'):french?(total===older?'Autant de rêves que le mois dernier.':dreamCount(difference)+(total>older?' de plus':' de moins')+' que le mois dernier.'):japanese?(total===older?'先月と同じ件数です。':'先月より'+difference+'件'+(total>older?'増えました。':'減りました。')):german?(total===older?'Genauso viele Träume wie im Vormonat.':dreamCount(difference)+(total>older?' mehr':' weniger')+' als im Vormonat.'):spanish?(total===older?'El mismo número de sueños que el mes pasado.':dreamCount(difference)+(total>older?' más':' menos')+' que el mes pasado.'):chinese
        ? total===older?'梦境记录数与上月相同。':`比上个月${total>older?'多':'少'}记录了 ${dreamCount(difference)}。`
        : total===older?uiLabel('Same number of dreams as last month.'):difference+(total>older?' more':' fewer')+' than in '+dateLabel(prior+'-01',{month:'long'})+'.';
      target.append(el('small',trend));lines.push(trend);
    }
    const tagged=moods.reduce((n,[,count])=>n+count,0);
    const byId=new Map(entries.map(e=>[e.id,e]));
    function group(title){const label=translate(title);target.append(el('h3',label));lines.push('',label);}
    group(uiLabel('Feelings'));
    if(!tagged)target.append(el('p',translate('Tag a feeling when writing or editing a dream to see it here.')));
    else if(tagged<total)target.append(el('small',portuguese?'Emoções registradas em '+tagged+' de '+dreamCount(total):french?'Émotions notées pour '+tagged+' rêve'+(tagged>1?'s':'')+' sur '+total:japanese?total+'件中'+tagged+'件に感情を記録':german?tagged+' von '+total+' Träumen mit Gefühlsangabe':spanish?tagged+' de '+total+' sueños con etiquetas':chinese?`${total} 条梦境中有 ${tagged} 条标记了感受`:tagged+' of '+total+' dreams tagged'));
    for(const [mood,n] of moods){
      const row=el('div',null,'jr-bar'),bar=el('meter');
      const label=translate(mood);
      bar.min=0;bar.max=tagged;bar.value=n;labelled(bar,label);
      row.append(el('span',label),bar,el('span',String(n)));target.append(row);
      lines.push(label+' · '+n);
    }
    group(uiLabel('Frequent symbols'));
    if(!symbols.length)target.append(el('p',translate('No dictionary matches yet.')));
    const tags=el('div',null,'jr-tags');
    for(const item of symbols){
      const label=(portuguese?ptName(item.slug):french?frName(item.slug):japanese?jaName(item.slug):german?deName(item.slug):spanish?esName(item.slug):chinese?symbolNames[item.slug]||item.title:item.title)+' · '+item.ids.length;
      tags.append(link('/dream-dictionary/'+resource(item.slug),label));lines.push(label);
    }
    target.append(tags);
    group(uiLabel('Recurring scenes'));
    function related(ids){
      const details=el('details');
      details.append(el('summary',portuguese?'Comparar '+dreamCount(ids.length):french?'Comparer ces '+dreamCount(ids.length):japanese?ids.length+'件の夢を比較する':german?dreamCount(ids.length)+' vergleichen':spanish?'Comparar '+dreamCount(ids.length):chinese?`比较这 ${dreamCount(ids.length)}`:uiLabel('Compare ')+ids.length+' dreams'));
      for(const id of ids){
        const e=byId.get(id);
        if(!e)continue;
        const text=dateLabel(dayOf(e))+' · '+titleOf(e)+(e.mood?' · '+translate(e.mood):'');
        details.append(link(url('entry',{entry:id}),text));
        lines.push(text);
      }
      target.append(details);
    }
    if(!patterns.length){
      const repeat=symbols.find(item=>item.ids.length>1);
      const text=portuguese?(repeat?'O tema “'+ptName(repeat.slug)+'” aparece em '+dreamCount(repeat.ids.length)+'. O que muda a cada vez?':'Neste mês, nenhuma combinação de temas se repetiu.'):french?(repeat?'Le thème « '+frName(repeat.slug)+' » revient dans '+dreamCount(repeat.ids.length)+'. Qu’est-ce qui change à chaque fois ?':'Ce mois-ci, aucune association de thèmes ne se répète.'):japanese?(repeat?'「'+jaName(repeat.slug)+'」が'+repeat.ids.length+'件の夢に登場しました。毎回どんな違いがありましたか？':'今月は同じ組み合わせで繰り返し登場したものはありません。'):german?(repeat?'„'+deName(repeat.slug)+'“ kommt in '+repeat.ids.length+' Träumen vor. Was war jedes Mal anders?':'Diesen Monat gab es keine wiederkehrenden Symbolpaare.'):spanish?(repeat?esName(repeat.slug)+' aparece en '+dreamCount(repeat.ids.length)+'. ¿Qué cambió cada vez?':'No hay pares de símbolos repetidos este mes.'):chinese?(repeat?'有 '+dreamCount(repeat.ids.length)+'出现了「'+symbolNames[repeat.slug]+'」。每一次有什么不同？':'本月暂未发现反复一起出现的意象。'):repeat?repeat.title+' appears in '+repeat.ids.length+' dreams. What changed each time it appeared?':uiLabel('No pair of symbols repeated this month.');
      target.append(el('p',text));lines.push(text);
      if(repeat)related(repeat.ids);
    }
    for(const {names,ids,slugs=[]} of patterns){
      const taggedEntries=ids.map(id=>byId.get(id)).filter(e=>e?.mood);
      const first=taggedEntries[0],last=taggedEntries.at(-1);
      const text=portuguese?slugs.map(ptName).join(' e ')+' aparecem juntos em '+dreamCount(ids.length)+'. O que mudou em cada cena?':french?slugs.map(frName).join(' et ')+' apparaissent ensemble dans '+dreamCount(ids.length)+'. Qu’est-ce qui change d’une scène à l’autre ?':japanese?slugs.map(jaName).join('と')+'が'+ids.length+'件の夢に一緒に登場しました。場面ごとに何が違いましたか？':german?(slugs.map(deName).join(' und ')+' kommen in '+ids.length+' Träumen gemeinsam vor. Was hat sich jeweils verändert?'):spanish?slugs.map(esName).join(' y ')+' aparecen juntos en '+dreamCount(ids.length)+'. ¿Qué cambió en cada escena?':chinese?('「'+(slugs.length?slugs.map(slug=>symbolNames[slug]):names).join('」和「')+'」在 '+dreamCount(ids.length)+'中一起出现。'+
        (first&&last.mood!==first.mood?'最早标记的感受是「'+translate(first.mood)+'」，最近一次是「'+translate(last.mood)+'」。这期间，梦里的情景发生了什么变化？':'哪些细节一直没变？结局有什么不同？')):names.join(' and ')+' appear together in '+ids.length+' dreams. '+
        (first&&last.mood!==first.mood?uiLabel('You marked the first tagged dream ')+first.mood.toLowerCase()+' and the last '+last.mood.toLowerCase()+'. What changed in the scene?':
        uiLabel('What stayed the same, and how did the ending change?'));
      target.append(el('p',text));lines.push(text);related(ids);
    }
    if(report.recurring?.length){
      group(uiLabel('Also last month'));
      for(const {names,ids,slugs=[]} of report.recurring){
        const text=portuguese?(slugs.length?'Estes temas voltaram neste mês: '+slugs.map(ptName).join(' e ')+'. Como você reagiu desta vez?':'Uma cena do mês passado se repetiu. Como você se sentiu em cada ocasião?'):french?(slugs.length?'Ces thèmes réapparaissent ce mois-ci : '+slugs.map(frName).join(' et ')+'. Comment avez-vous réagi cette fois ?':'Vous avez revu une scène du mois dernier. Qu’avez-vous ressenti à chaque fois ?'):japanese?(slugs.length?'今月も'+slugs.map(jaName).join('と')+'が登場しました。今回はどうしましたか？':'先月と同じ場面が出てきました。それぞれどんな気持ちでしたか？'):german?(slugs.length?'Auch diesen Monat taucht dieses Motiv auf: '+slugs.map(deName).join(' und ')+'. Was hast du diesmal getan?':'Dieselbe Szene in beiden Monaten. Wie hast du dich jeweils gefühlt?'):spanish?(slugs.length?slugs.map(esName).join(' y ')+' vuelven a aparecer este mes. ¿Qué hiciste esta vez?':'La misma escena en ambos meses. ¿Cómo te sentiste en cada ocasión?'):chinese?(slugs.length?'这个月又梦到了「'+slugs.map(slug=>symbolNames[slug]).join('」和「')+'」。这次你的做法有什么不同？':'连续两个月都记录了相同的场景。两次感受有什么不同？'):names.length?names.join(' and ')+' came back this month. Did you do something different this time?':
          uiLabel('You recorded the same scene in both months. How did you feel each time?');
        target.append(el('p',text));lines.push(text);related(ids);
      }
    }
    target.append(el('small',portuguese?'Este resumo considera as emoções que você registrou e os símbolos do dicionário. Cada símbolo conta uma vez por sonho.':french?'Ce bilan tient compte des émotions que vous avez notées et des symboles du dictionnaire. Chaque symbole est compté une fois par rêve.':japanese?'記録した感情と夢占い辞典の語句をもとに集計しています。同じものは夢ごとに1回だけ数えます。':german?'Grundlage sind deine Angaben und Treffer im Traumlexikon. Jedes Symbol zählt einmal pro Traum.':spanish?'Según tus etiquetas y las coincidencias con el diccionario. Cada símbolo se cuenta una vez por sueño.':translate('Based on your tags and English or Chinese dictionary matches. Each symbol counts once per dream.')),
      button(uiLabel('Download review'),()=>download('dream-review-'+month+'.txt',lines.join('\n'))));
  }catch(err){status.textContent=err.message;target.append(button(uiLabel('Retry'),()=>{target.replaceChildren();review(target,month,entries,url,state);}));}
}

export function showJournal(main,state,url,entries,preferences){
  main.classList.add('jr-home');
  const header=el('div',null,'jr-head'),intro=el('div');
  intro.append(el('h1',translate('Dream Journal')),el('p',translate('Your dreams, readings and private reflections.')));
  header.append(intro,link(url('new'),uiLabel('+  New dream'),'button gold'));
  const columns=el('div',null,'jr-columns'),library=el('section',null,'jr-library'),aside=el('aside');
  main.replaceChildren(header,columns);
  columns.append(library,aside);
  const tools=settings(state,preferences,entries);
  const settingsButton=button(uiLabel('Journal settings'),()=>{
    tools.hidden=!tools.hidden;
    settingsButton.setAttribute('aria-expanded',String(!tools.hidden));
  });
  settingsButton.setAttribute('aria-controls',tools.id);
  settingsButton.setAttribute('aria-expanded','false');
  tools.hidden=true;
  const actions=el('div',null,'jr-actions');
  actions.append(settingsButton,header.lastChild);
  header.append(actions);
  header.after(tools);
  if(!entries.length){
    const empty=el('div',null,'jr-box jr-empty');
    empty.append(el('h2',translate('Write down your first dream')),el('p',translate('Start with a scene, a feeling or a single detail. Writing here is free and private.')),
      el('p',state.previewId?translate('Revisit your preview for free in My account. Complete it to add the full reading here.'):translate('You can also choose “Save to my journal” on a full reading.')),
      link(url('new'),translate('Write a dream'),'button gold'),link(url('signin'),translate('My account')));
    library.append(empty);columns.classList.add('jr-no-entries');return;
  }
  const controls=el('div',null,'jr-tools'),search=el('input'),filters=el('div',null,'jr-filters');
  search.type='search';search.autocomplete='off';search.placeholder=translate('Search your dreams');labelled(search,search.placeholder);
  const order=select(uiLabel('Sort dreams'),[['new',uiLabel('Newest first')],['old',uiLabel('Oldest first')]]);
  const mood=select(uiLabel('Filter by feeling'),[['',uiLabel('All feelings')],...preferences.moods.map(m=>[m,m])]);
  const list=el('div',null,'jr-list'),counter=el('div',null,'jr-count');
  counter.setAttribute('role','status');
  const calendarMount=el('div',null,'jr-calendar-mount');
  const mobile=button(uiLabel('Calendar'),()=>{const open=calendarMount.classList.toggle('is-open');mobile.setAttribute('aria-expanded',String(open));},'jr-link jr-toggle');
  mobile.setAttribute('aria-expanded','false');
  controls.append(search,order,mood);
  library.append(controls,filters,counter,list);
  const reviews=el('div',null,'jr-review-mount');
  reviews.id='journal-review';
  aside.append(calendarMount,reviews);
  const shortcuts=el('div',null,'jr-shortcuts');
  shortcuts.append(mobile,link('#journal-review',translate('Monthly review ↓')));
  filters.after(shortcuts);
  const wide=matchMedia('(min-width: 901px)');
  function position(){
    if(wide.matches)aside.prepend(calendarMount);
    else shortcuts.after(calendarMount);
  }
  position();wide.addEventListener('change',position);
  let filter='All',day='',month=dayOf(entries[0]).slice(0,7),amount=12;
  const tests={All:()=>true,'With art':e=>!!e.artId,'With readings':e=>e.interpretations>0,Favorites:e=>e.favorite};
  const chips=Object.keys(tests).map(key=>{
    const chip=button(uiLabel(key),()=>{filter=key;render();},'jr-chip');
    chip.dataset.filter=key;
    return chip;
  });
  filters.append(...chips);
  function render(reset=true){
    if(reset)amount=12;
    chips.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===filter)));
    const q=search.value.trim().toLowerCase();
    const matches=entries.filter(e=>tests[filter](e)&&(!day||dayOf(e)===day)&&(!mood.value||e.mood===mood.value)&&
      [e.title,e.description,dayOf(e),e.mood].join(' ').toLowerCase().includes(q));
    if(order.value==='old')matches.reverse();
    counter.replaceChildren(el('span',dreamCount(matches.length)));
    if(day)counter.append(button(dateLabel(day)+' ×',()=>{day='';drawMonth();render();}));
    list.replaceChildren();
    if(!matches.length){
      list.append(el('p',translate('No dreams match these filters.')),button(uiLabel('Clear filters'),()=>{filter='All';day=search.value=mood.value='';drawMonth();render();}));
    }
    for(const e of matches.slice(0,amount)){
      const card=el('article',null,'jr-card'),a=link(url('entry',{entry:e.id}),'','jr-open'),copy=el('div');
      const cover=el('div',null,'jr-cover');
      if(e.artId){
        const img=el('img');img.alt='';img.loading='lazy';img.src='/api/art/'+resource(e.artId)+'/image';img.onerror=()=>img.remove();cover.append(img);
      }
      const info=el('div',null,'jr-meta');
      info.append(el('time',dateLabel(dayOf(e))));
      if(e.mood)info.append(el('span',translate(e.mood),'jr-mood'));
      copy.append(info,el('h2',titleOf(e)),el('p',e.description),el('small',e.interpretations?e.interpretations+(pageLocale()==='zh'?' 次解读':pageLocale()==='pt'?(e.interpretations===1?' interpretação':' interpretações'):pageLocale()==='fr'?(e.interpretations===1?' interprétation':' interprétations'):pageLocale()==='ja'?'件の解釈':pageLocale()==='de'?(e.interpretations===1?' Deutung':' Deutungen'):pageLocale()==='es'?(e.interpretations===1?' interpretación':' interpretaciones'):e.interpretations===1?' reading':' readings'):pageLocale()==='zh'?'梦境日记':uiLabel('Journal entry')));
      a.append(cover,copy);
      card.append(a,favorite(e,state,library,()=>{if(filter==='Favorites')render(false);}));
      list.append(card);
    }
    if(matches.length>amount)list.append(button(uiLabel('Show more dreams'),()=>{amount+=12;render(false);},'button'));
  }
  function drawMonth(){
    calendarMount.replaceChildren(calendar(month,entries,day,m=>{month=m;day='';drawMonth();report();render();},value=>{day=value;drawMonth();render();}));
  }
  function report(){
    const panel=el('section',null,'jr-box jr-review');
    reviews.replaceChildren(panel);
    review(panel,month,entries,url,state);
  }
  for(const input of [search,order,mood])input.oninput=()=>render();
  render();drawMonth();report();
}

export function feelingPicker(form,entry,choices){
  const label=el('label',translate('How did you feel?'));
  const picker=select(uiLabel('How did you feel?'),[['',uiLabel('Choose a feeling (optional)')],...choices.map(m=>[m,m])]);
  picker.value=entry?.mood||'';
  label.append(picker);
  form.querySelector('button[type=submit]').before(label);
  return picker;
}
export function journalDetail(main,state,entry,url){
  main.classList.add('jr-detail');
  const top=main.querySelector('h1'),meta=main.querySelector('.eyebrow'),history=main.querySelector('#reading-history');
  top.textContent=titleOf(entry);
  meta.textContent=[dateLabel(dayOf(entry)),translate(entry.mood)].filter(Boolean).join('   ·   ');
  top.before(meta);
  const actions=main.querySelector('.row');
  actions.prepend(favorite(entry,state,main));
  const privacy=el('p',translate('Your notes and feelings stay private. Only items you choose to share can appear publicly.'),'jr-privacy');
  actions.after(privacy);
  const exportEntry=button(uiLabel('Export entry'),async()=>{
    exportEntry.disabled=true;
    try{
      const notes=await api('journal/'+resource(entry.id)+'/reflections');
      const readings=[];
      for(const record of entry.history){
        const item=await api('interpretations/'+resource(record.id));
        readings.push({date:new Date(record.createdAt).toISOString(),original:item.originalDream,interpretation:item.result});
      }
      download('dream-'+dayOf(entry)+'.json',JSON.stringify({title:entry.title,date:dayOf(entry),dream:entry.description,
        mood:entry.mood,favorite:entry.favorite,readings,reflections:notes.items.map(n=>n.text)},null,2),'application/json');
    }catch(error){note(main,error.message,'bad');}
    finally{exportEntry.disabled=false;}
  });
  actions.insertBefore(exportEntry,actions.lastElementChild);
  if(!entry.history.length||!history)return;
  const panel=el('section',null,'jr-reading'),content=el('div');
  panel.append(el('h2',translate('Dream interpretation')),content);
  privacy.after(panel);
  let pending=0;
  async function show(id){
    const sequence=++pending;
    content.replaceChildren(el('p',translate('Opening your reading…')));
    try{
      const item=await api('interpretations/'+resource(id));
      if(sequence!==pending)return;
      const data=item.result;
      content.replaceChildren();
      if(item.originalDream&&item.originalDream!==entry.description){
        const original=el('details');
        original.append(el('summary',translate('Read the original version used for this interpretation')),el('p',item.originalDream));
        content.append(original);
      }
      readingParagraphs(content,data.summary,true);
      const more=el('details');
      more.append(el('summary',translate('Full interpretation')));
      function finish(){
        const sharing=state.services.map && readingSharing(item,null,state.account.id);
        if(sharing)more.append(sharing.panel);
        content.append(more,link(url('saved',{reading:id}),pageLocale()==='zh'?'打开解读 ↗':uiLabel('Open reading ↗')));
      }
      if(data.version===3){
        const report=reportBody(data,null,url);
        report.querySelector('.report-summary').remove();
        more.append(report);
        return finish();
      }
      if(data.symbolHeading || data.followUps){
        more.append(el('h3',data.symbolHeading||translate('Key symbols')));
        readingParagraphs(more,data.symbols);
        for(const {question,answer} of data.followUps||[]){
          more.append(el('h3',question));
          readingParagraphs(more,answer);
        }
      }
      for(const c of data.chapters||[])more.append(el('h3',c.heading),el('p',c.reading),el('p',c.connection));
      for(const [field,label] of [['symbols',uiLabel('Key symbols')],['scenes',uiLabel('Scenes')],['emotion',uiLabel('Feelings')],['perspectives',uiLabel('Another perspective')],['life',uiLabel('Daily life')],['takeaway',uiLabel('A next step')],['questions',uiLabel('Reflection')]]){
        if(field==='symbols' && (data.symbolHeading || data.followUps))continue;
        if(data[field])more.append(el('h3',translate(label)),el('p',Array.isArray(data[field])?data[field].join('\n'):data[field]));
      }
      finish();
    }catch(error){
      if(sequence===pending)content.replaceChildren(el('p',error.message),button(uiLabel('Retry'),()=>show(id)));
    }
  }
  if(entry.history.length>1){
    const picker=select(uiLabel('Saved interpretations'),entry.history.map((r,i)=>{
      const number=entry.history.length-i;
      const label=pageLocale()==='pt'?'Interpretação '+number:pageLocale()==='fr'?'Interprétation '+number:pageLocale()==='ja'?'解釈 '+number:pageLocale()==='de'?'Deutung '+number:pageLocale()==='es'?'Interpretación '+number:pageLocale()==='zh'?`第 ${number} 次解读`:`Reading ${number}`;
      return [r.id,label+' · '+new Date(r.createdAt).toLocaleString(formatLocale(),{dateStyle:'medium',timeStyle:'short'})];
    }));
    content.before(picker);
    picker.onchange=()=>show(picker.value);
  }
  show(entry.history[0].id);
}
