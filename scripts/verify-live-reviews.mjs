import {createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {publicReviewsAsset} from './public-reviews-asset.mjs';
import {SITE_ORIGIN} from '../assets/live-reviews.mjs';
const base=process.env.PAGES_URL||SITE_ORIGIN+'/academia-hotel/';
for(const page of ['index.html','about.html']){
 const source=await readFile(new URL('../'+page,import.meta.url),'utf8');
 const expectedScript=publicReviewsAsset(source).match(/src="assets\/reviews\.js\?v=[\w.-]+"/)?.[0];
 assert.ok(expectedScript,'Missing versioned reviews script: '+page);
 const digest=createHash('sha384').update(await readFile(new URL('../assets/reviews.js',import.meta.url))).digest()
 const version=digest.toString('hex').slice(0,16)
 const protectedScript=expectedScript.slice(0,-1)+'&amp;rev='+version+'" integrity="sha384-'+digest.toString('base64')+'"'
 const url=new URL(page,base.endsWith('/')?base:base+'/');
 let passed=false;
 for(let i=0;i<6;i++){
  try{
   const res=await fetch(url.href+'?reviewcheck='+Date.now(),{cache:'no-store',signal:AbortSignal.timeout(10000)});
   const html=await res.text();
   if(res.ok&&html.includes(protectedScript)&&html.includes('data-reviews-mode="snapshot"')&&!html.includes('https://academia-hotel-reviews.aderpil21.workers.dev')){passed=true;break;}
  }catch{}
  await new Promise(r=>setTimeout(r,3000));
 }
 assert.ok(passed,'Published page does not include same-origin review configuration: '+page);
}
const snapshotUrl=new URL('assets/published-reviews.json',base.endsWith('/')?base:base+'/');
const snapshotResponse=await fetch(snapshotUrl,{cache:'no-store',signal:AbortSignal.timeout(10000)});
assert.ok(snapshotResponse.ok,'Published review snapshot is missing');
const snapshot=await snapshotResponse.json();
assert.ok(Array.isArray(snapshot.own)&&Array.isArray(snapshot.external),'Published review snapshot is invalid');
console.log('Pages uses a validated same-origin public review snapshot; no browser dependency on Workers.');
