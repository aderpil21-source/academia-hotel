import {review} from './session.mjs'
if(window.top!==window.self){document.body.replaceChildren();throw Error("Frame blocked")}
import {sizes,safeLink,plain,format,mediaURL,activate,validate,links,render,ordered} from './news.mjs'
const $=id=>document.getElementById(id)
const form=$('article'), fields=form.elements, storage='hotel-news-v1'+(document.documentElement.dataset.editor||'')
const status=s=>$('status').textContent=s
const drafts=JSON.parse(localStorage.getItem(storage)||'{}')
let posts=[],current,base,editing=false
const persist=()=>{localStorage.setItem(storage,JSON.stringify(drafts))}
const uid=()=> 'post-'+crypto.randomUUID().slice(0,12)
const post=id=>posts.find(a=>a.id===id)
let media=[],busy=false
const rich=$('rich')
function readBlocks(){
 const blocks=[]
 let block
 function visit(el,flags=0,href="",size=0){
  if(el.nodeType===3||el.nodeName==='BR'){
   const s=el.nodeType===3?el.data:'\n'
   if(!block){block={tag:'p',runs:[]};blocks.push(block)}
   if(s)block.runs.push(href||size?[s,flags,href,size]:[s,flags])
   return
  }
  const tag=el.nodeName
  const para=['P','DIV','H2','BLOCKQUOTE','LI'].includes(tag)
  if(para){
   block={tag:tag==='LI'?(el.parentNode.nodeName==='OL'?'ol':'ul'):tag==='DIV'?'p':tag.toLowerCase(),runs:[]}
   blocks.push(block)
  }
  if(tag==='B'||tag==='STRONG'||Number(el.style?.fontWeight)>=600)flags|=1
  if(tag==='I'||tag==='EM'||el.style?.fontStyle==='italic')flags|=2
  if(tag==='U'||el.style?.textDecoration?.includes('underline'))flags|=4
  if(tag==='A')href=safeLink(el.getAttribute('href'))
  const px=parseFloat(el.style?.fontSize)
  if(sizes.includes(px))size=px
  for(const child of el.childNodes)visit(child,flags,href,size)
  if(para)block=null
 }
 for(const child of rich.childNodes)visit(child)
 for(const b of blocks)if(b.runs.length===1&&b.runs[0][0]==='\n')b.runs=[]
 return blocks
}
function read(){
 const blocks=readBlocks()
 return {...Object.fromEntries(new FormData(form)),pinned:fields.pinned.checked,body:plain(blocks),blocks,media:structuredClone(media)}
}
function button(label,fn){
 const b=document.createElement('button')
 b.type='button';b.textContent=label;b.onclick=fn
 return b
}
for(const [label,cmd,arg] of [['Текст','formatBlock','p'],['Подзаголовок','formatBlock','h2'],['Жирный','bold'],['Курсив','italic'],['Подчеркнуть','underline'],['• Список','insertUnorderedList'],['1. Список','insertOrderedList'],['Цитата','formatBlock','blockquote'],['Очистить стиль','removeFormat'],['↶ Назад','undo'],['↷ Повторить','redo']]){
 const b=button(label,()=>{
  rich.focus()
  document.execCommand(cmd,false,arg)
  form.oninput()
 })
 b.onmousedown=e=>e.preventDefault()
 $('bar').append(b)
}
let savedRange
function remember(){
 const s=getSelection()
 if(s.rangeCount&&rich.contains(s.getRangeAt(0).commonAncestorContainer))savedRange=s.getRangeAt(0).cloneRange()
}
document.addEventListener('selectionchange',remember)
function restore(){
 if(!savedRange||!rich.contains(savedRange.commonAncestorContainer))return false
 const range=savedRange.cloneRange()
 rich.focus()
 const s=getSelection()
 s.removeAllRanges();s.addRange(range)
 return true
}
function selectedLink(){
 const node=savedRange?.startContainer
 const a=(node?.nodeType===3?node.parentElement:node)?.closest('a')
 return a&&rich.contains(a)&&a.contains(savedRange.endContainer)?a:null
}
const box=$('addressBox'),address=$('address')
function linkDialog(){
 remember()
 const a=selectedLink()
 if(!savedRange||!rich.contains(savedRange.commonAncestorContainer)||!a&&!savedRange.toString().trim()){
  status('Сначала выделите слова в тексте статьи');return
 }
 address.value=a?.getAttribute('href')||''
 $('addressError').textContent=''
 box.showModal();address.focus();address.select()
}
const insert=button('Ссылка',linkDialog)
insert.title='Ссылка на выделенные слова · Ctrl+K'
insert.onmousedown=e=>e.preventDefault()
const font=document.createElement('select')
font.setAttribute('aria-label','Размер выделенного текста')
font.add(new Option('Размер',''))
for(const n of sizes)font.add(new Option(n+' px',n))
font.oninput=e=>e.stopPropagation()
font.onchange=()=>{
 const px=Number(font.value);font.value=''
 if(!sizes.includes(px))return
 if(!restore()||!getSelection().toString().trim()){status('Сначала выделите текст');return}
 document.execCommand('styleWithCSS',false,false)
 document.execCommand('fontSize',false,'7')
 rich.querySelectorAll('font[size="7"]').forEach(el=>{
  el.removeAttribute('size');el.style.fontSize=px+'px'
 })
 remember();form.oninput()
}
$('bar').append(insert,font)
function changeLink(remove){
 let url=address.value.trim()
 if(/^[^\s@/:]+@[^\s@/:]+\.[^\s@/:]+$/.test(url))url='mailto:'+url
 if(/^\+?[\d ()-]{6,24}$/.test(url))url='tel:'+url.replace(/[ ()-]/g,'')
 if(/^[\wа-яё-]+(\.[\wа-яё-]+)+(\/|$)/i.test(url))url='https://'+url
 url=safeLink(url)
 if(!remove&&!url){$('addressError').textContent='Проверьте адрес ссылки';address.focus();return}
 const a=selectedLink()
 box.close()
 if(!restore())return
 if(a)getSelection().selectAllChildren(a)
 document.execCommand(remove?'unlink':'createLink',false,remove?undefined:url)
 remember();form.oninput()
}
$('applyAddress').onclick=()=>changeLink(false)
$('unlink').onclick=()=>changeLink(true)
$('cancelAddress').onclick=()=>box.close()
address.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();changeLink(false)}}
rich.onkeydown=e=>{
 if((e.ctrlKey||e.metaKey)&&e.code==='KeyK'){e.preventDefault();linkDialog()}
}
rich.onclick=e=>{if(e.target.closest('a'))e.preventDefault()}
async function storageInfo(){
 if(location.protocol!=='https:')return
 try{
  const r=await fetch('/space',{cache:'no-store'})
  if(!r.ok)return
  const {used,limit}=await r.json()
  $('space').textContent='Cloudflare · занято '+(used/1048576).toFixed(1)+' из '+limit/1048576+' МБ · включая черновики и резерв загрузок'
 }catch{}
}
storageInfo()
document.addEventListener('paste',e=>{
 const pictures=Array.from(e.clipboardData.files).filter(file=>file.type.startsWith('image/'))
 if(!pictures.length||box.open||$('modal').open)return
 e.preventDefault();upload(pictures)
},true)
rich.onpaste=e=>{if(e.defaultPrevented)return;e.preventDefault();document.execCommand('insertText',false,e.clipboardData.getData('text/plain'))}
const removed=[]
function organize(){
 const holder=$('organize'),stash=$('removed')
 holder.replaceChildren();stash.replaceChildren()
 const blocks=readBlocks()
 function apply(){
  savedRange=null;rich.innerHTML=format(blocks);form.oninput()
 }
 function move(i,j){
  if(i===j||j<0||j>=blocks.length)return
  blocks.splice(j,0,blocks.splice(i,1)[0]);apply()
 }
 blocks.forEach((b,i)=>{
  const row=document.createElement('div')
  row.className='tools';row.draggable=true
  row.ondragstart=e=>e.dataTransfer.setData('application/x-paragraph',String(i))
  row.ondragover=e=>e.preventDefault()
  row.ondrop=e=>{e.preventDefault();const from=e.dataTransfer.getData('application/x-paragraph');if(from&&blocks[Number(from)])move(Number(from),i)}
  const caption=document.createElement('span')
  caption.style.cssText='flex:1;min-width:100px;overflow-wrap:anywhere'
  caption.textContent=(i+1)+' · '+(plain([b]).slice(0,42)||'Пустая строка')
  const up=button('↑',()=>move(i,i-1)),down=button('↓',()=>move(i,i+1))
  up.disabled=!i;down.disabled=i===blocks.length-1
  up.setAttribute('aria-label','Выше');down.setAttribute('aria-label','Ниже')
  row.append(caption,up,down,button(b.tag==='blockquote'?'Обычный текст':'Врезка',()=>{b.tag=b.tag==='blockquote'?'p':'blockquote';apply()}),button('Убрать',()=>{removed.push({b,i});blocks.splice(i,1);apply()}))
  holder.append(row)
 })
 removed.forEach(({b,i},j)=>stash.append(button('Вернуть · '+plain([b]).slice(0,36),()=>{blocks.splice(i,0,b);removed.splice(j,1);apply()})))
}
$('organize').parentElement.ontoggle=organize
rich.ondrop=e=>e.preventDefault()
$('library').ontoggle=()=>{
 const panel=$('reuse')
 panel.replaceChildren()
 if(!$('library').open)return
 const known=new Set()
 for(const post of posts)for(const m of post.media||[]){
  if(known.has(m.id))continue
  known.add(m.id)
  const add=button('+ '+(m.caption||post.title).slice(0,40),()=>{
   if(media.length>=12||media.some(x=>x.id===m.id)){status('Проверьте количество слайдов и повторы');return}
   media.push({...m});draw();form.oninput()
  })
  add.style.maxWidth='185px'
  if(m.kind==='photo'){
   const img=new Image()
   img.alt=m.caption;img.loading='lazy';img.src=mediaURL(m)
   img.style.cssText='width:100%;height:90px;object-fit:contain;display:block'
   add.prepend(img)
  }else add.prepend('Видео · ')
  panel.append(add)
 }
 if(!known.size)panel.textContent='После публикации здесь появятся загруженные фото и видео'
}
$('takePhoto').onclick=async()=>{
 const id=current
 try{
  const url=new URL($('imageLink').value)
  if(url.origin!=='https://ranepa-hotel.ru'||!/^\/assets\/[a-zA-Z0-9_/-]+\.(png|jpe?g|webp)$/i.test(url.pathname)||url.search||url.username||url.password)throw Error()
  const r=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(15000)})
  if(!r.ok||Number(r.headers.get('Content-Length'))>25*1048576)throw Error()
  const photo=await r.blob()
  if(id===current){$('imageLink').value='';await upload([photo])}
 }catch{status('Проверьте адрес фото на ranepa-hotel.ru или скачайте снимок и выберите файл')}
}
function draw(){
 const panel=$('slides')
 panel.replaceChildren()
 media.forEach((m,i)=>{
  const card=document.createElement('figure'),el=document.createElement(m.kind==='photo'?'img':'video')
  el.src=mediaURL(m)
  if(m.kind==='video'){el.controls=true;el.preload='metadata'}else el.alt='Фото '+(i+1)
  const input=document.createElement('input')
  input.maxLength=180;input.placeholder='Подпись к слайду';input.value=m.caption
  input.setAttribute('aria-label','Подпись '+(i+1))
  input.oninput=()=>{m.caption=input.value}
  const move=d=>{media.splice(i,1);if(d)media.splice(i+d,0,m);draw();form.oninput()}
  const back=button('← Назад',()=>move(-1)),next=button('Далее →',()=>move(1))
  back.disabled=i===0;next.disabled=i===media.length-1
  card.append('Слайд '+(i+1),el,input,back,next,button('Убрать',()=>move(0)))
  panel.append(card)
 })
}
async function prepare(file){
 if(['video/mp4','video/webm'].includes(file.type)){
  if(file.size>50*1048576)throw Error('Видео больше 50 МБ')
  return file
 }
 if(!['image/jpeg','image/webp','image/png'].includes(file.type)||file.size>25*1048576)throw Error('Выберите JPG, PNG или WebP до 25 МБ либо MP4 или WebM до 50 МБ')
 const bitmap=await createImageBitmap(file)
 const ratio=Math.min(1,2400/Math.max(bitmap.width,bitmap.height))
 const canvas=document.createElement('canvas')
 canvas.width=Math.max(1,Math.round(bitmap.width*ratio));canvas.height=Math.max(1,Math.round(bitmap.height*ratio))
 const ctx=canvas.getContext('2d')
 ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close()
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.88))
 if(!blob||!['image/webp','image/jpeg'].includes(blob.type)){
  ctx.globalCompositeOperation='destination-over';ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height)
  return new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.88))
 }
 return blob
}
async function upload(files){
 if(busy||editing||!files.length)return
 if(media.length+files.length>12){status('В одной новости помещается 12 слайдов');return}
 busy=true
 $('article').inert=true;document.querySelector('aside').inert=true
 const buttons=[...document.querySelectorAll('button:not(form button),#import')].filter(el=>!el.disabled)
 buttons.forEach(el=>el.disabled=true)
 try{
 for(const [i,file] of Array.from(files).entries()){
  const label='Файл '+(i+1)+' из '+files.length
  $('progress').textContent=label+' · подготовка'
  const blob=await prepare(file)
  const send=async(path,method,body)=>{
   const r=await fetch(path,{method,body,redirect:'error',signal:AbortSignal.timeout(60000)})
   if(!r.ok)throw Error(({401:'Войдите снова',413:'Слишком большой файл',415:'Формат файла не поддерживается',429:'Повторите через минуту',507:'Хранилище заполнено'})[r.status]||'Загрузка не удалась. Повторите выбор файла')
   return r
  }
  const {id,step}=await (await send('/upload?size='+blob.size+'&type='+encodeURIComponent(blob.type),'POST')).json()
  for(let pos=0;pos<blob.size;pos+=step){
   await send('/upload/'+id+'?offset='+pos,'PUT',blob.slice(pos,pos+step))
   $('progress').textContent=label+' · '+Math.min(100,Math.round(100*(pos+step)/blob.size))+'%'
  }
  media.push({id,caption:'',kind:blob.type.startsWith('video/')?'video':'photo'})
  draw();form.oninput()
 }
 $('progress').textContent='Готово · '+media.length+' из 12'
 }catch(e){$('progress').textContent=e.message}
 finally{storageInfo();busy=false;$('article').inert=false;document.querySelector('aside').inert=false;buttons.forEach(el=>el.disabled=false);$('files').value=''}
}
$('files').onchange=e=>upload(e.target.files)
$('drop').ondragover=e=>e.preventDefault()
$('drop').ondrop=e=>{e.preventDefault();upload(e.dataTransfer.files)}
for(const i of [4,5,6,7,8,9,10,11,12,13,14,15,18,19,20,21,22,23,24,26,27,31,36,37,38])fields.cover.add(new Option('Галерея · '+i,String(i).padStart(2,'0')))
links.forEach((v,i)=>fields.target.add(new Option(['Без кнопки','Путеводитель','Вопросы гостей','Деловые поездки','Предложения','Номера','Бронирование','Услуги','Галерея','Контакты'][i],v)))
function list(){
 $('list').replaceChildren()
 for(const id of new Set([...Object.keys(drafts),...ordered(posts).map(a=>a.id)])){
  const a=drafts[id]?.article||post(id)
  const state=drafts[id]?.state||'На сайте'
  if($('filter').value&&state!==$('filter').value||![a.title,a.category,a.tags,a.body].join(' ').toLowerCase().includes($('search').value.toLowerCase()))continue
  const b=document.createElement('button')
  b.textContent=state+' · '+(a.title||'Новая статья')
  b.setAttribute('aria-current',String(id===current))
  b.onclick=()=>openPost(id)
  $('list').append(b)
 }
}
function info(){
 const a=read()
 if($('organize').parentElement.open)organize()
 $('count').textContent=a.body.length+' знаков · '+Math.max(1,Math.ceil(a.body.trim().split(/\s+/).length/180))+' мин чтения'
 $('photo').hidden=!a.cover
 if(a.cover)$('photo').src='assets/gallery/'+a.cover+'.webp'
}
function openPost(id){
 savedRange=null
 current=id
 removed.length=0
 $('imageLink').value=''
 const a=drafts[id]?.article||post(id)
 base=drafts[id]?drafts[id].base:post(id)||null
 media=structuredClone(a.media||[])
 draw();$('progress').textContent=''
 rich.innerHTML=format(a.blocks|| (a.body||'').split(/\n\s*\n/).map(x=>({tag:x.startsWith("## ")?"h2":"p",runs:[[x.replace(/^## /,""),0]]})))
 for(const el of fields)if(!el.name)continue;else if(el.type==='checkbox')el.checked=a.pinned
 else el.value=a[el.name]||''
 fields.id.readOnly=!!base
 $('archive').disabled=!base
 $('shareVK').hidden=!base
 if(base)$('shareVK').href='https://vk.com/share.php?url='+encodeURIComponent('https://ranepa-hotel.ru/news.html?article='+base.id)
 versions();info();list();status(drafts[id]?'Локальная версия':'Опубликованная версия')
}
function create(a={}){
 const id=uid()
 drafts[id]={article:{category:'Гостиница',date:new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Kaliningrad'}).format(new Date()),...a,id,pinned:false},state:'Черновик',base:null}
 persist();openPost(id)
}
form.onsubmit=e=>e.preventDefault()
form.oninput=e=>{
 if(e?.target===$('files'))return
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
 try{$('view').innerHTML=render(read(),true);activate($('view'));$('modal').showModal()}catch(e){status(e.message)}
}
$('close').onclick=()=>{$('modal').close();$('view').replaceChildren()}
$('download').onclick=()=>{
 const a=read(),l=document.createElement('a')
 l.href=URL.createObjectURL(new Blob([[a.title,a.lead,a.body,a.author].join('\n\n')],{type:'text/plain;charset=utf-8'}))
 l.download='article.txt';l.click();setTimeout(()=>URL.revokeObjectURL(l.href),1000)
}
$('modal').addEventListener('close',()=>$('view').replaceChildren())
const api='/control/news'
async function save(remove){
 if(editing||busy)return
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
  if(file.size>1048576)throw Error()
  const a=JSON.parse(await file.text())
  if(!a||Array.isArray(a)||typeof a!=='object')throw Error()
  validate([{...a,...(!a.body?.trim()?{blocks:undefined,body:'-'}:{}),id:uid(),title:a.title||'-',lead:a.lead||'-',category:a.category||'-',body:a.body?.trim()?a.body:'-',alt:a.alt||'-',button:a.button||'-'}])
  create(a)
  status('Создана локальная копия. Проверьте поля перед публикацией.')
 }catch{status('Проверьте файл черновика. Поддерживается JSON редактора до 1 МБ.')}
 finally{e.target.value=''}
}
