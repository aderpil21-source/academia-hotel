import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {downloadScript} from '../internal/news-export.mjs'
test('owner export validates saved bytes, deduplicates slides and marks only complete copies',async()=>{
 const context={document:{querySelector:()=>({})},TextEncoder,AbortSignal,crypto}
 runInNewContext(downloadScript,context)
 const id=crypto.randomUUID()
 const posts=[{media:[{id,kind:'photo'},{id,kind:'photo'}]}]
 const request=async path=>path==='/assets/news.json'?Response.json(posts):new Response('picture',{headers:{'content-type':'image/jpeg','content-length':'7'}})
 const saved=new Map()
 let damage=false
 const folder={getDirectoryHandle:async()=>({getFileHandle:async name=>({
  createWritable:async()=>({write:async data=>saved.set(name,data),close:async()=>{}}),
  getFile:async()=>new Blob([damage&&name.endsWith('.jpg')?'broken':saved.get(name)])
 })})}
 const result=await context.exportNews(folder,request)
 assert.equal(result.media,1)
 assert.equal(saved.size,3)
 assert.equal(JSON.parse(new TextDecoder().decode(saved.get('verified.json')))[1].name,id+'.jpg')
 saved.clear()
 damage=true
 await assert.rejects(context.exportNews(folder,request),/Checksum/)
 assert.ok(!saved.has('verified.json'))
})
