import {makeHandler} from '../backend/http.mjs';
import {stripeAdapter} from '../backend/stripe.mjs';
import {ApiError, assert, day, minute} from '../backend/policy.mjs';
import {connectD1} from './d1.mjs';
import {createD1Service} from './service.mjs';
import {createD1Billing} from './billing.mjs';
import {openAiModel,deepSeekModel,cloudflareMailer} from './providers.mjs';
import {googleProvider} from './google.mjs';
import {cloudflareArtist,falArtist} from './fal.mjs';

const privateHeaders={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'};
const limitedPaths = new Map([['/api/interpretations',8],['/api/auth/request',6],['/api/auth/google/start',8],['/api/support',8],['/api/billing/orders',12]]);
limitedPaths.set('/api/journal',20);
limitedPaths.set('/api/art',8);
limitedPaths.set('/api/gallery',12);
limitedPaths.set('/api/billing/portal',12);
limitedPaths.set('/api/billing/cancel',8);
export const loopback = hostname => ['127.0.0.1','localhost','[::1]'].includes(hostname);

async function rateCheck(db,request,env,url,local) {
  const reflection=/^\/api\/journal\/[^/]+\/reflections$/.test(url.pathname);
  const group=reflection?'/api/journal':url.pathname.startsWith('/api/gallery/')?'/api/gallery':url.pathname;
  const limit=limitedPaths.get(group);
  if (!limit || local || (reflection||group==='/api/gallery'?request.method==='GET':request.method!=='POST')) return;
  assert(env.DREAM_RATE_LIMIT_SECRET && env.DREAM_RATE_LIMIT_SECRET.length>=32,503,'rate_limiter_unavailable','The service is not ready.');
  const address = request.headers.get('cf-connecting-ip');
  assert(address,503,'rate_limiter_unavailable','The service is not ready.');
  const encoder=new TextEncoder();
  const secret=await crypto.subtle.importKey('raw',encoder.encode(env.DREAM_RATE_LIMIT_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const bytes=await crypto.subtle.sign('HMAC',secret,encoder.encode(group+':'+address));
  const window=Math.floor(Date.now()/minute)*minute;
  const digest=Array.from(new Uint8Array(bytes),byte=>byte.toString(16).padStart(2,'0')).join('');
  const allowed = await db.exec(`INSERT INTO rate_windows VALUES (?,?,1) ON CONFLICT(key,window_start)
    DO UPDATE SET count=count+1 WHERE count<?`,digest,window,limit);
  assert(allowed,429,'rate_limited','Too many requests. Try again shortly.');
  return digest;
}

export async function handleApi(request,env,ctx,thumbnail) {
  const url=new URL(request.url);
  const local=env.DREAM_MODE==='local' && loopback(url.hostname);
  const origin=env.DREAM_INTEGRATION_ORIGIN ? new URL(env.DREAM_INTEGRATION_ORIGIN).origin : url.origin;
  try {
    if (env.DREAM_MODE==='production' && (url.pathname.includes('//') || url.pathname.endsWith('/'))) {
      return Response.json({code:'not_found',message:'Not found.'},{status:404,headers:privateHeaders});
    }
    assert(local || origin.startsWith('https://'),503,'https_required','The preview origin must use HTTPS.');
    const db=connectD1(env.DB);
    const rateKey=await rateCheck(db,request,env,url,local);
    const production=env.DREAM_MODE==='production';
    const google=production ? googleProvider(env,origin) : null;
    const stripe=production && env.DREAM_CHECKOUT_ENABLED!=='1'?null:
      stripeAdapter({...env,DREAM_INTEGRATION_ORIGIN:origin},{worker:true,live:production});
    const staffEmails=new Set((production?'':env.DREAM_STAFF_TEST_EMAILS||'').split(',').map(s=>s.trim().toLowerCase()).filter(Boolean));
    const options={local,production,google,stripe,staffEmails,rateKey,sendLogin:local||production?null:cloudflareMailer(env,origin)};
    if (!local) options.model=production?deepSeekModel(env):openAiModel(env);
    if (production) options.dailyLimit=Number(env.DREAM_AI_DAILY_LIMIT||100);
    if (production && env.DREAM_ART_ENABLED==='1') {
      options.mapEnabled=env.DREAM_MAP_ENABLED==='1';
      options.artists={free:cloudflareArtist(env),member:falArtist(env)};
      options.reviewerEmail=env.DREAM_GALLERY_REVIEWER?.trim().toLowerCase();
      options.artDailyLimit=Number(env.DREAM_ART_DAILY_LIMIT||0);
      if (ctx) options.waitUntil=task=>ctx.waitUntil(task);
    }
    return await makeHandler({service:createD1Service(db,options),billing:createD1Billing(db,options),
      origin,secure:origin.startsWith('https://'),local,production,google,thumbnail})(request,url.pathname.slice(5).split('/').filter(Boolean));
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
    ...(env.DREAM_MODE==='production'&&env.DREAM_ART_ENABLED==='1'?[
      [`UPDATE guest_art SET image_data=NULL,stored_bytes=0 WHERE image_data IS NOT NULL
        AND reading_id IN (SELECT id FROM interpretations WHERE expires_at<=?)`,time],
    ]:[]),
    ["UPDATE interpretations SET dream='',output=NULL,status=CASE WHEN status='processing' THEN 'failed' ELSE status END WHERE expires_at<=? AND (dream<>'' OR output IS NOT NULL)",time],
    ['DELETE FROM login_links WHERE expires_at<=?',time-day],
    ['DELETE FROM sessions WHERE expires_at<=?',time],
    ['DELETE FROM rate_windows WHERE window_start<=?',time-day],
    ...(env.DREAM_MODE==='production' ? [
      ['DELETE FROM interpretations WHERE expires_at IS NOT NULL AND created_at<=? AND (account_id IS NULL OR status=?)',time-90*day,'failed'],
      ["DELETE FROM support_requests WHERE type<>'refund' AND created_at<=?",time-30*day],
      [`DELETE FROM visitors WHERE created_at<=?
        AND NOT EXISTS (SELECT 1 FROM support_requests WHERE visitor_id=visitors.id)
        AND NOT EXISTS (SELECT 1 FROM sessions WHERE visitor_id=visitors.id)
        AND NOT EXISTS (SELECT 1 FROM login_links WHERE visitor_id=visitors.id)
        AND NOT EXISTS (SELECT 1 FROM interpretations WHERE visitor_id=visitors.id)`,time-90*day],
    ] : []),
  ]);
}
