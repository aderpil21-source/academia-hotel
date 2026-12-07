from pathlib import Path
from urllib.request import Request, urlopen
from PIL import Image, ImageEnhance, ImageOps
import io, re, base64

p=Path("index.html")
html=p.read_text(encoding="utf-8")
out=Path("assets")
out.mkdir(exist_ok=True)

# Preserve the existing academy crest, straighten the separator and frame the city.
def fix_logo(match):
    svg=base64.b64decode(match.group(1)).decode("utf-8")
    svg=svg.replace('<path d="M211 30h8l-9 183h-8z" fill="#CA0F3E"/>',
                    '<rect x="208" y="30" width="7" height="183" fill="#29345B"/>')
    svg=svg.replace('fill="#CA0F3E">КАЛИНИНГРАД</text>',
                    'fill="#29345B">КАЛИНИНГРАД</text>')
    svg=svg.replace('<text x="243" y="209"', '<rect x="240" y="183" width="276" height="36" fill="none" stroke="#29345B" stroke-width="2.5"/><text x="251" y="209"')
    (out/"hotel-logo.svg").write_text(svg,encoding="utf-8")
    return 'src="assets/hotel-logo.svg"'
html=re.sub(r'src="data:image/svg\+xml;base64,([A-Za-z0-9+/=]+)"',fix_logo,html)
html=html.replace('transform:skewX(-12deg)','transform:none')

# Verified hotel listing photographs; store in the deployed artifact, not hotlinks.
photos=[
 ("single",["https://akademicheskaya-kaliningrad.megotel.ru/images/hotels/44338/b2e4f92a4db51.jpg","https://cdn.worldota.net/t/1024x768/ostrovok/28/08/2808f833a52d69e35c4cb68125b4b1d74258e338.jpeg"]),
 ("double",["https://travelandia.ru/data/l-4b781cbc9df5544b38c65684f29c1930.jpg","https://888travel.ru/images/stories/kaliningrad/gost/akademicheskaya/04.jpg"]),
 ("comfort",["https://uploads2.stells.info/i2avDEiwbhjR4WMHXnoQuz-3v0s%3D/952x600/jpg/c/9b/c9b33a630cd16d361757967789c7464f.jpg"])
]
for name,urls in photos:
    success=False
    for url in urls:
        try:
            req=Request(url,headers={"User-Agent":"Mozilla/5.0","Accept":"image/avif,image/webp,image/jpeg,image/png,*/*"})
            with urlopen(req,timeout=25) as r: data=r.read(15_000_001)
            if len(data)>15_000_000: raise ValueError("Image too large")
            im=ImageOps.exif_transpose(Image.open(io.BytesIO(data))).convert("RGB")
            if min(im.size)<180: raise ValueError("Image too small")
            im.thumbnail((1800,1800))
            im=ImageEnhance.Brightness(im).enhance(1.05)
            im=ImageEnhance.Contrast(im).enhance(1.03)
            im=ImageEnhance.Color(im).enhance(.9)
            path=out/(name+".webp")
            im.save(path,"WEBP",quality=92)
            for source in urls: html=html.replace(source,path.as_posix())
            print("Cached",name,im.size,flush=True)
            success=True
            break
        except Exception as e: print("Could not cache",name,str(e),flush=True)
    if not success: print("WARNING: external fallback remains for",name,flush=True)
p.write_text(html,encoding="utf-8")
