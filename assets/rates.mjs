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

export const names={standard:'Стандартный',base:'Основной',sport20:'Спортивный-20',sport30:'Спортивный-30',delegation:'Делегация',academic:'Сотрудник РАНХиГС, абитуриент РАНХиГС, студент другого вуза',federal:'Командировочный-федеральный'}
export const menus=['Стандартный тариф','Основной тариф','Спортивный-20','Спортивный-30','Делегация','Сотрудники, абитуриенты, студенты','Федеральный тариф','Агентство']
const sport='Для команд от 15 человек по обращению органа власти или спортивной федерации. Выбор между двумя спортивными тарифами подтвердит гостиница.'
export const rules={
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
const periods=[
 ['11 января – конец февраля · 16 ноября – 23 декабря',0],
 ['1 марта – 30 апреля · 16 октября – 15 ноября',1],
 ['1 мая – 15 октября · 24 декабря – 10 января',2]
]
const monthly=[
 [['1–10 января',2],['11–31 января',0]], [['Февраль',0]], [['Март',1]], [['Апрель',1]],
 [['Май',2]], [['Июнь',2]], [['Июль',2]], [['Август',2]], [['Сентябрь',2]],
 [['1–15 октября',2],['16–31 октября',1]], [['1–15 ноября',1],['16–30 ноября',0]],
 [['1–23 декабря',0],['24–31 декабря',2]], [['Июнь – август',2]]
]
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
 if(/обычн[а-я]* (?:турист|групп|гост|командиров)|^обычн(?:ая|ые|ый)$|просто турист|^туристы|^стандарт$|^стандартный(?: |$)|не (?:студент|абитуриент|сотрудник)|без льгот/.test(q))return 'standard'
 if(/спортив|спорткоманд|спортсмен|на сборы|на соревнован|футбольн.*команд|хоккейн.*команд|спорт ?(20|30)/.test(q)||state.topic==='sport'&&/^(20|30)$/.test(q)){
   const code=q.match(/(?:спортивный|спортивному|спортивного|спорт|тариф) ?(20|30)(?!\d| (?:чел|гост|спортсмен|участник))/)
   return code?'sport'+code[1]:/^(20|30)$/.test(q)?'sport'+q:'sport'
 }
 if(/делегац/.test(q))return 'delegation'
 if(/федерал|фоив/.test(q))return 'federal'
 if(/абитур|студен[тч]|поступать|на поступление|под(?:а[втю]|аю|ал|ать).*документ.*(?:ранх|академ)|работаю.*(?:ранх|академ|филиал)|учебный тариф|сотрудник.*(?:ранх|академ|филиал)|ранх.*сотрудник/.test(q))return 'academic'
 if(/основн(?:ой|ому|ого|ым)|канал.*бронир|через (?:агрегатор|островок|яндекс путешеств)/.test(q))return 'base'
 if(/стандартн(?:ый|ому|ого|ым|ая) тариф|тариф стандартн|^стандартный$|обычный тариф|без скид|обычный гость|я турист/.test(q))return 'standard'
}
export function tariffInfo(q,state,say){
 if(/турагент|туроператор|агентств|агентск/.test(q))
   return say('При агентском договоре вознаграждение зависит от выручки с начала года. От 1 млн ₽ — 5%, от 1,5 млн ₽ — 10%, от 3 млн ₽ — 15%. Эти проценты не уменьшают цену для гостя.', ['mail'],['Все тарифы'])
 if(/когда.*сезон|границы сезон|какие сезоны|^сезоны$/.test(q))
   return say('Стоимость зависит от дат проживания. Укажите даты заезда и выезда, и я рассчитаю сумму за все ночи.',[],['Все тарифы','Номера'])
 const plan=identify(q,state)
 if(!plan&&/все тариф|какие.*тариф|^тарифы[? ]*$|сравни(?:ть)? (?:все )?тариф/.test(q)){
   delete state.plan
   state.compare=true
   return null
 }
 if(plan){
   const size=q.match(/(\d+) (?:чел|гост|спортсмен|участник)/)||q.match(/(?:нас|команда из|делегация из) (\d+)/)
   const min=plan==='delegation'?10:plan.startsWith('sport')?15:0
   if(size&&Number(size[1])<min){
     delete state.plan
     return say('Для этой группы тариф не подходит. '+(rules[plan]||sport),['call','request'],['Стандартный тариф','Все тарифы'])
   }
   state.plan=plan
 }
 if(/низк[а-я]* сезон|высок[а-я]* сезон|средн[а-я]* сезон/.test(q)){
   state.seasonId=/высок/.test(q)?2:/средн/.test(q)?1:0
   delete state.arrival;delete state.month
 }
 return null
}
function comparePrices(state){
 const {arrival,month,kind,nights=1,seasonId}=state
 const teams=state.plan==='sport'
 const plans=teams?['sport20','sport30']:Object.keys(rates)
 const extra=state.extra||(state.count===3?'bed':null)
 const rooms=kind?[kind]:Object.keys(categories)
 const duration=nights===1?'за сутки':'за '+nights+' '+({one:'ночь',few:'ночи'}[new Intl.PluralRules('ru').select(nights)]||'ночей')
 const lines=[(teams?'Спортивные тарифы':'Все тарифы')+' · стоимость номера '+duration,kind?categories[kind]:'По порядку: одноместный стандарт / двухместный стандарт / повышенный комфорт']
 const spans=arrival?[[arrival.split('-').reverse().join('.'),null]]:seasonId!=null?[['',seasonId]]:month?monthly[month-1]:periods
 if(extra)lines.push('Включена доплата за '+(extra==='fold'?'раскладную':'дополнительную')+' кровать.')
 if(state.parking)lines.push('Включена парковка · 300 ₽ в сутки.')
 if(!arrival&&nights>1)lines.push('Расчёт для ночей в одном периоде. Для точной суммы укажите даты.')
 let uncertain=false
 for(const [label,id] of spans){
   if(label)lines.push('\n'+(arrival?'Заезд ':'')+label)
   for(const plan of plans){
     const amounts=rooms.map(key=>{
       const bill=calculate({...state,plan,kind:key,extra,seasonId:id})
       if(!bill)return 'нет цены для этого места'
       if(bill.uncertain)uncertain=true
       return money(bill.total)
     })
     lines.push('• '+names[plan]+' — '+amounts.join(' / '))
   }
 }
 if(uncertain)lines.push('Доплата за ранний заезд или поздний выезд не включена. Уточните сумму на стойке.')
 else if(state.early||state.late)lines.push('Включена доплата за '+[state.early?'ранний заезд':'',state.late?'поздний выезд':''].filter(Boolean).join(' и ')+'.')
 if(teams)lines.push(sport,'Наличие номеров уточните у администратора.')
 else lines.push('\nОнлайн-бронирование — «Стандартный». «Основной» — для каналов бронирования. Спортивные команды — от 15 человек, делегации — от 10. Федеральный тариф — для сотрудников федеральных органов исполнительной власти в командировке по заявке. Специальные условия подтвердит администратор. Выберите тариф для подробностей.')
 return lines.join('\n')
}
export function priceText(state){
 if(state.compare||state.plan==='sport')return comparePrices(state)
 const {plan='standard',nights=1,kind,arrival,seasonId}=state
 const unknown=!arrival&&seasonId==null
 const extra=state.extra||(state.count===3?'bed':null)
 const row=rates[plan]
 if(extra&&!row[extra])return 'Для этого тарифа не указана цена раскладной кровати. Можно уточнить вариант с обычной дополнительной кроватью.'
 const units=({one:'ночь',few:'ночи'}[new Intl.PluralRules('ru').select(nights)]||'ночей')
 const lines=['«'+names[plan]+'» · '+nights+' '+units+' · без питания']
 if(plan!=='standard')lines.push('Специальные условия. '+rules[plan])
 if(unknown){
   const spans=state.month?monthly[state.month-1]:periods
   const titles={...categories,bed:'дополнительная кровать',fold:'раскладная кровать'}
   const keys=kind?[kind]:Object.keys(categories)
   if(!kind&&!state.nights&&!state.parking&&!state.early&&!state.late)keys.push(...Object.keys(row).filter(k=>!categories[k]))
   for(const [label,id] of spans){
     lines.push('\n'+label)
     for(const key of keys){
       if(!categories[key]){lines.push('• '+titles[key]+' — '+money(row[key][id])+' за сутки');continue}
       const bill=calculate({...state,kind:key,extra,seasonId:id})
       if(!bill)return 'Для дополнительного места выберите двухместный стандарт.'
       lines.push('• '+titles[key]+' — '+money(bill.total)+(nights>1?' за '+nights+' '+units:' за сутки'))
       if(nights>1||extra||bill.car||bill.fee)lines.push('Номер · '+money(row[key][id])+' в сутки')
       if(extra)lines.push('Включена доплата за '+(extra==='fold'?'раскладную':'дополнительную')+' кровать · '+money(row[extra][id])+' в сутки')
       if(bill.fee)lines.push('Доплата за '+[state.early?'ранний заезд':'',state.late?'поздний выезд':''].filter(Boolean).join(' и ')+' · по '+money(bill.fee))
     }
   }
   if(state.parking)lines.push('Включена парковка · 300 ₽ в сутки.')
   if(nights>1)lines.push('Суммы указаны для поездки в пределах одного периода. Укажите даты, чтобы рассчитать каждую ночь.')
   else lines.push('Укажите даты заезда и выезда для расчёта.')
   if(plan!=='standard')lines.push('Позвоните администратору, чтобы уточнить наличие номеров и условия.')
   return lines.join('\n')
 }
 if(arrival)lines.push('Заезд '+arrival.split('-').reverse().join('.'))
 const list=kind?[kind]:Object.keys(categories)

 for(const key of list){
   const bill=calculate({...state,kind:key,extra})
   if(!bill)return 'Для дополнительного места выберите двухместный стандарт. Для длительного проживания свяжитесь со стойкой.'

   const prefix=kind?'':'• '
   lines.push(prefix+categories[key]+' — '+money(bill.total))
   if(kind){
     lines.push(bill.counts.flatMap((n,i)=>n?[n+' × '+money(row[key][i])]:[]).join('\n'))
     if(extra)lines.push('Включена доплата за '+(extra==='fold'?'раскладную':'дополнительную')+' кровать · '+money(bill.bed)+'. Место по запросу.')
     if(bill.car)lines.push('Включена парковка · '+money(bill.car)+' (300 ₽ в сутки).')
     if(bill.fee)lines.push('Включено по '+money(bill.fee)+' за '+[state.early?'ранний заезд':'',state.late?'поздний выезд':''].filter(Boolean).join(' и ')+'. По согласованию.')
     if(bill.uncertain)lines.push('Заезд или выезд вне обычного времени в сумму не включён. Размер доплаты уточнит администратор.')
   }
 }
 if(!kind&&(state.early||state.late||state.parking))lines.push('Выберите категорию для детализации доплат.')

 if(plan!=='standard')lines.push('Позвоните администратору, чтобы уточнить наличие номеров и условия.')
 else lines.push('Ориентировочная сумма. Итоговую цену номера покажет форма бронирования.')
 return lines.join('\n')
}

export function groupPrice({group,arrival,month,nights,plan,layout}){
 const spans=arrival?[[arrival.split('-').reverse().join('.'),null]]:monthly[month-1]
 const pairs=layout==='single'?0:Math.floor(group/2)
 const singles=group-2*pairs
 const pairKind=layout==='comfort'?'comfort':'double'
 const rooms=[pairs&&[pairs,pairKind],singles&&[singles,'single']].filter(Boolean)
 const lines=['Гостей — '+group+' · номеров — '+(pairs+singles)+' · ночей — '+nights,
   'Размещение: '+rooms.map(([n,k])=>categories[k]+' × '+n).join(', ')+'.']
 if(!arrival)lines.push('Расчёт в пределах одного периода. Укажите точные даты, если стоимость меняется во время поездки.')
 for(const [label,seasonId] of spans){
   lines.push((arrival?'Заезд ':'')+label)
   for(const p of plan==='sport'?['sport20','sport30']:[plan]){
     let total=0
     const amounts=rooms.map(([n,kind])=>{
       const cost=calculate({arrival,nights,plan:p,kind,seasonId}).room
       total+=cost*n
       return n+' × '+money(cost)
     })
     lines.push('«'+names[p]+'» · '+amounts.join(' + ')+' = '+money(total)+' за всю группу')
   }
 }
 if(plan==='standard')lines.push('Продолжите бронирование в форме. Выберите количество номеров и укажите гостей.')
 else lines.push(plan==='sport'?sport:rules[plan],'Позвоните администратору, чтобы уточнить наличие номеров и условия для группы.')
 return lines.join('\n')
}
