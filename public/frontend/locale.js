export const localeCodes = Object.freeze(['en', 'zh', 'es']);

export function localeForPath(path) {
  return /^\/(zh|es)(?:[/?#]|$)/.exec(path)?.[1] ?? 'en';
}

export function basePath(path) {
  if (localeForPath(path) === 'en') return path;
  const suffix = path.slice(3);
  return suffix.startsWith('/') ? suffix : '/' + suffix;
}

const sharedPath = /^\/(?:api|admin|ui-review|ui|frontend|map|dictionary-symbols|scenarios|_next)(?:\/|[?#]|$)|\.[\w]+(?:[?#]|$)/;
export const isSharedDreamPath = path => /^\/dreams\/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(path);

export function localePath(path, locale) {
  if (typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//') || /[\\\r\n]/.test(path)) return path;
  const canonical = basePath(path);
  if (!['zh','es'].includes(locale) || sharedPath.test(canonical)) return canonical;
  return '/' + locale + (/^\/(?:[?#]|$)/.test(canonical) ? canonical.slice(1) : canonical);
}

export function pageLocale() {
  const lang = typeof document !== 'undefined' && document.documentElement?.lang;
  return lang==='es'?'es':lang==='zh-Hans'?'zh':'en';
}

import {symbolNames} from './chinese-symbols.js';

export function translatedPath(path) {
  if (pageLocale() === 'en' || typeof path !== 'string' || !path.startsWith('/')) return path;
  const canonical=basePath(path);
  const page=canonical.split(/[?#]/)[0];
  const pages=document.querySelector('.app-screen')?.dataset.localizedPaths?.split(' ') || [];
  const slug = /^\/dream-dictionary\/([^/]+)$/.exec(page)?.[1];
  return (pages.includes(page) || (slug && Object.hasOwn(symbolNames,slug)) || isSharedDreamPath(page)) ? localePath(canonical,pageLocale()) : path;
}
