import {identify,receipt,rates,menus,names,pricePlan} from './rates.mjs?v=winter26'
import {hotelDate, nextDate} from './booking-dates.mjs'

const months='января февраля марта апреля мая июня июля августа сентября октября ноября декабря'.split(' ')
const localTime=new Intl.DateTimeFormat('ru-RU',{hour:'numeric',hourCycle:'h23',timeZone:'Europe/Kaliningrad'})
// Time for a guest reminder, not a supplement or a restriction on booking.
export const lateHour=21
const localHour=instant=>Number(localTime.formatToParts(instant).find(part=>part.type==='hour').value)
export function arrivalNotice(arrival,requested='',instant=new Date()){
 if(!arrival&&!requested)return ''
 const today=hotelDate(instant)
 const hour=localHour(instant)
 if(arrival&&arrival<today)return 'Дата заезда уже прошла. Выберите новые даты или позвоните администратору.'
 if(requested==='night'||(!requested&&arrival===today&&hour<6))return 'Заезд начинается в 14:00. Если номер нужен ночью, уточните у администратора, с какой даты оформить бронь.'
 if(requested==='late'||arrival===today&&hour>=lateHour)return 'Поздний заезд. Пожалуйста, сообщите администратору время прибытия. Он уточнит детали заселения.'
 return ''
}
function arrivalTime(q){
 if(/выезд|выехать/.test(q)&&!/заезд|заед|приед/.test(q))return ''
 const time=q.match(/(?:^| )(?:в |к |после |около )?(\d{1,2}):[0-5]\d(?=$|[ ,.!?])/)||q.match(/(?:в |после |к )(\d{1,2})(?: часов| часа| ночи| вечера| утра|$)/)
 if(/после полуночи|ночью|ночной заезд|в \d{1,2} ночи/.test(q)||time&&+time[1]<6)return 'night'
 if(/поздн[а-я]* (?:заезд|прибыт|засел)|поздно вечером/.test(q)||time&&+time[1]>=lateHour&&+time[1]<24)return 'late'
 return ''
}
export function greetingAt(instant=new Date()){
 const hour=localHour(instant)
 const date=hotelDate(instant)
 const day=Number(date.slice(8))+' '+months[Number(date.slice(5,7))-1]
 const greeting=hour<4||hour>=23?'Здравствуйте':hour<12?'Доброе утро':hour<17?'Добрый день':'Добрый вечер'
 return {date,day,greeting}
}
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
export const home = ['Рассчитать стоимость',names.Абитуриент,'Такси до гостиницы','Все тарифы',names.Студент,names.Сотрудник,names.delegation,names.sport,names.federal,names.standard,names.base,'Как добраться','Моя бронь','Я в гостинице']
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
 .replace(/комманд/g,'команд').replace(/спорт ?команд/g,'спортивных команд')
 .replace(/сотрудниц(?:ами|ам|ей|а|ы|е|у)?(?=$|[^а-я])/g,'сотрудник').replace(/студентк(?:ами|ам|ой|а|и|е|у)?(?=$|[^а-я])/g,'студент')
 .replace(/двух мест|двухмесн|двумест|2 мест/g,'двухмест').replace(/одномесн|одно мест|1 мест/g,'одномест').replace(/тариф[ф]+/g,'тариф').replace(/раскладушк/g,'раскладн')
}
const groupChoices=['Делегация','Спортивная команда','Коллектив','Обычные туристы','Учёба или работа','Не уверен']
const academicRoles={Студент:'Едем как студенты',Абитуриент:'Едем как абитуриенты',Сотрудник:'Сотрудники РАНХиГС'}
const checks={
 Студент:'Где учатся студенты вашей группы? В РАНХиГС или в других вузах?',
 Абитуриент:'Все гости поступают в Западный филиал РАНХиГС?',
 Сотрудник:'Все гости работают в Западном филиале на полную ставку и не живут постоянно в Калининградской области?',
 delegation:'Это делегация РАНХиГС или есть обращение от органа власти?',
 sport:'Вы едете спортивной командой по обращению органа власти или спортивной федерации?',
 federal:'Все едут в служебную командировку по заявке федерального органа исполнительной власти?'
}
function clearCategory(s){
 for(const key of ['plan','academicLabel','candidate','role','question','verified','explicitPlan','studentReferral'])delete s[key]
}
function categoryHelp(state,say){
 clearCategory(state)
 state.step='purpose'
 state.question='purpose'
 return say('Позвоните администратору. Он поможет подобрать тариф и уточнит условия поездки.',['call'],['Выбрать категорию','Сначала'],'help')
}
function guideGroup(s,say){
 const check=s.candidate
 const gate=check==='academic'?s.role:check?.startsWith('sport')?'sport':check
 const purpose=groupChoices.map(label=>label==='Учёба или работа'&&s.role?academicRoles[s.role]:label)
 const screens={
   purpose:[(s.count?'Гостей — '+s.count+'. ':'')+(s.role?'В каком качестве едет ваша группа?':'Кто едет и с какой целью?'),purpose],
   collective:['Что за коллектив едет?', ['Рабочий коллектив','Творческий коллектив','Спортивная команда','Делегация','Учёба или работа','Другой коллектив']],
   affiliation:['Кто входит в группу?', [...Object.values(academicRoles),names.federal,'Смешанная группа','Не уверен']],
   eligibility:[checks[gate],['Да','Нет','Выбрать категорию','Не уверен']]
 }
 let [prompt,buttons]=screens[s.question]
 if(s.question==='eligibility'&&!s.groupIntent&&!(s.count>1))prompt=prompt.replace(checks.Студент, 'Вы учитесь в РАНХиГС или в другом вузе?').replace('Все едут','Вы едете').replace('Все гости поступают','Вы поступаете').replace('Все гости работают','Вы работаете').replace('не живут','не живёте')
 if(s.question==='eligibility'&&gate==='Студент')buttons=['РАНХиГС','Другой вуз',...(s.count>1||s.groupIntent?['Смешанная группа']:[]),'Не уверен']
 if(s.question==='eligibility'&&gate==='federal')buttons=['Да','Обычная командировка','Выбрать категорию','Не уверен']
 s.step='purpose'
 return {...say(prompt,[],buttons,'room'),category:true}
}
function confirmedByGuest(q,s){
 if(s.role==='Студент')return /^(?:я |мы |все )?(?:из |в )?друг(?:ой|ого|ом|их|ие) (?:вуз|университет)[а-я]*[.! ]*$|^не (?:в |из )?ранх/.test(q)
 if(/^(?:да|да все|подтверждаю|да, все)[.! ]*$/.test(q))return true
 if(s.candidate==='academic')return q==='все'
 return /^(?:да, )?есть(?: обращение| заявка)?[.! ]*$/.test(q)
}
const groupWord=/групп[ауыойе]|коллектив|команд(?:а|ой|у|ы)(?: |$|[,.!?])|нас много|делегац|делегат|спортсмен|спортивн[а-я]* (?:тариф|сбор)|на соревнован/
function qualify(q,s,plan,previousCount){
 const isGroup=s.count>3||s.groupIntent||(!s.count&&s.question&&s.question!=='eligibility')
 const changed=previousCount&&s.count&&s.count!==previousCount
 if(changed&&(s.guided||s.plan==='sport')&&s.verified){
   s.candidate=s.plan
   if(s.academicLabel)s.role=s.academicLabel
   s.question='eligibility'
   delete s.plan
   delete s.academicLabel
   delete s.verified
 }else if(changed&&!s.guided&&(previousCount>3||isGroup))clearCategory(s)
 if(/^выбрать категорию$/.test(q)){clearCategory(s);s.question='purpose';return}
 if(s.question==='eligibility'&&(!s.guided||s.count)&&confirmedByGuest(q,s)){
   s.plan=s.candidate
   if(s.role)s.academicLabel=s.role
   s.verified=true
   delete s.question
   delete s.candidate
   delete s.role
   return
 }
 if(/учеба или работа|рабочий коллектив|трудовой коллектив|коллеги|сотрудник|командировк/.test(q)&&!plan){
   clearCategory(s);s.question='affiliation';return
 }
 if(/коллектив|^команда$/.test(q)&&!plan){
   clearCategory(s);s.question='collective';return
 }
 if(!plan){
   if(isGroup&&!s.plan&&!s.question)s.question='purpose'
   return
 }
 const role=plan==='academic'?(/абитур|поступ|документ/.test(q)?'Абитуриент':/студен/.test(q)?'Студент':'Сотрудник'):null
 if(s.verified&&s.plan===plan&&(!role||role===s.academicLabel))return
 const explicitRole=/едем как|^как |^по (?:студен|тариф)|^тариф для|^студенческий тариф/.test(q)
 const conflicting=/делегац|делегат/.test(q)&&/спортив|спортсмен|соревнован/.test(q)
 const byMenu=s.explicitPlan
 const alreadyAsked=s.question==='affiliation'||s.question==='purpose'&&s.role===role
 clearCategory(s)
 if(conflicting){s.question='purpose';return}
 if(isGroup&&!byMenu&&role&&!explicitRole&&!alreadyAsked){
   s.role=role;s.question='purpose';return
 }
 const unclear=plan==='federal'||plan==='sport'||plan==='delegation'||role==='Студент'&&!/друг(?:ого|их) вуз/.test(q)||role==='Сотрудник'||role==='Абитуриент'&&!/западн/.test(q)
 if((isGroup||unclear||s.guided)&&plan!=='standard'&&plan!=='base'){
   s.candidate=plan
   if(role)s.role=role
   s.question='eligibility'
   return
 }
 s.plan=plan
 if(role)s.academicLabel=role
}
const helpText='Администратор поможет с вашим вопросом. Нажмите на номер, чтобы позвонить в любое время.'
function handoff(say,text=helpText){return say(text,['call'],['Сначала'],'help')}
function countQuestion(state,say){
 const plan=state.candidate||state.plan
 const role=state.role||state.academicLabel
 const who=({Абитуриент:'абитуриентов',Студент:'студентов',Сотрудник:'сотрудников'})[role]||'гостей'
 const team=plan?.startsWith('sport')
 const text=team?'Сколько человек в команде?':plan==='delegation'?'Сколько человек в делегации?':'Сколько '+who+' приедет?'
 const choices=team?['8 человек','12 человек','15 человек','20 человек']:plan==='delegation'?['10 человек','15 человек','20 человек']:['Один гость','Нас двое','Нас трое','4 гостя']
 state.step='count'
 return {...say(text,[],choices,'room'),fields:['count']}
}
function roomQuestion(state,say){
 const n=state.count
 state.step='roomType'
 const choices=n===1?['Одноместный','Двухместный','Повышенный комфорт']:
   n===2?['Двухместный','Повышенный комфорт','По одному']:
   n===3?['Двухместный + одноместный','По одному','Дополнительная кровать',...(rates[pricePlan(state.plan||'standard',n)]?.fold?['Раскладная кровать']:[])]:
   ['По двое','По одному','Повышенный комфорт']
 const note=n>3&&n%2?' При размещении по двое для одного гостя добавлю одноместный номер.':''
 const text=n<3?'Какой номер вам подойдёт?':n===3?'Как разместить троих гостей? Кровать можно добавить в двухместный номер.':'Как разместить группу?'+note
 return say(text,[],choices,'room')
}
function quote(q,state,say,ask){
 if(/люкс|сьют|семейный номер|полулюкс/.test(q))return handoff(say,'По этой категории позвоните администратору.')
 if(/(?:^| )(?:[2-9]|\d{2,}|два|три|четыре|несколько) номер/.test(q))return handoff(say,'Для нескольких номеров сообщите администратору состав группы или напишите здесь число гостей.')
 if(/(?:студент|абитур).*(?:родител|сопровождающ|преподавател)|(?:родител|сопровождающ).*(?:студент|абитур)|смешанн/.test(q))return categoryHelp(state,say)
 const dates=tripDates(q,hotelDate())
 const month=dates?0:namedMonth(q)
 const plan=identify(q,state)
 const size=q.match(/(?:^|[^\d])(\d{1,4})\s*(?:чел|гост|взрос|участник|турист|спортсмен|студент|абитуриент|сотрудник|делегат|персон)/)
   ||q.match(/(?:нас |группа из |команда из |делегация из |группа |составе |на |для )(\d{1,4})(?=$|[,.!? ](?!\d|ноч|сут|дн|недел|январ|феврал|март|апрел|мая|июн|июл|август|сентябр|октябр|ноябр|декабр|номер))/)
 const count=size?+size[1]:/по двое|по трое/.test(q)?undefined:/двадцать три/.test(q)?23:/двадцать/.test(q)?20:/пятеро|нас пять/.test(q)?5:/четверо|четверых|четырех|вчетвером|нас четыре/.test(q)?4:/трое|троих|втроем|три (?:гост|взрос|чел|студент|абитур)/.test(q)?3:/двое|двоих|вдвоем|пара|два (?:гост|чел|взрос|студент|абитур)|две студент/.test(q)?2:/один (?:гост|чел|студент|абитур)|я один|на одного|еду од(?:ин|на)|нас один/.test(q)?1:undefined
 const separate=/двухместный \+ одноместный/.test(q)
 const kind=separate?'double':/комфорт|повышенн|диван/.test(q)?'comfort':/одномест|по одному|эконом|дешев/.test(q)?'single':/двухмест|по двое|раздельн|две кроват/.test(q)?'double':null
 const duration=q.replace(/(?:^| )в \d{1,2} ночи/g,' ').match(/(?:^|\s)(\d+|одну|одна|две|три|четыре|пять|шесть|семь)\s*(?:ноч|сут)/)
 const week=q.match(/(?:(\d+|две|три) )?недел/)
 const nights=dates?.nights??(duration?Number(amounts[duration[1]]||duration[1]):week?7*(amounts[week[1]]||Number(week[1]||1)):/на ночь|на сутки|за сутки|за ночь/.test(q)?1:undefined)
 const group=groupWord.test(q)||/мы (?:студенты|абитуриенты|сотрудники)|^коллеги/.test(q)
 const option=/раскладн|доп(?:олнительн[а-я]*|\.?) (?:кроват|мест)|обычн[а-я]* кроват|допмест/.test(q)
 if(!dates&&!month&&!kind&&count==null&&nights==null&&!plan&&!group&&!option&&!/номер|тариф|подоб|стоимость проживания|прожив|посчита|рассчит|брон|ночь|свобод|наличи|сравни|места|сутки|комнат|дней|сезон|по трое|^((а )?(цена|цены|стоимость|сколько стоит|почем|сколько с меня))[ ?!.]*$/.test(q))
   return handoff(say,'Этот вопрос лучше уточнить у администратора. Нажмите на номер, чтобы позвонить.')
 const s={...state}
 if(count!==undefined){
   if(!count||count>999)return handoff(say,'Уточните число гостей у администратора.')
   if(s.count!==count&&s.count){delete s.extra;delete s.kind;delete s.pickedRoom;delete s.split}
   s.count=count
 }
 if((group||/^учеба или работа$/.test(q))&&!count&&!s.count)s.groupIntent=true
 if(count&&count<=3)delete s.groupIntent
 const input=q.replace(/ тариф$/,'')
 const intended=plan||(/обычн[а-я]* турист|самостоятельно|личная поездка|просто отдыха|^(?:мы )?туристы[.! ]*$/.test(input)?'standard':null)
 if(!s.guided&&!intended&&s.count>3&&!state.count&&!state.groupIntent&&(s.plan||s.question==='eligibility')){
   const role=s.academicLabel||s.role
   clearCategory(s)
   if(role)s.role=role
 }
 const answeringSize=state.guided&&state.step==='count'&&count&&state.candidate&&(
   state.candidate.startsWith('sport')&&plan==='sport'||
   state.candidate==='academic'&&(
    state.role==='Абитуриент'&&/абитур/.test(q)||state.role==='Студент'&&/студен/.test(q)||state.role==='Сотрудник'&&/сотрудник/.test(q)))
 if(!answeringSize)qualify(input,s,intended,state.count)
 if(kind){
   s.kind=kind
   s.pickedRoom=true
   if(s.guided&&s.count<=3){
     s.split=separate||s.count>1&&kind==='single'
     if(s.split)delete s.extra
   }
 }
 if(!s.guided&&!s.count&&!s.groupIntent&&!/^sport|delegation/.test(s.plan||s.candidate||'')){
   if(kind)s.count=kind==='single'?1:2
   else if(/(?:^| )я (?:студент|абитур|сотрудник|еду поступать|работаю)|^еду поступать/.test(q))s.count=1
 }
 if(dates?.arrival){s.arrival=dates.arrival;delete s.month;delete s.requestedTime}
 else if(month||dates?.error||/изменить даты/.test(q)){delete s.arrival;s.month=month}
 if(/изменить даты/.test(q)){delete s.nights;delete s.requestedTime}
 if(arrivalTime(q))s.requestedTime=arrivalTime(q)
 if(/изменить число гостей/.test(q)){
   if(s.plan==='sport')s.guided=true
   if(!s.guided&&s.count>3)clearCategory(s)
   if(s.guided&&s.verified){
     s.candidate=s.plan;s.role=s.academicLabel;s.question='eligibility'
     delete s.plan;delete s.academicLabel;delete s.verified
   }
   delete s.count;delete s.kind;delete s.extra;delete s.pickedRoom;delete s.split}
 if(nights!==undefined)s.nights=nights
 if(/\d+ (?:дня|дней)/.test(q)&&!nights)delete s.nights
 const badNights=s.nights!=null&&(!Number.isInteger(s.nights)||s.nights<1||s.nights>366)
 if(badNights)delete s.nights
 const remove=/без |убер|исключ|не нуж/.test(q)
 if(/парков|стоянк/.test(q))s.parking=!remove
 if(/ранн[а-я]* заезд/.test(q))s.early=!remove
 if(/поздн[а-я]* выезд/.test(q))s.late=!remove
 if(/по трое/.test(q)||option&&s.count>3)return handoff(say,'Дополнительные места для группы согласуйте с администратором.')
 if(option){
   if(remove){delete s.extra;if(s.count===3)s.count=2}
   else{s.extra=/раскладн/.test(q)?'fold':'bed';s.kind='double';s.count=3;s.pickedRoom=true;delete s.split}
 }
 if(s.count===3&&!s.extra&&!s.split&&(!s.guided||s.pickedRoom))s.extra='bed'
 if(s.count&&!s.kind)s.kind=s.count===1?'single':'double'
 const save=()=>{for(const key of Object.keys(state))if(!(key in s))delete state[key];Object.assign(state,s)}
 const special=s.plan&&s.plan!=='standard'
 const proposed=s.candidate||s.plan
 const min=proposed==='delegation'?10:0
 if(proposed==='sport'&&!s.count)s.guided=true
 if(s.guided&&!s.count&&!s.question?.match(/^(purpose|collective|affiliation)$/)){
   save()
   return countQuestion(state,say)
 }
 if(s.count&&s.count<min){
   clearCategory(s)
   delete s.guided
   delete s.groupIntent
   s.step='minimum'
   save()
   const text='Этот тариф не подходит. Для делегации нужно от 10 гостей.'
   const notice=arrivalNotice(s.arrival,s.requestedTime)
   return {...say(text+(notice?'\n'+notice:''),[s.count>3?'groupBook':'book','call'],[],'help'),fallback:true,notice}
 }
 if(s.question){
   save()
   if(/^(?:наличие мест|свободные места|есть ли места|забронировать|продолжить бронирование)[ !?]*$/.test(input))return categoryHelp(state,say)
   return guideGroup(state,say)
 }
 if(s.extra==='fold'&&!rates[pricePlan(s.plan||'standard',s.count)]?.fold)return say('Для этого тарифа указана только обычная дополнительная кровать.',['call'],['Обычная кровать'])
 if(!s.split&&(s.count===3&&s.kind!=='double'||s.count===2&&s.kind==='single'))
   return say('Для такого размещения выберите двухместный стандарт.',[],['Двухместный стандарт','Изменить число гостей'],'room')
 if(/^(?:а )?(?:есть ли места|есть места|есть ли свободные номера|наличие мест|свободные места|забронировать|продолжить бронирование)[ !?]*$/.test(q)&&special)return handoff(say,'Наличие номеров по этому тарифу уточните у администратора.')
 if(!s.count&&/наличи|свобод|есть ли места|^забронировать/.test(q)&&!dates&&!nights&&!month&&!group){
   if(special)return handoff(say,'Наличие номеров по этому тарифу уточните у администратора.')
   return say('Проверьте свободные номера в форме бронирования.',['book'],['Рассчитать стоимость'])
 }
 save()
 if(!s.arrival||!s.nights||!s.count){
   const fields=['arrival','nights','count'].filter(k=>!s[k])
   const labels={arrival:'дату заезда',nights:'число ночей',count:'число гостей'}
   state.step=fields[0]
   const missing=fields.map(k=>labels[k]).join(', ').replace(/, ([^,]+)$/,' и $1')
   const text=dates?.error|| (badNights?'Укажите от 1 до 366 ночей.':fields.length===1&&fields[0]==='count'?'Сколько человек едет?':'Укажите '+missing+'.')
   const choices=!s.arrival?['Сегодня','Завтра']:!s.nights?['1 ночь','2 ночи','3 ночи']:['Один гость','Нас двое','Нас трое']
   return {...say(text,[],choices,'room'),fields}
 }
 if(s.guided&&!s.pickedRoom)return roomQuestion(state,say)
 state.step='done'
 const choices=s.count>3?['По двое','По одному','Повышенный комфорт']:s.count===3?['Обычная кровать','Раскладная кровать','Без допместа']:['Двухместный стандарт','Повышенный комфорт',s.parking?'Без парковки':'Добавить парковку']
 const bill=receipt(s)
 const notice=arrivalNotice(s.arrival,s.requestedTime)
 const links=special?['call']:[s.count>3||s.split?'groupBook':'book',...(notice||bill.mixed?['call']:[])]
 const text=notice?bill.text.replace(/\nНаличие и условия уточните у администратора\.$/,'')+'\n'+notice+(special?' Уточните также наличие мест и условия тарифа.':''):bill.text
 return {...say(text,links,[...(s.count>3?['Не та категория']:[]),'Изменить даты','Изменить число гостей',...choices,'Все тарифы'],'room'),detail:bill.detail,quote:true,notice}
}

export function reply(raw, state = {}) {
 const q = normalize(raw.replace(/(\d{4})-(\d{2})-(\d{2})/g,'$3.$2.$1')).replace(/(\d{1,2})\/(\d{2})(?:\/(20\d\d))?/g,(_,d,m,y)=>d+'.'+m+(y?'.'+y:'')).replace(/(\d{1,2}) (?:го|е) (?=[а-я])/g,'$1 ')
 // A separate party must re-establish eligibility, dates and layout.
 if(/(?:^|[^а-я])(?:друг(?:ая|ой|ую)|нов(?:ая|ой|ую)|отдельн(?:ая|ой|ую))\s+групп[ауы](?=$|[^а-я])/.test(q)){
   for(const k of Object.keys(state))delete state[k]
 }
 if(/^(?:я )?(?:хочу )?(?:начать заново|сбросить диалог|очистить чат)$/.test(q))return reply('Сначала',state)
 if(/^\d{1,3}$/.test(q)&&(!state.topic||state.step==='purpose'))return reply(q+' гостей',state)
 if(state.topic==='room'&&/^\d{1,3}$/.test(q)){
   return reply(q+(state.step==='nights'||state.step==='done'||state.count?' ночей':' гостей'),state)
 }
 const say = (text, links=[], choices=home, topic='') => {
   state.topic=topic
   if(!links.includes('book')&&!links.includes('groupBook')&&!links.includes('call')&&/уточн|согласу|свяжит|администратор|проверит|стойк/.test(text))links=[...links,'call']
   return {text,links,choices}
 }
 if((/(?:новогод|новый год|новому году|нового года)/.test(q)&&!/[0-9]|студент|абитуриент|сотрудник|команд|делегац|парков|такси|завтрак|отмен|заезд|выезд|двои|гостя|гостей/.test(q)&&/скид|акци|тариф|стоит|предлож|цен|брон/.test(q)||/^(?:новогодн(?:ий тариф|ее предложение|яя акция|ие скидки|ие тарифы)|акция|скидки|новый год|тариф на новый год)[?!. ]*$/.test(q))&&hotelDate()<='2027-01-10'){
   const next=reply('Рассчитать стоимость',state)
   return {...next,text:'С 24 декабря по 10 января двухместный стандарт для двоих стоит 3 900 ₽ за ночь. Ваша выгода — 1 800 ₽.\n'+next.text}
 }
 const ask = (text,choices=home) => say(text,contact,choices)
 if (/^(сначала|главное меню|меню|начать заново|сброс)[!. ]*$/.test(q)) {
   for(const k of Object.keys(state)) delete state[k]
   return say('Чем помочь?')
 }
 const studying=state.role==='Студент'||state.academicLabel==='Студент'
 const academy=/ранх|президентск[а-я]* академ|западн[а-я]* филиал/.test(q)&&!/не (?:в |из )?ранх|друг[а-я]* вуз/.test(q)
 if(!studying&&!state.role&&!state.academicLabel&&/^(?:(?:я|мы) )?(?:(?:из|от|в) )?(?:ранх(?:игс|а)?|президентской академии|западного филиала)[.!? ]*$/.test(q)){
   return say('Как связана ваша поездка с РАНХиГС?',[],['Я студент РАНХиГС','Я абитуриент','Я сотрудник РАНХиГС','Мы делегация','Другой вариант'])
 }
 if(academy&&(/студен[тч]|учусь|учимся|обучаюсь/.test(q)||studying)&&!/делегац|спортив|соревнован|сотрудник|абитур|не студент/.test(q)){
   clearCategory(state)
   state.studentReferral=true
   delete state.guided
   delete state.step
   return handoff(say,'Администратор подскажет стоимость для студентов РАНХиГС и проверит свободные номера на ваши даты.')
 }
 if(q==='другой вариант')return handoff(say)
 if(studying&&state.question==='eligibility'&&/^(да|нет)[.! ]*$/.test(q))return guideGroup(state,say)
 if(state.studentReferral&&!identify(q,state)&&/ноч|суток|сегодня|завтра|\d|цен|стои|брон|места|номер/.test(q)&&!/такси|парков/.test(q))return handoff(say,'Назовите администратору даты поездки. Он уточнит стоимость для студентов РАНХиГС.')
 const tariffButton=menus.some(label=>normalize(label)===q)||/^(?:цена для абитуриента ранхигс|тариф для студента другого вуза|тариф для абитуриента|тариф абитуриент|тариф для студентов|тариф для сотрудников ранхигс)$/.test(q)
 if(tariffButton&&!/агентств/.test(q)&&(state.topic==='plans'||!state.count&&!state.question||q.startsWith('тариф для ')&&!state.question)){
   clearCategory(state)
   state.guided=true
   state.explicitPlan=true
   if(!state.pickedRoom){delete state.kind;delete state.extra}
   return quote(q+' тариф',state,say,ask)
 }
 if(state.guided&&state.step==='count'&&/^(?:один|одна|я|двое|два|две|трое|три|четыре|пять|шесть|семь)$/.test(q))return reply((amounts[q]||({я:1,двое:2,трое:3})[q])+' гостей',state)
 if(state.guided&&state.step==='count'&&/^(?:мама|папа|один с|с мамой|с папой|я с|с родител|.*(?:родител|мамой|папой|сопровождающ))/.test(q))return categoryHelp(state,say)
 if(/не та категор|другая категор|не наш тариф|неверн[а-я]* (?:выбр|подоб)|не наш[аи]? категори|категори[а-я]* (?:не та|неверн|неправил|не подход)|не (?:тот|наш) тариф|тариф (?:не тот|не подход|неверн)|ошиб(?:ся|лась|лись|ка)|ошиба|неверно|неправильно|не так понял|не то выбра|не тот вариант|^нет[,!?. ]|не (?:делегац|студент|спортсмен|спортивн|команд[ау]|абитур|сотрудник)|не уверен|не зна(?:ю|ем)|не определил|трудно сказать|как выбрать категори|без заявки|обращения нет|заявки нет|не подходим|не подходит|нет такого варианта|нет моего варианта|нет нашего варианта|не наш вариант|неверная категор|неправильная категор|не угадал|не нашел|не нашли|затрудня|сомнева|другой коллектив|творческий коллектив|смешанн|не все|^нет$|без (?:обращен|заявк)|нет (?:обращен|заявк)/.test(q)&&(state.question||state.plan||state.count||groupWord.test(q)||/категори|тариф/.test(q)))return categoryHelp(state,say)
 if(/^выбрать категорию$/.test(q)||state.question==='eligibility'&&confirmedByGuest(q,state))return quote(q+' тариф',state,say,ask)
 if(/не (?:наш[её]л|нашла|нашли|подходит|помог|то что|вижу|могу выбрат|знаю что выбрать)|не вижу своего|нет в списке|не подходит ни один|нет (?:своего|такого|моего|нашего|нужного|подходящего|вариант|ответа)|(?:вариант|ответ)[а-я]* (?:нет|не подош)|ничего не|другой вариант|позвонить администратору|^нет[!?. ]*$/.test(q))return handoff(say)
 if(/^изменить (?:даты|число гостей)$/.test(q))return quote(q+' тариф',state,say,ask)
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
 if(/турагент|туроператор|агентств|агентск/.test(q))return say('Условия агентского договора уточните у гостиницы.',['mail','call'])
 if(state.question&&/сотрудник|коллег|командировк/.test(q)||groupWord.test(q)||/^учеба или работа$|^коллеги$|^сотрудники$|^мы туристы[.! ]*$|^самостоятельно$|^личная поездка$|^просто отдыха/.test(q)||/\d+ *(?:чел|гост|участник|турист|сотрудник|персон)/.test(q)&&/тариф|скид|льгот|стои|сотрудник|брон/.test(q))return quote(q+' тариф',state,say,ask)
 if(/все тариф|^тарифы[? ]*$|какие.*тариф|сравни.*тариф|спецтариф|льгот|скидк/.test(q)&&!identify(q,state))return say('Выберите тариф. Я задам несколько вопросов и покажу расчёт.',[],menus,'plans')
 if(/парков|стоянк/.test(q)&&/вай|wi\s*fi/.test(q))return say('Wi-Fi бесплатный. Гостевая парковка — 300 ₽ в сутки.', ['call','map'],serviceMenu)
 if(arrivalTime(q)&&!/такси|рейс.*задерж|уже заброниров/.test(q)){
   if(state.arrival||/сегодня|завтра|\d+\s*(?:ноч|сут|гост|чел)|\d{1,2}\.\d{2}/.test(q))return quote(q+' тариф',state,say,ask)
   return say(arrivalNotice('',arrivalTime(q))+' Стойка работает круглосуточно.',['call','book'],['Рассчитать стоимость','Моя бронь'])
 }
 if(state.guided&&state.step==='count'&&/\d+\s*(?:сотрудник|чел|ч\b|гост|абитур|студент|спортсмен|делегат)/.test(q))return quote(q+' тариф',state,say,ask)
 const selected=identify(q,state)

 const option=/раскладн|доп(?:олнительн[а-я]*|\.?) (?:кроват|мест)|обычн[а-я]* кроват|без доплат|без допмест|допмест/.test(q)
 const timed=/ранн[а-я]* заезд|поздн[а-я]* выезд/.test(q)
 const parked=/парков|стоянк/.test(q)
 const pricing=/ноч[иеь]|суток|сутки|двухмест|одномест|комфорт|двоих|двое|трое|с \d+|нас \d|на \d|недел/.test(q)
 if(parked&&!pricing&&!selected&&!(state.kind&&/добав|убер|включ|без |с парков|плюс|посчита/.test(q)))
   return say('Гостевая парковка для проживающих — 300 ₽ в сутки. Парковка круглосуточная. Наличие мест уточните на стойке.', ['map','call'],state.kind?['Добавить парковку','Без парковки']:['Как добраться','Заезд и выезд'],'parking')
 if(timed&&!pricing&&!state.kind&&!selected)
   return say('Заезд с 14:00, выезд до 12:00. Ранний заезд и поздний выезд стоят по 50% суточной цены номера каждый. Обе услуги доступны по согласованию при наличии возможности.', ['call'],roomMenu)
 if(selected||option||timed||/групп[ауы]|по одному|по двое|по трое|^сегодня$|^завтра$/.test(q)||namedMonth(q)&&/номер|двухмест|одномест|прожив|комфорт|на двоих/.test(q)||parked||/низк[а-я]* сезон|высок[а-я]* сезон|средн[а-я]* сезон/.test(q)||pricing&&/заезд|выезд/.test(q)){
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
 if(/командиров|скидк|льгот|сотрудник/.test(q))return say('Вы едете по заявке федерального органа исполнительной власти или в обычную командировку?',[],[names.federal,'Обычная командировка',names.Сотрудник,'Не уверен'])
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

const topics=[
 ['Нас двое на три ночи','двое вдвоем пара двоих два'],['Нас трое','троих втроем трое три'],
 ['Одноместный номер','одному один одноместный'],['Двухместный стандарт','двухместный кровати'],
 ['Повышенный комфорт','комфорт диван повышенной'],['Раскладная кровать','раскладушка дополнительное место'],
 ['Дополнительная кровать','доплата третье место'],['Сколько стоит парковка?','машина стоянка автомобиль'],
 ['Ранний заезд','рано раньше заселение'],['Поздний выезд','позже выехать'],['Ночной заезд','ночью рейс'],
 [names.Абитуриент,'поступление абитуриенты'],[names.Студент,'студенческий льгота'],
 [names.Сотрудник,'сотрудникам академии преподаватель'],['Все тарифы','цены прайс скидки стоимость сколько'],
 [names.federal,'командировка фоив федеральный'],[names.sport,'спортсмены сборы спорткоманды'],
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
