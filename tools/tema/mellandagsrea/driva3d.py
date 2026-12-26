# Snödrivan längst ner i hjälten: bred, låg, vit. python driva3d.py ut.png bredd prover
import bpy, math, sys; import numpy as np; from mathutils import Vector
UT,W,SPP=sys.argv[1],int(sys.argv[2]),int(sys.argv[3])
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
P=16.0   # drivan går runt efter 16 enheter, precis kamerans bredd: bilden kan läggas kant i kant
def fbm(X,Y,nx0,fy,fro,okt=3):
    r=np.random.default_rng(fro); Z=np.zeros_like(X); amp=1; tot=0
    for o in range(okt):
        n=nx0*2**o; G=r.random((n,64)); u=(X/P*n)%n; v=(Y*fy*2**o)%64; i0=np.floor(u).astype(int)%n; j0=np.floor(v).astype(int)%64; fu=u-np.floor(u); fv=v-np.floor(v); fu=fu*fu*(3-2*fu); fv=fv*fv*(3-2*fv); i1=(i0+1)%n; j1=(j0+1)%64
        Z+=amp*((G[i0,j0]*(1-fu)+G[i1,j0]*fu)*(1-fv)+(G[i0,j1]*(1-fu)+G[i1,j1]*fu)*fv); tot+=amp; amp*=.5
    return Z/tot
B=20.0; nx,ny=(1900,300) if W>1300 else (900,160)
X,Y=np.meshgrid(np.linspace(-B/2,B/2,nx),np.linspace(-1.2,3.4,ny),indexing="ij")
Z=.66*fbm(X,Y,6,.42,21)+.38*fbm(X,Y,15,1.1,4)+.085*fbm(X,Y,42,2.6,9)+.010*fbm(X,Y,208,13,2,1)
Z*=np.clip((Y+1.2)/1.6,0,1)**.6*.35+.65; Z-=.42
idx=np.arange(nx*ny).reshape(nx,ny); q=np.stack([idx[:-1,:-1],idx[1:,:-1],idx[1:,1:],idx[:-1,1:]],-1).reshape(-1,4)
m=bpy.data.meshes.new("d"); m.from_pydata(np.stack([X.reshape(-1),Y.reshape(-1),Z.reshape(-1)],1).tolist(),[],q.tolist()); o=bpy.data.objects.new("d",m); sc.collection.objects.link(o)
m.polygons.foreach_set("use_smooth",[True]*len(m.polygons))
M=bpy.data.materials.new("sno"); M.use_nodes=True; nt=M.node_tree; p=nt.nodes["Principled BSDF"]; p.inputs["Base Color"].default_value=(.98,.985,1,1); p.inputs["Roughness"].default_value=.5; p.inputs["Subsurface Weight"].default_value=.35; p.inputs["Subsurface Radius"].default_value=(.10,.12,.16); p.inputs["Subsurface Scale"].default_value=.8
n=nt.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value=34; n.inputs["Detail"].default_value=7; b=nt.nodes.new("ShaderNodeBump"); b.inputs["Strength"].default_value=.20; b.inputs["Distance"].default_value=.02; nt.links.new(n.outputs[0],b.inputs["Height"]); nt.links.new(b.outputs[0],p.inputs["Normal"]); m.materials.append(M)
def yta(plats,mal,stor,watt,farg,typ="AREA"):
    l=bpy.data.lights.new("l",typ); l.energy=watt; l.color=farg
    if typ=="AREA": l.shape="RECTANGLE"; l.size=stor[0]; l.size_y=stor[1]
    else: l.angle=.09
    k=bpy.data.objects.new("l",l); sc.collection.objects.link(k); k.location=plats; k.rotation_euler=(Vector(mal)-Vector(plats)).to_track_quat("-Z","Y").to_euler()
yta((-7,1.6,2.5),(1,.6,0),0,2.3,(1,.95,.90),"SUN"); yta((0,5.0,2.4),(0,1.0,.1),(90,1.2),850,(1,.66,.60)); yta((0,-6,5),(0,0,0),(90,3),750,(.86,.91,1))
w=bpy.data.worlds.new("w"); sc.world=w; w.use_nodes=True; w.node_tree.nodes["Background"].inputs[0].default_value=(.92,.86,.90,1); w.node_tree.nodes["Background"].inputs[1].default_value=.62
c=bpy.data.cameras.new("k"); c.type="ORTHO"; c.ortho_scale=16.0; k=bpy.data.objects.new("k",c); sc.collection.objects.link(k); k.location=(0,-8,2.62); k.rotation_euler=(Vector((0,1.1,.16))-k.location).to_track_quat("-Z","Y").to_euler(); sc.camera=k
sc.render.resolution_x=W; sc.render.resolution_y=int(W*.13); sc.render.film_transparent=True; sc.render.engine="CYCLES"; sc.cycles.samples=SPP; sc.cycles.use_denoising=True; sc.cycles.denoiser="OPENIMAGEDENOISE"; sc.cycles.max_bounces=5
sc.view_settings.view_transform="Khronos PBR Neutral"; sc.view_settings.exposure=.42; sc.render.image_settings.file_format="PNG"; sc.render.image_settings.color_mode="RGBA"; sc.render.filepath=UT
bpy.ops.render.render(write_still=True)
