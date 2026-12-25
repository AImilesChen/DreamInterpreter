// Keep the same order in the report, journal and public sharing preview.
// Only these public-facing strings may be included in a share.
export function reflectionGroups(r){
  const lead={heading:r.symbolHeading,paragraphs:[r.symbols]};
  return [
    {key:'recent',blocks:[
      ...(r.legacyOpening?[]:[lead]),
      ...r.situations.map(s=>({heading:s.heading,paragraphs:[s.reading,s.connection]})),
    ]},
    {key:'needs',blocks:[{paragraphs:[r.needs]}]},
    {key:'clues',blocks:[
      ...(r.legacyOpening?[lead]:[]),
      ...(r.followUps||[]).map(q=>({heading:q.question,paragraphs:[q.answer]})),
      ...r.clues.map(c=>({heading:c.heading,paragraphs:[c.reading]})),
    ]},
    {key:'overlooked',blocks:[{paragraphs:[r.overlooked]}]},
    {key:'takeaway',blocks:[{paragraphs:[r.takeaway]}]},
  ];
}

// Both the sharing preview and the server use exactly the same allowed fields.
// Never include the original dream, private notes or dictionary metadata.
export function readingText(r) {
  if (r.version===3){
    const body=reflectionGroups(r).flatMap(g=>g.blocks.map(b=>[b.heading,...b.paragraphs].filter(Boolean).join('\n')));
    return [r.title,r.summary,...body,...r.questions].join('\n\n');
  }
  if (r.version !== 2) return [r.summary,r.symbols,r.scenes,r.emotion,r.questions].filter(Boolean).join('\n\n');
  const scenes=r.chapters.map(c=>[c.heading,c.reading,c.connection].join('\n'));
  const body=r.symbolHeading || r.followUps
    ? [[r.symbolHeading,r.symbols].filter(Boolean).join('\n'),...(r.followUps||[]).map(q=>[q.question,q.answer].join('\n')),...scenes]
    : [...scenes,r.symbols];
  return [r.title,r.summary,...body,r.emotion,r.perspectives,r.life,r.takeaway,...r.questions].join('\n\n');
}

// The public API can describe the layout with lengths, never private field values.
// Read in readingText order, including the two historical positions of symbols.
function mapReading(r,part){
  const report={version:r.version,title:part(r.title),summary:part(r.summary)};
  const symbols=()=>{
    if(r.symbolHeading)report.symbolHeading=part(r.symbolHeading);
    report.symbols=part(r.symbols);
  };
  const answers=()=>{
    if(r.followUps)report.followUps=r.followUps.map(q=>({question:part(q.question),answer:part(q.answer)}));
  };
  const scene=c=>({heading:part(c.heading),reading:part(c.reading),connection:part(c.connection)});
  if(r.version===3){
    if(r.legacyOpening)report.legacyOpening=true;
    else symbols();
    report.situations=r.situations.map(scene);
    report.needs=part(r.needs);
    if(r.legacyOpening)symbols();
    answers();
    report.clues=r.clues.map(c=>({heading:part(c.heading),reading:part(c.reading)}));
    report.overlooked=part(r.overlooked);
  }else{
    const early=r.symbolHeading||r.followUps;
    if(early){symbols();answers();}
    report.chapters=r.chapters.map(scene);
    if(!early)symbols();
    for(const key of ['emotion','perspectives','life'])report[key]=part(r[key]);
  }
  report.takeaway=part(r.takeaway);
  report.questions=r.questions.map(part);
  return report;
}

export function readingLayout(report,text){
  if(!text || ![2,3].includes(report?.version) || report.stage==='opening')return null;
  try{
    if(readingText(report).trim()!==text)return null;
    return mapReading(report,value=>typeof value==='string'?value.length:0);
  }catch{return null;}
}

export function restoreReading(text,layout){
  if(!text || ![2,3].includes(layout?.version))return null;
  let cursor=0;
  try{
    const report=mapReading(layout,length=>{
      while(text[cursor]==='\n')cursor++;
      if(!Number.isSafeInteger(length)||length<1||cursor+length>text.length)throw Error('Invalid section');
      const start=cursor;
      cursor+=length;
      return text.slice(start,cursor);
    });
    return cursor===text.length && readingText(report)===text?report:null;
  }catch{return null;}
}
