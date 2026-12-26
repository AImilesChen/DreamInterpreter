// Public language identifiers are shared by routing, metadata, menus and return URLs.
export const locales = Object.freeze({
  en:{lang:'en',og:'en_US',name:'English',short:'EN',switchLabel:'Change language'},
  zh:{lang:'zh-Hans',og:'zh_CN',name:'简体中文',short:'中文',switchLabel:'切换语言'},
  es:{lang:'es',og:'es_ES',name:'Español',short:'ES',switchLabel:'Cambiar idioma'},
  de:{lang:'de',og:'de_DE',name:'Deutsch',short:'DE',switchLabel:'Sprache wechseln'},
  pt:{lang:'pt-BR',og:'pt_BR',name:'Português (Brasil)',short:'PT',switchLabel:'Mudar idioma'},
  fr:{lang:'fr',og:'fr_FR',name:'Français',short:'FR',switchLabel:'Changer de langue'},
  ja:{lang:'ja',og:'ja_JP',name:'日本語',short:'JA',switchLabel:'言語を変更'},
});
export const localeCodes = Object.freeze(Object.keys(locales));
export const formatLocale=(code=pageLocale())=>locales[code].og.replace('_','-');
export const prefixedLocales = Object.freeze(localeCodes.filter(code=>code!=='en'));

export function localeForPath(path) {
  const code = /^\/([^/?#]+)/.exec(path)?.[1];
  return prefixedLocales.includes(code) ? code : 'en';
}

export function basePath(path) {
  const code = localeForPath(path);
  if (code === 'en') return path;
  const suffix = path.slice(1+code.length);
  return suffix.startsWith('/') ? suffix : '/' + suffix;
}

const sharedPath = /^\/(?:api|admin|ui-review|ui|frontend|map|dictionary-symbols|scenarios|_next)(?:\/|[?#]|$)|\.[\w]+(?:[?#]|$)/;
export const isSharedDreamPath = path => /^\/dreams\/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(path);

export function localePath(path, locale) {
  if (typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//') || /[\\\r\n]/.test(path)) return path;
  const canonical = basePath(path);
  if (!prefixedLocales.includes(locale) || sharedPath.test(canonical)) return canonical;
  return '/' + locale + (/^\/(?:[?#]|$)/.test(canonical) ? canonical.slice(1) : canonical);
}

export function pageLocale() {
  const lang = typeof document !== 'undefined' && document.documentElement?.lang;
  return localeCodes.find(code=>locales[code].lang===lang) || 'en';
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
