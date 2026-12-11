const endpoint = new URL('api/v1/reviews', document.baseURI);
const form = document.querySelector('#review-form');
const list = document.querySelector('#review-list');
const status = document.querySelector('#review-status');

// Dated excerpts checked against the public source; not a live synchronization.
const curated = [
  { name: 'Сергей', rating: 10, maxRating: 10, text: 'В номере «Стандарт» организована отличная рабочая зона: удобный стол, розетки рядом, интернет летает.', createdAt: '2026-09-03', source: '101Hotels', url: 'https://101hotels.com/opinions/hotel/kaliningrad/gostinitsa_akademicheskaya_2.html', excerpt: true },
  {
    "name": "Елена",
    "rating": 5,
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
const sources = new Set(['TopHotels','101Hotels','Яндекс Карты','Яндекс Путешествия','Островок']);
const allowedHosts = new Set(['tophotels.ru','101hotels.com','yandex.ru','yandex.com','travel.yandex.ru','ostrovok.ru']);
function safeSource(review) {
  try {
    const url = new URL(review.url);
    return sources.has(review.source) && url.protocol === 'https:' && allowedHosts.has(url.hostname) ? url.href : null;
  } catch { return null; }
}
function selectReviews(reviews) {
  const seen = new Set();
  return reviews.filter(review => {
    const max = Number(review.maxRating ?? 5);
    return (max === 5 || max === 10) && Number(review.rating) === max &&
      typeof review.text === 'string' && review.text.trim() &&
      (!review.source || safeSource(review));
  }).sort((a,b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0))
    .filter(review => {
      const key = review.text.trim().toLocaleLowerCase('ru').replace(/\s+/g,' ');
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
  stars.textContent = '★★★★★';
  stars.style.color = '#F5B800';
  const score = document.createElement('span');
  score.className = 'review-score';
  score.textContent = '5 из 5';
  if (Number(review.maxRating) === 10) score.textContent += ' (10/10 в источнике)';
  rating.append(stars, score);
  const name = document.createElement('strong');
  name.textContent = review.name || 'Гость';
  const text = document.createElement('p');
  text.className = 'review-text';
  text.textContent = review.excerpt ? '«' + review.text + '…»' : review.text;
  const meta = document.createElement('p');
  meta.className = 'review-source';
  const stamp = Date.parse(review.createdAt);
  if (Number.isFinite(stamp)) meta.textContent = new Intl.DateTimeFormat('ru-RU',{dateStyle:'long',timeZone:'UTC'}).format(stamp) + ' · ';
  const url = safeSource(review);
  if (url) {
    const link = document.createElement('a');
    link.href = url; link.target = '_blank'; link.rel = 'noopener';
    link.textContent = review.source + (review.excerpt ? ' · Читать полностью ↗' : ' ↗');
    meta.append(link);
  } else meta.append('Сайт гостиницы');
  card.append(rating,name,text,meta);
  list.append(card);
}
function render(reviews) {
  const selected = selectReviews(reviews);
  list.replaceChildren();
  selected.slice(0,Number(list.dataset.limit)||selected.length).forEach(addReview);
  status.textContent = selected.length ? '' : 'Пока нет доступных отзывов с максимальной оценкой.';
}
render(curated);
try {
  const response = await fetch(endpoint,{signal:AbortSignal.timeout(5000)});
  if (!response.ok) throw new Error('Reviews unavailable');
  const data = await response.json();
  if (!Array.isArray(data.reviews)) throw new Error('Unexpected response');
  // Server-side partner adapters may supply normalized, attributed externalReviews.
  const external = Array.isArray(data.externalReviews) ? data.externalReviews.filter(safeSource) : [];
  render([...external,...data.reviews,...curated]);
  if (form) form.hidden = data.acceptsSubmissions === false;
} catch {
  // Static hosting still displays checked, dated excerpts.
}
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
