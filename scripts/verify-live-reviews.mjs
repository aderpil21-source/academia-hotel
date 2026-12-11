import assert from 'node:assert/strict';
import {LIVE_ENDPOINT,SITE_ORIGIN,fetchPublishedReviews} from '../assets/live-reviews.mjs';
const base=process.env.PAGES_URL||SITE_ORIGIN+'/academia-hotel/';
for(const page of ['index.html','about.html']){
 const url=new URL(page,base.endsWith('/')?base:base+'/');
 let passed=false;
 for(let i=0;i<6;i++){
  try{
   const res=await fetch(url.href+'?reviewcheck='+Date.now(),{cache:'no-store',signal:AbortSignal.timeout(10000)});
   const html=await res.text();
   if(res.ok&&html.includes('reviews.js?v=domain-12')&&html.includes("connect-src 'self' https://academia-hotel-reviews.aderpil21.workers.dev")){passed=true;break;}
  }catch{}
  await new Promise(r=>setTimeout(r,3000));
 }
 assert.ok(passed,'Published page does not include live review configuration: '+page);
}
const snapshotUrl=new URL('assets/published-reviews.json',base.endsWith('/')?base:base+'/');
const snapshotResponse=await fetch(snapshotUrl,{cache:'no-store',signal:AbortSignal.timeout(10000)});
assert.ok(snapshotResponse.ok,'Published review snapshot is missing');
const snapshot=await snapshotResponse.json();
assert.ok(Array.isArray(snapshot.own)&&Array.isArray(snapshot.external),'Published review snapshot is invalid');
const result=await fetchPublishedReviews(LIVE_ENDPOINT,async(url,opts)=>{
 const res=await fetch(url,{...opts,headers:{Origin:SITE_ORIGIN}});
 assert.equal(res.headers.get('Access-Control-Allow-Origin'),SITE_ORIGIN,'Worker CORS mismatch');
 return res;
});
assert.equal(result.incomplete,false,'Live API unavailable or incomplete');
assert.equal(result.acceptsSubmissions,false,'Guest submission must remain disabled');
console.log('Public review API and Pages configuration verified; approved records: '+(result.own.length+result.external.length));
