export const origin = 'https://dreaminterpretation.online';

export const defaults = {
  '/': 'home',
  '/dream-interpretation': 'unavailable',
  '/dream-dictionary': 'dictionary',
  '/dream-dictionary/snake': 'snake',
  '/dream-dictionary/water': 'water',
  '/dream-dictionary/teeth': 'teeth',
  '/dream-scenarios/being-chased': 'being-chased',
  '/dream-scenarios/falling': 'falling',
  '/dream-themes/recurring-dreams': 'recurring-dreams',
  '/dream-emotions/feeling-afraid': 'feeling-afraid',
  '/dream-guides/how-to-interpret-dreams': 'how-to-interpret-dreams',
  '/account': 'signin',
  '/subscription': 'plans',
  '/privacy-policy': 'privacy',
  '/terms': 'terms',
  '/contact': 'contact',
  '/admin/moderation': 'admin-denied',
  '/admin/lexicon': 'admin-denied',
  '/admin/seo': 'admin-denied',
  '/admin/members': 'admin-denied',
};
export const isAdmin = path => path.startsWith('/admin/');
export function getView(routes, path, requested, demo) {
  if (!Object.hasOwn(defaults, path)) return null;
  if (typeof requested !== 'string' || !Object.hasOwn(routes, requested)) return defaults[path];
  const candidate = routes[requested];
  if (candidate.path !== path && !(isAdmin(candidate.path) && isAdmin(path) && requested === 'admin-denied')) {
    return defaults[path];
  }
  return demo || ['cookies', 'contact-privacy'].includes(requested) ? requested : defaults[path];
}
export function viewUrl(routes, id, hash = '') {
  const {path} = routes[id];
  return path + (defaults[path] === id ? '' : '?view=' + id) + hash;
}

// Keep illustrative catalogue states out of live service flows.
const exampleOnly = new Set(['menu','member-home','focus','blank','over','waiting','timeout','failed','limit','renew',
  'searching','no-match','letter-empty','dictionary-error','matches','garden','stairs','delete-garden','delete-stairs',
  'edit-garden','edit-stairs','journal-preview','contact-failed','opening','checkout-error','ended','plans-used']);
export function integrationView(routes,path,requested) {
  return getView(routes,path,exampleOnly.has(requested) ? undefined : requested,true);
}
