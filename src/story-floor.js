// Each ring is painted in the same perspective as the regular rooftop.
// All details are baked into the deck and rail, never redrawn per frame.
import {noise,tau,glow} from './arena-paint.js'
import {gradient,line,rect} from './arena-sky.js'

const palettes={
  tokyo:['#ac6264','#683a54','#46304b','#f6b886','#fab4af'],
  hongkong:['#235475','#122142','#0a1625','#00e6f7','#ff58b6'],
  cairo:['#dd9c5e','#925439','#60333d','#ffd881','#50334a'],
  rio:['#b9bebb','#849bae','#32516b','#feebbd','#fbea9a'],
  newyork:['#485371','#262e50','#131932','#f8be66','#ff984c'],
  seoul:['#647377','#37415b','#182541','#93dbd2','#ff9f70']
}
const wave=(c,y,n,color)=>{
  c.strokeStyle=color;c.lineWidth=7
  c.beginPath()
  for(let x=-n;x<=n;x+=4)c.lineTo(x,y+4*Math.sin(x/17))
  c.stroke()
}
function emblem(c,city,color){
  c.save()
  c.translate(0,454);c.scale(1,.184)
  c.strokeStyle=color;c.fillStyle=color
  for(const r of [208,199,139]){
    c.beginPath();c.arc(0,0,r,0,tau);c.lineWidth=r===199?3:6;c.stroke()
  }
  for(let i=0;i<48;i++){
    c.rotate(tau/48)
    c.fillRect(150,-2,i%4===0?35:15,4)
  }
  if(city==='seoul'){
    c.rotate(.46)
    for(const fill of ['#fd624f','#3598ed']){
      c.fillStyle=fill
      c.beginPath();c.arc(0,0,118,Math.PI,0);c.arc(59,0,59,0,Math.PI,true);c.arc(-59,0,59,0,Math.PI);c.fill()
      c.rotate(Math.PI)
    }
  }else if(city==='tokyo'){
    for(let i=0;i<5;i++){
      c.rotate(tau/5)
      c.beginPath();c.ellipse(69,0,53,36,0,0,tau);c.fill()
    }
  }else if(city==='cairo'){
    c.beginPath();c.arc(0,0,63,0,tau);c.fill()
    for(let i=0;i<12;i++){c.rotate(tau/12);c.fillRect(74,-5,45,10)}
  }else if(city==='rio'){
    c.rotate(.65);c.fillRect(-87,-87,174,174)
    c.fillStyle='#39515e';c.beginPath();c.arc(0,0,57,0,tau);c.fill()
  }else if(city==='newyork'){
    c.beginPath()
    for(let k=0;k<10;k++){
      const a=k*Math.PI/5-Math.PI/2,r=k%2?52:125
      c.lineTo(Math.cos(a)*r,Math.sin(a)*r)
    }
    c.closePath();c.fill()
  }else{
    for(let k=0;k<3;k++){c.rotate(tau/3);c.fillRect(-11,-122,22,85)}
  }
  c.restore()
}

export function floor(c,city,w,X){
  const [lit,shade,dark,glint,accent]=palettes[city]
  rect(c,gradient(c,377,196,[[0,dark],[.24,lit],[1,shade]]),-w,377,2*w,196)
  const wood=city==='tokyo',sand=city==='cairo',beach=city==='rio'
  const rows=wood?12:sand?4:beach?18:6
  for(let j=0;j<rows;j++){
    const y=377+Math.round(196*j/rows),end=377+Math.round(196*(j+1)/rows)
    line(c,dark+'a0',1.6,-w,y,w,y);line(c,glint+'6d',1,-w,y+1,w,y+1)
    const step=wood?2.1:sand?.95:beach?.18:.72
    for(let i=-Math.ceil(7/step);i<Math.ceil(7/step);i++){
      const m=(i+(j%2&&city!=='seoul'?.5:0))*step
      line(c,dark+'73',1.5,X(m,y),y,X(m,end),end)
      if(!sand&&!wood&&!beach)rect(c,glint+'99',X(m,y)+6,y+5,3,2)
    }
  }
  for(let i=0;i<1800;i++){
    const y=380+noise(i+11)*190,x=(noise(i*9)-.5)*2*w
    rect(c,(i%2?dark:glint)+'40',x,y,sand||beach?2:noise(i+55)*38+1,1)
  }
  if(beach)for(const y of [392,405,508,521])wave(c,y,w,y%2?dark:glint)
  else for(const y of [397,402,509,514])line(c,glint+'a6',2,-w,y,w,y)
  if(city==='hongkong'||city==='newyork'){
    for(let i=-8;i<9;i++){
      const tint=(i%2?glint:accent)
      glow(c,i*104,396,51,tint+'60',36)
      for(let j=0;j<28;j++)rect(c,tint+'43',i*104+noise(i*7+j)*27-16,380+noise(i*63+j)*84,4+noise(j*3)*13,1)
    }
  }
  if(wood)for(let j=0;j<94;j++){
    const x=(noise(132+j)-.5)*2*w,y=380+noise(42+j)*160
    c.fillStyle='#ffe3d9ac';c.beginPath();c.ellipse(x,y,4,1.6,j*.34,0,tau);c.fill()
  }
  c.globalAlpha=.55
  emblem(c,city,city==='rio'?'#ffd460':glint)
  c.globalAlpha=1
}

export function fence(c,city,w){
  const [lit,shade,dark,glint,accent]=palettes[city]
  const east=city==='tokyo'||city==='seoul',stone=city==='cairo'||city==='rio'
  const post=east?'#982f40':shade
  rect(c,dark,-w,-10,w*2,26)
  for(let i=-w;i<w;i+=56){
    rect(c,shade,i,-10,54,16)
    rect(c,glint,i,-10,54,1)
  }
  const n=Math.ceil(w/(east?74:96)),step=w/n
  for(let i=-n;i<=n;i++){
    const x=i*step
    if(east)for(let j=1;j<5;j++)rect(c,post,x+step*j/5,-34,4,24)
    if(!stone&&!east)for(let j=0;j<5;j++)line(c,dark+'8c',1,x+j*step/5,-10,x+(j+1)*step/5,-43)
    rect(c,dark,x-6,-46,12,38);rect(c,post,x-4,-46,7,38)
    rect(c,glint,x-6,-46,2,38)
    if(stone){
      rect(c,lit,x-9,-51,18,9);rect(c,glint,x-9,-51,18,2)
    }else{
      rect(c,dark,x-8,-52,16,8)
      rect(c,east?'#ffcf61':accent,x-5,-54,10,6)
      glow(c,x,-52,18,accent+'aa')
    }
  }
  for(const y of stone?[-30]:[-37,-18]){
    rect(c,dark,-w,y,w*2,7);rect(c,post,-w,y,w*2,5);rect(c,glint,-w,y,w*2,1)
  }
}
