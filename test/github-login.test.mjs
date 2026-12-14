import test from 'node:test'
import assert from 'node:assert/strict'
import worker,{StudioSession} from '../internal/github.mjs'
const origin='https://studio.example'
test('anonymous access, cross origin and writes denied',async()=>{
 const login=await worker.fetch(new Request(origin),{})
 assert.equal(login.headers.get('Referrer-Policy'),'same-origin')
 for(const path of ['/studio.html','/editor.html','/assets/studio-pages.json','/session','/control/news'])
 assert.equal((await worker.fetch(new Request(origin+path),{})).status,401)
 for(const path of ['/auth/start','/auth/finish','/logout','/control/studio'])
 assert.equal((await worker.fetch(new Request(origin+path,{method:'POST'}),{})).status,403)
})
test('device grant, owner only, logout and expiry',async t=>{
 let state,user=1
 const storage={get:async()=>structuredClone(state),put:async(k,v)=>{state=structuredClone(v)},setAlarm:async()=>{},deleteAll:async()=>{state=null}}
 const obj=new StudioSession({storage})
 const env={LOGIN_LIMIT:{limit:async()=>({success:true})},SESSIONS:{idFromName:x=>x,get:()=>({fetch:(url,opt)=>obj.fetch(new Request(url,opt))})}}
 t.mock.method(globalThis,'fetch',async url=>Response.json(url.endsWith('/code')?{user_code:'TEST-TEST',device_code:'private-code',expires_in:900}:url.endsWith('/user')?{id:user}:{access_token:'private-token'}))
 let cookie=''
 const call=(path,method='POST')=>worker.fetch(new Request(origin+path,{method,headers:{origin,cookie}}),env)
 for(user of [1,294754193,294754193]){
 const r=await call('/auth/start')
 assert.equal(r.status,200)
 assert.doesNotMatch(await r.text(),/private-code/)
 cookie=r.headers.get('Set-Cookie').split(';')[0]
 assert.match(r.headers.get('Set-Cookie'),/Secure; HttpOnly; SameSite=Strict/)
 assert.equal((await call('/auth/finish')).status,429)
 state.next=0
 const done=await call('/auth/finish')
 if(user===1){assert.equal(done.status,403);assert.equal(state,null);continue}
 assert.equal(done.status,303)
 assert.equal(done.headers.get('Location'),'/')
 assert.equal((await call('/auth/finish')).status,303)
 assert.equal((await call('/session','GET')).status,204)
 assert.equal((await call('/control/studio','PUT')).status,403)
 state.until=0
 assert.equal((await call('/session','GET')).status,401)
 assert.equal((await call('/logout')).status,204)
 assert.equal(state,null)
 }
})
