import assert from 'node:assert/strict';
import {appendFile} from 'node:fs/promises';
const env=process.env;
const res=await fetch('https://api.cloudflare.com/client/v4/accounts/'+env.CLOUDFLARE_ACCOUNT_ID+'/workers/subdomain',{headers:{Authorization:'Bearer '+env.CLOUDFLARE_API_TOKEN},signal:AbortSignal.timeout(15000)});
assert.ok(res.ok,'Cannot resolve workers.dev subdomain');
const data=await res.json(),subdomain=data.result?.subdomain;
assert.ok(typeof subdomain==='string'&&/^[a-z0-9-]+$/.test(subdomain),'Missing workers.dev subdomain');
const base='https://academia-hotel-reviews.'+subdomain+'.workers.dev';
async function req(path,token){
 return fetch(base+path,{headers:token?{Authorization:'Bearer '+token}:{},redirect:'error',signal:AbortSignal.timeout(15000)});
}
let health;
for(let i=0;i<6;i++){
 try{health=await req('/healthz');if(health.ok)break;}catch{}
 await new Promise(r=>setTimeout(r,5000));
}
assert.ok(health?.ok,'Live Worker unavailable');
assert.equal((await req('/admin')).status,200);
assert.equal((await req('/admin/api/session')).status,401,'Admin must deny anonymous requests');
const mod=await req('/admin/api/session',env.ADMIN_MODERATOR_TOKEN);
assert.equal(mod.status,200);assert.equal((await mod.json()).role,'moderator');
if(env.ADMIN_VIEWER_TOKEN){
 const viewer=await req('/admin/api/session',env.ADMIN_VIEWER_TOKEN);
 assert.equal(viewer.status,200);assert.equal((await viewer.json()).role,'viewer');
}
for(const path of ['/admin/api/reviews','/admin/api/alerts','/admin/api/analytics','/admin/api/audit','/admin/api/sync-journal','/admin/api/hospitality']){
 const response=await req(path,env.ADMIN_MODERATOR_TOKEN);
 assert.equal(response.status,200,'Endpoint failed: '+path);
}
const guest=await req('/api/v1/guest-review');assert.equal(guest.status,200);
assert.equal((await guest.json()).enabled,false,'Guest form must stay disabled until approved');
const publicReviews=await req('/api/v1/reviews');assert.equal(publicReviews.status,200);
assert.equal((await publicReviews.json()).acceptsSubmissions,false);
const summary='Live Worker checks passed. Admin: '+base+'/admin';
console.log(summary);
if(env.GITHUB_STEP_SUMMARY)await appendFile(env.GITHUB_STEP_SUMMARY,summary+'\n');
