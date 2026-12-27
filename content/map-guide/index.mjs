import en from './en.json' with {type:'json'};
import zh from './zh.json' with {type:'json'};
import es from './es.json' with {type:'json'};
import de from './de.json' with {type:'json'};
import pt from './pt.json' with {type:'json'};
import fr from './fr.json' with {type:'json'};
import ja from './ja.json' with {type:'json'};

export const mapGuides={en,zh,es,de,pt,fr,ja};

// A translator can move a link within a sentence without changing its destination.
const targets={
  intro:'#dm-directory', compare:'/dream-dictionary/house', route:'/dream-themes/recurring-dreams',
  cultureResearch:'https://www.nature.com/articles/s41598-023-43319-z',
  memoryResearch:'https://pubmed.ncbi.nlm.nih.gov/36462190/',
  read:'/dream-dictionary', share:'/account?view=journal', emptyA:'#dm-find',
  galleryA:'/dream-art#gallery-body', privacyA:'/privacy-policy'
};
const escape=text=>text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
export function mapText(locale,key){
  const value=mapGuides[locale][key],href=targets[key];
  if(!value?.trim())throw Error('Missing map copy '+locale+' '+key);
  if(!href)return escape(value);
  const match=value.match(/^([^\[\]]*)\[([^\[\]]+)\]([^\[\]]*)$/u);
  if(!match)throw Error('Missing map link '+locale+' '+key);
  const [,before,label,after]=match.map(escape);
  return before+'<a href="'+href+'"'+(href.startsWith('https:')?' rel="noreferrer"':'')+'>'+label+'</a>'+after;
}
