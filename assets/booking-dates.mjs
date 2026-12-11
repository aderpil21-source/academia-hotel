const formatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Kaliningrad',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function hotelDate(instant = new Date()) {
  const parts = Object.fromEntries(formatter.formatToParts(instant).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function nextDate(date) {
  const midnight = new Date(`${date}T00:00:00Z`);
  midnight.setUTCDate(midnight.getUTCDate() + 1);
  return midnight.toISOString().slice(0, 10);
}
