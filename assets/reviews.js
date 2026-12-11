const endpoint = new URL('api/v1/reviews', document.baseURI);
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
const sources = new Set(['TopHotels','101Hotels','Яндекс Карты','Яндекс Путешествия','Островок','2ГИС','Отелло']);
const allowedHosts = new Set(['tophotels.ru','101hotels.com','yandex.ru','yandex.com','travel.yandex.ru','ostrovok.ru','2gis.ru','otello.ru']);
function safeSource(review) {
  try {
    const url = new URL(review.url);
    return sources.has(review.source) && url.protocol === 'https:' && allowedHosts.has(url.hostname) ? url.href : null;
  } catch { return null; }
}
function trustedImported(review) {
  return Boolean(safeSource(review)) || (review.provider === 'travelline' && typeof review.source === 'string' && review.source.trim() && typeof review.id === 'string' && review.id);
}
function selectReviews(reviews) {
  const seen = new Set();
  return reviews.filter(review => {
    const max = Number(review.maxRating ?? 5);
    return (max === 5 || max === 10) && Number.isFinite(Number(review.rating)) && Number(review.rating) >= 0 && Number(review.rating) <= max &&
      (review.ratingOnly === true || (typeof review.text === 'string' && review.text.trim())) &&
      (!review.source || trustedImported(review));
  }).sort((a,b) => (Number(b.rating)/Number(b.maxRating ?? 5)) - (Number(a.rating)/Number(a.maxRating ?? 5)) || (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0))
    .filter(review => {
      const key = review.id ? (review.source || 'site') + '|' + review.id : [review.name, review.createdAt, review.rating, review.maxRating ?? 5, (review.text || '').trim().toLocaleLowerCase('ru').replace(/\s+/g,' ')].join('|');
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}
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
  score.textContent = normalized.toLocaleString('ru-RU',{maximumFractionDigits:2}) + ' из 5';
  rating.append(stars, score);
  const name = document.createElement('strong');
  name.textContent = review.name || 'Гость';
  const text = document.createElement('p');
  text.className = 'review-text';
  text.textContent = review.ratingOnly ? 'Оценка без текстового отзыва' : review.excerpt ? '«' + review.text + '…»' : review.text;
  if (review.summary) text.setAttribute('aria-label', 'Краткое содержание отзыва');
  const meta = document.createElement('p');
  meta.className = 'review-source';
  const url = safeSource(review);
  if (url) {
    const link = document.createElement('a');
    link.href = url; link.target = '_blank'; link.rel = 'noopener';
    link.textContent = review.source + (review.summary ? ' · краткое содержание' : '');
    meta.append(link);
  } else meta.append(review.source || 'Сайт гостиницы');
  card.append(rating,name,text,meta);
  list.append(card);
}
function appendPage() {
  const end = Math.min(visibleLimit, selected.length);
  selected.slice(displayed, end).forEach(addReview);
  displayed = end;
  more.hidden = displayed >= selected.length;
  count.textContent = selected.length ? 'Показано ' + displayed + ' из ' + selected.length : '';
}
more.addEventListener('click', () => { visibleLimit += pageSize; appendPage(); });
function render(reviews) {
  selected = selectReviews(reviews);
  list.replaceChildren();
  displayed = 0;
  appendPage();
  status.textContent = selected.length ? (incomplete ? 'Не все отзывы удалось загрузить.' : '') : 'Пока нет доступных отзывов.';
}
function showIndex(ratings) {
  const valid = Array.isArray(ratings) ? ratings.filter(r => safeSource(r) && Number.isFinite(r.rating) && [5,10].includes(r.maxRating) && r.rating > 0 && r.rating <= r.maxRating) : [];
  const unique = [...new Map(valid.map(r => [r.source === 'Яндекс Путешествия' ? 'Яндекс Карты' : r.source,r])).values()];
  if (!unique.length) return;
  const average = unique.reduce((sum,r) => sum + r.rating / r.maxRating * 10,0) / unique.length;
  document.querySelector('#hospitality-value').textContent = average.toLocaleString('ru-RU',{minimumFractionDigits:1,maximumFractionDigits:1});
  document.querySelector('#hospitality-caption').textContent = 'Средняя оценка · ' + unique.length + ' источника';
  document.querySelector('#hospitality-index').hidden = false;
}
render(curated);
let imported = [], fallback = curated;
try {
  const res = await fetch(new URL('assets/review-snapshot.json',document.baseURI),{cache:'no-store',signal:AbortSignal.timeout(5000)});
  if (!res.ok) throw Error('snapshot unavailable');
  const snapshot = await res.json();
  imported = Array.isArray(snapshot.reviews) ? snapshot.reviews.filter(trustedImported) : [];
  if (snapshot.provider === 'travelline' && snapshot.stats && Number.isFinite(snapshot.stats.averageRating) && snapshot.stats.averageRating >= 0 && snapshot.stats.averageRating <= 10 && Number.isSafeInteger(snapshot.stats.reviewsCount)) {
    fallback = [];
    if (snapshot.stats.reviewsCount > 0) {
      document.querySelector('#hospitality-value').textContent = snapshot.stats.averageRating.toLocaleString('ru-RU',{minimumFractionDigits:1,maximumFractionDigits:1});
      document.querySelector('#hospitality-caption').textContent = 'Средняя оценка · ' + snapshot.stats.reviewsCount.toLocaleString('ru-RU') + ' оценок';
      document.querySelector('.hospitality-method p').textContent = 'Индекс отражает среднюю оценку по данным подключённых площадок, приведённую к единой десятибалльной шкале.';
      document.querySelector('#hospitality-index').hidden = false;
    }
  } else showIndex(snapshot.ratings);
  const importedKeys = new Set(imported.map(r => [r.source,String(r.name).toLocaleLowerCase('ru'),String(r.createdAt).slice(0,10)].join('|')));
  fallback = fallback.filter(r => !(r.source === 'TopHotels' && snapshot.sourceStatus?.TopHotels?.coverage === 'all_listed_records_including_rating_only') && !importedKeys.has([r.source,String(r.name).toLocaleLowerCase('ru'),String(r.createdAt).slice(0,10)].join('|')));
  render([...imported,...fallback]);
} catch { /* Keep locally available reviews. */ }
const own = [], external = [];
try {
  let offset = 0;
  for (;;) {
    const url = new URL(endpoint);
    url.searchParams.set('offset',String(offset));
    const response = await fetch(url,{signal:AbortSignal.timeout(5000)});
    if (!response.ok) throw new Error('Reviews unavailable');
    const data = await response.json();
    if (!Array.isArray(data.reviews)) throw new Error('Unexpected response');
    own.push(...data.reviews);
    if (Array.isArray(data.externalReviews)) external.push(...data.externalReviews.filter(safeSource));
    if (form) form.hidden = data.acceptsSubmissions === false;
    if (data.nextOffset == null) break;
    if (!Number.isSafeInteger(data.nextOffset) || data.nextOffset <= offset) throw Error('Invalid review pagination');
    offset = data.nextOffset;
  }
} catch { incomplete = own.length > 0; }
render([...external,...imported,...own,...fallback]);
if (form) form.addEventListener('submit', async event => {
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
