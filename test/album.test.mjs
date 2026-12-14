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

test('inline formatting safely persists links, sizes and legacy runs',()=>{
 const make=(href,size=24)=>({...posts[0],body:'Номера',blocks:[{tag:'p',runs:[['Номера',1,href,size]]}]})
 for(const href of ['javascript:alert(1)','//example.org','data:text/plain,x','https://user:pass@example.org','/\\example.org','mailto:a@b.ru%0abcc:x'])assert.throws(()=>validate([make(href)]))
 for(const url of ['/rooms.html','https://example.org','tel:+74012972377','mailto:a@b.ru']){
  const html=render(make(url),true)
  assert.ok(html.includes('font-size:24px')&&html.includes('rel="noopener noreferrer"')&&html.includes('<b>Номера</b>'))
 }
 assert.throws(()=>validate([make('/rooms.html',94)]))
})

test('provider URLs are restricted and tags escaped',()=>{
 const a={...posts[0],tags:'Отель, <гости>',videoURL:'https://vkvideo.ru/video-99_500'}
 assert.match(render(a,true),/data-player="https:\/\/vk.com\/video_ext.php/)
 assert.match(render(a,true),/&lt;гости&gt;/)
 assert.match(render({...a,videoURL:'https://rutube.ru/video/test123/'},true),/play\/embed\/test123/)
 assert.throws(()=>validate([{...a,videoURL:'https://example.com/video-99_500'}]))
})
