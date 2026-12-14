import {serve} from './online.mjs'
const client_id='Iv23liM4YfmX1st4vnaa'
const owner=294754193
const cookie='__Host-studio'
const headers={'Cache-Control':'private, no-store','X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin','Content-Security-Policy':"default-src 'none'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",'Content-Type':'text/html; charset=utf-8'}
function page(status,html='',id){
 const h=new Headers(headers)
 if(id!==undefined)h.set('Set-Cookie',cookie+'='+id+'; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age='+(id?900:0))
 if(status===303)h.set('Location','/')
 return new Response(status===204?null:'<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Вход в студию</title><main><h1>Академическая · Студия</h1>'+html+'</main></html>',{status,headers:h})
}
const start='<form method="post" action="/auth/start"><button>Войти через GitHub</button></form>'
const finish='<form method="post" action="/auth/finish"><button>Я подтвердил вход</button></form>'
const key=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('')
async function github(path,data){
 const r=await fetch('https://github.com/login/'+path,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded',Accept:'application/json','User-Agent':'hotel-studio'},body:new URLSearchParams({client_id,...data}).toString(),redirect:'manual',signal:AbortSignal.timeout(25000)})
 if(!r.ok)return {failure:'HTTP '+r.status}
 return r.json().catch(()=>({failure:'format'}))
}
export class StudioSession{
 constructor(ctx){this.db=ctx.storage}
 async alarm(){await this.db.deleteAll()}
 async fetch(req){
 const path=new URL(req.url).pathname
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
 if(s.owner===owner)return page(204)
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
 let grant
 let stage=1
 try{
 const {pathname:p,origin}=new URL(req.url)
 const post=['/auth/start','/auth/finish','/logout'].includes(p)
 if(post?(req.method!=='POST'||req.headers.get('Origin')!==origin):req.method!=='GET')return page(403,'Вернитесь на главную страницу студии. '+start)
 let id=req.headers.get('Cookie')?.match(/(?:^|;\s*)__Host-studio=([a-f0-9]{64})(?:;|$)/)?.[1]
 if(p==='/auth/start'){
 if(!(await env.LOGIN_LIMIT.limit({key:req.headers.get('CF-Connecting-IP')||'unknown'})).success)return page(429,'Повторите через минуту')
 stage=2
 grant=await github('device/code',{}).catch(e=>({failure:e.name==='TimeoutError'?'timeout':/connection lost/i.test(e.message)?'disconnected':/redirect/i.test(e.message)?'redirect':/dns/i.test(e.message)?'dns':e instanceof TypeError?'request':'network'}))
 id=key()
 }
 if(!id)return p==='/'?page(200,start):page(401,start)
 stage=3
 const stub=env.SESSIONS.get(env.SESSIONS.idFromName(id),{locationHint:'enam'})
 stage=4
 const check=await stub.fetch(origin+(post?p:'/session'),{method:post?'POST':'GET',body:grant?JSON.stringify(grant):undefined,headers:{'X-Session':id}})
 if(post||check.status!==204)return check
 const type=p.match(/^\/control\/(studio|news)$/)?.[1]
 if(type){
 const r=await fetch('https://api.github.com/repos/aderpil21-source/academia-hotel/contents/assets/'+type+'.json?ref=main',{headers:{'User-Agent':'hotel-studio'},redirect:'manual',signal:AbortSignal.timeout(25000)})
 if(!r.ok)return page(502)
 const {content,sha}=await r.json()
 return Response.json({content,sha,manual:true},{headers:{'Cache-Control':'no-store'}})
 }
 return serve(req,{ASSETS:env.ASSETS},{role:'owner',sub:String(owner)})
 }catch{return page(503,'Сервис временно недоступен. Код S'+stage+start)}
}}
