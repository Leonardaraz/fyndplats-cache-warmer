# Snöflingorna som SVG, i rutor som går att lägga kant i kant. python3 flingor.py ut-mapp
import random,sys
ut=sys.argv[1]
def flingor(namn,sida,antal,r0,r1,a0,a1,fro,mjuk):
    r=random.Random(fro); c=[]
    for _ in range(antal):
        x,y,q,o=r.uniform(0,sida),r.uniform(0,sida),r.uniform(r0,r1),r.uniform(a0,a1)
        for dx in (0,sida if x<q*2 else -sida if x>sida-q*2 else 0):
            for dy in (0,sida if y<q*2 else -sida if y>sida-q*2 else 0):
                s=f'<circle cx="{x+dx:.0f}" cy="{y+dy:.0f}" r="{q:.1f}" opacity="{o:.2f}"/>'
                if s not in c: c.append(s)
    g=f'<defs><radialGradient id="g"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>' if mjuk else ''
    open(f"{ut}/{namn}.svg","w").write(f'<svg xmlns="http://www.w3.org/2000/svg" width="{sida}" height="{sida}" viewBox="0 0 {sida} {sida}">{g}<g fill="{"url(#g)" if mjuk else "#fff"}">{"".join(c)}</g></svg>')
flingor("sno-langt",560,46,.7,1.5,.35,.8,3,False); flingor("sno-nara",640,17,2.2,5.2,.45,.9,8,True)
