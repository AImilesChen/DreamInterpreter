import {reflectionGroups} from '../public/frontend/reading-text.js';

const count=text=>Array.from(text.replace(/\s/gu,'')).length;

// No previously delivered prose should disappear when a legacy opening is extended.
export function openingLength(opening){
  return [opening.summary,opening.symbols,...(opening.previewSituations||[]).flatMap(s=>[s.reading,s.connection]),
    opening.needsLead||''].reduce((n,p)=>n+count(p),0);
}

// Count interpretation prose only. Exclude headings, the original dream, prompts
// for reflection and links. Keep the cut server-side on every read and retry.
export function lockedReading(report){
  const {summary,symbols,symbolHeading}=report;
  const lead={summary,symbols,...(symbolHeading && {symbolHeading})};
  if(report.stage==='opening'){
    // These records were generated in two stages and have no paid text yet.
    return {...lead,
      ...(report.previewSituations && {previewSituations:report.previewSituations,needsLead:report.needsLead}),
      ...(report.previewQuestions && {previewQuestions:report.previewQuestions})};
  }
  const blocks=[];
  if(report.version===3){
    for(const {key,blocks:parts} of reflectionGroups(report)){
      // The symbol paragraph appears just after the summary in a preview.
      const hasLead=key===(report.legacyOpening?'clues':'recent');
      for(const part of parts.slice(hasLead?1:0))blocks.push({key,...part});
    }
  }else if(report.version===2){
    for(const q of report.followUps||[])blocks.push({heading:q.question,paragraphs:[q.answer]});
    for(const c of report.chapters)blocks.push({heading:c.heading,paragraphs:[c.reading,c.connection]});
    for(const key of ['emotion','perspectives','life','takeaway'])blocks.push({key,paragraphs:[report[key]]});
  }else{
    for(const key of ['scenes','emotion'])if(typeof report[key]==='string')blocks.push({key,paragraphs:[report[key]]});
    if(!blocks.length)return lead;
  }
  const length=[summary,symbols,...blocks.flatMap(b=>b.paragraphs)].reduce((n,p)=>n+count(p),0);
  let left=Math.max(Math.floor(length/2),report.openingLength||0);
  function take(text){
    if(left<=0)return '';
    const size=count(text);
    if(size<=left){left-=size;return text;}
    let part='';
    for(const c of text){
      part+=c;
      if(!/\s/u.test(c) && --left===0)break;
    }
    // Prefer a word boundary for Latin scripts without cutting back a long CJK sentence.
    if(/\p{Script=Latin}$/u.test(part) && /\p{Script=Latin}/u.test(text[part.length]||'')){
      const shorter=part.replace(/\s+\S+$/u,'');
      if(part.length-shorter.length<=Math.max(1,length*.025))part=shorter;
    }
    return part.trimEnd();
  }
  const first=take(summary),second=take(symbols),previewBlocks=[];
  for(const {key,heading,paragraphs} of blocks){
    if(!left)break;
    const visible=paragraphs.map(take).filter(Boolean);
    if(visible.length)previewBlocks.push({...(key && {key}),...(heading && {heading}),paragraphs:visible});
  }
  return {summary:first,symbols:second,...(second && symbolHeading && {symbolHeading}),previewBlocks};
}
