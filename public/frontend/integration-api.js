import {uiLabel,hasUiCatalog} from './ui-label.js';
import {pageLocale} from './locale.js';
import {translate} from './zh.js';

export async function api(path, method = 'GET', data) {
  let response;
  try {
    const reads = method==='GET' && typeof document!=='undefined'
      ? document.querySelector?.('script[data-initial-reads]')?.reads : null;
    const early=reads?.get(path);
    reads?.delete(path);
    if(early)response=await early;
    if(!response)response = await fetch('/api/' + path, {
      method, credentials: 'same-origin', cache: 'no-store',
      body: data === undefined ? undefined : JSON.stringify(data),
      headers: data === undefined ? undefined : {'Content-Type': 'application/json', ...(pageLocale()!=='en'?{'X-Dream-Locale':pageLocale()}:{})},
      signal: AbortSignal.timeout(method === 'POST' && (path === 'interpretations'||path.endsWith('/unlock')||path.endsWith('/expand-preview')) ? 95_000 : 15_000),
    });
  } catch {
    const error = new Error(pageLocale()==='zh'?'暂时无法连接服务器，请先查看进度。':uiLabel('We could not reach the server. Check the status before trying again.'));
    error.code = 'network';
    throw error;
  }
  const output = await response.json();
  if (!response.ok) {
    const fallback=uiLabel('This action is temporarily unavailable.');
    const message=translate(output.message || fallback);
    const error=new Error(hasUiCatalog(pageLocale()) && message===output.message?fallback:pageLocale()==='zh' && !/\p{Script=Han}/u.test(message)?translate(fallback):message);
    error.code = output.code;
    error.status = response.status;
    throw error;
  }
  return output;
}

export async function startGoogle(signal,next){
  const {url}=await api('auth/google/start','POST',{next});
  signal?.throwIfAborted();
  const target=new URL(url);
  if(target.origin!=='https://accounts.google.com')throw new Error('Could not open Google.');
  location.assign(target.href);
}

const prefix = 'dreamintegration.';
export const tab = {
  get: name => sessionStorage.getItem(prefix + name),
  put: (name, value) => sessionStorage.setItem(prefix + name, value),
  drop: name => sessionStorage.removeItem(prefix + name),
  clear() {
    for (const key of Object.keys(sessionStorage)) if (key.startsWith(prefix)) sessionStorage.removeItem(key);
  },
};
export const resource = id => encodeURIComponent(id);
