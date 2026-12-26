import {uiLabel} from './ui-label.js';
import {basePath,localeForPath,localePath} from './locale.js';

const legacy='dreaminterpretation.analyticsPreference';
const preference=legacy+'.v2';
const clarityId='zttxtk5y53';
const ahrefsKey='h9bXy+x4YK5taQOQy3AR2A';
const site='https://dreaminterpretation.online';
const paths=new Set(['/dream-dictionary/snake','/dream-dictionary/water','/dream-dictionary/teeth',
  '/dream-scenarios/being-chased','/dream-scenarios/falling','/dream-themes/recurring-dreams',
  '/dream-emotions/feeling-afraid','/dream-guides/how-to-interpret-dreams']);

export function canMeasure(id,choice,location,entry) {
  const path=basePath(location.pathname);
  const symbol=entry&&/^[a-z0-9-]+$/.test(entry)&&path==='/dream-dictionary/'+entry;
  return /^G-[A-Z0-9]{6,18}$/.test(id||'') && choice==='allow' && location.origin===site &&
    (paths.has(path) || !!symbol) && !location.search && !location.hash;
}

export function getAnalyticsChoice(){
  if(navigator.globalPrivacyControl)return 'reject';
  try{
    const value=localStorage.getItem(preference);
    if(value==='allow'||value==='reject')return value;
    // A previous refusal still applies. Ask again before enabling new vendors.
    return localStorage.getItem(legacy)==='reject'?'reject':null;
  }catch{return 'reject';}
}

function clearCookies(){
  for(const pair of document.cookie.split(';')){
    const key=pair.trim().split('=')[0];
    if(!/^(_ga(?:_[A-Z0-9]+)?|_clck|_clsk)$/.test(key))continue;
    document.cookie=key+'=; Path=/; Max-Age=0; Secure';
    document.cookie=key+'=; Path=/; Max-Age=0; Domain=dreaminterpretation.online; Secure';
  }
}

export function saveAnalyticsChoice(value){
  if(!['allow','reject'].includes(value)||(value==='allow'&&navigator.globalPrivacyControl))return false;
  try{
    localStorage.setItem(preference,value);
    if(value==='reject')clearCookies();
    return true;
  }catch{return false;}
}

function vendor(url,key){
  const script=document.createElement('script');
  script.async=true;
  script.referrerPolicy='no-referrer';
  if(key)script.dataset.key=key;
  script.src=url;
  document.head.append(script);
}

export function startAnalytics(app) {
  const id=app.dataset.ga;
  const eligible=()=>canMeasure(id,'allow',location,app.dataset.dictionaryEntry)&&
    !navigator.globalPrivacyControl&&!app.querySelector('main input,main textarea,main [contenteditable]');
  if(!eligible()||window.dreamTagStarted)return;
  const choice=getAnalyticsChoice();
  if(choice==='reject')return;
  if(choice==='allow')return enable(id);
  const locale=localeForPath(location.pathname);
  const zh=locale==='zh';
  const panel=document.createElement('section');
  panel.className='analytics-choice';
  panel.setAttribute('aria-label',zh?'可选访问统计':uiLabel('Optional analytics'));
  const text=document.createElement('p');
  text.textContent=zh
    ? '允许统计公开文章的访问和互动情况，帮助我们改善阅读体验。你可以随时更改选择。 '
    : uiLabel('Allow optional analytics to help us improve public articles by measuring visits and interactions. You can change your choice anytime. ');
  const policy=document.createElement('a');
  policy.href=localePath('/privacy-policy',locale);
  policy.textContent=zh?'隐私政策':uiLabel('Privacy Policy');
  text.append(policy);
  panel.append(text);
  const actions=document.createElement('div');
  actions.className='analytics-actions';
  const manage=document.createElement('a');
  manage.className='button';
  manage.href=localePath('/?view=cookies',locale);
  manage.textContent=zh?'管理':uiLabel('Manage');
  actions.append(manage);
  for(const [label,value] of [[zh?'拒绝':uiLabel('Reject'),'reject'],[zh?'接受':uiLabel('Accept'),'allow']]){
    const button=document.createElement('button');
    button.type='button';
    button.className='button';
    button.textContent=label;
    button.onclick=()=>{
      const saved=saveAnalyticsChoice(value);
      panel.remove();
      if(saved&&value==='allow'&&eligible())enable(id);
    };
    actions.append(button);
  }
  panel.append(actions);
  // The existing screen content owns the non-React controls. Inserting
  // a sibling next to it before hydration would make React replace the page.
  const content=app.querySelector('.screen-content');
  if(!content)return;
  content.append(panel);
  window.addEventListener('storage',event=>{
    if(event.key===preference&&getAnalyticsChoice())panel.remove();
  });
}

function enable(id){
  if(window.dreamTagStarted||getAnalyticsChoice()!=='allow')return;
  window.dreamTagStarted=true;
  const layer=window.dataLayer=window.dataLayer||[];
  function tag(){layer.push(arguments);}
  const page=site+location.pathname;
  const disable=()=>{
    if(window['ga-disable-'+id])return;
    window['ga-disable-'+id]=true;
    tag('consent','update',{analytics_storage:'denied'});
    window.clarity?.('consentv2',{ad_Storage:'denied',analytics_Storage:'denied'});
    clearCookies();
    location.reload();
  };
  window.addEventListener('storage',event=>{
    if (event.key===null || (event.key===preference && event.newValue!=='allow')) disable();
  });
  window.addEventListener('pageshow',()=>{if(getAnalyticsChoice()!=='allow')disable();});
  tag('consent','default',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
  tag('js',new Date());
  tag('config',id,{send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,
    page_location:page,page_referrer:'',cookie_domain:location.hostname});
  tag('event','page_view',{page_location:page,page_referrer:''});
  document.addEventListener('click',event=>{
    if (event.target.closest?.('main a[data-target=home][href="/#interpret"]') && !window['ga-disable-'+id])
      tag('event','interpret_link_click',{page_location:page,page_referrer:''});
  });
  vendor('https://www.googletagmanager.com/gtag/js?id='+id);
  window.clarity=window.clarity||function(){(window.clarity.q=window.clarity.q||[]).push(arguments);};
  window.clarity('consentv2',{ad_Storage:'denied',analytics_Storage:'granted'});
  vendor('https://www.clarity.ms/tag/'+clarityId);
  vendor('https://analytics.ahrefs.com/analytics.js',ahrefsKey);
}
