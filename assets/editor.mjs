if(window.top!==window.self){document.body.replaceChildren();throw Error("Frame blocked")}
import {validate,links,render,ordered} from './news.mjs'
const $=id=>document.getElementById(id)
const form=$('article'), fields=form.elements, storage='hotel-news-v1'
const status=s=>$('status').textContent=s
const drafts=JSON.parse(localStorage.getItem(storage)||'{}')
let posts=[],current,base,editing=false
const persist=()=>{localStorage.setItem(storage,JSON.stringify(drafts))}
const uid=()=> 'post-'+crypto.randomUUID().slice(0,12)
const post=id=>posts.find(a=>a.id===id)
const read=()=>({...Object.fromEntries(new FormData(form)),pinned:fields.pinned.checked})
for(let i=1;i<=44;i++)fields.cover.add(new Option('Галерея · '+i,String(i).padStart(2,'0')))
links.forEach((v,i)=>fields.target.add(new Option(['Без кнопки','Путеводитель','Вопросы гостей','Деловые поездки','Предложения','Номера','Бронирование','Услуги','Галерея','Контакты'][i],v)))
function list(){
 $('list').replaceChildren()
 for(const id of new Set([...Object.keys(drafts),...ordered(posts).map(a=>a.id)])){
  const a=drafts[id]?.article||post(id)
  const state=drafts[id]?.state||'На сайте'
  if($('filter').value&&state!==$('filter').value||![a.title,a.category,a.body].join(' ').toLowerCase().includes($('search').value.toLowerCase()))continue
  const b=document.createElement('button')
  b.textContent=state+' · '+(a.title||'Новая статья')
  b.setAttribute('aria-current',String(id===current))
  b.onclick=()=>openPost(id)
  $('list').append(b)
 }
}
function info(){
 const a=read()
 $('count').textContent=a.body.length+' знаков · '+Math.max(1,Math.ceil(a.body.trim().split(/\s+/).length/180))+' мин чтения'
 $('photo').hidden=!a.cover
 if(a.cover)$('photo').src='assets/gallery/'+a.cover+'.webp'
}
function openPost(id){
 current=id
 const a=drafts[id]?.article||post(id)
 base=drafts[id]?drafts[id].base:post(id)||null
 for(const el of fields)if(el.type==='checkbox')el.checked=a.pinned
 else el.value=a[el.name]||''
 fields.id.readOnly=!!base
 $('archive').disabled=!base
 info();list();status(drafts[id]?'Локальная версия':'Опубликованная версия')
}
function create(a={}){
 const id=uid()
 drafts[id]={article:{category:'Гостиница',date:new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Kaliningrad'}).format(new Date()),...a,id,pinned:false},state:'Черновик',base:null}
 persist();openPost(id)
}
form.onsubmit=e=>e.preventDefault()
form.oninput=()=>{
 drafts[current]={article:read(),state:'Черновик',base}
 try{persist();status('Черновик сохранён на устройстве')}catch{status('Не удалось сохранить. Скачайте текст.')}
 info();list()
}
$('create').onclick=()=>create()
$('clone').onclick=()=>create(read())
$('search').oninput=$('filter').onchange=list
$('revert').onclick=()=>{
 if(!confirm('Удалить локальную версию этого материала?'))return
 delete drafts[current];persist()
 if(post(current))openPost(current)
 else if(posts.length)openPost(posts[0].id)
 else create()
}
$('preview').onclick=()=>{
 try{$('view').innerHTML=render(read(),true);$('modal').showModal()}catch(e){status(e.message)}
}
$('close').onclick=()=>$('modal').close()
$('download').onclick=()=>{
 const a=read(),l=document.createElement('a')
 l.href=URL.createObjectURL(new Blob([[a.title,a.lead,a.body,a.author].join('\n\n')],{type:'text/plain;charset=utf-8'}))
 l.download='article.txt';l.click();setTimeout(()=>URL.revokeObjectURL(l.href),1000)
}
const api='https://api.github.com/repos/aderpil21-source/academia-hotel/contents/assets/news.json'
async function save(remove){
 if(editing)return
 const token=$('key').value.trim()
 if(!token)return status('Введите ключ GitHub для публикации')
 const id=current,a=read()
 if(!confirm(remove?'Убрать статью с сайта? Локальная копия останется в архиве.':'Отправить статью на сайт?'))return
 editing=true
 $('key').value=''
 document.querySelector('.layout').inert=true
 try{
  status('Проверяю актуальную версию…')
  const headers={Authorization:'Bearer '+token,'Content-Type':'application/json'}
  const request=async(url,params={})=>{
   const res=await fetch(url,{headers,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(20000),...params})
   if(!res.ok)throw Error(res.status===409?'Версия изменилась. Обновите страницу.':'GitHub '+res.status+'. Проверьте права ключа и состояние репозитория.')
   return res.json()
  }
  const file=await request(api+'?ref=main')
  const live=validate(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(file.content),c=>c.charCodeAt(0)))))
  const old=live.find(x=>x.id===a.id)||null
  if(JSON.stringify(old)!==JSON.stringify(base)||remove&&!old)throw Error('Статья изменилась или адрес занят. Сохраните копию и обновите страницу.')
  const next=validate(remove?live.filter(x=>x.id!==a.id):old?live.map(x=>x.id===a.id?a:x):[a,...live])
  let binary=''
  for(const byte of new TextEncoder().encode(JSON.stringify(next,null,2)+'\n'))binary+=String.fromCharCode(byte)
  await request(api,{method:'PUT',body:JSON.stringify({sha:file.sha,branch:'main',message:(remove?'Archive ':'Publish ')+a.id,content:btoa(binary)})})
  posts=next
  delete drafts[id]
  if(remove)drafts[id]={article:a,state:'Архив',base:null}
  persist();openPost(remove?id:a.id)
  status('GitHub принял изменения. Дождитесь успешной сборки в разделе «Ход публикации».')
 }catch(e){status(e.message)}finally{editing=false;document.querySelector('.layout').inert=false}
}
$('publish').onclick=()=>save(false)
$('archive').onclick=()=>save(true)
try{
 posts=validate(await (await fetch('assets/news.json',{cache:'no-store'})).json())
 const id=Object.keys(drafts)[0]||posts[0]?.id
 if(id)openPost(id);else create()
}catch{status('Не удалось открыть список. Обновите страницу.')}
