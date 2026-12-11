// No tracking or guest data on the QR landing page.
try{
  const res=await fetch(new URL('assets/guest-feedback-config.json',document.baseURI),{cache:'no-store',signal:AbortSignal.timeout(4000)});
  if(res.ok){
    const config=await res.json();
    if(config.enabled===true&&typeof config.formUrl==='string'){
      const u=new URL(config.formUrl);
      if(u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash&&u.pathname==='/feedback'){
        document.querySelector('#own-review').href=u.href;
        document.querySelector('#own-link').hidden=false;
      }
    }
  }
}catch{ /* Keep the same public source links available. */ }
