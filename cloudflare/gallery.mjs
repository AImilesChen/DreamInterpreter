import {assert, cleanText, key, day} from '../backend/policy.mjs';
import {countries, reasons, symbols} from '../public/frontend/gallery-options.js';
import {Buffer} from 'node:buffer';
import {artModels} from './fal.mjs';

// This is a local publication screen, not an image classifier. We accept
// only our own generated JPEGs. Never fetch a private prompt for screening.
function screen(text,model){
  if(!Object.values(artModels).includes(model))return 'Check image source';
  const normalized=text.normalize('NFKC').replace(/[\u200b-\u200f\u202a-\u202e\ufeff]/gu,'');
  if(/@|https?:|www\.|\b\w+\.(com|org|net|io|xyz|online)\b|(?:\d[\s()+.\-]*){6}|\b(?:my (?:name|address|phone)|named|call me|contact me|street|avenue|road|passport|social security)\b|地址|姓名|电话|微信|邮箱/i.test(normalized))return 'Possible personal or contact details';
  if(/\b(nud\w*|porn\w*|sex\w*|nsfw|erotic\w*|rape|incest|gore|kill\w*|blood\w*|violent|abuse|torture|suicid\w*|self.harm|hate|slur|child\w*|minor|schoolgirl|schoolboy|teen\w*|kid[s]?|celebrity|copyright)\b|裸|色情|性侵|未成年|暴力|血腥|自杀|杀人|儿童/iu.test(normalized))return 'Check sensitive content';
  if(/\b(?:buy now|promo code|discount|free money|follow me|subscribe to)\b|<[^>]+>/i.test(normalized))return 'Possible spam';
  return null;
}

const unavailable='This dream is unavailable.';
const count='(SELECT count(*) FROM gallery_likes l WHERE l.post_id=p.id)';
const fields='p.id,p.title,p.country,p.published_at AS publishedAt,'+count+' AS likes';
const page=12;
const owner=i=>{
  assert(i.account,401,'sign_in_required','Sign in to continue.');
  return i.account.id;
};
const found=row=>{
  assert(row,404,'unavailable',unavailable);
  return row;
};
const natural=v=>{
  const n=Number(v||0);
  assert(Number.isSafeInteger(n)&&n>=0&&n<=100000,400,'invalid_offset','Invalid page.');
  return n;
};
const slice=rows=>({items:rows.slice(0,page),more:rows.length>page});
function permitted(v,list){
  assert(list.includes(v),400,'invalid_choice','Check the selected option.');
  return v;
}
export function createGallery(db,{now=Date.now,reviewerEmail='',production=false}) {
  const canReview=i=>!!reviewerEmail && i.account?.email===reviewerEmail && (!production||i.account.id.startsWith('google-'));
  function reviewer(i) {
    owner(i);
    assert(canReview(i),403,'forbidden','Review access required.');
  }
  async function browse(q) {
    const where=["p.status='published'"],args=[];
    const term=cleanText(q.get('q')||'',120,'Search with a shorter title.',true);
    const country=q.get('country'),date=q.get('date');
    const sort=permitted(q.get('sort')||'latest',['latest','popular','random']);
    if(term){where.push('instr(lower(p.title),lower(?))>0');args.push(term);}
    if(country){where.push('p.country=?');args.push(permitted(country,countries));}
    if(date){
      const t=Date.parse(date);
      assert(/^\d{4}-\d\d-\d\d$/.test(date)&&Number.isFinite(t)&&new Date(t).toISOString().startsWith(date),400,'invalid_date','Choose a valid date.');
      where.push('p.published_at>=? AND p.published_at<?');args.push(t,t+day);
    }
    const order=sort==='random'?'random()':(sort==='popular'?'likes DESC,':'')+'p.published_at DESC,p.id';
    const rows=await db.all('SELECT '+fields+' FROM gallery_posts p WHERE '+where.join(' AND ')+' ORDER BY '+order+' LIMIT ? OFFSET ?',
      ...args,sort==='random'?1:page+1,natural(q.get('offset')));
    const nearest=date&&!rows.length?await db.one("SELECT published_at AS stamp FROM gallery_posts WHERE status='published' ORDER BY abs(published_at-?) LIMIT 1",Date.parse(date)):null;
    return {...slice(rows),nearby:nearest?.stamp||null};
  }
  async function mine(i,q) {
    const art=q.get('art');
    return slice(await db.all(`SELECT a.id,a.entry_id AS entryId,j.title,a.created_at AS createdAt,
      p.id AS post,p.status,p.title AS publicTitle FROM dream_art a JOIN journal j ON j.id=a.entry_id
      LEFT JOIN gallery_posts p ON p.art_id=a.id WHERE a.account_id=? AND a.status='ready'
      AND (? IS NULL OR a.id=?) ORDER BY a.created_at DESC,a.id LIMIT ? OFFSET ?`,owner(i),art,art,page+1,natural(q.get('offset'))));
  }
  async function submit(i,body) {
    const account=owner(i),id=crypto.randomUUID();
    assert(body.consent===true && body.artwork===true,400,'consent_required','Review your public preview first.');
    const title=cleanText(body.title,100,'Enter a public title.');
    const story=body.shareText===true?cleanText(body.story,2000,'Check your public dream text.'):null;
    const reading=body.shareReading===true?cleanText(body.reading,8000,'Check your public interpretation.'):null;
    const country=body.shareCountry===true?permitted(body.country,countries):null;
    const tags=Array.isArray(body.symbols)?[...new Set(body.symbols.map(t=>permitted(t,symbols)))]:[];
    assert(Number.isSafeInteger(body.version),400,'entry_changed','Reopen this dream before sharing.');
    const art=found(await db.one("SELECT model FROM dream_art WHERE id=? AND account_id=? AND status='ready' AND entry_id IS NOT NULL",key(body.artId),account));
    const held=await db.one('SELECT 1 FROM gallery_holds WHERE art_id=?',body.artId);
    const reason=held?'Previously flagged artwork':screen([title,story,reading].join('\n'),art.model);
    const status=reason?'pending':'published',time=now();
    const result=await db.exec(`INSERT OR IGNORE INTO gallery_posts
      (id,art_id,entry_id,account_id,title,story,reading,country,symbols,consent,submitted_at,status,review_reason,reviewed_at,published_at)
      SELECT ?,a.id,j.id,a.account_id,?,?,?,?,?,'gallery-preview-v1',?,?,?,?,?
      FROM dream_art a JOIN journal j ON a.entry_id=j.id AND a.account_id=j.account_id
      WHERE a.id=? AND a.account_id=? AND a.status='ready' AND a.image_data IS NOT NULL AND j.updated_at=?`,
      id,title,story,reading,country,JSON.stringify(tags),time,status,reason,time,reason?null:time,key(body.artId),account,body.version);
    assert(result,409,'cannot_share','This artwork changed or already has a submission. Reload My artwork.');
    return {id,status};
  }
  async function withdraw(i,id) {
    found(await db.exec('DELETE FROM gallery_posts WHERE id=? AND account_id=?',key(id),owner(i)));
    return {removed:true};
  }
  async function detail(i,id) {
    const row=found(await db.one(`SELECT `+fields+`,p.story,p.reading,p.symbols,
      EXISTS(SELECT 1 FROM gallery_likes WHERE post_id=p.id AND account_id=?) AS liked
      FROM gallery_posts p WHERE p.id=? AND p.status='published'`,i.account?.id||null,key(id)));
    return {...row,symbols:JSON.parse(row.symbols),liked:!!row.liked};
  }
  async function image(i,id,review=false) {
    if(review)reviewer(i);
    const row=found(await db.one(`SELECT a.image_data FROM gallery_posts p JOIN dream_art a ON a.id=p.art_id
      WHERE p.id=? AND a.status='ready' AND a.entry_id=p.entry_id AND a.account_id=p.account_id
      AND (p.status='published' OR (?=1 AND p.status='pending'))`,key(id),Number(review)));
    return Buffer.from(found(row.image_data),'base64');
  }
  async function like(i,id,add){
    const account=owner(i);
    if(add)await db.exec("INSERT OR IGNORE INTO gallery_likes SELECT id,? FROM gallery_posts WHERE id=? AND status='published'",account,key(id));
    else await db.exec('DELETE FROM gallery_likes WHERE post_id=? AND account_id=?',key(id),account);
    const {likes,liked}=await detail(i,id);
    return {likes,liked};
  }
  async function report(i,id,body) {
    const account=owner(i);
    const reason=permitted(body.reason,reasons);
    const details=cleanText(body.details||'',800,'Use 800 characters or fewer.',true);
    await db.batch([
      [`INSERT OR IGNORE INTO gallery_reports(id,post_id,account_id,reason,details,submitted_at)
        SELECT ?,id,?,?,?,? FROM gallery_posts WHERE id=? AND status='published'`,crypto.randomUUID(),account,reason,details,now(),key(id)],
      [`UPDATE gallery_posts SET status='pending',review_reason='Multiple independent reports'
        WHERE id=? AND status='published' AND (SELECT count(*) FROM gallery_reports WHERE post_id=? AND resolved_at IS NULL)>=2`,id,id],
    ]);
    found(await db.one('SELECT 1 FROM gallery_reports WHERE post_id=? AND account_id=?',id,account));
    return {received:true};
  }
  async function queue(i,q){
    reviewer(i);
    const reports=q.get('queue')==='reports';
    const rows=await db.all(`SELECT p.id,p.title,p.country,p.story,p.reading,p.symbols,p.status,p.review_reason AS reason,p.submitted_at AS submittedAt,
      (SELECT count(*) FROM gallery_reports r WHERE r.post_id=p.id AND r.resolved_at IS NULL) AS complaints
      FROM gallery_posts p WHERE `+(reports?"p.status IN ('pending','published') AND complaints>0":"p.status='pending' AND complaints=0")+
      ' ORDER BY p.submitted_at,p.id LIMIT ? OFFSET ?',page+1,natural(q.get('offset')));
    const result=slice(rows);
    for(const item of result.items){
      item.symbols=JSON.parse(item.symbols);
      if(reports)item.reports=await db.all('SELECT id,reason,details FROM gallery_reports WHERE post_id=? AND resolved_at IS NULL ORDER BY submitted_at LIMIT 20',item.id);
    }
    return result;
  }
  async function decide(i,id,action,reportIds=[]){
    reviewer(i);
    const time=now();
    key(id);
    permitted(action,['approve','reject','hide','dismiss']);
    let changed;
    if(action==='dismiss'){
      assert(Array.isArray(reportIds)&&reportIds.length>0&&reportIds.length<=20,409,'stale','Reload the queue.');
      const updates=await db.batch([
        ['UPDATE gallery_reports SET resolved_at=? WHERE post_id=? AND id IN ('+reportIds.map(()=>'?').join(',')+') AND resolved_at IS NULL',time,id,...reportIds.map(key)],
        [`UPDATE gallery_posts SET status='published',reviewed_at=?,review_reason=NULL WHERE id=? AND status='pending'
          AND published_at IS NOT NULL AND NOT EXISTS(SELECT 1 FROM gallery_reports WHERE post_id=? AND resolved_at IS NULL)`,time,id,id]
      ]);
      changed=updates[0].meta.changes;
    }else{
      const publish=action==='approve';
      changed=await db.exec('UPDATE gallery_posts SET status=?,reviewed_at=?,published_at=? WHERE id=? AND '+
        (action==='hide'?"status IN ('published','pending') AND published_at IS NOT NULL":"status='pending' AND published_at IS NULL"),
        publish?'published':'hidden',time,publish?time:null,id);
    }
    assert(changed,409,'stale','This submission changed. Reload the queue.');
    return {done:true};
  }
  async function counts(i){
    reviewer(i);
    return db.one(`SELECT count(*) FILTER (WHERE status='pending' AND published_at IS NULL) AS pending,
      count(*) FILTER (WHERE status!='hidden' AND EXISTS(SELECT 1 FROM gallery_reports r WHERE r.post_id=p.id AND r.resolved_at IS NULL)) AS reports
      FROM gallery_posts p`);
  }
  return {canReview,browse,mine,submit,withdraw,detail,image,like,report,queue,decide,counts};
}
