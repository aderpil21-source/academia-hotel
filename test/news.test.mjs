import test from 'node:test'
import assert from 'node:assert/strict'
import {validate,render,ordered} from '../assets/news.mjs'
import {publish} from '../scripts/news-build.mjs'
import {mkdtemp,readFile,cp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
const posts=JSON.parse(await readFile('assets/news.json','utf8')),a=posts[0]
test('news restricts filenames, covers, destinations, IDs and escapes markup',()=>{
 for(const patch of [{id:'../test'},{target:'https://example.com'},{cover:'45',alt:'x'},{date:'2026-02-31'}])assert.throws(()=>validate([{...a,...patch}]))
 assert.throws(()=>validate([a,a]))
 assert.ok(render({...a,title:'<script>'},true).includes('&lt;script&gt;'))
 assert.equal(ordered([{...a,date:'2026-10-10'},{...posts[1],pinned:true}])[0].id,posts[1].id)
})
test('published news has accessible pages, canonical URLs and sitemap entries',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'news-'))
 t.after(()=>rm(dir,{recursive:true}))
 for(const path of ['news.html','assets/news.json','sitemap.xml'])await cp(path,join(dir,path))
 await publish(dir)
 const index=await readFile(join(dir,'news.html'),'utf8'),map=await readFile(join(dir,'sitemap.xml'),'utf8')
 for(const item of posts){
  const path='news-'+item.id+'.html'
  assert.ok(index.includes('href="'+path+'"'))
  const html=await readFile(join(dir,path),'utf8')
  assert.ok(html.includes('rel="canonical" href="https://ranepa-hotel.ru/'+path+'"')&&html.includes(item.title)&&html.includes(item.target)&&map.includes('/'+path+'</loc>'))
 }
})
