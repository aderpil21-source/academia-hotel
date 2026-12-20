import {calculate} from './rates.mjs?v=concierge-live-4'
import {tr,page,booking,locale} from './locale.mjs'
import {hotelDate,nextDate} from './booking-dates.mjs'

export function startGuestChat(chat,actions){
 const log=chat.querySelector('.messages'),field=chat.querySelector('#chat-input'),quick=chat.querySelector('.quick')
 const form=chat.querySelector('#chat-form'),welcome=log.firstElementChild
 const reset=document.createElement('button')
 reset.type='button';reset.className='chat-reset'
 reset.textContent='↻';reset.setAttribute('aria-label',tr('Сначала'))
 chat.querySelector('#chatclose').before(reset)
 const phone=[tr('Служба приёма и размещения')+' · +7 (4012) 972-377',actions.call[1]]
 const email=[tr('Написать администратору'),actions.mail[1]]
 const special=[tr('Специальные тарифы'),page('offers.html#special-rates')]
 const topics=[
  ['Подобрать номер',/room|price|rate|book|zimmer|preis|buch|pokój|poko|cen|nocleg|rezerw|预订|房价|客房|价格|住宿/i,'Выберите даты проживания и проверьте наличие номеров.',[tr('Сравнить номера'),page('rooms.html')]],
  ['Такси до гостиницы',/taxi|taks|yandex|打车|出租车/i,'Калининград, ул. Артиллерийская, 62',[tr('Такси до гостиницы'),actions.taxiTo[1]],[tr('Такси от гостиницы'),actions.taxiFrom[1]]],
  ['Специальные тарифы',/applicant|kandydat|申请人|考生|delegat|delegac|student|studie|bewerb|sport|group|gruppe|grup|team|druż|staff|business|rabatt|discount|special|sonder|specjal|团|学生|运动|员工|优惠|出差/i,'Уточните у администратора. Стойка работает круглосуточно.',special,phone,email],
  ['Доступное размещение',/accessible|wheelchair|disab|barrierefrei|rollstuhl|niepełnospraw|wózk|无障碍|轮椅/i,'Предусмотрен номер для гостей с ограниченными возможностями здоровья. Уточните оснащение и доступность перед заездом.',phone,email],
  ['Парковка',/park|wi.?fi|wlan|internet|停车|上网|无线/i,'Парковка для гостей стоит 300 ₽ в сутки. Наличие мест уточните на стойке. Wi-Fi предоставляется бесплатно.',phone],
  ['Время заезда и выезда',/check|arrival|late|early|anreise|abreise|ankunft|przyjazd|wyjazd|meld|入住|退房/i,'Заезд с 14:00, выезд до 12:00. Ранний заезд и поздний выезд согласовываются с администратором.',phone],
  ['Завтрак',/breakfast|lunch|food|café|cafe|früh|mittag|essen|śniad|obiad|sniad|早餐|午餐|餐饮/i,'Завтрак с 08:00 до 10:00. Обед до 15:00. Питание оплачивается отдельно.',[tr('Кафе'),page('services.html#cafe')]],
  ['Как добраться',/where|address|location|adresse|lage|anfahrt|doje|adres|lokal|位置|地址|怎么去/i,'Калининград, ул. Артиллерийская, 62',[tr('Как добраться'),actions.map[1]]],
  ['Хранение багажа',/luggage|baggage|gepäck|bagaz|bagaż|行李/i,'Камера хранения работает круглосуточно. Обратитесь на стойку регистрации.',phone],
  ['Отмена и изменение брони',/cancel|change|storn|änder|anul|zmian|取消|更改/i,'Обратитесь в гостиницу по телефону или электронной почте. Условия изменения и отмены уточняются при бронировании.',phone,email],
  ['Оплата',/pay|invoice|zahl|rechnung|płat|faktur|付款|支付/i,'Принимаются банковские карты и безналичный перевод. Для получения реквизитов и счёта обратитесь к администратору.',phone],
  ['Путеводитель',/tour|museum|see|stadt|zwiedz|miasto|景点|游览/i,'Путеводитель',[tr('Путеводитель'),page('guests.html#city')]]
 ]
 const help=document.createElement('button')
 help.className='chat-help';help.type='button';help.textContent=tr('Не нашли ответ на вопрос?')
 form.after(help)
 function prompts(items){
   quick.replaceChildren()
   for(const topic of items){
     const button=document.createElement('button')
     button.type='button';button.textContent=tr(topic[0])
     button.onclick=()=>send(tr(topic[0]),topic)
     quick.append(button)
   }
   quick.scrollLeft=0
 }
 const guestCount=q=>Number(q.match(/(\d+)\s*(?:guests?|adults?|people|persons?|personen|gäste|osób|osoby|osoba|gości|doros|位|人)/i)?.[1])
 function intent(q){
   const exact=topics.find(t=>tr(t[0]).toLowerCase()===q.toLowerCase())
   if(exact)return exact
   const cancel=topics.find(t=>t[0]==='Отмена и изменение брони')
   if(cancel[1].test(q))return cancel
   if(guestCount(q)>3&&!topics[1][1].test(q))return topics[2]
   if(/房价|预订|价格/.test(q)&&!topics[2][1].test(q))return topics[0]
   return topics.slice(1).find(t=>t[1].test(q))||((topics[0][1].test(q)||guestCount(q))?topics[0]:undefined)
 }
 function match(q){
   if(!q)return topics
   const first=intent(q)
   return [...new Set([first,...topics.filter(t=>tr(t[0]).toLowerCase().includes(q.toLowerCase())||t[1].test(q))].filter(Boolean))]
 }
 function send(question,topic){
   if(!question)return
   field.value=''
   chat.classList.remove('intro')
   reset.hidden=false
   const outgoing=document.createElement('div')
   outgoing.className='bubble user arriving'
   outgoing.textContent=question
   const answer=document.createElement('div')
   answer.className='bubble arriving'
   const [, ,text,...links]=topic||[null,null,'Уточните у администратора. Стойка работает круглосуточно.',phone,email]
   answer.textContent=tr(text)
   if(topic===topics[0]){
     const stay=document.createElement('form')
     stay.className='stay-fields'
     stay.innerHTML='<label>'+tr('Заезд')+'<input type="date" required></label><label>'+tr('Выезд')+'<input type="date" required></label><label>'+tr('Гости')+'<select><option>1</option><option>2</option><option>3</option></select></label><button type="submit">'+tr('Посмотреть цены')+'</button>'
     const [a,b,g]=stay.querySelectorAll('input,select')
     const result=document.createElement('div')
     result.setAttribute('aria-live','polite')
     result.style.whiteSpace='pre-line'
     const key='akademicheskaya:stay'
     a.value=a.min=hotelDate()
     try{
       const saved=JSON.parse(sessionStorage.getItem(key))
       if(saved?.from>=a.min&&saved.to>saved.from&&[1,2,3].includes(saved.count)){
         a.value=saved.from;b.value=saved.to;g.value=saved.count
       }
     }catch{}
     const count=guestCount(question)
     if(count>=1&&count<=3)g.value=count
     const sync=()=>{
       a.min=hotelDate()
       b.min=nextDate(a.value||a.min)
       if(b.value<b.min)b.value=b.min
     }
     sync()
     stay.oninput=()=>result.replaceChildren()
     stay.onchange=()=>{sync();result.replaceChildren()}
     stay.onsubmit=e=>{
       e.preventDefault()
       sync()
       if(!stay.reportValidity()||b.value<=a.value)return
       const nights=(Date.parse(b.value)-Date.parse(a.value))/86400000
       const guests=+g.value
       const fmt=d=>d.split('-').reverse().join('.')
       const money=n=>n.toLocaleString(locale)+' ₽'
       result.textContent=tr('Тариф «Стандартный»')+' · '+fmt(a.value)+' – '+fmt(b.value)
       function add(label,url){
         const link=document.createElement('a')
         link.textContent=label;link.href=url;result.append(link)
         return link
       }
       if(nights>366){
         result.textContent=tr('Расчёт до 366 ночей')
         add(...phone)
       }else{
         for(const [kind,label,max] of [['single','Одноместный стандарт',1],['double','Двухместный стандарт',3],['comfort','Двухместный повышенного комфорта',2]]){
           if(guests>max)continue
           const options={kind,extra:guests===3?'bed':undefined}
           const bill=calculate({...options,arrival:a.value,nights})
           const parts=bill.counts.flatMap((n,seasonId)=>n?[money(calculate({...options,seasonId}).total)+' × '+n]:[])
           result.append('\n'+tr(label)+'\n'+parts.join(' + ')+' = '+money(bill.total))
         }
         if(guests===3)result.append('\n'+tr('Дополнительная кровать по запросу'))
         try{sessionStorage.setItem(key,JSON.stringify({from:a.value,to:b.value,count:guests}))}catch{}
         const late=()=>a.value===hotelDate()&&Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Kaliningrad',hour:'2-digit',hourCycle:'h23'}).format(new Date()))>=21
         const warned=late()
         if(warned){
           result.append('\n'+tr('Поздний заезд. Пожалуйста, сообщите администратору время прибытия.'))
           add(...phone)
         }
         result.append('\n'+tr('Стоимость и наличие подтвердит сервис бронирования.')+' '+tr('При незаезде оплата за первые сутки не возвращается.')+' '+tr('Внешняя форма бронирования может открыться на русском языке.'))
         const next=add(tr('Продолжить бронирование'),booking+'?'+new URLSearchParams({fromDate:fmt(a.value),toDate:fmt(b.value),adultsCount:g.value}))
         next.onclick=event=>{
           if(a.value<hotelDate()||(!warned&&late())){
             event.preventDefault()
             if(a.value<hotelDate()){result.textContent=tr('Выберите новые даты');sync()}
             else stay.requestSubmit()
           }
         }
       }
       log.scrollTop+=result.getBoundingClientRect().top-log.getBoundingClientRect().top-10
     }
     answer.append(stay,result)
   }
   for(const [label,url] of links){
     const a=document.createElement('a')
     a.textContent=label;a.href=url;answer.append(a)
   }
   log.append(outgoing,answer)
   prompts(topics)
   log.scrollTop=log.scrollHeight
 }
 function greet(){
   reset.hidden=true
   chat.classList.add('intro','international-chat')
   welcome.textContent=tr('На какие даты нужен номер в гостинице «Академическая»?')
   const note=document.createElement('small')
   note.textContent=tr('Не указывайте личные данные и номер брони.');welcome.append(note)
   log.replaceChildren(welcome);field.value='';prompts(topics)
 }
 function refreshToday(){for(const stay of log.querySelectorAll('form.stay-fields'))if(stay.querySelector('input').min!==hotelDate())stay.onchange()}
 field.oninput=()=>{const found=match(field.value.trim());prompts(found.length?found:topics)}
 form.onsubmit=e=>{e.preventDefault();const q=field.value.trim();send(q,intent(q))}
 reset.onclick=greet;help.onclick=()=>send(help.textContent)
 greet()
 return {greet,refreshToday}
}