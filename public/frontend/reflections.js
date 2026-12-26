import {formatLocale,pageLocale} from './locale.js';
import {uiLabel} from './ui-label.js';
import {element as el,note} from './dom.js';
import {api,resource,tab} from './integration-api.js';

function button(title,action,cls='button'){
  const control=el('button',title,cls);
  control.type='button';
  control.addEventListener('click',action);
  return control;
}

export function attachReflections(section,entryId,readingId,onSaved,zh=false,signIn){
  const t=(cn,en)=>zh?cn:en;
  section.className='reflections';
  const list=el('div');
  const path=()=> 'journal/'+resource(entryId)+'/reflections';
  const add=signIn||(()=>edit());
  const help=()=>el('p',t('仅自己可见，不会随梦境公开，也不会提交给 AI。',uiLabel('Private notes. They stay out of shared dreams and AI prompts.')),'reflection-help');
  section.append(el('h2',t('我的反思',uiLabel('My reflections'))));
  if(!readingId)section.append(help());
  section.append(list,button(t('＋ 添加反思',uiLabel('+ Add reflection')),add));
  function render(items){
    list.replaceChildren();
    for(const item of items){
      const card=el('article'),actions=el('div',null,'reflection-actions');
      actions.append(el('time',new Date(item.createdAt).toLocaleDateString(zh?'zh-CN':formatLocale(),{dateStyle:'medium'})),
        button(t('编辑',uiLabel('Edit')),()=>edit(item),'text-action'),button(t('删除',uiLabel('Delete')),()=>edit(item,true),'text-action'));
      card.append(el('p',item.text),actions);
      list.append(card);
    }
  }
  function edit(item,remove=false){
    const dialog=el('dialog',null,'reflection-editor');
    dialog.setAttribute('aria-labelledby','reflection-title');
    const form=el('form'),heading=el('h2',remove?t('删除这条反思？',uiLabel('Delete this reflection?')):item?t('编辑反思',uiLabel('Edit reflection')):t('添加反思',uiLabel('Add reflection')));
    heading.id='reflection-title';
    const input=el('textarea');
    input.placeholder=t('写下你的感想…',uiLabel('Write your reflection…'));
    input.value=item?.text||'';
    input.maxLength=2000;
    input.required=true;
    input.setAttribute('aria-label',t('我的反思',uiLabel('My reflection')));
    const submit=el('button',remove?t('删除反思',uiLabel('Delete reflection')):t('保存反思',uiLabel('Save reflection')),'button gold');
    submit.type='submit';
    const cancel=button(t('取消',uiLabel('Cancel')),()=>dialog.close());
    form.append(heading);
    if(remove)form.append(el('p',t('仅永久删除这条感想，梦境和解读将保留。',uiLabel('This permanently deletes only this note. Your dream and reading will stay in your journal.'))));
    else{
      form.append(el('p',t('这个梦和你最近的心情或生活有什么联系？',uiLabel('How does this dream connect to your feelings or something happening in your life?'))),input);
      if(readingId)form.append(help());
      if(!entryId)form.append(el('small',t('保存反思时，梦境和解读也会存入私人日记。',uiLabel('Saving this note will also save your dream and reading in your private journal.'))));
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
  return add;
}
