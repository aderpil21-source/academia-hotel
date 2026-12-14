import {createServer} from 'node:http'
import {randomBytes,timingSafeEqual} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {spawn} from 'node:child_process'
import {pathToFileURL} from 'node:url'
import {pages,design} from '../assets/design.mjs'
import {validate} from '../assets/news.mjs'
const root=new URL('../',import.meta.url)
const file=p=>readFile(new URL(p,root))
const secret=()=>randomBytes(24).toString('hex')
const equal=(x,y)=>Boolean(y)&&typeof x==='string'&&Buffer.byteLength(x)===Buffer.byteLength(y)&&timingSafeEqual(Buffer.from(x),Buffer.from(y))
const login='<!doctype html><html lang="ru"><meta charset="utf-8"><title>Вход в редакцию</title><h1>Академическая · Вход</h1><form action="/login" method="post"><label>Одноразовый код из терминала <input type="password" name="code" required autocomplete="off"></label> <button>Войти</button></form></html>'
async function github(type,payload){
 const path='repos/aderpil21-source/academia-hotel/contents/assets/'+type+'.json'
 const args=['api','--hostname','github.com',...(payload?[path,'--method','PUT','--input','-']:[path+'?ref=main'])]
 return new Promise((resolve,reject)=>{
  const child=spawn('gh',args,{timeout:20000,windowsHide:true,stdio:['pipe','pipe','ignore'],env:{...process.env,GH_PROMPT_DISABLED:'1'}})
  let data=''
  child.stdout.on('data',v=>data+=v)
  child.on('error',reject)
  child.stdin.on('error',reject)
  child.stdin.end(payload?JSON.stringify(payload):'')
  child.on('close',code=>{
   try{
    const obj=JSON.parse(data)
    if(code)return reject(new Error('github'))
    resolve(payload?{saved:true}:{sha:obj.sha,content:obj.content})
   }catch(e){reject(e)}
  })
 })
}
export async function makeServer({remote=github,notify=console.log,now=Date.now,role='owner'}={}){
 const sources={}
 for(const name of Object.keys(pages))sources[name]=(await file(name+'.html')).toString()
 let code,expires,session,idle,absolute,failures=0,blocked=0
 function rotate(){
  code=secret();expires=now()+300000
  notify('Код на 5 минут: '+code)
 }
 rotate()
 const server=createServer({requestTimeout:15000,headersTimeout:8000},async(req,res)=>{
  const origin='http://127.0.0.1:'+server.address().port
  res.setHeader('Cache-Control','private, no-store')
  res.setHeader('X-Frame-Options','DENY')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; frame-src 'self' about:; object-src 'none'; form-action 'self'; base-uri 'none'")
  function send(status,data='',type='text/plain'){res.writeHead(status,{'Content-Type':type});res.end(data)}
  if('http://'+req.headers.host!==origin||req.headers['sec-fetch-site']==='cross-site')return send(403)
  const path=req.url.split('?')[0]
  if(req.method!=='GET'&&req.headers.origin!==origin)return send(403)
  async function body(max){
   let size=0;const chunks=[]
   for await(const part of req){size+=part.length;if(size>max)throw Error('size');chunks.push(part)}
   return Buffer.concat(chunks).toString()
  }
  try{
   if(path==='/login'&&req.method==='POST'){
    if(now()<blocked)return send(429)
    if(now()>=expires&&!session)rotate()
    if(!equal(new URLSearchParams(await body(256)).get('code'),code)){
     console.warn(JSON.stringify({event:'login_denied',time:now()}))
     if(++failures>=5){blocked=now()+60000;failures=0}
     return send(401,'Код неверен или истёк. Проверьте терминал.','text/plain; charset=utf-8')
    }
    failures=0;code=null;session=secret();idle=now()+900000;absolute=now()+28800000
    res.setHeader('Set-Cookie','hotel='+session+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800')
    res.setHeader('Location','/studio.html');return send(303)
   }
   if(session&&(now()>=idle||now()>=absolute)){session=null;rotate()}
   if(!equal(req.headers.cookie?.match(/(?:^|; *)hotel=([^;]+)/)?.[1],session)){
    if(req.method==='GET'&&path==='/')return send(200,login,'text/html; charset=utf-8')
    return send(401)
   }
   if(path==='/session')return send(204)
   idle=now()+900000
   if(path==='/logout'&&req.method==='POST'){
    session=null;rotate();res.setHeader('Set-Cookie','hotel=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');res.setHeader('Location','/');return send(303)
   }
   const type=path.match(/^\/control\/(studio|news)$/)?.[1]
   if(type){
    if(role!=='owner'&&!(role==='news'&&type==='news'))return send(403)
    let payload
    if(req.method==='PUT'){
     if(req.headers['content-type']!=='application/json')return send(415)
     const input=JSON.parse(await body(1300000))
     if(!/^[a-f0-9]{40}$/.test(input.sha))return send(400)
     const obj=JSON.parse(Buffer.from(input.content,'base64').toString())
     if(type==='news')validate(obj)
     else{
      if(!obj.theme||!obj.pages||Object.keys(obj).some(k=>!['pages','theme'].includes(k)))return send(422)
      for(const [name,src] of Object.entries(sources))design(src,obj,name)
     }
     payload={branch:'main',message:'Publish '+type+' via local editor',sha:input.sha,content:Buffer.from(JSON.stringify(obj)).toString('base64')}
    }else if(req.method!=='GET')return send(405)
    const result=await remote(type,payload)
    if(payload)console.log(JSON.stringify({event:'publish',time:now(),role,type}))
    return send(200,JSON.stringify(result),'application/json')
   }
   if(req.method!=='GET')return send(405)
   if(path==='/assets/studio-pages.json')return send(200,JSON.stringify(sources),'application/json')
   const asset=['/','/studio.html','/editor.html','/assets/studio.mjs','/assets/editor.mjs','/assets/studio.css','/assets/session.mjs'].includes(path)
   if(!asset&&!/^\/assets\/[a-zA-Z0-9_/-]+\.(?:webp|png|svg|css|mjs|json)$/.test(path))return send(404)
   const name=path==='/'?'/studio.html':path
   const mime={html:'text/html; charset=utf-8',mjs:'application/javascript',css:'text/css',json:'application/json',webp:'image/webp',png:'image/png',svg:'image/svg+xml'}
   return send(200,await file((asset?'internal':'.')+name),mime[name.split('.').pop()])
  }catch(e){return send(e.code==='ENOENT'?404:e.message==='size'?413:e.message==='github'?502:400)}
 })
 return server
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const server=await makeServer({role:process.env.HOTEL_ROLE||'owner'})
 server.listen(8739,'127.0.0.1',()=>console.log('http://127.0.0.1:8739/'))
}
