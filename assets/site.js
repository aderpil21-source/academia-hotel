import {reply,home,suggest} from './concierge.mjs?v=groups-1'
import {priceText} from './rates.mjs?v=groups-1'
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
function showTerms(url) {
  const panel=document.createElement('dialog')
  panel.setAttribute('aria-labelledby','standard-title')
  panel.setAttribute('aria-describedby','standard-policy')
  panel.innerHTML='<h2 id="standard-title">Тариф «Стандартный»</h2><p id="standard-policy">При незаезде оплата за первые сутки не возвращается.</p><a class="btn">Продолжить бронирование</a><button type="button" class="btn outline">Вернуться</button><p>Если форма не открывается, позвоните администратору <a href="tel:+74012972377">+7 (4012) 972-377</a></p>'
  panel.querySelector('a').href=url
  panel.querySelector('a').onclick=()=>panel.close()
  panel.querySelector('button').onclick=()=>panel.close()
  panel.addEventListener('close',()=>panel.remove(),{once:true})
  document.body.append(panel)
  panel.showModal()
}
document.addEventListener('click',event=>{
  const link=event.target.closest('a[href]')
  if(event.defaultPrevented||!link||link.closest('dialog')||!link.href.startsWith(BOOKING_URL)||event.metaKey||event.ctrlKey||event.shiftKey)return
  event.preventDefault()
  showTerms(link.href)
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
const chatLaunchers = $$('[data-chat]');
const welcome = chat?.querySelector('.messages .bubble');
let chatOpener;
function toggleChat(open) {
  chat.hidden = !open;
  chatLaunchers.forEach(button => button.setAttribute('aria-expanded', String(open)));
  if (open) $('#chat-input').focus();
  else chatOpener?.focus();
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
const conversation = {}
const messages = $('#messages'), quick = $('.chat .quick'), field = $('#chat-input')
function prompts(choices) {
 quick.replaceChildren()
 for (const label of new Set(choices===home ? home : [...choices,'Сначала'])) {
   const button=document.createElement('button')
   button.type='button'
   button.textContent=label
   const ride=label==='Такси'||label==='Такси до гостиницы'||label===actions.taxiTo[0]?'taxiTo':label==='Такси от гостиницы'||label===actions.taxiFrom[0]?'taxiFrom':null
   if(ride)button.textContent=actions[ride][0]
   button.onclick=()=>ride?window.location.assign(actions[ride][1]):send(label)
   quick.append(button)
 }
 quick.scrollTop=0
}
function bubble(text,user=false) {
 const el=document.createElement('div')
 el.className=user?'bubble user':'bubble'
 el.textContent=text
 messages.append(el)
 return el
}

const examples=document.createElement('section')
examples.className='chat-examples'
examples.setAttribute('aria-label','Примеры вопросов')
const exampleTitle=document.createElement('strong')
const moreExamples=document.createElement('button')
moreExamples.type='button'
moreExamples.textContent='Ещё ↻'
moreExamples.setAttribute('aria-label','Другие примеры вопросов')
const exampleButtons=[0,1].map(()=>{
 const button=document.createElement('button')
 button.type='button'
 button.className='example-question'
 button.onclick=()=>chooseHint(button.textContent)
 return button
})
examples.append(exampleTitle,moreExamples,...exampleButtons)
$('#chat-form').before(examples)
const starterQuestions=[
 'Сколько стоит номер на двоих на три ночи?', 'Можно заехать раньше?',
 'Как доехать из аэропорта?', 'Где оставить багаж после выезда?',
 'Есть ли тариф для абитуриента?', 'Какой номер на троих?',
 'Во сколько завтрак?', 'Что посмотреть в дождь?',
 'Сколько стоит парковка?', 'Как отменить бронь?'
]
let examplePage=0
function showExamples(page=0){
 const {topic,kind,parking,nights}=conversation
 const follow=topic==='room'&&kind
 const questions=conversation.group&&!conversation.plan?['Мы обычные туристы','Мы абитуриенты','Мы студенты другого вуза','Спортивная команда']:conversation.group&&!conversation.nights?['С 5 по 8 июля','На три ночи','С 10 по 15 августа','На неделю']:conversation.group?['По двое','По одному','Повышенный комфорт','Есть ли свободные номера?']:follow?[parking?'А без парковки?':'А с парковкой?',nights===5?'А на две ночи?':'А на пять ночей?',...starterQuestions.slice(2)]:starterQuestions
 examplePage=page%questions.length
 exampleTitle.textContent=follow?'Можно уточнить':'Попробуйте спросить'
 exampleButtons.forEach((b,i)=>b.textContent=questions[(examplePage+i)%questions.length])
 examples.hidden=!!field.value
}
moreExamples.onclick=()=>showExamples(examplePage+(exampleButtons[1].offsetHeight?2:1))
field.addEventListener('input',()=>{examples.hidden=!!field.value})
showExamples()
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
 examples.hidden=true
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
 if(question==='Сначала')messages.replaceChildren()
 else bubble(question,true)
 const response=bubble(result.text)
 for(const id of result.links) {
   const [label,href]=actions[id]
   const link=document.createElement('a')
   link.textContent=label
   link.href=href
   if(id==='groupBook'&&conversation.arrival){
     const url=new URL(BOOKING_URL)
     const end=new Date(conversation.arrival+'T00:00:00Z')
     end.setUTCDate(end.getUTCDate()+conversation.nights)
     url.searchParams.set('fromDate',conversation.arrival.split('-').reverse().join('.'))
     url.searchParams.set('toDate',end.toISOString().slice(0,10).split('-').reverse().join('.'))
     link.href=url.href
   }
   if(id==='book'||(result.quote&&id==='call'&&!result.links.includes('book'))){
     const snapshot={...conversation}
     const priceNode=response.firstChild
     const count=conversation.count|| (conversation.kind==='single'?1:0)
     const nights=conversation.nights
     const date=document.createElement('input')
     date.type='date'
     date.min=hotelDate()
     date.value=conversation.arrival || ''
     const label=document.createElement('label')
     label.textContent='Дата заезда'
     label.append(date)
     response.append(label)
     const update=()=>{
       if(id!=='book')return
       const url=new URL(BOOKING_URL)
       if(count)url.searchParams.set('adultsCount',count)
       if(date.value && date.validity.valid){
         const end=new Date(date.value+'T00:00:00Z')
         end.setUTCDate(end.getUTCDate()+(nights||1))
         const until=end.toISOString().slice(0,10)
         url.searchParams.set('fromDate',date.value.split('-').reverse().join('.'))
         url.searchParams.set('toDate',until.split('-').reverse().join('.'))
         link.textContent='Стандартный · проверить до '+url.searchParams.get('toDate')
       }else link.textContent='Стандартный · выбрать даты'
       link.href=url.href
     }
     date.onchange=()=>{
       if(!date.validity.valid)return
       snapshot.arrival=date.value
       delete snapshot.seasonId;delete snapshot.month
       if(result.quote)priceNode.textContent=priceText(snapshot)
       if(response===messages.lastElementChild){conversation.arrival=date.value;delete conversation.seasonId;delete conversation.month}
       update()
     }
     if(id==='book')link.addEventListener('click',e=>{date.min=hotelDate();if(!date.reportValidity()){e.preventDefault();return}update()})
     update()
   }
   if(id==='taxiTo'||id==='taxiFrom'||href.startsWith('https://yandex.ru/')){link.target='_blank';link.rel='noopener noreferrer'}
   response.append(link)
 }
 field.value=''
 showExamples()
 prompts(result.choices)
 if(fromButton)quick.querySelector('button')?.focus({preventScroll:true})
 messages.scrollTop=Math.min(messages.scrollHeight, response.getBoundingClientRect().top-messages.getBoundingClientRect().top+messages.scrollTop-6)
}
$('#chat-form').onsubmit=event=>{event.preventDefault();send(field.value)}
if(welcome)welcome.textContent='Здравствуйте! Помогу выбрать номер, рассчитать стоимость и спланировать поездку.\n\nНе указывайте здесь паспортные данные, номера телефонов, банковских карт и сведения о бронировании.'
prompts(home)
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
  location.replace(oldLinks[legacyAnchor]);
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
