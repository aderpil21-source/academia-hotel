import {isPublicPage,publicAssetFilter} from './public-files.mjs';
import {localize} from './localize.mjs'
import {publishWeather} from './publish-weather.mjs'
import {pruneGallery} from './gallery-filter.mjs'
import {mkdir,readdir,readFile,writeFile,cp,stat} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import assert from 'node:assert/strict';
import {LIVE_ENDPOINT,fetchPublishedReviews} from '../assets/live-reviews.mjs';
const out=resolve('site-ru');
await mkdir(out,{recursive:true});
await cp('assets',join(out,'assets'),{recursive:true,filter:publicAssetFilter});
await pruneGallery(out)
await publishWeather(out)
for(const f of (await readdir('.')).filter(isPublicPage)){
 let html=await readFile(f,'utf8');
 if(['index.html','about.html'].includes(f)){
  html=html.replace(/<html\b/,'<html data-reviews-mode="snapshot"').replace(/https:\/\/academia-hotel-reviews\.aderpil21\.workers\.dev; style-src/,"; style-src").replace('reviews.js?v=live-11','reviews.js?v=ru-12');
  assert.ok(html.includes('data-reviews-mode="snapshot"')&&!html.includes('https://academia-hotel-reviews.aderpil21.workers.dev'));
 }
 await writeFile(join(out,f),html);
}
// Export only the already-public API. Never read or export the private admin database.
const data=await fetchPublishedReviews(LIVE_ENDPOINT);
const snapshot={generatedAt:new Date().toISOString(),incomplete:data.incomplete,own:data.incomplete?[]:data.own,external:data.incomplete?[]:data.external};
await writeFile(join(out,'assets','published-reviews.json'),JSON.stringify(snapshot));
if(data.incomplete)console.warn('::warning::Live public review export unavailable; static archive remains available.');
for(const f of ['index.html','about.html','booking.html','assets/reviews.js','assets/published-reviews.json'])assert.ok((await stat(join(out,f))).size>0);
await cp('sitemap.xml',join(out,'sitemap.xml'))
await cp('robots.txt',join(out,'robots.txt'))
await localize(out)
console.log('Russian hosting package prepared. Guest submission stays disabled.');
