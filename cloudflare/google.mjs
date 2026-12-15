import {assert} from '../backend/policy.mjs';

const encoder=new TextEncoder();
const encode=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes)))
  .replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
const hash=async value=>encode(await crypto.subtle.digest('SHA-256',encoder.encode(value)));
const bytes=text=>Uint8Array.from(atob(text.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
const decode=text=>JSON.parse(new TextDecoder().decode(bytes(text)));
const valid=condition=>assert(condition,400,'invalid_google_login','Google sign-in could not be verified.');
const algorithm={name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'};
const lifetimeSeconds=30*60;

export function googleProvider(env,origin,fetcher=fetch,now=Date.now) {
  const client=env.GOOGLE_CLIENT_ID;
  if (env.DREAM_GOOGLE_ENABLED!=='1' || !client || !env.GOOGLE_CLIENT_SECRET ||
      origin!=='https://dreaminterpretation.online') return null;
  const redirect=origin+'/api/auth/google/callback';
  const stateFor=(visitor,flow)=>hash('state:'+visitor+':'+flow);
  async function start(visitor) {
    const verifier=encode(crypto.getRandomValues(new Uint8Array(32)));
    const flow=now()+'.'+verifier;
    const url=new URL('https://accounts.google.com/o/oauth2/v2/auth');
    url.search=new URLSearchParams({
      client_id:client,redirect_uri:redirect,response_type:'code',scope:'openid email',
      prompt:'select_account',state:await stateFor(visitor,flow),nonce:await hash('nonce:'+flow),
      code_challenge:await hash(verifier),code_challenge_method:'S256',
    });
    return {flow,url:url.href};
  }

  async function finish(visitor,flow,params,consume) {
    assert(flow,400,'login_missing','Start sign-in again in this browser.');
    valid(/^\d{13}\.[\w-]{43}$/.test(flow));
    const [issued,verifier]=flow.split('.');
    const age=now()-Number(issued);
    assert(age<lifetimeSeconds*1000,400,'login_expired','Your sign-in request expired.');
    valid(age>=0);
    const state=await stateFor(visitor,flow);
    valid(params.getAll('state').length===1 && params.get('state')===state);
    valid(await consume(await hash('used:'+state),Number(issued)));
    if (params.get('error')==='access_denied') return null;
    const code=params.get('code');
    valid(!params.has('error') && params.getAll('code').length===1 && code && code.length<4096);
    const response=await fetcher('https://oauth2.googleapis.com/token',{
      method:'POST',redirect:'manual',signal:AbortSignal.timeout(10000),
      body:new URLSearchParams({client_id:client,client_secret:env.GOOGLE_CLIENT_SECRET,code,
        redirect_uri:redirect,grant_type:'authorization_code',code_verifier:verifier}),
    });
    assert(response.ok,502,'google_exchange_failed','Google sign-in could not be completed.');
    const {id_token:token}=await response.json();
    valid(typeof token==='string' && token.length<16384 && token.split('.').length===3);
    const [header,payload,signature]=token.split('.');
    const {alg,kid}=decode(header);
    valid(alg==='RS256' && typeof kid==='string' && kid);
    const jwks=await fetcher('https://www.googleapis.com/oauth2/v3/certs',{
      redirect:'manual',signal:AbortSignal.timeout(8000),
    });
    assert(jwks.ok,502,'google_keys_unavailable','Google sign-in is temporarily unavailable.');
    const key=(await jwks.json()).keys.find(k=>k.kid===kid && k.kty==='RSA' && k.use==='sig' && k.alg==='RS256');
    valid(key);
    const publicKey=await crypto.subtle.importKey('jwk',key,algorithm,false,['verify']);
    valid(await crypto.subtle.verify(algorithm,publicKey,bytes(signature),encoder.encode(header+'.'+payload)));
    const claims=decode(payload), time=now()/1000;
    valid(['accounts.google.com','https://accounts.google.com'].includes(claims.iss) &&
      claims.aud===client && (claims.azp===undefined || claims.azp===client) &&
      Number.isFinite(claims.exp) && claims.exp>time && Number.isFinite(claims.iat) &&
      claims.iat<=time+60 && claims.iat>=time-660 && claims.nonce===await hash('nonce:'+flow));
    valid(typeof claims.sub==='string' && claims.sub.length>0 && claims.sub.length<=255 &&
      claims.email_verified===true && typeof claims.email==='string');
    return {subject:claims.sub,email:claims.email};
  }
  return {start,finish,lifetimeSeconds};
}
