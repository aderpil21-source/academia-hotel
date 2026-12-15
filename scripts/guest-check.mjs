import assert from 'node:assert/strict'
import {HOTEL_PAGE} from '../assets/kontur-booking.mjs'
import {pathToFileURL} from 'node:url'
const studio='https://academia-hotel-studio.aderpil21.workers.dev'
async function get(url,request){
 return request(url,{redirect:'error',signal:AbortSignal.timeout(12000),credentials:'omit'})
}
export async function booking(request=fetch){
 const home=await get('https://ranepa-hotel.ru/',request)
 assert.equal(home.status,200)
 assert.ok((await home.text()).includes('href="'+HOTEL_PAGE+'"'),'Missing hotel reservation link')
 const page=await get(HOTEL_PAGE,request)
 assert.equal(page.status,200,'Booking HTTP '+page.status)
 assert.match(page.headers.get('content-type')||'',/text\/html/i)
 const html=await page.text()
 assert.match(html,/<script\b/i,'Missing booking application')
 assert.doesNotMatch(html,/<title>[^<]*(?:404|not found|access denied|just a moment|ошибка)/i)
}
export async function privatePages(request=fetch){
 for(const path of ['/studio.html','/editor.html','/team','/control/news']){
  const r=await get(studio+path,request)
  assert.ok([401,403].includes(r.status),path+' unexpected status '+r.status)
  assert.match(r.headers.get('cache-control')||'',/no-store/i,path)
  assert.equal(r.headers.get('x-frame-options'),'DENY',path)
  assert.equal(r.headers.get('x-content-type-options'),'nosniff',path)
 }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const check=process.argv[2]==='booking'?booking:privatePages
 for(let i=0;i<2;i++){
  try{await check();console.log(check.name+' OK');break}
  catch(e){if(i)throw e;await new Promise(r=>setTimeout(r,4000))}
 }
}
