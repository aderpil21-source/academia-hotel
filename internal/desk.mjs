import {secret32,accept} from './totp.mjs'
import {media,checkFiles} from './media.mjs'
import {validate} from '../assets/news.mjs'
import initial from '../assets/news.json' with {type:'json'}
const enc=new TextEncoder()
const hex=b=>Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,'0')).join('')
const random=()=>hex(crypto.getRandomValues(new Uint8Array(24)))
const digest=async s=>hex(await crypto.subtle.digest('SHA-256',enc.encode(s)))
const html=(s,status=200)=>new Response('<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Редакция гостиницы</title><style>body{font:17px/1.6 system-ui;color:#29345b;margin:6vh auto;padding:0 20px;max-width:640px}button,input{font:inherit;border:1px solid #ccc;padding:9px;border-radius:8px;max-width:90%}button{background:#ca0f3e;color:white;cursor:pointer}form{margin:18px 0}code{overflow-wrap:anywhere;font-size:19px}</style><main>'+s+'</main></html>',{status,headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'private,no-store','Referrer-Policy':'same-origin','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'",'X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff'}})
export const login=(msg='',status=200)=>html('<h1>Редакция новостей</h1>'+msg+'<form method="post" action="/newsroom"><label>Пароль редактора<br><input type="password" name="password" required autocomplete="current-password"></label><p><label>Код из приложения, если подключён<br><input name="otp" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code"></label></p> <button>Войти</button></form><p>Пароль выдаёт владелец сайта</p><a href="/">Вход для владельца</a>',status)
const json=(v,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'no-store'}})
function team(users,info=''){
 return html('<a href="/">← Студия</a><h1>Редакторы новостей</h1><section><button id="export-news" type="button">Скачать новости и медиа</button><p id="export-status" role="status">Выберите папку в Chrome или Edge на компьютере. Сохраняются опубликованные новости и загруженные в карусель фото и видео. Внешние видео сохраняются ссылками. У готовой копии есть файл verified.json</p></section><script defer src="/team/export.js"></script>'+info+'<p>Каждый редактор может создавать, менять и снимать новости с публикации. Подключайте код вместе с редактором. Его текущий сеанс завершится. При потере телефона отзовите доступ и создайте новую запись.</p><p>Вход сотрудников <a href="/newsroom">/newsroom</a></p><form method="post" action="/team/create"><label>Имя или псевдоним <input required name="name" maxlength="40"></label> <button>Создать пароль</button></form>'+users.map(u=>(u.factor?'<p>'+u.name+' · '+(u.lastStep?'Двойная защита включена':'Ожидается первый вход с кодом')+'</p>':'<form method="post" action="/team/factor">'+u.name+' · Только пароль <button name="id" value="'+u.id+'">Подключить код из приложения</button></form>')+'<form method="post" action="/team/revoke">'+u.name+' <button name="id" value="'+u.id+'">Отозвать доступ</button></form>').join(''))
}
export async function desk(db,req){
 const path=new URL(req.url).pathname
 if(req.headers.get('X-Public')==='1')return media(db,req,null)
 if(path==='/feed'){
 const release=await db.get('release')
 return Response.json(release?.posts??initial,{headers:{'Access-Control-Allow-Origin':'*','Cache-Control':'public,max-age=30','X-Content-Type-Options':'nosniff'}})
 }
 const users=await db.get('users')||[]
 if(path==='/team')return team(users)
 if(path==='/team/create'){
 const name=(await req.formData()).get('name')?.trim()
 if(!/^[а-яёa-z0-9 ._-]{1,40}$/iu.test(name||'')||users.length>=40||users.some(u=>u.name===name))return team(users,'Проверьте имя. Максимум 40 редакторов, без повторов.')
 const password=random()
 const hash=await digest(password)
 const next=[...users,{name,hash,id:random()}]
 await db.put('users',next)
 return html('<h1>Пароль для '+name+'</h1><p>Скопируйте сейчас. Повторно пароль не показывается. Не обновляйте страницу.</p><code>'+password+'</code><p><a href="/team">Готово</a></p>')
 }
 if(path==='/team/factor'){
  const id=(await req.formData()).get('id')
  const u=users.find(x=>x.id===id)
  if(!u||u.factor)return html('Подключение недоступно',409)
  u.factor=secret32()
  const sessions=(await db.get('sessions')||[]).filter(s=>s.user!==id)
  await db.put({users,sessions})
  return html('<h1>Защита входа · '+u.name+'</h1><p>На телефоне редактора откройте приложение-аутентификатор. Добавьте ключ вручную, укажите название «Академическая» и выберите код по времени.</p><code>'+u.factor+'</code><p>Ключ виден один раз. Не пересылайте его вместе с паролем. На устройстве редактора откройте /newsroom и введите пароль и шестизначный код. Для следующего входа дождитесь нового кода.</p><a href="/team">К редакторам</a>')
 }
 if(path==='/team/revoke'){
 const id=(await req.formData()).get('id')
 await db.put('users',users.filter(u=>u.id!==id))
 return Response.redirect(new URL('/team',req.url),303)
 }
 if(path==='/newsroom'){
 const form=await req.formData()
 const hash=await digest(String(form.get('password')||'').trim())
 const u=users.find(u=>u.hash===hash)
 if(!u)return login('Проверьте пароль и код',401)
 if(u.factor){
  const valid=await accept(u,String(form.get('otp')||''),Date.now())
  await db.put('users',users)
  if(!valid)return login('Проверьте пароль и код. После пяти ошибок подождите минуту',401)
 }
 const id=random()
 const now=Date.now()
 const sessions=(await db.get('sessions')||[]).filter(s=>s.until>now&&s.user!==u.id)
 await db.put('sessions',[...sessions,{id,user:u.id,until:now+8*3600000}])
 return new Response(null,{status:303,headers:{Location:'/editor.html','Cache-Control':'no-store','Set-Cookie':'__Host-studio=n'+id+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=28800'}})
 }
 let actor='owner'
 if(req.headers.get('X-Editor')){
 const sessions=await db.get('sessions')||[]
 const session=sessions.find(s=>s.id===req.headers.get('X-Editor')&&s.until>Date.now())
 if(!session||!users.some(u=>u.id===session.user))return login('Войдите снова',401)
 actor=session.user
 if(path==='/logout'){
 await db.put('sessions',sessions.filter(s=>s!==session))
 return new Response(null,{status:204,headers:{'Set-Cookie':'__Host-studio=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0'}})
 }
 }
 if(path.startsWith('/upload')||path.startsWith('/media/'))return media(db,req,actor)
 if(path==='/space')return json({used:await db.get('bytes')||0,limit:1024**3})
 if(path==='/session')return new Response(null,{status:204,headers:{'X-Profile':actor,'Cache-Control':'no-store'}})
 if(path!=='/control/news'&&path!=='/assets/news.json')return json({},403)
 const release=await db.get('release')||{posts:initial,sha:'initial'}
 if(path==='/assets/news.json')return json(release.posts)
 if(req.method==='GET'){
 return json({sha:release.sha,content:btoa(Array.from(enc.encode(JSON.stringify(release.posts)),b=>String.fromCharCode(b)).join('')),direct:true})
 }
 try{
 const {sha,content}=await req.json()
 if(sha!==release.sha)return json({},409)
 const posts=validate(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(content),c=>c.charCodeAt(0)))))
 if(posts.some(x=>typeof x.cover!=='string'||typeof x.date!=='string'))return json({},422)
 const before=new Map(release.posts.map(a=>[a.id,JSON.stringify(a)]))
 const after=new Map(posts.map(a=>[a.id,JSON.stringify(a)]))
 if([...new Set([...before.keys(),...after.keys()])].filter(k=>before.get(k)!==after.get(k)).length!==1)return json({},422)
 if(enc.encode(JSON.stringify(posts)).length>880000)return json({},413)
 if(!await checkFiles(db,posts,actor,release.posts))return json({},422)
 const next={posts,sha:random(),actor,time:Date.now()}
 await db.put({release:next,previous:release})
 return json({ok:true})
 }catch{return json({},422)}
}
