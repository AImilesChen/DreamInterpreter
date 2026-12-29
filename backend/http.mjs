import {prefixedLocales,localeCodes} from '../public/frontend/locale.js';
import {ApiError, assert} from './policy.mjs';

const visitorCookie = 'dream_visitor';
const sessionCookie = 'dream_session';
const googleCookie = '__Host-dream_google';
const requestLocale=request=>prefixedLocales.find(lang=>lang===request.headers.get('X-Dream-Locale'))||'en';
const googleLocaleCookie = '__Host-dream_google_locale';
const methods = new Set(['GET', 'POST', 'PATCH', 'DELETE']);
function cookieValue(headers, name) {
  return headers.get('cookie')?.split(';').map(entry => entry.trim())
    .find(entry => entry.startsWith(name + '='))?.slice(name.length + 1);
}
function cookie(name, value, seconds, secure) {
  return name + '=' + value + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' + seconds + (secure ? '; Secure' : '');
}

async function readBody(request, max) {
  if (!request.body) return '';
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let body = '';
  for (;;) {
    const next = await reader.read();
    if (next.done) break;
    size += next.value.length;
    if (size > max) {
      await reader.cancel();
      throw new ApiError(413, 'body_too_large', 'The request is too large.');
    }
    body += decoder.decode(next.value, {stream: true});
  }
  return body + decoder.decode();
}

export function makeHandler({service, billing, origin, secure = false, local = false, production = false, google, thumbnail}) {
  return async function handle(request, parts) {
    const headers = {'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow'};
    const reply = (value, status = 200) => Response.json(value, {status, headers});
    try {
      const method = request.method;
      const path = parts.join('/');
      assert(methods.has(method), 405, 'method_unavailable', 'This method is unavailable.');
      if (method === 'POST' && path === 'webhooks/stripe') {
        await billing.webhook(await readBody(request, 256_000), request.headers.get('stripe-signature'));
        return reply({received: true});
      }
      if (method !== 'GET') {
        assert(request.headers.get('origin') === origin, 403, 'invalid_origin', 'This request is unavailable from that origin.');
      }
      let body = {};
      if (method === 'POST' || method === 'PATCH') {
        assert(/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type') || ''),
          415, 'unsupported_media_type', 'Send a JSON request.');
        try {body = JSON.parse(await readBody(request, parts[0]==='gallery' && parts.length<=2 ? 48_000 : 16_000));}
        catch (error) {
          if (error instanceof ApiError) throw error;
          throw new ApiError(400, 'invalid_json', 'The request is invalid.');
        }
        assert(body && typeof body === 'object' && !Array.isArray(body), 400, 'invalid_json', 'The request is invalid.');
      }
      // The public list needs no identity. Avoid racing the session cookie.
      if(path==='gallery' && method==='GET' && service.gallery){
        return reply(await service.gallery.browse(new URL(request.url).searchParams));
      }
      if(thumbnail && service.gallery && method==='GET' && parts.length===3 && parts[0]==='gallery' && parts[2]==='image'){
        const width=new URL(request.url).searchParams.get('w');
        if(['128','192','480','768'].includes(width))return await thumbnail(service.gallery,parts[1],Number(width));
      }
      if(parts[0]==='map' && method==='GET' && service.map){
        const q=new URL(request.url).searchParams;
        if(path==='map/summary')return reply(await service.map.summary(q));
        if(path==='map/dreams')return reply(await service.map.dreams(q));
        if(parts.length===3&&parts[1]==='dreams')return reply(await service.map.preview(parts[2]));
      }
      const visitor = cookieValue(request.headers, visitorCookie);
      const session = cookieValue(request.headers, sessionCookie);
      const identity = await service.identify(visitor, session);
      if (visitor !== identity.visitor) headers['Set-Cookie'] = cookie(visitorCookie, identity.visitor, 60 * 60 * 24 * 90, secure);

      const action = method + ' ' + path;
      if(service.journalTools){
        const tools=service.journalTools;
        if(action==='GET journal/preferences')return reply(await tools.preferences(identity));
        if(action==='PATCH journal/preferences')return reply(await tools.preferences(identity,body));
        if(action==='GET journal/insights')return reply(await tools.review(identity,new URL(request.url).searchParams.get('month')));
        if(method==='PATCH'&&parts.length===3&&parts[0]==='journal'&&parts[2]==='favorite')
          return reply(await tools.favorite(identity,parts[1],body));
      }
      if(parts[0]==='gallery' && service.gallery){
        const g=service.gallery, q=new URL(request.url).searchParams;
        const [,id,op]=parts;
        if(action==='POST gallery')return reply(await g.submit(identity,body),201);
        if(action==='GET gallery/sharing')return reply(await g.settings(identity,q.get('entry')));
        if(action==='GET gallery/mine')return reply(await g.mine(identity,q));
        if(action==='GET gallery/review')return reply(await g.queue(identity,q));
        if(parts.length===2 && method==='GET')return reply(await g.detail(identity,id));
        if(parts.length===2 && method==='DELETE')return reply(await g.withdraw(identity,id,q.get('destination')));
        if(parts.length===2 && method==='PATCH')return reply(await g.extend(identity,id,body));
        if(parts.length===3){
          if(method==='GET' && ['image','preview'].includes(op)){
            const data=await g.image(identity,id,op==='preview');
            return new Response(data,{headers:{...headers,'Content-Type':'image/jpeg','X-Content-Type-Options':'nosniff',
              'Cross-Origin-Resource-Policy':'same-origin','Content-Security-Policy':"default-src 'none'"}});
          }
          if(op==='like' && ['POST','DELETE'].includes(method))return reply(await g.like(identity,id,method==='POST'));
          if(op==='report' && method==='POST')return reply(await g.report(identity,id,body),201);
          if(op==='review' && method==='POST')return reply(await g.decide(identity,id,body.action,body.reportIds));
        }
      }
      if (parts[0]==='art' && service.art) {
        const [,artId,operation]=parts;
        const url=new URL(request.url);
        if (action==='GET art') return reply(await service.art.list(identity,url.searchParams.get('entry')));
        if (action==='POST art') return reply(await service.art.start(identity,body),202);
        if (parts.length===2 && method==='GET') return reply(await service.art.read(identity,artId));
        if (parts.length===2 && method==='DELETE') return reply(await service.art.cancel(identity,artId));
        if (parts.length===3 && method==='GET' && operation==='image') {
          const reading=url.searchParams.get('reading');
          const bytes=reading?await service.art.temporary(identity,reading,artId):await service.art.image(identity,artId);
          const disposition=url.searchParams.get('download')==='1'?'attachment':'inline';
          return new Response(bytes,{headers:{...headers,'Content-Type':'image/jpeg','X-Content-Type-Options':'nosniff',
            'Cross-Origin-Resource-Policy':'same-origin','Content-Security-Policy':"default-src 'none'",
            'Content-Disposition':disposition+'; filename="dream-art-ai.jpg"'}});
        }
      }
      if (production && !billing?.enabled && /^(billing\/|orders\/)/.test(path)) {
        throw new ApiError(404,'not_found','This feature is unavailable.');
      }
      switch (action) {
        case 'POST auth/google/start': {
          assert(google && secure,503,'google_unavailable','Google sign-in is temporarily unavailable.');
          assert(!identity.account,409,'already_signed_in','You are signed in. Reload to view your account.');
          const login=await google.start(identity.visitor);
          const response=reply({url:login.url});
          response.headers.append('Set-Cookie',cookie(googleCookie,login.flow,google.lifetimeSeconds,true));
          const locale=requestLocale(request);
          // Only two fixed interpreter destinations are allowed. Never use a client-supplied URL.
          if(body.next==='interpret'||locale!=='en'){
            const route=body.next==='interpret'?locale+'-interpret':locale;
            response.headers.append('Set-Cookie',cookie(googleLocaleCookie,route,google.lifetimeSeconds,true));
          }else if(cookieValue(request.headers,googleLocaleCookie)){
            response.headers.append('Set-Cookie',cookie(googleLocaleCookie,'',0,true));
          }
          return response;
        }
        case 'GET auth/google/callback': {
          const response=new Response(null,{status:303,headers:{...headers,'Referrer-Policy':'no-referrer'}});
          let outcome='failed';
          try {
            if (!google || !secure) outcome='unavailable';
            else if (visitor!==identity.visitor) outcome='restart';
            else {
              const token=await service.finishGoogle(identity,cookieValue(request.headers,googleCookie),new URL(request.url).searchParams);
              if (token) {
                response.headers.append('Set-Cookie',cookie(sessionCookie,token,7*86400,true));
                response.headers.append('Set-Cookie',cookie(visitorCookie,identity.visitor,90*86400,true));
                outcome='success';
              } else outcome='cancelled';
            }
          } catch (error) {
            // Only send a fixed outcome. Never include authorization codes or provider messages.
            if (error.code==='login_missing') outcome='restart';
            else if (error.code==='login_expired') outcome='expired';
            else if (error.code==='google_exchange_failed') outcome='exchange';
            else if (error.code==='google_keys_unavailable' || error.name==='TimeoutError') outcome='unavailable';
          }
          // A stale callback must not erase a newer flow started in another tab.
          if (['success','cancelled','expired','exchange'].includes(outcome)) {
            response.headers.append('Set-Cookie',cookie(googleCookie,'',0,true));
            if(cookieValue(request.headers,googleLocaleCookie))response.headers.append('Set-Cookie',cookie(googleLocaleCookie,'',0,true));
          }
          const route=cookieValue(request.headers,googleLocaleCookie);
          const code=route?.replace(/-interpret$/,'');
          const prefix=prefixedLocales.includes(code)?'/'+code:'';
          const editor=localeCodes.some(code=>route===code+'-interpret') && ['success','cancelled'].includes(outcome);
          const destination=editor ? (prefix||'/')+(outcome==='success'?'#resume-reading':'#interpret')
            : prefix+'/account?google='+outcome;
          response.headers.set('Location',destination);
          return response;
        }
        case 'GET session': return reply(await service.status(identity));
        case 'POST auth/request': return reply(await service.requestLogin(identity, body.email), 202);
        case 'POST auth/confirm': {
          const token = await service.finishLogin(identity, body.token);
          const response = reply({signedIn: true});
          response.headers.append('Set-Cookie', cookie(sessionCookie, token, 60 * 60 * 24 * 7, secure));
          return response;
        }
        case 'POST auth/signout': {
          await service.clearSession(session);
          const response = reply({signedOut: true});
          response.headers.append('Set-Cookie', cookie(sessionCookie, '', 0, secure));
          return response;
        }
        case 'POST interpretations':
          if(production && !identity.account){
            assert(!body.preview && !body.entryId,401,'sign_in_required','Sign in for another reading.');
            assert(visitor===identity.visitor,400,'visitor_required','Allow cookies and refresh the page to start your reading.');
          }
          return reply(await service.interpret(identity, body));
        case 'GET interpretations/recent': if(service.recentReadings)return reply({items:await service.recentReadings(identity)});break;
        case 'GET account/readings':
          if(service.accountReadings)return reply(await service.accountReadings(identity,new URL(request.url).searchParams.get('before')));
          break;
        case 'GET journal': return reply({entries: await service.entries(identity),preferences:await service.journalTools?.preferences(identity)});
        case 'POST journal': return reply(await service.writeEntry(identity, null, body), 201);
        case 'POST billing/orders': return reply(await billing.start(identity, body));
        case 'GET billing/pending': {
          assert(billing?.pending,404,'pending_unavailable','Checkout lookup unavailable.');
          const verify=new URL(request.url).searchParams.get('verify')==='1';
          return reply({order:await billing.pending(identity,{verify})});
        }
        case 'GET billing/last-paid': return reply({order: await billing.latestPaid(identity)});
        case 'POST billing/cancel': return reply(await billing.cancel(identity,body.expectedSubscription));
        case 'POST billing/portal': {
          assert(billing?.portal,404,'portal_unavailable','Billing management is unavailable.');
          return reply(await billing.portal(identity,requestLocale(request)));
        }
        case 'POST support': return reply(await service.support(identity, body), 201);
        case 'GET staff/summary': return reply(await service.workspace.summary(identity));
        case 'GET staff/topics': return reply(await service.workspace.queue(identity));
        case 'POST staff/topics': return reply(await service.workspace.review(identity,body));
        case 'POST staff/review': return reply(await service.staffReview(identity, body), 201);
      }

      const [resource, id, operation, ...excess] = parts;
      assert(id && !excess.length, 404, 'not_found', 'This route is unavailable.');
      if (resource === 'interpretations') {
        if (method === 'GET' && id === 'by-key' && operation) return reply(await service.getRequestResult(identity, operation));
        if (method === 'GET' && !operation) return reply(await service.getResult(identity, id));
        if(method==='POST' && operation==='unlock' && service.unlock)return reply(await service.unlock(identity,id,body));
        if(method==='POST' && operation==='expand-preview' && service.expandPreview)return reply(await service.expandPreview(identity,id,body));
        if(method==='POST' && operation==='keep-preview' && service.keepPreview)return reply(await service.keepPreview(identity,id));
        if(method==='DELETE' && !operation && service.deleteReading){await service.deleteReading(identity,id);return reply({deleted:true});}
        if (method === 'POST' && operation === 'save') return reply(await service.saveResult(identity, id));
      }
      if(resource==='journal' && operation==='reflections' && service.reflections){
        if(method==='DELETE'){
          const query=new URL(request.url).searchParams;
          body={id:query.get('id'),version:Number(query.get('version'))};
        }
        return reply(await service.reflections(identity,id,method,body));
      }
      if (resource === 'journal' && !operation) {
        if (method === 'GET') return reply(await service.getEntry(identity, id));
        if (method === 'PATCH') return reply(await service.writeEntry(identity, id, body));
        if (method === 'DELETE') {
          await service.deleteEntry(identity, id);
          return reply({deleted: true});
        }
      }
      if (resource === 'orders') {
        if (method === 'GET' && !operation) return reply(await billing.status(identity, id));
        if (method === 'POST' && operation === 'expire') return reply(await billing.expire(identity, id));
        if (method === 'POST' && operation === 'test-outcome' && local) return reply(await billing.settleLocal(identity, id, body.outcome));
      }
      throw new ApiError(404, 'not_found', 'This route is unavailable.');
    } catch (error) {
      if (error instanceof ApiError) return reply({code: error.code, message: error.message}, error.status);
      return reply({code: 'service_error', message: 'We could not complete your request. Try again.'}, 500);
    }
  };
}
