// Both the sharing preview and the server use exactly the same allowed fields.
// Never include the original dream, private notes or dictionary metadata.
export function readingText(r) {
  if (r.version !== 2) return [r.summary,r.symbols,r.scenes,r.emotion,r.questions].filter(Boolean).join('\n\n');
  const scenes=r.chapters.map(c=>[c.heading,c.reading,c.connection].join('\n'));
  const body=r.symbolHeading || r.followUps
    ? [[r.symbolHeading,r.symbols].filter(Boolean).join('\n'),...(r.followUps||[]).map(q=>[q.question,q.answer].join('\n')),...scenes]
    : [...scenes,r.symbols];
  return [r.title,r.summary,...body,r.emotion,r.perspectives,r.life,r.takeaway,...r.questions].join('\n\n');
}
