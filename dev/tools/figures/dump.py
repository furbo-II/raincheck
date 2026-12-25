# Blender: turns FBX and glTF files into plain numpy archives (meshes with skin weights, bone rest poses, motion)
import bpy,sys,os,numpy as np
a=sys.argv[sys.argv.index('--')+1:]; out=a[0]
def rd(f):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if f.lower().endswith('.fbx'): bpy.ops.import_scene.fbx(filepath=f,ignore_leaf_bones=False)
    else: bpy.ops.import_scene.gltf(filepath=f)
for item in a[1:]:
    kind,name,f=item.split('=',2); rd(f); sc=bpy.context.scene; d={}
    arm=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]; bones=[b for b in arm.data.bones]; d['bones']=np.array([b.name for b in bones]); d['parent']=np.array([bones.index(b.parent) if b.parent else -1 for b in bones])
    d['rest']=np.array([np.array(arm.matrix_world@b.matrix_local) for b in bones],dtype=np.float64); d['tail']=np.array([np.array(arm.matrix_world@b.tail_local) for b in bones])
    if kind=='mesh':
        n=0
        for o in bpy.data.objects:
            if o.type!='MESH' or not o.vertex_groups: continue
            me=o.data; me.calc_normals_split(); me.calc_loop_triangles(); M=np.array(o.matrix_world); nv=len(me.vertices); co=np.empty(nv*3,np.float32); me.vertices.foreach_get('co',co); co=co.reshape(-1,3)@M[:3,:3].T+M[:3,3]
            nt=len(me.loop_triangles); lt=np.empty(nt*3,np.int32); me.loop_triangles.foreach_get('loops',lt); tm=np.empty(nt,np.int32); me.loop_triangles.foreach_get('material_index',tm); lv=np.empty(len(me.loops),np.int32); me.loops.foreach_get('vertex_index',lv); ln=np.empty(len(me.loops)*3,np.float32); me.loops.foreach_get('normal',ln); R=np.linalg.inv(M[:3,:3]).T; ln=ln.reshape(-1,3)@R.T; ln/=np.linalg.norm(ln,axis=1,keepdims=True)+1e-9
            uv=np.empty(len(me.loops)*2,np.float32); me.uv_layers[0].data.foreach_get('uv',uv); uv=uv.reshape(-1,2)
            W=np.zeros((nv,len(bones)),np.float32); gi=[next((i for i,b in enumerate(bones) if b.name==g.name),-1) for g in o.vertex_groups]
            for v in me.vertices:
                for g in v.groups:
                    if gi[g.group]>=0: W[v.index,gi[g.group]]+=g.weight
            p=f'm{n}_'; d[p+'name']=o.name; d[p+'mat']=np.array([m.name if m else '' for m in me.materials]); d[p+'co']=co; d[p+'tri']=lt.reshape(-1,3); d[p+'tm']=tm; d[p+'lv']=lv; d[p+'ln']=ln.astype(np.float32); d[p+'uv']=uv; d[p+'w']=W; n+=1
        d['n']=n
    else:
        act=max([x for x in bpy.data.actions],key=lambda x:(len(x.fcurves),x.frame_range[1]-x.frame_range[0])); arm.animation_data_create(); arm.animation_data.action=act; f0,f1=[int(round(x)) for x in act.frame_range]; fr=[]
        for t in range(f0,f1+1):
            sc.frame_set(t); fr.append([np.array(arm.matrix_world@arm.pose.bones[b.name].matrix) for b in bones])
        d['anim']=np.array(fr,dtype=np.float32); d['fps']=sc.render.fps; d['act']=act.name
        print('CLIP',name,len(fr),sc.render.fps,act.name,[x.name for x in bpy.data.actions])
    np.savez(os.path.join(out,name+'.npz'),**d)
