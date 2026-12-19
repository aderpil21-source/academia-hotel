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
export const menus=['Тариф для абитуриентов','Студент другого вуза','Сотрудник РАНХиГС','Делегация','Спортивный-20','Спортивный-30','Федеральный тариф','Стандартный тариф','Основной тариф','Агентство']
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
 if(/делегац|делегат/.test(q))return 'delegation'
 if(/федерал|фоив/.test(q))return 'federal'
 if(/абитур|студен[тч]|поступать|на поступление|под(?:а[втю]|аю|ал|ать).*документ.*(?:ранх|академ)|работаю.*(?:ранх|академ|филиал)|учебный тариф|сотрудник.*(?:ранх|академ|филиал)|ранх.*сотрудник/.test(q))return 'academic'
 if(/основн(?:ой|ому|ого|ым)|канал.*бронир|через (?:агрегатор|островок|яндекс путешеств)/.test(q))return 'base'
 if(/стандартн(?:ый|ому|ого|ым|ая) тариф|тариф стандартн|^стандартный$|обычный тариф|без скид|обычный гость|я турист/.test(q))return 'standard'
}

const shortNames={standard:'Стандартный',academic:'Специальный',base:'Основной',sport20:'Спортивный-20',sport30:'Спортивный-30',delegation:'Делегация',federal:'Федеральный'}
export const units=n=>({one:'ночь',few:'ночи'}[new Intl.PluralRules('ru').select(n)]||'ночей')
export function departure(s){
 const d=new Date(s.arrival+'T00:00:00Z')
 d.setUTCDate(d.getUTCDate()+s.nights)
 return d.toISOString().slice(0,10)
}
const dm=d=>d.slice(5).split('-').reverse().join('.')
const roomNames={single:'Одноместный',double:'Двухместный',comfort:'Комфорт'}
function allocation(s){
 if(s.count<4&&!s.split)return [[1,s.kind]]
 const pairs=s.kind==='single'?0:Math.floor(s.count/2)
 return [[pairs,s.kind],[s.count-2*pairs,'single']].filter(([n])=>n)
}
// Group adjacent nights only when their actual prices match.
function invoice(s,plan,rooms){
 const prices=rates[plan], runs=[]
 const parts=[]
 for(const [qty,k] of rooms){
   parts.push([qty,prices[k],roomNames[k]])
 }
 if(s.extra)parts.push([1,prices[s.extra],s.extra==='fold'?'Раскладная кровать':'Дополнительная кровать'])
 const day=new Date(s.arrival+'T00:00:00Z')
 let total=0
 for(let i=0;i<s.nights;i++){
   const date=day.toISOString().slice(0,10)
   const id=season(date)
   const rate=parts.reduce((sum,[qty,values])=>sum+qty*values[id],0)
   const last=runs.at(-1)
   if(last&&last.id===id)last.n++
   else runs.push({date,id,rate,n:1})
   total+=rate
   day.setUTCDate(day.getUTCDate()+1)
 }
 const detail=[]
 for(const run of runs){
   detail.push('С '+dm(run.date)+' · '+run.n+' '+units(run.n))
   for(const [qty,values,label] of parts)detail.push(label+' · '+qty+' × '+money(values[run.id])+' × '+run.n+' = '+money(qty*values[run.id]*run.n))
 }
 const extras=[]
 if(s.parking)extras.push(['Парковка',300*s.nights])
 const changed=runs.length>1&&(s.early||s.late)
 if(!changed){
   const fee=rooms.reduce((sum,[qty,k])=>sum+qty*prices[k][runs[0].id],0)/2
   if(s.early)extras.push(['Ранний заезд',fee])
   if(s.late)extras.push(['Поздний выезд',fee])
 }
 for(const [label,price] of extras){total+=price;detail.push(label+' · '+money(price))}
 const byRate=new Map()
 for(const {rate,n} of runs)byRate.set(rate,(byRate.get(rate)||0)+n)
 const formula=Array.from(byRate,([rate,n])=>rooms.length===1&&rooms[0][0]>1?money(rate/rooms[0][0])+' × '+rooms[0][0]+' × '+n:money(rate)+' × '+n).concat(extras.map(([,p])=>money(p))).join(' + ')
 return {total,formula,detail:detail.join('\n'),changed}
}
export function receipt(s){
 const rooms=allocation(s)
 const standard=invoice(s,'standard',rooms)
 const variants=s.plan==='sport'?['sport20','sport30']:[s.plan||'standard']
 const lines=[dm(s.arrival)+' – '+dm(departure(s))+' · '+s.nights+' '+units(s.nights),
   (s.count>3||s.split?'Гостей — '+s.count+' · ':'')+rooms.map(([n,k])=>roomNames[k]+(s.count>3||s.split?' × '+n:'')).join(' + ')+(s.extra?' с доп. местом':'')]
 const details=[]
 function add(label,bill){
   const formula=bill.formula+' = '
   lines.push(label+(s.count>3||formula.length>26?'\n':' · ')+formula+money(bill.total))
   details.push(label+'\n'+bill.detail)
 }
 add('Стандартный',standard)
 for(const plan of variants){
   if(plan==='standard')continue
   const bill=invoice(s,plan,rooms)
   const label=plan==='academic'?s.academicLabel||'Специальный':shortNames[plan]
   add(label,bill)
   const saved=standard.total-bill.total
   lines.push(saved>0?'Ваша выгода — '+money(saved):saved<0?'Стандартный дешевле на '+money(-saved):'Стоимость одинакова')
 }
 if(s.parking)lines.push('Парковка включена · 300 ₽ в сутки')
 if(standard.changed)lines.push('Доплату за ранний заезд или поздний выезд уточните отдельно.')
 else if(s.early||s.late)lines.push('Доплата 50% за каждую услугу включена. По согласованию.')
 if(s.extra)lines.push('Дополнительное место по запросу.')
 if(s.plan&&s.plan!=='standard'){
   const note=s.plan==='academic'?({'Студент':'Для студентов других вузов.','Абитуриент':'Для абитуриентов Западного филиала.','Сотрудник':'Полная ставка в Западном филиале, без постоянного проживания в области.'}[s.academicLabel]):null
   if(note)lines.push(note)
   lines.push('Наличие и условия уточните у администратора.')
   details.push(rules[s.plan]||sport)
 }
 return {text:lines.join('\n'),detail:details.join('\n\n'),total:standard.total}
}
