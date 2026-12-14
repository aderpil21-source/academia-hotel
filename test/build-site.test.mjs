import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, mkdir, writeFile, readFile, readdir, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {buildSite} from '../scripts/build-site.mjs';

test('publication preserves local review mode and ships cards and search files without server secrets', async t => {
  const root = await mkdtemp(join(tmpdir(), 'hotel-build-'));
  t.after(() => rm(root, {recursive: true, force: true}));
  for (const folder of ['assets', 'yandex-cards', 'site-ru/assets']) await mkdir(join(root, folder), {recursive: true});
  const html = '<html lang="ru"><head><meta content="connect-src \'self\' https://academia-hotel-reviews.aderpil21.workers.dev"></head></html>';
  for (const name of ['index.html', 'about.html']) await writeFile(join(root, name), html);
  for (const name of ['robots.txt', 'sitemap.xml', '.env', 'server.mjs']) await writeFile(join(root, name), 'fixture');
  await writeFile(join(root, 'yandex-cards/01.png'), 'image fixture');
  await writeFile(join(root, 'site-ru/assets/published-reviews.json'), JSON.stringify({own: [], external: []}));
  const out = join(root, 'site');
  await buildSite(root, out);
  const result = await readFile(join(out, 'index.html'), 'utf8');
  assert.match(result, /data-reviews-mode="snapshot"/);
  assert.doesNotMatch(result, /workers.dev/);
  assert.ok((await readdir(out)).includes('sitemap.xml'));
  assert.equal(await readFile(join(out, 'yandex-cards/01.png'), 'utf8'), 'image fixture');
  assert.ok(!(await readdir(out)).some(name => ['.env', 'server.mjs'].includes(name)));
  await assert.rejects(buildSite(root, root));
});
