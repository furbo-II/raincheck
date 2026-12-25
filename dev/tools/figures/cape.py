# Blender: lets a torn half cape fall over the shoulders and back
import bpy,numpy as np,os; D=os.environ.get('FIG','/tmp/figures')+'/dump'
bpy.ops.wm.read_factory_settings(use_empty=True); d=np.load(D+'/capebody.npz'); me=bpy.data.meshes.new('b'); me.from_pydata(d['p'].tolist(),[],d['t'].tolist()); b=bpy.data.objects.new('b',me); bpy.context.collection.objects.link(b); b.modifiers.new('c','COLLISION'); b.collision.thickness_outer=.012; b.collision.cloth_friction=30
# polar pattern around the neck: from the right front over the back to the left front. Blender: x left/right, -y front, z up
nu,nv=49,31; V=[];F=[]
for j in range(nv):
    t=j/(nv-1); 
    for i in range(nu):
        u=i/(nu-1); a=np.radians(-28+236*u); L=.30+.62*np.clip(np.sin(np.pi*u)*1.5,0,1)**.8; r=.098+t*L; x,y=np.cos(a),np.sin(a); V.append((x*r*1.0,-.0+y*r*.92,1.535-.035*t-.05*max(0,-y)+.004*np.sin(a*9)*t))
for j in range(nv-1):
    for i in range(nu-1): q=j*nu+i; F.append((q,q+1,q+nu+1,q+nu))
m=bpy.data.meshes.new('c'); m.from_pydata(V,[],F); c=bpy.data.objects.new('c',m); bpy.context.collection.objects.link(c); g=c.vertex_groups.new(name='pin'); g.add([i for i in range(nu*2)],1,'REPLACE'); md=c.modifiers.new('cl','CLOTH'); s=md.settings; s.vertex_group_mass='pin'; s.quality=5; s.mass=.35; s.tension_stiffness=18; s.compression_stiffness=18; s.shear_stiffness=6; s.bending_stiffness=.35; s.air_damping=2; cs=md.collision_settings; cs.collision_quality=2; cs.distance_min=.010; cs.use_self_collision=False
md.point_cache.frame_end=60; sc=bpy.context.scene; sc.frame_end=60
for f in range(1,61): sc.frame_set(f)
dg=bpy.context.evaluated_depsgraph_get(); e=c.evaluated_get(dg).to_mesh(); p=np.array([v.co[:] for v in e.vertices]); np.savez(D+'/cape.npz',p=p,nu=nu,nv=nv); print('CAPE',p.min(0),p.max(0))
