# body for the cloth to lie on, in Blender's axes
from human import *
o=[];k=0;T=[]
for n,m in(('Male_Adult_04','body'),):
    p=piece(avatar(n),{m:(0,0,0,1,1)}); o.append(p['p']+p['n']*.012); T.append(p['t']+k); k+=len(p['p'])
np.savez(WORK+'/dump/capebody.npz',p=np.vstack(o)@C,t=np.vstack(T))
