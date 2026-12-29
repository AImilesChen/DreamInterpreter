import {findContact} from '../public/frontend/share-contact.js';
import {assert, cleanText, key, day} from '../backend/policy.mjs';
import {countries, reasons, themes} from '../public/frontend/gallery-options.js';
import {symbolSlugs as symbols} from '../backend/dictionary.mjs';
import {Buffer} from 'node:buffer';
import {readingLayout,readingText} from '../public/frontend/reading-text.js';
import {artModels} from './fal.mjs';

// This is a local publication screen, not an image classifier. We accept
// only our own generated JPEGs. Never fetch a private prompt for screening.
function screen(text,model){
  if(model!==null&&model!=='openai-imagegen'&&!Object.values(artModels).includes(model))return 'Check image source';
  const normalized=text.normalize('NFKC').replace(/[\u200b-\u200f\u202a-\u202e\ufeff]/gu,'');
  if(findContact(text))return 'Possible personal or contact details';
  if(/\b(nud\w*|porn\w*|sex\w*|nsfw|erotic\w*|rape|incest|gore|kill\w*|blood\w*|violent|abuse|torture|suicid\w*|self.harm|hate|slur|child\w*|minor|schoolgirl|schoolboy|teen\w*|kid[s]?|celebrity|copyright)\b|裸|色情|性侵|未成年|暴力|血腥|自杀|杀人|儿童/iu.test(normalized))return 'Check sensitive content';
  if(/\b(?:buy now|promo code|discount|free money|follow me|subscribe to)\b|<[^>]+>/i.test(normalized))return 'Possible spam';
  return null;
}

const unavailable='This dream is unavailable.';
const count='(SELECT count(*) FROM shared_likes l WHERE l.post_id=p.id)';
const fields = 'p.id,p.title,p.country,p.published_at AS publishedAt,'+count+' AS likes';
const galleryFields=fields.replace('p.country','CASE WHEN p.gallery_country=1 THEN p.country END AS country');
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
export function createGallery(db,{now=Date.now,reviewerEmail='',production=false,mapEnabled=true,digest}) {
  const canReview=i=>!!reviewerEmail && i.account?.email===reviewerEmail && (!production||i.account.id.startsWith('google-'));
  function reviewer(i) {
    owner(i);
    assert(canReview(i),403,'forbidden','Review access required.');
  }
  async function browse(q) {
    const where=["p.in_gallery=1","p.status='published'"],args=[];
    const term=cleanText(q.get('q')||'',120,'Search with a shorter title.',true);
    const country=q.get('country'),date=q.get('date');
    if(q.has('symbol')){
      where.push('EXISTS (SELECT 1 FROM json_each(p.symbols) t WHERE t.value=?)');
      args.push(permitted(q.get('symbol'),symbols));
    }
    const sort=permitted(q.get('sort')||'latest',['latest','popular','random']);
    if(term){where.push('instr(lower(p.title),lower(?))>0');args.push(term);}
    if(country){where.push('p.gallery_country=1 AND p.country=?');args.push(permitted(country,countries));}
    if(date){
      const t=Date.parse(date);
      assert(/^\d{4}-\d\d-\d\d$/.test(date)&&Number.isFinite(t)&&new Date(t).toISOString().startsWith(date),400,'invalid_date','Choose a valid date.');
      where.push('p.published_at>=? AND p.published_at<?');args.push(t,t+day);
    }
    const order=sort==='random'?'random()':(sort==='popular'?'likes DESC,':'')+'p.published_at DESC,p.id';
    const rows=await db.all('SELECT '+galleryFields+' FROM shared_posts p WHERE '+where.join(' AND ')+' ORDER BY '+order+' LIMIT ? OFFSET ?',
      ...args,sort==='random'?1:page+1,natural(q.get('offset')));
    const nearest=date&&!rows.length?await db.one("SELECT published_at AS stamp FROM shared_posts WHERE in_gallery=1 AND status='published' ORDER BY abs(published_at-?) LIMIT 1",Date.parse(date)):null;
    return {...slice(rows),nearby:nearest?.stamp||null};
  }
  async function mine(i,q) {
    const art=q.get('art');
    return slice(await db.all(`SELECT a.id,a.entry_id AS entryId,j.title,a.created_at AS createdAt,
      p.id AS post,p.in_gallery AS gallery,p.on_map AS map,p.status,p.title AS publicTitle FROM dream_art a JOIN journal j ON j.id=a.entry_id
      LEFT JOIN shared_posts p ON p.art_id=a.id WHERE a.account_id=? AND a.status='ready'
      AND (? IS NULL OR a.id=?) ORDER BY a.created_at DESC,a.id LIMIT ? OFFSET ?`,owner(i),art,art,page+1,natural(q.get('offset'))));
  }
  function checkMap(){
    assert(mapEnabled,404,'unavailable',unavailable);
  }
  function checkLocation(text){
    assert(!findContact(text),400,'personal_details','Check the public text for contact details or links.');
  }
  // Private lookup only. A map copy made from a preview has a deterministic
  // journal key. Matching text alone is never proof of a link to a report.
  async function source(account,entry,withOutput=false){
    const fields="id,quota_key LIKE 'preview:%' AS locked"+(withOutput?',output':'');
    const ready="status='ready' AND output IS NOT NULL AND (expires_at IS NULL OR expires_at>?)";
    const saved=await db.one(`SELECT ${fields} FROM interpretations WHERE account_id=? AND saved_entry_id=?
      AND ${ready} ORDER BY created_at DESC,id DESC LIMIT 1`,account,entry,now());
    if(saved || !digest || entry.length!==64)return saved;
    const candidates=await db.all(`SELECT ${fields} FROM interpretations WHERE account_id=? AND ${ready}
      AND dream=(SELECT description FROM journal WHERE id=? AND account_id=?)`,account,now(),entry,account);
    for(const row of candidates)if(await digest(account+':journal:'+row.id)===entry)return row;
    return null;
  }
  async function submit(i,body,revisionId) {
    const account=owner(i),id=revisionId?key(revisionId):crypto.randomUUID();
    const requestKey=body.requestKey?key(body.requestKey):null;
    const map=body.map===true,gallery=body.gallery===true||(!map&&body.gallery===undefined);
    if(map)checkMap();
    assert(body.consent===true&&(gallery||map)&&(!gallery||body.artwork===true),400,'consent_required','Review your public preview first.');
    const title=cleanText(body.title,100,'Enter a public title.');
    const story=body.shareText===true?cleanText(body.story,2000,'Check your public dream text.'):null;
    const reading=body.shareReading===true?cleanText(body.reading,8000,'Check your public interpretation.'):null;
    const country=(map||body.shareCountry===true)?permitted(body.country,countries):null;
    assert(body.symbols===undefined||(Array.isArray(body.symbols)&&body.symbols.length<=3),400,'invalid_choice','Choose up to three symbols.');
    const tags=(v,list)=>JSON.stringify(Array.isArray(v)?[...new Set(v.map(t=>permitted(t,list)))]:[]);
    const art=body.artwork===true?found(await db.one("SELECT id,model,entry_id FROM dream_art WHERE id=? AND account_id=? AND status='ready' AND image_data IS NOT NULL",key(body.artId),account)):null;
    assert(art||story||reading,400,'content_required','Choose artwork, dream text or an interpretation.');
    const entry=key(body.entryId||art?.entry_id);
    found((!art||art.entry_id===entry)&&await db.one('SELECT id FROM journal WHERE id=? AND account_id=?',entry,account));
    assert(Number.isSafeInteger(body.version),400,'entry_changed','Reopen this dream before sharing.');
    if(reading){
      const current=await source(account,entry);
      assert(current && !current.locked,409,'entry_changed','Reopen the latest reading.');
      const latest=await db.one(`SELECT output FROM interpretations WHERE id=? AND account_id=? AND status='ready'
        AND output IS NOT NULL AND quota_key NOT LIKE 'preview:%' AND (expires_at IS NULL OR expires_at>?)`,current.id,account,now());
      assert(latest && reading===readingText(JSON.parse(latest.output)).trim(),409,'entry_changed','Reopen the latest reading.');
    }
    const text=[title,story,reading].join('\n');
    if(map)checkLocation(text);
    const held=await db.one('SELECT 1 FROM gallery_holds WHERE art_id=? UNION ALL SELECT 1 FROM map_history WHERE entry_id=? AND held=1',art?.id??null,entry);
    const reason=held?'Previously flagged dream':screen(text,art?art.model:null);
    const status=reason?'pending':'published',time=now();
    if(revisionId){
      // Keep the public URL, likes, reports and first map date. Only revise
      // a currently published map post, using the exact version reviewed.
      assert(map && story && Number.isSafeInteger(body.revision),400,'invalid_choice','Check your sharing settings.');
      const changed=await db.exec(`UPDATE OR IGNORE shared_posts SET title=?,story=?,reading=?,country=?,art_id=?,
        in_gallery=?,gallery_country=?,submitted_at=max(?,submitted_at+1),map_consent_at=?,status=?,review_reason=?,reviewed_at=?,
        published_at=CASE WHEN ?='pending' THEN NULL ELSE published_at END
        WHERE id=? AND entry_id=? AND account_id=? AND status='published' AND on_map=1 AND submitted_at=?
        AND EXISTS(SELECT 1 FROM journal WHERE id=? AND account_id=? AND updated_at=?)`,
        title,story,reading,country,art?.id??null,+gallery,Number(gallery&&body.shareCountry===true),
        time,time,status,reason,reason?null:time,status,id,entry,account,body.revision,entry,account,body.version);
      assert(changed,409,'cannot_share','This dream changed or already has a submission. Reopen sharing settings.');
      return {id,status};
    }
    const result=await db.exec(`INSERT OR IGNORE INTO shared_posts
      (id,art_id,entry_id,account_id,title,story,reading,country,symbols,themes,consent,submitted_at,status,review_reason,reviewed_at,published_at,in_gallery,on_map,gallery_country,map_consent_at,request_key)
      SELECT ?,?,id,account_id,?,?,?,?,?,?,'public-preview-v2',?,?,?,?,?,?,?,?,?,? FROM journal WHERE id=? AND account_id=? AND updated_at=?`,
      id,art?.id??null,title,story,reading,country,tags(body.symbols,symbols),tags(body.themes,themes),time,status,reason,time,reason?null:time,
      +gallery,+map,Number(gallery&&body.shareCountry===true),map?time:null,requestKey,entry,account,body.version);
    if(!result&&requestKey){
      const prior=await db.one('SELECT id,status FROM shared_posts WHERE account_id=? AND entry_id=? AND request_key=?',account,entry,requestKey);
      if(prior)return {id:prior.id,status:prior.status};
    }
    assert(result,409,'cannot_share','This dream changed or already has a submission. Reopen sharing settings.');
    return {id,status};
  }
  async function settings(i,entry){
    const account=owner(i);
    found(await db.one('SELECT id FROM journal WHERE id=? AND account_id=?',key(entry),account));
    const items=await db.all(`SELECT id,title,story,reading,country,symbols,themes,status,art_id AS artId,submitted_at AS revision,
      in_gallery AS gallery,on_map AS map,gallery_country AS galleryCountry FROM shared_posts WHERE entry_id=? AND account_id=?`,entry,account);
    return {source:await source(account,entry),items:items.map(r=>({...r,symbols:JSON.parse(r.symbols),themes:JSON.parse(r.themes)}))};
  }
  async function extend(i,id,body){
    if(body.revision!==undefined)return submit(i,body,id);
    const account=owner(i),dest=permitted(body.destination,['map','gallery']);
    assert(body.consent===true,400,'consent_required','Confirm your preview first.');
    const post=found(await db.one('SELECT * FROM shared_posts WHERE id=? AND account_id=?',key(id),account));
    const map=dest==='map';
    if(map){
      checkMap();
      permitted(body.country,countries);
      checkLocation([post.title,post.story,post.reading].join('\n'));
      assert(!post.gallery_country||body.country===post.country,409,'country_changed','Check the country in your preview.');
    }else assert(post.art_id,400,'image_required','Choose an artwork first.');
    const changed=map
      ?await db.exec("UPDATE OR IGNORE shared_posts SET on_map=1,submitted_at=submitted_at+1,country=?,map_consent_at=?,consent='public-preview-v2' WHERE id=? AND account_id=? AND on_map=0",body.country,now(),id,account)
      :await db.exec('UPDATE shared_posts SET in_gallery=1,submitted_at=submitted_at+1,gallery_country=? WHERE id=? AND account_id=? AND in_gallery=0',Number(body.shareCountry===true),id,account);
    assert(changed,409,'cannot_share','Check the current destinations in sharing settings.');
    return {id,status:post.status};
  }
  async function withdraw(i,id,destination) {
    const account=owner(i);
    key(id);
    if(!destination)found(await db.exec('DELETE FROM shared_posts WHERE id=? AND account_id=?',id,account));
    else{
      const map=permitted(destination,['map','gallery'])==='map';
      const column=map?'on_map':'in_gallery';
      const update=map?'on_map=0,map_consent_at=NULL,country=CASE WHEN gallery_country THEN country END':'in_gallery=0,gallery_country=0';
      const changes=await db.batch([
        ['DELETE FROM shared_posts WHERE id=? AND account_id=? AND '+column+'=1 AND in_gallery+on_map=1',id,account],
        ['UPDATE shared_posts SET submitted_at=submitted_at+1,'+update+' WHERE id=? AND account_id=? AND in_gallery=1 AND on_map=1',id,account]
      ]);
      found(changes.some(r=>r.meta.changes));
    }
    return {removed:true};
  }
  async function detail(i,id) {
    const {account_id:account,entry_id:entry,...row}=found(await db.one(`SELECT `+fields+`,p.account_id,p.entry_id,p.story,p.reading,p.symbols,p.themes,p.gallery_country AS galleryCountry,p.on_map AS map,p.in_gallery AS gallery,p.art_id IS NOT NULL AS hasArt,
      EXISTS(SELECT 1 FROM shared_likes WHERE post_id=p.id AND account_id=?) AS liked
      FROM shared_posts p WHERE p.id=? AND p.status='published' AND (p.in_gallery=1 OR ?=1)`,i.account?.id||null,key(id),+mapEnabled));
    const own=i.account?.id===account;
    if(own || row.reading){
      const linked=await source(account,entry,!!row.reading);
      if(own)row.owner={entryId:entry,reading:linked?{id:linked.id,locked:linked.locked}:null};
      // A published copy can outlive its source. Never substitute newer private prose.
      if(row.reading && linked?.output){
        try{row.readingLayout=readingLayout(JSON.parse(linked.output),row.reading);}
        catch{row.readingLayout=null;}
      }
    }
    if(!mapEnabled&&row.map){row.map=0;if(!row.galleryCountry)row.country=null;}
    return {...row,themes:JSON.parse(row.themes),symbols:JSON.parse(row.symbols),liked:!!row.liked};
  }
  async function imageRow(i,id,review,metadata=false) {
    if(review)reviewer(i);
    return found(await db.one(`SELECT a.id${metadata?'':',a.image_data'} FROM shared_posts p JOIN dream_art a ON a.id=p.art_id
      WHERE p.id=? AND a.status='ready' AND a.entry_id=p.entry_id AND a.account_id=p.account_id
      AND ((p.status='published' AND (p.in_gallery=1 OR ?=1)) OR (?=1 AND p.status='pending'))`,key(id),+mapEnabled,Number(review)));
  }
  async function publicArtId(id){
    return (await imageRow(null,id,false,true)).id;
  }
  async function image(i,id,review=false,expectedArt) {
    const row=await imageRow(i,id,review);
    if(expectedArt && row.id!==expectedArt)found(null);
    return Buffer.from(found(row.image_data),'base64');
  }
  async function like(i,id,add){
    const account=owner(i);
    if(add)await db.exec("INSERT OR IGNORE INTO shared_likes SELECT id,? FROM shared_posts WHERE id=? AND status='published'",account,key(id));
    else await db.exec('DELETE FROM shared_likes WHERE post_id=? AND account_id=?',key(id),account);
    const {likes,liked}=await detail(i,id);
    return {likes,liked};
  }
  async function report(i,id,body) {
    const account=owner(i);
    const reason=permitted(body.reason,reasons);
    const details=cleanText(body.details||'',800,'Use 800 characters or fewer.',true);
    await db.batch([
      [`INSERT OR IGNORE INTO shared_reports(id,post_id,account_id,reason,details,submitted_at)
        SELECT ?,id,?,?,?,? FROM shared_posts WHERE id=? AND status='published' AND account_id<>?`,crypto.randomUUID(),account,reason,details,now(),key(id),account],
      [`UPDATE shared_posts SET status='pending',review_reason='Multiple independent reports'
        WHERE id=? AND status='published' AND (SELECT count(*) FROM shared_reports WHERE post_id=? AND resolved_at IS NULL)>=2`,id,id],
    ]);
    found(await db.one('SELECT 1 FROM shared_reports WHERE post_id=? AND account_id=?',id,account));
    return {received:true};
  }
  async function queue(i,q){
    reviewer(i);
    const reports=q.get('queue')==='reports';
    const rows=await db.all(`SELECT p.id,p.title,p.country,p.story,p.reading,p.symbols,p.themes,p.on_map AS map,p.in_gallery AS gallery,p.art_id IS NOT NULL AS hasArt,p.status,p.review_reason AS reason,p.submitted_at AS submittedAt,
      (SELECT count(*) FROM shared_reports r WHERE r.post_id=p.id AND r.resolved_at IS NULL) AS complaints
      FROM shared_posts p WHERE `+(reports?"p.status IN ('pending','published') AND complaints>0":"p.status='pending' AND complaints=0")+
      ' ORDER BY p.submitted_at,p.id LIMIT ? OFFSET ?',page+1,natural(q.get('offset')));
    const result=slice(rows);
    for(const item of result.items){
      item.themes=JSON.parse(item.themes);
      item.symbols=JSON.parse(item.symbols);
      if(reports)item.reports=await db.all('SELECT id,reason,details FROM shared_reports WHERE post_id=? AND resolved_at IS NULL ORDER BY submitted_at LIMIT 20',item.id);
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
        ['UPDATE shared_reports SET resolved_at=? WHERE post_id=? AND id IN ('+reportIds.map(()=>'?').join(',')+') AND resolved_at IS NULL',time,id,...reportIds.map(key)],
        [`UPDATE shared_posts SET status='published',reviewed_at=?,review_reason=NULL WHERE id=? AND status='pending'
          AND published_at IS NOT NULL AND NOT EXISTS(SELECT 1 FROM shared_reports WHERE post_id=? AND resolved_at IS NULL)`,time,id,id]
      ]);
      changed=updates[0].meta.changes;
    }else{
      const publish=action==='approve';
      changed=await db.exec('UPDATE shared_posts SET status=?,reviewed_at=?,published_at=? WHERE id=? AND '+
        (action==='hide'?"status IN ('published','pending') AND published_at IS NOT NULL":"status='pending' AND published_at IS NULL"),
        publish?'published':'hidden',time,publish?time:null,id);
    }
    assert(changed,409,'stale','This submission changed. Reload the queue.');
    return {done:true};
  }
  async function counts(i){
    reviewer(i);
    return db.one(`SELECT count(*) FILTER (WHERE status='pending' AND published_at IS NULL) AS pending,
      count(*) FILTER (WHERE status!='hidden' AND EXISTS(SELECT 1 FROM shared_reports r WHERE r.post_id=p.id AND r.resolved_at IS NULL)) AS reports
      FROM shared_posts p`);
  }
  return {canReview,browse,mine,submit,settings,extend,withdraw,detail,image,publicArtId,like,report,queue,decide,counts};
}
