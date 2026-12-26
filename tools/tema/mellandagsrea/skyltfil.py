# Färdigställer skylten: lampornas sken, mjuk kant på drivan, beskärning, två storlekar.
# python skyltfil.py ut/skylt.png ut-mapp
import json,sys; import numpy as np
from PIL import Image, ImageFilter
src,ut=sys.argv[1],sys.argv[2]; a=np.asarray(Image.open(src).convert("RGBA")).astype(np.float32)/255; H,W=a.shape[:2]; lp=json.load(open(src.replace(".png",".json")))
yy,xx=np.mgrid[0:H,0:W].astype(np.float32); g=np.zeros((H,W),np.float32); r=W*.0088
for x,y in lp:
    d2=(xx-x*W)**2+(yy-y*H)**2; g+=.42*np.exp(-d2/(2*(r*1.25)**2))+.055*np.exp(-d2/(2*(r*3.4)**2))
g=np.clip(g,0,1.4)[...,None]; farg=np.array([1,.70,.36],np.float32); rgb,al=a[...,:3],a[...,3:]
rgb2=1-(1-rgb)*(1-np.clip(g*.5,0,1)*farg); utan=np.clip(g*.5,0,.55)*(1-al); alf=np.clip(al+utan,0,1); rgbf=np.where(alf>1e-4,(rgb2*al+farg*utan)/np.maximum(alf,1e-4),0)
im=Image.fromarray((np.concatenate([rgbf,alf],-1)*255+.5).astype(np.uint8),"RGBA")
x0,y0,x1,y1=Image.fromarray((al[...,0]*255).astype(np.uint8)).getbbox(); m=int(W*.012); x0,y0,x1,y1=max(0,x0-m),max(0,y0-m),min(W,x1+m),min(H,y1+m//2)
im=im.crop((x0,y0,x1,y1)); b=np.asarray(im).copy(); h,w=b.shape[:2]
# drivans nederkant tonar bort, så att den vilar på vilken bakgrund som helst
f=np.ones((h,w),np.float32); n=int(h*.030); f[-n:]*=(np.linspace(1,0,n)**.8)[:,None]; k=int(w*.028); f[int(h*.80):,:k]*=np.linspace(0,1,k)[None,:]**.8; f[int(h*.80):,-k:]*=np.linspace(1,0,k)[None,:]**.8
b[...,3]=(b[...,3]*f).astype(np.uint8); im=Image.fromarray(b,"RGBA")
for namn,bredd,q in (("rea",1120,82),("rea-liten",800,80)):
    s=im.resize((bredd,round(bredd*h/w)),Image.LANCZOS); s.save(f"{ut}/mellandag-{namn}.webp",quality=q,alpha_quality=88,method=6); s.save(f"{ut}/mellandag-{namn}.avif",quality=62,speed=3)
    import os; print(namn,s.size,os.path.getsize(f"{ut}/mellandag-{namn}.webp"),os.path.getsize(f"{ut}/mellandag-{namn}.avif"))
