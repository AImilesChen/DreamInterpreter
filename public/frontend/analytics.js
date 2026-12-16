const preference='dreaminterpretation.analyticsPreference';
const site='https://dreaminterpretation.online';
const paths=new Set(['/dream-dictionary','/dream-dictionary/snake','/dream-dictionary/water','/dream-dictionary/teeth',
  '/dream-scenarios/being-chased','/dream-scenarios/falling','/dream-themes/recurring-dreams',
  '/dream-emotions/feeling-afraid','/dream-guides/how-to-interpret-dreams']);

export function canMeasure(id,choice,location,entry) {
  const symbol=entry&&/^[a-z0-9-]+$/.test(entry)&&location.pathname==='/dream-dictionary/'+entry;
  return /^G-[A-Z0-9]{6,18}$/.test(id||'') && choice==='allow' && location.origin===site &&
    (paths.has(location.pathname) || !!symbol) && !location.search && !location.hash;
}

export function startAnalytics(app) {
  const id=app.dataset.ga;
  if (!id || window.dreamTagStarted || navigator.globalPrivacyControl) return;
  let choice;
  try {choice=localStorage.getItem(preference);} catch {return;}
  if (!canMeasure(id,choice,location,app.dataset.dictionaryEntry)) return;
  window.dreamTagStarted=true;
  const layer=window.dataLayer=window.dataLayer||[];
  function tag(){layer.push(arguments);}
  const page=site+location.pathname;
  const disable=()=>{window['ga-disable-'+id]=true;};
  window.addEventListener('storage',event=>{
    if (event.key===null || (event.key===preference && event.newValue!=='allow')) disable();
  });
  window.addEventListener('pageshow',()=>{if(localStorage.getItem(preference)!=='allow') disable();});
  tag('consent','default',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
  tag('js',new Date());
  tag('config',id,{send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,
    page_location:page,page_referrer:'',cookie_domain:location.hostname});
  tag('event','page_view',{page_location:page,page_referrer:''});
  document.addEventListener('click',event=>{
    if (event.target.closest?.('main a[data-target=home][href="/#interpret"]') && !window['ga-disable-'+id])
      tag('event','interpret_link_click',{page_location:page,page_referrer:''});
  });
  const script=document.createElement('script');
  script.async=true;
  script.referrerPolicy='no-referrer';
  script.src='https://www.googletagmanager.com/gtag/js?id='+id;
  document.head.append(script);
}
