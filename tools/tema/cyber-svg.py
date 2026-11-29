# Cyber Monday-temats tre vektorbilder (Leonard 2026-11-29): ordet CYBER i 3D,
# neonrutnätet som golv och blixten. Ritas om med
#
#   python3 -I tools/tema/cyber-svg.py public/tema
#
# och checkas in. Stilen som använder dem står sist i app/sasongstema.css.
import sys, os
ut = sys.argv[1]

def poly(pts):
    return "M" + " L".join(f"{x:g} {y:g}" for x, y in pts) + " Z"

# Bokstäverna på ett rutnät, höjd 100, kant 20–22. Fasade hörn ger den
# tekniska formen; B och R har hål (evenodd).
C = [(12,0),(80,0),(80,20),(27,20),(22,25),(22,75),(27,80),(80,80),(80,100),(12,100),(0,88),(0,12)]
Y = [(0,0),(24,0),(42,31),(60,0),(84,0),(53,53),(53,100),(31,100),(31,53)]
B = [(0,0),(66,0),(80,14),(80,38),(71,50),(80,62),(80,86),(66,100),(0,100)]
B_hal = [[(22,20),(58,20),(58,40),(22,40)], [(22,60),(58,60),(58,80),(22,80)]]
E = [(0,0),(72,0),(72,20),(22,20),(22,40),(62,40),(62,60),(22,60),(22,80),(72,80),(72,100),(0,100)]
R = [(0,0),(66,0),(80,14),(80,46),(68,58),(83,100),(59,100),(46,62),(22,62),(22,100),(0,100)]
R_hal = [[(22,20),(58,20),(58,42),(22,42)]]

def flytta(pts, dx):
    return [(x + dx, y) for x, y in pts]

d = []
for form, hal, x0 in [(C, [], 0), (Y, [], 92), (B, B_hal, 188), (E, [], 280), (R, R_hal, 364)]:
    d.append(poly(flytta(form, x0)) + "".join(poly(flytta(h, x0)) for h in hal))
ORD = " ".join(d)

# Djupet: K lager bakåt och nedåt åt höger, från violett närmast till nattblått längst bak.
K, DX, DY = 14, 0.62, 0.95
def mix(a, b, t):
    return "#" + "".join(f"{round(int(a[i:i+2],16)*(1-t) + int(b[i:i+2],16)*t):02X}" for i in (1, 3, 5))
lager = []
for i in range(K, 0, -1):
    t = (i - 1) / (K - 1)
    f = mix("#3B2A9E", "#060821", t)
    extra = ' stroke="#8B5CF6" stroke-opacity=".55" stroke-width="1.2"' if i == K else ""
    lager.append(f'<use href="#o" x="{i*DX:.2f}" y="{i*DY:.2f}" fill="{f}"{extra}/>')

ord_svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 -6 470 126" role="img" aria-hidden="true">
<style>use,path{{vector-effect:non-scaling-stroke}}</style>
<defs>
<path id="o" fill-rule="evenodd" d="{ORD}"/>
<linearGradient id="yta" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="100">
<stop offset="0" stop-color="#2D5BB4"/><stop offset=".42" stop-color="#14205E"/><stop offset="1" stop-color="#0C0A33"/>
</linearGradient>
<linearGradient id="glans" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="100">
<stop offset="0" stop-color="#C9FBFF" stop-opacity=".4"/><stop offset=".13" stop-color="#7DEBFF" stop-opacity=".12"/><stop offset=".26" stop-color="#7DEBFF" stop-opacity="0"/>
</linearGradient>
<linearGradient id="kant" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="460" y2="100">
<stop offset="0" stop-color="#A5F3FC"/><stop offset=".55" stop-color="#67E8F9"/><stop offset="1" stop-color="#C4B5FD"/>
</linearGradient>
<pattern id="rader" width="8" height="5" patternUnits="userSpaceOnUse"><rect width="8" height="1" fill="#67E8F9" fill-opacity=".10"/></pattern>
</defs>
{"".join(lager)}
<use href="#o" fill="none" stroke="#38BDF8" stroke-opacity=".28" stroke-width="7"/>
<use href="#o" fill="url(#yta)"/>
<use href="#o" fill="url(#rader)"/>
<use href="#o" fill="url(#glans)"/>
<use href="#o" fill="none" stroke="url(#kant)" stroke-width="1.5"/>
</svg>
'''

# Golvet: ett perspektivrutnät mot en flyktpunkt mitt på horisonten (överkanten).
# Bilden sträcks till elementets mått (preserveAspectRatio none) och strecken
# är lika tunna överallt (non-scaling-stroke); djupet syns i att de tonar bort.
W, H, VX = 2000, 400, 1000
ner = []
for k in range(-60, 61):
    xb = VX + k * 110
    ner.append(f"M{VX} 0L{xb} {H}")
tvars = []
i = 1
while True:
    y = H / (1 + i * 0.42)
    if y < 26: break
    tvars.append(f"M0 {y:.1f}H{W}")
    i += 1
golv_svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="none" aria-hidden="true">
<style>path{{vector-effect:non-scaling-stroke;fill:none}}</style>
<defs>
<linearGradient id="d" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="{H}">
<stop offset="0" stop-color="#5EEBFF" stop-opacity="0"/><stop offset=".1" stop-color="#5EEBFF" stop-opacity=".04"/>
<stop offset=".38" stop-color="#5EEBFF" stop-opacity=".34"/><stop offset="1" stop-color="#5EEBFF" stop-opacity=".8"/>
</linearGradient>
<linearGradient id="h" x1="0" y1="0" x2="1" y2="0">
<stop offset=".08" stop-color="#A78BFA" stop-opacity="0"/><stop offset=".32" stop-color="#A78BFA" stop-opacity=".75"/>
<stop offset=".5" stop-color="#E0FBFF"/><stop offset=".68" stop-color="#A78BFA" stop-opacity=".75"/><stop offset=".92" stop-color="#A78BFA" stop-opacity="0"/>
</linearGradient>
<path id="n" d="{''.join(ner)}{''.join(tvars)}"/>
</defs>
<use href="#n" stroke="url(#d)" stroke-width="5" opacity=".16"/>
<use href="#n" stroke="url(#d)" stroke-width="1.2"/>
<path d="M0 1H{W}" stroke="url(#h)" stroke-width="7" opacity=".35"/>
<path d="M0 1H{W}" stroke="url(#h)" stroke-width="1.6"/>
</svg>
'''

blixt_svg = '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" role="img" aria-hidden="true">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E9FDFF"/><stop offset=".5" stop-color="#67E8F9"/><stop offset="1" stop-color="#A78BFA"/></linearGradient></defs>
<path fill="url(#g)" d="M11.6 0L3 11.4h5.7L7.4 20 17 7.9h-5.9z"/>
</svg>
'''
for namn, data in [("cyber-ord.svg", ord_svg), ("cyber-golv.svg", golv_svg), ("cyber-blixt.svg", blixt_svg)]:
    with open(os.path.join(ut, namn), "w") as f:
        f.write(data)
    print(namn, len(data.encode()), "byte")
