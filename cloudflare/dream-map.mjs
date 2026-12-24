import {assert,day,key} from '../backend/policy.mjs';
import {countries,themes} from '../public/frontend/gallery-options.js';
import {symbolSlugs as symbols} from '../backend/dictionary.mjs';

const card=`p.id,p.country,p.title,p.first_at AS publishedAt,p.art_id IS NOT NULL AS hasArt,
  (SELECT count(*) FROM shared_likes l WHERE l.post_id=p.id) AS likes`;
export function createDreamMap(db,{now=Date.now,waitUntil}={}){
  async function track(load,fallback){
    const record=db.exec(`INSERT INTO map_usage_daily(utc_day,loads,requests,fallbacks) VALUES (?,?,1,?)
      ON CONFLICT(utc_day) DO UPDATE SET loads=loads+excluded.loads,requests=requests+1,
        fallbacks=fallbacks+excluded.fallbacks`,Math.floor(now()/day),Number(load),Number(fallback)).catch(()=>{});
    if(waitUntil)waitUntil(record);else await record;
  }
  async function summary(q){
    await track(q.get('load')==='1',q.get('fallback')==='1');
    const updatedAt=now();
    const rows=await db.all(`SELECT country,count(*) AS count,max(first_at) AS latest,
      sum(CASE WHEN first_at>? THEN 1 ELSE 0 END) AS recentCount,
      CASE WHEN count(*)=1 THEN min(id) END AS id FROM map_shares
      GROUP BY country ORDER BY count DESC,country`,updatedAt-2*day);
    return {total:rows.reduce((n,r)=>n+r.count,0),recentCount:rows.reduce((n,r)=>n+r.recentCount,0),countries:rows,updatedAt};
  }
  async function common(country,column,allowed){
    const rows=await db.all(`SELECT t.value AS label,count(*) AS n FROM map_shares p,json_each(p.${column}) t
      WHERE p.country=? GROUP BY t.value HAVING count(*)>=3 ORDER BY n DESC,t.value LIMIT 5`,country);
    return rows.filter(r=>allowed.includes(r.label));
  }
  async function dreams(q){
    const country=q.get('country')||null,offset=Number(q.get('offset')||0);
    assert(!country||countries.includes(country),400,'invalid_country','Choose a country or region.');
    assert(Number.isSafeInteger(offset)&&offset>=0&&offset<=100000,400,'invalid_offset','Invalid page.');
    await track(false,false);
    // Excerpts come only from the published snapshot, never the private entry.
    const rows=await db.all(`SELECT ${card},substr(p.story,1,160) AS storyExcerpt,
      substr(p.reading,1,160) AS readingExcerpt FROM map_shares p WHERE (? IS NULL OR p.country=?)
      ORDER BY p.first_at DESC,p.id LIMIT 13 OFFSET ?`,country,country,offset);
    const result={items:rows.slice(0,12),more:rows.length>12};
    if(country&&!offset&&rows.length>=10){
      result.symbols=await common(country,'symbols',symbols);
      result.themes=await common(country,'themes',themes);
    }
    return result;
  }
  async function preview(id){
    const row=await db.one('SELECT '+card+' FROM map_shares p WHERE id=?',key(id));
    assert(row,404,'unavailable','This dream is no longer available.');
    await track(false,false);
    return row;
  }
  return {summary,dreams,preview};
}
