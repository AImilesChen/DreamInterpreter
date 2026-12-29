import {basePath} from './locale.js';

const sections=new Set(['/','/dream-art','/dream-map','/dream-dictionary','/subscription']);
export function prefetchNavigation(app){
  const connection=navigator.connection;
  if(connection?.saveData||['slow-2g','2g','3g'].includes(connection?.effectiveType))return;
  const head=app.querySelector('header');
  if(!head||!document.createElement('link').relList.supports?.('prefetch'))return;
  const seen=new Set();
  let timer;
  function schedule(event){
    clearTimeout(timer);
    const anchor=event.target.closest('a[href]');
    if(!anchor||anchor.target||anchor.download||seen.size>=2)return;
    const url=new URL(anchor.href);
    if(url.origin!==location.origin||url.search||url.hash||url.pathname===location.pathname||
       !sections.has(basePath(url.pathname))||seen.has(url.pathname))return;
    timer=setTimeout(()=>{
      if(document.hidden||(!anchor.matches(':hover')&&anchor!==document.activeElement))return;
      seen.add(url.pathname);
      const link=document.createElement('link');
      link.rel='prefetch';
      link.as='document';
      link.href=url.href;
      link.fetchPriority='low';
      document.head.append(link);
    },180);
  }
  head.addEventListener('pointerover',schedule);
  head.addEventListener('focusin',schedule);
  for(const event of ['pointerleave','focusout','click'])head.addEventListener(event,()=>clearTimeout(timer));
}
