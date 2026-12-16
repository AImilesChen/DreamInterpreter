import {element as el,note} from './dom.js';
import {api,resource,tab} from './integration-api.js';

function button(title,action,cls='button'){
  const control=el('button',title,cls);
  control.type='button';
  control.addEventListener('click',action);
  return control;
}

export function attachReflections(section,entryId,readingId,onSaved){
  section.className='reflections';
  const list=el('div');
  const path=()=> 'journal/'+resource(entryId)+'/reflections';
  section.append(el('h2','My reflections'),el('p','Private notes. They stay out of shared dreams and AI prompts.','reflection-help'),
    list,button('+ Add reflection',()=>edit()));
  function render(items){
    list.replaceChildren();
    for(const item of items){
      const card=el('article'),actions=el('div',null,'reflection-actions');
      actions.append(el('time',new Date(item.createdAt).toLocaleDateString('en-US',{dateStyle:'medium'})),
        button('Edit',()=>edit(item),'text-action'),button('Delete',()=>edit(item,true),'text-action'));
      card.append(el('p',item.text),actions);
      list.append(card);
    }
  }
  function edit(item,remove=false){
    const dialog=el('dialog',null,'reflection-editor');
    dialog.setAttribute('aria-labelledby','reflection-title');
    const form=el('form'),heading=el('h2',remove?'Delete this reflection?':item?'Edit reflection':'Add reflection');
    heading.id='reflection-title';
    const input=el('textarea');
    input.placeholder='Write your reflection…';
    input.value=item?.text||'';
    input.maxLength=2000;
    input.required=true;
    input.setAttribute('aria-label','My reflection');
    const submit=el('button',remove?'Delete reflection':'Save reflection','button gold');
    submit.type='submit';
    const cancel=button('Cancel',()=>dialog.close());
    form.append(heading);
    if(remove)form.append(el('p','This permanently deletes only this note. Your dream and reading will stay in your journal.'));
    else{
      form.append(el('p','How does this dream connect to your feelings or something happening in your life?'),input);
      if(!entryId)form.append(el('small','Saving this note will also save your dream and reading in your private journal.'));
    }
    const id=item?.id||crypto.randomUUID();
    form.append(submit,cancel);
    dialog.append(form);
    dialog.addEventListener('close',()=>dialog.remove(),{once:true});
    dialog.addEventListener('cancel',event=>{if(submit.disabled)event.preventDefault();});
    form.addEventListener('submit',async event=>{
      event.preventDefault();
      if(submit.disabled)return;
      if(!remove&&!input.value.trim())return input.focus();
      submit.disabled=cancel.disabled=true;
      try{
        if(!entryId){
          const entry=await api('interpretations/'+resource(readingId)+'/save','POST',{});
          entryId=entry.id;
          if(tab.get('result')===readingId)tab.drop('resultUntil');
          onSaved(entryId);
        }
        const {items}=remove
          ? await api(path()+'?id='+resource(id)+'&version='+item.version,'DELETE')
          : await api(path(),item?'PATCH':'POST',{id,text:input.value,version:item?.version});
        render(items);
        dialog.close();
      }catch(error){
        note(form,error.message,'bad');
        submit.disabled=cancel.disabled=false;
      }
    });
    section.append(dialog);
    dialog.showModal();
    (remove?cancel:input).focus();
  }
  if(entryId)api(path()).then(({items})=>render(items)).catch(e=>note(section,e.message,'bad'));
}
