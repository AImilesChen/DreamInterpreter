// These functions run in the browser and the Worker. Only public catalog
// records enter the index. The text being looked up never enters the index.
export const dictionaryPath='/dream-dictionary';
export const pageSize=12;
export const normalize=value=>String(value).normalize('NFKC').toLowerCase()
  .replace(/[’']/g,'').replace(/[^a-z0-9]+/g,' ').trim();

export function lookup(entries,query) {
  const q=normalize(query).replace(/^dreams? (?:of|about) /,'').replace(/ dreams?( meanings?)?$/,'').replace(/^(?:a|an|the) /,'');
  if (!q) return query.trim() ? [] : entries;
  const scored=[];
  for(const record of entries){
    const terms=[record.title, ...record.aliases].map(normalize);
    const score=terms[0]===q?0:terms.includes(q)?1:terms.some(t=>t.startsWith(q))?2:
      terms.some(t=>t.includes(' '+q))?3:q.length>=3&&terms.some(t=>t.includes(q))?4:5;
    if(score<5)scored.push({record,score});
  }
  return scored.sort((a,b)=>a.score-b.score).map(({record})=>record);
}

const ambiguous=new Set('back left right head arms face hands hand feet legs mouth skin eyes body nose hair heart neck foot nail watch ring floor orange party pen cup plate rose kid flat coat light cap lift suit date lap top wave fall key press'.split(' '));
export function makeMatcher(entries){
  const phrases=new Map();
  let longest=1;
  for(const record of entries){
    for(const phrase of new Set([...record.aliases,record.title])){
      const term=normalize(phrase);
      if(!term)continue;
      longest=Math.max(longest,term.split(' ').length);
      phrases.set(term,record);
    }
  }
  return function match(text,limit=4){
    const words=normalize(text).split(' ');
    const results=new Set();
    for(let start=0;start<words.length && results.size<limit;start++){
      for(let size=Math.min(longest,words.length-start);size;size--){
        const key=words.slice(start,start+size).join(' ');
        const record=phrases.get(key);
        if(!record)continue;
        const prior=words[start-1]||'';
        if(ambiguous.has(key) && !/^(?:the|an?|my|your|his|her|their|our|its|this|that|one|both|silver|gold|old|front|wedding|wooden|broken)$/.test(prior))continue;
        if(record.slug==='chasing' && /^(?:me|us|her|him|them)$/.test(words[start+size]||''))continue;
        if(record.slug==='knife' && !/\b(dinner|kitchen|table|cutlery|fork|meal)\b/.test(normalize(text)))continue;
        results.add(record);
        start+=size-1;
        break;
      }
    }
    return [...results];
  };
}
