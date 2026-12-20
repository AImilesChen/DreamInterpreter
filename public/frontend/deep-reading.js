import {element as el,link} from './dom.js';

export function isChinese(text){
  return /\p{Script=Han}/u.test(text) && !/[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(text);
}

export function renderDeepReading(main, data, saved) {
  const zh=isChinese(data.summary);
  const t=(cn,en)=>zh?cn:en;
  main.classList.add('deep-reading');
  if(zh)main.lang='zh';
  const intro=main.querySelector('.lead');
  const footer=main.querySelector(':scope > .row');
  while(intro.nextSibling) intro.nextSibling.remove();
  main.querySelector('.eyebrow').textContent=t('私人梦境解读','Private dream interpretation');
  main.querySelector('h1').textContent=data.title;
  intro.textContent=saved?t('已存入私人日记 · 根据当时提交的梦境解读','Saved in your private journal · Based on the original dream')
    :t('本标签页保留 24 小时，保存至私人日记后可随时回看。','Available in this tab for 24 hours. Save to your journal to keep this reading.');
  const body=el('div',null,'report-body');
  function section(title,cls=''){
    const block=el('section',null,cls);
    block.append(el('h2',title));
    body.append(block);
    return block;
  }
  function paragraphs(parent,text){
    for(const p of text.split(/\n+/).map(s=>s.trim()).filter(Boolean))parent.append(el('p',p));
  }
  const summary=section(t('这个梦可能意味着什么','What your dream may mean'),'report-summary');
  paragraphs(summary,data.summary);
  const original=el('details',null,'report-original');
  original.append(el('summary',t('查看梦境原文','Read your original dream')),el('p',data.details));
  summary.append(original);
  const scenes=section(t('逐幕解读','Your dream, scene by scene'),'report-scenes');
  data.chapters.forEach((c,i)=>{
    const scene=el('section',null,'report-scene');
    const heading=el('h3'),number=el('span',String(i+1).padStart(2,'0'));
    heading.append(number,document.createTextNode(c.heading));
    scene.append(heading);
    paragraphs(scene,c.reading);
    paragraphs(scene,c.connection);
    scenes.append(scene);
  });
  const symbols=section(t('梦里的关键意象','How the symbols fit together'));
  paragraphs(symbols,data.symbols);
  if(data.related?.length){
    const nav=el('nav',null,'report-links');
    nav.setAttribute('aria-label',t('相关梦境词条','Related dream meanings'));
    for(const item of data.related){
      nav.append(link('/dream-dictionary/'+encodeURIComponent(item.slug),(zh?item.zh:item.title)+' ↗'));
    }
    symbols.append(el('small',t('延伸阅读 · 英文梦境词典','Explore the dream dictionary')),nav);
  }
  for(const [label,key] of [
    [t('情绪在哪里发生了变化','The emotional turning point'),'emotion'],
    [t('换个角度看这个梦','Another way to read it'),'perspectives'],
    [t('和现实生活的联系','Where this might show up in your life'),'life'],
    [t('醒来后可以试试','A small step to try'),'takeaway'],
  ])paragraphs(section(label),data[key]);
  const box=el('blockquote'),list=el('ol');
  for(const question of data.questions)list.append(el('li',question));
  box.append(el('small',t('留给自己的问题','Questions to sit with')),list);
  body.append(box,el('small',t('AI 解读仅供个人反思。你对这些人和事的记忆，可能比通用的象征含义更贴切。','This AI reading offers possibilities for reflection. Your own associations matter most.')));
  main.append(body);
  if(footer)main.append(footer);
}
