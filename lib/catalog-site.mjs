import {entrySearch} from '../content/dictionary-search.mjs';
import {homeCopy} from '../content/home-copy.mjs';
import {pricingCopy} from '../content/pricing.mjs';
import {aboutCopy} from '../content/about.mjs';
import {localizeFocus,localizePrompt,searchDescription} from './entry-reading.mjs';
import {railwayExample,railwayStationPath} from '../content/railway-station-example.mjs';
import {overviewBlock,detailBlocks} from './dictionary-pages.mjs';
import {bySlug} from '../backend/dictionary.mjs';

export function createCatalogSite({locale,themeCopy,pages,themes,copy,art,translate,headingFor,symbolName,articles,editorial,extra,labels}) {
  function copyText(value){
    const key=value.trim().replace(/\s+/g,' ');
    if(!key||key==='Dream Interpreter')return value;
    if(/^Browse symbols beginning with [A-Z]$/.test(key))return labels.initial+key.at(-1);
    if(key.startsWith('Read ')&&Object.hasOwn(art,key.slice(5)))return labels.read+art[key.slice(5)]+labels.quote;
    const ui=translate(key);
    const text=Object.hasOwn(copy,key)?copy[key]:ui!==key?ui:Object.hasOwn(extra,key)?extra[key]:Object.hasOwn(editorial,key)?editorial[key]:null;
    return text?value.replace(value.trim(),()=>text):value;
  }
  function metadata(path,{entry,story,topic,scenario,preview=false}={}){
    if(path==='/subscription'){
      const {title,description}=pricingCopy[locale];
      return {title,description};
    }
    if(path==='/'||path==='/about'){
      const {title,description}=(path==='/'?homeCopy:aboutCopy)[locale];
      return {title,description};
    }
    if(path===railwayStationPath)return {title:headingFor('railway-station'),description:railwayExample[locale].description};
    if(entry){
      // Lookup cards use the actual introduction, even if the SERP snippet opens with a question.
      if(preview)return {title:headingFor(entry.slug),description:articles[entry.slug].lead};
      const featured=entrySearch(locale,entry.slug);
      if(featured)return featured;
      const title=headingFor(entry.slug);
      return {title,description:searchDescription(locale,title,articles[entry.slug])};
    }
    if(story)return {title:copyText(story.title)+labels.artTitle,description:copyText(story.description)};
    if(topic||scenario)return {title:themes[path.split('/').at(-1)],description:copyText((topic||scenario).description)};
    const [title,description]=pages[path]||[labels.shared];
    return {title,description};
  }

  function label($,target,text){
    target.contents().filter((_,el)=>el.type==='text').remove();
    target.prepend($('<span>').text(text).contents());
  }
  function symbol($,entry){
    const row=articles[entry.slug];
    $('.flight-copy h1').text(headingFor(entry.slug));
    $('.flight-copy > p').text(row.lead);
    $('.reading-overview,#details,#waking-life').remove();
    if(row.overview.length)$('#scenes').before(overviewBlock({heading:labels.overview,paragraphs:row.overview}));
    if(row.details.length)$('#scenes').after(detailBlocks({
      details:{heading:labels.details,columns:[labels.detail,labels.meaning,labels.reflection],rows:row.details},
      life:{heading:labels.context,sections:row.context}
    }));
    $('h2#scene-title').text(labels.scenes);
    localizeFocus($,locale,entry.slug);
    const grid=$('.flight-scenes');
    for(let i=grid.children('div').length;i<row.scenes.length;i++)grid.append(grid.children('div').first().clone().attr('id','scene-'+(i+1)));
    grid.children('div').each((i,e)=>{
      const [title,text]=row.scenes[i];
      $(e).find('.scene-number').text(String(i+1).padStart(2,'0'));
      $(e).find('h3').text(title);
      $(e).find('p').text(text);
    });
    localizePrompt($,locale);
    $('#reflection h2').text(row.focus||labels.focus);
    $('#reflection p').text(row.life);
    $('#dreams h2').text(labels.readings);
    $('#questions h2').text(labels.faq);
    $('#questions details').each((i,e)=>{
      const [q,a]=row.faq[i];
      label($,$(e).find('summary'),q);
      $(e).find('p').text(a);
    });
    $('#related h2').text(labels.related);
    const seen=new Set($('#related a,.scene-question a').map((_,el)=>$(el).attr('href')).get());
    for(const id of row.links){
      const url='/dream-dictionary/'+id;
      if(!seen.has(url))$('#related .listing').append($('<a>').attr('href',url).text(symbolName(id)));
    }
  }
  function render($,{path,entry,selection}){
    $('option:not([value])').each((_,el)=>$(el).attr('value',$(el).text().trim()));
    $('.studio-themes button:not([data-theme])').each((_,el)=>$(el).attr('data-theme',$(el).text().trim()));
    $('*').each((_,el)=>{
      if(['script','style','svg'].includes(el.name))return;
      for(const child of el.children)if(child.type==='text')child.data=copyText(child.data);
      for(const prop of ['alt','placeholder','title','aria-label','aria-description'])if(el.attribs[prop])$(el).attr(prop,copyText(el.attribs[prop]));
    });
    if(entry){
      symbol($,entry);
      $('#related a[href^="/dream-themes/"],#related a[href^="/dream-scenarios/"]').each((_,el)=>{
        const title=themes[$(el).attr('href').split('/').at(-1)];
        if(title)label($,$(el),title);
      });
    }
    $('.home-hero h1').text(pages['/'][0]);
    if(path.startsWith('/dream-themes/')||path.startsWith('/dream-scenarios/'))$('main h1').text(themes[path.split('/').at(-1)]);
    $('a[href^="/dream-dictionary/"]').each((_,el)=>{
      const a=$(el),slug=a.attr('href').split(/[?#]/)[0].split('/').at(-1);
      if(!bySlug.has(slug))return;
      const title=bySlug.get(slug).title;
      for(const child of el.children)if(child.type==='text'){
        const key=child.data.trim();
        if(key===title||/ Dream Meaning$/i.test(key)||a.closest('.listing').length&&key.match(/[A-Za-z]/))child.data=child.data.replace(key,symbolName(slug));
      }
    });
    if(['de','fr','pt'].includes(locale)){
      // A translated clause can start with a word where English uses a comma.
      $('main p a,main li a,main li strong').each((_,e)=>{
        if(e.next?.type==='text'&&/^\p{L}/u.test(e.next.data)&&/\p{L}$/u.test($(e).text()))e.next.data=' '+e.next.data;
      });
    }
    if(path==='/dream-map'){
      if(locale==='de'){
        $('main p:has(a)').each((_,el)=>{
          const first=el.children[0];
          if(first?.type==='text'&&first.data.trim()==='A')first.data='Eine ';
          for(const child of el.children)if(child.type==='text')child.data=child.data.replace(/^ +,/,',');
        });
      }
      const names=new Intl.DisplayNames(locale,{type:'region'});
      $('a[data-country]').each((_,el)=>{const code=$(el).attr('data-country');if(/^[A-Z]{2}$/.test(code))$(el).text(names.of(code));});
    }
    const topic=path.startsWith('/dream-themes/')&&themeCopy?.[path.split('/').at(-1)];
    if(topic){
      // Translate whole sentences. Symbols can move and inflect without changing their destinations.
      const paragraph=(node,value)=>{
        node.empty();
        for(const [index,fragment] of value.split(/\[([a-z-]+\|[^\]]+)\]/g).entries()){
          if(index%2===0)node.append($('<span>').text(fragment).contents());
          else{
            const [slug,term]=fragment.split('|');
            if(!bySlug.has(slug))throw Error('Unknown theme symbol '+slug);
            node.append($('<a>').attr('href','/dream-dictionary/'+slug).text(term));
          }
        }
      };
      if(topic.intro)paragraph($('.topic-scenes > p'),topic.intro);
      $('.topic-grid > div').each((i,e)=>{
        const [heading,body]=topic.scenes[i];
        $(e).find('h3').text(heading);
        paragraph($(e).find('p'),body);
      });
    }
    if(selection){
      const {letter,category,group}=selection.params;
      const heading=letter?labels.starts+letter:copyText(group||category||'All symbols');
      $('#matches .result-heading h2').text(selection.total?heading:labels.empty);
      $('.symbol-pages span').text(labels.page+selection.page+labels.of+selection.pages);
    }
  }
  return {copyText,metadata,render};
}
