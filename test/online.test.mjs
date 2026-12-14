import test from 'node:test'
import assert from 'node:assert/strict'
import worker,{identity,serve} from '../internal/online.mjs'
const env={ACCESS_TEAM:'hotel.cloudflareaccess.com',ACCESS_AUD:'studio',EDITOR_ROLES:'{"test@example.org":"news"}',MFA_POLICY_CONFIRMED:'yes'}
const url='https://studio.example.org'
test('no editor HTML, content or resources without authentication',async()=>{
 for(const path of ['/','/editor.html','/studio.html','/assets/studio-pages.json','/control/news']){
  assert.equal((await worker.fetch(new Request(url+path),env)).status,403)
 }
})
test('signed identity is scoped to application, issuer, expiration, verified policy and allowlist',async()=>{
 const {privateKey,publicKey}=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify'])
 const keys=async()=>[{...await crypto.subtle.exportKey('jwk',publicKey),kid:'1'}]
 const pack=x=>Buffer.from(JSON.stringify(x)).toString('base64url')
 const sign=async patch=>{
  const data=pack({kid:'1',alg:'RS256'})+'.'+pack({iss:'https://'+env.ACCESS_TEAM,aud:['studio'],exp:Date.now()/1000+60,email:'test@example.org',sub:'id',...patch})
  const sig=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',privateKey,Buffer.from(data))
  return new Request(url,{headers:{'Cf-Access-Jwt-Assertion':data+'.'+Buffer.from(sig).toString('base64url')}})
 }
 const request=await sign({})
 assert.equal((await identity(request,env,keys)).role,'news')
 for(const patch of [{exp:1},{iss:'other'},{aud:['wrong']},{email:'unknown@example.org'}])await assert.rejects(identity(await sign(patch),env,keys))
 await assert.rejects(identity(request,{...env,MFA_POLICY_CONFIRMED:''},keys))
 request.headers.set('Cf-Access-Jwt-Assertion',request.headers.get('Cf-Access-Jwt-Assertion').slice(0,-10)+'AAAA')
 await assert.rejects(identity(request,env,keys))
})
test('roles and cross-origin checks precede publication',async()=>{
 for(const [role,path] of [['viewer','/control/news'],['news','/control/studio'],['news','/studio.html']])assert.equal((await serve(new Request(url+path),env,{role})).status,403)
 assert.equal((await serve(new Request(url+'/control/news',{method:'PUT'}),env,{role:'owner'})).status,403)
})
