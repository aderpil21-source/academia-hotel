import assert from 'node:assert/strict';
import { setTimeout as pause } from 'node:timers/promises';

const origin = new URL(process.env.SITE_TEST_ORIGIN ?? 'http://127.0.0.1:8080');
assert.ok(['127.0.0.1', 'localhost'].includes(origin.hostname), 'Run only against a local test container');

async function request(method = 'HEAD') {
  const started = performance.now();
  const response = await fetch(new URL('/', origin), {
    method,
    signal: AbortSignal.timeout(5000),
  });
  if (method === 'GET') await response.arrayBuffer();
  return { status: response.status, ms: performance.now() - started };
}

function report(label, responses) {
  const durations = responses.map(({ ms }) => ms).sort((a, b) => a - b);
  const percentile = (fraction) => Math.round(durations[Math.ceil(durations.length * fraction) - 1]);
  const statuses = Object.create(null);
  for (const { status } of responses) statuses[status] = (statuses[status] ?? 0) + 1;
  console.log(JSON.stringify({ label, requests: durations.length, statuses, p50Ms: percentile(0.5), p95Ms: percentile(0.95) }));
  return statuses;
}

const normal = [];
for (let batch = 0; batch < 5; batch++) {
  normal.push(...await Promise.all(Array.from({ length: 8 }, () => request('GET'))));
  await pause(300);
}
assert.equal(report('normal traffic', normal)[200], 40);

const overload = (await Promise.all(Array.from({ length: 24 }, async () => {
  const responses = [];
  for (let attempt = 0; attempt < 8; attempt++) responses.push(await request());
  return responses;
}))).flat();

const statuses = report('burst', overload);
assert.ok(statuses[200] > 0, 'The burst should still serve some requests');
assert.ok(statuses[429] > 0, 'The burst should hit the rate limit');
assert.equal(statuses[200] + statuses[429], overload.length);

await pause(2500); // A 60-request burst drains in 2 seconds at 30 requests/second.
assert.equal((await request('GET')).status, 200, 'Normal traffic should recover');
console.log('Recovery: HTTP 200');
