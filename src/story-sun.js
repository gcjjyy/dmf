import {birds,dot,fade,glints,glow,line,noise,palm,poly,rect,ridge,sky,streamers,sun,water} from './story-brushes.js'

const {sin,cos}=Math

function pyramid(c,r,x,y,h,lit,shade){
  c.save();c.translate(x,y)
  const left=-1.16*h,right=1.25*h,seam=-.35*h
  poly(c,lit,0,0,left,h,seam+1,h)
  poly(c,shade,0,0,seam,h,right,h)
  // Successive courses of stone get a little wider towards the base.
  for(let j=1;j<h;j+=3){
    const u=j/h
    line(c,'#ffe6a356',.7,left*u,j,seam*u,j)
    line(c,'#4c17332b',.7,seam*u,j,right*u,j)
    for(let k=0;k<j*.15;k++){
      const a=left*u+r()*((right-left)*u-6)
      rect(c,r()>.5?'#ffd59033':'#67163033',a,j,3+r()*5,2)
    }
  }
  line(c,'#ffe29f',1.5,left,h,0,0)
  line(c,'#ffbf72',1,seam,h,0,0)
  c.restore()
}
function sand(c,r,w,y,a,b){
  const ridge=[-w,720],top=x=>y+sin(x*.014+y)*8+sin(x*.005+y)*9
  for(let x=-w;x<=w+8;x+=8)ridge.push(x,top(x))
  poly(c,fade(c,y-12,y+56,a,b),...ridge,w,720)
  for(let i=0;i<w*.46;i++){
    const x=2*w*r()-w,dx=r()*31
    line(c,i%3?'#ffcd7a40':'#70202c27',1,x,top(x)+14,x+dx,top(x+dx)+14)
    rect(c,'#73312e45',x,top(x)+6+r()*34,2+r()*5,1)
  }
}
function caravan(c,t){
  c.save()
  c.translate(42+sin(t*.002)*119,303)
  const ink='#773939'
  for(let i=-2;i<=2;i++){
    const step=t*.075+i*3.3
    c.save();c.translate(i*40,2*sin(i*3)+Math.abs(cos(step)))
    dot(c,'#6827376b',6,10,16,1.5)
    for(const k of [-1,1])for(const j of [-1,1]){
      const x=k*7,d=sin(step+k*.75)*4*j
      line(c,ink,1.9,x,0,x+d*.6,5)
      line(c,ink,1.4,x+d*.6,5,x+d,10)
    }
    poly(c,ink,-10,-4,-6,-5,-3,-10,1,-11,5,-6,11,-4,16,-15,22,-15,24,-12,18,-12,16,-3,10,1,-9,1)
    if(i%2===0){
      dot(c,ink,3,-15,2.6)
      poly(c,ink,0,-6,2,-14,5,-14,8,-5)
      line(c,ink,1,5,-11,17,-13)
    }
    line(c,ink,1,-9,-4,-13,4)
    c.restore()
  }
  c.restore()
}
export const cairo={
  sky(c,r,w){
    sky(c,r,w,['#a6383e','#ed6741','#ffb550','#ffe2a2'])
    sun(c,-121,149,73,'#ffcf4c','#ffffcc','#ffef9a')
    streamers(c,r,w,'#bf49354d','#ffee978b',98)
    ridge(c,r,w,236,9,'#db7d48')
    // The district behind the plateau: minarets and domes in the dust.
    for(let x=-w;x<w;x+=22){
      const y=226+r()*14
      rect(c,'#c5643e',x,y,24,62)
      if(r()<.53)dot(c,'#c5643e',x+7,y,8,11)
      else if(r()<.46){
        rect(c,'#c5643e',x,y-31,4,42)
        rect(c,'#c5643e',x-2,y-18,8,4)
        poly(c,'#c5643e',x-1,y-31,x+2,y-43,x+5,y-31)
      }
    }
  },
  land(c,r,w){
    pyramid(c,r,282,185,76,'#f5ac56','#b25037')
    pyramid(c,r,-221,169,105,'#ffca70','#b2543b')
    pyramid(c,r,35,113,159,'#ffd46f','#9b3f38')
    // Hot air softens the stone where it meets the plateau.
    rect(c,fade(c,187,273,'#ffd57b00','#ffc46388'),-w,187,2*w,93)
    sand(c,r,w,259,'#fac15e','#c86a47')
    for(const side of [-1,1]){
      for(let i=0;i<14;i++)palm(c,r,side*(120+r()*391),243+r()*14,26+r()*29,r()*12-6,'#91483c','#db764a')
    }
    sand(c,r,w,278,'#f2974e','#a74938')
    sand(c,r,w,335,'#d3713f','#582331')
  },
  edge(c,r,s){
    const shade='#492037'
    if(s<0)palm(c,r,48,102,248,41,shade,'#c2623b')
    else{
      palm(c,r,99,192,180,48,'#5c2634','#c2623b')
      palm(c,r,76,134,194,-19,shade,'#c2623b')
    }
    // Broken lintel with painted bands surviving on the column.
    const x=s>0?42:19
    rect(c,shade,x,163,58,320)
    for(let j=0;j<14;j++){
      rect(c,'#9a4736',x+29,169+j*20,28,19)
      rect(c,'#e78244',x+55,169+j*20,3,19)
    }
    rect(c,shade,x-12,152,83,25)
    rect(c,'#dc7944',x-12,152,83,2)
    for(let i=0;i<8;i++)poly(c,'#e7883f',x-12+i*10,157,x-7+i*10,166,x-2+i*10,157)
    for(let i=0;i<3;i++){
      const y=190+39*i
      dot(c,'#a54c3f',x+15,y,6,8)
      dot(c,shade,x+15,y,3,4)
      line(c,'#a54c3f',3,x+15,y+6,x+15,y+22)
      line(c,'#a54c3f',3,x+6,y+9,x+24,y+9)
    }
    for(let i=0;i<5;i++){
      const end=212-i*23
      rect(c,shade,0,352-i*13,end,14)
      rect(c,'#b15d3b',0,352-i*13,end,2)
    }
    rect(c,shade,0,365,212,196)
  },
  animate(c,t){
    birds(c,t,-112,141,7,'#743331')
    caravan(c,t)
  }
}

// The two granite peaks are made of vertical slabs. Thin cracks run down
// the rock, and bright leaves grow on all but the steepest seams.
function peak(c,r,x,y,w,h,shade,light){
  c.save();c.translate(x,y)
  const top=u=>h*(1-Math.sqrt(Math.max(0,1-u*u)))**1.7
  const side=u=>u<0?1:.84
  const profile=[-w,h]
  for(let i=-60;i<=60;i++){
    const u=i/60
    profile.push(u*w*side(u),top(u)+(sin(i*.32)+sin(i*.85))*2)
  }
  c.beginPath()
  for(let i=0;i<profile.length;i+=2)c.lineTo(profile[i],profile[i+1])
  c.closePath()
  c.fillStyle=fade(c,0,h,light,shade);c.fill()
  c.clip()
  for(let j=-24;j<24;j++){
    const u=j/24,a=u*w,dx=h*(.09+r()*.11),color=u<0?'#274a6a53':'#a6c8bb32'
    poly(c,color,a,0,a+dx,h,a+dx+r()*12,h*.58,a+r()*7,0)
    line(c,u<0?'#21496a88':'#b1e8de33',1,a+2,0,a+dx+1,h)
  }
  for(let j=0;j<620;j++){
    const u=r()*2-1,x=u*w*side(u),y=r()>.37?h*(.75+.31*r()):top(u)+r()*h*(u<0?.44:.15)
    dot(c,r()<.65?'#126060':'#3a9380',x,y,2+r()*6,2+r()*4)
  }
  c.restore()
}
function cable(x,track=0){
  const u=(x+92)/505
  return 103+126*u+68*u*(1-u)+track*11
}
function gondola(c,x,track){
  c.save();c.translate(x,cable(x,track))
  line(c,'#233247',2,-7,-2,7,2)
  line(c,'#203246',2,-5,0,0,10);line(c,'#203246',2,5,0,0,10)
  rect(c,'#172a45',-13,10,26,16)
  rect(c,'#ffe472',-12,10,24,3)
  rect(c,'#f75f35',-12,21,24,5)
  for(let j=-10;j<10;j+=7)rect(c,'#89d3da',j,14,5,6)
  c.restore()
}
function umbrella(c,x,y,color){
  line(c,'#55354b',3,x,y,x,y+72)
  for(let i=-4;i<4;i++){
    const a=i*15,b=a+15
    poly(c,i%2?color:'#fff1b6',x,y-23,x+a,y-7+a*a*.002,x+b+1,y-7+b*b*.002,x+b+1,y+7,x+a,y+7)
    dot(c,i%2?color:'#fff1b6',x+a+7.5,y+7,7.5,4)
  }
}
export const rio={
  sky(c,r,w){
    sky(c,r,w,['#186ac1','#37bdee','#77e1ed','#ffeaa7'])
    sun(c,127,105,38,'#ffe393','#fffddd','#fff5c3')
    // Trade-wind cumulus, bright on the side of the sun.
    for(let i=0;i<w*.021;i++){
      const x=r()*w*2-w,y=41+r()*153
      if(Math.abs(x-41)<105&&y<150)continue
      for(let k=0;k<8;k++){
        const size=7+r()*20,u=x+24*k
        dot(c,'#e0f6fc',u,y-size*.38,size*1.43,size)
        dot(c,'#fffeef',u+4,y-size*.67,size*1.25,size*.81)
      }
      rect(c,'#c5effac9',x-19,y,211,8)
      rect(c,'#e7ffffd6',x-33,y+8,242,3)
    }
    ridge(c,r,w,201,18,'#419ebc')
    ridge(c,r,w,222,22,'#327f9b')
  },
  land(c,r,w){
    // The waterfront district is pale in the sea haze.
    for(let x=-w;x<w;x+=11){
      const h=12+r()*41
      rect(c,'#f4e7b7',x,253-h,12,h)
      rect(c,'#469795',x+9,253-h,3,h)
      for(let y=256-h;y<252;y+=5)rect(c,'#6492a2',x+1,y,6,2)
    }
    peak(c,r,-97,103,102,151,'#1c626f','#769e9f')
    peak(c,r,-231,171,118,82,'#185575','#4a8480')
    peak(c,r,408,198,123,56,'#12636d','#2d8a79')
    rect(c,'#273c51',-108,95,33,10)
    rect(c,'#f7f7d4',-109,94,35,3)
    for(let i=0;i<5;i++)rect(c,'#f2c887',-105+i*6,98,3,5)
    for(let k=0;k<=1;k++)for(let x=-86;x<405;x+=10)
      line(c,'#143b56',1.3,x,cable(x,k),x+10,cable(x+10,k))
    water(c,r,w,252,['#15a5b1','#25d6d1','#3ebac2'],'#c2ffef')
    glow(c,127,276,100,'#ffffc366',25)
    for(const x of [-317,-62,55,234,356]){
      const y=266+r()*34,h=12+r()*17
      poly(c,'#fff9da',x,y-h,x,y-3,x-h*.63,y-3)
      poly(c,'#ff754a',x+2,y-h*.75,x+2,y-3,x+11,y-3)
      poly(c,'#22516b',x-17,y-1,x+14,y-1,x+11,y+2,x-13,y+2)
    }
    for(let x=-w;x<w;x+=4){
      const y=318+sin(x*.015)*8
      rect(c,'#abf5d6',x,y-9,4,22)
      rect(c,'#ffe49a',x,y,4,425)
      rect(c,'#fff9da',x,y-3+r()*4,5,3+r()*5)
      if(r()<.4)rect(c,'#d39750',x,y+15+r()*32,r()*12,1)
    }
  },
  edge(c,r,s){
    if(s>0)palm(c,r,68,149,220,111,'#205665','#73a457')
    palm(c,r,28,s<0?107:185,275,65,'#113850','#48785c')
    umbrella(c,159,s>0?299:314,s>0?'#ef5148':'#049faf')
    umbrella(c,59,291,s>0?'#0a89b3':'#ef5148')
    for(let i=0;i<100;i++){
      const x=r()*181,y=343+sin(x*.04)*10+r()*40
      dot(c,i%2?'#086452':'#2c8f55',x,y,6,21,r()*2-1)
    }
  },
  animate(c,t,h){
    const u=.5-.48*cos(t*.0053+1.17)
    gondola(c,-79+458*u,0);gondola(c,-79+458*(1-u),1)
    birds(c,t,92,139,5,'#23749d')
    glints(c,t,h,252,54,'#ffffdc')
    for(let i=0;i<24;i++){
      const x=127+noise(i)*96-48,y=259+i*1.8
      rect(c,'#fff5c6',x,y,8+sin(t*.05+i)*7,1.7)
    }
  }
}
