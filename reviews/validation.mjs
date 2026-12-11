export function normalizeReview(value) {
  if (!value || typeof value !== 'object') return null;
  const { rating } = value;
  const name = typeof value.name === 'string' ? value.name.trim().normalize('NFC') : '';
  const text = typeof value.text === 'string' ? value.text.trim().normalize('NFC') : '';
  if (name.length < 1 || name.length > 60 || text.length < 20 || text.length > 2000 ||
      !Number.isInteger(rating) || rating < 1 || rating > 5) return null;
  return { name, rating, text };
}
