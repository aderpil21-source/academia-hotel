import {calculate,festiveStay} from './rates.mjs?v=winter26'
import {tr,page,booking,locale} from './locale.mjs'
import {hotelDate,nextDate} from './booking-dates.mjs'

const festiveTitle={en:'New Year offer',de:'Neujahrsangebot',pl:'Oferta noworoczna',zh:'新年特惠'}[locale]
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
     if(topic===topics[2])for(const [,label] of roles){
       const chip=document.createElement("button")
       chip.type="button";chip.textContent=label;chip.onclick=()=>send(label,topic);quick.append(chip)
     }
   }
   quick.scrollLeft=0
 }
 const local=(...values)=>values[['en','de','pl','zh'].indexOf(locale)]
 const roles=[
  ['academic',tr('Абитуриенты'),/applicant|bewerb|kandydat|kandydac|申请人|报考|考生/i,local('Applying to the Western Branch of RANEPA','Bewerbung an der Westlichen Filiale der RANEPA','Kandydat do zachodniego oddziału RANEPA','报考 RANEPA 西部分校')],
  ['academic',tr('Студенты'),/student|studenc|studierend|学生|大学生/i,local('Studying at a university other than RANEPA','Studium an einer anderen Hochschule als der RANEPA','Studia na uczelni innej niż RANEPA','就读于 RANEPA 以外的高校')],
  ['academic',tr('Сотрудники'),/staff|employee|mitarbeit|pracown|员工|教职工/i,local('Full-time Western Branch staff without permanent residence in the Kaliningrad region','Vollzeitbeschäftigung an der Westlichen Filiale ohne ständigen Wohnsitz im Gebiet Kaliningrad','Pełny etat w zachodnim oddziale bez stałego miejsca zamieszkania w obwodzie królewieckim','西部分校全职员工，且在加里宁格勒州无常住地')],
  ['sport',tr('Спортивные команды'),/sport|athlete|mannschaft|druż|zawodnik|运动|体育/i,local('Sports team with a request from a public authority or sports federation','Sportmannschaft mit Anfrage einer Behörde oder eines Sportverbands','Drużyna ze zgłoszeniem od organu władzy lub federacji sportowej','由政府部门或体育联合会提出申请的运动队')],
  ['delegation',local('Delegations','Delegationen','Delegacje','代表团'),/delegat|delegac|代表团/i,local('10+ guests. RANEPA delegation or another delegation referred by a public authority','Ab 10 Gästen. RANEPA-Delegation oder andere Delegation auf Anfrage einer Behörde','Od 10 osób. Delegacja RANEPA lub inna na wniosek organu władzy','至少10人。RANEPA 代表团或由政府部门提出申请的其他代表团')],
  ['federal',tr('Командировки'),/business|dienstreise|geschäftsreise|służbow|出差|公务/i,local('Official trip to the Kaliningrad region with a request from the employing federal executive authority','Dienstreise ins Gebiet Kaliningrad auf Antrag der beschäftigenden föderalen Exekutivbehörde','Podróż służbowa do obwodu królewieckiego na wniosek zatrudniającego federalnego organu wykonawczego','联邦行政机关工作人员赴加里宁格勒州出差，须由所在机关提出申请')]
 ]
 function locateRole(q){
   const exact=roles.find(r=>q.toLowerCase()===r[1].toLowerCase())
   if(exact)return [exact]
   return roles.filter(r=>r[2].test(q.replaceAll('报考学生','报考')))
 }
 function specialQuote(answer,question){
   const el=(tag,parent,label)=>{
     const node=document.createElement(tag)
     if(label)node.textContent=label
     parent.append(node)
     return node
   }
   const link=(parent,[label,url])=>{el('a',parent,label).href=url}
   const known=locateRole(question)
   answer.replaceChildren()
   if(known.includes(roles[1])&&/ranepa|ранхигс|总统学院/i.test(question)){
     el('p',answer,tr('Уточните у администратора. Стойка работает круглосуточно.'))
     link(answer,phone);link(answer,email);return
   }
   const wrap=el('div',answer)
   wrap.className='stay-fields special-quote'
   wrap.style.cssText='display:grid;grid-template-columns:minmax(0,1fr);gap:8px'
   const input=(key,type)=>{
     const node=el(type==='select'?'select':'input',el('label',wrap,key))
     if(type!=='select')node.type=type
     node.required=true
     node.style.cssText='display:block;width:100%;min-width:0;box-sizing:border-box;min-height:44px;font-size:16px;border:1px solid #c8cfdf;border-radius:9px;padding:6px;color:#29345b;background:#fff'
     return node
   }
   const option=(node,value,label)=>{el('option',node,label).value=value}
   const role=input(tr('Специальные тарифы'),'select')
   option(role,'',local('Choose a category','Kategorie wählen','Wybierz kategorię','请选择类别'))
   roles.forEach((r,i)=>option(role,String(i),r[1]))
   if(known.length===1)role.value=String(roles.indexOf(known[0]))
   const size=input(tr('Гости'),'number')
   size.min=1;size.step=1
   size.value=guestCount(question)||''
   const rule=el('small',wrap)
   const confirm=input(local('Do these conditions apply?','Treffen diese Bedingungen zu?','Czy spełniasz te warunki?','是否符合上述条件？'),'select')
   option(confirm,'','…')
   option(confirm,'yes',local('Yes','Ja','Tak','是'))
   option(confirm,'no',local('No or unsure','Nein oder unsicher','Nie lub nie wiem','否或不确定'))
   const a=input(tr('Заезд'),'date'),b=input(tr('Выезд'),'date')
   const kind=input(tr('Номера'),'select')
   option(kind,'','…')
   const kinds={single:tr('Одноместный стандарт'),double:tr('Двухместный стандарт'),comfort:tr('Двухместный повышенного комфорта')}
   for(const [key,name] of Object.entries(kinds))option(kind,key,name)
   const go=el('button',wrap,tr('Посмотреть цены'))
   go.type='button';go.style.cssText='background:#29345b;color:white;border:0;border-radius:9px;padding:12px;min-height:44px'
   const result=el('div',answer)
   result.setAttribute('aria-live','polite')
   result.style.whiteSpace='pre-line'
   const alternative=el('div',answer)
   link(alternative,[tr('Тариф «Стандартный»'),page('rooms.html')])
   link(answer,phone)
   function update(event){
     result.replaceChildren()
     if(event?.target===role)confirm.value=''
     a.min=hotelDate()
     b.min=nextDate(a.value||a.min)
     if(b.value<b.min)b.value=''
     const selected=roles[role.value]
     const small=selected?.[0]==='delegation'&&size.value&&+size.value<10
     rule.textContent=selected?.[3]||''
     confirm.parentElement.hidden=!selected||!!small
     const ok=selected&&!small&&confirm.value==='yes'
     for(const node of [a,b,kind])node.parentElement.hidden=!ok
     go.hidden=!ok
     alternative.hidden=!!selected&&!small&&confirm.value!=='no'
     if(small)result.textContent=local('At least 10 guests required.','Mindestens 10 Gäste erforderlich.','Wymagane minimum 10 osób.','此价格至少需要10人。')
   }
   wrap.oninput=wrap.onchange=update
   update()
   go.onclick=()=>{
     update()
     if(go.hidden||![size,a,b,kind].every(n=>n.reportValidity()))return
     const count=+size.value,nights=(Date.parse(b.value)-Date.parse(a.value))/86400000
     if(nights>366){result.textContent=tr('Расчёт до 366 ночей');return}
     if(!Number.isSafeInteger(count)||count>1000000){result.textContent=tr('Уточните у администратора. Стойка работает круглосуточно.');return}
     const [plan,title]=roles[role.value]
     const rooms=kind.value==='single'||count===1?[[count,kind.value]]:[[Math.floor(count/2),kind.value],[count%2,'single']].filter(([qty])=>qty)
     const money=n=>n.toLocaleString(locale)+' ₽'
     const sum=(p,opts)=>rooms.reduce((total,[qty,k])=>total+qty*calculate({plan:p,count,kind:k,...opts}).total,0)
     const stay={arrival:a.value,nights}
     const counts=calculate(stay).counts
     const formula=p=>p==='standard'&&festiveStay(stay.arrival,nights)?money(sum(p,stay)/nights)+' × '+nights+' = '+money(sum(p,stay)):counts.flatMap((n,seasonId)=>n?[money(sum(p,{seasonId}))+' × '+n]:[]).join(' + ')+' = '+money(sum(p,stay))
     const saving=sum('standard',stay)-sum(plan,stay)
     const lines=[rooms.map(([qty,k])=>qty+' × '+kinds[k]).join(' + '),festiveStay(stay.arrival,nights)?festiveTitle:tr('Тариф «Стандартный»'),formula('standard'),title,formula(plan)]
     if(saving>0)lines.push(local('You save','Sie sparen','Oszczędzasz','节省')+' '+money(saving))
     if(saving<0)lines.push(tr('Тариф «Стандартный»')+' −'+money(-saving))
     if(a.value===hotelDate()&&+new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Kaliningrad',hour:'2-digit',hourCycle:'h23'}).format(new Date())>=21)lines.push(tr('Поздний заезд. Пожалуйста, сообщите администратору время прибытия.'))
     lines.push(tr('Уточните у администратора. Стойка работает круглосуточно.'))
     result.textContent=lines.join('\n')
     alternative.hidden=saving>0
     log.scrollTop+=result.getBoundingClientRect().top-log.getBoundingClientRect().top-10
   }
 }
 const guestCount=q=>Number(q.match(/(\d+)\s*(?:students?|studierende|studentów|athletes?|applicants?|bewerber|zawodnik|kandydat|sportler|名|个|guests?|adults?|people|persons?|personen|gäste|osób|osoby|osoba|gości|doros|位|人)/i)?.[1])
 function intent(q){
   const exact=topics.find(t=>tr(t[0]).toLowerCase()===q.toLowerCase())
   if(exact)return exact
   const cancel=topics.find(t=>t[0]==='Отмена и изменение брони')
   if(cancel[1].test(q))return cancel
   if((guestCount(q)>3||locateRole(q).length)&&!topics[1][1].test(q))return topics[2]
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
   if(topic===topics[2]){links.length=0;specialQuote(answer,question)}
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
       result.textContent=(guests!==3&&festiveStay(a.value,nights)?festiveTitle:tr('Тариф «Стандартный»'))+' · '+fmt(a.value)+' – '+fmt(b.value)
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
           const parts=(!options.extra&&festiveStay(a.value,nights))?[money(bill.total/nights)+' × '+nights]:Array.from(Array.from({length:nights},(_,index)=>calculate({...options,arrival:new Date(Date.parse(a.value)+index*86400000).toISOString().slice(0,10)}).total).reduce((map,p)=>map.set(p,(map.get(p)||0)+1),new Map()),([p,n])=>money(p)+' × '+n)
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
 function refreshToday(){for(const wrap of log.querySelectorAll('.special-quote'))if(wrap.querySelector('input[type=date]').min!==hotelDate())wrap.onchange();for(const stay of log.querySelectorAll('form.stay-fields'))if(stay.querySelector('input').min!==hotelDate())stay.onchange()}
 field.oninput=()=>{const found=match(field.value.trim());prompts(found.length?found:topics)}
 form.onsubmit=e=>{e.preventDefault();const q=field.value.trim();send(q,intent(q))}
 reset.onclick=greet;help.onclick=()=>send(help.textContent)
 greet()
 return {greet,refreshToday}
}