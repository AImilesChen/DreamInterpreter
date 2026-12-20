// Both the sharing preview and the server use exactly the same allowed fields.
// Never include the original dream, private notes or dictionary metadata.
export function readingText(r) {
  if (r.version !== 2) return [r.summary,r.symbols,r.scenes,r.emotion,r.questions].filter(Boolean).join('\n\n');
  return [r.title,r.summary,...r.chapters.map(c=>[c.heading,c.reading,c.connection].join('\n')),
    r.symbols,r.emotion,r.perspectives,r.life,r.takeaway,...r.questions].join('\n\n');
}
