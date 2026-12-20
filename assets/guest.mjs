import {tr,locale,page,booking} from './locale.mjs'
import {hotelDate,nextDate} from './booking-dates.mjs'
import {calculate} from './rates.mjs?v=concierge-live-4'

const select=document.querySelector('.locale-picker select')
if(select)select.onchange=()=>{
 const link=new URL(select.value,location.href)
 link.hash=location.hash
 location.assign(link)
}
window.addEventListener('pageshow',()=>{
 if(select)select.selectedIndex=Array.from(select.options).findIndex(o=>o.defaultSelected)
})
const stayKey='akademicheskaya:stay'
function allowedStay(stay){
 return stay&&[stay.from,stay.to].every(x=>/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x)&&stay.from>=hotelDate()&&stay.to>stay.from&&[1,2,3].includes(stay.count)
}
function readStay(){
 try{const stay=JSON.parse(sessionStorage.getItem(stayKey));if(allowedStay(stay))return stay}catch{}
 try{
   const saved=JSON.parse(localStorage.getItem('hotel:resume'))
   if(saved?.until>Date.now()&&allowedStay(saved))return saved
   localStorage.removeItem('hotel:resume')
 }catch{}
}
const cards=Array.from(document.querySelectorAll('.room-price'))
const categories=['single','double','comfort']
const path=location.pathname.split('/').pop().replace(/^(en|de|pl|zh)-/,'')
const current=categories.find(k=>path===k+'-room.html')
const details=document.querySelector('.room-detail-copy')
let form=document.querySelector('#book')
if(!form&&cards.length){
 const box=document.createElement('details')
 box.className='stay-picker'
 box.innerHTML='<summary>'+tr('Выбрать даты')+'</summary><form><label>'+tr('Заезд')+'<input id="arrive" type="date" required></label><label>'+tr('Выезд')+'<input id="depart" type="date" required></label><label>'+tr('Гости')+'<select id="guests">'+[tr('1 гость'),tr('2 гостя'),tr('3 гостя')].map((s,i)=>'<option value="'+(i+1)+'">'+s+'</option>').join('')+'</select></label><button class="btn">'+tr('Посмотреть цены')+'</button></form>'
 const first=details?.querySelector('.room-price')||document.querySelector('.room')?.parentElement
 if(first)first.before(box)
 form=box.querySelector('form')
 form.onsubmit=e=>{e.preventDefault();save();box.open=false}
}
const arrival=form?.querySelector('#arrive'), departure=form?.querySelector('#depart'), people=form?.querySelector('#guests')
const money=n=>n.toLocaleString(locale)+' ₽'
function draw(stay){
 const count=stay.count
 const nights=(Date.parse(stay.to)-Date.parse(stay.from))/86400000
 const fmt=d=>d.split('-').reverse().join('.')
 const target=new URL(booking)
 target.searchParams.set('fromDate',fmt(stay.from))
 target.searchParams.set('toDate',fmt(stay.to))
 target.searchParams.set('adultsCount',count)
 for(const link of document.querySelectorAll('a[href^="'+booking+'"]:not(.chat a):not(dialog a)'))link.href=target.href
 for(const [index,card] of cards.entries()){
   const kind=current||categories[index]
   const max={single:1,double:3,comfort:2}[kind]
   const total=calculate({arrival:stay.from,nights,kind,extra:count===3?'bed':undefined})
   const display=card.parentElement.querySelector('.stay-estimate')||document.createElement('p')
   display.className='stay-estimate'
   const previous=display.textContent
   display.textContent=count>max?tr('Выберите другую категорию для такого числа гостей'):!total?tr('Расчёт до 366 ночей'):tr('Пример расчёта за номер')+' · '+fmt(stay.from)+' – '+fmt(stay.to)+'\n'+money(total.total)+(count===3?' · '+tr('Дополнительная кровать по запросу'):'')+'\n'+tr('Стоимость и наличие подтвердит сервис бронирования.')
   card.after(display)
   if(previous&&previous!==display.textContent&&display.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
     display.animate([{opacity:.55,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:230})
   const action=card.parentElement.querySelector('a[href^="'+booking+'"],a[data-compare]')
   if(action){
     if(!action.dataset.caption)action.dataset.caption=action.textContent
     action.toggleAttribute('data-compare',count>max)
     action.href=count>max?page('rooms.html'):target.href
     action.textContent=count>max?tr('Сравнить номера'):action.dataset.caption
   }
 }
}
function save(){
 if(!arrival.value||!departure.value||arrival.value<hotelDate()||arrival.value>=departure.value)return
 const stay={from:arrival.value,to:departure.value,count:+people.value}
 try{sessionStorage.setItem(stayKey,JSON.stringify(stay))}catch{}
 draw(stay)
}
function restore(){
 const stay=readStay()
 if(arrival){
   arrival.min=hotelDate()
   arrival.value=stay?.from||arrival.min
   departure.min=nextDate(arrival.value)
   departure.value=stay?.to||departure.min
   people.value=stay?.count||1
 }
 if(stay)draw(stay)
}
if(form){
 form.addEventListener('change',()=>{
   if(!arrival.value)return
   departure.min=nextDate(arrival.value)
   if(departure.value<departure.min)departure.value=departure.min
   save()
 })
 form.addEventListener('submit',save)
}
window.addEventListener('pageshow',restore)
restore()

// Only the primary photo represents this category. Other views are labelled hotel examples.
const imageButton=document.querySelector('[data-photo]')
const viewer=document.querySelector('#photo-dialog')
if(imageButton&&viewer){
 const samples={single:['15'],double:['21','08','13','45'],comfort:['22','20']}[current]||[]
 const picture=viewer.querySelector('img')
 const variants=picture.getAttribute('srcset')
 const sources=[picture.getAttribute('src'),...[...samples,'11','47','12','23'].map(id=>'assets/gallery/'+id+'.webp')]
 const original=picture.alt
 let active=0,down
 const bar=document.createElement('div')
 bar.className='gallery-controls'
 bar.innerHTML='<button aria-label="'+tr('Предыдущее фото')+'">‹</button><span aria-live="polite"></span><button aria-label="'+tr('Следующее фото')+'">›</button>'
 viewer.append(bar)
 function show(at){
   if(active!==at&&picture.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
     picture.animate([{opacity:.55,transform:'translateX('+(at>active?18:-18)+'px)'},{opacity:1,transform:'none'}],{duration:245,easing:'ease-out'})
   active=(at+sources.length)%sources.length
   if(!active&&variants)picture.setAttribute('srcset',variants)
   else picture.removeAttribute('srcset')
   picture.src=sources[active]
   picture.alt=active?tr('Фотографии гостиницы'):original
   bar.querySelector('span').textContent=picture.alt+' · '+(active+1)+' / '+sources.length
 }
 bar.firstElementChild.onclick=()=>show(active-1)
 bar.lastElementChild.onclick=()=>show(active+1)
 viewer.addEventListener('keydown',e=>{
   if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();show(active+(e.key==='ArrowLeft'?-1:1))}
 })
 picture.style.touchAction='pan-y pinch-zoom'
 picture.onpointercancel=()=>{down=undefined}
 picture.onpointerdown=e=>{down=e.clientX;picture.setPointerCapture(e.pointerId)}
 picture.onpointerup=e=>{const delta=e.clientX-down;if(Math.abs(delta)>45)show(active+(delta<0?1:-1))}
 imageButton.onclick=()=>show(0)
 const open=document.createElement('button')
 open.type='button'
 open.className='album-open'
 open.textContent=tr('Фотографии гостиницы')+' · '+sources.length
 open.onclick=()=>{show(1);viewer.showModal()}
 const group=document.createElement('div') 
 group.className='room-album'
 imageButton.before(group);group.append(imageButton,open)
}
// Guest-controlled shortlist and optional saved search. No reservation or customer data.
const say=(...words)=>words[['ru','en','de','pl','zh'].indexOf(locale)]
const key='hotel:rooms',resume='hotel:resume'
function element(parent,tag,text,cls){
 const node=document.createElement(tag)
 if(cls)node.className=cls
 if(text)node.textContent=text
 if(tag==='button')node.type='button'
 parent.append(node)
 return node
}
const roomNames=['Одноместный стандарт','Двухместный стандарт','Двухместный повышенного комфорта'].map(tr)
const savedLabel=say('Избранное','Favourites','Favoriten','Ulubione','收藏')
const saveLabel=say('В избранное','Save room','Merken','Zapisz pokój','收藏客房')
let favourites=[]
try{
 const data=JSON.parse(localStorage.getItem(key))
 if(Array.isArray(data))favourites=categories.filter(k=>data.includes(k))
}catch{}
if(cards.length){
 const buttons=[]
 const tools=document.createElement('div')
 tools.className='trip-tools'
 const anchor=document.querySelector('.stay-picker')||cards[0].closest('.rooms')||cards[0]
 anchor.after(tools)
 if(anchor.classList.contains('rooms'))anchor.before(tools)
 const compare=element(tools,'button',tr('Сравнить номера'))
 const fav=element(tools,'button')
 const dialog=element(document.body,'dialog',null,'trip-compare')
 const close=element(dialog,'button',tr('Закрыть'))
 close.onclick=()=>dialog.close()
 const title=element(dialog,'h2')
 title.id='trip-title';dialog.setAttribute('aria-labelledby',title.id)
 const rows=element(dialog,'div')
 const short=element(dialog,'p',null,'muted')
 let only=false
 function update(){
   fav.textContent=savedLabel+' · '+favourites.length
   for(const [b,k] of buttons){
     const on=favourites.includes(k)
     b.textContent=(on?'♥ '+savedLabel:'♡ '+saveLabel)
     b.setAttribute('aria-pressed',String(on))
     b.setAttribute('aria-label',b.textContent+' · '+roomNames[categories.indexOf(k)])
   }
 }
 function toggle(k){
   favourites=favourites.includes(k)?favourites.filter(v=>v!==k):[...favourites,k]
   try{localStorage.setItem(key,JSON.stringify(favourites))}catch{}
   update()
 }
 for(const [i,card] of cards.entries()){
   const k=current||categories[i]
   if(!k)continue
   const b=element(card.parentElement,'button',null,'trip-heart')
   b.onclick=()=>toggle(k)
   buttons.push([b,k])
 }
 function render(){
   rows.replaceChildren()
   title.textContent=only?savedLabel:tr('Сравнить номера')
   const stay=readStay()
   const nights=stay?(Date.parse(stay.to)-Date.parse(stay.from))/86400000:1
   const count=stay?.count||1
   short.textContent=stay?[stay.from,stay.to].map(s=>s.split('-').reverse().join('.')).join(' – ')+' · '+tr('Гости')+' '+count:tr('Выбрать даты')
   for(const [i,k] of categories.entries()){
     if(only&&!favourites.includes(k))continue
     const row=element(rows,'article')
     const link=element(row,'a',roomNames[i]+' ↗')
     link.href=page(k+'-room.html')
     const label=tr([ '1 гость','3 гостя','2 гостя'][i])
     element(row,'span','≥ '+[18,24,28][i]+' m² · '+label)
     const ok=count<=[1,3,2][i]
     const rate=seasonId=>calculate({arrival:stay?.from,seasonId,nights,kind:k,extra:count===3?'bed':undefined})
     const total=!ok?null:stay?rate():[0,1,2].map(rate).filter(Boolean).sort((a,b)=>a.total-b.total)[0]
     element(row,'strong',!ok?tr('Выберите другую категорию для такого числа гостей'):!total?tr('Расчёт до 366 ночей'):(stay?'':say('от ','From ','Ab ','Od ','起价 '))+money(total.total))
     if(ok&&count===3)element(row,'small',tr('Дополнительная кровать по запросу'))
     const b=element(row,'button',favourites.includes(k)?'♥ '+savedLabel:'♡ '+saveLabel,'trip-heart')
     b.setAttribute('aria-pressed',String(favourites.includes(k)))
     b.onclick=()=>{toggle(k);render();(rows.querySelectorAll('button')[i]||close).focus()}
   }
   if(!rows.children.length)element(rows,'p',say('Добавьте номер, нажав ♡','Select ♡ to save a room','Zimmer mit ♡ merken','Wybierz ♡, aby zapisać pokój','点击 ♡ 收藏客房'))
   else element(rows,'small',tr('Стоимость и наличие подтвердит сервис бронирования.'))
 }
 title.after(short)
 compare.onclick=fav.onclick=e=>{only=e.currentTarget===fav;render();dialog.showModal()}
 update()
}
if(form&&arrival){
 const box=element(form.parentElement,'label',null,'trip-remember')
 const choice=element(box,'input');choice.type='checkbox'
 box.append(say('Запомнить даты и гостей на 7 дней','Remember dates and guests for 7 days','Daten und Gäste 7 Tage merken','Zapamiętaj daty i liczbę osób na 7 dni','保存日期和人数7天'))
 try{choice.checked=!!localStorage.getItem(resume)}catch{}
 const persist=()=>{
   try{
     if(!choice.checked){localStorage.removeItem(resume);return}
     if(allowedStay({from:arrival.value,to:departure.value,count:+people.value}))
       localStorage.setItem(resume,JSON.stringify({from:arrival.value,to:departure.value,count:+people.value,until:Date.now()+604800000}))
   }catch{choice.checked=false}
 }
 choice.onchange=()=>{persist();if(choice.checked)save()}
 form.addEventListener('change',persist)
 form.addEventListener('submit',persist)
}
for(const img of document.querySelectorAll('.roompic img,.gallery-grid img,.room-image-button img')){
 if(img.complete)continue
 img.classList.add('trip-loading')
 const finish=()=>img.classList.remove('trip-loading')
 img.addEventListener('load',finish,{once:true});img.addEventListener('error',finish,{once:true})
}
const city=document.querySelector('#city .route')
if(city){
 const points=[...city.querySelectorAll('.place')]
 const wrap=document.createElement('div')
 wrap.className='trip-map';city.before(wrap)
 const heading=element(wrap,'small',say('Схема города · без масштаба','City diagram · not to scale','Stadtplan · schematisch','Schemat miasta · bez skali','城市示意图 · 非等比例'))
 const board=element(wrap,'div',null,'trip-board')
 const output=element(wrap,'div',null,'trip-route')
 output.setAttribute('aria-live','polite')
 const pins=[]
 const hotel='Калининград, Артиллерийская, 62'
 for(const [i,node] of points.entries()){
   const name=node.querySelector('b').textContent
   const pin=element(board,'button',name)
   pins.push(pin)
   pin.onclick=()=>{
     pins.forEach(b=>b.setAttribute('aria-pressed',String(b===pin)))
     output.replaceChildren()
     element(output,'span',node.querySelector('p').textContent)
     const link=element(output,'a',say('Маршрут от гостиницы','Directions from hotel','Route ab Hotel','Trasa z hotelu','从酒店出发')+' ↗')
     const target=new URL(node.querySelector('a').href).searchParams.get('text')
     link.href='https://yandex.ru/maps/?rtext='+encodeURIComponent(hotel)+'~'+encodeURIComponent(target)+'&rtt=mt'
     link.target='_blank';link.rel='noopener noreferrer'
   }
 }
 if(pins.length)pins[0].click()
}
