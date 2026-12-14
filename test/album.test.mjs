import test from 'node:test'
import assert from 'node:assert/strict'
import {render,validate,plain} from '../assets/news.mjs'
import {validSignature} from '../internal/media.mjs'
import posts from '../assets/news.json' with {type:'json'}
test('formatted text, mixed carousel, captions and validation',()=>{
 const blocks=[{tag:'h2',runs:[['Заголовок',0]]},{tag:'ul',runs:[['<пример>',3]]}]
 const item={id:crypto.randomUUID(),caption:'<первый>',kind:'photo'}
 const a={...posts[0],blocks,body:plain(blocks),media:[item,{...item,kind:'video'}]}
 const html=render(a,true)
 for(const s of ['<h2>Заголовок','<ul><li>','<i><b>&lt;пример&gt;','&lt;первый&gt;','<video controls','data-album'])assert.ok(html.includes(s),s)
 for(const media of [Array(13).fill(item),[{...item,id:'bad'}],[{...item,kind:'html'}]])assert.throws(()=>validate([{...a,media}]))
 assert.throws(()=>validate([{...a,blocks:[{tag:'script',runs:[]}]}]))
 assert.equal(validSignature('image/jpeg',new TextEncoder().encode('<html>')),false)
 assert.ok(validSignature('video/mp4',new TextEncoder().encode('0000ftypisom')))
})
