import {isPublicPage,publicAssetFilter} from './public-files.mjs';
import {protectSite} from './protect-site.mjs'
import {localize} from './localize.mjs'
import {copyWeather} from './publish-weather.mjs'
import {pruneGallery} from './gallery-filter.mjs'
import {buildDesign} from "./design-build.mjs"
import {validate} from "../assets/news.mjs"
import {publish} from "./news-build.mjs";
import {cp, mkdir, readdir, readFile, rm, writeFile} from 'node:fs/promises';
import {resolve, join, relative, isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';

// Only this allowlist is published. Server code, credentials and database files stay private.
export async function buildSite(source = '.', destination = 'site', newsroom = false) {
  const root = resolve(source);
  const output = resolve(destination);
  const child = relative(root, output);
  if (!child || child.startsWith('..') || isAbsolute(child)) {
    throw new Error('Build output must be a child directory of the source');
  }
  await rm(output, {recursive: true, force: true});
  await mkdir(output, {recursive: true});
  for (const entry of await readdir(root)) {
    if (!isPublicPage(entry)) continue;
    let html = await readFile(join(root, entry), 'utf8');
    if (['index.html', 'about.html'].includes(entry)) {
      html = html.replace(/<html\b[^>]*>/, '<html lang="ru" data-reviews-mode="snapshot">');
      html = html.replaceAll(' https://academia-hotel-reviews.aderpil21.workers.dev', '');
    }
    await writeFile(join(output, entry), html);
  }
  for (const entry of ['assets', 'yandex-cards', 'robots.txt', 'sitemap.xml']) {
    await cp(join(root, entry), join(output, entry), {recursive: true,filter:publicAssetFilter});
  }
await pruneGallery(output)
  await copyWeather(join(root,'site-ru'),output)
  // Use only the export produced by the public review exporter, never private DB records.
  const snapshot = await readFile(join(root, 'site-ru/assets/published-reviews.json'), 'utf8');
  const data = JSON.parse(snapshot);
  if (!Array.isArray(data.own) || !Array.isArray(data.external)) throw new Error('Invalid public review export');
  await writeFile(join(output, 'assets/published-reviews.json'), snapshot);
  if ((await readdir(output)).includes("news.html")) {
    if (newsroom) {
      try {
        const response = await fetch('https://academia-hotel-studio.aderpil21.workers.dev/feed', {
          redirect: 'error', signal: AbortSignal.timeout(8000)
        });
        if (!response.ok) throw Error('Newsroom unavailable');
        const posts = validate(await response.json());
        if (posts.some(a => typeof a.date !== 'string' || typeof a.cover !== 'string')) throw Error('Invalid news');
        await writeFile(join(output, 'assets/news.json'), JSON.stringify(posts, null, 2));
        console.log('Published newsroom snapshot', posts.length);
      } catch {
        console.warn('Using bundled news snapshot');
      }
    }
    await publish(output);
  }
  if(newsroom && (await readdir(join(output,'assets'))).includes('studio.json')){
    const response=await fetch('https://academia-hotel-studio.aderpil21.workers.dev/published-design',{redirect:'error',signal:AbortSignal.timeout(12000)})
    if(!response.ok)throw Error('Design snapshot unavailable: '+response.status)
    const config=await response.json()
    if(!config?.pages||!config.theme)throw Error('Invalid design snapshot')
    await writeFile(join(output,'assets/studio.json'),JSON.stringify(config))
  }
  if ((await readdir(output)).includes("index.html") && (await readdir(join(output,"assets"))).includes("studio.json")) await buildDesign(output);
  await localize(output)
  if(newsroom)await protectSite(output)
  console.log('Public site built with same-origin review snapshot');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await buildSite('.', 'site', true);
