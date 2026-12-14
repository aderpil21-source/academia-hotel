import test from 'node:test'
import assert from 'node:assert/strict'
import {makeServer} from '../internal/server.mjs'
import {once} from 'node:events'
async function setup(t,role){
 let code,time=1,requests=[]
 const server=await makeServer({role,notify:s=>code=s.split(' ').pop(),now:()=>time,remote:async(type,payload)=>{requests.push({type,payload});return {saved:true}}})
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 t.after(()=>server.close())
 const origin='http://127.0.0.1:'+server.address().port
 let cookie=''
 const request=(path,method='GET',body,headers={})=>fetch(origin+path,{method,body,signal:AbortSignal.timeout(2000),redirect:'manual',headers:{origin,cookie,...headers}})
 const login=async()=>{const r=await request('/login','POST','code='+code);assert.equal(r.status,303);cookie=r.headers.get('set-cookie').split(';')[0];return r}
 return {request,login,code,requests,advance:ms=>time+=ms}
}
test('admin requires a one-use code, refuses foreign origins, expires and revokes sessions',async t=>{
 const {request,login,code,advance}=await setup(t)
 for(const path of ['/studio.html','/editor.html','/assets/studio.mjs','/control/news'])assert.equal((await request(path)).status,401)
 const r=await login()
 assert.match(r.headers.get('set-cookie'),/HttpOnly; SameSite=Strict/)
 assert.equal((await request('/login','POST','code='+code)).status,401)
 assert.equal((await request('/editor.html')).status,200)
 for(const path of ['/assets/news.mjs','/assets/news.json','/assets/design.mjs','/assets/editor.mjs','/assets/studio.mjs','/assets/session.mjs','/assets/site.css'])assert.equal((await request(path)).status,200,path)
 assert.equal((await request('/logout','POST',null,{origin:'https://example.net'})).status,403)
 advance(901000)
 assert.equal((await request('/session')).status,401)
 await login()
 await request('/logout','POST')
 assert.equal((await request('/studio.html')).status,401)
})
test('news-only publishing forces the intended path and rejects arbitrary content',async t=>{
 const {request,login,requests}=await setup(t,'news')
 await login()
 assert.equal((await request('/control/studio')).status,403)
 const put=obj=>request('/control/news','PUT',JSON.stringify({sha:'a'.repeat(40),branch:'other',content:Buffer.from(JSON.stringify(obj)).toString('base64')}),{'content-type':'application/json'})
 assert.equal((await put([{id:'../bad'}])).status,400)
 assert.equal(requests.length,0)
 assert.equal((await put([])).status,200)
 assert.equal(requests[0].payload.branch,'main')
})
test('repeated invalid login attempts trigger cooldown',async t=>{
 const {request,code}=await setup(t)
 for(let i=0;i<5;i++)await request('/login','POST','code=bad')
 assert.equal((await request('/login','POST','code='+code)).status,429)
})
