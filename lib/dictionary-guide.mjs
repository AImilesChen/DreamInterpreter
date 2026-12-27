import {bySlug,entries} from '../backend/dictionary.mjs';
import {railwayExamplePath} from '../content/railway-station-example.mjs';
import {symbolNames} from '../public/frontend/chinese-symbols.js';
import {esName} from '../public/frontend/spanish-symbols.js';
import {deName} from '../public/frontend/german-symbols.js';
import {ptName} from '../public/frontend/portuguese-symbols.js';
import {frName} from '../public/frontend/french-symbols.js';
import {jaName} from '../public/frontend/japanese-symbols.js';
import en from '../content/dictionary-guide/en.json' with {type:'json'};
import zh from '../content/dictionary-guide/zh.json' with {type:'json'};
import es from '../content/dictionary-guide/es.json' with {type:'json'};
import de from '../content/dictionary-guide/de.json' with {type:'json'};
import pt from '../content/dictionary-guide/pt.json' with {type:'json'};
import fr from '../content/dictionary-guide/fr.json' with {type:'json'};
import ja from '../content/dictionary-guide/ja.json' with {type:'json'};

const names={en:id=>bySlug.get(id).title,zh:id=>symbolNames[id],es:esName,de:deName,pt:ptName,fr:frName,ja:jaName};
export const symbolName=(locale,slug)=>names[locale](slug);
const groups=[
  ['snake','dog','cat','wolf','spider'],
  ['mother','father','baby','grandfather','former-partner'],
  ['water','river','ocean','lake','snow'],
  ['house','railway-station','school','hospital','airport'],
  ['train','boat','car','airplane','bicycle'],
  ['teeth','hair','blood','eyes','hands'],
  ['moon','forest','volcano','tree','flower'],
  ['door','key','book','clock','mirror']
];
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const symbol=id=>'/dream-dictionary/'+id;
const arrow='<span aria-hidden="true">↗</span>';
const samples=[
  ['water',symbol('water')],['teeth',symbol('teeth')],['chase','/dream-scenarios/being-chased'],
  ['former',symbol('former-partner')],['house',symbol('house')]
];
const faq=['fragment','same','repeats','people','colors','accuracy','future','ai'];
export const guides={en,zh,es,de,pt,fr,ja};
const fill=text=>text.replace('{count}',entries.length);
export function dictionaryMeta(locale){
  const g=guides[locale];
  return [fill(g.title),fill(g.description)];
}
export function guideParts(locale){
  const g=guides[locale];
  const t=key=>escape(g[key]);
  const row=([key,href],i)=>`<div><h3><a href="${href}">${escape(g.headings[i])} ${arrow}</a></h3><p>${t(key)}</p></div>`;
  return {
    lead:fill(g.lead),placeholder:g.placeholder,browse:g.browse,themes:g.themes,scenes:g.scenes,cta:g.cta,hint:g.hint,
    jumps:['common-symbols','dream-scenarios','themes'].map((id,i)=>
      `<a href="#${id}">${escape(g.jumps[i])} <span aria-hidden="true">↓</span></a>`).join(''),
    directory:`<h2 id="common-title">${t('popular')}</h2>
      <div class="dict-groups">${groups.map((ids,i)=>`<div><h3>${escape(g.groups[i])}</h3>
        <ul>${ids.map(id=>`<li><a href="${symbol(id)}">${escape(names[locale](id))}</a></li>`).join('')}</ul>
      </div>`).join('')}</div>`,
    reading:`<section class="dict-definition"><h2>${t('definition')}</h2><p>${t('about')}</p></section>
      <section class="dict-meanings"><h2>${t('meanings')}</h2>${samples.map(row).join('')}</section>
      <section class="dict-case">
        <img src="/dictionary-symbols/hero/railway-station.webp" loading="lazy" decoding="async" width="896" height="896" alt="">
        <div><h2>${t('contrast')}</h2><p>${t('station')}</p>
          <ul>${['relief','worry','regret'].map(key=>`<li>${t(key)}</li>`).join('')}</ul>
          <a href="${railwayExamplePath}">${t('full')} ${arrow}</a>
        </div>
      </section>
      <section class="dict-method"><h2>${t('instructions')}</h2>
        <ol>${['detail','action','emotion','recent','together'].map(key=>`<li>${t(key)}</li>`).join('')}</ol>
        <a href="/dream-guides/how-to-interpret-dreams">${t('guide')} ${arrow}</a>
      </section>
      <section class="dict-faq"><h2>${t('faq')}</h2>
        ${faq.map(key=>{
          const answer=t(key+'A').replace(/\[([^\]]+)\]/,'<a href="/dream-themes/recurring-dreams">$1</a>');
          return `<details><summary>${t(key+'Q')}<span aria-hidden="true"></span></summary><p>${answer}</p></details>`;
        }).join('')}
      </section>`
  };
}
