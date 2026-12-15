// Read-only production checks. Do not output cookie values, credentials or response bodies.
const urls = ['https://ranepa-hotel.ru/', 'https://ranepa-hotel.ru/privacy.html', 'https://gostinicza-akademicheskaya.bookonline24.ru/'];
const fields = ['strict-transport-security','content-security-policy','x-frame-options','x-content-type-options','referrer-policy','permissions-policy'];
for (const url of urls) {
  try {
    const res = await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(10000)});
    console.log(JSON.stringify({url,status:res.status,headers:Object.fromEntries(fields.map(key=>[key,res.headers.has(key)])),setCookie:res.headers.has('set-cookie')}));
    await res.body?.cancel();
  } catch (e) { console.log(JSON.stringify({url,error:e.name})); }
}
