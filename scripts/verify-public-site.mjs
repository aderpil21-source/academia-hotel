import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';

export async function verifyPublicSite(base = 'https://ranepa-hotel.ru/', request = fetch) {
  const origin = new URL(base);
  assert.equal(origin.protocol, 'https:', 'Public monitoring requires HTTPS');
  const paths = ['index.html', 'about.html', 'rooms.html', 'booking.html', 'privacy.html', 'single-room.html', 'double-room.html', 'comfort-room.html', 'services.html', 'offers.html', 'guests.html', 'news.html', 'contacts.html', 'gallery.html', 'feedback.html', 'feedback-qr.html', 'robots.txt', 'sitemap.xml', 'assets/published-reviews.json'];
  const failures = [];
  for (const path of paths) {
    try {
      const response = await request(new URL(path, origin), {signal: AbortSignal.timeout(10000), redirect: 'error'});
      assert.equal(response.status, 200, 'HTTP ' + response.status);
      const body = await response.text();
      assert.ok(body.length > 10, 'Empty response');
      if (path.endsWith('.html')) {
        assert.match(response.headers.get('content-type') ?? '', /text\/html/i, 'Incorrect HTML MIME');
        assert.match(body, /<title>[^<]+<\/title>/i, 'Missing page title');
        assert.doesNotMatch(body, /<title>[^<]*(?:404|not found)/i, 'Disguised error page');
      }
      if (path === 'news.html') {
        for(const [,article] of [...body.matchAll(/href="(news-[a-z0-9-]+\.html)"/g)].slice(0,3)) paths.push(article)
      }
      if (path === 'sitemap.xml') assert.match(body, /<urlset\b/, 'Invalid sitemap');
      if (path.endsWith('.json')) {
        const snapshot = JSON.parse(body);
        assert.ok(Array.isArray(snapshot.own) && Array.isArray(snapshot.external), 'Invalid review snapshot');
      }
    } catch (error) { failures.push(path + ': ' + error.message); }
  }
  for(const path of ['studio.html','editor.html','assets/studio.mjs','assets/editor.mjs','assets/studio-pages.json']){
    const response=await request(new URL(path,origin),{redirect:'error',signal:AbortSignal.timeout(8000)})
    if(![403,404,410].includes(response.status))failures.push('Unexpected admin response: '+path)
  }
  assert.equal(failures.length, 0, failures.join('\n'));
  return paths.length;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await verifyMap()
  console.log('Verified HTTPS and public resources: ' + await verifyPublicSite());
}

export async function verifyMap(request=fetch){
 const site='https://ranepa-hotel.ru/'
 const get=async url=>{
   const r=await request(url,{redirect:'error',signal:AbortSignal.timeout(9000)})
   assert.equal(r.status,200,url+' HTTP '+r.status)
   return r.text()
 }
 const xml=await get(site+'sitemap.xml')
 const urls=[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1])
 assert.ok(urls.length>0)
 assert.equal(new Set(urls).size,urls.length,'Repeated sitemap URL')
 const errors=[]
 for(const url of urls){
   assert.ok(url.startsWith(site)&&/^([a-z0-9-]+\.html)?$/.test(url.slice(site.length)),'Unexpected address '+url)
   try{
     const html=await get(url)
     assert.match(html,/<title>[^<]+<\/title>/i)
     assert.ok(html.includes('rel="canonical" href="'+url+'"'),'Canonical mismatch')
     assert.ok(html.includes('name="description" content="')&&html.includes('hreflang="x-default"'),'Missing search metadata')
     assert.doesNotMatch(html,/<meta [^>]*name="robots"[^>]*noindex/i)
   }catch(e){errors.push(url+' '+e.message.slice(0,120))}
 }
 assert.equal(errors.length,0,errors.join('\n'))
 console.log('Verified sitemap pages:',urls.length)
}
