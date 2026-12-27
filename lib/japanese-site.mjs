import {mapGuides} from '../content/map-guide/index.mjs';
import themeCopy from '../content/ja/themes.json' with {type:'json'};
import home from '../content/ja/home.json' with {type:'json'};
import art from '../content/ja/art.json' with {type:'json'};
import {jaName,jaHeading,kanaRows} from '../public/frontend/japanese-symbols.js';
import {japaneseText} from '../public/frontend/ja.js';
import articles from '../content/ja/dictionary.json' with {type:'json'};
import editorial from '../content/ja/editorial.json' with {type:'json'};
import extra from '../content/ja/extra.json' with {type:'json'};

import {createCatalogSite} from './catalog-site.mjs';
const pages={
  '/':['AI夢占い','昨夜見た夢にはどんな意味があるのでしょう。覚えている場面やそのときの気持ちを書いてみましょう。初回はログイン不要で、無料で解釈の全文を読めます。'],
  '/dream-dictionary':['夢占い辞典｜503のキーワードを五十音順に検索','夢に出てきた人や動物、場所や出来事を検索。場面ごとの違いを比べながら、自分の気持ちや日常とのつながりを探ってみましょう。'],
  '/dream-map':[mapGuides.ja.title,mapGuides.ja.description],
  '/dream-art':['AI夢アート','夢のひと場面をAIで一枚の絵に。ギャラリーで気になる作品を選び、もとになった夢とその解釈を読んでみましょう。'],
  '/account':['マイアカウント'],'/subscription':['料金プランとご契約'],'/dream-interpretation':['あなたの夢の解釈'],
  '/privacy-policy':['プライバシーポリシー'],'/terms':['利用規約'],'/contact':['お問い合わせ'],
  '/dream-emotions/feeling-afraid':['怖い夢を見るのはなぜ？','怖さを感じたのはいつでしたか？何がきっかけで、どう行動したのかを振り返り、夢の中の恐怖を読み解きます。'],
  '/dream-guides/how-to-interpret-dreams':['夢の読み解き方｜自分でできる夢占い','心に残った場面や感情に着目し、夢と日常のつながりを探る方法を、具体例とともに紹介します。']
};
const themes={
  'animal-dreams':'動物が出てくる夢','dreams-about-people':'人が出てくる夢','water-dreams':'水の夢',
  nightmares:'悪夢を見るのはなぜ？','relationship-dreams':'恋愛や人間関係の夢','dreams-about-death':'死にまつわる夢',
  'travel-dreams':'旅行の夢','house-dreams':'家の夢','spiritual-dreams':'夢のスピリチュアルな意味',
  'recurring-dreams':'同じ夢を何度も見るのはなぜ？','being-chased':'追いかけられる夢',falling:'落ちる夢',flying:'空を飛ぶ夢',
  'partner-cheating':'パートナーが浮気する夢','talking-to-a-deceased-loved-one':'亡くなった大切な人と話す夢',
  'snake-bite':'蛇にかまれる夢','cant-run':'走りたいのに走れない夢',
};
const copy={
  ...art,...home,
  Related:'関連項目',AI:'AI',Bear:'クマ',bear:'クマ',Rabbit:'ウサギ',Wildfire:'山火事',Drowning:'溺れる夢',
  Snake:'蛇',Teeth:'歯',Try:'例', 'Try a':'例',
  'Open your private dream journal and revisit saved readings.':'非公開の夢日記を開いて、保存した解釈を読み返せます。',
  'Read the train dream example':'駅で電車を待つ夢の解釈例を読む',
  'Try finishing the sentence “Everything changed when…”':'「すべてが変わったのは……」の続きを書いてみましょう。',
  'Filter this category':'このカテゴリーで絞り込む','Browse A to Z':'五十音順に探す','Browse by letter':'五十音順に探す',
  'I dreamed I was waiting for a train, but the platform kept changing…':'駅で電車を待っていたら、何度も乗り場が変わって…',
  'Explore what your dream might mean, from its symbols to how it felt.':'心に残った場面や気持ちから、夢の意味を読み解いてみましょう。',
  'Try snake, water, or teeth':'例：蛇、水、歯',
  'Find a country':'国・地域を検索','Choose a place on the globe or':'地球儀で場所を選ぶか、',
  'browse dreams by country':'国・地域から夢を探す','View all':'すべて表示','On this page':'目次',
  'Turn last night’s dream into a picture. Describe what you remember, explore its possible meaning and see the scene come to life.':'昨夜の夢を一枚の絵に。覚えていることを書き出し、夢の意味を探りながら、心に残った場面を絵にしてみましょう。',
  'Read the dream ↓':'夢を読む ↓','Read the dreams ↓':'夢を読む ↓','Explore the scenarios ↓':'場面別に見る ↓',
  'Read the story':'物語を読む','Read story':'物語を読む','AI Dream Art Generator':'AI夢アート',
  'Related symbols':'関連キーワード','Dream scenarios':'夢の場面','Dream interpretation':'夢占い',
  Breadcrumb:'パンくずリスト','Explore more':'もっと見る',Reflection:'振り返り'
};
const labels={
  initial:'五十音',read:'「',quote:'」を読む',artTitle:'｜夢アート',shared:'公開された夢',
  overview:'この夢をどう読み解く？',details:'注目したいポイント',detail:'夢の描写',meaning:'考えられる意味',
  reflection:'振り返りのヒント',context:'日常生活とのつながり',scenes:'よくある6つの場面とその意味',
  focus:'特に印象に残ったことは？',readings:'夢とその解釈',faq:'よくある質問',related:'関連キーワード',
  starts:'',empty:'該当するキーワードがありません。',page:'',of:' / '
};
const site=createCatalogSite({
  locale:'ja',themeCopy,pages,themes,copy,art,translate:japaneseText,headingFor:jaHeading,symbolName:jaName,articles,editorial,extra,labels
});
export const {copyText:jaCopy,metadata:japaneseMetadata}=site;
export function localizeJapanese($,ctx){
  site.render($,ctx);
  // Inline links often end an English sentence. Keep the Japanese particle after the link.
  $('main p a, main li a').each((_,el)=>{
    if(el.prev?.type==='text'){
      el.prev.data=el.prev.data.replace(/\s+$/,'');
      if(el.prev.data==='A'&&ctx.path==='/dream-map')el.prev.data='';
    }
    if(el.next?.type==='text'){
      el.next.data=el.next.data.replace(/^\s+/,'');
      if(el.next.data==='.')el.next.data=ctx.path==='/dream-art'?'を開いてください。':
        $(el).text()==='プライバシーポリシー'?'をご覧ください。':ctx.path==='/'?'です。':'。';
    }
  });
  const nav=$('.letters');
  if(nav.length){
    const links=nav.find('[data-letter]').remove();
    for(const [key,kana] of Object.entries(kanaRows)){
      const row=kana+'行';
      nav.append(links.filter('[data-letter="'+key+'"]').text(row).attr('aria-label',row+'のキーワードを見る'));
      if(ctx.selection?.params.letter===key){
        const note=$('#matches .note > div').contents().first()[0];
        if(note?.type==='text')note.data=note.data.replace(/^\w · /,row+' · ');
      }
    }
  }
}
