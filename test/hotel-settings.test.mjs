import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,readFile,writeFile,copyFile,mkdir,rm} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {localize} from '../scripts/localize.mjs'
async function build(t,hotel){
 const dir=await mkdtemp(join(tmpdir(),'hotel-settings-'))
 t.after(()=>rm(dir,{recursive:true,force:true}))
 await mkdir(join(dir,'assets'))
 for(const page of ['index.html','rooms.html'])await copyFile(page,join(dir,page))
 await writeFile(join(dir,'assets/studio.json'),JSON.stringify({pages:{index:{hotel}}}))
 await localize(dir)
 return f=>readFile(join(dir,f),'utf8')
}
test('Flight does not request video on initial load',async t=>{
 const read=await build(t,{})
 for(const prefix of ['','de-','pl-','en-','zh-']){
   const html=await read(prefix+'index.html')
   assert.match(html,/data-flight="assets\/flight.mp4"/)
   assert.match(html,/<video controls playsinline preload="none"/)
   assert.doesNotMatch(html,/src="[^"]*\.mp4"/)
   assert.doesNotMatch(await read(prefix+'rooms.html'),/data-flight=/)
 }
})
test('hotel settings are escaped, scoped and applied at build time',async t=>{
 const read=await build(t,{film:false,prices:{'standard.single.0':2601},answers:[{lang:'ru',question:'Тест',answer:'<script>invalid()</script>'}],translations:[{lang:'en',original:'Rooms and rates',translation:'Rooms & prices'}]})
 const ru=await read('index.html'), en=await read('en-rooms.html')
 assert.doesNotMatch(ru,/data-flight=|<script>invalid/)
 assert.match(ru,/hotel-answers/)
 assert.match(en,/Rooms &amp; prices/)
 assert.match(en,/2,601/)
 assert.doesNotMatch(en,/hotel-answers/)
 assert.match(en,/hotel-prices/)
})
test('bad prices block publication',async t=>{
 for(const key of ['standard.single.4','__proto__.double.1','sport30.bed.0']){
   await assert.rejects(build(t,{prices:{[key]:key.startsWith('sport')?-1:1000}}),/цену/)
 }
})
