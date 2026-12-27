import {pageLocale, formatLocale} from './locale.js';
import {element as el} from './dom.js';
import {translate} from './zh.js';

export const forms={
  en:{pattern:'MM/DD/YYYY', order:'mdy', start:0, pick:'Choose date', today:'Today', clear:'Clear', close:'Close',
    invalid:'Enter a valid date in the format MM/DD/YYYY.', required:'Please fill out this field.', choose:'Please select an option.', email:'Enter a valid email address.', characters:'characters'},
  zh:{pattern:'年/月/日', order:'ymd', start:1, pick:'选择日期', today:'今天', clear:'清空', close:'关闭',
    invalid:'请输入有效的日期，例如 2026/12/25。', required:'请填写此项。', choose:'请选择一项。', email:'请输入有效的邮箱地址。', characters:'字'},
  es:{pattern:'DD/MM/AAAA', order:'dmy', start:1, pick:'Elegir fecha', today:'Hoy', clear:'Borrar', close:'Cerrar',
    invalid:'Introduce una fecha válida con el formato DD/MM/AAAA.', required:'Completa este campo.', choose:'Elige una opción.', email:'Introduce una dirección de correo válida.', characters:'caracteres'},
  de:{pattern:'TT.MM.JJJJ', order:'dmy', start:1, pick:'Datum auswählen', today:'Heute', clear:'Löschen', close:'Schließen',
    invalid:'Gib ein gültiges Datum im Format TT.MM.JJJJ ein.', required:'Fülle dieses Feld aus.', choose:'Wähle eine Option aus.', email:'Gib eine gültige E-Mail-Adresse ein.', characters:'Zeichen'},
  pt:{pattern:'DD/MM/AAAA', order:'dmy', start:0, pick:'Escolher data', today:'Hoje', clear:'Limpar', close:'Fechar',
    invalid:'Digite uma data válida no formato DD/MM/AAAA.', required:'Preencha este campo.', choose:'Escolha uma opção.', email:'Digite um endereço de e-mail válido.', characters:'caracteres'},
  fr:{pattern:'JJ/MM/AAAA', order:'dmy', start:1, pick:'Choisir une date', today:'Aujourd’hui', clear:'Effacer', close:'Fermer',
    invalid:'Saisissez une date valide au format JJ/MM/AAAA.', required:'Remplissez ce champ.', choose:'Choisissez une option.', email:'Saisissez une adresse e-mail valide.', characters:'caractères'},
  ja:{pattern:'年/月/日', order:'ymd', start:0, pick:'日付を選択', today:'今日', clear:'クリア', close:'閉じる',
    invalid:'有効な日付を入力してください（例 2026/12/25）。', required:'この項目を入力してください。', choose:'項目を選択してください。', email:'有効なメールアドレスを入力してください。', characters:'文字'}
};

// Calendar dates are civil days. Never parse a localized string with Date.parse.
const pad=n=>String(n).padStart(2,'0');
const dayKey=date=>date.toISOString().slice(0,10);
const midnight=iso=>new Date(iso+'T00:00:00Z');
function validISO(iso){
  if(!/^\d{4}-\d\d-\d\d$/.test(iso)||iso.startsWith('0000'))return false;
  const d=midnight(iso);
  return Number.isFinite(d.valueOf())&&dayKey(d)===iso;
}
export function displayDate(iso,locale=pageLocale()){
  if(!validISO(iso))return '';
  const [y,m,d]=iso.split('-');
  return [...forms[locale].order].map(key=>({y,m,d})[key]).join(locale==='de'?'.':'/');
}
export function parseDate(text,locale=pageLocale()){
  const value=text.normalize('NFKC').trim();
  if(!value||validISO(value))return value;
  const parts=value.match(/^(\d{1,4})([./-])(\d{1,2})\2(\d{1,4})$/);
  if(!parts)return null;
  const values=[parts[1],parts[3],parts[4]];
  const {y,m,d}=Object.fromEntries([...forms[locale].order].map((key,i)=>[key,values[i]]));
  const iso=y+'-'+pad(m)+'-'+pad(d);
  return validISO(iso)?iso:null;
}

export function setupFormMessages(root){
  const copy=forms[pageLocale()];
  const ours=new WeakSet();
  function reset({target}){
    if(ours.delete(target))target.setCustomValidity('');
  }
  root.addEventListener('invalid',event=>{
    const field=event.target;
    reset(event);
    const {customError,valueMissing,typeMismatch}=field.validity;
    if(customError)return;
    const choice=field.tagName==='SELECT'||['checkbox','radio'].includes(field.type);
    const message=valueMissing?(choice?copy.choose:copy.required):typeMismatch&&field.type==='email'?copy.email:'';
    if(message){field.setCustomValidity(message);ours.add(field);}
  },true);
  root.addEventListener('input',reset,true);
  root.addEventListener('change',reset,true);
  root.addEventListener('reset',event=>{
    for(const target of event.target.elements)reset({target});
  },true);
}

function button(text,label,action){
  const b=el('button',text);
  b.type='button';
  b.setAttribute('aria-label',label);
  b.addEventListener('click',action);
  return b;
}

function calendar(value,apply){
  const locale=pageLocale(),copy=forms[locale],lang=formatLocale(locale);
  const now=new Date();
  const today=[now.getFullYear(),pad(now.getMonth()+1),pad(now.getDate())].join('-');
  const format=opts=>new Intl.DateTimeFormat(lang,{...opts,timeZone:'UTC'});
  const full=format({dateStyle:'full'}),month=format({month:'long',year:'numeric'}),weekday=format({weekday:'short'});
  const dialog=el('dialog',null,'date-calendar'),head=el('div'),title=el('strong'),grid=el('div',null,'date-days'),foot=el('div');
  dialog.setAttribute('aria-label',copy.pick);
  title.setAttribute('aria-live','polite');
  let cursor=midnight(value||today);
  function commit(iso){
    dialog.close();
    apply(iso);
  }
  function move(months,days=0,focus=true){
    const next=new Date(cursor),day=next.getUTCDate();
    if(months){
      next.setUTCMonth(next.getUTCMonth()+months+1,0);
      next.setUTCDate(Math.min(next.getUTCDate(),day));
    }else next.setUTCDate(day+days);
    if(next.getUTCFullYear()<1||next.getUTCFullYear()>9999)return;
    cursor=next;
    draw(focus);
  }
  const previous=button('‹',translate('Previous month'),()=>move(-1,0,false));
  const next=button('›',translate('Next month'),()=>move(1,0,false));
  head.append(previous,title,next);
  foot.append(button(copy.clear,copy.clear,()=>commit('')),button(copy.today,copy.today,()=>commit(today)),button(copy.close,copy.close,()=>dialog.close()));
  function draw(focus){
    const first=new Date(cursor);
    first.setUTCDate(1);
    title.textContent=month.format(first);
    previous.disabled=dayKey(first)==='0001-01-01';
    next.disabled=dayKey(first)==='9999-12-01';
    grid.replaceChildren();
    for(let i=0;i<7;i++)grid.append(el('small',weekday.format(new Date(Date.UTC(2023,0,1+copy.start+i)))));
    const offset=(first.getUTCDay()+7-copy.start)%7;
    for(let i=0;i<offset;i++)grid.append(el('span'));
    while(first.getUTCMonth()===cursor.getUTCMonth()){
      const key=dayKey(first);
      const b=button(String(first.getUTCDate()),full.format(first),()=>commit(key));
      b.tabIndex=key===dayKey(cursor)?0:-1;
      b.setAttribute('aria-pressed',String(value===key));
      if(key===today)b.setAttribute('aria-current','date');
      grid.append(b);
      first.setUTCDate(first.getUTCDate()+1);
    }
    if(focus)grid.querySelector('[tabindex="0"]').focus();
  }
  grid.addEventListener('keydown',event=>{
    const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[event.key];
    const step=event.shiftKey?12:1;
    const months=event.key==='PageUp'?-step:event.key==='PageDown'?step:0;
    if(delta||months){event.preventDefault();move(months,delta);}
  });
  dialog.addEventListener('click',event=>{
    if(event.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();
  });
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  dialog.append(head,grid,foot);
  document.body.append(dialog);
  draw(false);
  grid.querySelector('[tabindex="0"]').autofocus=true;
  dialog.showModal();
}

// Keep the original field as the ISO source for both FormData and journal saves.
export function dateField(source,label,initial){
  const locale=pageLocale(),copy=forms[locale];
  const wrap=el('div',null,'local-date'),input=el('input');
  source.type='hidden';
  source.value=validISO(initial)?initial:'';
  input.type='text';
  input.autocomplete='off';
  input.placeholder=copy.pattern;
  input.value=displayDate(source.value,locale);
  input.spellcheck=false;
  let last=source.value;
  function update(){
    const iso=parseDate(input.value,locale);
    source.value=iso??'';
    input.setCustomValidity(iso===null?copy.invalid:'');
    return iso!==null;
  }
  function commit(){
    if(!update())return;
    input.value=displayDate(source.value,locale);
    if(last!==source.value){
      last=source.value;
      source.dispatchEvent(new Event('change',{bubbles:true}));
    }
  }
  const open=button('',copy.pick,()=>calendar(source.value,iso=>{
    input.value=displayDate(iso,locale);
    commit();
  }));
  open.setAttribute('aria-haspopup','dialog');
  open.className='date-open';
  input.addEventListener('input',update);
  input.addEventListener('change',commit);
  input.addEventListener('keydown',event=>{
    if(event.key==='ArrowDown'&&event.altKey){event.preventDefault();open.click();}
  });
  label.append(input);
  wrap.append(label,open,source);
  return wrap;
}

export function journalDate(input,initial){
  const label=input.closest('label');
  const wrapper=dateField(input,el('label',label.textContent.trim()),initial);
  label.replaceWith(wrapper);
}
