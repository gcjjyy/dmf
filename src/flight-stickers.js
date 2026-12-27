// Postcard skylines are painted at stamp resolution. The same cut-out edge
// keeps them legible against green valleys, snow, water and sand.
import {picture} from './arena-paint.js'
import {rect} from './story-brushes.js'

const ink='#132541',cream='#fff8d4',white='#fffff8'
const gold='#ffbf32',orange='#ff6232',red='#b32633'
const {round,abs,sqrt}=Math
function disc(c,x,y,r,col){
  for(let i=-r;i<=r;i++){
    const dx=round(sqrt(r*r-i*i))
    rect(c,col,x-dx,y+i,dx*2+1,1)
  }
}
function building(c,x,y,w,col,lit=cream){
  rect(c,ink,x,y,w,52-y)
  rect(c,col,x+1,y+1,w-3,51-y)
  rect(c,'#ffffff73',x+1,y+1,1,50-y)
  for(let i=x+2;i<x+w-1;i+=3)for(let j=y+2;j<51;j+=4){
    rect(c,(i+j)%3?lit:ink,i,j,1,2)
  }
}
function crown(c,x,y,a,b){
  for(const [u,v,r] of [[-5,1,4],[0,-3,6],[5,2,4],[-1,3,5]]){
    disc(c,x+u,y+v,r,b)
    disc(c,x+u-1,y+v-1,r-1,a)
    rect(c,cream,x+u-3,y+v-3,3,1)
  }
}
function roof(c,x,y,r){
  rect(c,red,x-r+5,y,2*r-9,9)
  for(let j=x-r+7;j<x+r-4;j+=5)rect(c,gold,j,y,2,7)
  rect(c,'#09706a',x-r+2,y,2*r-3,2)
  for(let i=-r;i<=r;i++){
    const off=abs(i),h=round((off<r-3?off*.42:(r-off)*.8+1))
    rect(c,ink,x+i,y+h-7,1,9-h)
    rect(c,'#4e72a0',x+i,y+h-7,1,1)
    if(i%3===0)rect(c,'#355279',x+i,y+h-6,1,5-h)
  }
  rect(c,gold,x-1,y-9,3,3)
}
function tokyo(c){
  disc(c,23,26,16,orange)
  for(let i=0;i<24;i++){
    const dx=round(i*.89+i*i*.008)
    rect(c,'#89bbc9',23-dx,20+i,dx+2,1)
    rect(c,'#47689a',25,20+i,dx+5,1)
    if(i<7){
      rect(c,white,23-dx,20+i,dx+5,1)
      if(i<6)rect(c,'#cde0f2',28,20+i,dx+1,1)
    }
  }
  rect(c,red,42,1,2,19)
  for(let i=4;i<16;i+=5)rect(c,cream,42,i,2,2)
  for(let i=0;i<34;i++){
    const d=round(1+(i/10)**2)
    for(const side of [-1,1]){
      rect(c,i%10<3?cream:red,42+d*side,14+i,3,1)
      if(i>=15)rect(c,orange,43+side*round(d*abs(i%7-3)/3),14+i,1,1)
    }
  }
  for(const [y,w] of [[16,3],[29,7],[39,8]]){
    rect(c,red,43-w,y,w*2+1,4)
    rect(c,cream,43-w,y,w*2+1,1)
    rect(c,ink,44-w,y+1,w*2-1,1)
  }
  roof(c,19,37,11);roof(c,19,45,14)
  crown(c,10,49,'#ff9faa','#d04676');crown(c,57,45,'#ff9faa','#d04676')
}
function seoul(c){
  disc(c,40,29,17,'#ffa936')
  for(const [x,y,w] of [[6,33,8],[13,28,6],[28,36,9],[42,31,6],[47,27,9],[54,35,7]])
    building(c,x,y,w,'#707abd')
  rect(c,ink,25,2,2,15);rect(c,orange,25,1,2,4)
  rect(c,ink,23,15,6,29);rect(c,cream,24,15,3,29)
  rect(c,ink,19,15,14,7);rect(c,ink,18,14,16,3)
  rect(c,cream,20,15,12,3);rect(c,orange,19,15,14,2)
  rect(c,gold,21,20,10,1)
  rect(c,cream,22,12,8,2)
  disc(c,24,50,13,'#277066')
  crown(c,15,45,'#ff8b32','#b23025')
  roof(c,42,37,11);roof(c,42,45,15)
  crown(c,57,49,gold,'#c04427')
}
function hongkong(c){
  disc(c,37,26,17,'#ef75a0')
  for(const [x,y,w] of [[5,25,7],[11,16,10],[22,27,9],[31,20,8],[49,11,9],[56,23,7]])
    building(c,x,y,w,'#465097','#77f6ff')
  rect(c,ink,36,3,2,10);rect(c,ink,41,6,2,10)
  building(c,35,11,13,'#3d679e')
  for(let i=0;i<32;i++)rect(c,'#bffff8',36+abs(i%20-10),12+i,2,1)
  rect(c,'#2999c2',4,43,60,10)
  rect(c,'#b8f3ff',41,45,18,1);rect(c,'#8ee7dd',9,51,39,1)
  rect(c,ink,22,24,2,22)
  for(let i=0;i<17;i++){
    const x=round((i-7)**2/14)
    rect(c,i%4?orange:red,13-x,25+i,11+x,1)
    if(i>3)rect(c,i%4?'#f53632':red,25,25+i,6+x,1)
    rect(c,i%4?'#ffb438':ink,12-x,25+i,1,1)
  }
  rect(c,ink,8,44,33,3);rect(c,ink,12,47,25,2);rect(c,gold,12,45,22,1)
}
function palm(c,x,y){
  for(let j=0;j<17;j++)rect(c,j%3?'#824536':'#bc6f35',x+round(j*j/72),y+j,3,1)
  for(const direction of [-1,1])for(let k=0;k<2;k++)for(let j=0;j<11-k*3;j++){
    const rise=round(j*j*.095-j*.9)-k*round(j*.54)
    rect(c,k?'#167455':'#0d534e',x+direction*j,y+rise,2,j===10?2:4)
    rect(c,k?'#99dc5c':'#52b645',x+direction*j,y+rise-1,2,1)
  }
}
function cairo(c){
  disc(c,39,21,16,orange)
  rect(c,'#ffd864',30,23,25,2);rect(c,'#ffd864',24,28,27,2)
  for(const [x,y] of [[47,25],[27,13],[14,32]]){
    for(let i=0;i<=51-y;i++){
      const d=round(.71*i),ridge=round(.18*i)
      rect(c,'#99513a',x-d,y+i,d*2+1,1)
      rect(c,i%6===5?'#ec9b41':'#ffd266',x-d,y+i,d+ridge+1,1)
      rect(c,cream,x-d,y+i,2,1)
      if(i%3===1)rect(c,'#bc683b',x+ridge+1,y+i,d-ridge,1)
    }
  }
  palm(c,51,35);palm(c,11,40)
}
function rio(c){
  disc(c,30,26,18,gold)
  for(const [x,y,w] of [[47,31,10],[21,17,13]]){
    for(let i=0;i<45-y;i++){
      const d=round(w*sqrt(i/(44-y)))
      rect(c,'#235569',x-d,y+i,d*2+7,1)
      rect(c,'#57a092',x-d,y+i,d+2,1)
      rect(c,'#aada86',x-d,y+i,3,1)
      if(i>9)rect(c,'#336c75',x+3,y+i,d-6,1)
    }
    rect(c,ink,x-2,y-3,7,4)
  }
  for(let i=0;i<38;i++)rect(c,ink,22+i,13+round(i*.4),1,1)
  rect(c,ink,42,21,2,4)
  rect(c,red,37,25,12,8);rect(c,cream,38,26,10,4)
  rect(c,'#4b91b4',39,27,3,3);rect(c,'#4b91b4',44,27,3,3)
  rect(c,'#ffcf62',6,44,56,8);rect(c,'#0bbccc',2,48,62,5)
  rect(c,cream,8,49,19,1);rect(c,cream,36,47,17,1)
  palm(c,11,35);palm(c,51,38)
}
function newyork(c){
  disc(c,35,25,16,'#f58458')
  for(const [x,y,w] of [[7,24,7],[11,33,15],[26,22,9],[32,29,8],[50,20,8],[56,36,7]])
    building(c,x,y,w,'#48618b')
  rect(c,ink,44,2,2,10);rect(c,cream,44,2,1,9)
  building(c,42,10,6,'#8bbacb');building(c,40,15,10,'#8bbacb')
  building(c,38,23,14,'#8bbacb')
  const sea='#48bc9c',shade='#187479'
  rect(c,ink,14,46,21,7)
  for(let i=0;i<18;i++){
    const x=19-round(i*.23)
    rect(c,shade,x,28+i,30-x,1)
    rect(c,sea,x,28+i,5,1)
    if(i>4)rect(c,'#82e2b4',x+4,28+i,1,1)
    rect(c,sea,13+round(i*.4),15+i,4,1)
  }
  for(let i=0;i<7;i++){
    const a=i*Math.PI/6
    for(let j=4;j<10;j++)rect(c,shade,23+Math.cos(a)*j,24-Math.sin(a)*j,2,2)
  }
  disc(c,23,24,5,shade);rect(c,'#8eecd1',20,24,5,4)
  rect(c,sea,11,14,8,3)
  disc(c,14,10,3,orange);rect(c,gold,13,6,2,6)
}
const scenes={tokyo,seoul,hongkong,cairo,rio,newyork}
const cache=new Map()
export function sticker(id){
  if(cache.has(id))return cache.get(id)
  const cutout=picture(69,58,c=>{c.translate(1,2);scenes[id](c)})
  const stamp=picture(69,58,c=>{
    for(const offset of [[-1,0],[1,0],[0,-1],[0,1]])c.drawImage(cutout,...offset)
    c.globalCompositeOperation='source-in';rect(c,'#fffce4',0,0,69,58)
    c.globalCompositeOperation='source-over';c.drawImage(cutout,0,0)
  })
  cutout.close?.()
  cache.set(id,stamp)
  return stamp
}
