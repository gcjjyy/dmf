// The city behind the roof. It is painted once for all windows, one pixel for
// each 1/540 of the view's height, and slides past in four layers.
import { stage } from './arsenal.js'
import { clamp, glow, picture } from './arena-paint.js'

// The panes reach above the picture and below the far edge of the roof for a
// camera that looks up at a jump, by 84 pixels at most. The roof hides the rest,
// see arena-roof.js, but there is some city to be seen on either side of it.
const above=52, below=572, roofline=377, hidden=408, street=372

export function gradient(c,y,h,palette){
  const fade=c.createLinearGradient(0,y,0,y+h)
  for(const [at,color] of palette)fade.addColorStop(at,color)
  return fade
}
export function rect(c,color,x,y,w,h){
  c.fillStyle=color
  c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))
}
export function line(c,color,size,x,y,u,v){
  c.strokeStyle=color;c.lineWidth=size
  c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
}
function random(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}

function heavens(c,r,width,p){
  rect(c,p.sky[0][1],-width,-above,width*2,above)
  rect(c,gradient(c,0,360,p.sky),-width,0,width*2,below)
  for(let i=0;i<width*.15;i++){
    const x=(r()-.5)*width*2,y=r()*155
    rect(c,p.stars[0],x,y,1,1)
    if(i%3===0)rect(c,p.stars[0],-x,y*.5-above,1,1)
    if(r()<.08){rect(c,p.stars[1],x-2,y,5,1);rect(c,p.stars[1],x,y-2,1,5)}
  }
  const {y:sunY,r:size,halo,disc:shades,bands}=p.sun
  glow(c,0,sunY,307,halo[0])
  glow(c,0,sunY,114,halo[1])
  const disc=gradient(c,sunY-size-9,size*2+12,shades)
  c.save()
  c.beginPath();c.arc(0,sunY,size,0,Math.PI*2);c.clip()
  if(bands){
    rect(c,disc,-size-5,sunY-70,size*2+10,65)
    for(let i=0;i<9;i++)rect(c,disc,-size-5,sunY-4+i*9,size*2+10,8-i*.72)
  }else rect(c,disc,-size,sunY-size,size*2,size*2)
  c.restore()
  // Long ribbons of cloud; stair-stepped undersides catch the last light.
  for(let i=0;i<width*.043;i++){
    const x=(r()-.5)*width*2,y=92+r()*183
    if(Math.abs(x)<120&&y>149)continue
    const len=35+r()*168
    const h=r()*17+1
    for(let j=0;j<9;j++){
      const sx=x+len*r()*.71
      const bottom=y+Math.floor(r()*4)*2
      const thick=Math.ceil(r()*h)
      const span=len*(.08+.4*r())
      const [body,lit]=y<162?p.clouds.high:p.clouds.low
      rect(c,body,sx,bottom-thick,span,thick)
      rect(c,lit,sx,bottom-1,span+4,1)
    }
  }
  for(let i=0;i<width*.047;i++){
    const x=(r()-.5)*width*2,y=135+r()*136
    rect(c,p.clouds.streak,x,y,20+r()*82,r()*2+1)
  }
  // Two ridgelines haze out towards the valley in the middle of the scene.
  for(let j=0;j<2;j++){
    let y=0
    for(let x=-width;x<width;x+=4){
      y=y*.97+(r()-.5)*5
      const top=277+Math.sin(x/36+j*8)*11+Math.cos(x/88)*23+y+j*23
      rect(c,p.ridges[j],x,top,5,below-top)
    }
  }
}

function city(c,r,w,p,layer){
  const count=[20,15,10][layer]
  const shade=p.shade[layer],face=p.face[layer],edge=p.edge[layer],gas=p.windows,[bright,dim]=p.glass
  // The storeys below the roof line have dice of their own, so that they leave
  // the skyline above as it is.
  const cellar=random(911+layer)
  for(let x=-w;x<w;){
    const width=Math.round((12+r()*22)*(layer*.76+1))
    const side=Math.floor(width*(.12+r()*.29))
    const skyline=248+layer*49+37*Math.cos(x/80)
    const top=Math.round(skyline-18-r()*83)
    const front=x>0?x:x+width-side
    rect(c,shade,x,top,width,below-top)
    rect(c,face,front,top,side,below-top)
    rect(c,edge,x>0?x:x+width-2,top,2,below-top)
    rect(c,edge,x,top,width,1)
    if(r()>.35){
      rect(c,shade,x+3,top-5,width/2,6)
      rect(c,shade,x+width*.62,top-8,5,8)
    }
    if(r()>.44){
      const mast=top-10-Math.round(19*r())
      rect(c,shade,x+width*.36,mast,2,top-mast)
      rect(c,p.tip,x+width*.36,mast,2,2)
    }
    const span=x>0?x+side:x
    const cell=layer+3
    const cols=Math.floor((width-side-3)/cell)
    const storey=(y,dice,sparse)=>{
      const lit=dice()
      if(lit>.94)rect(c,layer===2?'#181d3c83':p.lit,span+1,y,width-side-2,3)
      for(let j=0;j<cols;j++){
        if(dice()>sparse)continue
        const color=gas[Math.floor(dice()*gas.length)]+(dice()>.4?bright:dim)
        rect(c,color,span+3+j*cell,y,cell-2,layer===0?1:2)
      }
    }
    if(layer===2&&r()>.63){
      for(let j=0;j<width-side-6;j+=5)rect(c,'#242747',span+3+j,top+2,2,below-top)
      rect(c,gas[1],span+2,top+5,width-side-5,1)
    }else{
      let y=top+5
      for(;y<397;y+=cell+2)storey(y,r,.35)
      if(layer)for(;y<below;y+=cell+2)storey(y,cellar,.35)
    }
    x+=Math.max(count,Math.round(width*(.68+r()*.6)))
  }
}

function tower(c,[body,stripe,rim,lamp]){
  rect(c,body,-1,98,2,99)
  for(let i=0;i<5;i++)rect(c,i%2?stripe:body,-2,120+i*7,4,7)
  rect(c,body,-3,153,6,15)
  for(let i=0;i<4;i++)rect(c,body,-4-i*3,166+i*3,8+i*6,4)
  rect(c,body,-17,178,34,13)
  rect(c,rim,-18,177,36,2)
  for(let i=0;i<11;i++)rect(c,lamp,-16+i*3,182,2,3)
  for(let i=0;i<4;i++)rect(c,body,-15+i*3,191+i*3,30-i*6,3)
  rect(c,body,-5,201,10,141)
  rect(c,rim,-5,200,2,134)
  for(let i=0;i<7;i++)rect(c,body,-5-i,263+i*6,10+i*2,7)
  for(let i=0;i<3;i++)rect(c,body,-9+i*2,223+i*3,18-i*4,4)
  glow(c,0,98,8,'#ff3345e1')
  rect(c,'#fff1da',-1,97,3,3)
}

function billboard(c,y){
  c.save();c.translate(0,y)
  for(let i=-2;i<=2;i++){
    line(c,'#222445',3,i*31,0,i*31,87)
    if(i<2){
      line(c,'#282546',2,i*31,30,(i+1)*31,59)
      line(c,'#282546',2,i*31,59,(i+1)*31,30)
    }
  }
  rect(c,'#1e213b',-75,-23,150,58)
  rect(c,'#6f567a',-75,-23,150,2)
  rect(c,'#423255',-70,-18,140,48)
  c.save()
  c.translate(-59,-11);c.transform(1,0,-.24,1,6,0)
  c.shadowColor='#ff4762';c.shadowBlur=12
  for(let i=0;i<3;i++)rect(c,'#ff6748',i*9,0,5,27)
  c.fillStyle='#ffd6ae'
  c.fill(new Path2D('M28 0h21l6 5v17l-6 5H28zm9 7v13h7l2-2V9l-2-2zM58 0h10l6 13 6-13h10v27h-8V13l-5.4 11h-5.2L66 13v14h-8zM93 0h23v7h-14v4h12v6.5h-12V27h-9z'),'evenodd')
  c.restore()
  for(let j=-16;j<30;j+=3)rect(c,'#201c372e',-70,j,141,1)
  for(let i=-2;i<=2;i++)rect(c,'#ff8a78',i*27-8,24,16,1)
  c.restore()
}

// Wide enough for a picture three times as wide as high, or for a wider one if
// there is need. The size of the window does not matter otherwise, so what is
// painted for the lobby also fits the match.
export const breadth=aspect=>Math.max(3,Math.ceil(aspect))
export function* horizon(aspect,p){
  // The nearest pane moves by 32 pixels for every metre of the stage.
  const width=270*aspect+Math.ceil(32*(stage.wall+1))+24
  // Only what can be seen is kept. Browsers count the bytes of all pictures that
  // go into an image, and stop to work them off when it gets too much.
  const pane=(top,bottom,seed,draw)=>({top,sheet:picture(width*2,bottom-top,c=>{
    c.translate(width,-top)
    draw(c,random(seed),width,p)
  })})
  // Landmarks have a place in the window, not in the city.
  const landmark=(w,h,x,y,at,draw)=>({x,y,at,sheet:picture(w,h,c=>{c.translate(-x,-y);draw(c)})})
  const haze=c=>rect(c,gradient(c,215,below-215,p.haze),-width,215,width*2,below-215)
  const nearest=(c,r,w)=>{
    // Down in the streets there is nothing to be seen between the houses.
    const dark=p.shade[2]
    rect(c,gradient(c,316,roofline-316,[[0,dark+'00'],[1,dark]]),-w,316,w*2,roofline-316)
    rect(c,dark,-w,roofline,w*2,below-roofline)
    city(c,r,w,p,2)
    haze(c)
  }
  // Layers move with the camera by `speed` pixels per metre and by `tilt` of
  // its rise.
  const layers=[{speed:2,tilt:.35,far:pane(-above,hidden,249,heavens)}]
  yield
  const tall=landmark(40,260,-20,88,half=>clamp(half*.73,132,444),c=>tower(c,p.tower))
  layers.push({speed:8,tilt:.45,far:pane(88,hidden,255,(c,r,w)=>city(c,r,w,p,0)),front:tall})
  yield
  layers.push({speed:18,tilt:.55,far:pane(128,hidden,265,(c,r,w)=>city(c,r,w,p,1))})
  yield
  const sign=landmark(160,130,-80,250,half=>-Math.min(half*.62,330),c=>{
    billboard(c,282)
    c.globalCompositeOperation='source-atop';haze(c);c.globalCompositeOperation='source-over'
  })
  layers.push({speed:32,tilt:.70,far:pane(176,hidden,279,nearest),front:sign})
  yield
  layers[3].low=pane(street,below,279,nearest)
  yield
  const lights=[],dice=random(3)
  for(let x=-width+12;x<width;x+=63)lights.push([x,344+dice()*22])

  // `half` is half the width of the picture. Between `left` and `right` the roof
  // hides everything below its far edge, on either side of it the nearest layer
  // does. So nothing else needs to be painted there.
  return (c,mid,pan,tick,half,[left,right])=>{
    c.save();c.imageSmoothingEnabled=false
    // The pieces meet at whole pixels of the screen, or the seam would show.
    const {a:k,e,f}=c.getTransform()
    const column=x=>(Math.round(x*k+e)-e)/k,row=y=>(Math.round(y*k+f)-f)/k
    const from=column(-half-20),to=column(half+20),edge=row(roofline+3+pan),end=row(570)
    for(const {speed,tilt,far,low,front} of layers){
      const x=-width-mid*speed
      // Safari draws nothing at all of a piece that reaches a hair beyond its
      // sheet, on any side.
      const piece=({sheet,top},x0,y0,x1,y1)=>{
        const y=top+pan*tilt
        x0=Math.max(x0,x);x1=Math.min(x1,x+sheet.width-.01)
        y0=Math.max(y0,y);y1=Math.min(y1,y+sheet.height-.01)
        if(x1>x0&&y1>y0)c.drawImage(sheet,x0-x,y0-y,x1-x0,y1-y0,x0,y0,x1-x0,y1-y0)
      }
      piece(far,from,row(Math.max(-20,far.top+pan*tilt)),to,edge)
      if(low){piece(low,from,edge,column(left+3),end);piece(low,column(right-3),edge,to,end)}
      if(front)c.drawImage(front.sheet,front.at(half)+front.x-mid*speed,front.y+pan*tilt)
    }
    for(const [x,y] of lights){
      const place=x-32*mid
      if(Math.abs(place)<half&&Math.sin(tick*.07+x)<=.62)rect(c,p.blink,place,y+pan*.70,2,2)
    }
    if(tick%82<39)glow(c,tall.at(half)-8*mid,98+pan*.45,12,'#ff5555ec')
    c.restore()
  }
}
