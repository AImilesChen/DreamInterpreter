import {load} from 'cheerio';
import {pricingCopy} from '../content/pricing.mjs';
import {railwayExample,railwayExamplePath} from '../content/railway-station-example.mjs';
import {localePath} from '../public/frontend/locale.js';

const escape = text => text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');

// Keep the server-rendered plan controls and terms intact. Stripe binds the
// controls after reading the session, including any previous trial or membership.
export function pricingPage(shell,locale,boat){
  const $=load(shell,null,false);
  const copy=pricingCopy[locale];
  const path=route=>localePath(route,locale);
  const paragraph=text=>`<p>${escape(text).replace(/\[([^\]]+)\]/g,'<a href="'+path('/dream-dictionary')+'">$1</a>')}</p>`;
  const paragraphs=items=>items.map(paragraph).join('');
  function scene(item,art=false){
    const src=art?boat:'/dictionary-symbols/hero/railway-station.webp';
    const url=art?'/dream-art':railwayExamplePath;
    return `<section class="sample${art?' illustration':''}">
      <figure><img loading="lazy" decoding="async" src="${escape(src)}" alt="${escape(item.alt)}">
        <figcaption>${escape(item.label)}</figcaption></figure>
      <div class="reading"><h2>${escape(item.title)}</h2>${paragraph(item.intro)}
        ${art?'':'<blockquote>'+escape(railwayExample[locale].original)+'</blockquote>'}
        ${paragraphs(item.paragraphs)}
        <a class="go" href="${path(url)}">${escape(item.link)} <span aria-hidden="true">→</span></a>
      </div></section>`;
  }
  function band({title,intro},name,body){
    return `<section class="band ${name}"><div><h2>${escape(title)}</h2>${intro?paragraph(intro):''}</div>${body}</section>`;
  }
  function articles(group,name){
    const entries=group.items.map(({heading,paragraphs:body},i)=>
      `<article data-number="0${i+1}"><h3>${escape(heading)}</h3>${paragraphs(body)}</article>`).join('');
    return band(group,name,'<div class="choices">'+entries+'</div>');
  }
  const main=$('main').addClass('pricing');
  const intro=$('<div class="intro">').append(main.find('h1').text(copy.title),main.find('.lead').text(copy.lead));
  main.prepend(intro);
  $('.tiers').attr('id','plans');
  $('.tiers section').last().addClass('year').find('h2').append($('<span>').text(copy.saving));
  $('#plan-terms').addClass('fine');
  const questions=copy.faq.items.map(({question,answer},i)=>
    `<details${i?'':' open'}><summary>${escape(question)}</summary>${paragraph(answer)}</details>`).join('');
  const {closing}=copy;
  main.append(scene(copy.example),
    band(copy.preview,'difference','<div class="choices">'+paragraphs(copy.preview.paragraphs)+'</div>'),
    articles(copy.comparison,'compare'),articles(copy.journal,'steps'),scene(copy.art,true),
    band(copy.faq,'questions','<div class="faq">'+questions+'</div>'),
    `<div class="closeout"><div><h2>${escape(closing.title)}</h2>${paragraph(closing.text)}</div>
      <div class="closebuttons"><a class="button gold" href="${path('/#interpret')}">${escape($('.tiers a[data-target=home]').text())}</a>
      <a href="#plans">${escape(closing.back)} ↑</a></div></div>`);
  return $.html();
}
