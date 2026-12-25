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
