import { hotelDate, nextDate } from './booking-dates.mjs';

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];const menu=$('#menu');menu.onclick=()=>{const v=$('#nav').classList.toggle('open');menu.setAttribute('aria-expanded',v)};$$('#nav a').forEach(a=>a.onclick=()=>{$('#nav').classList.remove('open');menu.setAttribute('aria-expanded','false')});const d=$('#request'),a=$('#arrive'),b=$('#depart'),g=$('#guests');
const nav = $('#nav');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
function closeMenu(restoreFocus = false) {
  if (menu.getAttribute('aria-expanded') !== 'true') return;
  if (restoreFocus || nav.contains(document.activeElement)) menu.focus({ preventScroll: true });
  nav.classList.remove('open');
  menu.setAttribute('aria-expanded', 'false');
}
document.addEventListener('click', event => {
  if (event.target instanceof Node && !nav.contains(event.target) && !menu.contains(event.target)) closeMenu();
});
const book = $('#book');
const query = new URLSearchParams(location.search);
const roomNames = {"single":"Одноместный стандарт","double":"Двухместный стандарт","comfort":"Двухместный повышенного комфорта"};
const selectedRoom = Object.hasOwn(roomNames, query.get('room')) ? roomNames[query.get('room')] : '';
if (book) {
const next=nextDate;a.min=hotelDate();a.value=a.min;b.min=next(a.value);b.value=b.min;a.onchange=()=>{if(a.value){b.min=next(a.value);if(!b.value||b.value<b.min)b.value=b.min}};let chosen='';function showRequest(room){chosen=room||'';if(!book.reportValidity()||b.value<=a.value)return;let text=`Заезд: ${a.value}. Выезд: ${b.value}. Гостей: ${g.value}. Тариф: ${$('#rate').value}.`+(chosen?` Категория: ${chosen}.`:'');$('#request-summary').textContent=text;$('#mail').href='mailto:khotel-zf@ranepa.ru?subject='+encodeURIComponent('Запрос на бронирование')+'&body='+encodeURIComponent('Добрый день! Прошу уточнить наличие и стоимость номера.\n'+text+'\nСпасибо!');d.showModal()}$('#book').onsubmit=e=>{e.preventDefault();showRequest(selectedRoom)};$$('[data-room]').forEach(x=>x.onclick=()=>{if(x.dataset.room.includes('Одноместный'))g.value='1';if(x.dataset.room.includes('комфорт')&&g.value==='3')g.value='2';showRequest(x.dataset.room)});
  const chosenLabel = $('#chosen-room');
  if (chosenLabel && selectedRoom) {
    chosenLabel.textContent = selectedRoom;
    chosenLabel.hidden = false;
  }
  if (query.get('rate') === 'promo') $('#rate').value = 'Промо';
} else {
  $$('[data-room]').forEach(button => {
    const kind = Object.keys(roomNames).find(key => roomNames[key] === button.dataset.room);
    if (!kind) return;
    button.addEventListener('click', () => {
      location.href = 'booking.html?' + new URLSearchParams({ room: kind });
    });
  });
}
$$('[data-promo]').forEach(x=>x.onclick=()=>{if(!book){location.href='booking.html?rate=promo';return}$('#rate').value='Промо';$('#booking').scrollIntoView({behavior:reducedMotion.matches?'auto':'smooth'});$('#arrive').focus({preventScroll:true})});$('.close').onclick=()=>d.close();const chat = $('#chat');
const chatLaunchers = $$('[data-chat]');
let chatOpener;
function toggleChat(open) {
  chat.hidden = !open;
  chatLaunchers.forEach(button => button.setAttribute('aria-expanded', String(open)));
  if (open) $('#chat-input').focus();
  else chatOpener?.focus();
}
chatLaunchers.forEach(button => button.onclick = () => {
  if (chat.hidden) {
    chatOpener = button;
    toggleChat(true);
  } else {
    toggleChat(false);
  }
});
$('#chatclose').onclick = () => toggleChat(false);
function answer(s){s=s.toLowerCase();if(/администратор|человек|телефон|связ|контакт/.test(s))return 'Администратор доступен круглосуточно: +7 (4012) 972-377, khotel-zf@ranepa.ru.';if(/отмен|оплат|безнал|карт/.test(s))return 'Оплата банковской картой или безналичным переводом. Условия отмены и реквизиты уточнит администратор: +7 (4012) 972-377.';if(/промо|скид|акци/.test(s))return 'Выберите тариф «Промо» в форме бронирования. Администратор уточнит доступность, стоимость и условия на ваши даты.';if(/отзыв/.test(s))return 'В разделе «Отзывы» собраны ссылки на Яндекс Путешествия и Островок.';if(/новост|афиш/.test(s))return 'В разделе «Новости» есть полезные материалы и ссылка на туристическую афишу региона.';if(/цен|стоим|брон|номер|тариф/.test(s))return 'Есть одноместный стандарт (20 м²), двухместный стандарт (22 м²) и двухместный повышенного комфорта (27 м²). Наличие и тариф уточнит администратор. Воспользуйтесь формой «Подобрать номер».';if(/заезд|выезд|засел|время/.test(s))return 'Заезд с 14:00, выезд до 12:00. Другие условия согласуйте с администратором.';if(/парков|машин/.test(s))return 'При гостинице есть гостевая парковка. Условия уточняются на стойке регистрации.';if(/завтрак|кафе|питан|обед/.test(s))return 'В кафе доступны завтрак и обед. Питание оплачивается отдельно. Завтрак с 8:00 до 10:00.';if(/wifi|wi-fi|интернет|вай/.test(s))return 'Wi-Fi бесплатно в номерах и на территории гостиницы.';if(/город|посмотр|маршрут|достопримеч|калининград/.test(s))return 'Начните с острова Канта, Музея янтаря и Амалиенау. Ссылки на маршруты есть в разделе «Калининград».';if(/адрес|проезд|где/.test(s))return 'Калининград, улица Артиллерийская, 62. Маршрут доступен в разделе «Контакты».';if(/багаж|такси/.test(s))return 'Администратор поможет с хранением багажа и вызовом такси. Телефон +7 (4012) 972-377.';return 'Этот вопрос лучше уточнить у администратора: +7 (4012) 972-377.'}function add(s,c){let el=document.createElement('div');el.className='bubble '+c;el.textContent=s;$('#messages').append(el);$('#messages').scrollTop=$('#messages').scrollHeight}function send(s){if(!s.trim())return;add(s,'user');add(answer(s),'');$('#chat-input').value=''}$('#chat-form').onsubmit=e=>{e.preventDefault();send($('#chat-input').value)};$$('.quick button').forEach(x=>x.onclick=()=>send(x.textContent));document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || document.querySelector('dialog[open]')) return;
  if (!chat.hidden) {
    toggleChat(false);
  } else {
    closeMenu(true);
  }
});

const oldLinks = {"rooms":"rooms.html","services":"services.html","cafe":"services.html#cafe","offers":"offers.html","promo":"offers.html#promo","business":"offers.html#business","concierge":"guests.html#concierge","city":"guests.html#city","faq":"guests.html#faq","news":"news.html","about":"about.html","gallery":"about.html#gallery","reviews":"about.html#reviews","contacts":"contacts.html","booking":"booking.html","home":"index.html"};
const legacyAnchor = location.hash.slice(1);
if ((location.pathname.endsWith('/') || location.pathname.endsWith('/index.html')) &&
    Object.hasOwn(oldLinks, legacyAnchor) && !document.getElementById(legacyAnchor)) {
  location.replace(oldLinks[legacyAnchor]);
}

const photoButton = $('[data-photo]');
if (photoButton) photoButton.addEventListener('click', () => $('#photo-dialog').showModal());

const tabs = $$('.room-tabs [role="tab"]');
function setRoomTab(tab, focus) {
  for (const item of tabs) {
    const active = item === tab;
    item.setAttribute('aria-selected', String(active));
    item.tabIndex = active ? 0 : -1;
    document.getElementById(item.getAttribute('aria-controls')).hidden = !active;
  }
  if (focus) tab.focus();
}
tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => setRoomTab(tab, false));
  tab.addEventListener('keydown', event => {
    const { key } = event;
    if (!['ArrowLeft','ArrowRight','Home','End'].includes(key)) return;
    event.preventDefault();
    const next = key === 'Home' ? 0 : key === 'End' ? tabs.length - 1 : (index + (key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    setRoomTab(tabs[next], true);
  });
});
