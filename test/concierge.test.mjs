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
test('follow up quotes and reset',()=>{
 const state={}
 const talk=q=>reply(q,state).text.replace(/\s/g,' ')
 assert.match(talk('Нас двое на три ночи'),/8 250/)
 assert.match(talk('А повышенный комфорт?'),/10 200/)
 assert.match(talk('на 5 ночей'),/17 000/)
 talk('Сначала')
 talk('Номера')
 talk('2')
 assert.match(talk('3'),/8 250/)
 assert.match(talk('нас трое'),/доплат/)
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
 ['где можно распечатать документы',/Печать/],['цена для студентов',/Специальные/],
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
 assert.match(reply('на двоих на неделю').text.replace(/\s/g,''),/19250/)
 assert.match(reply('2 номера').text,/нескольких/)
 assert.match(reply('парковка и вай фай').text,/Wi-Fi/)
 assert.match(reply('с 20 по 23 декабря').text,/3 ночи/)
})

import {calculate,season,rates} from '../assets/rates.mjs'
import {suggest} from '../assets/concierge.mjs'
test('rate sheet, borders and extra services',()=>{
 assert.equal(Object.values(rates).flatMap(r=>Object.values(r).flat()).length,99)
 for(const [date,id] of Object.entries({'01-10':2,'01-11':0,'02-28':0,'03-01':1,'04-30':1,'05-01':2,'10-15':2,'10-16':1,'11-15':1,'11-16':0,'12-23':0,'12-24':2}))assert.equal(season('2026-'+date),id)
 assert.equal(calculate({arrival:'2026-12-25',nights:3}).total,17100)
 assert.equal(calculate({arrival:'2026-12-23',nights:3}).total,14150)
 assert.equal(calculate({arrival:'2026-12-25',nights:3,parking:true,early:true,late:true,extra:'fold'}).total,31200)
 assert.equal(calculate({plan:'base',extra:'fold'}),null)
 assert.equal(calculate({plan:'federal',kind:'single',nights:2}).total,5000)
})
test('selected tariff and local hints',()=>{
 const s={}
 reply('Нас двое с 25 декабря по 28 декабря',s)
 assert.equal(s.nights,3)
 assert.match(reply('А для абитуриента?',s).text.replace(/\s/g,''),/8700/)
 assert.match(reply('А с парковкой?',s).text.replace(/\s/g,''),/9600/)
 assert.match(reply('Без парковки',s).text.replace(/\s/g,''),/8700/)
 const saved={...s}
 assert.match(suggest('парко',s).join(' '),/парков/i)
 assert.match(suggest('абитур',s).join(' '),/абитуриента/)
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
 const prompts={standard:'Стандартный тариф',base:'Основной тариф',sport20:'Спортивный-20',sport30:'Спортивный-30',delegation:'Делегация',academic:'Абитуриент РАНХиГС',federal:'Федеральный тариф'}
 for(const [plan,items] of Object.entries(approved)){
   for(const [i,month] of ['феврале','марте','июле'].entries()){
     const answer=reply(prompts[plan]+' в '+month,{}).text.replace(/\s/g,'')
     assert.deepEqual([...answer.matchAll(/(\d+)₽/g)].map(m=>Number(m[1])),Object.values(items).map(a=>a[i]),plan+' '+month)
   }
 }
})
test('month changes must not use an unrelated minimum',()=>{
 const s={}
 const price=q=>reply(q,s).text.replace(/\s/g,'')
 assert.match(price('двухместный в июле'),/5700₽/)
 assert.doesNotMatch(price('а летом?'),/2750₽/)
 assert.match(price('а в январе?'),/5700₽.*2750₽/)
 assert.match(price('а в октябре?'),/5700₽.*3850₽/)
 assert.match(price('а в ноябре?'),/3850₽.*2750₽/)
 assert.match(price('а в декабре?'),/2750₽.*5700₽/)
 assert.match(price('с 23 по 26 декабря'),/14150₽/)
 assert.match(price('а в марте?'),/11550₽/)
})

test('only explicit comparison shows seven prices, follow-ups keep dates and room',()=>{
 const s={}
 const quote=q=>[...reply(q,s).text.replace(/\s/g,'').matchAll(/(\d+)₽/g)].map(m=>Number(m[1]))
 assert.deepEqual(quote('Двухместный в феврале'),[2750])
 assert.deepEqual(quote('Еду поступать'),[1400])
 assert.deepEqual(quote('Сравни тарифы'),[2750,3400,2200,1950,1960,1400,5000])
 assert.deepEqual(quote('В июле на соревнования'),[4560,4000])
 assert.deepEqual(quote('30'),[4000])
 assert.deepEqual(quote('Основной тариф'),[7000])
 assert.deepEqual(quote('Двухместный стандарт'),[7000])
 assert.deepEqual(quote('Все тарифы'),[5700,7000,4560,4000,4000,2900,5000])
 assert.deepEqual(quote('Я подаю документы в РАНХиГС'),[2900])
 assert.deepEqual(quote('Стандартный тариф'),[5700])
})
test('conditional prices are not standard booking links',()=>{
 for(const q of ['Я студент другого вуза','Спортивная команда','Мы делегация','ФОИВ','Работаю в РАНХиГС'])assert.ok(!reply(q,{}).links.includes('book'),q)
 assert.match(reply('Спортивная команда 12 человек',{}).text,/не подходит/)
 assert.match(reply('Делегация 9 человек',{}).text,/не подходит/)
 assert.match(reply('Я студент РАНХиГС',{}).text,/уточните/)
})

test('group size, dates, eligibility and booking handoff',()=>{
 const s={}
 const ask=q=>reply(q,s)
 assert.doesNotMatch(ask('20 человек').text,/₽/)
 assert.match(ask('Мы студенты').text,/даты/)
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
 assert.deepEqual(reply('Двухместный в июле',{}).links,['book'])
 assert.deepEqual(reply('Один абитуриент в июле',{}).links,['call'])
 assert.match(reply('20 абитуриентов с 23 по 26 декабря',{}).text.replace(/\s/g,''),/72000₽/)
 assert.match(reply('20 человек делегация на 3 ночи в июле',{}).text,/Июль/)
 assert.match(reply('20 студентов в апреле на 3 ночи',{}).text.replace(/\s/g,''),/58500₽/)
 assert.match(reply('20 спортсменов с 5 по 8 июля',{}).text.replace(/\s/g,''),/136800₽.*120000₽/)
})
