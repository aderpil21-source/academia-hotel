from pathlib import Path
from urllib.request import Request, urlopen
from PIL import Image, ImageEnhance, ImageOps
import io
p=Path("index.html")
html=p.read_text(encoding="utf-8")
out=Path("assets")
out.mkdir(exist_ok=True)
photos=[
 ("single",["https://cdn.worldota.net/t/1024x768/ostrovok/28/08/2808f833a52d69e35c4cb68125b4b1d74258e338.jpeg","https://akademicheskaya-kaliningrad.megotel.ru/images/hotels/44338/b2e4f92a4db51.jpg"]),
 ("double",["https://travelandia.ru/data/l-4b781cbc9df5544b38c65684f29c1930.jpg","https://888travel.ru/images/stories/kaliningrad/gost/akademicheskaya/04.jpg"]),
 ("comfort",["https://uploads2.stells.info/i2avDEiwbhjR4WMHXnoQuz-3v0s%3D/952x600/jpg/c/9b/c9b33a630cd16d361757967789c7464f.jpg"])
]
for name,urls in photos:
 for url in urls:
  try:
   req=Request(url,headers={"User-Agent":"Mozilla/5.0","Accept":"image/*"})
   with urlopen(req,timeout=20) as r: data=r.read(15_000_001)
   if len(data)>15_000_000: raise ValueError("Image too large")
   im=ImageOps.exif_transpose(Image.open(io.BytesIO(data))).convert("RGB")
   if min(im.size)<180: raise ValueError("Image too small")
   im.thumbnail((1800,1800))
   im=ImageEnhance.Brightness(im).enhance(1.05)
   im=ImageEnhance.Contrast(im).enhance(1.03)
   im=ImageEnhance.Color(im).enhance(.9)
   path=out/(name+".webp")
   im.save(path,"WEBP",quality=92)
   for source in urls: html=html.replace(source,str(path))
   print("Cached",name,im.size)
   break
  except Exception as e: print("Could not cache",name,str(e))
p.write_text(html,encoding="utf-8")
