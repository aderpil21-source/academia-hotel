import {tr,international,locale} from './locale.mjs'
import {describeIndex} from './hospitality-history.mjs';
import {safeSource, trustedImported, selectReviews, calculateIndex} from './review-catalog.mjs';
import {reviewEndpoint,fetchPublishedReviews,LIVE_ENDPOINT,fetchStaticReviews} from './live-reviews.mjs';
const endpoint = reviewEndpoint(document.baseURI);
const staticMode=document.documentElement.dataset.reviewsMode==='snapshot'||['ranepa-hotel.ru','www.ranepa-hotel.ru'].includes(location.hostname);
const remote = staticMode||endpoint.href === LIVE_ENDPOINT;
const form = document.querySelector('#review-form');
const list = document.querySelector('#review-list');
const status = document.querySelector('#review-status');
const more = document.querySelector('#review-more');
const count = document.querySelector('#review-count');
const pageSize = 10;
let selected = [], displayed = 0, visibleLimit = pageSize;
let incomplete = false;

// Dated excerpts checked against the public source; not a live synchronization.
const curated = [
  { name: 'Сергей', rating: 10, maxRating: 10, text: 'В номере «Стандарт» организована отличная рабочая зона: удобный стол, розетки рядом, интернет летает.', createdAt: '2026-09-03', source: '101Hotels', url: 'https://101hotels.com/opinions/hotel/kaliningrad/gostinitsa_akademicheskaya_2.html', excerpt: true },
  {
    "name": "Елена",
    "rating": 4.67,
    "maxRating": 5,
    "text": "Номера отличные с хорошими матрасами, подушками и одеялами.",
    "createdAt": "2023-12-20",
    "source": "TopHotels",
    "url": "https://tophotels.ru/review/2573642",
    "excerpt": true
  },
  {
    "name": "Ольга",
    "rating": 5,
    "maxRating": 5,
    "text": "Рядом есть продуктовый магазин SPAR",
    "createdAt": "2021-08-18",
    "source": "TopHotels",
    "url": "https://tophotels.ru/review/2211358",
    "excerpt": true
  },
  {
    "name": "Максим Гуров",
    "rating": 5,
    "maxRating": 5,
    "text": "Очень много достоинств, чистота, порядок",
    "createdAt": "2021-03-26",
    "source": "TopHotels",
    "url": "https://tophotels.ru/review/2171208",
    "excerpt": true
  },
  {
    "name": "Вероника",
    "rating": 10,
    "maxRating": 10,
    "text": "В номере было чистенько, уборщица часто наводила порядок.",
    "createdAt": "2020-08-28",
    "source": "101Hotels",
    "url": "https://101hotels.com/opinions/hotel/kaliningrad/gostinitsa_akademicheskaya_2.html",
    "excerpt": true
  }
];
function addReview(review) {
  const card = document.createElement('article');
  card.className = 'place';
  const rating = document.createElement('p');
  rating.className = 'review-rating';
  const stars = document.createElement('span');
  stars.className = 'review-stars';
  stars.setAttribute('aria-hidden', 'true');
  const normalized = Number(review.rating) / Number(review.maxRating ?? 5) * 5;
  stars.textContent = '★'.repeat(Math.round(normalized)) + '☆'.repeat(5-Math.round(normalized));
  stars.style.color = '#F5B800';
  const score = document.createElement('span');
  score.className = 'review-score';
  score.textContent = normalized.toLocaleString(locale,{maximumFractionDigits:2}) + (international?' / 5':' из 5');
  rating.append(stars, score);
  const name = document.createElement('strong');
  name.textContent = review.name || tr('Гость');
  const text = document.createElement('p');
  text.className = 'review-text';
  text.textContent = review.ratingOnly ? tr('Оценка без текстового отзыва') : review.excerpt ? '«' + review.text + '…»' : review.text;
  if (review.summary) text.setAttribute('aria-label', tr('Краткое содержание'));
  const meta = document.createElement('p');
  meta.className = 'review-source';
  const url = safeSource(review);
  if (url) {
    const link = document.createElement('a');
    link.href = url; link.target = '_blank'; link.rel = 'noopener';
    link.textContent = review.source + (review.summary ? ' · '+tr('Краткое содержание') : '');
    meta.append(link);
  } else meta.append(review.source || tr('Сайт гостиницы'));
  card.append(rating,name,text,meta);
  list.append(card);
}
function appendPage() {
  const end = Math.min(visibleLimit, selected.length);
  selected.slice(displayed, end).forEach(addReview);
  displayed = end;
  more.hidden = displayed >= selected.length;
  count.textContent = international&&selected.length?displayed+' / '+selected.length:selected.length ? 'Показано ' + displayed + ' из ' + selected.length : '';
}
more.addEventListener('click', () => { visibleLimit += pageSize; appendPage(); });
function render(reviews) {
  selected = selectReviews(reviews);
  list.replaceChildren();
  displayed = 0;
  appendPage();
  status.textContent = selected.length ? (incomplete ? tr('Не все отзывы удалось загрузить.') : '') : international?tr('Нет доступных отзывов'):'Пока нет доступных отзывов.';
}
function showIndex(snapshot) {
  const index=describeIndex(snapshot);
  if(!index)return;
  document.querySelector('#hospitality-value').textContent=index.value.toLocaleString(locale,{minimumFractionDigits:1,maximumFractionDigits:1});
  document.querySelector('#hospitality-caption').textContent=index.sourceCount===null?'Средняя оценка подключённых площадок':'Средняя оценка · '+index.sourceCount+' '+({one:'источник',few:'источника',many:'источников'}[new Intl.PluralRules('ru').select(index.sourceCount)]||'источников');
  const date=document.querySelector('#hospitality-freshness');
  const formatDate=value=>value?.split('-').reverse().join('.');
  if(date)date.textContent=(index.oldest&&index.newest?(index.oldest===index.newest?'Данные от '+formatDate(index.oldest):'Данные за '+formatDate(index.oldest)+' — '+formatDate(index.newest)):'Дата части оценок не подтверждена')+(index.sources.some(r=>r.freshness==='unknown')&&index.oldest?' · часть оценок без подтверждённой даты':index.sources.some(r=>r.freshness==='stale')?' · часть оценок может быть устаревшей':'');
  if(international){
    document.querySelector('#hospitality-caption').textContent=tr('Средняя оценка')+(index.sourceCount?' · '+index.sourceCount:'')
    if(date)date.textContent=[...new Set([index.oldest,index.newest].filter(Boolean).map(formatDate))].join(' – ')
  }else if(index.method==='provider')document.querySelector('.hospitality-method p').textContent='Индекс отражает среднюю оценку по данным подключённых площадок, приведённую к единой десятибалльной шкале.';
  document.querySelector('#hospitality-index').hidden=false;
}
render(curated);
let imported = [], fallback = curated;
try {
  const res = await fetch(new URL('assets/review-snapshot.json',document.baseURI),{cache:'no-store',signal:AbortSignal.timeout(5000)});
  if (!res.ok) throw Error('snapshot unavailable');
  const snapshot = await res.json();
  imported = Array.isArray(snapshot.reviews) ? snapshot.reviews.filter(trustedImported) : [];
  if (snapshot.provider === 'travelline') fallback = [];
  showIndex(snapshot);
  const importedKeys = new Set(imported.map(r => [r.source,String(r.name).toLocaleLowerCase('ru'),String(r.createdAt).slice(0,10)].join('|')));
  fallback = fallback.filter(r => !(r.source === 'TopHotels' && snapshot.sourceStatus?.TopHotels?.coverage === 'all_listed_records_including_rating_only') && !importedKeys.has([r.source,String(r.name).toLocaleLowerCase('ru'),String(r.createdAt).slice(0,10)].join('|')));
  render([...imported,...fallback]);
} catch { /* Keep locally available reviews. */ }
const {own,external,incomplete:liveIncomplete,acceptsSubmissions}=await (staticMode?fetchStaticReviews(document.baseURI):fetchPublishedReviews(endpoint));
incomplete=liveIncomplete;
// The production guest form is a separate consent-gated flow; never enable legacy submissions on Pages.
if(form)form.hidden=remote||!acceptsSubmissions;
render([...imported,...fallback,...external,...own]);
if (form && !remote) form.addEventListener('submit', async event => {
  event.preventDefault();
  const button = form.querySelector('button');
  const fields = new FormData(form);
  button.disabled = true;
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({name: fields.get('name'), rating: Number(fields.get('rating')), text: fields.get('text')}),
      signal: AbortSignal.timeout(8000),
    });
    if (response.status === 429) {
      status.textContent = 'Слишком много попыток. Попробуйте позже.';
      return;
    }
    if (response.status === 422) {
      status.textContent = 'Проверьте имя, оценку и текст от 20 до 2 000 символов.';
      return;
    }
    if (!response.ok) throw new Error('Submission failed');
    form.reset();
    status.textContent = 'Спасибо. Отзыв отправлен на проверку.';
  } catch {
    status.textContent = 'Не удалось отправить отзыв. Попробуйте ещё раз.';
  } finally {
    button.disabled = false;
  }
});
