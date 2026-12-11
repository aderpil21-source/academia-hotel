import {safeSource,ratingValue} from '../assets/review-catalog.mjs';

export const MAX_IMPORT_ROWS=50;
export const MAX_IMPORT_BYTES=512*1024;
const fields=['source','url','name','rating','maxRating','createdAt','text','id','summary','ratingOnly'];
const clean=s=>String(s??'').normalize('NFC').trim().replace(/\s+/g,' ');
function flag(v){return v===true||v==='true'||v==='1'||v===1;}
function numeric(v){if(typeof v==='number')return v;if(typeof v==='string'&&/^\d+(?:[.,]\d+)?$/.test(v.trim()))return Number(v.trim().replace(',','.'));return NaN;}
async function hash(v){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v))),b=>b.toString(16).padStart(2,'0')).join('');}
export async function normalizeImport(row){
  if(!row||typeof row!=='object'||Array.isArray(row)||Object.keys(row).some(k=>!fields.includes(k)))throw Error('unknown_fields');
  const source=clean(row.source),name=clean(row.name)||'Гость',date=clean(row.createdAt);
  const rating=numeric(row.rating),maxRating=numeric(row.maxRating),url=safeSource({source,url:clean(row.url)});
  const text=typeof row.text==='string'?row.text.normalize('NFC').trim():'';
  const ratingOnly=flag(row.ratingOnly),summary=flag(row.summary);
  if(!url||url.length>2048||name.length>60||ratingValue({rating,maxRating},null)===null||
    !/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2}))?$/.test(date)||
    !Number.isFinite(Date.parse(date))||Date.parse(date)>Date.now()+86400000||
    date.slice(0,10)!==new Date(date.slice(0,10)+'T00:00:00Z').toISOString().slice(0,10)||
    text.length>6000||(!ratingOnly&&!text)||(ratingOnly&&text)|| (ratingOnly&&summary))throw Error('invalid_review');
  const createdAt=new Date(date).toISOString();
  const externalId=clean(row.id);
  if(externalId.length>200)throw Error('invalid_id');
  const fingerprint=await hash(JSON.stringify([source,clean(name).toLocaleLowerCase('ru'),createdAt,rating/maxRating,clean(text).toLocaleLowerCase('ru'),ratingOnly]));
  const id=await hash(JSON.stringify([source,externalId||fingerprint]));
  return {id,fingerprint,source,url,name,rating,maxRating,createdAt,text,summary,ratingOnly};
}
export async function prepareImport(db,rows){
  if(!Array.isArray(rows)||!rows.length||rows.length>MAX_IMPORT_ROWS)throw Error('invalid_batch');
  const valid=[],errors=[],seen=new Set();let duplicates=0;
  for(let i=0;i<rows.length;i++){
    let r;try{r=await normalizeImport(rows[i]);}catch(e){errors.push({row:i+1,error:e.message==='unknown_fields'?'unknown_fields':'invalid_review'});continue;}
    if(seen.has(r.id)||seen.has(r.fingerprint)){duplicates++;continue;}
    seen.add(r.id);seen.add(r.fingerprint);
    const existing=await db.prepare('SELECT id FROM imported_reviews WHERE id=? OR fingerprint=? LIMIT 1').bind(r.id,r.fingerprint).first();
    if(existing){duplicates++;continue;}
    valid.push(r);
  }
  return {valid,errors,duplicates};
}
export async function saveImport(db,rows,publish=false){
  const prepared=await prepareImport(db,rows);
  if(prepared.errors.length)return {...prepared,inserted:0};
  if(!prepared.valid.length)return {...prepared,inserted:0};
  const batchId=crypto.randomUUID();
  const statements=prepared.valid.map(r=>db.prepare('INSERT INTO imported_reviews(id,fingerprint,source,url,name,rating,max_rating,created_at,body,summary,rating_only,status,batch_id) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING').bind(r.id,r.fingerprint,r.source,r.url,r.name,r.rating,r.maxRating,r.createdAt,r.text,Number(r.summary),Number(r.ratingOnly),publish?'approved':'private',batchId));
  statements.push(db.prepare('INSERT INTO review_import_batches(id,requested_count,mode,created_at) VALUES(?,?,?,?)').bind(batchId,prepared.valid.length,publish?'publish':'private',new Date().toISOString()));
  const results=await db.batch(statements);
  const inserted=results.slice(0,-1).reduce((sum,r)=>sum+Number(r.meta.changes||0),0);
  return {...prepared,inserted,duplicates:prepared.duplicates+prepared.valid.length-inserted,batchId};
}
export async function listPublishedImports(db,offset){
  const {results}=await db.prepare("SELECT id,source,url,name,rating,max_rating AS maxRating,created_at AS createdAt,body AS text,summary,rating_only AS ratingOnly FROM imported_reviews WHERE status='approved' ORDER BY rating*1.0/max_rating DESC,created_at DESC,id DESC LIMIT 51 OFFSET ?").bind(offset).all();
  return {reviews:results.slice(0,50).map(r=>({...r,summary:!!r.summary,ratingOnly:!!r.ratingOnly})),hasNext:results.length>50};
}
