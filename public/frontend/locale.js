export const localeCodes = Object.freeze(['en', 'zh']);

export function localeForPath(path) {
  return /^\/zh(?:[/?#]|$)/.test(path) ? 'zh' : 'en';
}

export function basePath(path) {
  if (localeForPath(path) !== 'zh') return path;
  const suffix = path.slice(3);
  return suffix.startsWith('/') ? suffix : '/' + suffix;
}

const sharedPath = /^\/(?:api|admin|ui-review|ui|frontend|map|dictionary-symbols|scenarios|_next)(?:\/|[?#]|$)|\.[\w]+(?:[?#]|$)/;
export const isSharedDreamPath = path => /^\/dreams\/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(path);

export function localePath(path, locale) {
  if (typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//') || /[\\\r\n]/.test(path)) return path;
  const canonical = basePath(path);
  if (locale !== 'zh' || sharedPath.test(canonical)) return canonical;
  return '/zh' + (/^\/(?:[?#]|$)/.test(canonical) ? canonical.slice(1) : canonical);
}

export function pageLocale() {
  return typeof document !== 'undefined' && document.documentElement?.lang === 'zh-Hans' ? 'zh' : 'en';
}

import {symbolNames} from './chinese-symbols.js';

export function translatedPath(path) {
  if (pageLocale() !== 'zh' || typeof path !== 'string' || !path.startsWith('/')) return path;
  const canonical=basePath(path);
  const page=canonical.split(/[?#]/)[0];
  const pages=document.querySelector('.app-screen')?.dataset.localizedPaths?.split(' ') || [];
  const slug = /^\/dream-dictionary\/([^/]+)$/.exec(page)?.[1];
  return (pages.includes(page) || (slug && Object.hasOwn(symbolNames,slug)) || isSharedDreamPath(page)) ? localePath(canonical,'zh') : path;
}
