import {validate} from '../assets/news.mjs'
import {design,pages} from '../assets/design.mjs'
const decode=s=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))
const parse=s=>JSON.parse(new TextDecoder().decode(decode(s)))
let cache
async function certs(issuer){
 if(cache?.issuer===issuer&&cache.until>Date.now())return cache.keys
 const r=await fetch(issuer+'/cdn-cgi/access/certs',{signal:AbortSignal.timeout(5000),redirect:'error'})
 if(!r.ok)throw Error()
 const {keys}=await r.json()
 cache={keys,issuer,until:Date.now()+300000}
 return keys
}
export async function identity(req,env,keys=certs){
 if(!/^[a-z0-9-]+\.cloudflareaccess\.com$/.test(env.ACCESS_TEAM)||!env.ACCESS_AUD||env.MFA_POLICY_CONFIRMED!=='yes')throw Error()
 const issuer='https://'+env.ACCESS_TEAM
 const parts=req.headers.get('Cf-Access-Jwt-Assertion')?.split('.')
 if(parts?.length!==3)throw Error()
 const [h,b,s]=parts,header=parse(h)
 if(header.alg!=='RS256'||!header.kid)throw Error()
 const jwk=(await keys(issuer)).find(k=>k.kid===header.kid&&k.kty==='RSA')
 const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify'])
 if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,decode(s),new TextEncoder().encode(h+'.'+b)))throw Error()
 const p=parse(b),now=Date.now()/1000
 if(p.iss!==issuer||!Array.isArray(p.aud)||!p.aud.includes(env.ACCESS_AUD)||!Number.isFinite(p.exp)||p.exp<=now||p.nbf>now||!p.sub||!p.email)throw Error()
 const users=JSON.parse(env.EDITOR_ROLES)
 const email=p.email.toLowerCase(),role=Object.hasOwn(users,email)&&users[email]
 if(!['owner','news','viewer'].includes(role))throw Error()
 return {role,sub:p.sub}
}
const headers={'Cache-Control':'private, no-store','X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; connect-src 'self' https://ranepa-hotel.ru; style-src 'self' 'unsafe-inline'; frame-src 'self' about: https://vk.com https://rutube.ru; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'"}
function reply(status,data=null){return new Response(data,{status,headers:{...headers,'Content-Type':'application/json'}})}
export async function serve(req,env,user){
 const {origin,pathname:path}=new URL(req.url)
 if(req.method!=='GET'&&req.headers.get('Origin')!==origin)return reply(403)
 if(path==='/session')return reply(204)
 if(path==='/logout'&&req.method==='POST')return reply(200,'{"accessLogout":true}')
 const type=path.match(/^\/control\/(studio|news)$/)?.[1]
 if(!type){
  if(req.method!=='GET')return reply(405)
  if(user.role==='news'&&['/studio.html','/assets/studio.mjs','/assets/studio-pages.json'].includes(path))return reply(403)
  const target=path==='/'?(user.role==='news'?'/editor.html':'/studio.html'):path
  if(!/^\/(?:editor\.html|studio\.html|assets\/[a-zA-Z0-9_/-]+\.(?:json|css|mjs|svg|png|webp))$/.test(target))return reply(404)
  const r=await env.ASSETS.fetch(new Request(origin+target,{redirect:'manual'}))
  if(r.status!==200)return reply(404)
  return new Response(r.body,{headers:{...headers,'Content-Type':target.endsWith('.mjs')?'application/javascript':r.headers.get('Content-Type')}})
 }
 if(user.role!=='owner'&&!(user.role==='news'&&type==='news'))return reply(403)
 if(!env.PUBLISH_TOKEN)return reply(503)
 const options={redirect:'error',signal:AbortSignal.timeout(15000),headers:{'User-Agent':'hotel-studio',Authorization:'Bearer '+env.PUBLISH_TOKEN,'Content-Type':'application/json'}}
 if(req.method==='PUT'){
  if(req.headers.get('Content-Type')!=='application/json')return reply(415)
  if(!req.headers.has('Content-Length')||Number(req.headers.get('Content-Length'))>1300000)return reply(413)
  try{
   const {sha,content}=await req.json()
   if(!/^[0-9a-f]{40}$/.test(sha)||!/^[-A-Za-z0-9+/]+=*$/.test(content))return reply(400)
   const obj=parse(content)
   if(type==='news')validate(obj)
   else{
    if(!obj.theme||!obj.pages||Object.keys(obj).some(k=>!['pages','theme'].includes(k))||Object.keys(obj.pages).some(k=>!Object.hasOwn(pages,k)))return reply(422)
    const src=await (await env.ASSETS.fetch(new Request(origin+'/assets/studio-pages.json'))).json()
    for(const name of Object.keys(pages))design(src[name],obj,name)
   }
   options.method='PUT'
   options.body=JSON.stringify({sha,content,branch:'main',message:'Publish '+type+' via authenticated studio'})
  }catch{return reply(422)}
 }else if(req.method!=='GET')return reply(405)
 const r=await fetch('https://api.github.com/repos/aderpil21-source/academia-hotel/contents/assets/'+type+'.json'+(options.method?'':'?ref=main'),options)
 if(options.method)console.log(JSON.stringify({event:'publish',type,subject:user.sub,status:r.status}))
 if(!r.ok)return reply(r.status===409?409:502)
 if(options.method)return reply(200,'{}')
 const {content,sha}=await r.json()
 return reply(200,JSON.stringify({content,sha}))
}
export default {async fetch(req,env){
 let user
 try{user=await identity(req,env)}catch{return reply(403)}
 try{return await serve(req,env,user)}catch{return reply(503)}
}}
