import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {snapshot,restore} from '../scripts/news-copy.mjs'
import {booking,privatePages} from '../scripts/guest-check.mjs'
import {HOTEL_PAGE} from '../assets/kontur-booking.mjs'
import worker from '../internal/github.mjs'
test('public news export restores without overwriting and detects damage',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'hotel-news-'))
 t.after(()=>rm(dir,{recursive:true,force:true}))
 const data=await readFile(new URL('../assets/news.json',import.meta.url),'utf8')
 await snapshot(dir+'/copy',async()=>new Response(data))
 await restore(dir+'/copy',dir+'/out')
 assert.deepEqual(JSON.parse(await readFile(dir+'/out','utf8')),JSON.parse(data))
 await assert.rejects(restore(dir+'/copy',dir+'/out'),/EEXIST/)
 await writeFile(dir+'/copy/news.json','[]')
 await assert.rejects(restore(dir+'/copy',dir+'/second'),/Checksum/)
})
test('booking monitor only reads the hotel and Kontur',async()=>{
 const get=async(url,options)=>{
  assert.equal(options.redirect,'error')
  assert.equal(options.method??'GET','GET')
  if(url===HOTEL_PAGE)return new Response('<script src="app.js"></script>',{headers:{'Content-Type':'text/html'}})
  assert.equal(url,'https://ranepa-hotel.ru/')
  return new Response('<a href="'+HOTEL_PAGE+'">Book</a>')
 }
 await booking(get)
 await assert.rejects(booking(async()=>new Response('error',{status:503})))
})
test('studio refuses anonymous views and cross-site changes',async()=>{
 await privatePages(url=>worker.fetch(new Request(url),{}))
 await assert.rejects(privatePages(async()=>new Response('unexpected')))
 const r=await worker.fetch(new Request('https://studio.example/auth/start',{method:'POST',headers:{Origin:'https://studio.example','Sec-Fetch-Site':'cross-site'}}),{})
 assert.equal(r.status,403)
})
