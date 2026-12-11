import {ADMIN_RELEASE} from './admin-release.mjs';
import {shortPasswordRole} from './admin-password.mjs';
import {loadHospitality} from './hospitality-admin.mjs';
import {hospitalityUISource} from './hospitality-ui.mjs';
import {loadSyncJournal} from './sync-journal.mjs';
import {syncJournalUISource} from './sync-journal-ui.mjs';
import {listAlerts,markAlertRead} from './review-alerts.mjs';
import {alertsUISource} from './alerts-ui.mjs';
import {generateReply} from './reply-ai.mjs';
import {replyCoreSource,assistantUISource} from './reply-ui-source.mjs';
import {loadAnalytics} from './reputation-analytics.mjs';
import {analyticsUISource} from './analytics-ui.mjs';
import {prepareImport,saveImport,MAX_IMPORT_BYTES} from './review-import.mjs';
import {importUI} from './import-ui.mjs';
import {importParserSource} from './import-parser-source.mjs';
import {adminHTML,adminJS,adminCSS} from './admin-ui.mjs';

const secretOk=s=>typeof s==='string'&&s.length>=32&&s.length<=256;
const headers={
  'Cache-Control':'no-store, max-age=0, must-revalidate',
  'X-Admin-Release':ADMIN_RELEASE,
  'X-Content-Type-Options':'nosniff',
  'X-Frame-Options':'DENY',
  'Referrer-Policy':'no-referrer',
  'X-Robots-Tag':'noindex, nofollow',
  'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"
};
function json(status,data){return new Response(JSON.stringify(data),{status,headers:{...headers,'Content-Type':'application/json; charset=utf-8'}});}
function asset(body,type){return new Response(body,{headers:{...headers,'Content-Type':type+'; charset=utf-8'}});}
async function equalSecret(a,b){
  if(!secretOk(a)||!secretOk(b))return false;
  const [x,y]=await Promise.all([a,b].map(s=>crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))));
  let diff=0;const p=new Uint8Array(x),q=new Uint8Array(y);
  for(let i=0;i<p.length;i++)diff|=p[i]^q[i];
  return diff===0;
}
async function roleOf(request,env){
  const token=request.headers.get('Authorization')?.match(/^Bearer ([^\s]+)$/)?.[1];
  if(await equalSecret(token,env.ADMIN_MODERATOR_TOKEN))return 'moderator';
  if(await equalSecret(token,env.ADMIN_VIEWER_TOKEN))return 'viewer';
  if(env.ADMIN_MODERATOR_PASSWORD){try{return await shortPasswordRole(request,env,token);}catch{return 'limited';}}
  return null;
}
export async function handleAdmin(request,env){
  const url=new URL(request.url),path=url.pathname;
  if(path==='/admin'||path==='/admin/'){
    if(request.method!=='GET')return json(405,{error:'method_not_allowed'});
    return asset(adminHTML,'text/html');
  }
  if(path==='/admin/app.js'&&request.method==='GET')return asset(adminJS,'text/javascript');
  if(path==='/admin/import.js'&&request.method==='GET')return asset(importParserSource+'\n'+importUI,'text/javascript');
  if(path==='/admin/analytics.js'&&request.method==='GET')return asset(analyticsUISource,'text/javascript');
  if(path==='/admin/assistant.js'&&request.method==='GET')return asset(replyCoreSource+'\n'+assistantUISource,'text/javascript');
  if(path==='/admin/alerts.js'&&request.method==='GET')return asset(alertsUISource,'text/javascript');
  if(path==='/admin/sync-journal.js'&&request.method==='GET')return asset(syncJournalUISource,'text/javascript');
  if(path==='/admin/hospitality.js'&&request.method==='GET')return asset(hospitalityUISource,'text/javascript');
  if(path==='/admin/app.css'&&request.method==='GET')return asset(adminCSS,'text/css');
  if(!path.startsWith('/admin/api/'))return json(404,{error:'not_found'});
  if(!secretOk(env.ADMIN_MODERATOR_TOKEN)&&!secretOk(env.ADMIN_VIEWER_TOKEN))return json(503,{error:'admin_not_configured'});
  const origin=request.headers.get('Origin');
  if(origin&&origin!==url.origin)return json(403,{error:'origin'});
  const role=await roleOf(request,env);
  if(role==='limited')return json(429,{error:'rate_limited'});
  if(!role||role==='invalid'){
    const address=request.headers.get('CF-Connecting-IP');
    if(address&&env.REVIEW_RATE&&!(await env.REVIEW_RATE.limit({key:'admin-auth:'+address})).success)return json(429,{error:'rate_limited'});
    return json(401,{error:'unauthorized'});
  }
  try{
    if(path==='/admin/api/session'&&request.method==='GET')return json(200,{role});
    if(path==='/admin/api/reviews'&&request.method==='GET'){
      const status=url.searchParams.get('status')||'pending';
      const offset=Number(url.searchParams.get('offset')??0);
      if(!['pending','approved','rejected'].includes(status)||!Number.isSafeInteger(offset)||offset<0)return json(400,{error:'invalid_filter'});
      const {results}=await env.REVIEWS_DB.prepare('SELECT id,name,rating,body AS text,created_at AS createdAt,status FROM reviews WHERE status=? ORDER BY created_at DESC,id DESC LIMIT 51 OFFSET ?').bind(status,offset).all();
      return json(200,{reviews:results.slice(0,50),nextOffset:results.length>50?offset+50:null,role});
    }
    if(path==='/admin/api/audit'&&request.method==='GET'){
      const {results}=await env.REVIEWS_DB.prepare('SELECT review_id,old_status,new_status,reason,actor,occurred_at FROM admin_review_audit ORDER BY id DESC LIMIT 100').all();
      return json(200,{events:results});
    }
    if(path==='/admin/api/alerts'&&request.method==='GET'){
      const filter=url.searchParams.get('filter')||'unread',offset=Number(url.searchParams.get('offset')??0);
      if(!['unread','all'].includes(filter)||!Number.isSafeInteger(offset)||offset<0)return json(400,{error:'invalid_filter'});
      return json(200,await listAlerts(env.REVIEWS_DB,filter==='unread',offset));
    }
    if(path==='/admin/api/alerts/read'&&request.method==='POST'){
      if(role!=='moderator'||origin!==url.origin)return json(403,{error:'forbidden'});
      if(request.headers.get('Content-Type')?.split(';')[0].trim()!=='application/json')return json(415,{error:'content_type'});
      const reader=request.body?.getReader();if(!reader)return json(400,{error:'invalid_body'});
      const chunks=[];let size=0;
      try{for(;;){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>1024){await reader.cancel();return json(413,{error:'size'});}chunks.push(value);}}finally{reader.releaseLock();}
      let data;try{data=JSON.parse(await new Blob(chunks).text());}catch{return json(400,{error:'invalid_json'});}
      if(typeof data?.id!=='string'||!data.id||data.id.length>150)return json(422,{error:'invalid_id'});
      return json(200,{changed:await markAlertRead(env.REVIEWS_DB,data.id)});
    }
    if(path==='/admin/api/sync-journal'&&request.method==='GET')return json(200,await loadSyncJournal(env.REVIEWS_DB));
    if(path==='/admin/api/hospitality'&&request.method==='GET')return json(200,await loadHospitality());
    if(path==='/admin/api/analytics'&&request.method==='GET')return json(200,await loadAnalytics(env.REVIEWS_DB));
    if(path==='/admin/api/sources'&&request.method==='GET'){
      // Fetch only the fixed public snapshot, not an operator-supplied URL.
      const res=await fetch('https://aderpil21-source.github.io/academia-hotel/assets/review-snapshot.json',{redirect:'error',signal:AbortSignal.timeout(8000)});
      if(!res.ok)return json(502,{error:'snapshot_unavailable'});
      const s=await res.json();
      return json(200,{ratings:s.ratings??[],coverage:s.sourceStatus??{},importedCount:Array.isArray(s.reviews)?s.reviews.length:0});
    }
    if(path==='/admin/api/reply'&&request.method==='POST'){
      if(role!=='moderator')return json(403,{error:'insufficient_role'});
      if(origin!==url.origin)return json(403,{error:'origin'});
      if(request.headers.get('Content-Type')?.split(';')[0].trim()!=='application/json')return json(415,{error:'content_type'});
      const reader=request.body?.getReader();if(!reader)return json(400,{error:'invalid_body'});
      const chunks=[];let size=0;
      try{for(;;){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>4096){await reader.cancel();return json(413,{error:'size'});}chunks.push(value);}}finally{reader.releaseLock();}
      let data;try{data=JSON.parse(await new Blob(chunks).text());}catch{return json(400,{error:'invalid_json'});}
      if(!data||Object.keys(data).some(k=>k!=='brief'))return json(422,{error:'invalid_brief'});
      try{return json(200,await generateReply(env,data.brief));}catch(e){if(e.message==='invalid_brief')return json(422,{error:'invalid_brief'});throw e;}
    }
    if(path==='/admin/api/import'&&request.method==='POST'){
      if(role!=='moderator')return json(403,{error:'insufficient_role'});
      if(origin!==url.origin)return json(403,{error:'origin'});
      if(request.headers.get('Content-Type')?.split(';')[0].trim()!=='application/json')return json(415,{error:'content_type'});
      const reader=request.body?.getReader();
      if(!reader)return json(400,{error:'invalid_body'});
      const chunks=[];let size=0;
      try{for(;;){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>MAX_IMPORT_BYTES){await reader.cancel();return json(413,{error:'size'});}chunks.push(value);}}finally{reader.releaseLock();}
      let data;try{data=JSON.parse(await new Blob(chunks).text());}catch{return json(400,{error:'invalid_json'});}
      if(!data||!['preview','private','publish'].includes(data.mode)||!Array.isArray(data.rows)||!data.rows.length||data.rows.length>50)return json(422,{error:'invalid_batch'});
      if(data.mode!=='preview'&&data.confirmed!==true)return json(422,{error:'confirmation_required'});
      if(data.mode==='publish'&&data.publishAuthorized!==true)return json(422,{error:'publication_rights_required'});
      const result=data.mode==='preview'?await prepareImport(env.REVIEWS_DB,data.rows):await saveImport(env.REVIEWS_DB,data.rows,data.mode==='publish');
      return json(result.errors.length?422:200,{valid:result.valid.length,duplicates:result.duplicates,errors:result.errors,inserted:result.inserted??0});
    }
    if(path==='/admin/api/moderate'&&request.method==='POST'){
      if(role!=='moderator')return json(403,{error:'insufficient_role'});
      if(origin!==url.origin)return json(403,{error:'origin'});
      if(request.headers.get('Content-Type')?.split(';')[0].trim()!=='application/json')return json(415,{error:'content_type'});
      const reader=request.body?.getReader();
      if(!reader)return json(400,{error:'invalid_body'});
      const bytes=new Uint8Array(4096);let size=0;
      try{for(;;){const {value,done}=await reader.read();if(done)break;if(size+value.length>bytes.length){await reader.cancel();return json(413,{error:'size'});}bytes.set(value,size);size+=value.length;}}finally{reader.releaseLock();}
      let data;try{data=JSON.parse(new TextDecoder().decode(bytes.subarray(0,size)));}catch{return json(400,{error:'invalid_json'});}
      const {id,action,reason}=data||{};
      const allowed=['spam','personal_data','abuse','unrelated','duplicate'];
      if(typeof id!=='string'||!id||id.length>128||!['approve','reject'].includes(action)||(action==='reject'&&!allowed.includes(reason)))return json(422,{error:'invalid_action'});
      const target=action==='approve'?'approved':'rejected';
      // Trigger records the status change in the same SQLite transaction.
      const result=await env.REVIEWS_DB.prepare("UPDATE reviews SET status=?,moderated_by=?,moderation_reason=? WHERE id=? AND status='pending'").bind(target,role,action==='approve'?'publish':reason,id).run();
      return result.meta.changes===1?json(200,{status:target}):json(409,{error:'review_not_pending'});
    }
    return json(404,{error:'not_found'});
  }catch(error){console.error('Admin request failed',error.name);return json(503,{error:'temporarily_unavailable'});}
}
