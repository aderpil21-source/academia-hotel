const exit=document.createElement('button')
exit.textContent='Выйти'
document.querySelector('header').append(exit)
async function logout(){
 let dest=document.querySelector('#article')&&!document.querySelector('a[href="studio.html"]')?'/newsroom':'/'
 try{const r=await fetch('/logout',{method:'POST'});if(r.status===200&&location.hostname!=='127.0.0.1')dest='/cdn-cgi/access/logout'}finally{location.replace(dest)}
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
  if(!r.ok)location.replace(location.pathname==='/editor.html'?'/newsroom':'/')
 }catch{document.body.replaceChildren()}
},30000)

export function review(type,data){
 const d=document.createElement('dialog')
 const text=document.createElement('p')
 text.textContent='Изменения ещё не опубликованы. Скопируйте текст и замените им содержимое файла в GitHub. Проверьте разницу перед Commit changes. Если файл изменился, обновите редактор и повторите правки.'
 const area=document.createElement('textarea')
 area.readOnly=true
 area.value=JSON.stringify(data,null,2)+'\n'
 area.setAttribute('aria-label','Содержимое файла')
 const copy=document.createElement('button')
 copy.textContent='Скопировать'
 copy.onclick=async()=>{area.select();try{await navigator.clipboard.writeText(area.value);copy.textContent='Скопировано'}catch{copy.textContent='Скопируйте выделенный текст вручную'}}
 const a=document.createElement('a')
 a.href='https://github.com/aderpil21-source/academia-hotel/edit/main/assets/'+type+'.json'
 a.target='_blank'
 a.rel='noopener noreferrer'
 a.textContent=' Открыть '+type+'.json в GitHub '
 const close=document.createElement('button')
 close.textContent='Закрыть'
 close.onclick=()=>d.close()
 d.onclose=()=>d.remove()
 d.append(text,area,copy,a,close)
 document.body.append(d)
 d.showModal()
}
