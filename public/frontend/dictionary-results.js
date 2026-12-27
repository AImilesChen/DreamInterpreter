// Both SSR and live lookup use this card, with the destination set separately.
const escape=value=>value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export function cardBody({image,name,category,summary}){
  return '<img src="'+escape(image)+'" alt="" width="192" height="192" loading="lazy" decoding="async">'+
    '<span class="result-copy"><small>'+escape(category)+'</small><strong>'+escape(name)+'</strong>'+
    '<span class="result-summary">'+escape(summary)+'</span></span><span class="result-arrow" aria-hidden="true">↗</span>';
}
export function resultCount(locale,n){
  const unit={
    en:n===1?'symbol':'symbols',zh:'个词条',ja:'件',
    de:n===1?'Eintrag':'Einträge',es:n===1?'entrada':'entradas',
    fr:n>1?'résultats':'résultat',pt:n===1?'resultado':'resultados'
  };
  return n+(locale==='ja'?'':' ')+unit[locale];
}
export function searchTitle(locale,q){
  return {en:'Results for “'+q+'”',zh:'「'+q+'」的搜索结果',ja:'「'+q+'」の検索結果',
    es:'Resultados para «'+q+'»',de:'Ergebnisse für „'+q+'“',fr:'Résultats pour « '+q+' »',
    pt:'Resultados para “'+q+'”'}[locale];
}
