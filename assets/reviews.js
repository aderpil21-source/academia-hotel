const form = document.querySelector('#review-form');
const useHostedReviews = location.origin === 'https://aderpil21-source.github.io' && form.dataset.reviewApi;
const endpoint = useHostedReviews ? new URL(form.dataset.reviewApi) : new URL('api/v1/reviews', document.baseURI);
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
  data.reviews.forEach(addReview);
  status.textContent = data.reviews.length ? '' : 'Здесь пока нет отзывов.';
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
