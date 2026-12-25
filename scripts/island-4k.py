"""Remake the island 4x larger with Real-ESRGAN (CPU, ~20 min) and write public/world/island-4k-*.webp.
Input: .data/esr/work/clean.png from island-hd.py. Model: RealESRGAN_x4plus.pth (github.com/xinntao/Real-ESRGAN, BSD-3) in .data/esr/model."""
import time, numpy as np, torch, torch.nn as nn, torch.nn.functional as F
from PIL import Image, ImageFilter
class RDB(nn.Module):
    def __init__(s,n=64,g=32):
        super().__init__()
        for i in range(5): setattr(s,f'conv{i+1}',nn.Conv2d(n+i*g,g if i<4 else n,3,1,1))
    def forward(s,x):
        f=[x]
        for i in range(4): f.append(F.leaky_relu(getattr(s,f'conv{i+1}')(torch.cat(f,1)),.2))
        return s.conv5(torch.cat(f,1))*.2+x
class RRDB(nn.Module):
    def __init__(s): super().__init__(); s.rdb1,s.rdb2,s.rdb3=RDB(),RDB(),RDB()
    def forward(s,x): return s.rdb3(s.rdb2(s.rdb1(x)))*.2+x
class Net(nn.Module):
    def __init__(s):
        super().__init__(); c=lambda a,b:nn.Conv2d(a,b,3,1,1)
        s.conv_first=c(3,64); s.body=nn.Sequential(*[RRDB() for _ in range(23)]); s.conv_body=c(64,64); s.conv_up1=c(64,64); s.conv_up2=c(64,64); s.conv_hr=c(64,64); s.conv_last=c(64,3)
    def forward(s,x):
        l=lambda v:F.leaky_relu(v,.2); f=s.conv_first(x); f=f+s.conv_body(s.body(f))
        for u in (s.conv_up1,s.conv_up2): f=l(u(F.interpolate(f,scale_factor=2,mode='nearest')))
        return s.conv_last(l(s.conv_hr(f)))
net=Net(); net.load_state_dict(torch.load('.data/esr/model/RealESRGAN_x4plus.pth',map_location='cpu',weights_only=True)['params_ema']); net.eval()
def up(im,tile=192,pad=16,log=False,mask=None):
    a=torch.from_numpy(np.asarray(im.convert('RGB')).copy()).permute(2,0,1)[None].float()/255; _,_,h,w=a.shape
    a=F.pad(a,(pad,pad,pad,pad),mode='reflect'); out=np.zeros((h*4,w*4,3),'uint8'); t0=time.time()
    with torch.inference_mode():
        for y in range(0,h,tile):
            for x in range(0,w,tile):
                th,tw=min(tile,h-y),min(tile,w-x)
                if mask is not None and not mask[y:y+th,x:x+tw].any(): continue
                o=net(a[:,:,y:y+th+2*pad,x:x+tw+2*pad])[0,:,pad*4:(pad+th)*4,pad*4:(pad+tw)*4]
                out[y*4:(y+th)*4,x*4:(x+tw)*4]=(o.clamp(0,1)*255).round().byte().permute(1,2,0).numpy()
            if log: print(y,round(time.time()-t0),flush=True)
    return Image.fromarray(out)
cl=Image.open('.data/esr/work/clean.png'); big=up(cl,log=True,mask=np.asarray(cl)[...,3])
a=np.asarray(cl.getchannel('A').resize(big.size,Image.BICUBIC).filter(ImageFilter.GaussianBlur(2))).astype(float)/255
a=np.clip((a-.5)*2.2+.42,0,1)   # a clean outline instead of a stretched soft one
im=big.copy(); im.putalpha(Image.fromarray((a*255).astype('uint8')))
pm=np.asarray(im).astype('float32'); pm[...,:3]*=pm[...,3:]/255; pm=Image.fromarray(pm.round().clip(0,255).astype('uint8'),'RGBA')
for w,q in ((3200,82),(1800,84),(900,84)):
    s=np.asarray(pm.resize((w,round(w*1131/1600)),Image.LANCZOS)).astype('float32'); al=s[...,3:]
    rgb=np.where(al>0,s[...,:3]*255/np.maximum(al,1),0).clip(0,255).astype('uint8')
    o=Image.fromarray(rgb).filter(ImageFilter.UnsharpMask(.8,55,1)); o.putalpha(Image.fromarray(al[...,0].astype('uint8')))
    o.save(f'public/world/island-4k-{w}.webp',quality=q,method=6)
