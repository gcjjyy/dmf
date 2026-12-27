// Shared landscape brushes. All coordinates are pixels in a 540-high scene,
// x=0 is the middle of the stage. The deck covers the bottom from y=377.
import {gradient,line,rect} from './arena-sky.js'
import {glow,noise,picture,tau} from './arena-paint.js'
export {gradient,line,rect,glow,noise,tau}

const {cos,sin}=Math
export function dice(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}
export function poly(c,color,...xy){
  c.fillStyle=color
  c.beginPath()
  for(let i=0;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1])
  c.closePath();c.fill()
}
export function dot(c,color,x,y,rx,ry=rx,turn=0){
  c.fillStyle=color
  c.beginPath();c.ellipse(x,y,rx,ry,turn,0,tau);c.fill()
}
export function fade(c,from,to,...colors){
  return gradient(c,from,to-from,colors.map((color,i)=>[i/(colors.length-1),color]))
}

// A high sky that continues above the top of the window during a jump.
export function sky(c,r,w,colors,stars=false){
  rect(c,fade(c,0,294,...colors),-w,-180,2*w,650)
  if(!stars)return
  for(let i=0;i<w*.43;i++){
    const x=(2*r()-1)*w,y=r()*230-50
    if(i%23===0){
      glow(c,x,y,10,'#c0e9ff45')
      rect(c,'#deefff99',x-2,y,5,1);rect(c,'#deefff99',x,y-2,1,5)
    }
    rect(c,i%2?'#fffffed6':'#ebc4ff96',x,y,1,1)
  }
}
export function sun(c,x,y,r,halo,top,base,striped=false){
  glow(c,x,y,r*4,halo+'78')
  glow(c,x,y,r*1.55,halo+'d0')
  dot(c,fade(c,y-r,y+r,top,base),x,y,r)
  if(striped){
    for(let i=0;i<8;i++){
      const v=r*(.08+i*.114),dx=Math.sqrt(r*r-v*v)
      rect(c,'#fb734298',x-dx,y+v,2*dx,1+i*.45)
    }
  }
}

// Step-edged streamers. Each cloud has a shadow and a broken rim of sunlight.
export function streamers(c,r,w,shadow,rim,level=120){
  for(let n=0;n<w*.032;n++){
    const x=(2*r()-1)*w,y=level+r()*141-45,h=3+r()*12,length=38+r()*162
    for(let i=0;i<8;i++){
      const u=r(),sx=x+length*u,bottom=y+Math.floor(r()*3)*2,span=(.1+r()*.5)*length
      const height=Math.ceil(h*(.12+r()*.85)*sin(u*Math.PI))+1
      rect(c,shadow,sx,bottom-height,span,height)
      rect(c,rim,sx,bottom,span,1)
    }
    rect(c,rim,x-12,y+7,length*r(),1)
  }
}
export function ridge(c,r,w,y,h,color){
  const points=[-w,450]
  let rough=0
  for(let x=-w;x<=w+4;x+=4){
    rough=rough*.84+r()*5-2.5
    points.push(x,y+rough+h*(sin(x*.013+y)+.35*sin(x*.042)+.23*cos(x*.066+y)))
  }
  poly(c,color,...points,w,450)
}

// Receding clusters of windows, with dark service floors and lit roof edges.
export function blocks(c,r,w,base,height,shades,lights,size=1){
  for(let x=-w;x<w;){
    const width=Math.round((9+r()*27)*size),top=Math.round(base-height*(.12+r()*.9)*(.84+.22*sin(x*.032)))
    const face=shades[Math.floor(r()*shades.length)],side=Math.ceil(width*.22)
    rect(c,face,x,top,width,base-top)
    rect(c,'#16184355',x+width-side,top,side,base-top)
    rect(c,lights[0],x,top,width,1)
    if(r()>.42){
      rect(c,face,x+2,top-4,width*.52,4)
      if(r()>.6)rect(c,face,x+4,top-13,1,10)
    }
    const step=Math.max(3,Math.floor(size*5))
    for(let y=top+4;y<base-3;y+=step){
      if(r()<.18)continue
      for(let dx=2;dx<width-2;dx+=step)if(r()>.52)
        rect(c,lights[Math.floor(r()*lights.length)],x+dx,y,step-2,step>4?2:1)
    }
    x+=width+Math.round(r()*5)
  }
}

// The skyline is on this very canvas. Read narrow slices above the waterline,
// upside down, in progressively longer strokes as the ripples come nearer.
export const landTop=30
export function water(c,r,w,y,colors,shine){
  const bank=picture(w*2,y-landTop,p=>p.drawImage(c.canvas,0,0))
  rect(c,fade(c,y,y+153,...colors),-w,y,2*w,730-y)
  c.save()
  for(let i=0;i<120;i++){
    const source=y-landTop-3-Math.floor(i*1.7+r()*6)
    if(source<0)break
    c.globalAlpha=.52*(1-i/125)
    c.drawImage(bank,0,source,2*w,2,-w+(r()-.5)*(4+.23*i),y+i,2*w,1)
  }
  c.restore()
  bank.close?.()
  rect(c,shine,-w,y,2*w,1)
  for(let i=0;i<w*.69;i++){
    const x=(2*r()-1)*w,depth=1+134*r()
    rect(c,r()<.72?'#08164430':shine,x,y+depth,1+r()*(5+depth*.22),1)
  }
}
export function glints(c,t,half,y,h,color){
  for(let i=1;i<=65;i++){
    const x=(noise(i)*2-1)*half,depth=noise(i*14)*h
    const wave=sin(t*.029+i*2.5)
    if(wave>.05)rect(c,color,x,y+depth,wave*(3+depth*.14),1)
  }
}
export function birds(c,t,x,y,n,color){
  for(let i=0;i<n;i++){
    const u=x+(i-n/2)*13+sin(t*.003)*34,v=y+Math.abs(i-n/2)*4+cos(t*.009+i)*3
    const flap=sin(t*.092+i*3)*2-1
    poly(c,color,u-5,v+flap,u-1,v-1,u,v,u+2,v-1,u+5,v+flap,u,v+1.7)
  }
}
export function lantern(c,x,y,color,core){
  glow(c,x,y,40,color+'78')
  line(c,'#261633',1.6,x,y-36,x,y+17)
  rect(c,'#eda65a',x-1,y+16,2,7)
  rect(c,'#311a38',x-6,y-13,12,26)
  dot(c,color,x,y,10,11.5)
  dot(c,core,x-1,y,6,10)
  for(let i=-7;i<=7;i+=4)rect(c,'#7c17386e',x-8,y+i,16,1)
}

// The same stream of headlights can run back and forth over a viaduct.
export function traffic(c,t,half,y){
  for(const side of [-1,1])for(let i=0;i<19;i++){
    const x=side*((noise(i+47*side)*2*half+t*(.31+noise(i)*.08))%(half*2)-half)
    const v=y+side*2
    rect(c,side>0?'#fff5b5':'#ff6266',x,v,6,1.5)
    rect(c,'#fffbe5',x+side*3,v,2,1)
  }
}

// Crown made of individual fronds. Leaflets shorten towards the tip.
export function palm(c,r,x,y,h,lean,base,lit){
  const trunk=x+lean
  if(h<60){
    line(c,base,h*.044,trunk,y,x,y+h)
    for(let i=0;i<10;i++){
      const a=1.2*i,l=h*(.36+.15*r()),u=trunk+cos(a)*l,v=y+sin(a)*l*.63
      poly(c,base,trunk,y,(trunk+u)*.5,v-4,u,v+4,(trunk+u)*.5,v)
    }
    return
  }
  c.save()
  c.translate(trunk,y);c.scale(h/190,h/190)
  const bend=-lean*190/h
  const curve=t=>bend*t*(1.6-.6*t)
  for(let i=18;i>=0;i--){
    const v=i/19,u=(i+1)/19,a=curve(v),b=curve(u),width=4+v*6
    poly(c,base,a-width-1,v*190-1,a+width,v*190-1,b+width+1,u*190,b-width,u*190)
    line(c,lit,1,a-width,v*190,b-width,u*190)
    line(c,lit,1,a-width,v*190,a+1,v*190+3)
  }
  for(let i=0;i<14;i++){
    const side=i%2?1:-1,angle=Math.floor(i/2)*.29-.96+r()*.2,len=65+37*r(),droop=26+r()*18
    const at=t=>[side*cos(angle)*t*len,sin(angle)*t*len+t*t*droop]
    for(let j=0;j<17;j++){
      const t=j/17,[a,b]=at(t),[u,v]=at(t+.074),d=(.35+sin(t*Math.PI))*(7+r()*7)
      line(c,base,3-t*2,a,b,u,v)
      poly(c,base,a,b-2,u,v-2,u+side*d*.44,v+d)
      poly(c,base,a,b+1,u,v+1,u+side*d*.77,v-d*.45)
      if(j%2)line(c,lit,.8,a,b-2,u,v-2)
    }
  }
  dot(c,base,0,0,9,13)
  c.restore()
}
