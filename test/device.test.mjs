import {codeAt,secret32,accept} from '../internal/totp.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import worker,{StudioSession} from '../internal/github.mjs'
const origin='https://studio.example'
test('passwordless access requires a verified authenticator, device and owner approval',async()=>{
 const data=new Map()
 const obj=new StudioSession({blockConcurrencyWhile:f=>f(),storage:{
 getAlarm:async()=>1,get:async k=>structuredClone(data.get(k)),put:async(k,v)=>typeof k==='string'?data.set(k,v):Object.entries(k).forEach(([a,b])=>data.set(a,b))
 }})
 const owner='__Host-studio='+'a'.repeat(64)
 const env={LOGIN_LIMIT:{limit:async()=>({success:true})},SESSIONS:{idFromName:x=>x,get:id=>({fetch:(url,opt)=>id==='newsroom-v1'?obj.fetch(new Request(url,opt)):new Response(null,{status:204})})}}
 let cookie=owner
 const call=(path,body,method=body?'POST':'GET',source=origin)=>worker.fetch(new Request(origin+path,{method,headers:{cookie,origin:source,'Content-Type':method==='PUT'?'application/json':'application/x-www-form-urlencoded','Content-Length':String(Buffer.byteLength(body||''))},body}),env)

 cookie=''
 const join=await call('/newsroom','action=join&name=staff')
 assert.equal(join.status,200)
 const device=join.headers.get('set-cookie').split(';')[0]
 const key=(await join.text()).match(/<code>([A-Z2-7]{32})<\/code>/)[1]
 const id='id='+data.get('pending')[0].id
 assert.equal((await call('/team/approve',id)).status,401)
 cookie=owner
 assert.equal((await call('/team/approve',id)).status,409)
 cookie=device
 const step=Math.floor(Date.now()/30000)
 const form='otp='+await codeAt(key,step)
 assert.equal((await call('/newsroom',form)).status,202)
 cookie=owner
 assert.equal((await call('/team/approve',id)).status,303)
 assert.equal((await call('/team/approve',id)).status,409)
 const next='otp='+await codeAt(key,step+1)
 cookie=''
 assert.equal((await call('/newsroom',next)).status,401)
 cookie=device
 assert.equal((await call('/newsroom',form)).status,401)
 const result=await call('/newsroom',next)
 assert.equal(result.status,303)
 cookie=result.headers.get('set-cookie').split(';')[0]
 assert.equal((await call('/team/approve',id)).status,403)
 cookie=owner
 assert.equal((await call('/team/revoke',id)).status,303)
 cookie=device
 assert.equal((await call('/newsroom',next)).status,401)
})
