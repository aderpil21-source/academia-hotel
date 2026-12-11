export const topics=Object.freeze({
  cleanliness:{label:'Чистота и уборка',pattern:/чист|убор|гряз|пыл|пятн|плесен|плесн/i},
  service:{label:'Работа персонала',pattern:/персонал|сотрудник|администратор|обслужив|ресепшен|вежлив|засел/i},
  comfort:{label:'Комфорт номера',pattern:/кроват|матрас|подуш|мебел|ремонт|кондиционер|одеял/i},
  location:{label:'Расположение и транспорт',pattern:/располож|остановк|транспорт|автобус|центр|район/i},
  food:{label:'Питание',pattern:/завтрак|питани|ресторан|столов|кафе|ужин/i},
  climate:{label:'Шум и температура',pattern:/шум|слышимость|тих|холод|тепл|тёпл|сквозняк|душно/i},
  equipment:{label:'Оснащение и интернет',pattern:/интернет|wi.fi|вай.?фай|чайник|телевизор|розетк|кулер|холодильник/i},
  price:{label:'Стоимость проживания',pattern:/цен[аыуе]|стоимост|дорогов|недорог|бюджет/i}
});
export function detectTopics(text){
  return Object.keys(topics).filter(k=>topics[k].pattern.test(String(text??'').slice(0,6000)));
}
export function normalizeBrief(data){
  if(!data||typeof data!=='object'||Array.isArray(data)||Object.keys(data).some(k=>!['rating','topicIds','tone'].includes(k))||
    typeof data.rating!=='number'||!Number.isFinite(data.rating)||data.rating<0||data.rating>5||
    !['formal','warm','brief'].includes(data.tone)||!Array.isArray(data.topicIds)||data.topicIds.length>8||
    data.topicIds.some(k=>typeof k!=='string'||!Object.hasOwn(topics,k)))throw Error('invalid_brief');
  return {rating:data.rating,topicIds:[...new Set(data.topicIds)].slice(0,3),tone:data.tone};
}
export function draftReply(input){
  const b=normalizeBrief(input),labels=b.topicIds.map(k=>topics[k].label.toLocaleLowerCase('ru'));
  const subject=labels.length?' Отдельно благодарим за замечания по следующим темам: '+labels.join(', ')+'.':'';
  let text;
  if(b.rating<4){
    text='Благодарим за обратную связь. Сожалеем, что проживание не оправдало ваших ожиданий.'+subject+' Ваши замечания важны для оценки качества наших услуг.';
  }else if(b.rating<5){
    text='Спасибо, что поделились впечатлениями о проживании.'+subject+' Благодарим за оценку и внимание к деталям.';
  }else{
    text='Благодарим за высокую оценку и за то, что выбрали нашу гостиницу.'+subject+' Будем рады видеть вас снова.';
  }
  if(b.tone==='warm')text=text.replace(/^Благодарим за обратную связь\./,'Спасибо, что нашли время рассказать о своём проживании.').replace(/^Благодарим за высокую оценку/,'Спасибо за высокую оценку');
  if(b.tone==='brief')text=b.rating<4?'Спасибо за отзыв. Сожалеем, что проживание не оправдало ожиданий.'+subject:b.rating<5?'Спасибо за отзыв и оценку.'+subject:'Спасибо за высокую оценку! Будем рады видеть вас снова.';
  return text+'\n\nС уважением, администрация гостиницы «Академическая».';
}
