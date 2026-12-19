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
 ['где оставить багаж?',/первом этаже/],['где заказать такси',/вызвать такси/],
 ['сколько стоит завтрак',/08:00/],['как отменить бронирование номера',/предоплату/],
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
 assert.match(result.text.replace(/\s/g,''),/16500/)
 assert.match(reply('с 31 по 32 мая',state).text,/Проверьте/)
 assert.match(reply('на двоих на неделю').text.replace(/\s/g,''),/19250/)
 assert.match(reply('2 номера').text,/нескольких/)
 assert.match(reply('парковка и вай фай').text,/Wi-Fi/)
 assert.match(reply('с 20 по 23 декабря').text,/3 ночи/)
})
