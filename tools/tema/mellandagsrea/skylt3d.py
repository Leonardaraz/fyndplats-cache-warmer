# Ordet REA som skylt: röda lådbokstäver med mässingskant, varma lampor och snö på. python skylt3d.py ut/skylt.png bredd prover
import bpy, math, random, sys
import numpy as np
from shapely.geometry import LineString, Polygon, box
from shapely.ops import unary_union
UT, W, SPP = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
random.seed(4); rng = np.random.default_rng(4)
S = 0.215; h = S/2
def streck(pts, cap=2): return LineString(pts).buffer(h, cap_style=cap, join_style=2, mitre_limit=6)
def bage(cx, cy, r, a0, a1, n=28): return [(cx+r*math.cos(math.radians(a0+(a1-a0)*i/n)), cy+r*math.sin(math.radians(a0+(a1-a0)*i/n))) for i in range(n+1)]
T, B = 1-h, h
E_ = [[(h,B),(h,T)],[(h,T),(0.60,T)],[(h,0.5),(0.54,0.5)],[(h,B),(0.60,B)]]
rb=0.205; ry=T-rb
R_ = [[(h,B),(h,T)],[(h,T),(0.38,T)]+bage(0.38,ry,rb,90,-90)[1:]+[(h,T-2*rb)],[(0.36,T-2*rb),(0.58,B)]]
A_ = [[(0.40,T),(0.105,B)],[(0.40,T),(0.695,B)],[(0.215,0.335),(0.585,0.335)]]
def langre(p,q,d=.4): L=math.dist(p,q); return (q[0]+(q[0]-p[0])/L*d,q[1]+(q[1]-p[1])/L*d)
def form(sk, namn):
    if namn=="A":
        topp,v,ho=(0.40,T),(0.105,B),(0.695,B); ut=[LineString([langre(topp,v),topp,langre(topp,ho)]).buffer(h,cap_style=2,join_style=2,mitre_limit=20),streck(sk[2],2)]
    else:
        ut=[]
        for s in sk:
            p=list(s); lod=len(p)==2 and p[0][0]==p[1][0]
            if namn=="R" and p[-1][1]==B and not lod: p[-1]=langre(p[-2],p[-1])
            ut.append(streck(p,3 if lod else 2))
    return unary_union(ut).intersection(box(-1,0,3,1)).buffer(0.004,join_style=1).buffer(-0.004)
bokst=[("R",R_,0.0),("E",E_,0.80),("A",A_,1.47)]
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
def mat(namn, farg, rough=.3, metal=0, coat=0, em=None, styrka=0, sss=0):
    m=bpy.data.materials.new(namn); m.use_nodes=True; n=m.node_tree.nodes["Principled BSDF"]; n.inputs["Base Color"].default_value=(*farg,1); n.inputs["Roughness"].default_value=rough; n.inputs["Metallic"].default_value=metal
    if coat: n.inputs["Coat Weight"].default_value=coat; n.inputs["Coat Roughness"].default_value=.06
    if em: n.inputs["Emission Color"].default_value=(*em,1); n.inputs["Emission Strength"].default_value=styrka
    if sss: n.inputs["Subsurface Weight"].default_value=sss; n.inputs["Subsurface Radius"].default_value=(.05,.06,.08); n.inputs["Subsurface Scale"].default_value=.6
    return m
ROD=mat("rod",(.72,.012,.022),.32,0,1); ROD_IN=mat("rodin",(.58,.008,.016),.42,0,.5); KANT=mat("kant",(1.0,.80,.50),.34,1,0,(1,.62,.26),.22); LAMPA=mat("lampa",(1,.86,.6),.3,0,0,(1,.76,.40),10.5); SOCK=mat("sock",(1,.74,.4),.25,1); SNO=mat("sno",(.97,.98,1),.55,0,0,None,0,.35)
nt=SNO.node_tree; pb=nt.nodes["Principled BSDF"]; no=nt.nodes.new("ShaderNodeTexNoise"); no.inputs["Scale"].default_value=95; no.inputs["Detail"].default_value=6; bu=nt.nodes.new("ShaderNodeBump"); bu.inputs["Strength"].default_value=.38; bu.inputs["Distance"].default_value=.006; nt.links.new(no.outputs[0],bu.inputs["Height"]); nt.links.new(bu.outputs[0],pb.inputs["Normal"])
def kurva(poly, y0, y1, bev, m, namn):
    polys=[poly] if isinstance(poly,Polygon) else list(poly.geoms)
    c=bpy.data.curves.new(namn,"CURVE"); c.dimensions="2D"; c.fill_mode="BOTH"; c.extrude=abs(y1-y0)/2-bev; c.bevel_depth=bev; c.bevel_resolution=3
    for p in polys:
        for ring in [p.exterior,*p.interiors]:
            xy=list(ring.coords)[:-1]; s=c.splines.new("POLY"); s.points.add(len(xy)-1)
            for i,(x,y) in enumerate(xy): s.points[i].co=(x,y,0,1)
            s.use_cyclic_u=True
    o=bpy.data.objects.new(namn,c); sc.collection.objects.link(o); o.rotation_euler=(math.pi/2,0,0); o.location=(0,(y0+y1)/2,0); o.data.materials.append(m); return o
FRAM, BAK = -0.19, 0.06; delar=[]; hela=[]; snop=[]
from shapely.affinity import translate
for namn,sk,x0 in bokst:
    f=translate(form(sk,namn),x0,0); hela.append(f); inre=f.buffer(-0.030,join_style=2)
    delar.append(kurva(f.difference(inre),FRAM,BAK,.006,ROD,namn+"skal"))
    list_=f.buffer(.001).difference(f.buffer(-0.030,join_style=2)); delar.append(kurva(list_.buffer(-.004,join_style=2),FRAM-.012,FRAM-.001,.004,KANT,namn+"kant"))
    delar.append(kurva(inre.buffer(.004),FRAM+.085,BAK-.01,.002,ROD_IN,namn+"botten"))
    lampor=[]
    for s in sk:
        l=LineString(s); n=max(1,round(l.length/.099))
        for i in range(n+1):
            p=l.interpolate(i/n,normalized=True); q=(p.x+x0,p.y)
            if inre.buffer(-.045).contains(translate(p,x0,0)) and all(math.dist(q,k)>.068 for k in lampor): lampor.append(q)
    for (x,z) in lampor:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=20,ring_count=12,radius=.0265,location=(x,FRAM+.052,z)); o=bpy.context.object; o.data.materials.append(LAMPA); bpy.ops.object.shade_smooth()
        bpy.ops.mesh.primitive_cylinder_add(vertices=24,radius=.030,depth=.03,location=(x,FRAM+.078,z),rotation=(math.pi/2,0,0)); bpy.context.object.data.materials.append(SOCK)
    # snö: alla ytor som vetter uppåt (för ett hål vänder ytan mot hålet)
    for ring,tecken in [(f.exterior,1),*[(r,-1) for r in f.interiors]]:
        xy=list(ring.coords); tecken*=1 if ring.is_ccw else -1
        # slå ihop små segment till ett vågrätt spann, så att snön tunnas ut bara i ändarna
        seg=[]
        for (ax,az),(bx,bz) in zip(xy,xy[1:]):
            L=math.hypot(bx-ax,bz-az)
            if L>1e-6: seg.append((ax,az,bx,bz,L,-(bx-ax)/L*tecken))
        bra=[q[5]>.5 and q[1]>.02 for q in seg]; n=len(seg); start=next((i for i in range(n) if bra[i] and not bra[i-1]),0); i=0; sp=[]
        while i<n:
            j=(start+i)%n
            if bra[j]: (sp[-1] if sp and sp[-1][1]==i-1 else sp.append([[],i]) or sp[-1])[0].append(seg[j]); sp[-1][1]=i
            i+=1
        for grupp,_ in sp:
            tot=sum(q[4] for q in grupp); gatt=0
            for ax,az,bx,bz,L,nz in grupp:
                for k in range(max(1,int(L/.010))):
                    t=(k+.5)/max(1,int(L/.010)); e=min(gatt+t*L,tot-gatt-t*L); snop.append((ax+(bx-ax)*t,az+(bz-az)*t,min(1,(e+.018)/.075)*(.66 if az<.9 else 1)*nz))
                gatt+=L
v0=[];f0=[]
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=1); ico=bpy.context.object; iv=np.array([v.co[:] for v in ico.data.vertices]); iff=np.array([p.vertices[:] for p in ico.data.polygons]); bpy.data.objects.remove(ico)
def brus(x,y,s=1): return .5+.5*math.sin(x*23.1*s+1.3)*math.cos(y*31.7*s+x*11.9*s)
for (x,z,k) in snop:
    for yy in np.linspace(FRAM-.004,BAK-.02,8):
        if rng.random()<.12: continue
        tj=(.018+.034*brus(x,yy)+.022*brus(x+3,yy*2,.37))*k; r=.016+tj*.55
        c=np.array([x+rng.normal(0,.003),yy+rng.normal(0,.004),z+tj*.42-.004]); v0.append(iv*np.array([r*1.15,r*1.1,max(.010,tj*.72)])+c); f0.append(iff+len(iv)*(len(v0)-1))
me=bpy.data.meshes.new("sno"); me.from_pydata(np.concatenate(v0).tolist(),[],np.concatenate(f0).tolist()); so=bpy.data.objects.new("sno",me); sc.collection.objects.link(so); so.data.materials.append(SNO)
m=so.modifiers.new("r","REMESH"); m.mode="VOXEL"; m.voxel_size=.0085 if W>900 else .011; m.use_smooth_shade=True; s2=so.modifiers.new("s","SMOOTH"); s2.factor=.6; s2.iterations=5
tx=bpy.data.textures.new("t","CLOUDS"); tx.noise_scale=.05; d=so.modifiers.new("d","DISPLACE"); d.texture=tx; d.strength=.010; d.mid_level=.5
# drivan under bokstäverna: en höjdkarta med brus, kapad där den når marken
def fbm(X,Y,fro,okt=5):
    r=np.random.default_rng(fro); Z=np.zeros_like(X); amp=1; frek=1; tot=0
    for _ in range(okt):
        n=64; G=r.random((n,n)); u=(X*frek)%n; v=(Y*frek)%n; i0=u.astype(int)%n; j0=v.astype(int)%n; fu=u-np.floor(u); fv=v-np.floor(v); fu=fu*fu*(3-2*fu); fv=fv*fv*(3-2*fv); i1=(i0+1)%n; j1=(j0+1)%n
        Z+=amp*((G[i0,j0]*(1-fu)+G[i1,j0]*fu)*(1-fv)+(G[i0,j1]*(1-fu)+G[i1,j1]*fu)*fv); tot+=amp; amp*=.5; frek*=2.03
    return Z/tot
nx_,ny_=(1100,470) if W>900 else (420,190); X,Y=np.meshgrid(np.linspace(-.46,2.72,nx_),np.linspace(-.80,.50,ny_),indexing="ij"); cx=1.13
ox=np.clip(1-np.abs((X-cx)/1.52)**3.2,0,1); oy=np.clip(1-np.abs((Y+.13)/.56)**2.1,0,1); fot=[(0,.215),(.47,.70),(.80,1.51),(1.47,1.70),(2.04,2.28)]
dx=np.min([np.maximum(np.maximum(a-X,X-b),0) for a,b in fot],axis=0); dy=np.maximum(np.maximum(FRAM-Y,Y-BAK),0); da=np.hypot(dx,dy)
Z=.105*ox**.8*oy**.9*(.55+.9*fbm(X*1.7+9,Y*2.3+4,11,4))+.050*np.exp(-(da/.075)**2)*ox+.020*(fbm(X*9,Y*9,5,4)-.5)*np.sqrt(ox*oy)-.030
idx=np.arange(nx_*ny_).reshape(nx_,ny_); q=np.stack([idx[:-1,:-1],idx[1:,:-1],idx[1:,1:],idx[:-1,1:]],-1).reshape(-1,4); zz=Z.reshape(-1); q=q[zz[q].max(1)>.0]
gm=bpy.data.meshes.new("driva"); gm.from_pydata(np.stack([X.reshape(-1),Y.reshape(-1),np.maximum(zz,-.004)],1).tolist(),[],q.tolist()); go=bpy.data.objects.new("driva",gm); sc.collection.objects.link(go); go.data.materials.append(SNO)
for p in gm.polygons: p.use_smooth=True
# ljus och kamera
def yta(namn,plats,mal,storlek,watt,farg):
    l=bpy.data.lights.new(namn,"AREA"); l.shape="DISK"; l.size=storlek; l.energy=watt; l.color=farg; o=bpy.data.objects.new(namn,l); sc.collection.objects.link(o); o.location=plats
    from mathutils import Vector; o.rotation_euler=(Vector(mal)-Vector(plats)).to_track_quat("-Z","Y").to_euler()
yta("huvud",(-1.2,-3.0,3.2),(1.1,0,.5),1.6,118,(1,.97,.94)); yta("fyll",(4.2,-3.4,1.4),(1.1,0,.4),2.6,40,(.93,.95,1)); yta("himmel",(1.1,-1.6,3.6),(1.1,-.3,0),2.4,46,(.80,.89,1)); yta("kant",(2.6,2.2,2.6),(1.1,0,.7),1.2,95,(.80,.89,1)); yta("kant2",(-1.8,1.8,1.6),(.5,0,.6),1.0,42,(1,.55,.42))
w=bpy.data.worlds.new("w"); sc.world=w; w.use_nodes=True; w.node_tree.nodes["Background"].inputs[0].default_value=(.34,.27,.31,1); w.node_tree.nodes["Background"].inputs[1].default_value=.62
cam=bpy.data.cameras.new("k"); cam.lens=85; ko=bpy.data.objects.new("k",cam); sc.collection.objects.link(ko); from mathutils import Vector
ko.location=(-.55,-7.4,.72); ko.rotation_euler=(Vector((1.115,0,.505))-ko.location).to_track_quat("-Z","Y").to_euler(); sc.camera=ko
FORM=(1500,730); sc.render.resolution_x=W; sc.render.resolution_y=int(W*FORM[1]/FORM[0]); sc.render.film_transparent=True; cam.sensor_width=36
sc.render.engine="CYCLES"; sc.cycles.samples=SPP; sc.cycles.use_denoising=True; sc.cycles.denoiser="OPENIMAGEDENOISE"; sc.cycles.max_bounces=6; sc.render.threads_mode="FIXED"; sc.render.threads=4
sc.view_settings.view_transform="Khronos PBR Neutral"; sc.view_settings.exposure=-.15; sc.render.image_settings.file_format="PNG"; sc.render.image_settings.color_mode="RGBA"; sc.render.image_settings.color_depth="16"; sc.render.filepath=UT
bpy.context.view_layer.update()
import json; from bpy_extras.object_utils import world_to_camera_view as wc
lp=[]
for o in sc.objects:
    if o.type=="MESH" and o.data.materials and o.data.materials[0] is not None and o.data.materials[0].name.startswith("lampa"):
        q=wc(sc,ko,o.location); lp.append([q.x,1-q.y])
json.dump(lp,open(UT.replace(".png",".json"),"w"))
bpy.ops.render.render(write_still=True)
