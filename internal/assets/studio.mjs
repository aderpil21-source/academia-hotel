import {rates} from './rates.mjs'
import {review} from './session.mjs'
import {design,pages,roles,groups,palette,photos} from './design.mjs'
if(top!==self){document.body.replaceChildren();throw Error('Frame blocked')}
const $=id=>document.getElementById(id),frame=$('preview'),key='studio-1'
const say=s=>$('status').textContent=s
const json=JSON.stringify, empty=()=>({pages:{},theme:{}})
const get=async f=>{const r=await fetch('assets/'+f+'.json',{cache:'no-store'});if(!r.ok)throw Error('Нет файла '+f);return r.json()}
let sources,base,state,selected='',tab='edit',clean=false,timer,scroll=0
const undo=[],redo=[]
const page=()=>$('page').value
const local=()=>state.pages[page()]??={}
const colorSet=()=>$('scope').value==='all'?state.theme:(local().theme??={})
function opt(el,items){for(const [v,t] of Object.entries(items))el.add(new Option(t,v))}
opt($('page'),pages);opt($('role'),roles)
function check(data){
 if(!data?.pages||!data.theme||Object.keys(data).some(k=>!['pages','theme'].includes(k))||Object.keys(data.pages).some(k=>!Object.hasOwn(pages,k))||new TextEncoder().encode(json(data)).length>600000)throw Error('Проверьте размер и формат копии')
 const hotel=data.pages.index?.hotel||{}
 for(const row of [...(hotel.answers||[]),...(hotel.translations||[])])if(Object.values(row).some(x=>typeof x!=='string'||!x.trim()))throw Error('Заполните все поля в разделе «Гостиница»')
 for(const [name,src] of Object.entries(sources))design(src,data,name)
 return data
}
function remember(){
 try{localStorage.setItem(key,json({base,state}));say('Черновик сохранён на устройстве')}catch{say('Не удалось сохранить. Скачайте копию.')}
 $('undo').disabled=!undo.length;$('redo').disabled=!redo.length
}
function change(fn,refresh=false){
 const before=json(state)
 fn()
 if(before===json(state))return
 undo.push(before);if(undo.length>60)undo.shift()
 redo.length=0;remember()
 clearTimeout(timer);timer=setTimeout(draw,120)
 if(refresh)panel()
}
function historyStep(from,to){
 if(!from.length)return
 to.push(json(state));state=JSON.parse(from.pop());selected='';remember();panel();draw()
}
$('undo').onclick=()=>historyStep(undo,redo)
$('redo').onclick=()=>historyStep(redo,undo)
function size(){
 const box=frame.parentElement,w=Number($('width').value)||box.clientWidth,k=Math.min(1,box.clientWidth/w)
 frame.style.cssText='width:'+w+'px;height:'+box.clientHeight/k+'px;transform:scale('+k+');margin-left:'+Math.max(0,(box.clientWidth-w*k)/2)+'px'
}
new ResizeObserver(size).observe(frame.parentElement)
$('width').onchange=size
function draw(){
 if(!sources)return
 const html=design(sources[page()],state,page(),true)
 frame.srcdoc=html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace('</head>','<style>html{scroll-behavior:auto!important}'+(clean?'':'[data-edit]{cursor:pointer}[data-edit]:hover,[data-active]{outline:2px solid #ca0f3e;outline-offset:3px}')+'</style></head>')
}
frame.onload=()=>{
 const d=frame.contentDocument
 if(!d||!sources)return
 d.querySelector('[data-edit="'+selected+'"]')?.setAttribute('data-active','')
 frame.contentWindow.scrollTo(0,scroll)
 frame.contentWindow.onscroll=()=>scroll=frame.contentWindow.scrollY
 d.addEventListener('click',e=>{
  e.preventDefault()
  const node=e.target.closest('[data-edit]')
  if(clean||!node)return
  d.querySelector('[data-active]')?.removeAttribute('data-active')
  node.setAttribute('data-active','');selected=node.dataset.edit;tab='edit';panel()
 })
 d.documentElement.dataset.editorReady='yes'
}
function btn(root,label,fn){
 const b=document.createElement('button');b.textContent=label;b.onclick=fn;root.append(b);return b
}
function field(root,label,value,fn,options,rows=0){
 const l=document.createElement('label'),el=document.createElement(options?'select':rows?'textarea':'input')
 l.textContent=label;l.append(el);root.append(l)
 if(options)opt(el,options)
 if(rows)el.rows=rows
 el.value=value||''
 el.oninput=()=>change(()=>fn(el.value),!!options)
 return el
}
const colors={'':'Исходный',...Object.fromEntries(palette.map(c=>[c,c]))}
const images={'':'Исходное фото',...Object.fromEntries(photos.map((s,i)=>[s,['Фасад','Одноместный','Двухместный','Повышенный комфорт'][i]||'Галерея · '+(i-3)]))}
function photo(root,value,fn){
 field(root,'Фотография',value,fn,images)
 if(value){const img=document.createElement('img');img.src='assets/'+value;img.alt='Выбранная фотография';root.append(img)}
}
function edit(){
 const root=$('fields');root.replaceChildren()
 const node=frame.contentDocument?.querySelector('[data-edit="'+selected+'"]')
 if(!node)return
 const id=selected, data=local().items?.[id]||{}
 const set=k=>v=>{const items=local().items??={};(items[id]??={})[k]=v}
 if(node.tagName==='IMG'){
  photo(root,data.photo,set('photo'));field(root,'Описание фото',data.alt??node.alt,set('alt'))
 }else{
  field(root,'Текст',data.text??node.innerText,set('text'),null,5)
  if(node.tagName==='A')field(root,'Переход',data.link,set('link'),{'':'Исходная ссылка',...pages})
  field(root,'Цвет текста',data.fg,set('fg'),colors);field(root,'Фон элемента',data.bg,set('bg'),colors)
 }
 btn(root,'Вернуть исходный элемент',()=>{change(()=>{if(local().items)delete local().items[id]});selected='';panel()})
}
function swatches(){
 const root=$('palette');root.replaceChildren()
 const k=$('role').value
 for(const [label,values] of Object.entries(groups)){
  const p=document.createElement('p');p.textContent=label;root.append(p)
  for(const hex of values){
   const c='#'+hex,b=btn(root,'',()=>change(()=>colorSet()[k]=c,true))
   b.className='chip';b.style.background=c;b.title=c;b.setAttribute('aria-label',c);b.setAttribute('aria-pressed',String(colorSet()[k]===c))
  }
 }
 const p=document.createElement('p');p.textContent=colorSet()[k]||'Исходный цвет';root.append(p)
 const theme={...state.theme,...local().theme}
 const luminance=c=>{
  const [r,g,b]=c.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4)
  return .2126*r+.7152*g+.0722*b
 }
 for(const [name,fg,bg] of [['Кнопки',theme.label||'#FFFFFF',theme.action||theme.red||'#CA0F3E'],['Основной текст',theme.ink||'#171F29',theme.bg||'#FFFFFF'],['Подвал',theme.foot||'#FFFFFF',theme.bottom||'#171F29']]){
  const a=luminance(fg),b=luminance(bg),ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05)
  const sample=document.createElement('div')
  sample.style.cssText='padding:10px;border-radius:8px;margin:6px 0;color:'+fg+';background:'+bg
  sample.textContent=name+' · '+ratio.toFixed(1)+' : 1'
  root.append(sample)
  if(ratio<4.5){const warn=document.createElement('strong');warn.textContent=name+' — слабый контраст';root.append(warn)}
 }
}
function blocks(){
 const root=$('cards');root.replaceChildren()
 const list=local().blocks||[]
 list.forEach((b,i)=>{
  const box=document.createElement('details'),s=document.createElement('summary')
  s.textContent=(i+1)+'. '+(b.title||'Новый блок');box.append(s);box.open=i===list.length-1||i===Number(root.dataset.open);root.append(box)
  box.ontoggle=()=>{if(box.open)root.dataset.open=i}
  for(const [k,t] of [['title','Заголовок'],['text','Текст'],['label','Текст кнопки'],['alt','Описание фото']])field(box,t,b[k],v=>{b[k]=v;if(k==='title')s.textContent=(i+1)+'. '+v},null,k==='text'?4:0)
  field(box,'Ссылка',b.link,v=>b.link=v,{'':'Без кнопки',...pages})
  photo(box,b.photo,v=>b.photo=v)
  for(const [k,t] of [['ink','Текст'],['paper','Фон']])field(box,t,b.theme?.[k],v=>{if(v)b.theme[k]=v;else delete b.theme[k]},colors)
  for(const [delta,t] of [[-1,'↑'],[1,'↓']])btn(box,t,()=>change(()=>list.splice(i+delta,0,...list.splice(i,1)),true)).disabled=!list[i+delta]
  btn(box,'Копия',()=>change(()=>list.splice(i+1,0,structuredClone(b)),true))
  btn(box,'Удалить',()=>change(()=>list.splice(i,1),true))
 })
}
const locales={ru:'Русский',en:'English',de:'Deutsch',pl:'Polski',zh:'简体中文'}
let tariff='standard',category='single'
function hotelPanel(){
 const root=$('hotel');root.replaceChildren()
 const settings=()=>((state.pages.index??={}).hotel??={})
 const read=()=>state.pages.index?.hotel||{}
 const note=(text,tag='p')=>{const el=document.createElement(tag);el.textContent=text;root.append(el)}
 note('Настройки всего сайта','h2')
 note('Изменения вступят в силу после подтверждения в GitHub и сборки. Перед правкой скачайте копию.')
 field(root,'Фильм на главной',read().film===false?'off':'on',v=>settings().film=v==='on',{on:'Flight · 0:38',off:'Скрыть фильм'})
 note('Цены в рублях за сутки','h3')
 const plans={standard:'Стандартный',academic:'Студенты других вузов, абитуриенты и сотрудники',sport20:'Спорт · до 15 гостей',sport30:'Спорт · от 15 гостей',delegation:'Делегации',federal:'Командировки',base:'Сторонние сервисы'}
 const kinds={single:'Одноместный',double:'Двухместный',comfort:'Комфорт',bed:'Дополнительная кровать',fold:'Раскладная кровать'}
 function choose(label,value,list,fn){
   const el=field(root,label,value,()=>{},list)
   el.oninput=()=>{fn(el.value);hotelPanel()}
 }
 choose('Тариф',tariff,plans,v=>{tariff=v;if(!rates[v][category])category='single'})
 choose('Категория',category,Object.fromEntries(Object.keys(rates[tariff]).map(k=>[k,kinds[k]])),v=>category=v)
 const seasons=['11.01–конец февраля · 16.11–23.12','01.03–30.04 · 16.10–15.11','01.05–15.10 · 24.12–10.01']
 rates[tariff][category].forEach((amount,i)=>{
   const key=[tariff,category,i].join('.')
   const el=field(root,seasons[i],read().prices?.[key]??amount,()=>{})
   el.type='number';el.min='1';el.max='1000000';el.step='1';el.required=true
   el.oninput=()=>{if(el.reportValidity())change(()=>{(settings().prices??={})[key]=Number(el.value)})}
   el.onblur=()=>{if(!el.checkValidity())el.value=read().prices?.[key]??amount}
 })
 btn(root,'Вернуть исходные цены этой категории',()=>change(()=>{for(let n=0;n<3;n++)delete settings().prices?.[[tariff,category,n].join('.')]},true))
 for(const [key,title,first,second,labels] of [
   ['answers','Ответы консьержа','question','answer',['Вопрос целиком','Ответ']],
   ['translations','Переводы','original','translation',['Точная фраза на выбранной странице после перевода','Новая фраза']]
 ]){
   note(title,'h3')
   note(key==='answers'?'Точное совпадение вопроса без учёта регистра. Не заменяйте расчёт тарифов и правила бронирования.':'Меняет совпадающие фразы на всех страницах выбранного языка. Для нового текста укажите исходную русскую фразу.')
   const options={...locales};if(key==='translations')delete options.ru
   ;(read()[key]||[]).forEach((item,n)=>{
     field(root,'Язык',item.lang,v=>settings()[key][n].lang=v,options)
     for(const [i,k] of [first,second].entries()){
       const el=field(root,labels[i],item[k],v=>settings()[key][n][k]=v,null,3)
       el.maxLength=key==='answers'?600:2000
     }
     btn(root,'Удалить запись',()=>change(()=>settings()[key].splice(n,1),true))
   })
   btn(root,key==='answers'?'Добавить ответ':'Добавить перевод',()=>change(()=>{(settings()[key]??=[]).push({lang:Object.keys(options)[0],[first]:'',[second]:''})},true))
 }
}
function panel(){
 if(tab==="hotel")hotelPanel()
 for(const b of document.querySelectorAll('[data-tab]')){
  $(b.dataset.tab).hidden=b.dataset.tab!==tab;b.classList.toggle('active',b.dataset.tab===tab)
 }
 if(tab==='edit')edit()
 if(tab==='colors')swatches()
 if(tab==='blocks')blocks()
 if(tab==='seo'){
  const root=$('meta');root.replaceChildren()
  const doc=new DOMParser().parseFromString(sources[page()],'text/html')
  field(root,'Заголовок',local().title??doc.title,v=>local().title=v,null,3)
  field(root,'Описание',local().desc??doc.querySelector('meta[name=description]')?.content,v=>local().desc=v,null,6)
 }
}
$('tabs').onclick=e=>{if(e.target.dataset.tab){tab=e.target.dataset.tab;panel()}}
$('page').onchange=()=>{scroll=0;selected='';panel();draw()}
$('role').onchange=$('scope').onchange=swatches
$('resetColor').onclick=()=>change(()=>delete colorSet()[$('role').value],true)
$('add').onclick=()=>change(()=>(local().blocks??=[]).push({title:'Новый блок',theme:{}}),true)
$('mode').onclick=()=>{clean=!clean;$('mode').textContent=clean?'Вернуться к правкам':'Посмотреть без выделения';draw()}
$('backup').onclick=()=>{
 const a=document.createElement('a');a.download='academia-design.json';a.href=URL.createObjectURL(new Blob([json(state)],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
$('restore').onchange=async e=>{
 try{const file=e.target.files[0];if(!file||file.size>600000)throw Error()
 const data=check(JSON.parse(await file.text()));change(()=>state=data,true)
 }catch{say('Не удалось прочитать копию')}finally{e.target.value=''}
}
for(const [id,fn] of [['clear',()=>{const saved=state.pages.index?.hotel;delete state.pages[page()];if(saved&&page()==='index')state.pages.index={hotel:saved}}],['discard',()=>state=structuredClone(base)],['factory',()=>{const saved=state.pages.index?.hotel;state=empty();if(saved)state.pages.index={hotel:saved}}]]){
 $(id).onclick=()=>{if(confirm('Изменить черновик? Отменить можно кнопкой «Назад».')){selected='';change(fn,true)}}
}
$('send').onclick=()=>{
 $('result').textContent=''
 $('confirm').disabled=false
 $('changes').textContent='Общая палитра: '+Object.keys(state.theme).length+' настроек. Страницы с настройками: '+(Object.keys(state.pages).map(k=>pages[k]).join(', ')||'нет')+'.'
 $('publish').showModal()
}
$('cancel').onclick=()=>$('publish').close()

$('confirm').onclick=async()=>{
 const result=$('result')
 $('confirm').disabled=true;$('cancel').disabled=true
 const outgoing=structuredClone(state)
 try{
  check(outgoing)
  const api='/control/studio'
  async function request(url,options={}){
   const r=await fetch(url,{headers:{'Content-Type':'application/json'},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(20000),...options})
   if(!r.ok)throw Error('Ошибка сохранения '+r.status+'. Проверьте права и версию сайта.')
   return r.json()
  }
  result.textContent='Сверяем версии…'
  const f=await request(api+'?ref=main')
  const live=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(f.content),c=>c.charCodeAt(0))))
  if(json(base)!==json(live))throw Error('На сайте есть более свежие правки. Скачайте свою копию перед обновлением.')
  if(f.manual){result.textContent='Ожидает подтверждения в GitHub';return review('studio',outgoing)}
  let binary=''
  for(const byte of new TextEncoder().encode(json(outgoing)))binary+=String.fromCharCode(byte)
  await request(api,{method:'PUT',headers:{'Content-Type':'application/json','X-Studio-Action':'publish'},body:json({message:'Publish hotel studio changes',sha:f.sha,branch:'main',content:btoa(binary)})})
  base=outgoing;remember();$('confirm').dispatchEvent(new Event('studioSaved'));result.textContent='Сохранено. Правки появятся после следующей успешной сборки сайта.'
 }catch(e){result.textContent=e.message;$('confirm').disabled=false}finally{$('cancel').disabled=false}
}
try{
 const remote=location.hostname.endsWith('.workers.dev')
 async function control(name){
  const r=await fetch('/control/'+name,{cache:'no-store',redirect:'error'})
  if(!r.ok)throw Error('Не удалось получить данные редактора')
  return r.json()
 }
 ;[sources,base]=await Promise.all([get('studio-pages'),remote?control('studio').then(f=>JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(f.content),c=>c.charCodeAt(0))))):get('studio')])
 if(remote){
  const picker=document.createElement('select')
  picker.setAttribute('aria-label','Предыдущие версии сайта')
  picker.add(new Option('История правок',''))
  $('backup').after(picker)
  async function refreshHistory(){
   try{
    const list=await control('versions')
    picker.length=1
    picker.options[0].text=list.length?'Вернуть в черновик':'История пока пуста'
    for(const entry of list)picker.add(new Option(entry.time?new Date(entry.time).toLocaleString('ru-RU',{timeZone:'Europe/Kaliningrad'}):'Исходная версия',entry.sha))
    picker.onchange=()=>{
     const item=list.find(x=>x.sha===picker.value)
     picker.value=''
     if(item&&confirm('Загрузить эту версию в черновик? Для публикации потребуется подтверждение.')){
      change(()=>{state=check(structuredClone(item.data));selected=''},true)
     }
    }
   }catch{say('Не удалось открыть историю')}
  }
  refreshHistory()
  $('confirm').addEventListener('studioSaved',refreshHistory)
 }
 const draft=JSON.parse(localStorage.getItem(key)||'null')
 if(draft&&json(draft.base)!==json(base)&&json(draft.state)!==json(draft.base)){
  localStorage.setItem(key+'-old',json(draft.state))
  btn($('edit'),'Скачать предыдущую версию',()=>{
   const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([localStorage.getItem(key+'-old')]));a.download='old.json';a.click()
  })
 }
 state=draft&&json(draft.base)===json(base)?draft.state:check(structuredClone(base))
 panel();draw();size();say('Выберите элемент на странице')
 $('undo').disabled=$('redo').disabled=true
}catch(e){say('Не удалось открыть студию. '+e.message);$('send').disabled=true}

