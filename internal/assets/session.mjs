const exit=document.createElement('button')
exit.textContent='Выйти'
document.querySelector('header').append(exit)
async function logout(){
 try{await fetch('/logout',{method:'POST'})}finally{location.replace(location.hostname==='127.0.0.1'?'/':'/cdn-cgi/access/logout')}
}
exit.onclick=logout
let timer
function active(){
 clearTimeout(timer)
 timer=setTimeout(logout,900000)
}
active()
for(const event of ['pointerdown','keydown'])window.addEventListener(event,active)
setInterval(async()=>{
 try{
  const r=await fetch('/session',{cache:'no-store'})
  if(!r.ok)location.replace('/')
 }catch{document.body.replaceChildren()}
},30000)
