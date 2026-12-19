import {tariffInfo, identify, priceText, menus, groupPrice} from './rates.mjs?v=groups-1'
import {hotelDate, nextDate} from './booking-dates.mjs'

const months='января февраля марта апреля мая июня июля августа сентября октября ноября декабря'.split(' ')
const monthWords=['январ','феврал','март','апрел','ма','июн','июл','август','сентябр','октябр','ноябр','декабр']
function namedMonth(q){
 if(/(?:^| )летом(?:$|[ ?!])/.test(q))return 13
 const word=q.match(/(?:^|[^а-я])((?:январ|феврал|апрел|июн|июл|сентябр|октябр|ноябр|декабр)[ьяе]|(?:март|август)[ае]?|ма[йяе])(?=$|[^а-я])/)
 return word?monthWords.findIndex(prefix=>word[1].startsWith(prefix))+1:0
}
const dateToken='(\\d{1,2})(?:\\.(\\d{1,2})| ('+months.join('|')+'))?(?:[. ](20\\d\\d))?'
const rangePattern=new RegExp('(?:^|\\s)(?:с )?'+dateToken+' (?:по|до) '+dateToken+'(?=$|[\\s,.!?])')
function tripDates(q,today) {
 const range=q.match(rangePattern)
 if(!range){
   const date=q.match(/(?:^|\s)(\d{1,2})(?:\.(\d{1,2})| (января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря))(?:[. ](20\d\d))?(?=$|[\s,!?])/)
   if(date){
     const md=String(+date[2]||months.indexOf(date[3])+1).padStart(2,'0')+'-'+date[1].padStart(2,'0')
     const year=+date[4]||(+today.slice(0,4)+Number(md<today.slice(5)))
     const arrival=year+'-'+md
     if(!Number.isFinite(Date.parse(arrival))||new Date(arrival).toISOString().slice(0,10)!==arrival||arrival<today)return {error:'Проверьте дату заезда.'}
     return {arrival}
   }
   if(/послезавтра/.test(q))return {arrival:nextDate(nextDate(today))}
   if(/завтра(?![а-я])/.test(q))return {arrival:nextDate(today)}
   if(/сегодня/.test(q))return {arrival:today}
   return null
 }
 const [,day1,m1,name1,y1,day2,m2,name2,y2]=range
 const month1=Number(m1)||(months.indexOf(name1)+1)
 const month2=Number(m2)||(months.indexOf(name2)+1)
 if(!month1&&!month2)return {error:'Уточните месяц. Например, «с 10 по 14 августа».'}
 const startMonth=month1||month2, endMonth=month2||month1
 const rollover=endMonth<startMonth
 const iso=(y,m,d)=>[y,String(m).padStart(2,'0'),String(d).padStart(2,'0')].join('-')
 let year=Number(y1)||(y2?Number(y2)-Number(rollover):Number(today.slice(0,4)))
 if(!y1&&!y2&&iso(year,startMonth,day1)<today)year++
 const arrival=iso(year,startMonth,day1), departure=iso(Number(y2)||year+Number(rollover),endMonth,day2)
 const valid=d=>Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d
 if(!valid(arrival)||!valid(departure)||arrival<today||departure<=arrival)return {error:'Проверьте даты. Заезд должен быть не раньше сегодняшнего дня, выезд позже заезда.'}
 return {arrival,nights:(Date.parse(departure)-Date.parse(arrival))/86400000}
}
// Guest dialogue is kept only in the open page.
export const home = ['Номера','Все тарифы','Моя бронь','Я в гостинице','Как добраться','Яндекс Go · до гостиницы','Яндекс Go · от гостиницы','Что посмотреть?','Администратор']
const roomMenu = ['Один гость','Нас двое','Нас трое','С ребёнком','Сравнить номера']
const serviceMenu = ['Завтрак','Wi-Fi','Багаж','Парковка','Такси от гостиницы','Помощь в номере']
const travelMenu = ['Остров Канта','Музей янтаря','Амалиенау','Куда в дождь?']
const bookingMenu = ['Забронировать','Заезд и выезд','Перенести даты','Отменить бронь','Оплата']
function ride(q,state,say){
 const taxi=/такс+и|тaкси|taxi|(?:яндекс|yandex)\s*(?:го|go)(?=$|[^а-яa-z])|трансфер|выз(?:ов|ва).*машин|закаж.*машин|заказ.*машин/.test(q)
 const away=/(?:из|от) (?:вас|гостиниц|отел|академическ|артиллерийск)|(?:в|до|на) (?:аэропорт|храбров|вокзал|южн[а-я]* вокзал|северн[а-я]* вокзал|центр|мор[ея])|из отеля|обратно/.test(q)
 const toward=/(?:из|от|с) (?:аэропорт|храбров|вокзал|южн[а-я]* вокзал|северн[а-я]* вокзал)|(?:в|к|до|на) (?:вам|вас|гостиниц|отел|академическ|артиллерийск)/.test(q)
 const follow=state.topic==='ride'&&(away||toward||/^а (цена|сколько)/.test(q))
 if(!taxi&&!follow&&!(away&&/доехать|добрать|уехать|проехать|маршрут/.test(q)))return
 if(/отмен|водител|не приехал|забыл|потерял|без такси|не нужно такси/.test(q))return say('По действующему заказу обратитесь в поддержку Яндекс Go в приложении.', [],['Сначала'])
 const from=(/обратно/.test(q)&&state.topic==='ride'?!state.rideFrom:away)||(!/обратно/.test(q)&&!toward&&state.topic==='ride'&&state.rideFrom)
 state.rideFrom=!!from
 const address='Калининград, ул. Артиллерийская, 62'
 const route=from?'Место подачи — '+address+'. Укажите, куда поедете.':'Пункт назначения — '+address+'. Укажите, откуда вас забрать.'
 return say(route,[from?'taxiFrom':'taxiTo'],[from?'Такси до гостиницы':'Такси от гостиницы'],'ride')
}
const contact = ['call','mail']
const amounts = {один:1,одну:1,одна:1,два:2,две:2,три:3,четыре:4,пять:5,шесть:6,семь:7}
export function normalize(raw){
 return raw.toLowerCase().replaceAll('ё','е').replace(/(\d)\s*[-–—]\s*(?=\d)/g,'$1 по ').replace(/[-‑–—]/g,' ').replace(/\s+/g,' ').trim()
 .replace(/абитур[ие]ент|абитуриэнт|абитурент/g,'абитуриент').replace(/студентческ|студенчиск/g,'студенческ').replace(/парковкк|парковк|парковочн|парковкаа|порковк/g,'парковк')
 .replace(/двух мест|двухмесн|двумест|2 мест/g,'двухмест').replace(/одномесн|одно мест|1 мест/g,'одномест').replace(/тариф[ф]+/g,'тариф').replace(/раскладушк/g,'раскладн')
}
const groupChoices=['Обычные туристы','Студенты другого вуза','Абитуриенты РАНХиГС','Спортивная команда','Делегация','Федеральный тариф']
function groupReply(q,state,say){
 // A separate party must re-establish eligibility, dates and layout.
 if(/(?:^|[^а-я])(?:друг(?:ая|ой|ую)|нов(?:ая|ой|ую)|отдельн(?:ая|ой|ую))\s+групп[ауы](?=$|[^а-я])/.test(q)){
   for(const k of ['group','waitingGroup','plan','explicitStandard','layout','arrival','month','nights','count','kind','extra','compare'])delete state[k]
   state.waitingGroup=true
 }
 if(state.group&&state.topic==='group'&&(state.month||state.arrival)&&!state.nights&&/^\d{1,3}$/.test(q))q+=' ночей'
 const size=q.match(/(?:^|[^\d])(\d{1,4})\s*(?:чел|гост|взрос|участник|турист|спортсмен|студент|абитуриент|сотрудник|делегат|персон)/)
   ||q.match(/(?:нас |группа из |команда из |делегация из |группа |составе |на |для )(\d{1,4})(?=$|[,.!? ](?!\d|ноч|сут|дн|недел|январ|феврал|март|апрел|мая|июн|июл|август|сентябр|октябр|ноябр|декабр|номер))/)
   ||q.match(/^(\d{1,4})[!? ]*$/)
 const n=size?Number(size[1]):/двадцать три (?:чел|гост|студент|абитуриент)/.test(q)?23:/двадцать (?:чел|гост|студент|абитуриент)/.test(q)?20:0
 const plan=identify(q,state)
 const dates=tripDates(q,hotelDate())
 const month=namedMonth(q)
 const duration=q.match(/(?:^|\s)(\d{1,3}|одну|одна|две|три|четыре|пять|шесть|семь)\s*(?:ноч|сут)/)
 const nights=duration?Number(amounts[duration[1]]||duration[1]):/на неделю/.test(q)?7:/на (?:ночь|сутки)/.test(q)?1:undefined
 const groupIntent=/групп[ауы]|команда из|нас много|^двадцать человек/.test(q)
 if(!state.group&&!state.waitingGroup&&n<4&&!groupIntent)return
 if(/все тариф|сравни.*тариф|сначала/.test(q))return
 if(n&&n<4){delete state.group;delete state.layout;delete state.waitingGroup;return}
 if(/студент|абитур/.test(q)&&/(?:родител|сопровождающ|преподавател)/.test(q))return say('Для смешанной группы условия могут различаться. Уточните у администратора число мест для каждой категории.',['call'],['Сначала'],'group')
 if(!n&&!groupIntent&&!plan&&!dates&&!month&&nights==null&&!/одномест|двухмест|по двое|по одному|комфорт|брон|места|наличи|свобод|рассчит|сколько|стоим|командиров|обычн|турист|групп|студент/.test(q))return
 if(dates?.error)return say(dates.error,[],['Сначала'],'group')
 if(nights===0||nights>366||dates?.nights>366)return say('Уточните даты заезда и выезда у администратора.',['call'],['Сначала'],'group')
 if(!state.group&&!state.waitingGroup){
   delete state.count;delete state.kind;delete state.extra;delete state.compare
   if(!plan&&state.plan==='standard'&&!state.explicitStandard)delete state.plan
 }
 if(n>=4)state.group=n
 if(plan)state.plan=plan
 if(/командиров/.test(q)&&!plan)delete state.plan
 if(dates){state.arrival=dates.arrival;delete state.month}
 else if(month){state.month=month;delete state.arrival}
 if(dates?.nights||nights)state.nights=dates?.nights||nights
 if(/одномест|по одному/.test(q))state.layout='single'
 else if(/комфорт|повышенн/.test(q))state.layout='comfort'
 else if(/двухмест|по двое/.test(q))state.layout='double'
 if(!state.group){
   state.waitingGroup=true
   return say('Сколько гостей в группе? Укажите число и даты поездки, например «23 человека с 5 по 8 июля».',[],['Сначала'],'group')
 }
 delete state.waitingGroup
 const count='Гостей — '+state.group+'. '
 if(!state.plan)return say(count+'Кто едет? От этого зависит тариф. Если поездка обычная, выберите «Обычные туристы».',[],groupChoices,'group')
 const regular=state.plan==='standard'
 const contact=regular?[]:['call']
 const minimum=state.plan.startsWith('sport')?15:state.plan==='delegation'?10:0
 if(state.group<minimum)return say('Для этой группы тариф не подходит. Минимальное число гостей — '+minimum+'.',['call'],groupChoices,'group')
 if(/по трое|допмест|раскладн|дополнительн.*мест|смешанн|разн[ыа].*категор/.test(q))return say('Для такого размещения нужно согласовать состав номеров и дополнительные места с администратором.',['call'],['По двое','По одному'],'group')
 if((!state.arrival&&!state.month)||!state.nights){
   const missing=!state.arrival&&!state.month?'Укажите даты заезда и выезда, например «с 5 по 8 июля».':'На сколько ночей планируете остановиться?'
   return say(count+missing+(regular?'':' Наличие номеров уточните у администратора.'),contact,state.arrival||state.month?['1 ночь','2 ночи','3 ночи']:['Сначала'],'group')
 }
 return say(groupPrice(state),regular?['groupBook']:['call'],['По двое','По одному','Повышенный комфорт',...state.plan==='sport'?['Спортивный-20','Спортивный-30']:[]],'group')
}
export function reply(raw, state = {}) {
 const q = normalize(raw).replace(/(\d{1,2})\/(\d{2})(?:\/(20\d\d))?/g,(_,d,m,y)=>d+'.'+m+(y?'.'+y:'')).replace(/(\d{1,2}) (?:го|е) (?=[а-я])/g,'$1 ')
 if(/^(?:я )?(?:хочу )?(?:начать заново|сбросить диалог|очистить чат)$/.test(q))return reply('Сначала',state)
 if (state.topic==='room' && state.plan==='sport'&&/^(20|30)$/.test(q))return reply('Спортивный-'+q,state)
 if (state.topic==='room' && /^\d{1,2}$/.test(q)&&Number(q)<4)return reply(state.kind?q+' ночей':q+' гостей',state)
 const say = (text, links=[], choices=home, topic='') => {
   state.topic=topic
   if(!links.includes('book')&&!links.includes('groupBook')&&!links.includes('call')&&/уточн|согласу|свяжит|администратор|проверит|стойк/.test(text))links=[...links,'call']
   return {text,links,choices}
 }
 const ask = (text,choices=home) => say(text,contact,choices)
 if (/^(сначала|главное меню|меню|начать заново|сброс)[!. ]*$/.test(q)) {
   for(const k of Object.keys(state)) delete state[k]
   return say('Чем помочь?')
 }
 const parts=q.split(/\s*(?:\?\s+|,\s*а\s+|\s+и\s+(?=где|как |когда|можно|есть ли|во сколько|сколько стоит|какой|что |вай|wi\s*fi|багаж|завтрак))\s*/).filter(Boolean)
 if(parts.length>1){
   const results=parts.slice(0,3).map(part=>reply(part,state))
   return say(results.map(r=>r.text).join('\n\n'),[...new Set(results.flatMap(r=>r.links))],results.at(-1).choices,state.topic)
 }
 if(/соедини|переключи|позови|живого человека|с человеком|не помог|не понял меня|не то отвечаешь|другой вопрос/.test(q))return ask('Позвоните администратору. Стойка регистрации работает круглосуточно.')
 const tripByTaxi=ride(q,state,say)
 if(tripByTaxi)return tripByTaxi
 if(/бюджет|на сколько хватит|аптек|на сколько ночей хватит/.test(q))return ask('Позвоните администратору, чтобы уточнить детали. Стойка работает круглосуточно.')
 if (/не работает|сломал|поломк|неисправ|не греет|протеч|течет|не убра|гряз|шум|холодно|жарко|запах|жалоб|нет (горячей )?воды|помощь в номере|застрял|потерял ключ|не открывается дверь/.test(q))
   return ask('Позвоните на стойку и назовите сотруднику номер комнаты и что произошло. Стойка работает круглосуточно. Сообщения из этого чата сотрудникам не поступают.',['Администратор','Другие услуги'])
 if (/забыл|потерял|пропал|находок|оставил(?:а|и)? (?:в номере|вещ)/.test(q))
   return ask('Свяжитесь со стойкой. Опишите сотруднику вещь, где и когда вы её видели в последний раз.')
 if(state.plan&&state.plan!=='standard'&&/отмен|аннулир|возврат|вернут/.test(q))return ask('Условия отмены и возврата по специальному тарифу уточните на стойке. Подготовьте номер брони и дату заезда.')
 if (/отмен|аннулир|возврат|вернут|не заед|незаезд|не приед|не явлюсь|неявк|не смогу приехать/.test(q))
   return say('Тариф «Стандартный». При незаезде оплата за первые сутки не возвращается. Для отмены свяжитесь с гостиницей. Чат не меняет бронь.',[...contact,'terms'],['Перенести даты','Моя бронь'])
 if(/заселен|выселен/.test(q)&&/документ|паспорт/.test(q))return ask('Список документов зависит от возраста и гражданства гостей. Уточните его у стойки до поездки. Не отправляйте документы в чат.')
 if (/перенос|изменить|перенест|перенес|измен|поменя|продли|подтвержден|проверить брон|не пришл|моя бронь|номер брони|моя броня|мою бронь|уже (есть брон|заброн)/.test(q))
   return say('Стойка регистрации поможет проверить бронь, изменить даты или продлить проживание. Подготовьте даты поездки для разговора. Изменения вступят в силу после подтверждения гостиницей.',contact,bookingMenu)
 if (/администрат|позвон|телефон|звонок|ресеп|рецеп|почт|связат|контакт|оператор|живой человек|написать|человек на связи|ресепшн/.test(q))
   return say('Стойка регистрации работает круглосуточно.\nkhotel-zf@ranepa.ru',contact)
 if (/паспорт|документ.*(?:заезд|засел)|засел.*документ/.test(q))return ask('Подготовьте документы для каждого гостя. Точный перечень с учётом возраста и гражданства уточните у администратора перед поездкой.')
 if (/коляск|инвалид|маломобиль|овз|ограниченн|безбарьер|доступная среда|лифт/.test(q))
   return ask('Есть номер для гостей с ограниченными возможностями здоровья. До бронирования уточните у администратора доступность на ваши даты, путь до номера и оснащение ванной.')
 if (/питом|животн|собак|кошк|котом|котик|псом/.test(q))
   return ask('Уточните возможность размещения с питомцем до оплаты. Сообщите администратору вид и размер животного.')
 if (/ребен|дет[ьеияс]|малыш|кроватк/.test(q))
   return say('Перед бронированием сообщите администратору число взрослых и возраст детей. В двухместном стандарте дополнительное место предоставляют по запросу. Стоимость и наличие детской кроватки уточните отдельно.', ['double',...contact],['Завтрак','Заезд и выезд','Багаж'])
 if(/студент[а-я]* (?:западного филиала|ранхигс|президентской академии)/.test(q)&&!/другого вуза/.test(q))return ask('В этом тарифе указаны студенты других вузов. Условия для студентов РАНХиГС уточните на стойке.',['Все тарифы'])
 const grouped=groupReply(q,state,say)
 if(grouped)return grouped
 delete state.compare
 const info=tariffInfo(q,state,say)
 if(info)return info
 if(state.compare){return quote(q+' тариф',state,say,ask)}
 if(/парков|стоянк/.test(q)&&/вай|wi\s*fi/.test(q))return say('Wi-Fi бесплатный. Гостевая парковка — 300 ₽ в сутки.', ['call','map'],serviceMenu)
 const selected=identify(q,state)
 if(selected)state.explicitStandard=selected==='standard'
 const option=/раскладн|доп(?:олнительн[а-я]*|\.?) (?:кроват|мест)|обычн[а-я]* кроват|без доплат|без допмест|допмест/.test(q)
 const timed=/ранн[а-я]* заезд|поздн[а-я]* выезд/.test(q)
 const parked=/парков|стоянк/.test(q)
 const pricing=/ноч[иеь]|суток|сутки|двухмест|одномест|комфорт|двоих|двое|трое|с \d+|нас \d|на \d|недел/.test(q)
 if(parked&&!pricing&&!selected&&!(state.kind&&/добав|убер|включ|без |с парков|плюс|посчита/.test(q)))
   return say('Гостевая парковка для проживающих — 300 ₽ в сутки. Парковка круглосуточная. Наличие мест уточните на стойке.', ['map','call'],state.kind?['Добавить парковку','Без парковки']:['Как добраться','Заезд и выезд'],'parking')
 if(timed&&!pricing&&!state.kind&&!selected)
   return say('Заезд с 14:00, выезд до 12:00. Ранний заезд и поздний выезд стоят по 50% суточной цены номера каждый. Обе услуги доступны по согласованию при наличии возможности.', ['call'],roomMenu)
 if(selected||option||timed||namedMonth(q)&&/номер|двухмест|одномест|прожив|комфорт|на двоих/.test(q)||parked||/низк[а-я]* сезон|высок[а-я]* сезон|средн[а-я]* сезон/.test(q)||pricing&&/заезд|выезд/.test(q)){
   return quote(q+' тариф',state,say,ask)
 }
 if (/багаж|чемодан|камер[аеуы] хран|оставить вещи|сумк/.test(q))
   return say('Камера хранения на первом этаже работает круглосуточно. Подойдите к стойке регистрации. Если хотите оставить вещи до заезда или после выезда, согласуйте это с сотрудником.', ['call'],['Ранний заезд','Поздний выезд','Такси от гостиницы'])
 if (/на машин|автомобил|припарков/.test(q))
   return say('Гостевая парковка для проживающих — 300 ₽ в сутки. Парковка круглосуточная. Наличие мест уточните на стойке.', ['map','call'],['Как добраться','Заезд и выезд'],'parking')
 if (/^где вы|как вас найти|как к вам|как попасть|откуда идти/.test(q))return say('Гостиница находится на территории Западного филиала РАНХиГС. Калининград, ул. Артиллерийская, 62.', ['taxiTo','map','call'],['Парковка','Такси'])
 if (/аэропорт|храбров|вокзал|доехать|добрать|проехать|маршрут до|проезд|адрес|на карте|где (вы|наход|гостиниц|отель)|остановк|автобус/.test(q)){
   const from = /аэропорт|храбров/.test(q)?'аэропорт Храброво':/вокзал/.test(q)?'ваш вокзал':'точку отправления'
   return say('Калининград, ул. Артиллерийская, 62. На карте нажмите «Маршрут» и укажите '+from+'. Если едете из гостиницы, поменяйте точки местами.', ['map','taxiTo','call'],['Такси','Парковка','Ночной заезд'])
 }
 if (/приед|прилета/.test(q)&&/(?:на |нас |вдвоем|трое|двоих|ночей|ночи|суток)/.test(q)&&!/ночью|опозд|рано|поздно|утра/.test(q))return quote(q,state,say,ask)
 if (/ранн|пораньше|раньше|поздн|позже|в \d{1,2} ночи|ночью|ночной|ночн.*заезд|опазд|задерж.*рейс|рейс.*задерж|утра|прилета|приед/.test(q))
   return say('Заезд с 14:00, выезд до 12:00. '+(/ноч|опазд|рейс|утра/.test(q)?'Стойка работает круглосуточно. Позвоните заранее, назовите дату и время приезда и уточните, с какой ночи нужна бронь.':'Другое время зависит от наличия свободных номеров. Согласуйте его и возможную доплату со стойкой заранее. Ранний заезд и поздний выезд стоят по 50% суточного тарифа при наличии возможности.'),['call','mail'],['Багаж','Такси','Моя бронь'])
 if (/заезд|выезд|засел|высел|выех|заех|расчетный час|check in|check out/.test(q))
   return say('Заезд с 14:00, выезд до 12:00. Стойка регистрации работает круглосуточно.', ['terms'],['Ранний заезд','Ночной заезд','Поздний выезд','Багаж'])
 if (/завтрак|(?:^|[^а-я])(?:обед|ужин|питани|кафе|поесть|ресторан|кофе|ед(?:а|ы|е|ой)(?=$|[^а-я]))|пообед|поужин/.test(q)||state.topic==='food'&&/^(?:а )?(?:сколько(?: стоит)?|входит(?: в стоимость)?|цена|когда|платно)[ ?!.]*$/.test(q))
   return say('Завтрак с 08:00 до 10:00, обед до 15:00. Питание оплачивается отдельно. Меню и цены на сегодня уточните на стойке.', ['cafe','call'],['Багаж','Другие услуги'],'food')
 if (/wi\s*fi|вай\s*ф|интернет|пароль/.test(q))return say('Wi-Fi бесплатный в номерах и на территории гостиницы. Данные для подключения подскажет администратор.', ['call'],serviceMenu)
 if (/утюг|гладил|поглад/.test(q))return say('Гладильные станции находятся на этажах. Ближайшую подскажет администратор.', ['call'],serviceMenu)
 if (/распеч|копир|ксеро|принтер/.test(q))return say('Печать и копирование документов доступны за отдельную плату. Обратитесь на стойку.', ['call'],serviceMenu)
 if (/чайник|кипят|кулер/.test(q))return ask('Чайник не указан в стандартном оснащении номеров. Позвоните на стойку, чтобы узнать, где сейчас набрать горячую воду.',serviceMenu)
 if (/полотен|уборк|убрать|белье|подуш|одеял/.test(q))return ask('Для уборки или замены белья позвоните на стойку. Назовите сотруднику номер комнаты и удобное время. Чат не отправляет заявку.',serviceMenu)
 if (/курить|курен/.test(q))return ask('Место для курения подскажет администратор. Уточните, как пройти к нему от стойки.',serviceMenu)
 if (/фен|розет|тапоч|халат|прачеч|стирк|тренаж|спортзал/.test(q))
   return ask('Уточните этот вопрос у стойки регистрации. Сотрудник проверит оснащение вашего номера и подскажет, где получить услугу.',serviceMenu)
 if (/услуг|я в гостинице|на месте|что есть в отеле/.test(q))return say('В гостинице есть кафе, камера хранения, гостевая парковка и гладильные станции. На стойке можно распечатать документы.', ['services'],serviceMenu)
 if (/картой|картами|оплат|безнал|наличными|счет|реквиз|чек|документ|отчетн/.test(q))
   return say('Оплата проживания при заселении. Принимаем банковские карты и безналичный перевод. Для счёта, реквизитов и отчётных документов свяжитесь со стойкой.', ['terms','mail','call'],['Командировка','Моя бронь'])
 if(/командиров|скидк|льгот|сотрудник/.test(q))return say('Вы едете от федерального органа исполнительной власти или в обычную командировку? Для федерального тарифа нужна заявка федерального органа исполнительной власти.',['call'],['Федеральный тариф','Сотрудник РАНХиГС','Стандартный тариф'])
 if (/скид|студент|абитур|командиров|делегац|групп|льгот|команд[ауы]|длительн|спецпредло|спецтариф|сотрудник|акци/.test(q))
   return say('Специальные условия согласуют с гостиницей напрямую. В письме укажите цель поездки, даты, число гостей и нужные категории номеров. Онлайн доступен стандартный тариф.', ['special','request','call'],['Оплата','Сравнить номера'])
 if (/фото|галере|картинк/.test(q))return say('Посмотрите фотографии гостиницы. Детали интерьера и комплектация могут отличаться в пределах одной категории.', ['photos'],roomMenu)
 if (/отзыв|рейтинг|впечатлен/.test(q))return say('На странице отзывов можно посмотреть оценки и перейти к оригиналам на площадках.', ['reviews','feedback'])
 if (/канта|амалиенау|янтар|музе|дожд|погуля|посмотр|достоприм|куда сход|маршрут|город|калининград|экскурс/.test(q)){
   if(/канта/.test(q))return say('Начните с Кафедрального собора на острове Канта, затем прогуляйтесь вдоль набережной.', ['kant','map'],travelMenu)
   if(/янтар|музе|дожд/.test(q))return say('В дождь загляните в Музей янтаря. Если распогодится, продолжите прогулку у Верхнего озера. Перед выходом проверьте часы работы.', ['amber','map'],travelMenu)
   if(/амалиенау/.test(q))return say('Для спокойной прогулки среди старых вилл подойдёт Амалиенау. Откройте район на карте и выберите удобную точку старта.', ['villas','map'],travelMenu)
   return say('Для первой прогулки советую остров Канта. Любите архитектуру? Выберите Амалиенау. В дождь пригодится музейный маршрут.', ['city'],travelMenu)
 }
 if (/новост|афиш|событи/.test(q))return say('В новостях гостиницы собраны материалы для поездки и городская афиша.', ['news'])
 if (/оснащ|душ|холодильник|кондицион|телевиз|удобств|в номере есть|что в номере/.test(q))return say('Во всех трёх категориях есть собственная душевая, кондиционер, телевизор и холодильник.', ['rooms'],roomMenu)
 if (state.topic==='parking'&&/сколько|цена|платно|бесплат/.test(q))return ask('Стоимость парковки — 300 ₽ в сутки. Условия въезда уточните у стойки.',['Как добраться','Такси'])
 if (/^(привет|добрый (день|вечер)|здравствуйте|здравствуй|что умеешь|помоги|спасибо|благодарю)[ !?.]*$/.test(q))return say('Помогу выбрать номер, прикинуть стоимость поездки или найти услугу. Например, напишите «Нас двое на три ночи».')
 return quote(q,state,say,ask)
}

function quote(q,state,say,ask) {
 if (/люкс|сьют|семейный номер|полулюкс/.test(q))return say('На сайте представлены одноместный и двухместный стандарты и двухместный номер повышенного комфорта. Для особых пожеланий свяжитесь со стойкой.', ['rooms','call'],roomMenu)
 if(/(?:[2-9]|\d{2,}|два|три|четыре|несколько) номер/.test(q))return say('Для нескольких номеров сообщите даты, число гостей в каждом номере и пожелания по кроватям. Стойка проверит варианты и общую стоимость.', ['request','call'],roomMenu)
 if(/(?:\d+|два|три|четыре|пять) (?:дня|дней)/.test(q)&&!/ноч|сут/.test(q))return say('Расчёт ведётся по ночам. Сколько ночей вы останетесь? Можно указать даты, например «с 10 по 13 августа».',[],['1 ночь','2 ночи','3 ночи','7 ночей'])
 const trip=tripDates(q,hotelDate())
 const month=trip?0:namedMonth(q)
 if(trip?.error)return say(trip.error,[],roomMenu)
 if(trip){state.arrival=trip.arrival;delete state.seasonId;delete state.month}
 else if(month){state.month=month;delete state.arrival;delete state.seasonId}
 if(!trip?.nights&&/на (?:\d+ |две |три )?недел|за недел|^недел/.test(q)) {
   const w=q.match(/(\d{1,2}|две|три) недел/)?.[1]||1
   q+=' '+7*(amounts[w]||Number(w))+' ночей'
 }
 if(trip?.nights)q+=' '+trip.nights+' ночей'
 const nights = q.match(/(?:^|\s)(\d{1,3}|одну|одна|две|три|четыре|пять|шесть|семь)\s*(?:ноч|сут)/)
 const persons = /^(sport|delegation)/.test(state.plan||'')&&/(?:нас |из )?\d{2,}|\d+ (?:чел|гост|спортсмен|участник)/.test(q)?null:q.match(/(?:нас |на |для |^)(\d{1,2})\s*(?:гост|чел|взрос|персон|мест|студент|абитуриент|$)/)
 const count = persons ? +persons[1] : /вчетвером|четверо|четырех|нас пятеро/.test(q)?4:
   /втроем|трое|троих|три гост|три взросл|три человек|трехмест/.test(q)?3:
   /два (?:студент|абитур)|две студент|вдвоем|двое|двоих|мы пара|два гост|два человек|двух человек|два взросл|двое взрослых/.test(q)?2:
   /один (?:студент|абитуриент)|один гост|одного|я один|еду одна|на одного|одна гостья|один человек/.test(q)?1:0
 const kind = /комфорт|повышенн|диван/.test(q)?'comfort':/одномест|дешев|эконом/.test(q)?'single':
   /двухмест|раздельн|отдельн.*кроват|две кроват|широк.*кроват|дополнительн.*мест/.test(q)?'double':''
 const priceOnly=/^(?:а )?(?:сколько (?:это )?стоит|сколько будет стоить|какая цена|цена|стоимость|цены|почем|дорого|сколько с меня)[?!. ]*$/.test(q)
 if (!trip&&!month&&!kind&&!count&&!nights&&!priceOnly&&!/брон|подоб|дешев|эконом|номер|тариф|свобод|наличи|прожив|прожить|жить|комнат|посчита|рассчит|места|сутки|ночь|сравни|кроват/.test(q))
   return ask('Этот вопрос лучше уточнить у администратора. Нажмите на номер ниже, чтобы позвонить в любое время.')
 if (count>3 || (persons && !count)) {
   delete state.count; delete state.kind; delete state.nights
   return ask('Самый вместительный из указанных номеров рассчитан на троих с дополнительным местом. Для нескольких номеров сообщите администратору даты и состав группы.', ['Спецпредложения','Сравнить номера'])
 }
 if (/наличи|свобод|есть ли места/.test(q)&&!nights&&!count&&!kind&&!trip&&!month)return state.plan&&state.plan!=='standard'?say('Наличие номеров по этому тарифу уточните у администратора.',['call'],roomMenu,'room'):say('Проверьте свободные номера в форме бронирования.', ['book'],roomMenu,'room')
 if (nights) {
   const n = amounts[nights[1]] || Number(nights[1])
   if(!n)return say('Укажите хотя бы одну ночь.',[],['1 ночь','2 ночи','3 ночи'])
   state.nights=n
 } else if (/за сутки|на сутки|за ночь|на ночь/.test(q)) state.nights=1
 if(kind&&state.kind!==kind&&!count&&state.count===2&&kind==='single'&&/сравн|вместо|а если|а одномест/.test(q))state.count=1
 if(!count&&!state.kind&&/^(?:я )?(?:студентка?|абитуриентка?)(?: |$)|^я (?:студент|абитуриент)(?: |$)/.test(q))state.kind='single'
 if(count){state.count=count;state.kind=count===1?'single':'double';if(count<3)delete state.extra}
 const remove=/без |убер|исключ|не нуж/.test(q)
 if(/парков|стоянк/.test(q))state.parking=!remove
 if(/ранн[а-я]* заезд/.test(q))state.early=!remove
 if(/поздн[а-я]* выезд/.test(q))state.late=!remove
 if(/раскладн|доп(?:олнительн[а-я]*|\.?) (?:кроват|мест)|обычн[а-я]* кроват|допмест/.test(q)){
   if(remove){delete state.extra;if(state.count===3)state.count=2}
   else{state.extra=/раскладн/.test(q)?'fold':'bed';state.kind='double';state.count=3}
 }
 if(kind)state.kind=kind
 if(!kind&&!count&&/^(?:а )?(?:тариф )?(?:стандарт|стандартный тариф)$/.test(q))state.plan='standard'
 if(/сравни(?:ть)? номер|^номера$/.test(q)){delete state.kind;delete state.count;delete state.extra}
 if(state.count===3 && state.kind!=='double'||state.count>1&&state.kind==='single')
   return say('Эта категория не рассчитана на столько гостей. Выберите двухместный стандарт. Для третьего гостя нужно заранее согласовать дополнительное место.', ['double','call'],['Двухместный стандарт','Сначала'])
 if(state.nights>366)return ask('Для длительного проживания свяжитесь со стойкой.')
 const special=state.plan&&state.plan!=='standard'
 const third=state.count===3
 const choices=third?['Обычная кровать','Раскладная кровать','Без допместа']:!state.kind?roomMenu:state.nights?['Сравнить номера','Повышенный комфорт',state.parking?'Без парковки':'Добавить парковку','Все тарифы']:['1 ночь','2 ночи','3 ночи','7 ночей']
 const links=state.compare?['call']:special?['call']:['book']
 const options=state.plan==='sport'?['Спортивный-20','Спортивный-30','Все тарифы']:state.compare?[...menus,...choices]:[...choices,'Все тарифы']

 const result=say(priceText(state)+(state.kind?'':'\nСколько человек едет?'),links,options,'room')
 return {...result,quote:true}
}

const topics=[
 ['Нас двое на три ночи','двое вдвоем пара двоих два'],['Нас трое','троих втроем трое три'],
 ['Одноместный номер','одному один одноместный'],['Двухместный стандарт','двухместный кровати'],
 ['Повышенный комфорт','комфорт диван повышенной'],['Раскладная кровать','раскладушка дополнительное место'],
 ['Дополнительная кровать','доплата третье место'],['Сколько стоит парковка?','машина стоянка автомобиль'],
 ['Ранний заезд','рано раньше заселение'],['Поздний выезд','позже выехать'],['Ночной заезд','ночью рейс'],
 ['Цена для абитуриента РАНХиГС','поступление абитуриенты'],['Тариф для студента другого вуза','студенческий льгота'],
 ['Сотрудник РАНХиГС','сотрудникам академии преподаватель'],['Все тарифы','цены прайс скидки стоимость сколько'],
 ['Командировочный федеральный','командировка фоив'],['Спортивная команда','спортсмены сборы'],
 ['Камера хранения багажа','чемодан вещи оставить'],['Время завтрака','еда питание кафе'],
 ['Такси до гостиницы','вызвать машину яндекс го yandex go трансфер'],['Такси от гостиницы','из отеля уехать'],['Позвонить администратору','человек оператор помощь стойка'],['Как добраться из аэропорта?','храброво адрес маршрут'],
 ['Как отменить бронь?','отмена возврат'],['Перенести даты','изменение бронирования'],
 ['Что посмотреть?','прогулка экскурсия город'],['Пароль Wi-Fi','интернет вайфай'],
 ['Я с ребёнком','дети семьей'],['Как оплатить номер?','карта безналичный перевод'],
 ['Администратор','телефон контакт стойка'],...menus.map(label=>[label,''])
]
function near(a,b){
 if(a.length<4||Math.abs(a.length-b.length)>1)return false
 for(let i=0;i<Math.max(a.length,b.length);i++){
   if(a[i]===b[i])continue
   return a.slice(i+1)===b.slice(i+1)||a.slice(i+1)===b.slice(i)||a.slice(i)===b.slice(i+1)||
     (a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2))
 }
 return true
}
export function suggest(input,state={}){
 const q=normalize(input)
 if(q.length<2||/@|\d{5}|паспорт|телефон мой/.test(q))return []
 const items=state.kind?[
   [state.parking?'Без парковки':'Добавить парковку','парковка машиной'],
   ['Добавить ранний заезд','раньше'],['Добавить поздний выезд','позже'],
   ['А повышенный комфорт?','комфорт'],['Сравнить номера','сравнение'],...topics]:topics
 const terms=q.split(/[^а-яa-z0-9]+/).filter(w=>w.length>1&&!['на','для','ли','из','мне','нас','есть','хочу','можно','как','что'].includes(w))
 const last=terms.at(-1)
 if(!last)return []
 const ranked=items.map(([label,keys])=>{
   const phrase=normalize(label)
   const words=normalize(label+' '+keys).split(/[^а-яa-z0-9]+/)
   let score=phrase.startsWith(q)?12:0
   for(const term of terms)score+=words.some(w=>w.startsWith(term))?4:words.some(w=>near(term,w.slice(0,term.length)))?2:0
   if(!words.some(w=>w.startsWith(last)||near(last,w.slice(0,last.length)))&&!phrase.startsWith(q))score=0
   return {label,score}
 }).filter(r=>r.score>0).sort((a,b)=>b.score-a.score)
 const labels=ranked.map(r=>r.label)
 if(/\d|ноч|суток|двоих|троих/.test(q)&&last.length>=2){
   const endings=['парковкой','ночи','ночей','суток','двоих','троих',...months]
   const completion=endings.find(w=>w.startsWith(last)&&w!==last)
   if(completion&&q.endsWith(last))labels.unshift(input.trim()+completion.slice(last.length))
 }
 return [...new Set(labels)].filter(label=>normalize(label)!==q).slice(0,3)
}
