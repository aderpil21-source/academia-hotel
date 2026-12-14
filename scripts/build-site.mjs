import {buildDesign} from "./design-build.mjs"
import {publish} from "./news-build.mjs";
import {cp, mkdir, readdir, readFile, rm, writeFile} from 'node:fs/promises';
import {resolve, join, relative, isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';

// Only this allowlist is published. Server code, credentials and database files stay private.
export async function buildSite(source = '.', destination = 'site') {
  const root = resolve(source);
  const output = resolve(destination);
  const child = relative(root, output);
  if (!child || child.startsWith('..') || isAbsolute(child)) {
    throw new Error('Build output must be a child directory of the source');
  }
  await rm(output, {recursive: true, force: true});
  await mkdir(output, {recursive: true});
  for (const entry of await readdir(root)) {
    if (!entry.endsWith('.html')) continue;
    let html = await readFile(join(root, entry), 'utf8');
    if (['index.html', 'about.html'].includes(entry)) {
      html = html.replace(/<html\b[^>]*>/, '<html lang="ru" data-reviews-mode="snapshot">');
      html = html.replaceAll(' https://academia-hotel-reviews.aderpil21.workers.dev', '');
    }
    await writeFile(join(output, entry), html);
  }
  for (const entry of ['assets', 'yandex-cards', 'robots.txt', 'sitemap.xml']) {
    await cp(join(root, entry), join(output, entry), {recursive: true});
  }
  // Use only the export produced by the public review exporter, never private DB records.
  const snapshot = await readFile(join(root, 'site-ru/assets/published-reviews.json'), 'utf8');
  const data = JSON.parse(snapshot);
  if (!Array.isArray(data.own) || !Array.isArray(data.external)) throw new Error('Invalid public review export');
  await writeFile(join(output, 'assets/published-reviews.json'), snapshot);
  if ((await readdir(output)).includes("news.html")) await publish(output);
  if ((await readdir(output)).includes("index.html") && (await readdir(join(output,"assets"))).includes("studio.json")) await buildDesign(output);
  console.log('Public site built with same-origin review snapshot');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await buildSite();
