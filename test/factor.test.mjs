import {codeAt,secret32,accept} from '../internal/totp.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import worker,{StudioSession} from '../internal/github.mjs'
const origin='https://studio.example'
test('owner enables one-time codes, terminates existing session and prevents replay',async()=>{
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

 assert.equal((await call('/team/export.js')).status,403)
 cookie=owner
 assert.equal((await call('/team/export.js')).status,200)
 cookie=login.headers.get('set-cookie').split(';')[0]
 const body='id='+data.get('users')[0].id
 assert.equal((await call('/team/factor',body)).status,403)
 const old=cookie
 cookie=owner
 assert.equal((await call('/team/factor',body,'POST','https://invalid.example')).status,403)
 const res=await call('/team/factor',body)
 const key=(await res.text()).match(/<code>([A-Z2-7]{32})<\/code>/)[1]
 assert.equal((await call('/team/factor',body)).status,409)
 assert.ok(!(await (await call('/team')).text()).includes(key))
 cookie=old
 assert.equal((await call('/session')).status,401)
 cookie=''
 assert.equal((await call('/newsroom','password='+password)).status,401)
 const form='password='+password+'&otp='+await codeAt(key,Math.floor(Date.now()/30000))
 assert.equal((await call('/newsroom',form)).status,303)
 assert.equal((await call('/newsroom',form)).status,401)
})
test('RFC 6238 SHA1 vector reduced to six digits and throttled attempts',async()=>{
 const factor=secret32(Buffer.from('12345678901234567890'))
 assert.equal(factor,'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ')
 assert.equal(await codeAt(factor,1),'287082')
 const user={factor}
 for(let i=0;i<5;i++)assert.equal(await accept(user,'',59000),false)
 assert.equal(await accept(user,'287082',59000),false)
 assert.equal(await accept(user,await codeAt(factor,4),120000),true)
})
