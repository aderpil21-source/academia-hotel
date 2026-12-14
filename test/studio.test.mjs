import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {design,pages,palette} from '../assets/design.mjs'
const config={theme:{},pages:{}}
test('all public templates remain unchanged without edits and all 25 brand colors are available',async()=>{
 assert.equal(new Set(palette).size,25)
 for(const name of Object.keys(pages)){
  const src=await readFile(name+'.html','utf8')
  assert.equal(design(src,config,name),src)
 }
})
test('studio renders escaped content, local overrides and only known links and images',()=>{
 const src='<head></head><main><p>Hello</p></main>'
 const id=design(src,config,'index',true).match(/data-edit="([^"]+)"/)[1]
 const p={items:{[id]:{text:'<img onload="bad">' }},theme:{navy:'#A00F33'},blocks:[{title:'News',link:'news'}]}
 const data={theme:{navy:'#29345B'},pages:{index:p}}
 const page=design(src,data,'index')
 assert.ok(page.includes('&lt;img')&&page.includes('news.html')&&page.includes('#A00F33'))
 assert.ok(!design(src,data,'rooms').includes('news.html'))
 for(const patch of [{link:'javascript:bad'},{photo:'../bad'},{theme:{ink:'red;display:none'}}]){
  p.blocks=[patch];assert.throws(()=>design(src,data,'index'))
 }
})
