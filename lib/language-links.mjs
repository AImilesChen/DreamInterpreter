// Only carry the same allowlisted state as the server-rendered language menu.
export function languageSuffix(query){
  const params=new URLSearchParams();
  for(const key of ['view','next','reading','entry','tab','order','example','journal','show','category','group','letter','page','from','q','symbol','date','sort','country','art','action','share']) {
    if(key==='page'&&query?.letter)continue;
    if(typeof query?.[key]==='string')params.set(key,query[key]);
  }
  return params.size?'?'+params:'';
}

export function restoreLanguageLinks(markup,path,query,placeholder){
  const suffix=languageSuffix(query).replaceAll('&','&amp;');
  if(!suffix && !placeholder)return markup;
  // The path substitution is only used for validated, canonical UUIDs.
  return markup.replace(/<details class="language-picker"[^>]*>[\s\S]*?<\/details>/, menu =>
    menu.replace(/href="([^"]+)" lang=/g, (_,href)=>
      'href="'+(placeholder?href.replace(placeholder,path):href)+suffix+'" lang='));
}
