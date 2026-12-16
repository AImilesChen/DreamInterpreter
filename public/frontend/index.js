import {select, all, element, link, note} from './dom.js';
import {createDemoStore} from './demo-store.js';
import {setupDictionary} from './dictionary.js';
import {setupEditor, setupResult} from './interpret.js';
import {setupAccount} from './account.js';
import {setupBilling} from './billing.js';
import {setupIntegration} from './integration.js';

async function initialize() {
  const app = select('.app-screen');
  if (!app) return;
  if (app.dataset.ga) import('./analytics.js').then(module=>module.startAnalytics(app)).catch(()=>{});
  const id = app.dataset.screen;
  const demo = app.dataset.demo === 'true';
  const fixture = app.dataset.fixture === 'true';
  const store = createDemoStore(sessionStorage);
  const current = demo ? store.read() : {profile: null};
  const query = new URLSearchParams(location.search);
  if(id==='home' && query.get('symbol')==='spaceship' && location.hash==='#interpret'){
    const dream=select('#dream');
    if(dream)dream.placeholder='Where was the spaceship going? Who was with you, and how did you feel?';
  }
  const routes = typeof PUBLIC_ROUTES !== 'undefined' ? PUBLIC_ROUTES : await fetch('/ui/routes.json').then(response => {
    if (!response.ok) throw new Error('Route list unavailable');
    return response.json();
  });
  function url(view, options = {}, hash = '') {
    const result = new URL(routes[view].url, location.origin);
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
      script.type='module';script.src='/ui/dream-map.js';
      script.onerror=()=>{select('#map-status').textContent='We couldn’t load the map. Reload this page to try again.';};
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
    const enter = element('button', 'Open staff demo', 'button gold');
    enter.addEventListener('click', () => {
      store.update(state => {state.staff = true;});
      go(location.pathname.slice(1).replace('/', '-'));
    });
    note(main, 'Use fictional records to review the staff interface.', '', [enter]);
  } else if (demo && !fixture && app.dataset.staff === 'true' && !current.staff) {
    const target = location.pathname + '?view=admin-denied';
    return location.replace(target);
  }

  if (current.profile && !fixture) {
    for (const anchor of all('header [data-target=signin]')) {
      anchor.textContent = 'Account';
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
  if (location.pathname === '/account' && !['billing','manage','cancel','canceled','payment-method','refund','requested','refunded'].includes(id)) {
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
    const clear = element('button', 'Clear local demo data', 'button');
    const confirmation = element('dialog');
    confirmation.append(element('h2', 'Clear local demo data?'), element('p', 'This removes the sample account, drafts, diary and billing state from this tab.'));
    const actions = element('div', '', 'row');
    const keep = element('button', 'Keep demo data', 'button');
    const remove = element('button', 'Clear demo data', 'button danger');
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
  menu.addEventListener('toggle', () => toggle.setAttribute('aria-label', menu.open ? 'Close menu' : 'Open menu'));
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
          else note(main, 'Your preference has been saved.');
        });
      });
      main.append(link('/', 'Return to the dream interpreter'));
    }
    return;
  }
  for (const anchor of all('[data-target=cookies]')) anchor.href = url('cookies');
  if (location.pathname !== '/contact') return;
  if (id === 'received' && !fixture) {
    if (!demo || !store.read().contactAccepted) return go('contact', {}, true);
    main.querySelector('h1').textContent = 'Demo message reviewed.';
    main.querySelector('p').textContent = 'No message was sent.';
    return;
  }
  const form = main.querySelector('form');
  if (!form || fixture) return;
  form.querySelector('input[type=email]').value = '';
  if (demo) form.querySelector('button').textContent = 'Preview message';
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!demo) {
      note(main, 'Contact submissions will be available after a support channel is configured.', 'bad');
      return;
    }
    if (!form.reportValidity()) return;
    store.update(state => {state.contactAccepted = true;});
    go('received');
  });
}

initialize().catch(() => {
  const main = select('main');
  if (main) note(main, "The interactive controls couldn't start. Reload this page to try again.", 'bad');
});
