import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
test('gallery contains only selected, unique photos',async()=>{
 const html=await readFile('gallery.html','utf8')
 const ids=Array.from(html.matchAll(/href="assets\/gallery\/(\d+)\.webp"/g),m=>m[1])
 assert.deepEqual(ids.sort(),["04","05","06","07","08","10","11","12","13","14","15","19","20","21","22","23","24","26","27","31","36","37","38","45","46","47"])
 const hashes=await Promise.all(ids.map(async id=>createHash('sha256').update(await readFile('assets/gallery/'+id+'.webp')).digest('hex')))
 assert.equal(new Set(hashes).size,ids.length)
})
