// Offline content release helper. Only use with a reviewed manifest from the owner.
// No HTTP input, no AI calls and no changes to text, reactions, or map timestamps.
import {Buffer} from 'node:buffer';
import {createHash} from 'node:crypto';

const hash=image=>createHash('sha256').update(Buffer.from(image,'base64')).digest('hex');

export async function publishApprovedArt(db,ownerEmail,manifest,now=Date.now()){
  if(!ownerEmail || !manifest.length)throw Error('Missing publication approval');
  const commands=[];
  for(const item of manifest){
    const {id,title,publishedAt,image,art,oldHash}=item;
    if(!image.startsWith('/9j/') || image.length>1250000 || hash(image)!==item.hash)throw Error('Invalid approved JPEG');
    const current=await db.one(`SELECT p.submitted_at AS revision,p.art_id AS previous,p.in_gallery AS gallery,
      a.image_data AS oldImage FROM shared_posts p JOIN accounts u ON u.id=p.account_id
      LEFT JOIN dream_art a ON a.id=p.art_id AND a.account_id=p.account_id AND a.entry_id=p.entry_id
      WHERE p.id=? AND p.title=? AND p.published_at=? AND p.on_map=1 AND p.status='published'
        AND u.email=? AND NOT EXISTS (SELECT 1 FROM map_history h WHERE h.entry_id=p.entry_id AND h.held=1)`,
      id,title,publishedAt,ownerEmail);
    if(!current)throw Error('Approved public post unavailable');
    if(current.previous===art && current.gallery && hash(current.oldImage)===item.hash)continue;
    if(oldHash ? !current.gallery || !current.oldImage || hash(current.oldImage)!==oldHash
      : current.previous!==null || current.gallery)throw Error('Artwork selection changed');
    // The required entry_id is nullable on deletion, so use the NOT NULL account_id
    // as an optimistic guard. A changed or withdrawn post aborts the entire batch.
    commands.push([`INSERT INTO dream_art
      (id,account_id,entry_id,entry_version,request_key,quota_key,style,model,created_at,consent_version,status,image_data,stored_bytes)
      SELECT ?, (SELECT p.account_id FROM shared_posts p JOIN accounts u ON u.id=p.account_id
        WHERE p.id=? AND p.art_id IS ? AND p.submitted_at=? AND p.title=? AND p.published_at=?
        AND p.on_map=1 AND p.status='published' AND p.in_gallery=? AND u.email=?
        AND (SELECT coalesce(sum(stored_bytes),0) FROM art_usage_all)+?<=160000000),
        (SELECT entry_id FROM shared_posts WHERE id=?),
        (SELECT j.updated_at FROM journal j JOIN shared_posts p ON j.id=p.entry_id AND j.account_id=p.account_id WHERE p.id=?),
        ?,'editorial','auto','openai-imagegen',?,'owner-approved-art-v1','ready',?,?`,
        art,id,current.previous,current.revision,title,publishedAt,Number(current.gallery),ownerEmail,image.length,
        id,id,art,now,image,image.length],
      [`UPDATE shared_posts SET art_id=?,in_gallery=1,submitted_at=max(submitted_at+1,?) WHERE id=?`,art,now,id]);
  }
  if(!commands.length)return 0;
  await db.batch(commands);
  return commands.length/2;
}
