const symbols = [
  {title: 'Snake Dream Meaning', key: 'snake', category: 'Animals', aliases: ['snakes']},
  {title: 'Water Dream Meaning', key: 'water', category: 'Nature', aliases: ['flood', 'waves', 'rain']},
  {title: 'Teeth Dream Meaning', key: 'teeth', category: 'Body', aliases: ['tooth']},
];

export function setupDictionary(select, all) {
  const form = select('#lookup');
  if (!form) return;
  const input = select('#symbol');
  const output = select('#matches');
  const update = (mode, value) => {
    if (mode !== 'search') input.value = '';
    const normalized = value.trim().toLowerCase();
    const matches = symbols.filter(symbol => {
      if (mode === 'letter') return symbol.key.startsWith(normalized);
      if (mode === 'category') return symbol.category === value;
      return [symbol.title, ...symbol.aliases].some(word => word.toLowerCase().includes(normalized));
    });
    const message = document.createElement('p');
    if (matches.length) message.textContent = mode === 'category' ? 'Category · ' + value
      : mode === 'letter' ? 'Starts with ' + value : normalized ? 'Results' : 'Browse all symbols';
    else if (mode === 'letter') message.textContent = 'No published symbols begin with ' + value + ' yet.';
    else if (mode === 'category') message.textContent = 'No published symbols are available in this category yet.';
    else message.textContent = 'No symbols match “' + value + '”. Try another spelling or search for a shorter word.';
    const list = document.createElement('div');
    list.className = 'listing';
    for (const {title, key} of matches) {
      const link = document.createElement('a');
      link.href = '/dream-dictionary/' + key;
      link.textContent = title;
      list.append(link);
    }
    const reset = document.createElement('a');
    reset.href = '/dream-dictionary';
    reset.textContent = 'Clear search';
    output.replaceChildren(message, list, reset);
  };
  form.addEventListener('submit', event => {
    event.preventDefault();
    update('search', input.value);
  });
  for (const button of all('[data-letter]')) {
    button.addEventListener('click', () => update('letter', button.dataset.letter));
  }
  for (const button of all('[data-cat]')) {
    button.addEventListener('click', () => update('category', button.dataset.cat));
  }
}
