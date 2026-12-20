import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,readFile,copyFile,mkdir,rm,readdir} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {localize} from '../scripts/localize.mjs'
import {publish} from '../scripts/news-build.mjs'
import dictionary from '../scripts/languages.json' with {type:'json'}
test('all hotel pages keep the selected language, canonical URLs, accessible labels and news',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'hotel-language-'))
 t.after(()=>rm(dir,{recursive:true,force:true}))
 await mkdir(join(dir,'assets'))
 for(const f of ["index.html","rooms.html","services.html","offers.html","about.html","news.html","guests.html","contacts.html","single-room.html","double-room.html","comfort-room.html","gallery.html","privacy.html","booking.html","feedback.html","sitemap.xml","assets/news.json"])await copyFile(f,join(dir,f))
 await publish(dir)
 await localize(dir)
 const files=new Set(await readdir(dir))
 const map=await readFile(join(dir,'sitemap.xml'),'utf8')
 for(const row of dictionary)assert.ok(row.length===5&&row.every(s=>typeof s==='string'&&s.trim()))
 for(const lang of ['en','pl','de','zh']){
   const pages=[...files].filter(f=>f.startsWith(lang+'-'))
   assert.ok(pages.length>=15,lang)
   for(const f of pages){
     const html=await readFile(join(dir,f),'utf8')
     assert.ok(html.includes('lang="'+(lang==='zh'?'zh-Hans':lang)+'"'),f)
     assert.equal(html.match(/class="locale-picker"/g)?.length,1,f)
     assert.equal(html.match(/rel="alternate" hreflang=/g)?.length,6,f)
     assert.ok(html.includes('rel="canonical" href="https://ranepa-hotel.ru/'+f+'"'),f)
     if(!f.endsWith('feedback.html'))assert.ok(map.includes('/'+f+'</loc>'),f)
     for(const [,link] of html.matchAll(/href="([a-z0-9-]+\.html)(?=["#?])/g)){
       assert.ok(link.startsWith(lang+'-')&&files.has(link),f+' -> '+link)
     }
     if(!f.includes('-news'))assert.doesNotMatch(html.split('<body')[1].replace(/<[^>]+>/g,' ').replace('Русский',''),/[А-Яа-яЁё]/,f)
   }
 }
})
