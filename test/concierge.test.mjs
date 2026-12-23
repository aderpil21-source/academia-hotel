import test from 'node:test'
import assert from 'node:assert/strict'
import {reply,home} from '../assets/concierge.mjs'
test('recommended actions stay useful',()=>{
 const seen=new Set(),queue=[...home]
 while(queue.length){
   const q=queue.shift()
   if(seen.has(q))continue
   seen.add(q)
   const r=reply(q)
   assert.ok(!r.text.startsWith('Уточните, пожалуйста'),q)
   queue.push(...r.choices)
 }
 assert.ok(seen.size>25)
})
test('ask before quoting, keep the stay and reset',()=>{
 const s={}
 const talk=q=>reply(q,s).text.replace(/\s/g,' ')
 assert.match(talk('Нас двое на три ночи'),/дату заезда/)
 assert.match(talk('5 февраля'),/8 250/)
 assert.match(talk('А повышенный комфорт?'),/10 200/)
 assert.match(talk('на 5 ночей'),/17 000/)
 talk('Сначала')
 talk('Номера')
 talk('2')
 talk('3')
 assert.match(talk('5 февраля'),/8 250/)
 assert.match(talk('нас трое'),/доп. местом/)
 assert.doesNotMatch(talk('повышенный комфорт'),/₽/)
 assert.doesNotMatch(talk('нас 5 человек'),/₽/)
})
test('specific requests before generic keywords',()=>{
 for (const [q,expected] of [
 ['где оставить багаж?',/первом этаже/],['где заказать такси',/Артиллерийская/],
 ['сколько стоит завтрак',/08:00/],['как отменить бронирование номера',/Для отмены свяжитесь/],
 ['есть ли номер для гостей с ОВЗ',/ограниченными/],['в номере нет горячей воды',/Позвоните/],
 ['нам нужен утюг',/Гладильные/],['кошку можно?',/питомцем/],['как добраться от вокзала',/Артиллерийская/],
 ['мы приедем ночью',/круглосуточно/],['где находится парковка',/парковка/],['едем с ребенком',/возраст/],
 ['где можно распечатать документы',/Печать/],['цена для студентов',/другом вузе/],
 ['где мой номер брони',/брон/],['есть wifi?',/бесплатный/]
 ]) assert.match(reply(q).text,expected,q)
})

test('two intents and parking follow up',()=>{
 const state={}
 const both=reply('Во сколько заезд и где оставить багаж?',state).text
 assert.match(both,/14:00/)
 assert.match(both,/первом этаже/)
 reply('парковка',state)
 assert.match(reply('а сколько стоит?',state).text,/парковки/)
})

test('date ranges, week and distinct requests',()=>{
 const state={}
 const result=reply('на двоих с 28 декабря 2099 по 3 января 2100',state)
 assert.equal(state.arrival,'2099-12-28')
 assert.equal(state.nights,6)
 assert.match(result.text.replace(/\s/g,''),/34200/)
 assert.match(reply('с 31 по 32 мая',state).text,/Проверьте/)
 assert.match(reply('на двоих на неделю с 5 февраля').text.replace(/\s/g,''),/19250/)
 assert.match(reply('2 номера').text,/нескольких/)
 assert.match(reply('парковка и вай фай').text,/Wi-Fi/)
 assert.match(reply('на двоих с 20 по 23 декабря').text,/3 ночи/)
})

import {calculate,season,rates} from '../assets/rates.mjs'
import {suggest} from '../assets/concierge.mjs'
test('rate sheet, borders and extra services',()=>{
 assert.equal(Object.values(rates).flatMap(r=>Object.values(r).flat()).length,99)
 for(const [date,id] of Object.entries({'01-10':2,'01-11':0,'02-28':0,'03-01':1,'04-30':1,'05-01':2,'10-15':2,'10-16':1,'11-15':1,'11-16':0,'12-23':0,'12-24':2}))assert.equal(season('2026-'+date),id)
 assert.equal(calculate({arrival:'2027-12-25',nights:3}).total,17100)
 assert.equal(calculate({arrival:'2026-12-23',nights:3}).total,14150)
 assert.equal(calculate({arrival:'2026-12-25',nights:3,parking:true,early:true,late:true,extra:'fold'}).total,31200)
 assert.equal(calculate({plan:'base',extra:'fold'}),null)
 assert.equal(calculate({plan:'federal',kind:'single',nights:2}).total,5000)
})
test('selected tariff and local hints',()=>{
 const s={}
 reply('Нас двое с 25 декабря по 28 декабря',s)
 assert.equal(s.nights,3)
 assert.match(reply('А для абитуриента?',s).text,/Западный филиал/)
 assert.match(reply('Да',s).text.replace(/\s/g,''),/8700/)
 assert.match(reply('А с парковкой?',s).text.replace(/\s/g,''),/9600/)
 assert.match(reply('Без парковки',s).text.replace(/\s/g,''),/8700/)
 const saved={...s}
 assert.match(suggest('парко',s).join(' '),/парков/i)
 assert.match(suggest('абитур',s).join(' '),/абитуриентов/)
 assert.match(suggest('завтракк',s).join(' '),/завтрак/)
 assert.deepEqual(suggest('123456',s),[])
 assert.deepEqual(s,saved)
})

test('standard no-show charge is limited to the first night',()=>{
 for(const q of ['Если не приеду?', 'Незаезд', 'Не смогу приехать'])assert.match(reply(q,{}).text,/При незаезде оплата за первые сутки не возвращается/)
})

test('reception and taxi directions',()=>{
 for(const q of ['Где купить цветы?', 'Соедини с человеком','Ты не понял меня','Администратор','Сколько стоит массаж?', 'Сколько стоит аренда велосипеда?','У вас есть аптека?'])assert.ok(reply(q,{}).links.includes('call'),q)
 for(const q of ['Яндекс Go','Хочу вызвать такси','из аэропорта до гостиницы','Как добраться от вокзала','Яндекс го до Артиллерийской 62','закажите машину'])assert.ok(reply(q,{}).links.includes('taxiTo'),q)
 for(const q of ['Такси от гостиницы','Трансфер в аэропорт','Как добраться до вокзала?','Такси из отеля'])assert.equal(reply(q,{}).links[0],'taxiFrom',q)
 const s={}
 assert.deepEqual(reply('Такси',s).links,['taxiTo'])
 assert.doesNotMatch(reply('Я в гостинице',{}).text,/вызвать такси/)
 assert.equal(reply('а обратно?',s).links[0],'taxiFrom')
 assert.equal(reply('а до гостиницы?',s).links[0],'taxiTo')
 assert.ok(!reply('Отменить такси',s).links.includes('taxiTo'))
})

test('unrelated words do not trigger dining or prices',()=>{
 for(const q of ['Сколько стоит аренда велосипеда?', 'Где площадь Победы?', 'Сколько стоит массаж?', 'Где купить цветы?']){
   const response=reply(q,{})
   assert.equal(response.links[0],'call',q)
   assert.match(response.text,/администратор/,q)
   assert.doesNotMatch(response.text,/Завтрак|₽/,q)
 }
 for(const q of ['Еда','Где пообедать?', 'Завтрак','Когда ужин?'])assert.match(reply(q,{}).text,/08:00/,q)
})

test('guest prices omit internal rate labels and use a daily parking charge',()=>{
 for(const q of ['Номера','Спортивная команда','Сезоны','Тариф для студента','Двухместный в высокий сезон','Нас двое с 23 по 26 декабря']){
   const r=reply(q,{})
   assert.doesNotMatch([r.text,...r.choices,...suggest('сезо',{})].join(' '),/сезон|высокий|низкий|средний/i)
 }
 for(const q of ['Парковка','Я на машине','Парковка и Wi-Fi']){
   const r=reply(q,{}).text
   assert.match(r,/300 ₽ в сутки/)
   assert.doesNotMatch(r,/за один автомобиль/)
 }
 const s={}
 assert.match(reply('Нас двое с 23 по 26 декабря',s).text.replace(/\s/g,''),/14150/)
 assert.match(reply('А с парковкой?',s).text.replace(/\s/g,''),/15050/)
})

test('approved worksheet: every published daily amount, by plan, room and bed',()=>{
 const approved={"standard":{"single":[2550,3250,4800],"double":[2750,3850,5700],"comfort":[3400,4700,7100],"bed":[1400,1950,2850],"fold":[1200,1700,2500]},"base":{"single":[3100,4000,5900],"double":[3400,4800,7000],"comfort":[4150,5800,8700],"bed":[1700,2400,3500]},"sport20":{"single":[2050,2600,3840],"double":[2200,3050,4560],"comfort":[2750,3750,5680],"bed":[1150,1550,2280],"fold":[950,1350,2000]},"sport30":{"single":[1800,2250,3350],"double":[1950,2700,4000],"comfort":[2400,3300,5000],"bed":[980,1350,2000],"fold":[850,1200,1750]},"delegation":{"single":[1800,2250,3350],"double":[1960,2700,4000],"comfort":[2400,3300,5000],"bed":[980,1350,2000],"fold":[850,1200,1750]},"academic":{"single":[1250,1650,2400],"double":[1400,1950,2900],"comfort":[1700,2350,3550],"bed":[700,980,1450],"fold":[600,850,1250]},"federal":{"single":[2500,2500,2500],"double":[5000,5000,5000],"comfort":[5000,5000,5000],"bed":[2500,2500,2500]}}
 assert.deepEqual(rates,approved)

 for(const [plan,items] of Object.entries(approved)){
   for(const [kind,values] of Object.entries(items)){
     for(const [i,arrival] of ['2099-02-05','2099-03-05','2099-07-05'].entries()){
       const bed=['fold','bed'].includes(kind)
       const bill=calculate({arrival,plan,kind:bed?'double':kind,extra:bed?kind:null})
       assert.equal(bed?bill.bed:bill.room,values[i])
     }
   }
 }
})
test('no wall of prices before the stay is known',()=>{
 for(const q of ['Студенты','Сотрудник РАНХиГС','Я абитуриент','Номера','Двухместный в феврале','Основной тариф','Делегация','Все тарифы']){
   const ans=reply(q,{})
   assert.ok(ans.text.length<125,q)
   assert.doesNotMatch(ans.text,/₽|января|июля|февраля/)
 }
 const s={}
 reply('Двухместный в июле',s)
 assert.deepEqual(reply('с 5 июля',s).fields,['nights'])
 assert.match(reply('3',s).text.replace(/\s/g,''),/5700₽×3=17100₽/)
 assert.deepEqual(reply('а в марте?',s).fields,['arrival'])
})
test('compare identical stays only and distinguish a higher price',()=>{
 const s={}
 const compact=q=>reply(q,s).text.replace(/\s/g,'')
 assert.match(compact('Я студент другого вуза с 5 по 8 июля'),/4800₽×3=14400₽.*2400₽×3=7200₽.*выгода—7200₽/)
 assert.match(compact('Основной тариф'),/Стандартныйдешевлена3300₽/)
 assert.doesNotMatch(compact('Стандартный тариф'),/выгода/)
 assert.deepEqual(reply('Нет моего варианта',s).links,['call'])
})

test('conditional prices are not standard booking links',()=>{
 for(const q of ['Я студент другого вуза','Спортивная команда','Мы делегация','ФОИВ','Работаю в РАНХиГС'])assert.ok(!reply(q,{}).links.includes('book'),q)
 assert.match(reply('Спортивная команда 12 человек',{}).text,/федерации/)
 assert.match(reply('Делегация 9 человек',{}).text,/не подходит/)
 assert.match(reply('Я студент РАНХиГС',{}).text,/администратор/i)
})

test('group size, dates, eligibility and booking handoff',()=>{
 const s={}
 const ask=q=>reply(q,s)
 assert.doesNotMatch(ask('20 человек').text,/₽/)
 assert.match(ask('Мы студенты').text,/качестве/)
 assert.match(ask('Едем как студенты').text,/вузах/)
 assert.match(ask('Другой вуз').text,/дату/)
 const students=ask('с 5 по 8 июля')
 assert.match(students.text.replace(/\s/g,''),/87000₽/)
 assert.deepEqual(students.links,['call'])
 assert.match(ask('По одному').text.replace(/\s/g,''),/144000₽/)
 assert.deepEqual(ask('Свободные места?').links,['call'])
 ask('Сначала')
 ask('23 человека с 5 по 8 июля')
 const ordinary=ask('Обычные туристы')
 assert.match(ordinary.text.replace(/\s/g,''),/202500₽/)
 assert.deepEqual(ordinary.links,['groupBook'])
 assert.deepEqual(reply('Двухместный с 5 июля на 2 ночи',{}).links,['book'])
 assert.deepEqual(confirmed('Один абитуриент с 5 июля на 2 ночи').links,['call'])
 assert.match(confirmed('20 абитуриентов с 23 по 26 декабря','Едем как абитуриенты').text.replace(/\s/g,''),/72000₽/)
 assert.match(confirmed('20 человек делегация на 3 ночи с 5 июля').text,/для делегаций/)
 assert.match(confirmed('20 студентов с 5 апреля на 3 ночи','Едем как студенты').text.replace(/\s/g,''),/58500₽/)
 assert.match(confirmed('20 спортсменов с 5 по 8 июля').text.replace(/\s/g,''),/4000₽×10×3=120000₽.*выгода—51000₽/)
})

test('a different group starts without previous dates or discounts',()=>{
 const s={}
 reply('20 студентов с 5 по 8 июля',s)
 reply('Теперь другая группа',s)
 assert.equal(s.plan,undefined)
 assert.equal(s.arrival,undefined)
 assert.equal(s.nights,undefined)
 assert.equal(s.count,undefined)
 assert.match(reply('Нас 25',s).text,/Кто едет/)
})

test('group formula shows the unit price, rooms and nights',()=>{
 const bill=confirmed('20 студентов с 5 по 8 июля','Едем как студенты').text.replace(/\s/g,'')
 assert.match(bill,/5700₽×10×3=171000₽/)
 assert.match(bill,/2900₽×10×3=87000₽/)
 assert.match(bill,/84000₽/)
 assert.match(confirmed('20 делегатов с 4 по 6 мая').text,/для делегаций/)
})

function confirmed(...phrases){
 const s={}
 for(const phrase of phrases){
   const answer=reply(phrase,s)
   assert.equal(answer.category,true,phrase)
   assert.doesNotMatch(answer.text,/₽/,phrase)
   assert.equal(s.plan,undefined)
 }
 assert.equal(s.question,'eligibility')
 return reply(s.role==='Студент'?'Другой вуз':'Да',s)
}
test('group role does not decide the purpose or grant eligibility',()=>{
 for(const start of ['20','Нас 20','20 студентов','Нас 20 студентов другого вуза с 5 по 8 июля','20 абитуриентов','Нас 20 сотрудников РАНХиГС']){
   const s={}
   const r=reply(start,s)
   for(const option of ['Делегация','Спортивная команда','Коллектив','Обычные туристы','Не уверен'])assert.ok(r.choices.includes(option),start)
   assert.equal(s.count,20)
   assert.equal(s.plan,undefined)
   assert.doesNotMatch(r.text,/₽/)
   assert.deepEqual(reply('Не уверен',s).links,['call'])
 }
 const first='20 студентов с 5 по 8 июля'
 for(const [button,label] of [['Делегация','для делегаций'],['Спортивная команда','для спортивных команд']]){
   const r=confirmed(first,button)
   assert.ok(r.text.includes(label))
   assert.doesNotMatch(r.text,/студент/i)
   assert.deepEqual(r.links,['call'])
 }
 assert.match(confirmed(first,'Коллектив','Рабочий коллектив','Сотрудники РАНХиГС').text,/для сотрудников/)
 assert.match(confirmed(first,'Федеральный тариф').text,/для командировок/)
})
test('uncertainty and mistakes lead to reception and retain the trip without a tariff',()=>{
 for(const correction of ['Нет','Не уверен','Неверная категория','Это не наш тариф','Нет, мы не делегация','Не та категория','Вы ошиблись','У нас смешанная группа']){
   const s={}
   reply('20 студентов с 5 по 8 июля',s)
   reply('Делегация',s)
   if(correction!=='Нет')reply('Да',s)
   const result=reply(correction,s)
   assert.deepEqual(result.links,['call'],correction)
   assert.equal(s.plan,undefined)
   assert.doesNotMatch(result.text,/₽/)
   assert.ok(reply('Выбрать категорию',s).choices.includes('Коллектив'))
   const ordinary=reply('Обычные туристы',s)
   assert.deepEqual(ordinary.links,['groupBook'])
   assert.match(ordinary.text.replace(/\s/g,''),/171000₽/)
 }
})
test('retain confirmed category for dates only, ask again if party changes',()=>{
 const s={}
 for(const q of ['20 студентов','5 июля на 3 ночи','Едем как студенты','Другой вуз'])reply(q,s)
 assert.match(reply('А на 4 ночи?',s).text,/для студентов/)
 assert.equal(reply('Теперь нас 25',s).category,true)
 assert.equal(s.plan,undefined)
 const a={}
 reply('20 человек',a)
 reply('Коллектив',a)
 assert.deepEqual(reply('Творческий коллектив',a).links,['call'])
})

import {greetingAt,arrivalNotice,lateHour} from '../assets/concierge.mjs'
import {menus} from '../assets/rates.mjs'
test('greetings and dates follow the Kaliningrad clock including midnight',()=>{
 for(const [time,word] of [['01:59','Здравствуйте'],['02:00','Доброе утро'],['03:59','Доброе утро'],['09:59','Доброе утро'],['10:00','Добрый день'],['14:59','Добрый день'],['15:00','Добрый вечер'],['16:00','Добрый вечер'],['20:59','Добрый вечер'],['21:00','Здравствуйте']]){
   const g=greetingAt(new Date('2026-12-19T'+time+':00Z'))
   assert.equal(g.greeting,word)
   assert.equal(g.day,'19 декабря')
 }
 assert.deepEqual(greetingAt(new Date('2026-12-31T22:00Z')),{date:'2027-01-01',day:'1 января',greeting:'Здравствуйте'})
})
test('late arrival reminder starts at 21:00 local and respects the selected arrival day',()=>{
 const at=t=>new Date('2026-12-19T'+t+':00Z')
 assert.equal(lateHour,21)
 assert.equal(arrivalNotice('2026-12-19','',at('18:59')),'')
 assert.match(arrivalNotice('2026-12-19','',at('19:00')),/Поздний заезд/)
 assert.equal(arrivalNotice('2026-12-20','',at('21:59')),'')
 assert.match(arrivalNotice('2026-12-19','',at('22:00')),/прошла/)
 assert.match(arrivalNotice('2026-12-20','',at('22:00')),/14:00/)
 const s={}
 const q=reply('Нас двое с 5 июля 2099 на 1 ночь, приедем в 21:00',s)
 assert.deepEqual(q.links,['book','call'])
 assert.match(q.text,/Поздний заезд/)
 assert.match(q.text.replace(/\s/g,''),/5700₽×1=5700₽/)
 assert.doesNotMatch(reply('С 6 июля 2099',s).text,/Поздний заезд/)
 assert.deepEqual(reply('Нас двое завтра на ночь в 20:59',{}).links,['book'])
})
test('tariff carousel offers applicant, student, employee, team, delegation, federal and taxi access',()=>{
 for(const label of menus.filter(x=>x!=='Для турагентств'))assert.ok(home.includes(label),label)
 assert.ok(home.slice(0,2).includes('Тариф для абитуриентов'))
 assert.ok(home.includes('Такси до гостиницы'))
 assert.ok(home.includes('Все тарифы'))
 for(const label of menus.filter(x=>x!=='Для турагентств')){
   const s={}
   const r=reply(label,s)
   assert.deepEqual(r.fields,['count'],label)
   const size=/спортивных|делегаций/.test(label)?'20 человек':'2 гостя'
   let next=reply(size,s)
   if(s.question==='eligibility')next=reply(s.role==='Студент'?'Другой вуз':'Да',s)
   assert.deepEqual(next.fields,['arrival','nights'],label)
   const rooms=reply('С 5 июля 2099 на три ночи',s)
   assert.equal(s.step,'roomType',label)
   assert.doesNotMatch(rooms.text,/₽/)
   const bill=reply(rooms.choices[0],s)
   assert.equal(bill.quote,true,label)
   assert.equal(s.count,parseInt(size),label)
   assert.deepEqual(bill.links,[label==='Стандартный тариф'?'book':'call'],label)
 }
})
test('applicant tariff asks for date and room, never extends a discount to accompanying parents',()=>{
 const s={}
 assert.match(reply('Тариф для абитуриентов',s).text,/Сколько абитуриентов/)
 assert.match(reply('2 абитуриента',s).text,/Западный филиал/)
 reply('Да',s)
 reply('С 19.12.2099',s)
 const room=reply('2 ночи',s)
 assert.ok(room.choices.includes('Двухместный'))
 assert.doesNotMatch(room.text,/₽/)
 const bill=reply('Двухместный',s)
 assert.match(bill.text.replace(/\s/g,''),/1400₽×2=2800₽.*2700₽/)
 assert.deepEqual(bill.links,['call'])
 reply('Сначала',s)
 reply('Тариф для абитуриентов',s)
 const mixed=reply('1 абитуриент с мамой',s)
 assert.deepEqual(mixed.links,['call'])
 assert.doesNotMatch(mixed.text,/₽/)
})
test('party limits lead to two actions, exact limits allow eligibility questions',()=>{
 for(const [tariff,min] of [['Тариф для делегаций',10]]){
   for(const count of [1,min-1,min]){
     const s={}
     reply(tariff,s)
     const r=reply(String(count),s)
     if(count===min){assert.equal(s.question,'eligibility');continue}
     assert.ok(r.fallback&&r.text.includes(String(min)))
     assert.deepEqual(r.links,[count===1?'book':'groupBook','call'])
     assert.equal(s.count,count)
     assert.equal(s.candidate,undefined)
   }
 }
})
test('room layout and quantified role maintain the selected tariff',()=>{
 for(const [label,size,room,code] of [['Тариф для спортивных команд','15 спортсменов','По двое','sport'],['Тариф для сотрудников','2 сотрудника','По одному','academic'],['Тариф для абитуриентов','3 абитуриента','Двухместный + одноместный','academic']]){
   const s={}
   for(const q of [label,size,'Да','С 10 января 2099 на три ночи'])reply(q,s)
   const bill=reply(room,s)
   assert.equal(s.count,parseInt(size))
   assert.equal(s.plan,code)
   assert.ok(bill.quote)
   assert.match(bill.detail,/Одноместный/)
 }
})

test('university choice never grants other universities’ prices to RANEPA students',()=>{
 for(const steps of [['Я студент РАНХиГС'],['Я студентка','РАНХиГС'],['Тариф для студентов','2','РАНХиГС'],['Нас 20 студентов РАНХиГС'],['Я учусь в Президентской академии']]){
   const s={}
   for(const q of steps)reply(q,s)
   assert.ok(s.studentReferral,steps.join(', '))
   for(const q of ['С 5 июля 2099 на три ночи','Сколько стоит?']){
     const answer=reply(q,s)
     assert.deepEqual(answer.links,['call'])
     assert.doesNotMatch(answer.text,/₽/)
   }
 }
 const s={}
 const question=reply('Я студент',s)
 for(const label of ['РАНХиГС','Другой вуз'])assert.ok(question.choices.includes(label))
 assert.equal(reply('Да',s).category,true)
 assert.equal(s.plan,undefined)
 reply('Другой вуз',s)
 const bill=reply('с 5 июля 2099 на 3 ночи',s)
 assert.match(bill.text.replace(/\s/g,''),/Тарифдлястудентов.*2400₽×3=7200₽/)
 assert.deepEqual(bill.links,['call'])
})
test('each guest sees only their own academic role and relevant terms',()=>{
 for(const [role,other] of [['студентов',/абитуриент|сотрудник|полная ставка/i],['сотрудников',/студент|абитуриент/i],['абитуриентов',/студент|сотрудник/i]]){
   const s={}
   for(const q of ['Тариф для '+role,'1',role==='студентов'?'Другой вуз':'Да','с 5 июля 2099 на две ночи'])reply(q,s)
   const bill=reply('Одноместный',s)
   assert.ok(bill.text.includes('Тариф для '+role))
   assert.doesNotMatch(bill.text+bill.detail,other)
   assert.deepEqual(bill.links,['call'])
 }
})
test('team quote shows one approved price and never displays internal tariff codes',()=>{
 const s={}
 for(const q of ['Тариф для спортивных команд','20','Да','с 5 июля 2099 на три ночи'])reply(q,s)
 const bill=reply('По двое',s)
 assert.deepEqual(bill.links,['call'])
 assert.match(bill.text.replace(/\s/g,''),/4000₽×10×3=120000₽/)
 assert.match(bill.detail.replace(/\s/g,''),/10×4000₽×3=120000₽/)
 const labels=[...home,...menus,...bill.choices,bill.detail,bill.text,...['спорт','команд','студ','сотр'].flatMap(q=>suggest(q))]
 assert.doesNotMatch(labels.join(' '),/спортивный[- ]?(20|30)|командировочный[- ]федеральный|федеральный тариф|основной тариф/i)
})

test('academy affiliation alone does not determine the purpose of travel',()=>{
 for(const q of ['Я из РАНХиГС','Я от РАНХиГС','Мы из Президентской академии']){
   const s={}
   const options=reply(q,s)
   assert.ok(options.choices.includes('Я студент РАНХиГС'))
   assert.deepEqual(reply('Я студент РАНХиГС',s).links,['call'])
 }
 for(const q of ['Я сотрудница РАНХиГС','Я сотрудник РАНХиГС','Я сотрудница']){
   const s={}
   assert.match(reply(q,s).text,/полную ставку/)
   assert.equal(s.role,'Сотрудник')
   assert.equal(s.count,1)
 }
})

test('ordinary business trips stay on the standard tariff',()=>{
 const s={}
 reply('Тариф для командировок',s)
 assert.ok(reply('1',s).choices.includes('Обычная командировка'))
 reply('Обычная командировка',s)
 reply('с 5 июля 2099 на три ночи',s)
 const bill=reply('Одноместный',s)
 assert.deepEqual(bill.links,['book'])
 assert.doesNotMatch(bill.text,/для командировок/)
 assert.match(reply('Тариф для спорт команд',{}).text,/в команде/)
})

test('team price changes at exactly 15 people, including after edits in either direction',()=>{
 const s={}
 reply('Тариф для спортивных команд',s)
 for(const [count,total,savings] of [[14,63840,15960],[15,62700,26700],[16,64000,27200],[12,54720,13680]]){
   if(count===15)assert.match(reply('Изменить число гостей',s).text,/в команде/)
   const check=reply(count<16&&count!==12?String(count):'Теперь нас '+count,s)
   assert.match(check.text,/федерации/)
   reply('Да',s)
   if(count===14)reply('С 5 июля 2099 на две ночи',s)
   const bill=reply('По двое',s)
   assert.equal(s.count,count)
   const compact=bill.text.replace(/\s/g,'')
   assert.ok(compact.includes('='+total+'₽Вашавыгода—'+savings+'₽'),compact)
   assert.doesNotMatch(bill.text+bill.detail,/от 15|от [0-9].* до [0-9]|спортивный[- ]?[23]0/i)
   assert.deepEqual(bill.links,['call'])
   if(count===15)assert.match(bill.detail.replace(/\s/g,''),/7×4000₽×2=56000₽.*1×3350₽×2=6700₽/)
 }
})
test('all room prices, extra beds and dates use actual team size, independent of room count',()=>{
 assert.equal(calculate({plan:'sport',kind:'double'}),null)
 for(const count of [3,8,14,15,16,23,30]){
   for(const kind of ['single','double','comfort']){
     for(const extra of kind==='double'?[undefined,'bed','fold']:[undefined]){
       for(const arrival of ['2099-01-10','2099-02-28','2099-04-30','2099-10-15','2099-11-15','2099-12-23']){
         const stay={arrival,kind,extra,nights:3,count}
         assert.deepEqual(calculate({...stay,plan:'sport'}),calculate({...stay,plan:count<15?'sport20':'sport30'}))
       }
     }
   }
 }
 const small=confirmed('Спортивная команда 14 человек с 23 по 25 декабря')
 assert.match(small.text.replace(/\s/g,''),/2200₽×7×1\+4560₽×7×1=47320₽/)
 const large=confirmed('15 спортсменов с 23 по 25 декабря')
 assert.match(large.text.replace(/\s/g,''),/15450₽×1\+31350₽×1=46800₽/)
})

test('New Year 2026/27 follows the public booking offer only for eligible stays',()=>{
 for(const [arrival,nights,total] of [['2026-12-24',1,3900],['2026-12-25',3,11700],['2026-12-24',18,70200],['2027-01-10',1,3900],['2027-01-10',2,8500],['2027-01-11',1,2800]]){
   assert.equal(calculate({arrival,nights}).total,total)
 }
 assert.equal(calculate({arrival:'2026-12-27',kind:'single'}).total,3250)
 assert.equal(calculate({arrival:'2026-12-27',kind:'comfort'}).total,4700)
})
