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
function readStay(){
 try{
   const stay=JSON.parse(sessionStorage.getItem(stayKey))
   if(stay&&[stay.from,stay.to].every(x=>/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x)))&&stay.from>=hotelDate()&&stay.to>stay.from&&[1,2,3].includes(stay.count))return stay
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