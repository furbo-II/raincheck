# shared by the scripts in this folder: the skeleton of the game, names of its bones in the sources, small maths
import numpy as np, os
WORK=os.environ.get('FIG','/tmp/figures') # holds dump/ and the two downloaded repositories
C=np.array([[-1,0,0],[0,0,1],[0,1,0]],float)  # Blender (z up, facing -y) to game (y up, facing -z)
BONES=['pelvis','spine','spine1','spine2','neck','head','clavL','upperL','foreL','handL','clavR','upperR','foreR','handR','thighL','calfL','footL','toeL','thighR','calfR','footR','toeR','twForeL','twForeR','twUpL','twUpR']
PAR=[-1,0,1,2,3,4,3,6,7,8,3,10,11,12,0,14,15,16,0,18,19,20,8,12,6,10]
NB=len(BONES); IX={b:i for i,b in enumerate(BONES)}
RB={'pelvis':'Pelvis','spine':'Spine','spine1':'Spine1','spine2':'Spine2','neck':'Neck','head':'Head'}
for s in 'LR':
    RB.update({'clav'+s:s+' Clavicle','upper'+s:s+' UpperArm','fore'+s:s+' Forearm','hand'+s:s+' Hand','thigh'+s:s+' Thigh','calf'+s:s+' Calf','foot'+s:s+' Foot','toe'+s:s+' Toe0'})
MM={'pelvis':'pelvis','spine':'spine_01','spine1':'spine_02','spine2':'spine_03','neck':'neck_01','head':'head'}
for s,t in (('L','l'),('R','r')): MM.update({'clav'+s:'clavicle_'+t,'upper'+s:'upperarm_'+t,'fore'+s:'lowerarm_'+t,'hand'+s:'hand_'+t,'thigh'+s:'thigh_'+t,'calf'+s:'calf_'+t,'foot'+s:'foot_'+t,'toe'+s:'ball_'+t})
def rotn(M): 
    U,_,V=np.linalg.svd(M); R=U@V; return R
def axis(a,t):
    a=np.asarray(a,float); a=a/np.linalg.norm(a); K=np.array([[0,-a[2],a[1]],[a[2],0,-a[0]],[-a[1],a[0],0]]); return np.eye(3)+np.sin(t)*K+(1-np.cos(t))*K@K
def between(a,b):
    a=a/np.linalg.norm(a); b=b/np.linalg.norm(b); c=np.cross(a,b); s=np.linalg.norm(c); d=a@b
    return np.eye(3) if s<1e-7 else axis(c,np.arctan2(s,d))
def quat(R):
    # rotation matrix to x,y,z,w
    m=R; t=np.trace(m)
    if t>0: s=np.sqrt(t+1)*2; q=[(m[2,1]-m[1,2])/s,(m[0,2]-m[2,0])/s,(m[1,0]-m[0,1])/s,.25*s]
    else:
        i=int(np.argmax(np.diag(m))); j,k=(i+1)%3,(i+2)%3; s=np.sqrt(max(1e-12,1+m[i,i]-m[j,j]-m[k,k]))*2; q=[0,0,0,0]; q[i]=.25*s; q[3]=(m[k,j]-m[j,k])/s; q[j]=(m[j,i]+m[i,j])/s; q[k]=(m[k,i]+m[i,k])/s
    q=np.array(q); return q/np.linalg.norm(q)
def slerp(a,b,t):
    d=a@b
    if d<0: b=-b; d=-d
    if d>.9995: q=a+(b-a)*t
    else: w=np.arccos(d); q=(np.sin((1-t)*w)*a+np.sin(t*w)*b)/np.sin(w)
    return q/np.linalg.norm(q)
def rest_of(name='Police_Male_02'):
    d=np.load(f'{WORK}/dump/{name}.npz',allow_pickle=True); B=list(d['bones']); return {b:C@d['rest'][B.index('Bip01 '+n)][:3,3] for b,n in RB.items()}
REST=rest_of(); BIND=np.zeros((NB,3))
for b,p in REST.items(): BIND[IX[b]]=p
BIND[IX['twForeL']]=BIND[IX['foreL']]; BIND[IX['twForeR']]=BIND[IX['foreR']]; BIND[IX['twUpL']]=BIND[IX['upperL']]; BIND[IX['twUpR']]=BIND[IX['upperR']]
