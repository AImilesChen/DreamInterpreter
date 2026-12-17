// Extend a published entry without overwriting the concise dictionary API reading.
export function expandedDictionaryArticle(entry, content, {includeDictionaryText=true}={}) {
  const {overview, scenarios, details, life, stories, ...article}=content;
  return {
    ...article,
    scenarioLink: 'Find your dream scenario',
    overview: {
      heading: overview[0],
      paragraphs: includeDictionaryText && article.intro
        ? [entry.meaning + ' ' + overview[1], ...overview.slice(2)]
        : overview.slice(1),
    },
    titles: scenarios.map(([title])=>title),
    scenes: scenarios.map(([,reading],index)=>{
      const original=entry.scenes[index];
      return includeDictionaryText && original ? original+' '+reading : reading;
    }),
    details: {
      heading: details[0],
      columns: ['Dream detail', 'One possible reading', 'A question to consider'],
      rows: details.slice(1),
    },
    life: {heading: life[0],sections: life.slice(1)},
    dreams: stories?.[0],
    cases: stories?.slice(1) ?? [],
  };
}
