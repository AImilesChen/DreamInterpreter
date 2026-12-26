import {prefixedLocales} from './locale.js';
import {uiLabel} from './ui-label.js';
import {select, all, element, link, note} from './dom.js';
import {createDemoStore} from './demo-store.js';
import {setupDictionary} from './dictionary.js';
import {setupEditor, setupResult} from './interpret.js';
import {setupAccount} from './account.js';
import {setupBilling} from './billing.js';
import {setupIntegration} from './integration.js';
import {basePath, localePath, pageLocale, translatedPath} from './locale.js';
import {setupChineseControls,translate} from './zh.js';

const positionSelector='#interpret,.home-content > section,#membership-options,.source-words,.report-body';
async function initialize() {
  const app = select('.app-screen');
  if (!app) return;
  setupChineseControls(app);
  // An ordinary click on the current home logo must not restart the session or reset a draft.
  const brand=app.querySelector('header a.brand');
  if(app.dataset.screen==='home' && brand)brand.addEventListener('click',event=>{
    if(event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey)return;
    const target=new URL(brand.href);
    if(target.origin!==location.origin||target.pathname!==location.pathname||location.search!==target.search)return;
    event.preventDefault();
    if(location.hash)history.replaceState(history.state,'',target.pathname+target.search);
    window.scrollTo(0,0);
  });
  const language = select('.language-picker');
  if(language){
    const dismissOutside=event=>{
      if(language.open && !language.contains(event.target))language.open=false;
    };
    document.addEventListener('click',dismissOutside,true);
    document.addEventListener('focusin',dismissOutside);
    language.addEventListener('keydown',event=>{
      if(event.key==='Escape' && language.open){
        language.open=false;
        language.querySelector('summary').focus();
      }
    });
    const choices=[...language.querySelectorAll('a[lang]')];
    try {
      const preferred=localStorage.getItem('dreaminterpretation.locale');
      const suggested=preferred==='zh'||(!preferred&&navigator.languages?.[0]?.startsWith('zh'));
      if(pageLocale()==='en'&&suggested)language.querySelector('summary').title='简体中文可用';
    }catch{/* The selector works without browser storage. */}
    for(const choice of choices)choice.addEventListener('click',event=>{
      if(event.button||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
      if(choice.hasAttribute('aria-current')){event.preventDefault();language.open=false;return;}
      if(app.dataset.screen==='home' && !location.hash){
        const nodes=[...app.querySelectorAll(positionSelector)];
        const section=nodes.findLast(node=>node.getBoundingClientRect().top<=0 && node.getBoundingClientRect().bottom>0);
        if(section)try{
          const rect=section.getBoundingClientRect();
          sessionStorage.setItem('dream.locale.position',JSON.stringify([Date.now(),choice.pathname,nodes.indexOf(section),-rect.top/rect.height]));
        }catch{}
      }
      try{localStorage.setItem('dreaminterpretation.locale',choice.lang.split('-')[0]);}catch{}
      if(location.hash&&/^#[\w-]+$/.test(location.hash)){
        const target=new URL(choice.href,location.origin);
        if(basePath(target.pathname)===basePath(location.pathname)){
          target.hash=location.hash;
          choice.href=target.pathname+target.search+target.hash;
        }
      }
    });
  }
  if (app.dataset.ga) import('./analytics.js').then(module=>module.startAnalytics(app)).catch(()=>{});
  const id = app.dataset.screen;
  const demo = app.dataset.demo === 'true';
  const fixture = app.dataset.fixture === 'true';
  const store = createDemoStore(sessionStorage);
  const current = demo ? store.read() : {profile: null};
  const query = new URLSearchParams(location.search);
  const order=query.get('order');
  if(basePath(location.pathname)==='/subscription' && /^[\da-f-]{36}$/i.test(order||'') &&
      ['left','pending-monthly','pending-annual'].includes(query.get('view')) && pageLocale()==='en' &&
      prefixedLocales.includes(sessionStorage.getItem('dreamintegration.order-locale-'+order))){
    const targetLocale=sessionStorage.getItem('dreamintegration.order-locale-'+order);
    sessionStorage.removeItem('dreamintegration.order-locale-'+order);
    location.replace(localePath(location.pathname+location.search+location.hash,targetLocale));
    return;
  }
  if(id==='home' && app.dataset.symbolHint && location.hash==='#interpret'){
    const dream=select('#dream');
    if(dream)dream.placeholder=app.dataset.symbolHint;
  }
  const routes = typeof PUBLIC_ROUTES !== 'undefined' ? PUBLIC_ROUTES : await fetch('/ui/routes.json').then(response => {
    if (!response.ok) throw new Error('Route list unavailable');
    return response.json();
  });
  function url(view, options = {}, hash = '') {
    const result = new URL(translatedPath(routes[view].url), location.origin);
    for (const [key, value] of Object.entries(options)) result.searchParams.set(key, value);
    return result.pathname + result.search + hash;
  }
  function go(view, options, replace = false, hash = '') {
    const target = url(view, options, hash);
    if (target === location.pathname + location.search + location.hash) return;
    if (replace) location.replace(target);
    else location.assign(target);
  }
  const context = {routes, demo, fixture, store, id, url, go, query, contentOnly:typeof PUBLIC_ROUTES !== 'undefined'};
  const main = select('main');

  if (app.dataset.integration === 'true') {
    bindMenu();
    if(id==='map'){
      const script=document.createElement('script');
      script.type='module';script.src=typeof MAP_MODULE_URL==='string'?MAP_MODULE_URL:'/ui/dream-map.js';
      script.onerror=()=>{select('#map-status').textContent=translate('We couldn’t load the map. Reload this page to try again.');};
      document.head.append(script);
    }
    setupDictionary(select, all);
    await setupIntegration({...context, app});
    return;
  }
  if (demo && !fixture && app.dataset.access === 'account' && !current.profile) {
    return go('signin', ['monthly','annual'].includes(id) ? {next: id} : {}, true);
  }
  if (demo && !fixture && id === 'admin-denied' && current.staff) {
    return go(location.pathname.slice(1).replace('/', '-'), {}, true);
  }
  if (demo && !fixture && id === 'admin-denied') {
    const enter = element('button', uiLabel('Open staff demo'), 'button gold');
    enter.addEventListener('click', () => {
      store.update(state => {state.staff = true;});
      go(location.pathname.slice(1).replace('/', '-'));
    });
    note(main, uiLabel('Use fictional records to review the staff interface.'), '', [enter]);
  } else if (demo && !fixture && app.dataset.staff === 'true' && !current.staff) {
    const target = location.pathname + '?view=admin-denied';
    return location.replace(target);
  }

  if (current.profile && !fixture) {
    for (const anchor of all('header [data-target=signin]')) {
      anchor.textContent = translate('Account');
      anchor.href = url('journal');
    }
  }
  if (id === 'signin' && current.profile && !fixture) return go('journal', {}, true);
  app.dataset.ready = 'true';

  bindMenu();

  for (const form of all('form')) {
    form.addEventListener('submit', event => event.preventDefault());
  }
  setupDictionary(select, all);
  setupEditor(context);
  setupResult(context);
  if (basePath(location.pathname) === '/account' && !['billing','manage','cancel','canceled','payment-method','refund','requested','refunded'].includes(id)) {
    setupAccount(context);
  }
  if (routes[id]?.group === '账单' || routes[id]?.group === '会员') setupBilling(context);
  setupSupport(context);
  if (fixture) {
    for (const form of all('form[data-next]')) {
      if (form.matches('#interpret')) continue;
      form.addEventListener('submit', () => go(form.dataset.next, {fixture: '1'}));
    }
    for (const anchor of all('main a[data-target]')) {
      const target = anchor.dataset.target;
      if (routes[target]?.access !== 'public' && target !== 'home') {
        const href = new URL(anchor.href);
        href.searchParams.set('fixture', '1');
        anchor.href = href.pathname + href.search + href.hash;
      }
    }
  }

  if (demo && current.profile && id === 'account-privacy' && !fixture) {
    const clear = element('button', uiLabel('Clear local demo data'), 'button');
    const confirmation = element('dialog');
    confirmation.append(element('h2', uiLabel('Clear local demo data?')), element('p', uiLabel('This removes the sample account, drafts, diary and billing state from this tab.')));
    const actions = element('div', '', 'row');
    const keep = element('button', uiLabel('Keep demo data'), 'button');
    const remove = element('button', uiLabel('Clear demo data'), 'button danger');
    actions.append(keep, remove);
    confirmation.append(actions);
    main.append(clear, confirmation);
    clear.addEventListener('click', () => {
      confirmation.showModal();
      keep.focus();
    });
    keep.addEventListener('click', () => confirmation.close());
    remove.addEventListener('click', () => {store.clear(); go('home');});
  }

  if (demo && !fixture && app.dataset.staff === 'true' && current.staff) {
    for (const action of all('main [data-target=admin-reviewed]')) {
      action.addEventListener('click', event => {
        event.preventDefault();
        store.update(state => {state.lastStaffReview = {screen: id, time: new Date().toISOString()};});
        go('admin-reviewed');
      });
    }
    select('form[data-next=admin-reviewed]')?.addEventListener('submit', event => {
      if (!event.currentTarget.reportValidity()) return;
      store.update(state => {state.lastStaffReview = {screen: id, time: new Date().toISOString()};});
      go('admin-reviewed');
    });
  }
}

function bindMenu() {
  const menu = select('#menu');
  if (!menu) return;
  const toggle = menu.querySelector('summary');
  menu.addEventListener('toggle', () => toggle.setAttribute('aria-label', menu.open ? translate('Close menu') : translate('Open menu')));
  menu.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.open) {
      menu.open = false;
      toggle.focus();
    }
  });
}

function setupSupport({demo, fixture, store, id, url, go}) {
  const main = select('main');
  if (id === 'cookies' || id === 'cookie-confirm') {
    const selected = localStorage.getItem('dreaminterpretation.analyticsPreference');
    if (id === 'cookies') {
      select('footer')?.setAttribute('hidden', '');
      const links = main.querySelectorAll('[data-target=cookie-confirm]');
      links.forEach((anchor, index) => {
        const preference = index === 0 ? 'allow' : 'reject';
        if (selected === preference) anchor.textContent += ' · current';
        anchor.addEventListener('click', event => {
          event.preventDefault();
          localStorage.setItem('dreaminterpretation.analyticsPreference', preference);
          if (preference === 'reject') {
            for (const item of document.cookie.split(';')) {
              const key=item.trim().split('=')[0];
              if (/^_ga(_[A-Z0-9]+)?$/.test(key)) {
                document.cookie=key+'=; Path=/; Max-Age=0; Secure';
                document.cookie=key+'=; Path=/; Domain=dreaminterpretation.online; Max-Age=0; Secure';
              }
            }
          }
          if (demo) go('cookie-confirm');
          else note(main, translate('Your preference has been saved.'));
        });
      });
      main.append(link('/', translate('Return to the dream interpreter')));
    }
    return;
  }
  for (const anchor of all('[data-target=cookies]')) anchor.href = url('cookies');
  if (basePath(location.pathname) !== '/contact') return;
  if (id === 'received' && !fixture) {
    if (!demo || !store.read().contactAccepted) return go('contact', {}, true);
    main.querySelector('h1').textContent = uiLabel('Demo message reviewed.');
    main.querySelector('p').textContent = uiLabel('No message was sent.');
    return;
  }
  const form = main.querySelector('form');
  if (!form || fixture) return;
  form.querySelector('input[type=email]').value = '';
  if (demo) form.querySelector('button').textContent = uiLabel('Preview message');
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!demo) {
      note(main, uiLabel('Contact submissions will be available after a support channel is configured.'), 'bad');
      return;
    }
    if (!form.reportValidity()) return;
    store.update(state => {state.contactAccepted = true;});
    go('received');
  });
}

initialize().then(()=>{
  try {
    const key='dream.locale.position';
    const saved=sessionStorage.getItem(key);
    if(!saved)return;
    sessionStorage.removeItem(key);
    const [time,path,index,ratio]=JSON.parse(saved);
    if(location.hash||location.pathname!==path||Date.now()-time>15000||ratio<0||ratio>1)return;
    const node=document.querySelectorAll(positionSelector)[index];
    if(node && !scrollY)scrollTo(0,node.getBoundingClientRect().top+ratio*node.offsetHeight);
  }catch{}
}).catch(() => {
  select('.app-screen')?.setAttribute('data-ready','true');
  const main = select('main');
  if (main) note(main, translate("The interactive controls couldn't start. Reload this page to try again."), 'bad');
});
