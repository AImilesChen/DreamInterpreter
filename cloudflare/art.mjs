import {assert,key,day,minute,allowanceWindow,monthlyImageAllowance} from '../backend/policy.mjs';
import {artModels,styles} from './fal.mjs';
import {Buffer} from 'node:buffer';

import {artSafety} from './art-safety.mjs';
const capacity=160_000_000;
const owner=identity=>{
  assert(identity.account,401,'sign_in_required','Sign in to continue.');
  return identity.account.id;
};
const fields='id,entry_id AS entryId,entry_version AS version,created_at AS createdAt,style,model,status,failure';
const unavailable='This artwork is unavailable.';

export function createArt(db,{artists={},now=Date.now,artDailyLimit=30,waitUntil}={}) {
  const enabled=Boolean(Number.isSafeInteger(artDailyLimit) && artDailyLimit>0);
  const expire=()=>db.exec("UPDATE dream_art SET status='failed',failure='timeout' WHERE status='processing' AND created_at<=?",now()-minute);
  async function quota(account,time) {
    const plan=await db.one("SELECT anchor_at FROM subscriptions WHERE account_id=? AND status='active' AND period_end>?",account,time);
    const window=plan && allowanceWindow(plan.anchor_at,time);
    const period=window?'month:'+window.start:'free';
    const limit=window?monthlyImageAllowance:1;
    const row=await db.one(`SELECT count(*) AS n FROM dream_art WHERE account_id=?
      AND (?='free' OR quota_key=?) AND status IN ('processing','ready')`,account,period,period);
    const tier=window?'member':'free';
    return {tier,period,limit,remaining:Math.max(0,limit-row.n),resetsAt:window?.end||null};
  }
  async function list(identity,id) {
    const account=owner(identity);
    key(id);
    const entry=await db.one('SELECT updated_at,description FROM journal WHERE id=? AND account_id=?',id,account);
    assert(entry,404,'entry_unavailable','This dream is unavailable.');
    await expire();
    const items=await db.all(`SELECT ${fields} FROM dream_art WHERE entry_id=? AND account_id=?
      AND status IN ('ready','processing') ORDER BY created_at DESC`,id,account);
    const allowance=await quota(account,now());
    return {items,enabled:enabled && Boolean(artists[allowance.tier]),version:entry.updated_at,allowance,safety:artSafety(entry.description)};
  }
  async function read(identity,id) {
    const account=owner(identity);
    key(id);
    await expire();
    const row=await db.one(`SELECT ${fields} FROM dream_art WHERE id=? AND account_id=? AND entry_id IS NOT NULL`,id,account);
    assert(row,404,'art_unavailable',unavailable);
    return row;
  }
  async function finish(id,dream,style,artist) {
    try {
      const encoded=await artist(dream,style);
      assert(typeof encoded==='string' && encoded.length>0 && encoded.length<=1250000,502,'invalid_image',unavailable);
      const changed=await db.exec(`UPDATE dream_art SET image_data=?,stored_bytes=?,status='ready'
        WHERE id=? AND status='processing' AND entry_id IS NOT NULL AND created_at>?
        AND (SELECT coalesce(sum(stored_bytes),0) FROM dream_art)+?<=?`,
        encoded,encoded.length,id,now()-minute,encoded.length,capacity);
      if (!changed) await db.exec("UPDATE dream_art SET status='failed',failure='storage' WHERE id=? AND status='processing'",id);
    } catch(error) {
      const failure=error.code==='filtered'?'filtered':error.name==='TimeoutError'?'timeout':'provider';
      await db.exec("UPDATE dream_art SET status='failed',failure=? WHERE id=? AND status='processing'",failure,id);
    }
  }
  async function start(identity,body) {
    const account=owner(identity);
    assert(enabled,503,'art_disabled','Image generation is temporarily unavailable.');
    const entryId=key(body.entryId),request=key(body.requestKey);
    assert(body.consent===true,400,'consent_required','Confirm sharing this scene with the image provider first.');
    assert(Object.hasOwn(styles,body.style) && typeof body.style==='string',400,'invalid_style','Choose an art style.');
    assert(Number.isSafeInteger(body.version),400,'entry_changed','Reopen this dream before generating.');
    const entry=await db.one('SELECT description,updated_at FROM journal WHERE id=? AND account_id=?',entryId,account);
    assert(entry,404,'entry_unavailable','This dream is unavailable.');
    assert(entry.updated_at===body.version,409,'entry_changed','The dream changed. Reopen it to check the text.');
    const safety=artSafety(entry.description);
    assert(!safety?.blocked,422,'filtered','An illustration is unavailable for this scene. Your reading is still available. No image credit was used.');
    const alternative=safety?.alternative;
    const time=now(),id=crypto.randomUUID(),today=Math.floor(time/day)*day;
    await expire();
    const q=await quota(account,time);
    assert(q.tier===body.tier,409,'plan_changed','Your plan changed. Refresh to review the provider before continuing.');
    const artist=artists[q.tier];
    assert(artist,503,'art_disabled','Image generation is temporarily unavailable.');
    // Reserve the account slot and global attempt budget before any provider call.
    const inserted=await db.exec(`INSERT OR IGNORE INTO dream_art
      (id,account_id,entry_id,entry_version,request_key,quota_key,style,model,created_at,consent_version,status)
      SELECT ?,?,?,?,?,?,?,?,?,'private-art-v1','processing'
      WHERE EXISTS (SELECT 1 FROM journal WHERE id=? AND account_id=? AND updated_at=?)
      AND (?='free' OR EXISTS (SELECT 1 FROM subscriptions WHERE account_id=? AND status='active' AND period_end>?))
      AND (SELECT count(*) FROM dream_art WHERE account_id=? AND (?='free' OR quota_key=?) AND status IN ('ready','processing'))<?
      AND (SELECT count(*) FROM dream_art WHERE created_at>=?)<?
      AND (SELECT count(*) FROM dream_art WHERE account_id=? AND created_at>?)<3
      AND (SELECT coalesce(sum(stored_bytes),0) FROM dream_art)<?`,
      id,account,entryId,body.version,request,q.period,body.style,artModels[q.tier],time,
      entryId,account,body.version,q.tier,account,time,account,q.period,q.period,q.limit,today,artDailyLimit,account,time-minute,capacity-1250000);
    if (!inserted) {
      const prior=await db.one(`SELECT ${fields} FROM dream_art WHERE account_id=? AND request_key=?`,account,request);
      if (prior) {
        assert(prior.entryId===entryId && prior.style===body.style && prior.version===body.version,409,'request_conflict','This request was already used.');
        return prior;
      }
      const busy=await db.one("SELECT id FROM dream_art WHERE account_id=? AND status='processing'",account);
      assert(!busy,409,'art_busy','You already have an image in progress. Check your journal.');
      assert(q.remaining>0,409,'art_used','No image credits are available.');
      const daily=await db.one('SELECT count(*) AS n FROM dream_art WHERE created_at>=?',today);
      assert(daily.n<artDailyLimit,429,'daily_limit','All image slots are filled today. Try after midnight UTC.');
      const recent=await db.one('SELECT count(*) AS n FROM dream_art WHERE account_id=? AND created_at>?',account,time-minute);
      assert(recent.n<3,429,'rate_limited','Wait a minute before trying again.');
      assert(false,409,'art_unavailable','Reopen the dream or try again later.');
    }
    const pending=finish(id,alternative||entry.description,body.style,artist);
    if (waitUntil) waitUntil(pending);
    else await pending;
    return read(identity,id);
  }
  async function cancel(identity,id) {
    const account=owner(identity);
    await db.exec("UPDATE dream_art SET status='cancelled' WHERE account_id=? AND id=? AND status='processing'",account,key(id));
    return read(identity,id);
  }
  async function image(identity,id) {
    const account=owner(identity);
    const row=await db.one(`SELECT image_data FROM dream_art WHERE id=? AND account_id=? AND entry_id IS NOT NULL AND status='ready'`,key(id),account);
    assert(row?.image_data,404,'art_unavailable',unavailable);
    return Buffer.from(row.image_data,'base64');
  }
  return {enabled,list,read,start,cancel,image,async balance(identity) {
    const account=owner(identity);
    return quota(account,now());
  }};
}
