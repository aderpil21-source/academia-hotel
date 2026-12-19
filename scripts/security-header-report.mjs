// Read-only production checks. Do not output cookie values, credentials or response bodies.
const urls = ['https://ranepa-hotel.ru/', 'https://ranepa-hotel.ru/privacy.html', 'https://gostinicza-akademicheskaya.bookonline24.ru/'];
const fields = ['strict-transport-security','content-security-policy','x-frame-options','x-content-type-options','referrer-policy','permissions-policy'];
for (const url of urls) {
  try {
    const res = await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(10000)});
    console.log(JSON.stringify({url,status:res.status,headers:Object.fromEntries(fields.map(key=>[key,res.headers.has(key)])),setCookie:res.headers.has('set-cookie')}));
    if (new URL(url).hostname === 'ranepa-hotel.ru') {
      const missing = fields.filter(key => !res.headers.has(key));
      if (missing.length) console.warn('::warning title=Защитные заголовки::' + url + ' — отсутствуют HTTP-заголовки ' + missing.join(', '));
    }
    await res.body?.cancel();
  } catch (e) { console.log(JSON.stringify({url,error:e.name})); }
}

// Check actual guest feedback switches using a public, read-only status endpoint.
try {
  const res = await fetch('https://academia-hotel-reviews.aderpil21.workers.dev/api/v1/guest-review',{redirect:'error',signal:AbortSignal.timeout(10000)});
  const data = await res.json();
  console.log(JSON.stringify({check:'guest-feedback-status',status:res.status,enabled:typeof data.enabled==='boolean'?data.enabled:null}));
  if (res.ok && data.enabled===true) console.warn('::warning::Guest review intake is enabled; verify legal approval and localization.');
} catch(e) { console.log(JSON.stringify({check:'guest-feedback-status',error:e.name})); }
