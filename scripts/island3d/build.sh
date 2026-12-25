# Renders the 3D island (four parts, ~7 min) and writes public/world/island-3d-*.webp. Run from the repo root.
set -e
mkdir -p .data/island3d
for t in "a 0,0,500,353.5" "b 500,0,1000,353.5" "c 0,353.5,500,707" "d 500,353.5,1000,707"; do set -- $t; node scripts/island3d/render.mjs .data/island3d/t$1.png 1800 20 48 "$2"; done
python - <<'PY'
from PIL import Image
q=[Image.open(f'.data/island3d/t{k}.png').convert('RGBA') for k in 'abcd']; w,h=q[0].size; o=Image.new('RGBA',(w*2,h*2))
for i,t in enumerate(q): o.paste(t,((i%2)*w,(i//2)*h))
import numpy as np
from PIL import ImageFilter
a=np.asarray(o).astype('float32').copy(); a[...,:3]*=a[...,3:]/255; pm=Image.fromarray(a.round().astype('uint8'),'RGBA')
for w,q in ((3200,84),(1800,86),(900,86)):
    s=np.asarray(pm.resize((w,round(w*1131/1600)),Image.LANCZOS)).astype('float32'); al=s[...,3:]; rgb=np.where(al>0,s[...,:3]*255/np.maximum(al,1),0).clip(0,255).astype('uint8')
    i=Image.fromarray(rgb).filter(ImageFilter.UnsharpMask(.6,35,1)); i.putalpha(Image.fromarray(al[...,0].astype('uint8'))); i.save(f'public/world/island-3d-{w}.webp',quality=q,method=6)
PY
