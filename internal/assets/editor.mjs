import {review} from './session.mjs'
if(window.top!==window.self){document.body.replaceChildren();throw Error("Frame blocked")}
import {validate,links,render,ordered} from './news.mjs'
const $=id=>document.getElementById(id)
const form=$('article'), fields=form.elements, storage='hotel-news-v1'+(document.documentElement.dataset.editor||'')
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
 versions();info();list();status(drafts[id]?'Локальная версия':'Опубликованная версия')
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
const api='/control/news'
async function save(remove){
 if(editing)return
 const id=current,a=read()
 if(!confirm(remove?'Убрать статью с сайта? Локальная копия останется в архиве.':'Отправить статью на сайт?'))return
 editing=true

 document.querySelector('.layout').inert=true
 try{
  status('Проверяю актуальную версию…')
  const headers={'Content-Type':'application/json'}
  const request=async(url,params={})=>{
   const res=await fetch(url,{headers,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(20000),...params})
   if(!res.ok)throw Error(res.status===413?'Превышен размер выпуска. Сократите текст или снимите старые статьи.':res.status===401?'Сеанс завершён. Откройте редактор заново.':res.status===409?'Версия изменилась. Обновите страницу.':'Ошибка публикации '+res.status+'. Сохраните локальную копию.')
   return res.json()
  }
  const file=await request(api+'?ref=main')
  const live=validate(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(file.content),c=>c.charCodeAt(0)))))
  const old=live.find(x=>x.id===a.id)||null
  if(JSON.stringify(old)!==JSON.stringify(base)||remove&&!old)throw Error('Статья изменилась или адрес занят. Сохраните копию и обновите страницу.')
  const next=validate(remove?live.filter(x=>x.id!==a.id):old?live.map(x=>x.id===a.id?a:x):[a,...live])
  if(file.manual){status('Ожидает подтверждения в GitHub');return review('news',next)}
  let binary=''
  for(const byte of new TextEncoder().encode(JSON.stringify(next,null,2)+'\n'))binary+=String.fromCharCode(byte)
  await request(api,{method:'PUT',body:JSON.stringify({sha:file.sha,branch:'main',message:(remove?'Archive ':'Publish ')+a.id,content:btoa(binary)})})
  posts=next
  delete drafts[id]
  if(remove)drafts[id]={article:a,state:'Архив',base:null}
  persist();openPost(remove?id:a.id)
  status(file.direct?'Изменения сохранены. Обновите новости на сайте через 30 секунд.':'GitHub принял изменения. Дождитесь успешной сборки в разделе «Ход публикации».')
 }catch(e){status(e.message)}finally{editing=false;document.querySelector('.layout').inert=false}
}
$('publish').onclick=()=>save(false)
$('archive').onclick=()=>save(true)
try{
 posts=validate(await (await fetch('assets/news.json',{cache:'no-store'})).json())
 const id=Object.keys(drafts)[0]||posts[0]?.id
 if(id)openPost(id);else create()
}catch{status('Не удалось открыть список. Обновите страницу.')}

const historyKey=()=>storage+'-history-'+current
function versions(){
 const panel=$('versions')
 panel.replaceChildren()
 const versions=JSON.parse(localStorage.getItem(storage+'-history-'+current)||'[]')
 for(const v of versions){
  const b=document.createElement('button')
  b.textContent='Открыть копию · '+new Date(v.time).toLocaleString('ru-RU')
  b.onclick=()=>create(v.article)
  panel.append(b)
 }
}
$('checkpoint').onclick=()=>{
 try{
  const prev=JSON.parse(localStorage.getItem(historyKey())||'[]')
  localStorage.setItem(historyKey(),JSON.stringify([{article:read(),time:Date.now()},...prev].slice(0,10)))
  versions();status('Версия сохранена')
 }catch{status('Не хватает места. Скачайте черновик.')}
}
$('export').onclick=()=>{
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([JSON.stringify(read())],{type:'application/json'}))
 link.download='hotel-draft.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
$('import').onchange=async e=>{
 const file=e.target.files[0]
 if(!file)return
 try{
  if(file.size>150000)throw Error()
  const a=JSON.parse(await file.text())
  if(!a||Array.isArray(a)||typeof a!=='object'||Object.values(a).some(v=>typeof v!=='string'&&typeof v!=='boolean'))throw Error()
  validate([{...a,id:uid(),title:a.title||'-',lead:a.lead||'-',category:a.category||'-',body:a.body||'-',alt:a.alt||'-',button:a.button||'-'}])
  create(a)
  status('Создана локальная копия. Проверьте поля перед публикацией.')
 }catch{status('Проверьте файл черновика. Поддерживается JSON редактора до 150 КБ.')}
 finally{e.target.value=''}
}
