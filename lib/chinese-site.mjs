import {languageSuffix} from './language-links.mjs';
import {editorialPages} from './home-editorial.mjs';
import {homeCopy} from '../content/home-copy.mjs';
import {pricingCopy} from '../content/pricing.mjs';
import {aboutCopy} from '../content/about.mjs';
import {entrySearch} from '../content/dictionary-search.mjs';
import {prepareReading} from './entry-reading.mjs';
import {preview} from './dictionary-previews.mjs';
import {cardBody,resultCount} from '../public/frontend/dictionary-results.js';
import {dictionaryMeta,guideParts} from './dictionary-guide.mjs';
import {mapGuides,mapText} from '../content/map-guide/index.mjs';
import {artGuides} from '../content/art-guide/index.mjs';
import {catalogSites} from './locale-sites.mjs';
import {languageFlag} from './language-flag.mjs';
import design from '../generated/design.json' with {type:'json'};
import {symbolPage,overviewBlock,detailBlocks} from './dictionary-pages.mjs';
import {editorialCopy} from '../content/zh/interface.mjs';
import {load} from 'cheerio';
import {bySlug, browse} from '../backend/dictionary.mjs';
import {symbolNames} from '../public/frontend/chinese-symbols.js';
import {chineseDictionary as chineseSymbols} from '../content/zh/dictionary.mjs';
import {chineseTopics, chineseThemeNames} from '../content/zh/topics.mjs';
import {themes} from '../content/dictionary-themes.mjs';
import {chinesePolicies} from '../content/zh/policies.mjs';
import {readings} from '../content/art-readings/index.mjs';
import {artTitles,chineseArtStories} from '../content/zh/art.mjs';
import {scenarios} from '../content/dream-scenarios.mjs';
import {isSharedDreamPath,localePath,locales,localeCodes} from '../public/frontend/locale.js';
import {translate} from '../public/frontend/zh.js';
import {origin} from './routes.mjs';
import {railwayStationPath,railwayExampleId,railwayExample} from '../content/railway-station-example.mjs';

const dictionary = '/dream-dictionary';
const core = new Map([
  ['/', [homeCopy.zh.title,homeCopy.zh.description]],
  ['/about', [aboutCopy.zh.title,aboutCopy.zh.description]],
  [dictionary, dictionaryMeta('zh')],
  ['/dream-art', ['梦境艺术','浏览来自梦境的画作和故事，发现同一意象在不同故事里呈现的样子。']],
  ['/dream-map', [mapGuides.zh.title,mapGuides.zh.description]],
  ['/account', ['个人中心']], ['/subscription', [pricingCopy.zh.title,pricingCopy.zh.description]], ['/dream-interpretation', ['梦境解读']],
  ['/privacy-policy', ['隐私政策']], ['/terms', ['服务条款']], ['/contact', ['联系我们']]
]);

const symbolPages = new Map(Object.entries(chineseSymbols).map(([id, article]) => [dictionary+'/'+id, article]));
const artPages=new Map(Object.entries(chineseArtStories).map(([id, story])=>['/dream-art/'+id,story]));
const topicPages = new Map();
for (const scenario of scenarios) {
  if (!scenario.symbol && chineseTopics[scenario.slug]) topicPages.set(scenario.path, chineseTopics[scenario.slug]);
}
for (const [path,id] of [['/dream-emotions/feeling-afraid','feeling-afraid'], ['/dream-guides/how-to-interpret-dreams','how-to-interpret-dreams']]) {
  topicPages.set(path,chineseTopics[id]);
}
for (const theme of themes) {
  const localized = chineseThemeNames[theme.slug];
  if (localized) topicPages.set('/dream-themes/'+theme.slug,[...localized, theme.symbols.split(' ')]);
}

export const chineseIndexPages = [...[...core].filter(([,value])=>value[1]).map(([path])=>path),
  ...[...symbolPages.keys()].filter(path => !bySlug.get(path.split('/').at(-1))?.noindex), ...topicPages.keys(),...artPages.keys()];
export const hasChinesePage = path => core.has(path) || symbolPages.has(path) || topicPages.has(path) || artPages.has(path) || isSharedDreamPath(path);
export const localizedPaths = [...core.keys(),...topicPages.keys(),...artPages.keys()].join(' ');

export function chineseMetadata(path) {
  if(isSharedDreamPath(path))return {title:'公开梦境'};
  const article = symbolPages.get(path);
  if (article) {
    const featured=entrySearch('zh',path.split('/').at(-1));
    if(featured)return featured;
    const title='梦见'+article.name+'是什么意思？';
    const intro=article.lead.includes(article.name)?article.lead:title+article.lead;
    const first=intro.match(/^.{28,100}?[。！？]/u)?.[0];
    const description=intro.length>100&&first?first:intro;
    if(path===railwayStationPath)return {title,description:railwayExample.zh.description};
    return {title,description:description.length<45?description+' 结合六种常见场景，看看梦里的感受和现实生活有什么联系。':description};
  }
  const art=artPages.get(path);
  if(art){
    const {seo,hook}=readings.zh[path.split('/').at(-1)];
    return {title:seo,description:hook};
  }
  const [title, description] = topicPages.get(path) || core.get(path) || [];
  return {title, description};
}

export function languageAlternates(path) {
  if (!chineseIndexPages.includes(path)) return undefined;
  return {...Object.fromEntries(localeCodes.map(code=>[locales[code].lang,origin+localePath(path,code)])), 'x-default':origin+path};
}

const escape = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const name = slug => symbolNames[slug] || bySlug.get(slug)?.title;
// Bind editorial data to the original article layout. Keep the same media,
// anchor IDs, responsive sources, cross-links, and interactive controls.
function textOnly($,element,value){
  const node=$(element).contents().filter((_,n)=>n.type==='text'&&n.data.trim()).first()[0];
  if(node&&value)node.data=value;
}
function translateLinks($,root){
  $(root).find('a[href]').each((_,el)=>{
    const path=$(el).attr('href').split(/[?#]/)[0];
    const data=symbolPages.get(path);
    const label=data?'梦见'+data.name:topicPages.get(path)?.[0];
    if(label)textOnly($,el,label);
  });
}
function localizeSymbol($,entry,article){
  const {slug}=entry;
  if(!$('.flight-copy').length){
    const original=$('.flight-hero img[fetchpriority="high"]').attr();
    $('main').replaceWith(load(symbolPage(design.screens,entry))('main').toString());
    if(original)$('.flight-hero img[fetchpriority="high"]').attr(original);
  }
  $('.flight-hero > .flight-art,.flight-hero > .flight-cover').addClass('zh-editorial-hero').prependTo('.flight-hero');
  const cover=$('.flight-hero img[fetchpriority="high"]').attr('alt',article.coverAlt);
  const story=chineseArtStories[cover.parent('a').attr('href')?.split('/').at(-1)];
  if(story){
    cover.parent().attr('aria-label','阅读《'+story.title+'》');
    textOnly($,$('.flight-art > span'),'阅读故事');
  }
  $('.flight-copy h1').text('梦见'+article.name+'是什么意思？');
  $('.flight-copy > p').text(article.lead);
  $('.flight-links a:last-child').text($('.flight-links a:last-child').attr('href')==='#dreams'?'阅读梦境故事 ↓':'查看梦境场景 ↓');
  const overview=overviewBlock({heading:'梦见'+article.name+'可能意味着什么？',paragraphs:article.overview});
  $('.reading-overview').remove();
  $('#scenes').before(overview);
  $('#scene-title').filter('h2').text('六种常见的梦境场景');
  if($('.scenario-focus').length){
    translateScenario($,slug,true);
    textOnly($,$('.scenario-more > summary'),'查看另外六种相关场景');
  }
  // A few earlier English layouts carry fewer scenes. Keep their existing anchor IDs.
  const grid=$('.flight-scenes');
  const template=grid.children('div').first().clone();
  for(let i=grid.children('div').length;i<article.scenes.length;i++){
    grid.append(template.clone().attr('id','scene-'+(i+1)));
  }
  grid.children('div').each((i,el)=>{
    if(!$(el).find('.scene-number').length)$(el).prepend($('<span class="scene-number" aria-hidden="true">'));
    $(el).find('.scene-number').text(String(i+1).padStart(2,'0'));
    const [title,body]=article.scenes[i];
    $(el).find('h3').text(title);
    $(el).find('p').text(body);
    $(el).wrapInner('<article></article>');
  });
  const prompt=$('.scene-question');
  const promptLinks=prompt.find('a').toArray();
  prompt.empty();
  if(promptLinks.length)prompt.append('还记得这些细节吗？',...promptLinks.flatMap((link,i)=>i?['、',link]:[link]));
  else prompt.text(article.focus||article.life);
  $('#details,#waking-life').remove();
  $('#scenes').after(detailBlocks({
    details:{heading:'哪些细节会改变解读？',columns:['梦中细节','可能的含义','可以想一想'],rows:article.details},
    life:{heading:'梦见'+article.name+'和现实生活的联系',sections:article.context}
  }));
  $('.symbol-page').addClass('long-reading');
  $('#dreams h2').text('梦境故事与解读');
  $('#dreams a').each((_,el)=>{
    const card=$(el),story=chineseArtStories[card.attr('href').split('/').at(-1)];
    if(!story)return;
    card.find('img').attr('alt',story.alt);
    const title=card.find('div > span');
    title.contents().filter((_,e)=>e.type==='text').remove();
    title.prepend($('<h3>').text(story.title));
    card.find('p').text(story.description);
  });
  $('#reflection .flight-kicker').text('醒来后想一想');
  $('#reflection h2').text(article.focus||'梦里哪一刻最让你在意？');
  $('#reflection p').text(article.life);
  $('#questions h2').text('常见问题');
  const faq=$('#questions details').first().clone();
  $('#questions details').remove();
  for(const [q,a] of article.faq){
    const item=faq.clone();
    textOnly($,item.find('summary'),q);
    item.find('p').text(a);
    $('#questions').append(item);
  }
  $('#related h2').text('相关梦境与解读');
  const seen=new Set($('#related a,.scene-question a').map((_,a)=>$(a).attr('href')).get());
  for(const id of article.links){
    const path=dictionary+'/'+id;
    if(id!==slug&&!seen.has(path))$('#related .listing').append($('<a>').attr('href',path).text('梦见'+name(id)));
  }
  translateLinks($,'#related,.scene-question');
}
const availableLetters=new Set(Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ').filter(key=>browse({letter:key},'zh')?.total));
const groups=new Map(Object.entries({
  'Life events':'人生大事',Travel:'旅行与出行',Buildings:'建筑','Mystery and fantasy':'神秘与幻想','Domestic animals':'家养动物',
  'Everyday objects':'日常物品','Small creatures':'昆虫等小动物',Home:'家居','Food and drink':'食物与饮品',
  'Sky and weather':'天空与天气','Personal belongings':'随身物品',Plants:'植物','Wild animals':'野生动物',Landscapes:'自然景观',
  Clothing:'衣物与配饰',Movement:'动作',Birds:'鸟类','Aquatic life':'水生动物',All:'全部'
}));
function localizeDirectory($,selection){
  $('.dictionary-browse .letters').attr('aria-label','按拼音首字母浏览');
  $('#symbol').attr('name','q');
  $('.letters a').each((_,el)=>{if(!availableLetters.has($(el).attr('data-letter')))$(el).remove()});
  if(!selection)return;
  const {params:{letter,category,group},total,page,pages}=selection;
  const label=letter?'拼音首字母 '+letter:group?groups.get(group)||translate(group,'zh'):category?translate(category,'zh'):'全部词条';
  $('#matches .result-heading h2').text(total?label||'全部词条':'没有符合条件的词条');
  $('#matches .subgroups a').each((_,a)=>textOnly($,a,groups.get($(a).text().trim())));
  $('#matches .symbol-pages span').text('第 '+page+' / '+pages+' 页');
}
import sceneCopy from '../content/zh/scenes.json' with {type:'json'};
const examples={
  'former-partner':['回家的那条路','我们像从前那样走回家。在路口，我没有跟着他转弯。','熟悉的路线让旧记忆重现，而选择另一条路，可能正是今天的你与当年不同的地方。'],
  'partner-cheating':['空着的座位','我回到餐桌，发现有人坐在我的位置上。所有人都知道发生了什么，只有我被蒙在鼓里。','最难过的也许是失去了原本属于你的位置，还没人愿意解释发生了什么。'],
  'snake-bite':['花园门口','我伸手去开花园的门，一条藏在叶子里的蛇突然咬了我的手。','如果开门的动作让你记忆最深，可以想想最近开始新事物时，有没有什么意料之外的阻碍。'],
  'cant-run':['最后一班车','火车就在前面，越着急双腿越沉。我放慢脚步，才发现自己可以走了。','想赶上时间表的压力可能加重了紧张。梦里能走动的那一刻，提供了另一种处理问题的节奏。'],
  exam:['变了的答题要求','老师刚说可以翻书，试卷上却写着必须合上课本。','两套互相矛盾的标准让人迟疑。想一想现实中有哪些要求需要先问清楚，才能安心开始。']
};
function topicChrome($,title,intro,alt,steps,faq){
  $('.topic-copy h1').text(title);
  $('.topic-copy > p').text(intro);
  $('.topic-cover').attr('alt',alt);
  textOnly($,$('.topic-copy nav a:last-child'),$('.scenario-page').length?'梦境场景':'梦境主题');
  textOnly($,$('.topic-actions a:first-child'),'查看梦境场景');
  $('.topic-life h2').text('醒来后可以想一想');
  $('.topic-life p').each((i,p)=>$(p).text(steps[i]||steps.at(-1)));
  $('.topic-end h2').last().text('相关梦境与解读');
  $('.topic-end details').each((i,e)=>{
    const [q,a]=faq[i];
    textOnly($,$(e).find('summary'),q);
    $(e).find('p').text(a);
  });
  translateLinks($,'.topic-end');
  $('.topic-end a[href*="#themes"]').each((_,el)=>textOnly($,el,'全部梦境主题'));
  $('.topic-end a[href*="#dream-scenarios"]').each((_,el)=>textOnly($,el,'更多梦境场景'));
  $('.dictionary-cta h2').text('你的梦里发生了什么？');
  $('.dictionary-cta p').text('写下记得最清楚的情节，看看梦里的细节如何联系在一起。');
  const link=$('.topic-example a'),story=chineseArtStories[link.attr('href')?.split('/').at(-1)];
  if(story){
    $('.topic-example img').attr('alt',story.alt);
    $('.topic-example .eyebrow').text('梦境故事');
    $('.topic-example h2').text(story.title);
    $('.topic-example p').text(story.description);
    textOnly($,link,'阅读故事和解读');
  }
}
function localizeTheme($,path){
  const [title,intro,body,reflection,ids]=topicPages.get(path);
  const topic=themes.find(t=>path.endsWith('/'+t.slug));
  const articles=ids.map(k=>chineseSymbols[k]);
  topicChrome($,title,intro,chineseSymbols[topic.hero].coverAlt,[reflection,articles[0].life],articles.map(a=>a.faq[0]));
  $('#pick-title').text('找找你梦里的意象');
  $('.topic-picks a').each((i,a)=>{
    const data=articles[i];
    textOnly($,$(a).find('span').first(),data.name);
    if($(a).find('img').attr('alt'))$(a).find('img').attr('alt',data.coverAlt);
  });
  $('.topic-scenes h2').text('六种常见场景与解读');
  $('.topic-scenes > p').text(body);
  $('.topic-grid > div').each((i,e)=>{
    const a=articles[i],[label,reading]=a.scenes[0];
    $(e).find('h3').text(label);
    $(e).find('p').text(reading+' ').append($('<a>').attr('href',dictionary+'/'+ids[i]).text('梦见'+a.name+'的更多解读'));
  });
}
function translateScenario($,slug,embedded){
  const {title,parts}=sceneCopy[slug];
  const example=examples[slug];
  if(embedded){
    $('#dream-scenario').text(title);

  }else{
    const [heading,intro,body,reflection]=chineseTopics[slug];
    const scenario=scenarios.find(t=>t.slug===slug);
    const {faq,details}=sceneCopy[slug];
    topicChrome($,heading,intro,chineseSymbols[scenario.photo]?.coverAlt||heading+'的场景',[body,reflection,parts[5][1]],faq);
    $('.topic-scenes h2').text(title);
    $('#compare').text('三个会改变解读的细节');
    $('.scene-compare thead th').each((i,e)=>$(e).text(['梦中细节','可能的含义','可以想一想'][i]));
    $('.scene-compare tbody tr').each((i,e)=>{
      const [label,prompt]=details[i];
      $(e).find('th').text(label);
      $(e).find('td').first().text(prompt);
      $(e).find('td').last().text(['最初出现变化时，你在做什么？','这时你希望谁在身边？','醒来后你还想知道什么？'][i]);
    });
  }
  $('.scenario-jumps').attr('aria-label','跳转到梦中细节').children('a').each((i,e)=>textOnly($,e,parts[i][0]));
  $('.topic-grid > div').each((i,e)=>{
    $(e).find('h3').text(parts[i][0]);
    $(e).find('p').first().text(parts[i][1]).nextAll('p').remove();
  });
  if(example){
    $('.scene-example .eyebrow').text('场景举例');
    $('.scene-example h2').text(example[0]);
    $('.scene-example p').each((i,p)=>$(p).text(example[i+1]));
  }
}
function localizeGuide($,path){
  const [title,intro,body,reflection]=topicPages.get(path);
  const fear=path.includes('afraid');
  const sections=fear?['区分发生的事和担心的事','留意你接下来做了什么','给不同的感受留些空间']:['先把场景写下来','这个细节对你意味着什么？','尝试一种解读，提出一个问题'];
  $('main h1').text(title);
  textOnly($,$('main > .eyebrow'),fear?' / 情绪':' / 指南');
  const example=fear?'门后传来响动是你听见的事，担心有人会冲进来是当时的预想。把两者分别写下来，看看恐惧从哪里开始。':'比如，“我有车票，可站台号码一直在变。”接着写你当时在做什么、心情如何。如果醒来后感觉完全不同，也单独记一行。';
  $('article > p').slice(0,4).each((i,p)=>$(p).text([intro,example,body,reflection][i]));
  $('article h2[id]').slice(0,3).each((i,el)=>{$(el).text(sections[i]);$('aside a[href="#'+el.attribs.id+'"]').text(sections[i])});
  translateLinks($,'article');
}

function copy(text){
  const localized=editorialCopy.get(text.trim().replace(/\s+/g,' '));
  return localized?text.replace(text.trim(),()=>localized):translate(text,'zh');
}
function localizeMarkup($) {
  // Form payloads use the original option value even when the label is translated.
  $('option:not([value])').each((_,el)=>$(el).attr('value',$(el).text().trim()));
  const walk=node=>{
    if(node.type==='script'||node.type==='style')return;
    if(node.type==='text')node.data=copy(node.data);
    for(const child of node.children || [])walk(child);
  };
  $('footer .brand span').filter((_,el)=>$(el).text().replace(/\s+/g,'')==='DreamInterpreter').text('Dream Interpreter');
  walk($.root()[0]);
  for(const attr of ['aria-label','placeholder','alt','title']) {
    $('['+attr+']').each((_,el)=>$(el).attr(attr,copy($(el).attr(attr))));
  }
}

function localizeMap($) {
  $('#dm-hint').html('<span>拖动旋转地球</span> · 选择国家或地区查看梦境');
  const themes=['你是滑倒了、自己跳了下去，还是脚下的地面突然塌陷？','看看梦里飞起来时，脚下的世界是什么样的。','逃跑、躲藏或回头面对时，你的感受有什么变化？','站在岸边看河水，和试着过河有什么不同？','读一读梦里受惊和脱险的经历。','回到同一个场景时，哪些细节和上次不同？'];
  $('.dm-themes a p').each((i,el)=>$(el).text(themes[i]));
  const regions=new Intl.DisplayNames('zh-Hans',{type:'region'});
  $('a[data-country]').each((_,node)=>{
    const link=$(node), code=link.attr('data-country');
    if(/^[A-Z]{2}$/.test(code))link.text(regions.of(code));
  });
  const blurbs=['同一座小岛上，出现了相隔多年的梦里去过的地方。','天光渐暗，每座沙丘后面还有另一道沙脊。','梦里的人试图领同伴离开，城里的路却一再改变。','坐过头之后，一个陌生人似乎认出了梦里的人。','想回到林间空地的愿望，让梦里的人突然意识到自己在做梦。','原本可以瞬间去任何地方的旅人，困在了湍急的水里。'];
  $('.dm-stories a').each((i,node)=>$(node).find('p').text(blurbs[i]));
}

function localizeArt($) {
  $('.studio-themes button').each((_,button)=>{
    const b=$(button);
    if(!b.attr('data-theme'))b.attr('data-theme',b.text().trim());
  });
  $('a[href^="/dream-art/"]').each((_,anchor)=>{
    const item=$(anchor), key=item.attr('href').split('/').at(-1), title=artTitles[key];
    if(!title)return;
    const caption=title+(artPages.has('/dream-art/'+key)?'':' · 英文版');
    item.find('.print-caption h3,strong').text(caption);
    if(item.closest('.dm-picks').length)item.children('span:not([aria-hidden])').text(caption);
    item.find('.print-caption small').text('梦见'+(key==='hot-air-balloon'?'热气球':symbolNames[key]));
    item.find('img').attr('alt',chineseArtStories[key]?.alt || '梦境画作《'+title+'》');
  });
  $('.dm-stories h3').each((_,el)=>{
    const title=artTitles[$(el).closest('a').attr('href')?.split('/').at(-1)];
    if(title)$(el).text(title+(artPages.has($(el).closest('a').attr('href'))?'':' · 英文版')+' ↗');
  });
  $('.studio-themes [data-theme="Fantasy"]').text('幻想');
  const faq=[
    ['可以免费生成梦境画作吗？','可以。首次解梦无需登录。使用 Google 登录后可免费生成首张画作，无需银行卡。'],
    ['画面会和我梦里的一模一样吗？','AI 会参考你的描述，也可能补上你没提到的细节，比如窗户的形状或窗外的光线。特别在意的地方，记得写下来。'],
    ['需要单独写绘画提示词吗？','不用。用自己的话写下梦境即可，画面和风格会参考这段描述。'],
    ['噩梦也可以画出来吗？','通常可以。黑暗的走廊或门外的影子也能传达恐惧。有些场景可能会简化，或无法生成。'],
    ['只记得一小段梦怎么办？','从最清晰的片段写起。那艘船在远去，还是向你靠近？写下你在意的部分，记不清的地方可以留白。'],
    ['谁能看见我的画作？','默认只有你自己能看到。你可以在分享前确认公开内容，也可以在分享后撤回。'],
    ['可以下载画作吗？','可以。打开<a href="/dream-art?tab=mine">我的梦境画作</a>，或回到日记里的解读，即可下载图片，无需公开分享。'],
    ['浏览画廊会消耗画作额度吗？','不会。看画和读故事都免费。生成一张新画作才会使用一次画作额度，和解梦额度分开计算。']
  ];
  $('.studio-faq details').slice(0,faq.length).each((i,el)=>{
    $(el).find('summary').text(faq[i][0]);
    $(el).find('p').html(faq[i][1]);
  });
}

function insertRailwayExample($,locale) {
  const example=railwayExample[locale];
  const paragraphs=values=>values.map(value=>`<p>${escape(value)}</p>`).join('');
  const sections=example.sections.map(({heading,paragraphs:body,details},index)=>`
    <section>
      <h3>${escape(heading)}</h3>
      ${index===0 ? `<p class="reading-hook">${escape(example.hook)}</p>` : ''}
      ${body ? paragraphs(body) : details.map(([label,value])=>`<h4>${escape(label)}</h4><p>${escape(value)}</p>`).join('')}
    </section>`).join('');

  // Reuse the localized breadcrumb, heading and responsive image from the dictionary.
  const hero=$('.flight-hero');
  const cover=hero.find('.flight-cover img').attr('sizes','(max-width: 680px) 92vw, 340px');
  const intro=hero.find('.flight-copy').attr('class','railway-intro');
  intro.find('br,.flight-links').remove();
  intro.find('h1').attr('id','overview-title');
  intro.find('p').text(example.intro);
  hero.replaceWith(intro);
  $('.flight').addClass('railway-entry');
  $('.reading-overview').remove();
  $('#scenes').before(`<section id="${railwayExampleId}" class="railway-example deep-reading" aria-labelledby="railway-example-title">
    <div class="flight-kicker">${escape(example.label)}</div>
    <h2 id="railway-example-title">${escape(example.title)}</h2>
    <div class="railway-example-original">
      <div>
        <h3>${escape(example.originalLabel)}</h3>
        <p>${escape(example.original)}</p>
      </div>
    </div>
    <div class="report-body">${sections}</div>
    <a class="button gold" href="${localePath('/#interpret',locale)}">${escape(example.cta)}</a>
  </section>`);
  $('.railway-example-original').prepend(cover);

  // Keep all questions in the dictionary's existing disclosure list.
  const arrow=$('#questions summary svg').first();
  for(const [question,answer] of example.questions){
    const item=$('<details><summary></summary><p></p></details>');
    item.find('summary').text(question).append(arrow.clone());
    item.find('p').text(answer);
    $('#questions').append(item);
  }
  $('#reflection').remove();
}

export const pricingLabels={
  en:['Pricing','Plans and pricing'],zh:['价格','会员方案与价格'],
  es:['Precios','Planes y precios'],de:['Preise','Abos und Preise'],
  pt:['Preços','Planos e preços'],fr:['Tarifs','Abonnements et tarifs'],ja:['料金','プランと料金'],
};

export function localizedPage(html, {path, locale, entry, selection, cover, query}) {
  const $=load(html,{},false);
  if(locale==='zh'){
    if(path==='/dream-map')localizeMap($);
    if(path==='/dream-map'||path==='/dream-art')localizeArt($);
    if(symbolPages.has(path))localizeSymbol($,entry,symbolPages.get(path));
    else if(topicPages.has(path)){
      if($('.scenario-page').length)translateScenario($,path.split('/').at(-1),false);
      else if($('.dream-topic').length)localizeTheme($,path);
      else localizeGuide($,path);
    }
    else if(path===dictionary)localizeDirectory($,selection);
    else if(path==='/privacy-policy'||path==='/terms'){
      $('article h2[id]').each((_,heading)=>{
        const h=$(heading),section=chinesePolicies[h.text().trim()];
        if(!section)return;
        h.text(section[0]).next('p').text(section[1]);
        $('aside a[href="#'+h.attr('id')+'"]').text(section[0]);
      });
      $('main .note').text($('main .note').text().replace(/Effective December (\d+), (\d+)/,'生效日期 $2 年 12 月 $1 日'));
    }
    else if(path==='/'){
      $('.home-hero h1').text('AI 智能解梦');

    }
    localizeMarkup($);
    $('.home-content p, .dictionary-home li, .dictionary-home details p').each((_,p)=>{
      $(p).contents().filter((_,n)=>n.type==='text').each((_,n)=>{
        if(n.prev?.name==='a')n.data=n.data.trimStart().replace(/^\.$/,'。');
        if(n.next?.name==='a')n.data=n.data.trimEnd();
      });
    });
  }else if(catalogSites[locale]){
    catalogSites[locale].render($,{path,entry,selection});
  }
  if(path===dictionary && selection){
    const clear={en:'Clear filters',zh:'清除筛选',es:'Quitar filtros',de:'Filter zurücksetzen',fr:'Effacer les filtres',pt:'Limpar filtros',ja:'絞り込みを解除'};
    $('#matches .clear-symbol').text(clear[locale]);
    $('#matches .result-count').text(resultCount(locale,selection.total));
    $('#matches .result-card').each((i,el)=>$(el).html(cardBody(preview(bySlug.get(selection.items[i].slug),locale))));
  }
  if(path===dictionary && locale!=='en'){
    const g=guideParts(locale);
    $('#symbol').attr('placeholder',g.placeholder);
    $('.dictionary-intro .lead').text(g.lead);
    $('#dictionary-browse-title').text(g.browse);
    $('.dictionary-jumps').html(g.jumps);
    $('#common-symbols').html(g.directory);
    $('#themes > p').text(g.themes);
    $('#dream-scenarios > p').text(g.scenes);
    $('.dictionary-help').html(g.reading);
    $('.dictionary-cta h2').text(g.cta);
    $('.dictionary-cta p').text(g.hint);
  }
  if(path==='/dream-map'){
    $('[data-map-text]').each((_,el)=>{
      const node=$(el);
      node.html(mapText(locale,node.attr('data-map-text'))).removeAttr('data-map-text');
    });
    // The gallery card is the canonical translation of each featured story.
    $('.dm-essay figure a').each((_,el)=>{
      const link=$(el),id=link.attr('href').split('/').at(-1);
      const title=$('#dm-story-'+id);
      link.children('span').text(title.text().replace(/\s*↗$/, '')+' ↗');
      link.find('img').attr('alt',title.closest('a').find('img').attr('alt'));
    });
  }
  if(path==='/dream-art' && $('.studio-collection').length){
    const guide=artGuides[locale];
    // Reuse the gallery translation so the case study and its card stay in sync.
    const train=$('.print[data-art-id="train"]');
    $('.studio-case img').attr('alt',train.find('img').attr('alt'));
    $('.studio-case figcaption strong').text(train.find('h3').text());
    $('[data-art-text]').each((_,el)=>{
      const node=$(el),key=node.attr('data-art-text');
      node.text(guide[key]).removeAttr('data-art-text');
    });
  }
  if(entry)prepareReading($,locale,entry);
  editorialPages($,path,locale);
  if(locale!=='en'){
    $('a[href],form[action]').each((_,el)=>{
      const link=$(el);
      const attr=el.name==='form'?'action':'href';
      const href=link.attr(attr);
      if(href.startsWith('/') && !href.startsWith('//') && hasChinesePage(href.split(/[?#]/)[0]))link.attr(attr,localePath(href,locale));
    });
  }
  const [pricing,title]=pricingLabels[locale];
  $('footer [data-target=plans]').text(pricing);
  const onPricing=path==='/subscription' && $('.tiers').length>0;
  if(onPricing)$('main h1').text(title);
  if(path===railwayStationPath)insertRailwayExample($,locale);
  if ($('header a.brand').length && !path.startsWith('/admin/')) {
    const priceLink=$('<a>').attr({'data-target':'plans',href:localePath('/subscription',locale)}).text(pricing);
    if(onPricing)priceLink.addClass('current').attr('aria-current','page');
    $('header nav a[data-target=dictionary], header #menu a[data-target=dictionary]').after($.html(priceLink));
    const counterpart=hasChinesePage(path)?path:'/';
    const suffix=counterpart===path?languageSuffix(query):'';
    const choices=localeCodes.map(code=>{
      const {lang,name}=locales[code];
      return `<a href="${escape(localePath(counterpart,code)+suffix)}" lang="${lang}" hreflang="${lang}"${locale===code?' aria-current="page"':''}>${languageFlag(locales[code])}${name}</a>`;
    });
    $('header details#menu').attr('name','header-menu');
    const switcher=`<details class="language-picker" name="header-menu"><summary aria-label="${locales[locale].switchLabel}">${languageFlag(locales[locale])}${locales[locale].short}</summary><div>${choices.join('')}</div></details>`;
    $('header').first().append(switcher);
  }
  return $.html();
}
