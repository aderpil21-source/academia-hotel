// Тарифы. Суммы с НДС за сутки, сезоны от низкого до высокого.
export const rates = {
  standard: {"single":[2550,3250,4800],"double":[2750,3850,5700],"comfort":[3400,4700,7100],"bed":[1400,1950,2850],"fold":[1200,1700,2500]},
  base: {"single":[3100,4000,5900],"double":[3400,4800,7000],"comfort":[4150,5800,8700],"bed":[1700,2400,3500]},
  sport20: {"single":[2050,2600,3840],"double":[2200,3050,4560],"comfort":[2750,3750,5680],"bed":[1150,1550,2280],"fold":[950,1350,2000]},
  sport30: {"single":[1800,2250,3350],"double":[1950,2700,4000],"comfort":[2400,3300,5000],"bed":[980,1350,2000],"fold":[850,1200,1750]},
  delegation: {"single":[1800,2250,3350],"double":[1960,2700,4000],"comfort":[2400,3300,5000],"bed":[980,1350,2000],"fold":[850,1200,1750]},
  academic: {"single":[1250,1650,2400],"double":[1400,1950,2900],"comfort":[1700,2350,3550],"bed":[700,980,1450],"fold":[600,850,1250]},
  federal: {"single":[2500,2500,2500],"double":[5000,5000,5000],"comfort":[5000,5000,5000],"bed":[2500,2500,2500]},
}

export const names={standard:'Стандартный',base:'Основной',sport20:'Спортивный-20',sport30:'Спортивный-30',delegation:'Делегация',academic:'Сотрудник, абитуриент, студент другого вуза',federal:'Командировочный-федеральный'}
export const menus=['Стандартный тариф','Основной тариф','Спортивный-20','Спортивный-30','Делегация','Сотрудники, абитуриенты, студенты','Федеральный тариф','Агентство']
const sport='Для команд от 15 человек по обращению органа власти или спортивной федерации. Выбор между двумя спортивными тарифами подтвердит гостиница.'
const rules={
 standard:'',base:'Для каналов бронирования. Условия размещения уточните у гостиницы.',
 sport20:sport,sport30:sport,
 delegation:'От 10 человек. Для делегаций РАНХиГС и иных делегаций по обращению органов власти.',
 academic:'Для абитуриентов Западного филиала РАНХиГС, студентов других вузов и сотрудников Западного филиала на полной ставке без постоянного места жительства в Калининградской области.',
 federal:'Для сотрудников федеральных органов исполнительной власти в служебной командировке в Калининградской области. Нужна заявка этого органа.'
}
export const money=n=>n.toLocaleString('ru-RU')+' ₽'
export function season(iso){
 const md=iso.slice(5,10)
 if(md>='12-24'||md<='01-10'||(md>='05-01'&&md<='10-15'))return 2
 return md<'03-01'||md>='11-16'?0:1
}
const labels=['низкий','средний','высокий']
const categories={single:'одноместный стандарт',double:'двухместный стандарт',comfort:'повышенный комфорт'}
export function calculate({arrival,nights=1,plan='standard',kind='double',extra,parking,early,late,seasonId}){
 const row=rates[plan]
 if(!row?.[kind]||!Number.isInteger(nights)||nights<1||nights>366)return null
 if(extra&&(kind!=='double'||!row[extra]))return null
 const counts=[0,0,0]
 const date=arrival?new Date(arrival+'T00:00:00Z'):null

 for(let i=0;i<nights;i++){
   const day=date?.toISOString().slice(0,10)

   counts[day?season(day):seasonId??0]++
   if(date)date.setUTCDate(date.getUTCDate()+1)
 }
 const sum=prices=>prices.reduce((s,p,i)=>s+p*counts[i],0)
 const room=sum(row[kind]),bed=extra?sum(row[extra]):0,car=parking?300*nights:0
 const half=early||late?new Set(counts.flatMap((n,i)=>n?[row[kind][i]]:[])):new Set()
 const fee=half.size===1?[...half][0]/2:0
 return {room,bed,car,counts,fee,uncertain:half.size>1,total:room+bed+car+fee*(Number(!!early)+Number(!!late))}
}
export function identify(q,state){
 if(/спортив|спорткоманд|спортсмен|спорт (20|30)/.test(q)||state.topic==='sport'&&/^(20|30)$/.test(q))
   return /(?:спорт[а-я]* |^|тариф )30(?:\D|$)/.test(q)?'sport30':/(?:спорт[а-я]* |^|тариф )20(?:\D|$)/.test(q)?'sport20':'sport'
 if(/делегац/.test(q))return 'delegation'
 if(/федерал|фоив/.test(q))return 'federal'
 if(/абитур|студен[тч]|учебный тариф|сотрудник.*(?:ранх|академ|филиал)/.test(q))return 'academic'
 if(/основн(?:ой|ому|ого|ым)|канал.*бронир/.test(q))return 'base'
 if(/стандартн(?:ый|ому|ого|ым|ая)|обычный тариф|без скид/.test(q))return 'standard'
}
export function tariffInfo(q,state,say){
 if(/турагент|туроператор|агентств|агентск/.test(q))
   return say('При агентском договоре вознаграждение зависит от выручки с начала года. От 1 млн ₽ — 5%, от 1,5 млн ₽ — 10%, от 3 млн ₽ — 15%. Эти проценты не уменьшают цену для гостя.', ['mail'],['Все тарифы'])
 if(/когда.*сезон|границы сезон|какие сезоны|^сезоны$/.test(q))
   return say('Высокий сезон — 24 декабря – 10 января и 1 мая – 15 октября.\nСредний — март и апрель, 16 октября – 15 ноября.\nНизкий — 11 января – конец февраля и 16 ноября – 23 декабря. Плату считаю за каждую ночь до дня выезда.',[],['Все тарифы','Номера'])
 if(/все тариф|какие.*тариф|^тарифы[? ]*$|спецтарифы|сравнить тариф/.test(q))
   return say('Выберите тариф. Я покажу стоимость за один номер и условия. Специальные тарифы нужно согласовать со стойкой.', ['special'],menus,'plans')
 const plan=identify(q,state)
 if(plan==='sport'){
   const size=q.match(/(\d+) (?:чел|гост|спортсмен|участник)/)
   const short=size&&Number(size[1])<15
   return say((short?'Указанная команда меньше 15 человек. ':'')+sport+'\nЗа двухместный стандарт в низкий, средний и высокий сезон\n• Спортивный-20 — 2 200 / 3 050 / 4 560 ₽\n• Спортивный-30 — 1 950 / 2 700 / 4 000 ₽',['request'],['Спортивный-20','Спортивный-30','Стандартный тариф'],'sport')
 }
 if(plan){
   const size=q.match(/(\d+) (?:чел|гост|спортсмен|участник)/)
   const min=plan==='delegation'?10:plan.startsWith('sport')?15:0
   if(size&&Number(size[1])<min)return say('Для этой группы тариф не подходит. '+rules[plan],['request'],['Стандартный тариф','Все тарифы'])
   state.plan=plan
 }
 if(/низк[а-я]* сезон|высок[а-я]* сезон|средн[а-я]* сезон/.test(q)){
   state.seasonId=/высок/.test(q)?2:/средн/.test(q)?1:0
   delete state.arrival
 }
 return null
}
export function priceText(state){
 const {plan='standard',nights=1,kind,arrival,seasonId}=state
 const unknown=!arrival&&seasonId==null
 const extra=state.extra||(state.count===3?'bed':null)
 const row=rates[plan]
 if(extra&&!row[extra])return 'Для этого тарифа не указана цена раскладной кровати. Можно уточнить вариант с обычной дополнительной кроватью.'
 const units=({one:'ночь',few:'ночи'}[new Intl.PluralRules('ru').select(nights)]||'ночей')
 const lines=['«'+names[plan]+'» · '+nights+' '+units+' · без питания']
 if(plan!=='standard')lines.push('Специальные условия. '+rules[plan])
 if(unknown&&!kind&&!state.nights&&!state.parking&&!state.early&&!state.late&&!extra){
   const titles={...categories,bed:'дополнительная кровать',fold:'раскладная кровать'}
   lines.push('За сутки по сезонам (низкий / средний / высокий)',...Object.entries(row).map(([k,a])=>'• '+titles[k]+' — '+a.map(n=>n.toLocaleString('ru-RU')).join(' / ')+' ₽'),'Дополнительное место доступно по запросу в двухместном стандарте. Укажите даты для расчёта.')
   return lines.join('\n')
 }
 if(arrival)lines.push('Заезд '+arrival.split('-').reverse().join('.'))
 const list=kind?[kind]:Object.keys(categories)

 for(const key of list){
   const bill=calculate({...state,kind:key,extra})
   if(!bill)return 'Для дополнительного места выберите двухместный стандарт. Для длительного проживания свяжитесь со стойкой.'

   const prefix=kind?'':'• '
   lines.push(prefix+categories[key]+' — '+(unknown?'от ':'')+money(bill.total))
   if(kind){
     if(!unknown)lines.push(bill.counts.flatMap((n,i)=>n?[labels[i]+' сезон · '+n+' × '+money(row[key][i])]:[]).join('\n'))
     if(extra)lines.push('Включена доплата за '+(extra==='fold'?'раскладную':'дополнительную')+' кровать · '+money(bill.bed)+'. Место по запросу.')
     if(bill.car)lines.push('Включена парковка · '+money(bill.car)+' за '+nights+' сут.')
     if(bill.fee)lines.push('Включено по '+money(bill.fee)+' за '+[state.early?'ранний заезд':'',state.late?'поздний выезд':''].filter(Boolean).join(' и ')+'. По согласованию.')
     if(bill.uncertain)lines.push('Заезд или выезд вне обычного времени в сумму не включён. При смене сезона базу для доплаты 50% уточнит стойка.')
   }
 }
 if(!kind&&(state.early||state.late||state.parking))lines.push('Выберите категорию для детализации доплат.')
 if(unknown)lines.push('Показан минимум. Укажите даты, например «с 23 по 26 декабря».')

 if(plan!=='standard'||extra||state.early||state.late)lines.push('Условия и наличие подтвердит администратор.')
 else lines.push('Ориентировочная сумма. Итоговую цену номера покажет форма бронирования.')
 return lines.join('\n')
}
