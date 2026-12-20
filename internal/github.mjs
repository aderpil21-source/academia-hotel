import {downloadScript} from './news-export.mjs'
import {collect} from './media.mjs'
import {desk,login} from './desk.mjs'
import {serve} from './online.mjs'
const client_id='Iv23liM4YfmX1st4vnaa'
const owner=294754193
const cookie='__Host-studio'
const headers={'Cache-Control':'private, no-store','X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin','Content-Security-Policy':"default-src 'none'; script-src 'self'; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",'Content-Type':'text/html; charset=utf-8'}
function page(status,html='',id){
 const h=new Headers(headers)
 if(id!==undefined)h.set('Set-Cookie',cookie+'='+id+'; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age='+(id?900:0))
 if(status===303)h.set('Location','/')
 return new Response(status===204?null:'<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Вход в студию</title><main><h1>Академическая · Студия</h1>'+html+'</main></html>',{status,headers:h})
}
const start='<form method="post" action="/auth/start"><button>Войти через GitHub</button></form><p><a href="/newsroom">Вход для редакторов новостей</a></p>'
const finish='<script defer src="/auth/watch.js"></script><p><a href="/">Открыть студию после входа</a></p><form method="post" action="/auth/finish"><button>Я подтвердил вход</button></form>'
const key=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('')
async function github(path,data){
 const r=await fetch('https://github.com/login/'+path,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded',Accept:'application/json','User-Agent':'hotel-studio'},body:new URLSearchParams({client_id,...data}).toString(),redirect:'manual',signal:AbortSignal.timeout(25000)})
 if(!r.ok)return {failure:'HTTP '+r.status}
 return r.json().catch(()=>({failure:'format'}))
}
export class StudioSession{
 constructor(ctx){this.ctx=ctx;this.db=ctx.storage}
 async alarm(){if(await this.db.get("bytes")!==undefined)return this.ctx.blockConcurrencyWhile(()=>collect(this.db));await this.db.deleteAll()}
 async fetch(req){
 const path=new URL(req.url).pathname
 if(req.headers.get('X-Desk')==='1')return this.ctx.blockConcurrencyWhile(()=>desk(this.db,req))
 const db=this.db
 if(path==='/logout'){await db.deleteAll();return page(204,'','')}
 if(path==='/auth/start'){
 const d=await req.json()
 if(!/^[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(d.user_code)||!d.device_code||!(d.expires_in>0))return page(503,'GitHub · '+(d.failure||(['device_flow_disabled','incorrect_client_credentials','rate_limit_exceeded'].includes(d.error)?d.error:'code unavailable'))+start)
 const until=Date.now()+Math.min(900,d.expires_in)*1000
 const delay=Math.max(5,Number(d.interval)||5)*1000
 await db.setAlarm(until)
 await db.put('state',{code:d.device_code,until,delay,next:Date.now()+delay})
 return page(200,'<p>Введите код <strong>'+d.user_code+'</strong> на <a href="https://github.com/login/device" target="_blank" rel="noopener noreferrer">GitHub</a>. Вернитесь сюда после подтверждения. Никому не передавайте код.</p>'+finish,req.headers.get('X-Session'))
 }
 const s=await db.get('state')
 if(!s||s.until<=Date.now())return page(401,start,'')
 if(s.owner===owner)return path==='/auth/finish'?page(303):page(204)
 if(path!=='/auth/finish')return page(401,start)
 if(s.next>Date.now())return page(429,'<p>Повторите через '+Math.ceil((s.next-Date.now())/1000)+' сек.</p>'+finish)
 s.next=Date.now()+s.delay
 await db.put('state',s)
 const t=await github('oauth/access_token',{device_code:s.code,grant_type:'urn:ietf:params:oauth:grant-type:device_code'})
 if(['authorization_pending','slow_down'].includes(t.error)){
 if(t.error==='slow_down'){
 s.delay+=5000
 s.next=Date.now()+s.delay
 if((await db.get('state'))?.code===s.code)await db.put('state',s)
 }
 return page(202,'<p>GitHub ещё не подтвердил вход. Повторите через '+Math.ceil(s.delay/1000)+' сек.</p>'+finish)
 }
 if(!t.error&&t.access_token){
 const r=await fetch('https://api.github.com/user',{headers:{Authorization:'Bearer '+t.access_token,'User-Agent':'hotel-studio'},redirect:'manual',signal:AbortSignal.timeout(25000)})
 if(r.ok&&(await r.json()).id===owner&&Date.now()<s.until&&(await db.get('state'))?.code===s.code){
 const until=Date.now()+900000
 await db.put('state',{owner,until})
 await db.setAlarm(until)
 return page(303,'',req.headers.get('X-Session'))
 }
 }
 await db.deleteAll()
 return page(403,'<p>Доступ не предоставлен</p>'+start,'')
 }
}
export default {async fetch(req,env){
 const result=await handle(req,env)
 const response=new Response(result.body,result)
 const h=response.headers
 h.set('Strict-Transport-Security','max-age=31536000')
 h.set('X-Content-Type-Options','nosniff')
 h.set('Permissions-Policy','camera=(), microphone=(), geolocation=()')
 if(!h.has('Referrer-Policy'))h.set('Referrer-Policy','same-origin')
 if(!h.has('X-Frame-Options'))h.set('X-Frame-Options','DENY')
 if(!h.has('Content-Security-Policy')&&!h.get('Content-Type')?.includes('text/html'))h.set('Content-Security-Policy',"default-src 'none'; frame-ancestors 'none'; base-uri 'none'")
 return response
}}
async function handle(req,env){
 if(!['GET','HEAD'].includes(req.method)&&req.headers.get('Sec-Fetch-Site')==='cross-site')return page(403)
 let grant
 let stage=1
 try{
 const {pathname:p,origin}=new URL(req.url)
 if(p==='/auth/watch.js'&&req.method==='GET')return new Response(`
 const form=document.querySelector('form[action="/auth/finish"]')
 async function check(){
  try{
   const r=await fetch('/session',{cache:'no-store',redirect:'error'})
   if(r.status===204){location.replace('/');return}
  }catch{}
 }
 check()
 addEventListener('pageshow',check)
 form.addEventListener('submit',async e=>{
  e.preventDefault()
  const button=form.querySelector('button')
  if(button.disabled)return
  button.disabled=true
  button.textContent='Проверяем вход…'
  const timer=setInterval(check,2500)
  try{
   const r=await fetch('/auth/finish',{method:'POST',redirect:'manual',signal:AbortSignal.timeout(55000)})
   if(r.type==='opaqueredirect'||r.status===204){location.replace('/');return}
   if([401,403].includes(r.status)){location.replace('/');return}
   button.textContent=r.status===202||r.status===429?'Повторить через несколько секунд':'Повторить проверку'
  }catch{button.textContent='Повторить проверку'}
  finally{clearInterval(timer);button.disabled=false;check()}
 })
 `,{headers:{'Content-Type':'application/javascript','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})
 const newsroom=(path,editor='',body)=>env.SESSIONS.get(env.SESSIONS.idFromName('newsroom-v1')).fetch(origin+path,{method:body===undefined?'GET':req.method,redirect:'manual',headers:{'X-Desk':'1','X-Device':req.headers.get('Cookie')?.match(/(?:^|;\s*)__Host-news-device=([a-f0-9]{48})(?:;|$)/)?.[1]||'','X-Editor':editor,'Content-Type':req.headers.get('Content-Type')||''},body})
 if(p==='/feed'&&req.method==='GET')return newsroom('/feed')
 if(p==='/newsroom'&&req.method==='GET')return login()
 if(p==='/published-design'&&req.method==='GET')return newsroom(p)
 const write=['/control/news','/control/studio'].includes(p)&&req.method==='PUT'
 const account=['/newsroom','/team/create','/team/factor','/team/revoke','/team/approve'].includes(p)
 if(write&&p==='/control/studio'&&req.headers.get('X-Studio-Action')!=='publish')return page(403)
 if(write||account){
 if(req.headers.get('Origin')!==origin||req.method!==(write?'PUT':'POST'))return page(403)
 if(!req.headers.has('Content-Length')||Number(req.headers.get('Content-Length'))>(write?1300000:1024))return page(413)
 if(!(req.headers.get('Content-Type')||'').startsWith(write?'application/json':'application/x-www-form-urlencoded'))return page(415)
 if(p==='/newsroom'){
 if(!(await env.LOGIN_LIMIT.limit({key:'news:'+req.headers.get('CF-Connecting-IP')})).success)return login('Повторите через минуту',429)
 return newsroom(p,'',await req.text())
 }
 }
 const upload=p==='/upload'||/^\/upload\/[a-f0-9-]{36}$/.test(p)
 const download=/^\/media\/[a-f0-9-]{36}$/.test(p)
 if(upload||download){
  if(download&&req.method!=='GET')return page(405)
  if(upload){
   if(req.method!==(p==='/upload'?'POST':'PUT')||req.headers.get('Origin')!==origin)return page(403)
   if(p==='/upload'&&env.UPLOAD_LIMIT&&!(await env.UPLOAD_LIMIT.limit({key:req.headers.get('CF-Connecting-IP')||'unknown'})).success)return page(429)
   if(p!=='/upload'&&(!req.headers.has('Content-Length')||Number(req.headers.get('Content-Length'))>524288))return page(413)
  }
  const token=req.headers.get('Cookie')?.match(/(?:^|;\s*)__Host-studio=([a-f0-9]{64}|n[a-f0-9]{48})(?:;|$)/)?.[1]
  const staff=token?.startsWith('n')
  const ownerSession=token&&!staff&&(await env.SESSIONS.get(env.SESSIONS.idFromName(token)).fetch(origin+'/session')).status===204
  if(upload&&!staff&&!ownerSession)return page(401)
  const headers={'X-Desk':'1','X-Editor':staff?token.slice(1):'','X-Public':staff||ownerSession?'0':'1'}
  if(req.headers.has('Range'))headers.Range=req.headers.get('Range')
  return env.SESSIONS.get(env.SESSIONS.idFromName('newsroom-v1')).fetch(req.url,{method:req.method,headers,body:req.method==='PUT'?await req.arrayBuffer():undefined})
 }
 const post=['/auth/start','/auth/finish','/logout'].includes(p)
 if(!write&&!account&&(post?(req.method!=='POST'||req.headers.get('Origin')!==origin):req.method!=='GET'))return page(403,'Вернитесь на главную страницу студии. '+start)
 let id=req.headers.get('Cookie')?.match(/(?:^|;\s*)__Host-studio=([a-f0-9]{64}|n[a-f0-9]{48})(?:;|$)/)?.[1]
 if(p==='/auth/start'){
 if(!(await env.LOGIN_LIMIT.limit({key:req.headers.get('CF-Connecting-IP')||'unknown'})).success)return page(429,'Повторите через минуту')
 stage=2
 grant=await github('device/code',{}).catch(e=>({failure:e.name==='TimeoutError'?'timeout':/connection lost/i.test(e.message)?'disconnected':/redirect/i.test(e.message)?'redirect':/dns/i.test(e.message)?'dns':e instanceof TypeError?'request':'network'}))
 id=key()
 }
 if(!id&&p==='/editor.html')return login('Войдите для доступа к новостям',401)
 if(id?.startsWith('n')){
 if(!['/','/editor.html','/session','/logout','/control/news','/space','/assets/news.json','/assets/news.mjs','/assets/editor.mjs','/assets/news-album-v3.mjs','/assets/editor-album-v3.mjs','/assets/news-album-v2.mjs','/assets/editor-album-v2.mjs','/assets/news-album-v1.mjs','/assets/editor-album-v1.mjs','/assets/session.mjs','/assets/site.css'].includes(p)&&!/^\/assets\/gallery\/\d\d\.webp$/.test(p))return page(403)
 const editor=id.slice(1)
 if(['/logout','/control/news','/space','/assets/news.json'].includes(p))return newsroom(p,editor,write?await req.text():p==='/logout'?'':undefined)
 const ok=await newsroom('/session',editor)
 if(ok.status!==204)return ok
 if(p==='/session')return new Response(null,{status:204,headers:{'Cache-Control':'no-store'}})
 const r=await serve(req,{ASSETS:env.ASSETS},{role:'news',sub:editor})
 if(!r.ok||!['/','/editor.html'].includes(p))return r
 return new Response((await r.text()).replace('<html lang="ru"','<html lang="ru" data-editor="'+ok.headers.get('X-Profile')+'"').replace('<a href="studio.html">Управление сайтом</a>','').replace('href="news.html"','href="https://ranepa-hotel.ru/news.html"').replace(/<a href="https:\/\/github.com[^<]*<\/a>/,''),{headers:r.headers})
 }
 if(!id)return p==='/'?page(200,start):page(401,start)
 stage=3
 const stub=env.SESSIONS.get(env.SESSIONS.idFromName(id),{locationHint:'enam'})
 stage=4
 const check=await stub.fetch(origin+(post?p:'/session'),{redirect:'manual',method:post?'POST':'GET',body:grant?JSON.stringify(grant):undefined,headers:{'X-Session':id}})
 if(p==='/auth/finish'&&[204,303].includes(check.status)){
 const h=new Headers({'Location':'/','Cache-Control':'no-store'})
 if(check.headers.has('Set-Cookie'))h.set('Set-Cookie',check.headers.get('Set-Cookie'))
 return new Response(null,{status:303,headers:h})
 }
 if(post||check.status!==204)return check
 if(p==='/team/export.js')return new Response(downloadScript,{headers:{'Content-Type':'application/javascript;charset=utf-8','Cache-Control':'private,no-store','X-Content-Type-Options':'nosniff'}})
 if(p==='/control/studio'||p==='/control/versions')return newsroom(p,'',write?await req.text():undefined)
 if(account||p==='/team'||p==='/space'||p==='/control/news'||p==='/assets/news.json')return newsroom(p,'',write||account?await req.text():undefined)
 if(p==='/studio.html'||p==='/'||p==='/editor.html'){
 const r=await serve(req,{ASSETS:env.ASSETS},{role:'owner'})
 if(!r.ok)return r
 return new Response((await r.text()).replace('<header>','<header><a href="/team">Редакторы</a>'),{headers:r.headers})
 }
 return serve(req,{ASSETS:env.ASSETS},{role:'owner',sub:String(owner)})
 }catch{return page(503,'Сервис временно недоступен. Код S'+stage+start)}
}
