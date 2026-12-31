import json,sys
from PIL import Image,ImageDraw,ImageFont
f=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',15)
for k in sys.argv[1:]:
    d=json.load(open(f'salida/recorrido/{k}.json'))['listo']; W,H=300,649; C=8
    R=-(-len(d)//C); m=Image.new('RGB',(C*(W+8)+8,R*(H+26)+4),(120,120,120)); q=ImageDraw.Draw(m)
    for i,(n,a) in enumerate(d):
        x=8+(i%C)*(W+8); y=(i//C)*(H+26); q.text((x,y+4),n,font=f,fill=(255,255,255)); m.paste(Image.open(a).convert('RGB').resize((W,H),Image.LANCZOS),(x,y+24))
    m.save(f'salida/plancha-{k}.png'); print(k,m.size)
