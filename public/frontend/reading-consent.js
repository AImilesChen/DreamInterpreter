import {uiLabel} from './ui-label.js';
import {translate} from './zh.js';
import {element} from './dom.js';

// A new recipient or purpose needs a fresh choice.
export function consentChoice(account) {
  const key = 'dreamintegration.aiConsent.v2.' + (account?.id || 'guest');
  let storage;
  try {
    storage = account?.id ? localStorage : sessionStorage;
    storage.getItem(key);
  } catch {storage=sessionStorage;}
  return {
    allowed:()=>storage.getItem(key)==='yes',key,
    withdraw:()=>storage.removeItem(key),
    agree(){try {storage.setItem(key,'yes');}catch{/* Valid for this submission only. */}},
  };
}

export function readingConsent(notice, form, account, preview, offerSave=false) {
  const {key,allowed,agree,withdraw:clear}=consentChoice(account);
  const submit = form.querySelector('[type=submit]');
  const status = form.querySelector('#status');
  const withdraw = !account?.id && element('button', translate('Withdraw AI consent'), 'consent-settings');
  if (withdraw) {
    withdraw.type = 'button';
    (form.querySelector('#hint') || form.querySelector('.dream-privacy')).append(withdraw);
    withdraw.onclick = () => {
      clear();
      render();
      status.textContent = translate('AI consent withdrawn for future submissions.');
    };
  }
  let action = 'Interpret dream';
  let keep=offerSave;
  const retention=offerSave && !preview && element('div',null,'reading-retention');
  if(retention){
    retention.id='reading-retention';
    retention.append(element('span'));
    const toggle=element('button');
    toggle.type='button';
    retention.append(toggle);
    toggle.onclick=()=>{
      if(form.hasAttribute('aria-busy'))return;
      keep=!keep;
      render();
    };
    status.before(retention);
  }
  function render(next = action) {
    action = next;
    const remembered = allowed();
    const offer = !remembered && !submit.disabled && next !== 'Check status';
    if (withdraw) withdraw.hidden = !remembered;
    notice.hidden = !offer;
    if(retention){
      retention.hidden=next==='Check status';
      retention.firstChild.textContent=translate(keep
        ? uiLabel('Save to your private journal.')
        :uiLabel('Keep for 24 hours.'));
      retention.lastChild.textContent=translate(keep?uiLabel('Use 24 hours only'):uiLabel('Save until deleted'));
    }
    if(retention && !retention.hidden)submit.setAttribute('aria-describedby',(offer?notice.id+' ':'')+retention.id);
    else if (offer) submit.setAttribute('aria-describedby', notice.id);
    else submit.removeAttribute('aria-describedby');
    submit.lastChild.textContent = translate(action);
  }
  if (account?.id) window.addEventListener('storage', event => {
    if ((event.key === key || event.key === null) && !form.hasAttribute('aria-busy')) {
      render();
    }
  });
  return {
    render,
    get keepReading(){return offerSave?keep:undefined;},
    confirm(submitter) {
      if (submitter !== submit || submit.disabled || action === 'Check status' || retention?.hidden) return false;
      if (allowed()) return true;
      // Do not reuse a stale view if another tab just withdrew consent.
      if (notice.hidden) { render(); return false; }
      agree();
      return true;
    },
  };
}
