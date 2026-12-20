import {readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {rates} from '../assets/rates.mjs'

const content=[
 ['Выходные в Калининграде','A weekend in Kaliningrad','Wochenende in Kaliningrad','Weekend w Kaliningradzie','加里宁格勒周末游'],
 ['Где остановиться в Калининграде на выходные','Where to stay in Kaliningrad for a weekend','Wo übernachten in Kaliningrad?','Gdzie zatrzymać się w Kaliningradzie na weekend?','周末去加里宁格勒住哪里？'],
 ['Две ночи в Калининграде. Сколько стоит номер на двоих, где оставить багаж и как спланировать прогулку по острову Канта и у Верхнего озера.','Plan two nights in Kaliningrad with room rates for two, luggage storage and walks around Kant Island and Upper Lake.','Zwei Nächte in Kaliningrad. Zimmerpreise für zwei, Gepäckaufbewahrung und Spaziergänge zur Kant-Insel und zum Oberteich.','Dwie noce w Kaliningradzie. Ceny pokoju dla dwóch osób, przechowalnia bagażu i spacery po Wyspie Kanta i nad Jeziorem Górnym.','在加里宁格勒住两晚，了解双人房价格、行李寄存和康德岛、上湖散步路线。'],
 ['Две ночи на двоих','Two nights for two','Zwei Nächte für zwei','Dwie noce dla dwóch osób','双人入住两晚'],
 ['Пример по минимальной цене двухместного стандарта. На ваши даты цена может отличаться. Завтрак оплачивается отдельно.','Example using the lowest standard double rate. Prices vary by date. Breakfast costs extra.','Beispiel mit dem günstigsten Standard-Doppelzimmer. Der Preis hängt vom Reisedatum ab. Frühstück kostet extra.','Przykład dla najniższej ceny standardowego pokoju dwuosobowego. Cena zależy od terminu. Śniadanie jest dodatkowo płatne.','以标准双人房最低价为例。实际房价随日期变化，早餐另付。'],
 ['Выбрать номер и даты','Choose a room and dates','Zimmer und Daten wählen','Wybierz pokój i termin','选择客房和日期'],
 ['Вечер приезда','Arrival evening','Am Anreiseabend','Wieczór po przyjeździe','抵达当晚'],
 ['Заезд с 14:00. Если до темноты осталось немного времени, начните с Медового моста. Отсюда хорошо виден Кафедральный собор. Затем пройдите вдоль реки по острову Канта.','Check-in starts at 14:00. If daylight is fading, start at Honey Bridge for a view of the cathedral. Then follow the riverbank on Kant Island.','Check-in ab 14 Uhr. Beginnen Sie bei Dämmerung auf der Honigbrücke mit Blick auf den Dom. Gehen Sie dann auf der Kant-Insel am Fluss entlang.','Zameldowanie od 14:00. O zmierzchu zacznij od Mostu Miodowego z widokiem na katedrę. Potem idź brzegiem rzeki na Wyspie Kanta.','14:00起可办理入住。傍晚先到蜂蜜桥欣赏大教堂，再沿康德岛河岸散步。'],
 ['Целый день в городе','A full day in town','Ein ganzer Tag in der Stadt','Cały dzień w mieście','市区一日游'],
 ['Начните у Музея янтаря. Если идёт дождь, зайдите в башню Дона, предварительно проверив часы работы музея. В ясную погоду прогуляйтесь у Верхнего озера. После обеда оставьте время для тихих улиц Амалиенау.','Start at the Amber Museum. If it rains, check opening hours and step inside Dohna Tower. In clear weather, walk by Upper Lake. Spend the afternoon exploring the quiet streets of Amalienau.','Starten Sie am Bernsteinmuseum. Bei Regen prüfen Sie die Öffnungszeiten und besuchen den Dohnaturm. Bei Sonne bietet sich ein Spaziergang am Oberteich an. Erkunden Sie nachmittags die ruhigen Straßen von Amalienau.','Zacznij przy Muzeum Bursztynu. Jeśli pada, sprawdź godziny otwarcia i wejdź do baszty Dohna. W pogodny dzień wybierz spacer nad Jeziorem Górnym. Po obiedzie zajrzyj na spokojne uliczki Amalienau.','从琥珀博物馆出发。雨天先确认开放时间，再进多纳塔参观。晴天可沿上湖散步，午后去阿马利瑙街区逛逛。'],
 ['Перед отъездом','Before leaving','Vor der Abreise','Przed wyjazdem','离店前'],
 ['Выезд до 12:00. Если поезд или самолёт вечером, уточните на стойке, как оставить вещи в камере хранения на первом этаже. Для прогулки без спешки выберите одно место и заложите время на обратную дорогу.','Check out by noon. For an evening departure, ask reception about ground-floor luggage storage. Pick one last stop and allow time to return.','Check-out bis 12 Uhr. Bei später Abfahrt fragen Sie an der Rezeption nach der Gepäckaufbewahrung im Erdgeschoss. Wählen Sie ein letztes Ziel und planen Sie Zeit für den Rückweg ein.','Wymeldowanie do 12:00. Jeśli wyjeżdżasz wieczorem, zapytaj w recepcji o przechowalnię na parterze. Wybierz jedno miejsce i zaplanuj czas na powrót.','中午12点前退房。若晚上出发，可向前台咨询一楼行李寄存。最后安排一个景点，留足返程时间。'],
 ['Маршруты от гостиницы','Routes from the hotel','Wege ab dem Hotel','Trasy z hotelu','从酒店出发的路线'],
 ['Парковка и завтрак','Parking and breakfast','Parken und Frühstück','Parking i śniadanie','停车与早餐'],
 ['Абитуриенты и студенты','Applicants and students','Studienbewerber und Studierende','Kandydaci i studenci','申请人和在校生'],
 ['Поступаете в Западный филиал РАНХиГС? Назовите администратору даты, число абитуриентов и сопровождающих. Если вы уже учитесь, уточните название вуза. Администратор проверит условия для каждого гостя и подскажет, какие документы взять.','Applying to the Western Branch of RANEPA? Tell reception your dates and how many applicants and companions are travelling. Current students should name their university. Ask which rates and documents apply to each guest.','Sie bewerben sich an der RANEPA West? Nennen Sie Reisedaten sowie die Anzahl der Bewerber und Begleitpersonen. Studierende nennen ihre Hochschule. Die Rezeption erklärt die Konditionen und erforderlichen Nachweise für jeden Gast.','Kandydujesz do zachodniego oddziału RANEPA? Podaj daty oraz liczbę kandydatów i osób towarzyszących. Studenci podają nazwę uczelni. Recepcja wyjaśni warunki i wymagane dokumenty dla każdej osoby.','申请总统学院西部分校？请告知前台入住日期、申请人数和随行人数。在校生请说明就读院校。前台将确认每位客人的适用房价和所需证件。']
]
export async function weekend(dir,{file,langs,brand,settings,pageHeading}){
 const addresses=[]
 const prices=settings.prices||{}
 const min=Math.min(...rates.standard.double.map((v,n)=>prices['standard.double.'+n]??v))
 const rub=n=>n.toLocaleString('ru-RU')+' ₽'
 for(const [i] of langs.entries()){
  const t=content.map(row=>row[i])
  const link=name=>file(i,name+'.html')
  const target=link('weekend')
  const title=t[1]+' | '+brand[i]
  let html=await readFile(join(dir,link('guests')),'utf8')
  html=html.replace(/<main\b[^>]*>[\s\S]*?<\/main>/,()=>`<main id="home" tabindex="-1">
<section class="section"><div class="wrap"><p class="eyebrow">${brand[i]}</p>${pageHeading(t[1])}
<div class="contact-grid"><div><h2>${t[3]}</h2><p class="intro"><strong>${rub(min)} × 2 = ${rub(min*2)}</strong></p><p>${t[4]}</p><a class="btn" href="${link('rooms')}#rooms">${t[5]}</a></div>
<img style="width:100%;height:auto;border-radius:18px" src="assets/hotel-hero-768.webp" alt="${brand[i]}" fetchpriority="high"></div></div></section>
<section class="section soft"><div class="wrap"><div class="route">${[6,8,10].map(n=>`<article class="place"><h2 style="font-size:1.28rem">${t[n]}</h2><p>${t[n+1]}</p></article>`).join('')}</div>
<nav class="trip-links" style="margin-top:22px"><a href="${link('guests')}#city">${t[12]} →</a><a href="${link('services')}">${t[13]} →</a></nav></div></section></main>`)
  .replace(/<title>.*?<\/title>/,()=>'<title>'+title+'</title>')
  .replace(/(<meta (?:name="description"|property="og:description") content=")[^"]*"/g,(_,p)=>p+t[2]+'"')
  .replace(/(<meta property="og:title" content=")[^"]*"/g,(_,p)=>p+title+'"')
  .replace(/<(?:link|meta|option)\b[^>]*guests\.html[^>]*>/g,tag=>tag.replace('guests.html','weekend.html'))
  .replace(/ aria-current="page"/g,'')
  if(!html.includes('rel="canonical" href="https://ranepa-hotel.ru/'+target+'"'))throw Error('Missing weekend canonical')
  await writeFile(join(dir,target),html)
  addresses.push('<url><loc>https://ranepa-hotel.ru/'+target+'</loc></url>')
  for(const name of ['index','guests','services','contacts','offers']){
   const path=join(dir,link(name))
   let src=await readFile(path,'utf8')
   const a='<a href="'+target+'">'+t[0]+'<span aria-hidden="true"> →</span></a>'
   if(name==='index')src=src.replace(/(<nav class="trip-links"[^>]*>[\s\S]*?)<\/nav>/,(_,s)=>s+a+'</nav>')
   else if(name==='offers')src=src.replace('<section class="section soft" id="business">',()=>'<section class="section" id="students"><div class="wrap"><h2>'+t[14]+'</h2><p class="intro">'+t[15]+'</p><a class="btn" href="tel:+74012972377">+7 (4012) 972-377</a></div></section><section class="section soft" id="business">')
   else src=src.replace('</main>',()=>'<div class="wrap"><nav class="trip-links" style="margin-bottom:32px">'+a+'<a href="'+link('rooms')+'#rooms">'+t[5]+' →</a></nav></div></main>')
   await writeFile(path,src)
  }
 }
 const map=join(dir,'sitemap.xml')
 await writeFile(map,(await readFile(map,'utf8')).replace('</urlset>',addresses.join('\n')+'\n</urlset>'))
}
