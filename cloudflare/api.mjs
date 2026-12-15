import {makeHandler} from '../backend/http.mjs';
import {stripeTestAdapter} from '../backend/stripe-test.mjs';
import {ApiError, assert, day, minute} from '../backend/policy.mjs';
import {connectD1} from './d1.mjs';
import {createD1Service} from './service.mjs';
import {createD1Billing} from './billing.mjs';
import {openAiModel,cloudflareMailer} from './providers.mjs';

const privateHeaders={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'};
const limitedPaths = new Map([['/api/interpretations',8],['/api/auth/request',6],['/api/support',8],['/api/billing/orders',12]]);
export const loopback = hostname => ['127.0.0.1','localhost','[::1]'].includes(hostname);

async function rateCheck(db,request,env,url,local) {
  const limit = limitedPaths.get(url.pathname);
  if (!limit || request.method!=='POST' || local) return;
  assert(env.DREAM_RATE_LIMIT_SECRET && env.DREAM_RATE_LIMIT_SECRET.length>=32,503,'rate_limiter_unavailable','The service is not ready.');
  const address = request.headers.get('cf-connecting-ip');
  assert(address,503,'rate_limiter_unavailable','The service is not ready.');
  const encoder=new TextEncoder();
  const secret=await crypto.subtle.importKey('raw',encoder.encode(env.DREAM_RATE_LIMIT_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const bytes=await crypto.subtle.sign('HMAC',secret,encoder.encode(url.pathname+':'+address));
  const window=Math.floor(Date.now()/minute)*minute;
  const digest=Array.from(new Uint8Array(bytes),byte=>byte.toString(16).padStart(2,'0')).join('');
  const allowed = await db.exec(`INSERT INTO rate_windows VALUES (?,?,1) ON CONFLICT(key,window_start)
    DO UPDATE SET count=count+1 WHERE count<?`,digest,window,limit);
  assert(allowed,429,'rate_limited','Too many requests. Try again shortly.');
}

export async function handleApi(request,env) {
  const url=new URL(request.url);
  const local=env.DREAM_MODE==='local' && loopback(url.hostname);
  const origin=env.DREAM_INTEGRATION_ORIGIN ? new URL(env.DREAM_INTEGRATION_ORIGIN).origin : url.origin;
  try {
    assert(local || origin.startsWith('https://'),503,'https_required','The preview origin must use HTTPS.');
    const db=connectD1(env.DB);
    await rateCheck(db,request,env,url,local);
    const stripe=stripeTestAdapter({...env,DREAM_INTEGRATION_ORIGIN:origin},{worker:true});
    const staffEmails=new Set((env.DREAM_STAFF_TEST_EMAILS||'').split(',').map(s=>s.trim().toLowerCase()).filter(Boolean));
    const options={local,stripe,staffEmails,sendLogin:local?null:cloudflareMailer(env,origin)};
    if (!local) options.model=openAiModel(env);
    return await makeHandler({service:createD1Service(db,options),billing:createD1Billing(db,options),
      origin,secure:origin.startsWith('https://'),local})(request,url.pathname.slice(5).split('/').filter(Boolean));
  } catch(error) {
    return Response.json({
      code:error instanceof ApiError?error.code:'worker_configuration',
      message:error instanceof ApiError?error.message:'The integration environment is unavailable.',
    },{status:error instanceof ApiError?error.status:503,headers:privateHeaders});
  }
}

export async function purge(env) {
  const db=connectD1(env.DB);
  const time=Date.now();
  await db.batch([
    ["UPDATE interpretations SET dream='',output=NULL,status=CASE WHEN status='processing' THEN 'failed' ELSE status END WHERE expires_at<=? AND (dream<>'' OR output IS NOT NULL)",time],
    ['DELETE FROM login_links WHERE expires_at<=?',time-day],
    ['DELETE FROM sessions WHERE expires_at<=?',time],
    ['DELETE FROM rate_windows WHERE window_start<=?',time-day],
  ]);
}
