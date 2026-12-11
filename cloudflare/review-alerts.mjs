import {safeSource,ratingValue} from '../assets/review-catalog.mjs';
import {normalizeImport} from './review-import.mjs';
const SNAPSHOT='https://aderpil21-source.github.io/academia-hotel/assets/review-snapshot.json';
const digest=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v))),b=>b.toString(16).padStart(2,'0')).join('');
export async function collectSnapshotAlerts(db,snapshot,now=new Date().toISOString()){
 if(!Array.isArray(snapshot?.reviews)||snapshot.reviews.length>10000)throw Error('snapshot_invalid');
 const candidates=[],seen=new Set();
 // Validate before writing: an incomplete scan must not be reported as successful.
 for(const r of snapshot.reviews){
  const score=ratingValue(r);
  if(score===null)throw Error('snapshot_invalid_rating');
  if(score>=0.8)continue;
  const url=safeSource(r);
  if(!url)throw Error('snapshot_invalid_source');
  let normalized;
  try{normalized=await normalizeImport({source:r.source,url,name:r.name,rating:r.rating,maxRating:r.maxRating??5,createdAt:r.createdAt,text:r.ratingOnly?'':r.text,id:r.id,summary:!!r.summary,ratingOnly:!!r.ratingOnly});}catch{throw Error('snapshot_invalid_review');}
  const fingerprint=normalized.fingerprint;
  const stable=typeof r.id==='string'&&r.id.trim()?await digest(JSON.stringify([r.source,r.id])):fingerprint;
  if(seen.has(stable))continue;seen.add(stable);
  candidates.push({id:'external:'+fingerprint,stable,source:r.source,score:score*5,date:normalized.createdAt,url});
 }
 const initialized=await db.prepare("SELECT value FROM review_alert_state WHERE key='snapshot_initialized'").first();
 let inserted=0;
 for(let i=0;i<candidates.length;i+=40){
  const statements=candidates.slice(i,i+40).flatMap(r=>[
   db.prepare("INSERT INTO review_alerts(id,source,rating5,review_date,detected_at,read_at,origin,source_url) SELECT ?,?,?,?,?,?,'snapshot',? WHERE NOT EXISTS(SELECT 1 FROM review_alert_state WHERE key=?) ON CONFLICT(id) DO NOTHING").bind(r.id,r.source,r.score,r.date,now,initialized?null:now,r.url,'seen:'+r.stable),
   db.prepare("INSERT INTO review_alert_state(key,value) VALUES(?,?) ON CONFLICT(key) DO NOTHING").bind('seen:'+r.stable,now)
  ]);
  const results=await db.batch(statements);
  inserted+=results.filter((_,index)=>index%2===0).reduce((sum,r)=>sum+Number(r.meta.changes||0),0);
 }
 await db.batch([
  db.prepare("INSERT INTO review_alert_state(key,value) VALUES('snapshot_initialized',?) ON CONFLICT(key) DO NOTHING").bind(now),
  db.prepare("INSERT INTO review_alert_state(key,value) VALUES('last_success',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(now),
  db.prepare("INSERT INTO review_alert_state(key,value) VALUES('last_error','') ON CONFLICT(key) DO UPDATE SET value=''")
 ]);
 return {inserted,baseline:!initialized};
}
export async function syncSnapshotAlerts(env,fetcher=fetch){
 const db=env.REVIEWS_DB;
 try{
  const response=await fetcher(SNAPSHOT,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw Error('snapshot_http_'+response.status);
  return await collectSnapshotAlerts(db,await response.json());
 }catch(e){
  await db.prepare("INSERT INTO review_alert_state(key,value) VALUES('last_error',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(String(e.message).startsWith('snapshot_')?String(e.message).slice(0,100):'snapshot_unavailable').run();
  throw e;
 }
}
export async function listAlerts(db,unreadOnly=true,offset=0){
 const filter=unreadOnly?'WHERE read_at IS NULL':'';
 const {results}=await db.prepare('SELECT id,source,rating5,review_date,detected_at,read_at,origin,source_url FROM review_alerts '+filter+' ORDER BY detected_at DESC,id DESC LIMIT 51 OFFSET ?').bind(offset).all();
 const count=await db.prepare('SELECT count(*) AS n FROM review_alerts WHERE read_at IS NULL').first();
 const {results:state}=await db.prepare("SELECT key,value FROM review_alert_state WHERE key IN ('last_success','last_error')").all();
 const s=Object.fromEntries(state.map(r=>[r.key,r.value]));
 return {alerts:results.slice(0,50),nextOffset:results.length>50?offset+50:null,unread:Number(count.n),lastSuccess:s.last_success??null,lastError:s.last_error||null};
}
export async function markAlertRead(db,id){
 if(typeof id!=='string'||id.length>150||!id)throw Error('invalid_id');
 const result=await db.prepare("UPDATE review_alerts SET read_at=? WHERE id=? AND read_at IS NULL").bind(new Date().toISOString(),id).run();
 return Number(result.meta.changes)===1;
}
