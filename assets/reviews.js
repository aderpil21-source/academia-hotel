const endpoint = new URL('api/v1/reviews', document.baseURI);
const form = document.querySelector('#review-form');
const list = document.querySelector('#review-list');
const status = document.querySelector('#review-status');

function addReview(review) {
  const card = document.createElement('article');
  card.className = 'place';
  const rating = document.createElement('p');
  rating.className = 'review-rating';
  rating.textContent = review.rating + ' из 5';
  const name = document.createElement('strong');
  name.textContent = review.name;
  const text = document.createElement('p');
  text.className = 'review-text';
  text.textContent = review.text;
  card.append(rating, name, text);
  list.append(card);
}

try {
  const response = await fetch(endpoint, { signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error('Reviews unavailable');
  const data = await response.json();
  if (!Array.isArray(data.reviews)) throw new Error('Unexpected response');
  const reviews = [...data.reviews].sort((a, b) => Number(b.rating) - Number(a.rating));
  const positive = reviews.filter(review => Number(review.rating) >= 4 && Number(review.rating) <= 5);
  const filters = document.createElement('div');
  filters.className = 'review-actions';
  filters.style.marginTop = '0';
  filters.setAttribute('role', 'group');
  filters.setAttribute('aria-label', 'Фильтр отзывов');
  const positiveButton = document.createElement('button');
  const allButton = document.createElement('button');
  for (const button of [positiveButton, allButton]) {
    button.type = 'button';
    button.setAttribute('aria-controls', 'review-list');
  }
  positiveButton.textContent = 'Положительные (4–5 из 5)';
  allButton.textContent = 'Все отзывы';
  filters.append(positiveButton, allButton);
  const filterStatus = document.createElement('p');
  filterStatus.className = 'review-source';
  filterStatus.setAttribute('role', 'status');
  list.before(filters, filterStatus);
  function renderReviews(showAll) {
    const visible = showAll ? reviews : positive;
    positiveButton.className = showAll ? 'btn outline' : 'btn';
    allButton.className = showAll ? 'btn' : 'btn outline';
    positiveButton.setAttribute('aria-pressed', String(!showAll));
    allButton.setAttribute('aria-pressed', String(showAll));
    list.replaceChildren();
    visible.forEach(addReview);
    filterStatus.textContent = !reviews.length
      ? 'Здесь пока нет отзывов.'
      : !visible.length
        ? 'Положительных отзывов пока нет. Выберите «Все отзывы».'
        : 'Показано ' + visible.length + ' из ' + reviews.length + ' загруженных отзывов.';
  }
  positiveButton.addEventListener('click', () => renderReviews(false));
  allButton.addEventListener('click', () => renderReviews(true));
  renderReviews(false);
  status.textContent = '';
  form.hidden = data.acceptsSubmissions === false;
} catch {
  status.textContent = 'Отзывы доступны на внешних площадках.';
}

form.addEventListener('submit', async event => {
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
