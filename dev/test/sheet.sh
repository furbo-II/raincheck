sheet () 
{ 
    python3 - "$@" <<'EOF'
import sys
from PIL import Image
o,*f=sys.argv[1:];i=[Image.open(x) for x in f];w,h=i[0].size;s=Image.new('RGB',(w*2,h*((len(i)+1)//2)))
[s.paste(x,((k%2)*w,k//2*h)) for k,x in enumerate(i)];s.resize((1920,int(1920*s.size[1]/s.size[0]))).save(o,quality=88)
EOF

}
