import test from 'node:test'
import assert from 'node:assert/strict'
import worker,{StudioSession} from '../internal/github.mjs'
const origin='https://studio.example'
test('owner grants a revocable newsroom password, no access to site or accounts',async()=>{
 const data=new Map()
 const obj=new StudioSession({blockConcurrencyWhile:f=>f(),storage:{
 getAlarm:async()=>1,get:async k=>structuredClone(data.get(k)),put:async(k,v)=>typeof k==='string'?data.set(k,v):Object.entries(k).forEach(([a,b])=>data.set(a,b))
 }})
 const owner='__Host-studio='+'a'.repeat(64)
 const env={LOGIN_LIMIT:{limit:async()=>({success:true})},SESSIONS:{idFromName:x=>x,get:id=>({fetch:(url,opt)=>id==='newsroom-v1'?obj.fetch(new Request(url,opt)):new Response(null,{status:204})})}}
 let cookie=owner
 const call=(path,body,method=body?'POST':'GET',source=origin)=>worker.fetch(new Request(origin+path,{method,headers:{cookie,origin:source,'Content-Type':method==='PUT'?'application/json':'application/x-www-form-urlencoded','Content-Length':String(Buffer.byteLength(body||''))},body}),env)
 const added=await call('/team/create','name=staff')
 const password=(await added.text()).match(/<code>([a-f0-9]+)<\/code>/)[1]
 assert.ok(!JSON.stringify(data.get('users')).includes(password))
 cookie=''
 assert.equal((await call('/newsroom','password=wrong')).status,401)
 const login=await call('/newsroom','password='+password)
 assert.equal(login.status,303)
 cookie=login.headers.get('set-cookie').split(';')[0]
 for(const p of ['/team','/studio.html','/control/studio','/assets/studio-pages.json'])assert.equal((await call(p)).status,403)
 assert.equal((await call('/team/create','name=test')).status,403)
 const picture=Buffer.alloc(64)
 picture.set([255,216,255])
 const grant=await call('/upload?size=64&type=image%2Fjpeg',undefined,'POST')
 assert.equal(grant.status,200)
 const {id}=await grant.json()
 assert.equal((await call('/upload/'+id+'?offset=0',picture,'PUT')).status,204)
 cookie=''
 assert.equal((await call('/media/'+id)).status,404)
 assert.equal((await call('/upload?size=64&type=image%2Fjpeg',undefined,'POST')).status,401)
 cookie=login.headers.get('set-cookie').split(';')[0]
 const file=await (await call('/control/news')).json()
 const posts=JSON.parse(Buffer.from(file.content,'base64').toString())
 posts[0].media=[{kind:'photo',id,caption:'Фасад'}]
 posts[0].title='Проверка редакции'
 const body=JSON.stringify({sha:file.sha,content:Buffer.from(JSON.stringify(posts)).toString('base64')})
 assert.equal((await call('/control/news',body,'PUT','https://other.example')).status,403)
 assert.equal((await call('/control/news',body,'PUT')).status,200)
 assert.equal((await call('/control/news',body,'PUT')).status,409)
 assert.deepEqual(await (await call('/feed')).json(),posts)
 const range=await worker.fetch(new Request(origin+'/media/'+id,{headers:{Range:'bytes=0-2'}}),env)
 assert.equal(range.status,206)
 assert.deepEqual([...new Uint8Array(await range.arrayBuffer())],[255,216,255])
 const size=524288+42
 const video=await (await call('/upload?size='+size+'&type=video%2Fmp4',undefined,'POST')).json()
 const first=Buffer.alloc(524288,1)
 first.write('ftypisom',4)
 const url='/upload/'+video.id+'?offset='
 assert.equal((await call(url+'0',first,'PUT')).status,204)
 assert.equal((await call('/media/'+video.id)).status,404)
 assert.equal((await call(url+'0',first,'PUT')).status,409)
 assert.equal((await call(url+'524288',Buffer.alloc(42,2),'PUT')).status,204)
 const part=await worker.fetch(new Request(origin+'/media/'+video.id,{headers:{cookie,Range:'bytes=524286-524289'}}),env)
 assert.equal(part.status,206)
 assert.deepEqual([...new Uint8Array(await part.arrayBuffer())],[1,1,2,2])
 const staff=cookie
 cookie=owner
 await call('/team/revoke','id='+data.get('users')[0].id)
 cookie=staff
 assert.equal((await call('/session')).status,401)
 assert.equal((await call('/newsroom','password='+password)).status,401)
})
