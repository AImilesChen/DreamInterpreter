import {translate} from './zh.js';
import {pageLocale,translatedPath} from './locale.js';

export const select = selector => document.querySelector(selector);
export const all = selector => Array.from(document.querySelectorAll(selector));
export const element = (tag, text, className) => {
  const item = document.createElement(tag);
  if (text) item.textContent = text;
  if (className) item.className = className;
  return item;
};
export const link = (url, label, className) => {
  const anchor = element('a', label, className);
  anchor.href = translatedPath(url);
  return anchor;
};
export function note(container, message, kind = '', actions = []) {
  let status = container.querySelector(':scope > .slot-feedback');
  if (!status) {
    status = element('div', '', 'slot-feedback');
    status.setAttribute('role', 'status');
    container.append(status);
  }
  status.className = 'slot-feedback note ' + kind;
  const copy = element('div', message);
  if (actions.length) {
    const row = element('div', '', 'row');
    row.append(...actions);
    copy.append(row);
  }
  status.replaceChildren(copy);
  return status;
}
export const formatDate = new Intl.DateTimeFormat(pageLocale()==='zh'?'zh-CN':pageLocale()==='es'?'es':'en-US', {dateStyle:'long',timeZone:'UTC'});
export const entryTitle = entry => entry.title.trim() || translate('Untitled dream');
