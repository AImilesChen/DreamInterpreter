import {assert} from '../backend/policy.mjs';
import {readingSymbols} from './reading-context.mjs';

export const moods=['Calm','Joyful','Curious','Hopeful','Confused','Anxious','Afraid','Sad','Angry','Mixed'];
export function mood(value){
  assert(value===''||moods.includes(value),400,'invalid_mood','Choose a feeling from the list.');
  return value;
}

// One vote per symbol per dream. Count only within the owner's selected month.
export function monthlyReview(rows,month,previous=[]){
  const symbols=new Map(),pairs=new Map(),feelings=new Map();
  const days=new Set();
  const recurring=[],seen=new Set(),prior=new Map(),groups=new Map();
  function remember(key,id){
    if(!prior.has(key))prior.set(key,[]);
    prior.get(key).push(id);
  }
  // Match a repeated description even when its language has no dictionary coverage.
  const normalize=text=>text.normalize('NFKC').toLowerCase().replace(/[\p{P}\s]+/gu,' ').trim();
  for(const row of previous){
    const text=normalize(row.description);
    if(text.length>=8)remember(text,row.id);
    const names=readingSymbols(row.description).filter(Boolean).map(item=>item.slug).sort();
    for(let i=0;i<names.length;i++)for(const other of names.slice(i+1)){
      remember(names[i]+'/'+other,row.id);
    }
  }
  function compare(key,names,id,slugs=[]){
    if(!prior.has(key)||seen.has(id))return;
    if(!groups.has(key)){
      if(recurring.length>=3)return;
      const group={names,slugs,ids:[...prior.get(key)]};
      groups.set(key,group);
      recurring.push(group);
    }
    seen.add(id);
    groups.get(key).ids.push(id);
  }
  for(const row of rows){
    days.add(row.date);
    if(row.mood)feelings.set(row.mood,(feelings.get(row.mood)||0)+1);
    compare(normalize(row.description),[],row.id);
    const matches=readingSymbols(row.description).filter(Boolean).sort((a,b)=>a.slug<b.slug?-1:a.slug>b.slug?1:0);
    for(const [i,{slug,title}] of matches.entries()){
      if(!symbols.has(slug))symbols.set(slug,{slug,title,ids:[]});
      symbols.get(slug).ids.push(row.id);
      for(const other of matches.slice(i+1)){
        const key=slug+'/'+other.slug;
        compare(key,[title,other.title],row.id,[slug,other.slug]);
        if(!pairs.has(key))pairs.set(key,{names:[title,other.title],slugs:[slug,other.slug],ids:[]});
        pairs.get(key).ids.push(row.id);
      }
    }
  }
  const rank=items=>[...items.values()].sort((a,b)=>b.ids.length-a.ids.length);
  const patterns=[];
  for(const pair of rank(pairs)){
    if(pair.ids.length<2||patterns.length===3)break;
    if(!patterns.some(p=>p.ids.join(',')===pair.ids.join(',')))patterns.push(pair);
  }
  return {month,total:rows.length,nights:days.size,recurring,
    moods:[...feelings].sort((a,b)=>b[1]-a[1]),symbols:rank(symbols).slice(0,6),patterns};
}

export function journalTools(db,accountId,now){
  async function preferences(identity,body){
    const account=accountId(identity);
    if(body){
      assert(body.expectedOwner===account,409,'account_changed','Refresh to check your account.');
      assert(typeof body.autoSave==='boolean',400,'invalid_preference','Choose whether to save new readings.');
      if(body.autoSave)await db.exec('INSERT OR IGNORE INTO journal_preferences VALUES (?,?)',account,now());
      else await db.exec('DELETE FROM journal_preferences WHERE account_id=?',account);
    }
    return {autoSave:Boolean(await db.one('SELECT 1 FROM journal_preferences WHERE account_id=?',account)),moods};
  }
  async function review(identity,month){
    const account=accountId(identity);
    assert(/^\d{4}-(0[1-9]|1[0-2])$/.test(month),400,'invalid_month','Choose a month.');
    assert(await db.one("SELECT 1 FROM subscriptions WHERE account_id=? AND status='active' AND period_end>?",account,now()),
      403,'membership_required','Monthly insights are available with membership.');
    const rows=await db.all(`SELECT * FROM (
        SELECT id,description,mood,coalesce(nullif(dream_date,''),date(coalesce(recorded_at,updated_at)/1000,'unixepoch')) AS date
        FROM journal LEFT JOIN journal_attributes ON entry_id=id WHERE account_id=?
      ) WHERE substr(date,1,7) IN (?,strftime('%Y-%m',?||'-01','-1 month'))
      ORDER BY date,id`,account,month,month);
    return monthlyReview(rows.filter(r=>r.date.startsWith(month)),month,rows.filter(r=>!r.date.startsWith(month)));
  }
  async function favorite(identity,id,body){
    const account=accountId(identity);
    assert(body.expectedOwner===account,409,'account_changed','Refresh to check your account.');
    assert(typeof body.favorite==='boolean',400,'invalid_favorite','Choose a favorite setting.');
    const changed=await db.exec(`INSERT INTO journal_attributes(entry_id,favorite,recorded_at)
      SELECT id,?,updated_at FROM journal WHERE account_id=? AND id=?
      ON CONFLICT(entry_id) DO UPDATE SET favorite=excluded.favorite`,Number(body.favorite),account,id);
    assert(changed,404,'entry_unavailable','This dream is unavailable.');
    return {favorite:body.favorite};
  }
  return {preferences,review,favorite};
}
