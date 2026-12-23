import {attachWeatherBadge} from './weather-badge.mjs?v=world-1'
import {tr,international,page} from './locale.mjs'
import {startGuestChat} from './international.mjs'
import {reply,home,suggest,greetingAt,arrivalNotice} from './concierge.mjs?v=greeting-hours-1'
import {departure,units} from './rates.mjs?v=concierge-live-4'
import { hotelDate, nextDate } from './booking-dates.mjs';

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];const menu=$('#menu');menu.onclick=()=>{const v=$('#nav').classList.toggle('open');menu.setAttribute('aria-expanded',v)};$$('#nav a').forEach(a=>a.onclick=()=>{$('#nav').classList.remove('open');menu.setAttribute('aria-expanded','false')});const d=$('#request'),a=$('#arrive'),b=$('#depart'),g=$('#guests');
const nav = $('#nav');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
function closeMenu(restoreFocus = false) {
  if (menu.getAttribute('aria-expanded') !== 'true') return;
  if (restoreFocus || nav.contains(document.activeElement)) menu.focus({ preventScroll: true });
  nav.classList.remove('open');
  menu.setAttribute('aria-expanded', 'false');
}
document.addEventListener('click', event => {
  if (event.target instanceof Node && !nav.contains(event.target) && !menu.contains(event.target)) closeMenu();
});
const BOOKING_URL = 'https://gostinicza-akademicheskaya.bookonline24.ru/';
function showTerms(url,requested='') {
  const from=new URL(url,location.href).searchParams.get('fromDate')
  const arrival=from?.split('.').reverse().join('-')
  const notice=arrivalNotice(arrival,requested)
  const panel=document.createElement('dialog')
  panel.setAttribute('aria-labelledby','standard-title')
  panel.setAttribute('aria-describedby','standard-policy')
  panel.innerHTML='<h2 id="standard-title">Тариф «Стандартный»</h2><p id="standard-policy">При незаезде оплата за первые сутки не возвращается.</p><a class="btn">Продолжить бронирование</a><button type="button" class="btn outline">Вернуться</button><p>Если форма не открывается, позвоните администратору <a href="tel:+74012972377">+7 (4012) 972-377</a></p>'
  if(international){
    panel.querySelector('h2').textContent=tr('Тариф «Стандартный»')
    panel.querySelector('#standard-policy').textContent=tr('При незаезде оплата за первые сутки не возвращается.')+' '+tr('Внешняя форма бронирования может открыться на русском языке.')
    panel.querySelector('a').textContent=tr('Продолжить бронирование')
    panel.querySelector('button').textContent=tr('Вернуться')
    panel.querySelector('p:last-child').firstChild.textContent=tr('Если форма не открывается, позвоните администратору')+' '
  }
  const onward=panel.querySelector('a.btn')
  onward.href=url
  onward.onclick=()=>panel.close()
  if(notice){
    const text=document.createElement('p')
    text.id='arrival-note'
    text.className='arrival-note'
    text.textContent=international?tr(arrival<hotelDate()?'Выберите новые даты':notice.startsWith('Поздний')?'Поздний заезд. Пожалуйста, сообщите администратору время прибытия.':'Заезд с 14:00. Для ночного заезда уточните дату брони на стойке.'):notice
    panel.querySelector('h2').after(text)
    panel.setAttribute('aria-describedby','arrival-note standard-policy')
    const phone=panel.querySelector('p:last-child a')
    phone.className='btn outline'
    phone.textContent=(international?tr('Служба приёма и размещения'):'Администратор')+' · +7 (4012) 972-377'
    panel.querySelector('p:last-child').replaceWith(phone)
    if(arrival&&arrival<hotelDate()){
      onward.remove()
      panel.querySelector('button').before(phone)
    }else onward.after(phone)
  }
  panel.querySelector('button').onclick=()=>panel.close()
  panel.addEventListener('close',()=>panel.remove(),{once:true})
  document.body.append(panel)
  panel.showModal()
}
document.addEventListener('click',event=>{
  const link=event.target.closest('a[href]')
  if(event.defaultPrevented||!link||link.closest('dialog')||!link.href.startsWith(BOOKING_URL)||event.metaKey||event.ctrlKey||event.shiftKey)return
  event.preventDefault()
  showTerms(link.href,link.dataset.arrivalTime)
})
const book = $('#book');
if (book && a && b && g) {
  a.min = hotelDate(); a.value = a.min;
  b.min = nextDate(a.value); b.value = b.min;
  a.onchange = () => {
    if (!a.value) return;
    b.min = nextDate(a.value);
    if (!b.value || b.value < b.min) b.value = b.min;
  };
  const displayDate = value => value.split('-').reverse().join('.');
  function destination() {
    if (!a.value || !b.value || b.value <= a.value || !['1','2','3'].includes(g.value)) return BOOKING_URL;
    const url = new URL(BOOKING_URL);
    url.searchParams.set('fromDate', displayDate(a.value));
    url.searchParams.set('toDate', displayDate(b.value));
    url.searchParams.set('adultsCount', g.value);
    return url.href;
  }
  book.addEventListener('submit', event => {
    event.preventDefault();
    if (!book.reportValidity() || b.value <= a.value) return;
    showTerms(destination());
  });
  const updateRoomLinks = () => {
    for (const link of $$('a[data-room]')) link.href = destination();
  };
  book.addEventListener('change', updateRoomLinks);
  updateRoomLinks();
}
const requestClose = d?.querySelector('.close');
if (requestClose) requestClose.onclick=()=>d.close();const chat = $('#chat');
const refreshWeather = attachWeatherBadge(chat)
const chatLaunchers = $$('[data-chat]');
const welcome = chat?.querySelector('.messages .bubble');
let chatOpener;
function toggleChat(open) {
  chat.hidden = !open;
  chatLaunchers.forEach(button => button.setAttribute('aria-expanded', String(open)));
  if (open) {
    if(chat.classList.contains('intro'))dialogue.greet()
    else dialogue.refreshToday()
    const control=matchMedia('(pointer:coarse), (max-width:640px)').matches?$('#chatclose'):$('#chat-input')
    control.focus({preventScroll:true})
  }
  else chatOpener?.focus();
  refreshWeather()
}
if(international){
 document.addEventListener('visibilitychange',refreshWeather)
 window.addEventListener('pageshow',refreshWeather)
}
chatLaunchers.forEach(button => button.onclick = () => {
  if (chat.hidden) {
    chatOpener = button;
    toggleChat(true);
  } else {
    toggleChat(false);
  }
});
$('#chatclose').onclick = () => toggleChat(false);
const mapLink = place => 'https://yandex.ru/maps/?text=' + encodeURIComponent('Калининград '+place)
const reception='mailto:khotel-zf@ranepa.ru'
// Yandex Maps lists the hotel's building at Artilleriyskaya 62 as 62лит1.
function goRoute(point){
 const url=new URL('https://3.redirect.appmetrica.yandex.com/route')
 url.searchParams.set(point+'-lat','54.7327003')
 url.searchParams.set(point+'-lon','20.5538006')
 url.searchParams.set('appmetrica_tracking_id','1178268795219780156')
 return url.href
}
const actions = {
 groupBook:['Продолжить бронирование',BOOKING_URL],
 taxiTo:['Яндекс Go · до гостиницы',goRoute('end')],
 taxiFrom:['Яндекс Go · от гостиницы',goRoute('start')],
 call:['Администратор · +7 (4012) 972-377','tel:+74012972377'], mail:['Написать',reception],
 request:['Запросить условия',reception+'?subject='+encodeURIComponent('Условия размещения')+'&body='+encodeURIComponent('Здравствуйте! Подскажите, пожалуйста, условия размещения.\nДаты поездки: \nЧисло гостей: \nКатегория номера: ')],
 single:['Одноместный · от 18 м²','single-room.html'],double:['Двухместный · от 24 м²','double-room.html'],comfort:['Комфорт · от 28 м²','comfort-room.html'],
 rooms:['Смотреть номера','rooms.html'],book:['Проверить даты',BOOKING_URL], terms:['Условия','booking.html#booking-terms'],
 special:['Спецтарифы','offers.html#special-rates'], photos:['Фотогалерея','gallery.html'], services:['Все услуги','services.html'],
 cafe:['Режим кафе','services.html#cafe'], city:['Путеводитель','guests.html#city'], news:['Новости','news.html'],
 reviews:['Отзывы','about.html#reviews'],feedback:['Оставить отзыв','feedback.html'],
 map:['Гостиница на карте',mapLink('Артиллерийская 62 гостиница Академическая')],kant:['Остров на карте',mapLink('остров Канта')],
 amber:['Музей на карте',mapLink('Музей янтаря')],villas:['Район на карте',mapLink('Амалиенау')]
}
const dialogue=international?startGuestChat(chat,actions):russianChat()
function russianChat(){
const conversation = {}
const messages = $('#messages'), quick = $('.chat .quick'), field = $('#chat-input')
const helpButton=document.createElement('button')
helpButton.type='button'
helpButton.className='chat-help'
helpButton.textContent='Не нашли ответ на вопрос?'
helpButton.onclick=()=>send(helpButton.textContent)
$('#chat-form').after(helpButton)
const pager=document.createElement('nav')
pager.className='prompt-nav'
pager.setAttribute('aria-label','Страницы подсказок')
quick.after(pager)
quick.setAttribute('role','region')
quick.setAttribute('aria-label','Подсказки. Листайте по горизонтали')
const reset=document.createElement('button')
reset.type='button'
reset.className='chat-reset'
reset.innerHTML='<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M4 4v6h6M4 10a8.3 8.3 0 1 1 .8 6"/></svg><span>Сначала</span>'
reset.setAttribute('aria-label','Сначала')
reset.title='Начать сначала'
reset.onclick=()=>send('Сначала')
$('#chatclose').before(reset)
let currentPage=0
function pageState(index){
 currentPage=index
 Array.from(pager.children).forEach((el,i)=>{
   if(i===0)el.disabled=index===0
   else if(i===pager.children.length-1)el.disabled=index===quick.children.length-1
   else el.setAttribute('aria-current',String(i===index+1))
 })
}
function goToPage(index){
 const page=Math.min(quick.children.length-1,Math.max(index,0))
 quick.scrollTo({left:page*quick.clientWidth,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
}
quick.addEventListener('scroll',()=>{
 if(!quick.clientWidth)return
 const page=Math.round(quick.scrollLeft/quick.clientWidth)
 if(page!==currentPage&&page>=0&&page<quick.children.length)pageState(page)
},{passive:true})
quick.addEventListener('keydown',e=>{
 if(!['ArrowLeft','ArrowRight'].includes(e.key))return
 e.preventDefault()
 const buttons=[...quick.querySelectorAll('button')]
 const item=buttons[buttons.indexOf(e.target)+(e.key==='ArrowRight'?1:-1)]
 item?.focus({preventScroll:true})
})
quick.addEventListener('focusin',e=>{
 const page=Array.from(quick.children).indexOf(e.target.parentElement)
 if(page>=0&&page!==currentPage)goToPage(page)
})
function navButton(name,text,action){
 const button=document.createElement('button')
 button.type='button'
 button.setAttribute('aria-label',name)
 button.textContent=text
 button.onclick=action
 pager.append(button)
 return button
}
function pageFor(labels,example=false){
 const page=document.createElement('div')
 page.className='prompt-page'
 for(const label of labels){
   const button=document.createElement('button')
   button.type='button'
   button.textContent=label
   const ride=label==='Такси'||label==='Такси до гостиницы'||label===actions.taxiTo[0]?'taxiTo':label==='Такси от гостиницы'||label===actions.taxiFrom[0]?'taxiFrom':null
   if(example){
     button.className='example-question'
     button.setAttribute('aria-label','Вставить пример. '+label)
     button.onclick=()=>chooseHint(label)
   }else if(ride){
     button.textContent=label==='Такси до гостиницы'?'Такси до гостиницы':actions[ride][0]
     button.setAttribute('aria-label',ride==='taxiTo'?'Такси до гостиницы · Яндекс Go':'Такси от гостиницы · Яндекс Go')
     button.onclick=()=>window.location.assign(actions[ride][1])
   }else button.onclick=()=>send(label)
   page.append(button)
 }
 quick.append(page)
}
function prompts(choices,category=false){
 quick.replaceChildren()
 pager.replaceChildren()
 reset.hidden=chat.classList.contains('intro')
 const {topic,step,count,parking}=conversation
 const labels=[...new Set(choices)].filter(label=>label!=='Сначала')
 if(!labels.length&&choices.length)labels.push('Сначала')
 for(let i=0;i<labels.length;i+=2)pageFor(labels.slice(i,i+2))
 if(!category&&topic==='room'){
   const hints={
     arrival:conversation.nights?'Заезд завтра':'Заезд завтра на две ночи',
     nights:'На три ночи',
     count:conversation.guided?'Нас '+(conversation.candidate?.startsWith('sport')?'18':conversation.candidate==='delegation'?'12':'2')+(conversation.candidate==='delegation'||conversation.candidate?.startsWith('sport')?' человек':' гостя'):'Нас 20 человек',
     done:count>3?'А если по одному?':parking?'А без парковки?':'А с парковкой?'
   }
   if(hints[step])pageFor([hints[step]],true)
 }
 const pages=quick.children.length
 pager.hidden=pages<2
 navButton('Предыдущие подсказки','‹',()=>goToPage(currentPage-1))
 Array.from(quick.children).forEach((page,i)=>{
   const title=Array.from(page.children,b=>b.textContent).join(', ')
   navButton('Подсказки '+(i+1)+' из '+pages+'. '+title,'',()=>goToPage(i)).className='prompt-dot'
 })
 navButton('Следующие подсказки','›',()=>goToPage(currentPage+1))
 quick.scrollTo({left:0,behavior:'instant'})
 pageState(0)
}
// Civil dates are ISO strings. UTC is used only for calendar arithmetic.
const monthTitle=new Intl.DateTimeFormat('ru-RU',{month:'long',year:'numeric',timeZone:'UTC'})
const dayTitle=new Intl.DateTimeFormat('ru-RU',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'})
const dayString=d=>d.toISOString().slice(0,10)
const monthStart=(d,offset=0)=>new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+offset,1))
function calendarButton(text,action){
 const button=document.createElement('button')
 button.type='button'
 button.className='open-calendar'
 button.textContent=text
 button.setAttribute('aria-haspopup','dialog')
 button.onclick=action
 return button
}
function pickArrival(value,select){
 const calendar=document.createElement('dialog')
 calendar.className='arrival-calendar'
 calendar.setAttribute('aria-labelledby','calendar-title')
 calendar.innerHTML='<header><strong id="calendar-title">Дата заезда</strong><button type="button" aria-label="Закрыть календарь">×</button></header><div class="month-nav"><button type="button" aria-label="Предыдущий месяц">‹</button><strong aria-live="polite"></strong><button type="button" aria-label="Следующий месяц">›</button></div><div class="days"></div><footer><button type="button">Сегодня</button><button type="button">Завтра</button></footer>'
 chat.append(calendar)
 const [close,previous,next,today,tomorrow]=calendar.querySelectorAll('button')
 const days=calendar.querySelector('.days')
 const initial=hotelDate()
 const active=value&&value>=initial?value:initial
 let current=new Date(active+'T00:00:00Z')
 const choose=date=>{
   if(date<hotelDate()){current=new Date(hotelDate()+'T00:00:00Z');render();return}
   calendar.close()
   select(date)
 }
 function render(){
   const start=monthStart(current)
   const end=monthStart(current,1)
   const now=hotelDate()
   const title=monthTitle.format(start)
   calendar.querySelector('.month-nav strong').textContent=title[0].toUpperCase()+title.slice(1)
   previous.disabled=dayString(start).slice(0,7)<=now.slice(0,7)
   next.disabled=start.getUTCFullYear()>=2099&&start.getUTCMonth()===11
   days.replaceChildren()
   for(const name of ['Пн','Вт','Ср','Чт','Пт','Сб','Вс']){
     const label=document.createElement('span')
     label.textContent=name
     days.append(label)
   }
   for(let i=0;i<(start.getUTCDay()+6)%7;i++)days.append(document.createElement('span'))
   for(const d=new Date(start);d<end;d.setUTCDate(d.getUTCDate()+1)){
     const iso=dayString(d)
     const day=document.createElement('button')
     day.type='button'
     day.textContent=d.getUTCDate()
     day.dataset.date=iso
     day.disabled=iso<now
     day.setAttribute('aria-label',dayTitle.format(d))
     if(iso===now)day.setAttribute('aria-current','date')
     if(iso===value)day.setAttribute('aria-pressed','true')
     day.onclick=()=>choose(iso)
     days.append(day)
   }
 }
 close.onclick=()=>calendar.close()
 previous.onclick=()=>{current=monthStart(current,-1);render()}
 next.onclick=()=>{current=monthStart(current,1);render()}
 today.onclick=()=>choose(hotelDate())
 tomorrow.onclick=()=>choose(nextDate(hotelDate()))
 calendar.onclose=()=>calendar.remove()
 calendar.addEventListener('keydown',e=>{
   const offset={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[e.key]
   if(!offset||!e.target.dataset.date)return
   e.preventDefault()
   const date=new Date(e.target.dataset.date+'T00:00:00Z')
   date.setUTCDate(date.getUTCDate()+offset)
   if(dayString(date)<hotelDate()||date.getUTCFullYear()>2099)return
   if(date.getUTCMonth()!==current.getUTCMonth()){current=date;render()}
   days.querySelector('[data-date="'+dayString(date)+'"]')?.focus()
 })
 render()
 calendar.showModal()
 days.querySelector('[data-date="'+active+'"]')?.focus({preventScroll:true})
}
function welcomeDate(){
 const {date,day,greeting}=greetingAt()
 const example=welcome.querySelector('.example-question')
 const line=welcome.querySelector('.greeting')
 if(!line)return
 line.textContent=greeting+'! На какие даты нужен номер в гостинице «Академическая»?'
 welcome.querySelector('.open-calendar').textContent='Сегодня, '+day+' · Выбрать дату'
 example.textContent='Номер на двоих с '+day+' на три ночи'
 try{
   const stay=JSON.parse(sessionStorage.getItem('akademicheskaya:stay')||localStorage.getItem('hotel:resume'))
   const nights=(Date.parse(stay?.to)-Date.parse(stay?.from))/86400000
   if(stay?.from>=hotelDate()&&(!stay.until||stay.until>Date.now())&&[1,2,3].includes(stay.count)&&nights>=1&&nights<=366&&Number.isInteger(nights))
     example.textContent=['','Одноместный','Двухместный','Двухместный с дополнительной кроватью'][stay.count]+', '+stay.count+' '+(stay.count===1?'гость':'гостя')+', с '+stay.from.split('-').reverse().join('.')+' на '+nights+' '+units(nights)
 }catch{}
 example.setAttribute('aria-label','Вставить пример. '+example.textContent)
 welcome.dataset.date=date
}
function greet(){
 chat.classList.add('intro')
 const line=document.createElement('div')
 line.className='greeting'
 const open=calendarButton('Выбрать дату',()=>pickArrival('',date=>{
   conversation.guided=true
   send('С '+date.split('-').reverse().join('.'))
 }))
 const example=document.createElement('button')
 example.className='example-question'
 example.type='button'
 example.onclick=()=>chooseHint(example.textContent)
 const note=document.createElement('small')
 note.textContent='Не указывайте личные данные и номер брони.'
 welcome.replaceChildren(line,open,example,note)
 welcomeDate()
 messages.replaceChildren(welcome)
 messages.scrollTop=0
 prompts(home)
}
function refreshToday(){
 if(!chat.hidden&&chat.classList.contains('intro'))welcomeDate()
 for(const input of messages.querySelectorAll('input[type=date]'))input.min=hotelDate()
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshToday();refreshWeather()})
window.addEventListener('pageshow',refreshWeather)
setInterval(()=>{if(!document.hidden&&!chat.hidden)refreshToday()},60000)
function bubble(text,user=false) {
 const el=document.createElement('div')
 el.className=user?'bubble user':'bubble'
 el.textContent=text
 messages.append(el)
 return el
}

const hints=document.createElement('div')
hints.className='chat-hints'
hints.id='chat-hints'
hints.hidden=true
hints.setAttribute('role','listbox')
hints.setAttribute('aria-label','Подсказки к вопросу')
$('#chat-form').prepend(hints)
field.setAttribute('role','combobox')
field.setAttribute('aria-autocomplete','list')
field.setAttribute('aria-controls',hints.id)
field.setAttribute('aria-expanded','false')
let activeHint=-1
function hideHints(){
 activeHint=-1
 hints.hidden=true
 hints.replaceChildren()
 field.setAttribute('aria-expanded','false')
 field.removeAttribute('aria-activedescendant')
}
function chooseHint(text){
 field.value=text
 hideHints()
 field.focus({preventScroll:true})
 field.setSelectionRange(text.length,text.length)
}
function updateHints(){
 hideHints()
 const labels=suggest(field.value,conversation)
 if(!labels.length)return
 labels.forEach((text,index)=>{
   const item=document.createElement('div')
   item.id='chat-choice-'+index
   item.setAttribute('role','option')
   item.setAttribute('aria-selected','false')
   item.textContent=text
   item.onpointerdown=e=>e.preventDefault()
   item.onclick=()=>chooseHint(text)
   hints.append(item)
 })
 hints.hidden=false
 field.setAttribute('aria-expanded','true')
}
field.addEventListener('input',e=>{if(!e.isComposing)updateHints()})
field.addEventListener('compositionend',updateHints)
field.addEventListener('blur',hideHints)
field.addEventListener('keydown',e=>{
 if(hints.hidden||e.isComposing)return
 if(e.key==='Escape'){e.preventDefault();e.stopPropagation();hideHints();return}
 if(e.key==='Enter'&&activeHint>=0){
   e.preventDefault()
   chooseHint(hints.children[activeHint].textContent)
   return
 }
 if(!['ArrowDown','ArrowUp'].includes(e.key))return
 e.preventDefault()
 const size=hints.children.length
 activeHint=activeHint<0?(e.key==='ArrowDown'?0:size-1):(activeHint+(e.key==='ArrowDown'?1:-1)+size)%size
 Array.from(hints.children).forEach((el,i)=>el.setAttribute('aria-selected',String(i===activeHint)))
 const option=hints.children[activeHint]
 field.setAttribute('aria-activedescendant',option.id)
 option.scrollIntoView({block:'nearest'})
})

function addStayFields(response,fields){
 const form=document.createElement('form')
 form.className='stay-fields'
 const labels={arrival:'Дата заезда',nights:'Ночей',count:'Гостей'}
 const inputs={}
 for(const key of fields){
   const label=document.createElement('label')
   label.textContent=labels[key]
   const input=document.createElement('input')
   inputs[key]=input
   input.name=key
   input.required=true
   if(key==='arrival'){
     input.type='date'
     input.min=hotelDate()
     input.max='2099-12-31'
     const open=calendarButton('Календарь',()=>pickArrival(input.value,date=>{
       input.value=date
       input.min=hotelDate()
       if(!inputs.nights&&!inputs.count)form.requestSubmit()
     }))
     const group=document.createElement('div')
     group.className='arrival-row'
     label.append(input)
     group.append(label,open)
     form.append(group)
     continue
   }else{
     input.type='number'
     input.inputMode='numeric'
     input.min='1'
     input.max=key==='nights'?'366':'999'
     input.placeholder=key==='nights'?'3':'2'
   }
   label.append(input)
   form.append(label)
 }
 const submit=document.createElement('button')
 submit.type='submit'
 submit.textContent='Продолжить'
 form.append(submit)
 form.onsubmit=event=>{
   event.preventDefault()
   if(inputs.arrival)inputs.arrival.min=hotelDate()
   if(!form.reportValidity())return
   const words=[]
   if(inputs.arrival)words.push('С '+inputs.arrival.value.split('-').reverse().join('.'))
   if(inputs.nights)words.push('на '+inputs.nights.value+' '+units(+inputs.nights.value))
   if(inputs.count)words.push(inputs.count.value+' '+({one:'гость',few:'гостя'}[new Intl.PluralRules('ru').select(+inputs.count.value)]||'гостей'))
   send(words.join(' '))
 }
 response.append(form)
}
function send(value){
 hideHints()
 const question=value.trim()
 if(!question)return
 const fromButton=quick.contains(document.activeElement)
 const result=reply(question,conversation)
 if(/^((?:вызвать|вызови|вызовите|закажи|закажите|заказать|открой|открыть|нужно|хочу) )?(?:такси|яндекс го|yandex go|taxi|машину)(?: (?:до|от|из|в|на|к) [а-я0-9 ,]+)?[.!]*$/i.test(question)&&['taxiTo','taxiFrom'].includes(result.links[0])){
   window.location.assign(actions[result.links[0]][1])
   return
 }
 if(result.choices===home&&result.text==='Чем помочь?'){
   field.value=''
   greet()
   $('#chatclose').focus({preventScroll:true})
   return
 }
 chat.classList.remove('intro')
 welcome.querySelectorAll('button').forEach(button=>button.remove())
 welcome.querySelector('small')?.remove()
 const outgoing=bubble(question,true)
 messages.querySelectorAll('.stay-fields').forEach(el=>el.remove())
 const response=bubble(result.text)
 if(result.fields)addStayFields(response,result.fields)
 if(result.quote){
   response.classList.add('stay-bill')
   response.replaceChildren()
   for(const line of result.text.split('\n')){
     const row=document.createElement('div')
     row.textContent=line
     if(result.notice&&line.startsWith(result.notice))row.className='arrival-note'
     if(line.includes(' = ')||line.startsWith('Ваша выгода'))row.className='stay-total'
     response.append(row)
   }
 }
 for(const id of result.links) {
   const [label,href]=actions[id]
   const link=document.createElement('a')
   link.textContent=label
   link.href=href
   if((id==='book'||id==='groupBook')&&(result.quote||result.fallback)){
     const url=new URL(BOOKING_URL)
     const format=date=>date.split('-').reverse().join('.')
     if(id==='book')url.searchParams.set('adultsCount',conversation.count)
     if(conversation.arrival){
       url.searchParams.set('fromDate',format(conversation.arrival))
       if(conversation.nights)url.searchParams.set('toDate',format(departure(conversation)))
     }
     link.href=url.href
     if(conversation.requestedTime)link.dataset.arrivalTime=conversation.requestedTime
     link.textContent=result.fallback?'Забронировать по стандартному тарифу':'Продолжить бронирование'
   }
   if(id==='call'&&result.fallback)link.textContent='Позвонить · +7 (4012) 972-377'
   if(id==='taxiTo'||id==='taxiFrom'||href.startsWith('https://yandex.ru/')){link.target='_blank';link.rel='noopener noreferrer'}
   response.append(link)
 }
 if(result.detail){
   const details=document.createElement('details')
   const summary=document.createElement('summary')
   summary.textContent='Как рассчитана стоимость'
   details.append(summary,document.createTextNode(result.detail))
   response.append(details)
 }
 field.value=''
 prompts(result.choices,!!result.category)
 if(fromButton||result.fields||result.quote||conversation.topic==='help'){
   response.tabIndex=-1
   response.focus({preventScroll:true})
 }
 messages.scrollTop=Math.min(messages.scrollHeight, response.getBoundingClientRect().top-messages.getBoundingClientRect().top+messages.scrollTop-6)
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
   for(const node of [outgoing,response]){
     node.classList.add('arriving')
     node.addEventListener('animationend',()=>node.classList.remove('arriving'),{once:true})
   }
 }
}
$('#chat-form').onsubmit=event=>{event.preventDefault();send(field.value)}
greet()
return {greet,refreshToday}
}
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || document.querySelector('dialog[open]')) return;
  if (!chat.hidden) {
    toggleChat(false);
  } else {
    closeMenu(true);
  }
});

const oldLinks = {"rooms":"rooms.html","services":"services.html","cafe":"services.html#cafe","offers":"offers.html","business":"offers.html#business","concierge":"guests.html#concierge","city":"guests.html#city","faq":"guests.html#faq","news":"news.html","about":"about.html","gallery":"about.html#gallery","reviews":"about.html#reviews","contacts":"contacts.html","booking":BOOKING_URL,"home":"index.html"};
const legacyAnchor = location.hash.slice(1);
if ((location.pathname.endsWith('/') || location.pathname.endsWith('/index.html')) &&
    Object.hasOwn(oldLinks, legacyAnchor) && !document.getElementById(legacyAnchor)) {
  location.replace(legacyAnchor==='booking'?BOOKING_URL:page(oldLinks[legacyAnchor]));
}

const photoButton = $('[data-photo]');
if (photoButton) photoButton.addEventListener('click', () => $('#photo-dialog').showModal());

const tabs = $$('.room-tabs [role="tab"]');
function setRoomTab(tab, focus) {
  for (const item of tabs) {
    const active = item === tab;
    item.setAttribute('aria-selected', String(active));
    item.tabIndex = active ? 0 : -1;
    document.getElementById(item.getAttribute('aria-controls')).hidden = !active;
  }
  if (focus) tab.focus();
}
tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => setRoomTab(tab, false));
  tab.addEventListener('keydown', event => {
    const { key } = event;
    if (!['ArrowLeft','ArrowRight','Home','End'].includes(key)) return;
    event.preventDefault();
    const next = key === 'Home' ? 0 : key === 'End' ? tabs.length - 1 : (index + (key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    setRoomTab(tabs[next], true);
  });
});


function winterOffer(){
  const hero = document.querySelector('.home-hero')
  if(!hero || !a || !b || !g) return
  const start='2026-12-24', end='2027-01-10'
  if(hotelDate()>end) return

  const grid=hero.querySelector('.hero-grid'), normal=grid.querySelector('.hero-copy'), photo=grid.querySelector('.hero-photo')
  const words={
    ru:['Новый год в Калининграде','24 декабря — 10 января','Двухместный стандарт для двоих','3 900 ₽','за ночь','Скидка 1 800 ₽ за ночь','Выбрать даты','О гостинице','Пауза','Продолжить'],
    en:['New Year in Kaliningrad','24 Dec – 10 Jan','Standard double for two','₽3,900','per night','Save ₽1,800 per night','Choose dates','Our hotel','Pause','Play'],
    de:['Neujahr in Kaliningrad','24. Dez. – 10. Jan.','Standard-Doppelzimmer für zwei','3.900 ₽','pro Nacht','1.800 ₽ pro Nacht sparen','Daten wählen','Hotel','Pause','Weiter'],
    pl:['Nowy Rok w Kaliningradzie','24 gru – 10 sty','Pokój standardowy dla dwojga','3 900 ₽','za noc','Oszczędzasz 1 800 ₽ za noc','Wybierz daty','Hotel','Pauza','Wznów'],
    zh:['在加里宁格勒迎新年','12月24日 至 1月10日','标准双人间 · 两人入住','3,900 ₽','每晚','每晚立省 1,800 ₽','选择日期','酒店介绍','暂停','播放']
  }
  const [title,dates,room,price,night,saving,action,hotel,pause,play]=words[document.documentElement.lang.split('-')[0]]||words.ru
  const panel=document.createElement('div'), controls=document.createElement('div')
  panel.className='hero-copy festive'
  panel.innerHTML=`<div class="festive-date"><span aria-hidden="true">✦</span> ${dates}</div><h2>${title}</h2><div class="festive-room">${room}</div><div class="festive-price">${price} <small>${night}</small></div><div class="festive-save">${saving}</div><button type="button" class="btn">${action} <span aria-hidden="true">→</span></button>`
  controls.className='festive-tabs'
  controls.innerHTML=`<button aria-label="${title}"></button><button aria-label="${hotel}"></button><button></button>`
  const [offer,base,toggle]=controls.children
  const scene=document.createElement('div')
  scene.className='festive-scene'
  scene.setAttribute('aria-hidden','true')
  const canvas=document.createElement('canvas')
  scene.append(canvas)
  photo.append(scene)
  grid.append(panel,controls)
  hero.classList.add('winter-show')
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  let active=true,paused=motion.matches,tick,frame,last=0,visible=true
  const ctx=canvas.getContext('2d')
  const flakes=Array.from({length:230},()=>({x:Math.random(),y:Math.random(),z:Math.random()**3,w:Math.random()*6.28}))
  function snow(now){
    if(!ctx||!active||!visible||document.hidden||paused)return
    frame=requestAnimationFrame(snow)
    if(now-last<33)return
    const dt=Math.min(.06,(now-last)/1000)
    last=now
    const w=scene.clientWidth,h=scene.clientHeight
    if(!w||!h)return
    const scale=Math.min(2,window.devicePixelRatio||1)
    if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(h*scale)){
      canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale)
      ctx.setTransform(scale,0,0,scale,0,0)
    }
    ctx.clearRect(0,0,w,h)
    for(const f of flakes.slice(0,Math.min(230,Math.round(w*h/1600)+38))){
      f.x=(f.x+dt*(6+f.z*19+Math.sin(now*.001+f.w)*12)/w+1)%1
      f.y=(f.y+dt*(18+f.z*73)/h)%1
      const x=f.x*(w+16)-8,y=f.y*(h+16)-8,r=.7+f.z**2*4.8
      const glow=ctx.createRadialGradient(x,y,0,x,y,r)
      glow.addColorStop(0,'rgba(255,255,255,'+(.82-f.z*.38)+')')
      glow.addColorStop(1,'rgba(245,249,255,0)')
      ctx.fillStyle=glow;ctx.fillRect(x-r,y-r,2*r,2*r)
    }
  }
  function render(){
    clearTimeout(tick);cancelAnimationFrame(frame)
    hero.classList.toggle('winter-active',active)
    normal.inert=active;panel.inert=!active
    offer.setAttribute('aria-pressed',String(active));base.setAttribute('aria-pressed',String(!active))
    toggle.setAttribute('aria-label',paused?play:pause)
    toggle.textContent=paused?'▶':'Ⅱ'
    if(paused||!visible||document.hidden)return
    if(!motion.matches&&active)frame=requestAnimationFrame(snow)
    tick=setTimeout(()=>{if(!grid.querySelector('.hero-copy:focus-within'))active=!active;render()},10000)
  }
  offer.onclick=()=>{active=true;render()}
  base.onclick=()=>{active=false;render()}
  toggle.onclick=()=>{paused=!paused;render()}
  const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;render()})
  observer.observe(hero)
  document.addEventListener('visibilitychange',render)
  let touch
  const swipeStart=e=>{touch=e.touches[0]}
  const swipeEnd=e=>{
    const p=e.changedTouches[0]
    if(touch&&Math.abs(touch.clientX-p.clientX)>Math.max(55,Math.abs(touch.clientY-p.clientY)*1.5)){active=!active;render()}
    touch=null
  }
  grid.addEventListener('touchstart',swipeStart,{passive:true})
  grid.addEventListener('touchend',swipeEnd)
  render()
  function expire(){
    if(hotelDate()<=end)return false
    paused=true;observer.disconnect();clearTimeout(tick);cancelAnimationFrame(frame)
    document.removeEventListener('visibilitychange',render)
    grid.removeEventListener('touchstart',swipeStart);grid.removeEventListener('touchend',swipeEnd)
    normal.inert=false
    hero.classList.remove('winter-show','winter-active')
    panel.remove();controls.remove();scene.remove()
    clearInterval(timer)
    window.removeEventListener('pageshow',expire)
    return true
  }
  const timer=setInterval(expire,15000)
  window.addEventListener('pageshow',expire)
  panel.querySelector('button').onclick=()=>{
    if(expire())return
    const today=hotelDate()
    const first=today<start?start:today
    if(!a.value||a.value<first||a.value>end)a.value=first
    b.min=nextDate(a.value)
    if(!b.value||b.value<b.min||b.value>nextDate(end))b.value=b.min
    g.value='2'
    g.dispatchEvent(new Event('change',{bubbles:true}))
    a.focus({preventScroll:true})
    a.closest('form').scrollIntoView({block:'center'})
  }
}
winterOffer()
