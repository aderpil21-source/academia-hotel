import {normalizeReview} from '../reviews/validation.mjs';
import {guestHTML,guestJS,guestCSS} from './guest-feedback-ui.mjs';
const security={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','X-Robots-Tag':'noindex,nofollow','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self';script-src 'self';style-src 'self';img-src 'self';connect-src 'self';object-src 'none';base-uri 'none';frame-ancestors 'none';form-action 'none'"};
const json=(status,body)=>new Response(JSON.stringify(body),{status,headers:{...security,'Content-Type':'application/json; charset=utf-8'}});
const asset=(body,type)=>new Response(body,{headers:{...security,'Content-Type':type+'; charset=utf-8'}});
export function guestReviewConfiguration(env){
  if(env.REVIEWS_ENABLE_SUBMISSIONS!=='true'||env.REVIEWS_GUEST_ENABLED!=='true')return null;
  try{
    const u=new URL(env.REVIEWS_GUEST_POLICY_URL),v=env.REVIEWS_GUEST_POLICY_VERSION;
    if(u.protocol!=='https:'||u.username||u.password||typeof v!=='string'||!/^[A-Za-z0-9._-]{1,60}$/.test(v))return null;
    return {policyUrl:u.href,policyVersion:v};
  }catch{return null;}
}
export async function handleGuestFeedback(request,env){
  const u=new URL(request.url),path=u.pathname;
  if(path==='/feedback'||path==='/feedback/')return request.method==='GET'?asset(guestHTML,'text/html'):json(405,{error:'method'});
  if(path==='/feedback/app.js'&&request.method==='GET')return asset(guestJS,'text/javascript');
  if(path==='/feedback/app.css'&&request.method==='GET')return asset(guestCSS,'text/css');
  if(path!=='/api/v1/guest-review')return json(404,{error:'not_found'});
  const config=guestReviewConfiguration(env);
  if(request.method==='GET')return json(200,config?{enabled:true,...config}:{enabled:false});
  if(request.method!=='POST')return json(405,{error:'method'});
  return submitGuestReview(request,env,u.origin);
}

/** A single write path: both endpoints enforce the same consent and policy. */
export async function submitGuestReview(request,env,expectedOrigin){
  const config=guestReviewConfiguration(env);
  if(!config)return json(503,{error:'disabled'});
  if(!expectedOrigin||request.headers.get('Origin')!==expectedOrigin)return json(403,{error:'origin'});
  if(request.headers.get('Content-Type')?.split(';')[0].trim()!=='application/json')return json(415,{error:'content_type'});
  const address=request.headers.get('CF-Connecting-IP');
  if(!address)return json(403,{error:'address'});
  try{
    if(!(await env.REVIEW_RATE.limit({key:'review:'+address})).success)return json(429,{error:'rate_limited'});
    const reader=request.body?.getReader();if(!reader)return json(400,{error:'body'});
    const chunks=[];let size=0;
    try{for(;;){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>12288){await reader.cancel();return json(413,{error:'size'});}chunks.push(value);}}finally{reader.releaseLock();}
    let data;try{data=JSON.parse(await new Blob(chunks).text());}catch{return json(400,{error:'json'});}
    if(!data||typeof data!=='object'||Array.isArray(data)||Object.keys(data).some(k=>!['name','rating','text','consent','policyVersion'].includes(k))||data.consent!==true)return json(422,{error:'consent'});
    if(data.policyVersion!==config.policyVersion)return json(409,{error:'policy_changed'});
    const r=normalizeReview(data);if(!r)return json(422,{error:'review'});
    const now=new Date().toISOString();
    const fingerprint=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([r.name,r.rating,r.text])))),b=>b.toString(16).padStart(2,'0')).join('');
    await env.REVIEWS_DB.prepare('INSERT INTO reviews(id,name,rating,body,created_at,fingerprint,guest_consent_version,guest_consent_at) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(fingerprint) DO NOTHING').bind(crypto.randomUUID(),r.name,r.rating,r.text,now,fingerprint,config.policyVersion,now).run();
    return json(202,{status:'pending'});
  }catch(error){console.error('Guest feedback failed',error.name);return json(503,{error:'unavailable'});}
}

