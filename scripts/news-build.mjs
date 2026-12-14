import {readFile,writeFile} from 'node:fs/promises'
import {validate,ordered,render,escape as e} from '../assets/news.mjs'
export async function publish(dir){
 const list=ordered(validate(JSON.parse(await readFile(dir+'/assets/news.json','utf8'))))
 const src=await readFile(dir+'/news.html','utf8')
 const grid=/<div class="route news-grid">.*?<\/div>/s
 if(!grid.test(src))throw Error('News template missing')
 await writeFile(dir+'/news.html',src.replace(grid,()=>'<div class="route news-grid">'+list.map(a=>render(a)).join('')+'</div>'))
 let urls=''
 for(const a of list){
  const file='news-'+a.id+'.html', url='https://ranepa-hotel.ru/'+file
  const schema=JSON.stringify({'@context':'https://schema.org','@type':'Article',headline:a.title,description:a.seo||a.lead,url,mainEntityOfPage:url,...(a.date?{datePublished:a.date}:{}),publisher:{'@type':'Organization',name:'Гостиница «Академическая»'}}).replaceAll('<','\\u003c')
  const head='<script type="application/ld+json">'+schema+'</script>'+'<title>'+e(a.title)+' | Академическая</title><link rel="canonical" href="'+url+'"><meta name="description" content="'+e(a.seo||a.lead)+'"><meta property="og:type" content="article"><meta property="og:title" content="'+e(a.title)+'"><meta property="og:description" content="'+e(a.lead)+'"><meta property="og:url" content="'+url+'"><meta property="og:image" content="https://ranepa-hotel.ru/assets/'+(a.cover?'gallery/'+a.cover+'.webp':'hotel-hero.webp')+'">'
  const page=src.replace(/<title>.*?(?=<link rel="stylesheet")/s,()=>head).replace(/<main .*?<\/main>/s,()=>'<main id="home" tabindex="-1"><section class="section"><div class="wrap">'+render(a,true)+'</div></section></main>').replaceAll('href="#news"','href="news.html"')
  await writeFile(dir+'/'+file,page)
  urls+='<url><loc>'+url+'</loc></url>\n'
 }
 const map=await readFile(dir+'/sitemap.xml','utf8')
 await writeFile(dir+'/sitemap.xml',map.replace('</urlset>',urls+'</urlset>'))
}
