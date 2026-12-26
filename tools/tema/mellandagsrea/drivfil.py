# Drivan tonar mot helt vitt nedåt, så att sidan tar vid utan kant. python drivfil.py ut/driva.png ut-mapp
import sys,os; import numpy as np; from PIL import Image
a=np.asarray(Image.open(sys.argv[1]).convert("RGBA")).astype(np.float32)/255; H,W=a.shape[:2]; al=a[...,3]; topp=[int(np.argmax(al[:,x]>.5)) for x in range(W)]; bott=[H-1-int(np.argmax(al[::-1,x]>.5)) for x in range(W)]
y0=max(0,min(topp)-2); y1=min(bott)-3; b=a[y0:y1].copy(); h=b.shape[0]; t=np.linspace(0,1,h)[:,None,None]; v=np.clip((t-.42)/.5,0,1); v=v*v*(3-2*v); rgb=b[...,:3]*(1-v)+v
b[...,:3]=rgb; im=Image.fromarray((np.clip(b,0,1)*255+.5).astype(np.uint8),"RGBA"); print(im.size,"topp spann",min(topp),max(topp))
im.save(f"{sys.argv[2]}/snodriva.webp",quality=80,alpha_quality=90,method=6); im.save(f"{sys.argv[2]}/snodriva.avif",quality=58,speed=3); print(os.path.getsize(f"{sys.argv[2]}/snodriva.webp"),os.path.getsize(f"{sys.argv[2]}/snodriva.avif"))
