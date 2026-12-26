import {uiLabel} from './ui-label.js';
import {translate} from './zh.js';
import {all, element, note, select} from './dom.js';
import {basePath,translatedPath,pageLocale} from './locale.js';
import {api, resource, tab} from './integration-api.js';
import {connectEditor, connectResult, startHomeDraft} from './integration-reading.js';
import {connectAuth, connectJournal, connectGoogle} from './integration-account.js';
import {connectBilling} from './integration-billing.js';
import {connectGallery} from './gallery.js';
import {setupArtCollection} from './art-collection.js';
import {getAnalyticsChoice,saveAnalyticsChoice} from './analytics.js';

const accountScreens = new Set(['signin','save-signin','sent','save-sent']);
const journalScreens = new Set(['journal','journal-empty','journal-none','deleted','entry','edit-entry','delete-entry','new','account-privacy','delete-account']);
const billingScreens = new Set(['billing','manage','payment-method','cancel','canceled','refund','requested','refunded',
  'monthly','annual','active','ended','left','opening','checkout-error','plans','plans-used','plans-active']);

export async function setupIntegration(context) {
  const {app, id, go, url} = context;
  const main = select('main');
  // Keep statically labelled controls inoperative if fetching the session fails.
  for (const form of all('form')) form.addEventListener('submit', event => event.preventDefault());
  let homeDraft;
  try {
    if(id==='art')setupArtCollection();
    const privateView=app.dataset.access==='account'||app.dataset.access==='session'||id==='art'||id==='shared';
    // On a language change, fetch the current preview alongside the session.
    // Use it only after the session confirms the same owner's current preview.
    let pendingPreview;
    if(id==='home'){
      homeDraft=startHomeDraft(context.query);
      try{
        const hint=JSON.parse(tab.get('localePreview'));
        tab.drop('localePreview');
        if(hint && Date.now()-hint.time<15000 && /^[a-f0-9-]{36}$/i.test(hint.id)){
          pendingPreview={...hint,request:api('interpretations/'+resource(hint.id)).catch(()=>null)};
        }
      }catch{/* Session storage is optional. */}
    }
    const state = context.contentOnly && !privateView && !select('#deepseek-consent, #google-login, .tiers button[data-target=monthly]') ? {
      mode:'production', account:null, characterLimit:2000, services:{ai:false,email:false,stripe:false}, allowance:{limit:1}
    } : await api('session');
    const integrated = {...context,state,homeDraft};
    if(id==='home' && state.account && state.previewId){
      if(pendingPreview?.id===state.previewId)integrated.previewRequest=pendingPreview.request;
      for(const a of all('.language-picker a[lang]:not([aria-current])')){
        a.addEventListener('click',event=>{
          if(event.defaultPrevented||event.button||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
          try{tab.put('localePreview',JSON.stringify({id:state.previewId,time:Date.now()}));}catch{}
        });
      }
    }
    if (context.app.dataset.access === 'account' && !state.account) {
      return go('signin',['monthly','annual','billing'].includes(id)?{next:id}:state.mode==='production'?{next:'journal'}:{},true);
    }
    if (state.mode==='production' && (privateView || state.account || id==='home' || id==='signin')) {
      window.addEventListener('pageshow',event=>{if(event.persisted) location.reload();});
      window.addEventListener('pagehide',()=>{if (privateView || state.account) main.style.visibility='hidden';});
      if ('BroadcastChannel' in window) {
        const channel=new BroadcastChannel('dream-account');
        channel.onmessage=event=>{
          if (event.data==='signout') {
            tab.clear();
            main.style.visibility='hidden';
            location.replace(translatedPath('/account'));
          }
        };
      }
    }
    if (app.dataset.staff === 'true') {
      const {staffView} = await import('./staff.js');
      const staffReady = await staffView(integrated);
      if (!staffReady) return;
    }
    if (state.account) {
      for (const anchor of all('header [data-target=signin]')) {
        anchor.textContent = translate('Account');
        anchor.href = url(state.mode==='production'?'signin':'journal');
      }
    }
    if(id==='art'||id==='shared')await connectGallery(integrated);
    if (basePath(location.pathname) === '/') await connectEditor(integrated);
    if (basePath(location.pathname) === '/dream-interpretation') await connectResult(integrated);
    if (select('#google-login')) await connectGoogle(integrated);
    else if (accountScreens.has(id) && (state.mode !== 'production' || state.services.email)) connectAuth(integrated);
    if (journalScreens.has(id)) await connectJournal(integrated);
    if ((state.mode !== 'production' || state.services.stripe) && (billingScreens.has(id) || id.startsWith('pending-') || id.startsWith('failed-'))) {
      await connectBilling(integrated);
    } else if(state.mode==='production' && !state.services.stripe && (id==='plans'||billingScreens.has(id)||id.startsWith('pending-'))) {
      for(const b of main.querySelectorAll('.tiers button[disabled]')) b.textContent=translate('Checkout unavailable');
      if(id!=='plans')main.replaceChildren(element('h1',translate('Billing is temporarily unavailable')),element('p',translate('Please contact support if you need help with a subscription.')));
    }
    if (id === 'requested') {
      if (!tab.get('refundReceipt')) return go('refund', {}, true);
      main.querySelector('h1').textContent = uiLabel('Your test refund request was recorded.');
      main.querySelector('p').textContent = uiLabel('Refund review remains pending.');
    }
    if (id === 'refunded') return go('billing', {}, true);
    if (basePath(location.pathname) === '/contact') wireContact(integrated);
    if (id === 'cookies' || id === 'cookie-confirm') wirePreferences(integrated);
  } catch (error) {
    if (app.dataset.access !== 'public' && main) {
      main.replaceChildren(element('h1', translate('This page is unavailable')));
    }
    if (main) {
      // Public symbol lookup is initialized independently and needs no account session.
      for (const control of main.querySelectorAll('form:not(#lookup) :is(button,input,textarea)')) {
        if (homeDraft && control.id==='dream') continue;
        control.disabled=true;
      }
      const retry=element('button',translate('Reload page'),'button');
      retry.addEventListener('click',()=>location.reload());
      const feedback=note(main, error.message || translate('The integration is unavailable.'), 'bad', [retry]);
      if (id==='home') select('.notice')?.after(feedback);
      if (id==='art' && select('#gallery-body')) {
        select('#gallery-body').hidden=false;
        select('#gallery-body').replaceChildren(feedback);
      }
    }
  }
  app.dataset.ready = 'true';
}

function wireContact({id,go,state}) {
  const live=state.mode==='production';
  const queue = state.mode === 'local' ? 'local support queue' : 'preview support queue';
  const main = select('main');
  if (id === 'received') {
    if (!tab.get('supportReceipt')) return go('contact', {}, true);
    if (!live) main.querySelector('p').textContent = uiLabel('Your test request was stored in the ') + queue + '.';
    return;
  }
  const form = main.querySelector('form');
  form.querySelector('input[type=email]').value = '';
  if (!live) form.querySelector('button').textContent = translate('Send test message');
  const deletion = id === 'contact-privacy' && tab.get('privacyRequest') === 'delete';
  form.querySelector('textarea').value = deletion ? (pageLocale()==='zh'?'请处理我的账号删除申请。':uiLabel('Please review my request to delete my account.')) : '';
  if (deletion) tab.drop('privacyRequest');
  if (state.account) {
    const email = form.querySelector('input[type=email]');
    email.value = state.account.email;
    email.readOnly = true;
  }
  const notes = main.querySelectorAll('.note');
  const updates = notes[notes.length - 1];
  if (updates && !live) updates.textContent = uiLabel('Use fictional details. Submissions are saved to the ') + queue + '.';
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('button');
    if (button.disabled) return;
    button.disabled = true;
    try {
      const receipt = await api('support', 'POST', {
        type: form.querySelector('select').value,
        email: form.querySelector('input[type=email]').value,
        message: form.querySelector('textarea').value,
      });
      tab.put('supportReceipt', receipt.id);
      go('received');
    } catch (error) {note(form, error.message, 'bad');}
    finally {button.disabled = false;}
  });
}

function wirePreferences({id,go,state}) {
  const zh=pageLocale()==='zh';
  if (id === 'cookie-confirm') {
    const choice = getAnalyticsChoice();
    if (!['allow','reject'].includes(choice)) return go('cookies', {}, true);
    select('main p').textContent = zh ? (choice==='allow' ? (state.mode==='production'?'已允许公开文章的访问统计。你可以随时更改选择。':'已允许统计。本地预览不会运行统计工具。'):'可选统计已关闭。你可以随时更改选择。') : choice === 'allow'
      ? state.mode==='production' ? uiLabel('Analytics are allowed on public articles. You can change your choice at any time.') : uiLabel('Analytics allowed. No analytics run in this preview.')
      : uiLabel('Optional analytics are off. You can change this choice at any time.');
    return;
  }
  if (id !== 'cookies') return;
  const choice=getAnalyticsChoice();
  select('main').querySelectorAll('[data-target=cookie-confirm]').forEach((option, i) => {
    const value = i === 0 ? 'allow' : 'reject';
    if (choice === value) option.textContent += zh?' · 当前选择':pageLocale()==='pt'?' · Selecionado':pageLocale()==='fr'?' · Sélection actuelle':pageLocale()==='ja'?'（選択中）':pageLocale()==='de'?' · Ausgewählt':pageLocale()==='es'?' · Actual':' · current';
    if (navigator.globalPrivacyControl && value==='allow') {
      option.hidden=true;
      select('main p').append(zh?' 浏览器已开启全局隐私控制，访问统计将保持关闭。':uiLabel(' Your browser’s Global Privacy Control keeps analytics off.'));
      return;
    }
    option.addEventListener('click', event => {
      event.preventDefault();
      if(!saveAnalyticsChoice(value))return note(select('main'),zh?'当前浏览器无法保存选择。访问统计将保持关闭。':uiLabel('This browser could not save your choice. Analytics remain off.'),'bad');
      go('cookie-confirm');
    });
  });
}
