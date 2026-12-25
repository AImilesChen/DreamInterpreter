import {staffWorkspace} from '../backend/editorial.mjs';
import {eligibleForAnnualTrial} from './billing.mjs';
import {ApiError, agreementVersion, annualTrialDays, allowanceWindow, assert, characterLimit, cleanText, day,
  emailAddress, key, minute, plans} from '../backend/policy.mjs';
import {sampleInterpretation} from '../backend/fixtures.mjs';
import {journalTools,mood} from './journal.mjs';
import {createArt} from './art.mjs';
import {createDreamMap} from './dream-map.mjs';
import {lockedReading,openingLength} from './reading-preview.mjs';
import {createGallery} from './gallery.mjs';

const newId = () => crypto.randomUUID();
async function digest(value) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2,'0')).join('');
}
function secretToken() {
  return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
    .replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
}
function fictionalEmail(email) {
  return /@example\.(?:com|org|net|test)$/.test(email);
}
function accountId(identity) {
  assert(identity.account, 401, 'sign_in_required', 'Sign in to continue.');
  return identity.account.id;
}

export function createD1Service(db, {local = false, model = local ? sampleInterpretation : null,artists,artDailyLimit,waitUntil,
  sendLogin, stripe, google, production=false, rateKey, dailyLimit=100, staffEmails = new Set(), reviewerEmail, mapEnabled=true, now = Date.now} = {}) {
  const gallery=artists?createGallery(db,{now,reviewerEmail,production,mapEnabled,digest}):null;
  const map=gallery&&mapEnabled?createDreamMap(db,{now,waitUntil}):null;
  const art=artists?createArt(db,{artists,artDailyLimit,waitUntil,now,production}):null;
  async function identify(visitorId, token) {
    const old = /^[a-f0-9-]{36}$/.test(visitorId || '') && await db.one('SELECT id FROM visitors WHERE id=?', visitorId);
    const visitor = old?.id || newId();
    if (!old) await db.exec('INSERT INTO visitors VALUES (?,?)', visitor, now());
    const account = token && await db.one(
      'SELECT a.id,a.email FROM sessions s JOIN accounts a ON a.id=s.account_id WHERE s.digest=? AND s.visitor_id=? AND s.expires_at>?',
      await digest(token), visitor, now());
    return {visitor, account: account ? {...account, staff: staffEmails.has(account.email) || (local && account.email === 'staff@example.test')} : null};
  }

  async function requestLogin(identity, address) {
    const email = emailAddress(address);
    const localMail = local && !sendLogin;
    if (localMail) assert(fictionalEmail(email),400,'sample_email_required','Use an example.com or example.test address.');
    else assert(sendLogin,503,'email_unavailable','Sign-in email is currently unavailable.');
    const token = secretToken();
    const time = now();
    const expires = time + 15 * minute;
    const changed = await db.exec(`INSERT INTO login_links(digest,email,visitor_id,created_at,expires_at)
      SELECT ?,?,?,?,? WHERE (SELECT count(*) FROM login_links WHERE created_at>? AND (email=? OR visitor_id=?)) < 5`,
      await digest(token), email, identity.visitor, time, expires, time - 15 * minute, email, identity.visitor);
    assert(changed,429,'rate_limited','Too many sign-in requests. Try again later.');
    if (localMail) return {accepted:true,localToken:token};
    try { await sendLogin(email,token); }
    catch {
      await db.exec('UPDATE login_links SET expires_at=? WHERE digest=?',time,await digest(token));
      throw new ApiError(502,'email_delivery_failed','We could not send your sign-in link. Please try again later.');
    }
    return {accepted:true};
  }

  async function finishLogin(identity, token) {
    assert(typeof token === 'string' && /^[A-Za-z0-9_-]{43}$/.test(token),400,'invalid_login','This sign-in link is unavailable.');
    const time = now();
    const session = secretToken();
    const hash = await digest(session);
    const claim = await digest(token);
    const results = await db.batch([
      ['UPDATE login_links SET used_at=?,session_digest=? WHERE digest=? AND visitor_id=? AND used_at IS NULL AND expires_at>?',time,hash,claim,identity.visitor,time],
      ['INSERT OR IGNORE INTO accounts SELECT ?,email,? FROM login_links WHERE digest=? AND session_digest=?',newId(),time,claim,hash],
      ['DELETE FROM sessions WHERE (expires_at<=? OR visitor_id=?) AND EXISTS (SELECT 1 FROM login_links WHERE digest=? AND session_digest=?)',time,identity.visitor,claim,hash],
      ['INSERT INTO sessions SELECT ?,a.id,l.visitor_id,? FROM login_links l JOIN accounts a ON a.email=l.email WHERE l.digest=? AND l.session_digest=?',hash,time + day*7,claim,hash],
      [`UPDATE interpretations SET account_id=(SELECT account_id FROM sessions WHERE digest=?)
        WHERE visitor_id=? AND account_id IS NULL AND EXISTS (SELECT 1 FROM sessions WHERE digest=?)`,hash,identity.visitor,hash],
    ]);
    assert(results[0].meta.changes,400,'invalid_login','This sign-in link expired or was already used.');
    return session;
  }
  async function finishGoogle(identity,flow,params) {
    assert(google && !identity.account,400,'invalid_login','Please restart sign-in.');
    // This single-use marker expires with the existing daily rate window cleanup.
    const profile=await google.finish(identity.visitor,flow,params,(marker,issued)=>
      db.exec('INSERT OR IGNORE INTO rate_windows VALUES (?,?,1)','google:'+marker,issued));
    if (!profile) return null;
    const email=emailAddress(profile.email);
    const id='google-'+await digest('https://accounts.google.com:'+profile.subject);
    const time=now(), token=secretToken();
    // Never merge a different Google identity on the basis of an email match.
    // A conflicting email rolls back the whole transaction.
    await db.batch([
      ['INSERT INTO accounts(id,email,created_at) VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET email=excluded.email',id,email,time],
      ['DELETE FROM sessions WHERE visitor_id=?',identity.visitor],
      ['INSERT INTO sessions VALUES (?,?,?,?)',await digest(token),id,identity.visitor,time+7*day],
      // Claim the completed guest reading without turning it into a paid preview.
      ["UPDATE interpretations SET account_id=? WHERE visitor_id=? AND account_id IS NULL AND status IN ('processing','ready')",id,identity.visitor],
    ]);
    return token;
  }
  async function clearSession(token) {
    if (token) await db.exec('DELETE FROM sessions WHERE digest=?',await digest(token));
  }

  const planRow = identity => identity.account
    ? db.one('SELECT * FROM subscriptions WHERE account_id=?',identity.account.id)
    : null;
  function membershipView(plan) {
    return plan ? {plan:plan.plan,status:plan.status==='active' && plan.period_end<=now()?(plan.renews?'past_due':'ended'):plan.status,
      trialing:plan.plan==='annual' && plan.status==='active' && plan.anchor_at===plan.period_end && plan.period_end>now(),
      renews:!!plan.renews,periodEnd:plan.period_end,provider:plan.provider,billingVersion:plan.updated_at} : null;
  }
  function expireProcessing(time) {
    return ["UPDATE interpretations SET status='failed' WHERE status='processing' AND created_at<=?",time - 2 * minute];
  }
  function allowance(identity, time, plan) {
    const account = identity.account?.id || null;
    if (plan?.status === 'active' && plan.period_end > time) {
      const window = allowanceWindow(plan.anchor_at,time);
      return {unlimited:true,limit:null,resetsAt:null,key:'member:'+account+':'+window.start};
    }
    return {limit:1,resetsAt:null,key:'free:'+(account||identity.visitor)};
  }
  function quotaFilter(identity) {
    return {sql:"quota_key LIKE 'free:%' AND status IN ('processing','ready') AND (account_id=? OR visitor_id=?)",
        args:[identity.account?.id||null,identity.visitor]};
  }
  async function status(identity) {
    const time = now();
    await db.exec(...expireProcessing(time));
    const plan = await planRow(identity);
    const quota = allowance(identity,time,plan);
    const filter = quotaFilter(identity);
    const used = quota.unlimited ? 0 : (await db.one('SELECT count(*) AS n FROM interpretations WHERE '+filter.sql,...filter.args)).n;
    const images=art ? await art.balance(identity) : null;
    const previewEnabled=production && Boolean(stripe) && Boolean(identity.account) && quota.limit===1 && used>0;
    // An expired quota marker can block a new generation, but must never displace a readable preview.
    const preview=identity.account && await db.one(`SELECT id,status,
      (status='ready' AND output IS NOT NULL AND (expires_at IS NULL OR expires_at>?)) AS readable
      FROM interpretations WHERE quota_key LIKE 'preview:%' AND account_id=? AND status IN ('processing','ready')
      ORDER BY readable DESC,created_at DESC LIMIT 1`,time,identity.account.id);
    const previewAvailable=previewEnabled&&!preview;
    const trialAvailable=stripe && (!identity.account || await eligibleForAnnualTrial(db,identity.account.id));
    const offers=trialAvailable ? {...plans,annual:{...plans.annual,trialDays:annualTrialDays}} : plans;
    return {mode:local?'local':production?'production':'preview',account:identity.account,characterLimit,
      previewAvailable,previewPending:preview?.status==='processing',previewId:preview?.readable?preview.id:null,imageAllowance:images,canReviewArt:gallery?.canReview(identity)===true,portalAvailable:Boolean(stripe?.portalAvailable),
      galleryQueue:gallery?.canReview(identity)?await gallery.counts(identity):undefined,
      agreementVersion,currency:'USD',plans:offers,membership:membershipView(plan),
      allowance:quota.unlimited ? {unlimited:true,remaining:null,limit:null,resetsAt:null}
        : {remaining:Math.max(0,quota.limit-used),limit:quota.limit,resetsAt:quota.resetsAt},
      services:{...(map?{map:true}:{}),ai:Boolean(model),email:local||Boolean(sendLogin),stripe:Boolean(stripe),...(art?{art:true}:{}),...(google?{google:true}:{})}};
  }

  async function find(identity,id,byKey = false) {
    const clause = byKey ? 'client_key=? AND visitor_id=?' : 'id=?';
    const values = byKey ? [key(id),identity.visitor] : [key(id)];
    const job = await db.one(`SELECT * FROM interpretations WHERE ${clause}
      AND (account_id=? OR (account_id IS NULL AND visitor_id=?))
      AND (expires_at IS NULL OR expires_at>?)`,...values,identity.account?.id||null,identity.visitor,now());
    assert(job,404,'result_unavailable','This interpretation is unavailable.');
    return job;
  }
  function resultView(row) {
    const locked=row.quota_key.startsWith('preview:');
    const data=row.output?JSON.parse(row.output):null;
    if(data)delete data._art;
    // Never serialize the paid sections, even on request recovery or retries.
    const result=locked && data?lockedReading(data):data;
    let reason;
    if(row.status==='failed'){
      const failure=row.usage?JSON.parse(row.usage)?.failure:null;
      if(['model_invalid','model_incomplete','SyntaxError'].includes(failure))reason='report_incomplete';
      else if(!failure||['TimeoutError','AbortError','provider_http_504'].includes(failure))reason='timed_out';
      else reason='temporarily_unavailable';
    }
    return {id:row.id,status:row.status,createdAt:row.created_at,expiresAt:row.expires_at,result,locked,signInRequired:false,
      savedId:row.saved_entry_id,model:row.model,canRetry:row.status==='failed',reason};
  }
  async function interpret(identity,payload) {
    const dream = cleanText(payload.dream,characterLimit,'Enter a dream within the character limit.');
    const request = key(payload.requestKey);
    const entry = payload.entryId ? key(payload.entryId) : null;
    const account = identity.account?.id || null;
    assert(model,503,'ai_unavailable','Dream interpretation is currently unavailable.');
    if (production) {
      assert(payload.consent===true,400,'consent_required','Review AI processing before submitting your dream.');
      // An older open tab can outlive the signed-in session that supplied its consent.
      if (payload.consentAccount !== undefined) {
        assert(payload.consentAccount===account,409,'consent_account_changed',
          'Your sign-in changed. Refresh this page and check your account before sending your dream.');
      }
      assert(Number.isSafeInteger(dailyLimit) && dailyLimit>0,503,'ai_unavailable','Dream interpretation is currently unavailable.');
    }
    if (entry) {
      const source=await getEntry(identity,entry);
      if (production) assert(source.description===dream,409,'entry_changed','This dream has changed. Reopen the journal entry to interpret it.');
    }
    const time = now();
    const quota = allowance(identity,time,await planRow(identity));
    if(production && payload.preview===true){
      // A stale preview form must never consume a paid credit after checkout in another tab.
      assert(stripe && quota.limit===1,409,'preview_changed','Your reading options have changed. Refresh before submitting again.');
    }
    const preview=production && payload.preview===true;
    // A per-reading choice is separate from AI consent and the journal-wide preference.
    const retention=production && account && !entry && payload.consentAccount===account
      && typeof payload.keepReading==='boolean' ? payload.keepReading : undefined;
    const filter = quotaFilter(identity);
    if(preview){
      accountId(identity);
      assert(!entry,400,'preview_unavailable','Start a preview from the interpreter.');
      quota.key='preview:'+account;
      filter.sql="quota_key=? AND status IN ('processing','ready')";
      filter.args=[quota.key];
    }
    const readingQuota = quota.unlimited ? '1' : `(SELECT count(*) FROM interpretations WHERE ${filter.sql})<?`;
    const quotaArgs = quota.unlimited ? [] : [...filter.args,quota.limit];
    const id = newId();
    const today = Math.floor(time/day)*day;
    // Limit new anonymous model calls across fresh cookies on one network.
    // Count only successful reservations, in the same transaction as the quota check.
    const guestWindow=production && !account && rateKey
      ? ['guest:'+rateKey,Math.floor(time/(60*minute))*60*minute] : null;
    const withinBudget = production ? 'AND (SELECT count(*) FROM interpretations WHERE created_at>=?)<?' : '';
    const reservation = await db.batch([
      expireProcessing(time),
      [`INSERT OR IGNORE INTO interpretations(id,client_key,visitor_id,account_id,source_entry_id,quota_key,status,dream,created_at,expires_at)
       SELECT ?,?,?,?,?,?,'processing',?,?,? WHERE ${readingQuota}
       AND (SELECT count(*) FROM interpretations WHERE visitor_id=? AND created_at>?)<6 ${withinBudget}
       ${guestWindow?'AND NOT EXISTS (SELECT 1 FROM rate_windows WHERE key=? AND window_start=? AND count>=3)':''}
       ${preview?"AND EXISTS (SELECT 1 FROM interpretations WHERE quota_key LIKE 'free:%' AND status='ready' AND (account_id=? OR visitor_id=?))":''}
       AND (? IS NULL OR EXISTS (SELECT 1 FROM journal WHERE id=? AND account_id=?))
       AND (? = 0 OR EXISTS (SELECT 1 FROM subscriptions WHERE account_id=? AND status='active' AND period_end>?))`,
       id,request,identity.visitor,account,entry,quota.key,dream,time,time+day,...quotaArgs,
       identity.visitor,time-minute,...(production?[today,dailyLimit]:[]),...(guestWindow||[]),
       ...(preview?[account,identity.visitor]:[]),entry,entry,account,Number(Boolean(quota.unlimited)),account,time],
      ...(guestWindow?[[`INSERT INTO rate_windows(key,window_start,count)
        SELECT ?,?,1 WHERE EXISTS (SELECT 1 FROM interpretations WHERE id=?)
        ON CONFLICT(key,window_start) DO UPDATE SET count=count+1`,...guestWindow,id]]:[]),
    ]);
    if (!reservation[1].meta.changes) {
      const duplicate = await db.one('SELECT id FROM interpretations WHERE visitor_id=? AND client_key=?',identity.visitor,request);
      if (duplicate) {
        const previous = await find(identity,duplicate.id);
        assert(previous.dream===dream && previous.source_entry_id===entry,409,'idempotency_conflict','This request identifier has already been used.');
        return resultView(previous);
      }
      if (entry) await getEntry(identity,entry);
      const attempts = await db.one('SELECT count(*) AS n FROM interpretations WHERE visitor_id=? AND created_at>?',identity.visitor,time-minute);
      assert(attempts.n<6,429,'rate_limited','Too many interpretation requests. Try again later.');
      if (production) {
        const total=await db.one('SELECT count(*) AS n FROM interpretations WHERE created_at>=?',today);
        assert(total.n<dailyLimit,429,'daily_limit','Today’s AI readings are fully booked. Please try again after midnight UTC.');
      }
      if(production && !account)throw new ApiError(401,'sign_in_required','Sign in for another reading.');
      if(quota.unlimited)throw new ApiError(409,'membership_changed','Your membership changed. Refresh to check your reading options.');
      throw new ApiError(409,'free_used','No interpretations are available.');
    }
    let output;
    try {output = await model(dream,{preview:Boolean(preview)});}
    catch (error) {
      // Keep only a bounded failure category for operations, never an exception or response body.
      const failure = error instanceof ApiError && /^(provider_http_[1-5]\d\d|model_(invalid|incomplete|unavailable))$/.test(error.code)
        ? error.code : ['TimeoutError','AbortError','SyntaxError','TypeError','ReferenceError'].includes(error?.name) ? error.name : 'unknown';
      const field=failure==='model_invalid' && ['json','title','summary','chapters','heading','reading','connection','symbols',
        'language','meaning','evidence','recent','situations','needs','clues','overlooked','answers',
        'emotion','perspectives','life','takeaway','questions','total'].includes(error.reportField)?error.reportField:undefined;
      await db.exec("UPDATE interpretations SET status='failed',usage=? WHERE id=? AND status='processing'",JSON.stringify({failure,field}),id);
      return resultView(await db.one('SELECT * FROM interpretations WHERE id=?',id));
    }
    await db.batch([
      expireProcessing(now()),
      [`UPDATE interpretations SET status='ready',output=?,model=?,usage=?,
        expires_at=CASE WHEN ?=1 THEN NULL ELSE expires_at END WHERE id=? AND status='processing'`,
        JSON.stringify(output.result),output.model,output.usage?JSON.stringify(output.usage):null,Number(preview && retention===true),id],
      [`UPDATE interpretations SET saved_entry_id=?,expires_at=NULL WHERE id=? AND status='ready'
        AND EXISTS (SELECT 1 FROM journal WHERE id=? AND account_id=?)`,entry,id,entry,account],
      ...(!entry && !preview && account && retention!==false ? autoSaveStatements(id,account,false,retention===true) : []),
    ]);
    const result = await db.one('SELECT * FROM interpretations WHERE id=?',id);
    return resultView(result);
  }

  // Save alongside the final reading, only for users who opted in before submission or unlock.
  function autoSaveStatements(id,owner,unlock=false,keep=false) {
    return [
      [`INSERT OR IGNORE INTO journal(id,account_id,title,description,updated_at)
        SELECT i.id,i.account_id,substr(coalesce(json_extract(i.output,'$.title'),''),1,120),i.dream,i.created_at
        FROM interpretations i LEFT JOIN journal_preferences p ON p.account_id=i.account_id
        WHERE i.id=? AND i.account_id=? AND i.status='ready' AND i.output IS NOT NULL
        AND i.source_entry_id IS NULL AND i.saved_entry_id IS NULL AND i.dream<>''
        AND (i.quota_key LIKE 'free:%' OR i.quota_key LIKE 'member:%')
        AND (?=1 OR (?=1 AND i.expires_at IS NULL)
          OR (p.account_id IS NOT NULL AND (?=1 OR p.enabled_at<=i.created_at)))`,id,owner,Number(keep),Number(unlock),Number(unlock)],
      [`UPDATE interpretations SET saved_entry_id=id,expires_at=NULL
        WHERE id=? AND account_id=? AND saved_entry_id IS NULL AND status='ready' AND quota_key NOT LIKE 'preview:%'
        AND EXISTS (SELECT 1 FROM journal WHERE id=? AND account_id=?)`,id,owner,id,owner],
    ];
  }

  function journalView(row) {
    return {id:row.id,title:row.title,date:row.dream_date,description:row.description,updatedAt:row.updated_at,
      mood:row.mood||'',favorite:!!row.favorite,recordedAt:row.recorded_at||row.updated_at,artId:row.artId||null,
      latestInterpretationId:row.latest||null,interpretations:row.interpretations||0};
  }
  async function getEntry(identity,id) {
    const owner=accountId(identity);
    const row=await db.one(`SELECT j.*,m.mood,m.favorite,m.recorded_at FROM journal j
      LEFT JOIN journal_attributes m ON m.entry_id=j.id WHERE j.id=? AND j.account_id=?`,key(id),owner);
    assert(row,404,'entry_unavailable','This dream is unavailable.');
    const history=await db.all(`SELECT id,created_at AS createdAt FROM interpretations
      WHERE account_id=? AND saved_entry_id=? AND status='ready' AND output IS NOT NULL
      ORDER BY created_at DESC,id DESC`,owner,id);
    return {...journalView(row),latestInterpretationId:history[0]?.id||null,interpretations:history.length,history};
  }
  async function reflections(identity,id,method,body) {
    const owner=accountId(identity);
    const entry=key(id);
    assert(await db.one('SELECT id FROM journal WHERE id=? AND account_id=?',entry,owner),404,'entry_unavailable','This dream is unavailable.');
    if(method!=='GET'){
      const noteId=key(body.id);
      const time=now();
      const access='EXISTS (SELECT 1 FROM journal WHERE id=? AND account_id=?)';
      if(method==='POST'){
        const text=cleanText(body.text,2000,'Write a reflection of up to 2,000 characters.');
        const added=await db.exec(`INSERT OR IGNORE INTO journal_reflections(id,entry_id,body,created_at,updated_at)
          SELECT ?,?,?,?,? WHERE ${access} AND (SELECT count(*) FROM journal_reflections WHERE entry_id=?)<100`,
          noteId,entry,text,time,time,entry,owner,entry);
        if(!added)assert(await db.one('SELECT id FROM journal_reflections WHERE entry_id=? AND id=? AND body=?',entry,noteId,text),
          409,'reflection_limit','Check your journal. Each dream can have up to 100 reflections.');
      }else{
        assert(Number.isSafeInteger(body.version),400,'missing_version','Refresh your reflections first.');
        const where=' WHERE entry_id=? AND id=? AND updated_at=? AND '+access;
        const params=[entry,noteId,body.version,entry,owner];
        const changed=method==='DELETE'
          ? await db.exec('DELETE FROM journal_reflections'+where,...params)
          : await db.exec('UPDATE journal_reflections SET body=?,updated_at=max(?,updated_at+1)'+where,
            cleanText(body.text,2000,'Write a reflection of up to 2,000 characters.'),time,...params);
        assert(changed,409,'reflection_changed','This reflection changed. Reload the page to see the latest version.');
      }
    }
    const items=await db.all(`SELECT r.id,r.body AS text,r.created_at AS createdAt,r.updated_at AS version
      FROM journal_reflections r JOIN journal j ON r.entry_id=j.id WHERE r.entry_id=? AND j.account_id=?
      ORDER BY r.created_at DESC,r.id DESC`,entry,owner);
    return {items};
  }
  async function entries(identity) {
    return (await db.all(`SELECT j.*,m.mood,m.favorite,m.recorded_at,count(i.id) AS interpretations,
      (SELECT a.id FROM dream_art a WHERE a.entry_id=j.id AND a.account_id=j.account_id AND a.status='ready' ORDER BY a.created_at DESC LIMIT 1) AS artId
      FROM journal j LEFT JOIN journal_attributes m ON m.entry_id=j.id
      LEFT JOIN interpretations i ON i.account_id=j.account_id AND i.saved_entry_id=j.id AND i.status='ready'
      WHERE j.account_id=? GROUP BY j.id ORDER BY COALESCE(NULLIF(j.dream_date,''),date(coalesce(m.recorded_at,j.updated_at)/1000,'unixepoch')) DESC,
      j.updated_at DESC,j.id DESC`,accountId(identity))).map(journalView);
  }
  async function writeEntry(identity,id,body) {
    const owner = accountId(identity);
    if (body.expectedOwner!==undefined) assert(body.expectedOwner===owner,409,'account_changed','The signed-in account changed. Reload before saving.');
    const feeling=body.mood===undefined?null:mood(body.mood);
    const title = cleanText(body.title??'',120,'Use a shorter title.',true);
    const text = cleanText(body.description,characterLimit,'Enter a dream within the character limit.');
    const date = cleanText(body.date??'',10,'Use a valid date.',true);
    if (date) assert(/^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) &&
      new Date(date).toISOString().slice(0,10)===date,400,'invalid_date','Use a valid date.');
    if (id) {
      const version=body.updatedAt??null;
      const [,updated]=await db.batch([
        [`INSERT INTO journal_attributes(entry_id,mood,recorded_at)
          SELECT id,coalesce(?,''),updated_at FROM journal WHERE id=? AND account_id=? AND (? IS NULL OR updated_at=?)
          ON CONFLICT(entry_id) DO UPDATE SET mood=coalesce(?,journal_attributes.mood)`,feeling,key(id),owner,version,version,feeling],
        [`UPDATE journal SET title=?,dream_date=?,description=?,updated_at=max(?,updated_at+1)
          WHERE id=? AND account_id=? AND (? IS NULL OR updated_at=?)`,title,date,text,now(),id,owner,version,version],
      ]);
      if (!updated.meta.changes) {
        await getEntry(identity,id);
        throw new ApiError(409,'entry_changed','Another tab changed this dream. Copy your edits before reloading.');
      }
    } else {
      id = body.requestKey ? await digest(owner+':journal:'+key(body.requestKey)) : newId();
      const timestamp=now();
      const [inserted]=await db.batch([
        ['INSERT OR IGNORE INTO journal(id,account_id,title,dream_date,description,updated_at) VALUES (?,?,?,?,?,?)',id,owner,title,date,text,timestamp],
        [`INSERT OR IGNORE INTO journal_attributes(entry_id,mood,recorded_at)
          SELECT id,?,updated_at FROM journal WHERE id=? AND account_id=? AND updated_at=? AND description=? AND title=? AND dream_date=?`,
          feeling??'',id,owner,timestamp,text,title,date],
      ]);
      if (!inserted.meta.changes) {
        const prior=await getEntry(identity,id);
        assert(prior.title===title && prior.description===text && prior.date===date && prior.mood===(feeling??''),409,'entry_changed','Check your journal before saving again.');
        return prior;
      }
    }
    return getEntry(identity,id);
  }
  async function recentReadings(identity) {
    const owner=accountId(identity);
    const rows=await db.all(`SELECT id,created_at,expires_at,saved_entry_id,quota_key,json_extract(output,'$.title') AS title
      FROM interpretations WHERE account_id=? AND status='ready' AND output IS NOT NULL
      AND (expires_at IS NULL OR expires_at>?) ORDER BY created_at DESC LIMIT 12`,owner,now());
    return rows.map(r=>({id:r.id,title:r.title,createdAt:r.created_at,expiresAt:r.expires_at,
      savedId:r.saved_entry_id,locked:r.quota_key.startsWith('preview:')}));
  }
  // Only the signed-in dashboard needs excerpts. Keep the lightweight history
  // feed and public pages free of dream text, and fetch image bytes separately.
  async function accountReadings(identity,before=null) {
    const owner=accountId(identity),time=now(),size=6;
    const cursor=before===null?[]:[key(before),owner];
    const image=art?`CASE WHEN i.saved_entry_id IS NOT NULL THEN
      (SELECT a.id FROM dream_art a WHERE a.entry_id=i.saved_entry_id AND a.account_id=i.account_id
        AND a.status='ready' AND a.image_data IS NOT NULL ORDER BY a.created_at DESC,a.id DESC LIMIT 1)
      ELSE (SELECT g.id FROM guest_art g WHERE g.reading_id=i.id AND g.status='ready' AND g.image_data IS NOT NULL
        ORDER BY g.created_at DESC,g.id DESC LIMIT 1) END`:'NULL';
    const rows=await db.all(`SELECT i.id,i.created_at,i.expires_at,i.saved_entry_id,i.quota_key LIKE 'preview:%' AS locked,
      json_extract(i.output,'$.title') AS title,substr(i.dream,1,161) AS snippet,${image} AS artwork
      FROM interpretations i WHERE i.account_id=? AND i.status='ready' AND i.output IS NOT NULL
      AND (i.expires_at IS NULL OR i.expires_at>?)
      ${cursor.length?`AND (i.quota_key LIKE 'preview:%',i.created_at,i.id) <
        (SELECT quota_key LIKE 'preview:%',created_at,id FROM interpretations WHERE id=? AND account_id=?)`:''}
      ORDER BY locked DESC,i.created_at DESC,i.id DESC LIMIT ?`,owner,time,...cursor,size+1);
    const items=rows.slice(0,size).map(r=>{
      const chars=Array.from(r.snippet);
      return {id:r.id,createdAt:r.created_at,expiresAt:r.expires_at,title:r.title,
        excerpt:chars.slice(0,160).join('').trim()+(chars.length>160?'…':''),
        savedId:r.saved_entry_id,locked:!!r.locked,artId:r.artwork};
    });
    return {owner,items,next:rows.length>size?items.at(-1).id:null};
  }
  async function keepPreview(identity,id) {
    const owner=accountId(identity);
    const changed=await db.exec(`UPDATE interpretations SET expires_at=NULL
      WHERE id=? AND account_id=? AND quota_key LIKE 'preview:%' AND status='ready'
      AND output IS NOT NULL AND dream<>'' AND (expires_at IS NULL OR expires_at>?)`,key(id),owner,now());
    assert(changed,404,'result_unavailable','This preview is unavailable.');
    return {kept:true};
  }
  async function deleteReading(identity,id) {
    const owner=identity.account?.id ?? null;
    const row=await find(identity,id);
    assert(row.account_id===owner && !row.saved_entry_id && row.status==='ready',409,'saved_reading','Manage saved dreams in your journal.');
    // Keep a blank quota record, never restore the preview by deleting its text.
    const time=now();
    const cleared=await db.batch([
      [`UPDATE interpretations SET dream='',output=NULL,expires_at=? WHERE id=? AND (account_id=? OR (account_id IS NULL AND visitor_id=? AND ? IS NULL)) AND saved_entry_id IS NULL
        AND status='ready' AND (expires_at IS NULL OR expires_at>?) AND NOT EXISTS (SELECT 1 FROM interpretations WHERE client_key LIKE ? AND status='processing')`,
        time,id,owner,identity.visitor,owner,time,'finish:'+id+':%'],
      [`DELETE FROM guest_art WHERE reading_id=? AND EXISTS (SELECT 1 FROM interpretations WHERE id=? AND account_id IS ? AND output IS NULL)`,id,id,owner],
    ]);
    assert(cleared[0].meta.changes,409,'busy','Please refresh and try again when the reading is ready.');
  }
  // Expansion and checkout share a per-reading reservation. A failed automatic
  // attempt requires a deliberate retry, even after a reload or language change.
  async function expandPreview(identity,id,body={}){
    const owner=accountId(identity),time=now();
    await db.exec(...expireProcessing(time));
    const row=await find(identity,id);
    assert(row.account_id===owner && row.status==='ready' && row.output,409,'result_pending','Your preview is not ready.');
    const opening=JSON.parse(row.output);
    if(!row.quota_key.startsWith('preview:') || opening.stage!=='opening')return {expanded:true};
    assert(body.consent===true && body.consentAccount===owner,400,'consent_required','Confirm AI processing before completing this reading.');
    assert(model,503,'ai_unavailable','AI readings are temporarily unavailable.');
    const ticket=newId(),prefix='finish:'+id+':',today=Math.floor(time/day)*day;
    // Failed tickets are eventually purged. Keep the attempt on the source
    // reading so even an old retained preview cannot auto-run again.
    const [reserved]=await db.batch([[`INSERT INTO interpretations(id,client_key,visitor_id,account_id,quota_key,status,dream,created_at,expires_at)
      SELECT ?,?,?,?,?,'processing','',?,? WHERE EXISTS(SELECT 1 FROM interpretations
        WHERE id=? AND account_id=? AND quota_key LIKE 'preview:%' AND status='ready'
        AND json_extract(output,'$.stage')='opening' AND (expires_at IS NULL OR expires_at>?)
        AND (?=0 OR json_extract(usage,'$.expansionAttempted') IS NULL))
      AND NOT EXISTS(SELECT 1 FROM interpretations WHERE account_id=? AND client_key LIKE ? AND status='processing')
      AND (?=0 OR NOT EXISTS(SELECT 1 FROM interpretations
        WHERE account_id=? AND client_key LIKE ? AND quota_key=?))
      AND (SELECT count(*) FROM interpretations WHERE created_at>=?)<?
      AND (SELECT count(*) FROM interpretations WHERE account_id=? AND client_key LIKE ? AND created_at>?)<3`,
      ticket,prefix+ticket,identity.visitor,owner,'expand:'+owner,time,time+day,id,owner,time,Number(body.automatic===true),
      owner,prefix+'%',Number(body.automatic===true),owner,prefix+'%','expand:'+owner,
      today,dailyLimit,owner,prefix+'%',time-minute],
      [`UPDATE interpretations SET usage=json_set(coalesce(usage,'{}'),'$.expansionAttempted',1)
        WHERE id=? AND account_id=? AND EXISTS(SELECT 1 FROM interpretations WHERE id=? AND status='processing')`,id,owner,ticket]
    ]);
    assert(reserved.meta.changes,409,'expansion_unavailable','Check your preview again shortly.');
    try{
      const full=await model(row.dream,{opening});
      const report=full.result;
      assert(report.summary===opening.summary && report.symbols===opening.symbols &&
        !report.stage && (report.version===3?report.situations?.length && report.clues?.length:
          report.version===2 && report.chapters?.length),502,'model_invalid','Incomplete report.');
      // Validate the public projection before replacing the existing opening.
      report.openingLength=openingLength(opening);
      lockedReading(report);
      const end=now();
      const [changed]=await db.batch([
        [`UPDATE interpretations SET output=?,model=?,usage=? WHERE id=? AND account_id=?
          AND status='ready' AND quota_key LIKE 'preview:%' AND (expires_at IS NULL OR expires_at>?)
          AND json_extract(output,'$.stage')='opening'
          AND EXISTS(SELECT 1 FROM interpretations WHERE id=? AND status='processing')`,
          JSON.stringify(report),full.model,JSON.stringify({opening:row.usage?JSON.parse(row.usage):null,completion:full.usage}),
          id,owner,end,ticket],
        ["UPDATE interpretations SET status='ready',expires_at=? WHERE id=? AND status='processing'",end,ticket],
      ]);
      assert(changed.meta.changes,409,'preview_changed','Refresh to check your preview.');
      return {expanded:true};
    }catch{
      await db.exec("UPDATE interpretations SET status='failed' WHERE id=? AND status='processing'",ticket);
      throw new ApiError(503,'expansion_failed','Could not extend the preview. Your original preview is still available.');
    }
  }
  async function unlock(identity,id,body={}) {
    const owner=accountId(identity);
    const time=now();
    await db.exec(...expireProcessing(time));
    const row=await find(identity,id);
    if(!row.quota_key.startsWith('preview:'))return resultView(row);
    const quota=allowance(identity,time,await planRow(identity));
    assert(quota.unlimited,402,'subscription_required','An active membership is required to finish this reading.');
    assert(row.status==='ready' && row.output && row.account_id===owner,409,'result_pending','Your preview is not ready.');
    const opening=JSON.parse(row.output);
    const staged=opening.stage==='opening';
    if(staged){
      assert(model,503,'ai_unavailable','AI readings are temporarily unavailable.');
      assert(body.consent===true && body.consentAccount===owner,400,'consent_required','Confirm AI processing before completing this reading.');
    }
    // Reserve completion without changing the original preview. Only one
    // continuation can run, including simultaneous Stripe returns from two tabs.
    const ticket=newId(),prefix='finish:'+id+':',today=Math.floor(time/day)*day;
    const reserved=await db.exec(`INSERT INTO interpretations(id,client_key,visitor_id,account_id,quota_key,status,dream,created_at,expires_at)
      SELECT ?,?,?,?,?,'processing','',?,? WHERE EXISTS(SELECT 1 FROM interpretations WHERE id=? AND account_id=?
      AND quota_key LIKE 'preview:%' AND status='ready' AND (expires_at IS NULL OR expires_at>?)
      AND (?=0 OR json_extract(output,'$.stage')='opening'))
      AND NOT EXISTS(SELECT 1 FROM interpretations WHERE account_id=? AND client_key LIKE ? AND status='processing')
      AND EXISTS(SELECT 1 FROM subscriptions WHERE account_id=? AND status='active' AND period_end>?)
      AND (?=0 OR ((SELECT count(*) FROM interpretations WHERE created_at>=?)<? AND
        (SELECT count(*) FROM interpretations WHERE account_id=? AND client_key LIKE ? AND created_at>?)<3))`,
      ticket,prefix+ticket,identity.visitor,owner,quota.key,time,time+day,id,owner,time,Number(staged),owner,prefix+'%',owner,time,
      Number(staged),today,dailyLimit,owner,prefix+'%',time-minute);
    if(!reserved){
      const current=resultView(await find(identity,id));
      if(!current.locked)return current;
      throw new ApiError(409,'unlock_unavailable','Check whether your reading is already being completed or the service is at capacity. Try again later.');
    }
    try {
      const full=staged?await model(row.dream,{opening}):null;
      if(staged){
        const report=full?.result;
        const complete=report?.version===3 ? report.situations?.length && report.clues?.length
          : report?.version===2 && report.chapters?.length;
        assert(complete,502,'model_invalid','Incomplete report.');
      }
      const end=now();
      // Swap the reservation for the completed reading and preserve an expired,
      // content-free preview marker, even if the membership subsequently ends.
      const updates=await db.batch([
        [`UPDATE interpretations SET quota_key=?,output=?,model=?,usage=? WHERE id=? AND account_id=? AND status='ready'
          AND (expires_at IS NULL OR expires_at>?) AND quota_key LIKE 'preview:%'
          AND EXISTS(SELECT 1 FROM interpretations WHERE id=? AND status='processing')
          AND EXISTS(SELECT 1 FROM subscriptions WHERE account_id=? AND status='active' AND period_end>?)`,
          quota.key,full?JSON.stringify(full.result):row.output,full?.model??row.model,
          full?JSON.stringify({opening:row.usage?JSON.parse(row.usage):null,completion:full.usage}):row.usage,
          id,owner,end,ticket,owner,end],
        [`UPDATE interpretations SET quota_key=?,status='ready',expires_at=? WHERE id=? AND status='processing' AND EXISTS
          (SELECT 1 FROM interpretations WHERE id=? AND account_id=? AND quota_key=? AND status='ready')`,
          row.quota_key,end,ticket,id,owner,quota.key],
        ...autoSaveStatements(id,owner,true),
      ]);
      assert(updates[0].meta.changes,409,'unlock_changed','Refresh to check your reading.');
    }catch(error){
      await db.exec("UPDATE interpretations SET status='failed' WHERE id=? AND status='processing'",ticket);
      throw new ApiError(503,'completion_failed','Your full reading could not be completed. No credit was used. Check your preview and retry.');
    }
    return resultView(await find(identity,id));
  }
  async function saveResult(identity,id) {
    const owner = accountId(identity);
    const job = await find(identity,id);
    assert(job.status==='ready' && job.output,409,'result_pending','The interpretation is still processing.');
    assert(!job.quota_key.startsWith('preview:'),402,'subscription_required','Unlock the full reading before saving.');
    if (job.saved_entry_id) return getEntry(identity,job.saved_entry_id);
    if(art)assert((await art.temporary(identity,id))?.status!=='processing',409,'art_busy','Wait for the illustration to finish before saving.');
    await db.batch([
      [`INSERT OR IGNORE INTO journal(id,account_id,title,dream_date,description,updated_at)
        SELECT id,?,substr(coalesce(json_extract(output,'$.title'),''),1,120),'',dream,created_at FROM interpretations WHERE id=? AND (account_id=? OR (account_id IS NULL AND visitor_id=?))
        AND status='ready' AND output IS NOT NULL AND (expires_at IS NULL OR expires_at>?) AND saved_entry_id IS NULL`,
        owner,id,owner,identity.visitor,now()],
      [`UPDATE interpretations SET account_id=?,saved_entry_id=id,expires_at=NULL
        WHERE id=? AND saved_entry_id IS NULL AND (account_id=? OR (account_id IS NULL AND visitor_id=?))
        AND EXISTS (SELECT 1 FROM journal WHERE journal.id=interpretations.id AND account_id=?)`,
        owner,id,owner,identity.visitor,owner],
    ]);
    return getEntry(identity,id);
  }
  async function deleteEntry(identity,id) {
    const owner = accountId(identity);
    key(id);
    const result = await db.batch([
      [`UPDATE interpretations SET saved_entry_id=NULL,source_entry_id=NULL,dream='',output=NULL,expires_at=?,
        status=CASE WHEN status='processing' THEN 'failed' ELSE status END
        WHERE (saved_entry_id=? OR source_entry_id=?) AND account_id=?
        AND EXISTS (SELECT 1 FROM journal WHERE id=? AND account_id=?)`,now(),id,id,owner,id,owner],
      ['DELETE FROM journal WHERE id=? AND account_id=?',id,owner],
    ]);
    assert(result[1].meta.changes,404,'entry_unavailable','This dream is unavailable.');
  }

  async function support(identity,payload) {
    const type = payload.type;
    assert(['Account or billing','Privacy request','Something else','refund'].includes(type),400,'invalid_input','Choose a request type.');
    const email = identity.account?.email || emailAddress(payload.email);
    if (local) assert(fictionalEmail(email),400,'sample_email_required','Use an example.com or example.test address.');
    const message = cleanText(payload.message,2000,'Enter your message.');
    const owner = type==='refund'?accountId(identity):identity.account?.id||null;
    const id = newId();
    const time = now();
    if (type==='refund') {
      const order = await db.one("SELECT id FROM orders WHERE id=? AND account_id=? AND status='paid' AND amount>0",message,owner);
      assert(order,404,'order_unavailable','This order is unavailable.');
    }
    const inserted = await db.exec(`INSERT INTO support_requests SELECT ?,?,?,?,?,?,?
      WHERE (SELECT count(*) FROM support_requests WHERE visitor_id=? AND created_at>?)<5
      AND (? <> 'refund' OR NOT EXISTS (SELECT 1 FROM support_requests WHERE account_id=? AND type='refund' AND message=?))`,
      id,owner,identity.visitor,type,email,message,time,identity.visitor,time-15*minute,type,owner,message);
    if (inserted) return {id};
    if (type==='refund') {
      const duplicate = await db.one("SELECT id FROM support_requests WHERE account_id=? AND type='refund' AND message=?",owner,message);
      if (duplicate) return {id:duplicate.id};
    }
    assert(false,429,'rate_limited','Try again later.');
  }
  async function staffReview(identity,payload) {
    const owner = accountId(identity);
    assert(identity.account.staff,403,'staff_required','This workspace requires staff access.');
    const {scope,action} = payload;
    assert(['moderation','lexicon','seo','members'].includes(scope) && ['review','confirm','draft'].includes(action),
      400,'invalid_review','This action is unavailable.');
    await db.exec('INSERT INTO staff_actions VALUES (?,?,?,?,?)',newId(),owner,scope,action,now());
    return {recorded:true};
  }

  return {journalTools:journalTools(db,accountId,now),art,gallery,map,workspace:staffWorkspace({all:db.all,execute:db.exec,now}),identify,requestLogin,finishLogin,finishGoogle,clearSession,status,interpret,unlock,saveResult,recentReadings,accountReadings,deleteReading,reflections,entries,getEntry,writeEntry,deleteEntry,support,staffReview,
    keepPreview,expandPreview,
    async getResult(identity,id) {
      await db.exec(...expireProcessing(now()));
      const row=await find(identity,id);
      const result=resultView(row);
      if(art&&!result.locked&&!result.savedId)result.temporaryArt=await art.temporary(identity,id);
      if(row.status==='ready' && (row.account_id || production)){
        // Map posts from a locked preview belong to its private journal copy.
        // Resolve it for this owner even after the reading has been unlocked.
        if(map && row.account_id){
          const copyId=await digest(row.account_id+':journal:'+row.id);
          const copy=await db.one('SELECT id FROM journal WHERE id=? AND account_id=?',copyId,row.account_id);
          if(copy)result.mapEntryId=copy.id;
        }
        result.originalDream=row.dream;
        result.title=result.result?.title||JSON.parse(row.output)?.title;
        result.needsCompletion=result.locked && JSON.parse(row.output)?.stage==='opening';
        if(result.needsCompletion && row.account_id){
          const attempt=await db.one(`SELECT status FROM interpretations WHERE account_id=? AND client_key LIKE ?
            AND (status='processing' OR quota_key=?) ORDER BY status='processing' DESC,created_at DESC LIMIT 1`,
            row.account_id,'finish:'+row.id+':%','expand:'+row.account_id);
          if(attempt || JSON.parse(row.usage||'{}')?.expansionAttempted)result.expansionState=attempt?.status==='processing'?'pending':'retry';
        }
      }
      return result;
    },
    async getRequestResult(identity,id) {await db.exec(...expireProcessing(now())); return resultView(await find(identity,id,true));}};
}
