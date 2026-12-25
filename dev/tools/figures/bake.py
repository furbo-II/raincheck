# python3 bake.py gear | droid : meshes the hard parts and paints their pictures into $FIG/dump
import sys,os,pickle,numpy as np
HERE=os.path.dirname(os.path.abspath(__file__)); W=sys.argv[1]; __file__=f'{HERE}/{W}.py'; exec(open(__file__).read())
if W=='droid': build()
AT.pack(); COL=np.zeros((1024,1024,3),np.float32); LIT=np.zeros((1024,1024),np.float32); NOR=np.zeros((1024,1024,4),np.float32); NOR[...,:2]=.5; AT.bake(COL,LIT,NOR,ink)
pickle.dump(dict(parts=[{k:q[k] for k in('name','p','m','ix','uv','n','bone')} for q in AT.parts],C=COL,A=LIT,N=NOR),open(f'{WORK}/dump/{W}.pkl','wb'))
