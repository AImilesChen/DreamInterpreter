import {shipReadings} from '../content/dictionary-flight.mjs';
import {overviewBlock,detailBlocks} from './dictionary-pages.mjs';
import {symbolName} from './dictionary-guide.mjs';
import {focusCopy} from '../content/dictionary-focus.mjs';

// Keep the headings and links in server-rendered HTML, including with JS off.
const navigation = {
  en:['In this reading','Meaning','Scenes','Details','Waking life','Questions','Related dreams'],
  zh:['本篇导读','梦境含义','常见场景','关键细节','现实联系','常见问题','相关梦境'],
  es:['En esta página','Significado','Escenas','Detalles','Vida cotidiana','Preguntas','Otros sueños'],
  de:['In diesem Beitrag','Bedeutung','Szenen','Details','Alltag','Fragen','Ähnliche Träume'],
  pt:['Nesta página','Significado','Cenas','Detalhes','Dia a dia','Perguntas','Outros sonhos'],
  fr:['Dans cette page','Sens du rêve','Scènes','Détails','Vie quotidienne','Questions','Rêves liés'],
  ja:['目次','夢の意味','場面別の解釈','注目する点','日常との関係','よくある質問','関連する夢']
};
const linksIntro = {
  es:'¿Qué más recuerdas de la escena?', de:'Was ist dir noch in Erinnerung geblieben?',
  pt:'De que outros detalhes você se lembra?', fr:'Quels autres détails vous reviennent ?',
  ja:'ほかに印象に残ったものはありますか？'
};
const zhFocus={
  teeth:'一颗牙松了，你可以独自对着镜子查看。可如果说到一半牙掉了，对面还有人在等你把话说完。先想想，最让你慌的是缺了一颗牙，还是别人发现了？',
  exam:'忘了今天要考试，与认真复习了却发现考的是另一科，醒来时都可能心跳很快。前一种更像怕漏掉责任，后一种可能夹着委屈，自己明明努力了，怎么没人说清要求？',
  'former-partner':'把最近两次梦放在一起看。你想念的是那个人的声音、彼此不用解释就能明白的默契，还是当时的自己？'
};

export function localizeFocus($, locale, slug) {
  const block=$('.scenario-focus');
  if(!block.length)return;
  if(locale==='zh'){
    block.children('p').first().text(zhFocus[slug]);
    return;
  }
  const copy=focusCopy[locale];
  const [heading,lead,...parts]=copy[slug];
  block.find('#dream-scenario').text(heading);
  block.children('p').first().text(lead);
  block.find('.scenario-jumps').attr('aria-label',copy.nav).children('a').each((i,a)=>{
    const [label,body]=parts[i];
    $(a).text(label+' ').append('<span aria-hidden="true">↓</span>');
    const section=block.find('.topic-grid > div').eq(i);
    section.find('h3').text(label);
    section.children('p').first().text(body).nextAll('p').remove();
  });
  const example=block.find('.scene-example');
  if(example.length){
    const [title,dream,reading]=parts[6];
    example.find('.eyebrow').text(copy.example);
    example.find('h2').text(title);
    example.find('p').first().text(dream);
    example.find('p').last().text(reading);
  }
}

export function localizePrompt($,locale) {
  const prompt=$('.scene-question');
  const anchors=prompt.find('a').toArray();
  prompt.empty().text(linksIntro[locale]+' ');
  for(const [i,a] of anchors.entries()){
    const id=$(a).attr('href').split('/').at(-1);
    if(i)prompt.append(locale==='ja'?'、':' · ');
    prompt.append($(a).text(symbolName(locale,id)));
  }
}

// Keep complete sentences. A long opening with no natural break is better
// represented by one of the questions the article actually answers.
export function searchDescription(locale, title, row) {
  if(row.description)return row.description;
  const first=row.lead.match(/^.+?[。！？]|^.+?[.!?](?=\s|$)/u)?.[0] || row.lead;
  const limit=locale==='ja'?100:168;
  if(first.length<=limit && first.length>=(locale==='ja'?26:65))return first;
  if(row.lead.length<=limit)return row.lead;
  const question=[row.focus,...row.faq.map(([q])=>q)].find(q=>q && q!==title && title.length+1+q.length<=limit);
  return question ? title+(locale==='ja'?'。':/[?？]$/.test(title)?' ':' – ')+question : first;
}

const topical = {
  garage:['What is keeping you from leaving the garage?','车被堵住和忘关车库门，担心的是同一件事吗？','¿Qué te retiene en el garaje?','Was hält dich in der Garage auf?','O que prende você na garagem?','Qu’est-ce qui vous retient dans le garage ?','車庫から出られないのはなぜ？'],
  teeth:['What can a change in your teeth mean?','牙齿松动、碎裂和脱落，有什么区别？','¿Qué cambia si un diente se afloja, se rompe o se cae?','Ein Zahn wackelt, bricht ab oder fällt aus – was ändert sich?','O que muda se o dente amolece, quebra ou cai?','Dent qui bouge, se casse ou tombe, quelle différence ?','歯がぐらつく、欠ける、抜ける夢の違いは？'],
  snake:['What did the snake do when you noticed it?','你发现蛇时，它在靠近还是躲开？','¿La serpiente se acercaba o se alejaba?','Kam die Schlange näher oder zog sie sich zurück?','A cobra se aproximou ou se afastou?','Le serpent s’approchait-il ou s’éloignait-il ?','蛇は近づいてきた？ それとも離れていった？'],
  water:['How did the water move?','水是平静的，还是正向你涌来？','¿El agua estaba tranquila o en movimiento?','War das Wasser ruhig oder in Bewegung?','A água estava calma ou agitada?','L’eau était-elle calme ou agitée ?','水は穏やかでしたか、それとも激しく流れていましたか？'],
  exam:['What felt at stake in the exam?','那场考试中，你最怕失去什么？','¿Qué te jugabas en el examen?','Was stand bei der Prüfung auf dem Spiel?','O que estava em jogo na prova?','Quel était l’enjeu de l’examen ?','試験の結果で何が決まる夢でしたか？'],
  'former-partner':['What felt familiar about seeing your ex?','重遇前任，最熟悉的感觉是什么？','¿Qué te resultó familiar al ver a tu ex?','Was kam dir beim Wiedersehen vertraut vor?','O que parecia familiar no reencontro?','Qu’est-ce qui vous semblait familier en revoyant votre ex ?','元恋人との再会で懐かしく感じたのは何ですか？']
};

export function prepareReading($,locale,entry){
  const {slug}=entry;
  const page=$('main.symbol-page');
  if(!page.length || slug==='railway-station')return;
  if(slug==='spaceship' && !page.find('#details').length){
    const data=shipReadings[locale];
    const columns={
      en:['Detail','Possible meaning','Ask yourself'],es:['Detalle','Posible significado','Para reflexionar'],
      de:['Detail','Mögliche Bedeutung','Frage an dich'],pt:['Detalhe','Possível significado','Para refletir'],
      fr:['Détail','Sens possible','Question à se poser'],ja:['夢の中の出来事','考えられる意味','振り返るヒント']
    };
    page.addClass('long-reading');
    page.find('#scenes').before(overviewBlock({heading:data[0],paragraphs:[data[1]]})).after(detailBlocks({
      details:{heading:data[2],columns:columns[locale],rows:[data.slice(3,6),data.slice(6,9),data.slice(9,12)]},
      life:{heading:data[12],sections:[data.slice(13)]}
    }));
    page.find('#questions').insertBefore(page.find('#related'));
  }
  const name=symbolName(locale,slug);
  const [label,...titles]=navigation[locale];
  const jump=$('<nav class="reading-jumps">').attr('aria-label',label);
  const ids=['overview-title','scenes','details','waking-life','questions','related'];
  ids.forEach((id,i)=>{
    if(page.find('#'+id).length)jump.append($('<a>').attr('href','#'+id).text(titles[i]));
  });
  page.find('.flight-hero').after(jump);
  page.find('.flight-links a[href="#scenes"]').remove();
  if(locale==='zh' && page.find('.scenario-focus').length)localizeFocus($,locale,slug);
  const idx=['en','zh','es','de','pt','fr','ja'].indexOf(locale);
  const intro=topical[slug]?.[idx];
  if(intro)page.find('#overview-title').text(intro);
  else if(slug!=='spaceship' && focusCopy[locale])page.find('#overview-title').text(name+(locale==='ja'?'の夢を読み解く':' · '+titles[0]));
  if(locale!=='en'){
    const heading={
      zh:'梦见'+name+'的六种常见场景',
      es:name+' en sueños según lo que ocurre',
      pt:name+' nos sonhos – seis situações',
      fr:name+' en rêve – six situations',
      de:name+' im Traum – sechs Situationen',
      ja:name+'の夢を場面別に読み解く'
    }[locale];
    page.find('h2#scene-title').text(heading);
  }
  const h=page.find('.flight-copy h1');
  if(locale==='fr')h.text(h.text().replace(/\s*:\s*quelle signification\s*\?$/iu,''));
  if(locale==='zh' && h.text().endsWith('是什么意思？')){
    h.text(h.text().slice(0,-6)).append('<span class="meaning-ending">是什么意思？</span>');
  }
  if(h.text().length>30)h.addClass('long-title');
  const cells=page.find('#details thead th');
  page.find('#details tbody tr').each((_,row)=>{
    $(row).children('td').each((i,td)=>$(td).attr('data-label',cells.eq(i+1).text()));
  });
  const related=page.find('#related');
  // Explicit text cells let long translations wrap independently of their arrow.
  related.find('a').each((_,el)=>{
    const text=$(el).contents().filter((_,node)=>node.type==='text');
    if(text.length)text.wrapAll('<span class="related-label"></span>');
  });
  if(related.find('a').length>page.find('#questions summary').length+2)page.find('.flight-reading').addClass('stack-reading');
}
