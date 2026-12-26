import {ptName} from './portuguese-symbols.js';
import {frName} from './french-symbols.js';
import {jaName} from './japanese-symbols.js';
import {deName} from './german-symbols.js';
import {esName} from './spanish-symbols.js';
import {uiLabel} from './ui-label.js';
import {reflectionGroups} from './reading-text.js';
import {symbolNames} from './chinese-symbols.js';
import {element as el,link} from './dom.js';
import {originalCard} from './reading-history.js';
import {pageLocale,translatedPath} from './locale.js';

export function isChinese(text){
  return /\p{Script=Han}/u.test(text) && !/[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(text);
}

// Reflow older, single-block readings locally without rewriting a saved dream.
export function readingParagraphs(parent,text,opening=false){
  const blocks=text.split(/\n+/).map(s=>s.trim()).filter(Boolean);
  const zh=isChinese(text);
  const japanese=/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(text);
  const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter(japanese?'ja':zh?'zh':'en',{granularity:'sentence'}):null;
  let first=opening;
  function add(value){
    parent.append(el('p',value.trim(),first?'reading-hook':'reading-copy'));
    first=false;
  }
  for(const block of blocks){
    if(!segmenter || block.length<=(zh||japanese?74:175)){add(block);continue;}
    let part='';
    for(const {segment} of segmenter.segment(block)){
      part+=segment;
      if(first || part.length>=(zh||japanese?64:145)){add(part);part='';}
    }
    if(part.trim())add(part);
  }
}

export function renderDeepReading(main, data, saved, item, url) {
  const zh=pageLocale()==='zh'||pageLocale()==='en'&&isChinese(data.summary);
  const t=(cn,en)=>zh?cn:en;
  main.classList.add('deep-reading');
  if(zh && pageLocale()!=='zh')main.lang='zh-Hans';
  const intro=main.querySelector('.lead');
  const footer=main.querySelector(':scope > .row');
  while(intro.nextSibling) intro.nextSibling.remove();
  main.querySelector('.eyebrow').textContent=t('私人梦境解读',uiLabel('Private dream interpretation'));
  main.querySelector('h1').textContent=data.title;
  intro.textContent=saved?t('已存入私人日记 · 根据当时提交的梦境解读',uiLabel('Saved in your private journal · Based on the original dream'))
    :t('保留 24 小时，保存至私人日记后可随时回看。',uiLabel('Available for 24 hours. Save to your journal to keep this reading.'));
  main.append(reportBody(data,item,url));
  if(footer)main.append(footer);
}

export function reportBody(data,item,url,{publicCopy=false}={}) {
  const zh=pageLocale()==='zh'||pageLocale()==='en'&&(!publicCopy && isChinese(data.summary));
  const t=(cn,en)=>zh?cn:en;
  const body=el('div',null,'report-body');
  function section(title,cls=''){
    const block=el('section',null,cls);
    block.append(el('h2',title));
    body.append(block);
    return block;
  }
  if(item)body.append(originalCard(item,{zh,url}));
  const summary=section(t('这个梦可能意味着什么',uiLabel('What your dream may mean')),'report-summary');
  readingParagraphs(summary,data.summary,true);
  let symbols;
  if(data.version===3){
    const titles={
      recent:t('你最近可能正在经历什么',uiLabel('What you may be experiencing lately')),
      needs:t('你内心的愿望与需要',uiLabel('What you may want or need')),
      clues:t('梦里值得留意的线索',uiLabel('Clues in your dream')),
      overlooked:t('你可能忽略的感受',uiLabel('A feeling you may have missed')),
      takeaway:t('这个梦给你的启发',uiLabel('What you can take from this dream')),
    };
    for(const {key,blocks} of reflectionGroups(data)){
      const group=section(titles[key],'reflection-'+key);
      if(key==='clues')symbols=group;
      for(const {heading,paragraphs} of blocks){
        if(heading)group.append(el('h3',heading,'reflection-heading'));
        for(const paragraph of paragraphs)readingParagraphs(group,paragraph);
      }
    }
  }else{
    symbols=section(data.symbolHeading||t('梦里的关键意象',uiLabel('How the symbols fit together')));
    readingParagraphs(symbols,data.symbols);
    for(const {question,answer} of data.followUps||[])readingParagraphs(section(question,'report-answer'),answer);
    const scenes=section(t('逐幕解读',uiLabel('Your dream, scene by scene')),'report-scenes');
    data.chapters.forEach((c,i)=>{
      const scene=el('section',null,'report-scene');
      const heading=el('h3'),number=el('span',String(i+1).padStart(2,'0'));
      heading.append(number,document.createTextNode(c.heading));
      scene.append(heading);
      readingParagraphs(scene,c.reading);
      readingParagraphs(scene,c.connection);
      scenes.append(scene);
    });
    if(!data.symbolHeading && !data.followUps)body.append(symbols);
  }
  if(data.related?.length){
    const nav=el('nav',null,'report-links');
    nav.setAttribute('aria-label',t('相关梦境词条',uiLabel('Related dream meanings')));
    for(const item of data.related){
      const path='/dream-dictionary/'+encodeURIComponent(item.slug);
      nav.append(link(path,(pageLocale()==='pt'?ptName(item.slug):pageLocale()==='fr'?frName(item.slug):pageLocale()==='ja'?jaName(item.slug):pageLocale()==='de'?deName(item.slug):pageLocale()==='es'?esName(item.slug)||item.title:zh?symbolNames[item.slug]||item.zh||item.title:item.title)+(pageLocale()==='zh'&&path===translatedPath(path)?' · 英文版':'')+' ↗'));
    }
    symbols.append(el('small',t('延伸阅读 · 梦境词典',uiLabel('Explore the dream dictionary'))),nav);
  }
  if(data.version!==3)for(const [label,key] of [
    [t('情绪在哪里发生了变化',uiLabel('The emotional turning point')),'emotion'],
    [t('换个角度看这个梦',uiLabel('Another way to read it')),'perspectives'],
    [t('和现实生活的联系',uiLabel('Where this might show up in your life')),'life'],
    [t('醒来后可以试试',uiLabel('A small step to try')),'takeaway'],
  ])readingParagraphs(section(label),data[key]);
  const box=el('blockquote'),list=el('ol');
  for(const question of data.questions)list.append(el('li',question));
  box.append(el('small',t('留给自己的问题',uiLabel('Questions to sit with'))),list);
  body.append(box,el('small',t('AI 解读仅供个人反思。你对这些人和事的记忆，可能比通用的象征含义更贴切。',uiLabel('This AI reading offers possibilities for reflection. Your own associations matter most.'))));
  return body;
}
