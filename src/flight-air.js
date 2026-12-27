// Bright livery and a separate cast shadow. Stamp both at device resolution
// and turn them with the tangent of the route.
import {picture} from './arena-paint.js'
import {dice,poly,rect} from './story-brushes.js'

const blue='#174676',shade='#809fc2',white='#fffef0',red='#cb392d',orange='#ff6228',ink='#142344'
function plane(c){
  c.scale(2,2)
  c.translate(63,59)
  c.lineJoin='round'
  for(const side of [-1,1]){
    c.save();c.scale(1,side)
    // Swept wings, winglets, stabilizers and underwing engines.
    for(const wing of [[-23,4,-34,48,-29,51,11,9,12,4],[-49,1,-55,19,-48,19,-30,4]]){
      poly(c,white,...wing)
      c.lineWidth=2;c.strokeStyle=ink;c.stroke()
    }
    poly(c,side===1?shade:'#bbd9e6',-23,5,-32,47,-22,37,-9,8)
    poly(c,orange,-30,33,-33,48,-29,50,-23,43)
    poly(c,red,-33,47,-33,49,-29,50,-29,47)
    poly(c,orange,-49,4,-54,18,-48,18,-44,15)
    poly(c,shade,-42,7,-47,16,-34,7)
    rect(c,ink,-20,18,19,10)
    rect(c,orange,-17,19,15,8)
    rect(c,red,-17,24,15,3)
    rect(c,'#ffcc64',-16,20,14,2)
    rect(c,white,-5,19,2,8)
    c.restore()
  }
  const hull=new Path2D('M57 0Q54 -10 32 -10H-19L-50 -5Q-61 0 -50 5L-19 10H32Q54 10 57 0Z')
  const sheen=c.createLinearGradient(0,-10,0,10)
  for(const [at,col] of [[0,'#a5c8dc'],[.16,white],[.54,white],[.68,'#deedf4'],[1,'#85a9cd']])sheen.addColorStop(at,col)
  c.fillStyle=sheen;c.fill(hull)
  c.strokeStyle=ink;c.lineWidth=2.4;c.stroke(hull)
  for(const s of [-1,1]){
    poly(c,blue,48,0,43,0,39,6*s,43,5*s,47,3*s)
    for(let i=-15;i<36;i+=4)rect(c,blue,i,s*6-1,2,2)
  }
  rect(c,white,43,-.6,6,1)
  poly(c,orange,-51,-3,-28,-7,-16,-7,-26,0,-16,7,-28,7,-51,3)
  poly(c,ink,-55,0,-50,4,-23,0,-50,-4)
  poly(c,orange,-55,0,-50,2,-25,0,-50,-2)
  poly(c,white,-49,-1,-48,0,-30,0,-44,-1)
}
let aircraft,shadow
export function airliner(c,x,y,bearing,size,height){
  aircraft??=picture(252,236,plane)
  shadow??=picture(252,236,g=>{
    g.drawImage(aircraft,0,0)
    g.globalCompositeOperation='source-in'
    rect(g,'#09224977',0,0,252,236)
  })
  for(const under of [true,false]){
    c.save()
    c.translate(x+(under?size*height*.4:0),y+(under?size*height:0))
    c.rotate(bearing)
    c.scale(size,size*(1-height*.003))
    c.drawImage(under?shadow:aircraft,-63,-59,126,118)
    c.restore()
  }
}

function cloud(seed){
  const r=dice(seed)
  return picture(68,29,c=>{
    for(let i=0;i<8;i++){
      const x=Math.floor(9+i*7+r()*3),y=20-Math.floor(r()*5)
      const radius=4+Math.floor((4-Math.abs(4-i))*r()*3)
      for(let j=-radius;j<=5;j++){
        const dx=Math.round(Math.sqrt(radius*radius-Math.min(0,j)**2))
        rect(c,j>1?'#afd8ea':j>-radius*.55?'#ddf5f5':'#ffffed',x-dx,y+j,2*dx+2,1)
      }
    }
    rect(c,'#d8f7fa',0,19,8,3);rect(c,'#c5e8f8',9,24,51,2)
    rect(c,'#fffcec',39,19,25,1)
  })
}
const banks=[[.07,.15,1.3],[.41,.04,1.2],[.82,.07,1.5],[.96,.44,.95],[.03,.67,1.1],[.53,.83,.84],[.83,.95,1.5],[.21,.93,1.3]]
const puffs=[]
export function weather(c,map,width,height,time,unit){
  c.save()
  c.scale(width/map.terrain.width,height/map.terrain.height)
  for(const [x,y,t] of map.sparkles){
    const a=Math.sin(t+time*.003)
    if(a<0)continue
    c.globalAlpha=a*.8
    rect(c,'#dbffff',x-1,y,3+a*3,1)
    if(t>5&&a>.8)rect(c,'#faffff',x+1,y-2,1,5)
  }
  c.globalAlpha=1
  for(const [x,y,t] of map.ships){
    c.save()
    c.translate(Math.round(x+time*.0018),Math.round(y+Math.cos(t*6+time*.004)*.65))
    rect(c,'#0b517d',-5,0,11,1);rect(c,'#0b517d',-3,1,7,1)
    rect(c,t>.5?red:orange,-6,-1,13,1)
    rect(c,'#bcf8ff',-9,1,5,1);rect(c,'#81e4ff',-14,2,7,1)
    rect(c,ink,-1,-10,1,9)
    for(let i=0;i<8;i++){
      rect(c,white,0,i-10,1+i*.6,1)
      if(i>2)rect(c,'#ffe59d',-2-i*.43,i-10,i*.43,1)
    }
    c.restore()
  }
  c.restore()
  c.save()
  banks.forEach(([a,b,s],i)=>{
    const cloudlet=puffs[i]??=cloud(721+i*135)
    const w=132*unit*s,h=w*.43
    const x=a*width+(time-1600)*unit*.015*s-w/2,y=b*height-h/2
    c.globalAlpha=.84
    c.drawImage(cloudlet,x,y,w,h)
  })
  c.restore()
}
