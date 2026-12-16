import {element,link,note,select} from './dom.js';
import {api} from './integration-api.js';

export async function staffView({state,id,go,routes}) {
  const main=select('main');
  const badge=select('header small');
  if (badge) badge.textContent=state.mode==='local'?'Local':'Preview';
  const scope=location.pathname.split('/').pop();
  if (!state.account?.staff) {
    if (id !== 'admin-denied') {
      location.replace(location.pathname+'?view=admin-denied');
      return false;
    }
    if (state.mode==='local') note(main,'For local verification, sign in as staff@example.test.');
    return true;
  }
  if (id !== 'admin-'+scope) {
    go('admin-'+scope,{},true);
    return false;
  }
  const tabs=main.querySelector('.tabs');
  const heading=main.querySelector('h1');
  main.replaceChildren(tabs,element('div','Staff workspace','eyebrow'),heading);
  if (scope==='lexicon') {
    const {items}=await api('staff/topics');
    reviewQueue(main,items);
  } else if (scope==='seo') {
    main.append(element('p','Pages planned for indexing. Search indexing is off in this preview.','lead'));
    const list=element('div','','listing');
    for (const route of Object.values(routes)) {
      if (route.seo==='index' && route.path===route.url) list.append(link(route.url,route.title));
    }
    main.append(list);
  } else {
    const counts=await api('staff/summary');
    const entries=scope==='members' ? [['Accounts',counts.accounts],['Active memberships',counts.active]]
      : [['Support requests',counts.requests],['Privacy requests',counts.privacy],['Refund requests',counts.refunds]];
    const panel=element('section','','panel');
    for (const [name,total] of entries) panel.append(element('p',name+' · '+total));
    main.append(element('p',scope==='members' ? 'Account totals exclude private journal content.' :
      'Public dream sharing is off. These are totals for the support queue.','lead'),panel);
  }
  return true;
}

function reviewQueue(main,items) {
  main.append(element('p','Review the next round of edits. Changing this queue does not change the public dictionary.','lead'));
  const controls=element('div','','topic-filters');
  const search=element('input');
  search.type='search';
  search.placeholder='Search topics';
  search.setAttribute('aria-label','Search topics');
  const filter=element('select');
  filter.setAttribute('aria-label','Review status');
  const choices={pending:'Pending',shortlist:'Shortlisted',hold:'On hold'};
  filter.add(new Option('All statuses',''));
  for (const [value,label] of Object.entries(choices)) filter.add(new Option(label,value));
  controls.append(search,filter);
  const info=element('p');
  info.setAttribute('role','status');
  const list=element('div','','panel');
  const nav=element('div','','row');
  const prev=element('button','Previous','button');
  const next=element('button','Next','button');
  nav.append(prev,next);
  main.append(controls,info,list,nav);
  let offset=0;
  const size=12;
  function render(){
    const term=search.value.trim().toLowerCase();
    const hits=items.filter(item=>(!filter.value||item.status===filter.value) &&
      (item.label+' '+item.category).toLowerCase().includes(term));
    if(offset>=hits.length) offset=Math.max(0,offset-size);
    prev.disabled=!offset;
    next.disabled=offset+size>=hits.length;
    info.textContent=hits.length ? (offset+1)+'–'+Math.min(hits.length,offset+size)+' of '+hits.length+' topics' : 'No matching topics.';
    list.hidden=!hits.length;
    list.replaceChildren();
    for (const item of hits.slice(offset,offset+size)) {
      const row=element('div','','topic-row');
      const title=element('div');
      title.append(link('/dream-dictionary/'+item.slug,item.label));
      title.append(element('small',item.category));
      const pick=element('select');
      pick.setAttribute('aria-label','Status for '+item.label);
      for (const [value,label] of Object.entries(choices)) pick.add(new Option(label,value));
      pick.value=item.status;
      pick.addEventListener('change',async()=>{
        pick.disabled=true;
        try {
          const result=await api('staff/topics','POST',{slug:item.slug,decision:pick.value});
          item.status=result.status;
          if(filter.value) render();
          note(main,'Saved '+item.label+' · '+choices[result.status]);
        } catch(e){pick.value=item.status; note(main,e.message,'bad');}
        finally {pick.disabled=false;}
      });
      row.append(title,pick);
      list.append(row);
    }
  }
  search.oninput=filter.onchange=()=>{offset=0;render();};
  prev.onclick=()=>{offset-=size;render();};
  next.onclick=()=>{offset+=size;render();};
  render();
}
