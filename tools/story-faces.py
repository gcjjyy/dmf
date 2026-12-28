# Cuts the painted expression sheets (three columns, transparent) into the
# portraits of the story: python3 tools/story-faces.py SHEETS src/story-faces
# A sheet is called r<fighter>.png, r1b.png is 피시키드 with his eyes open.
import sys
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw

HIGH=760
# Sheets whose busts are rounded off below lose that part.
ROUND={'4':.06,'8':.07,'12':.08}
sheets,out=map(Path,sys.argv[1:3])
out.mkdir(exist_ok=True)
smooth=lambda t:(lambda t:t*t*(3-2*t))(np.clip(t,0,1))
for name in [*map(str,range(1,13)),'1b']:
    sheet=np.array(Image.open(sheets/f'r{name}.png').convert('RGBA'))
    alpha=sheet[...,3].astype(float);alpha[alpha<9]=0;sheet[...,3]=alpha
    h,w=alpha.shape;ink=(alpha>40).sum(0)
    # The columns are parted where the least paint is.
    cuts=[0]+[c-w//12+int(np.argmin(ink[c-w//12:c+w//12])) for c in (w//3,2*w//3)]+[w]
    faces=[sheet[:,a:b].copy() for a,b in zip(cuts,cuts[1:])]
    boxes=[]
    for face in faces:
        # Tips of the neighbour's hair at the cut edges go.
        parts=Image.fromarray((face[...,3]>0).astype(np.uint8)*255)
        for x in (0,1,2,face.shape[1]-3,face.shape[1]-2,face.shape[1]-1):
            for y in range(h):
                if parts.getpixel((x,y))!=255:continue
                ImageDraw.floodfill(parts,(x,y),128)
                part=np.array(parts)==128
                if part.sum()<face.shape[0]*face.shape[1]*.01:face[part]=0
                parts.paste(64,mask=Image.fromarray(part.astype(np.uint8)*255))
        solid=face[...,3]>40
        cols=np.flatnonzero(solid.sum(0)>3);rows=np.flatnonzero(solid.sum(1)>3)
        boxes.append((cols[0],cols[-1]+1,rows[0],rows[-1]+1))
    top=min(b[2] for b in boxes);bottom=min(b[3] for b in boxes);bottom-=round((bottom-top)*ROUND.get(name,0));wide=max(b[1]-b[0] for b in boxes)
    for mood,face,(left,right,_,_) in zip(('glare','fury','beaten'),faces,boxes):
        cut=face[top:bottom,left:right].copy();ch,cw=cut.shape[:2]
        # Where a shoulder was cut off on the far side it fades instead.
        # Only what goes on down to the lower edge is a shoulder, ears and hair are not.
        touch=(cut[:,-14:,3]>120).sum(1)>5
        start=next((y for y in range(int(ch*.45),ch) if touch[y] and touch[y:].mean()>.7),ch)
        if start<ch*.97:
            x=np.arange(cw)/cw;y=np.arange(ch)
            across=smooth((1-x)/.26);down=smooth((y-start+ch*.02)/(ch*.10))
            cut[...,3]=(cut[...,3]*(1-down[:,None]*(1-across[None]))).astype(np.uint8)
        canvas=np.zeros((ch,wide,4),np.uint8);canvas[:,:cw]=cut
        image=Image.fromarray(canvas).resize((round(wide*HIGH/ch),HIGH),Image.LANCZOS)
        image.save(out/f'{name}-{mood}.webp',quality=84,method=4)
