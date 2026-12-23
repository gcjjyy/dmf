// The skyline is built once per viewport. One pixel of the city panorama
// represents 1/540 of the view's height. Offset the layers by camera travel.
function gradient(c,y,h,palette){
  const fade=c.createLinearGradient(0,y,0,y+h)
  for(const [at,color] of palette)fade.addColorStop(at,color)
  return fade
}
function rect(c,color,x,y,w,h){
  c.fillStyle=color
  c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))
}
function line(c,color,size,x,y,u,v){
  c.strokeStyle=color;c.lineWidth=size
  c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
}
function ellipse(c,color,x,y,rx,ry){
  c.fillStyle=color
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill()
}
export function glow(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00')
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
}
function random(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}

function sky(c,r,width){
  rect(c,gradient(c,0,360,[[0,'#302953'],[.22,'#724676'],[.47,'#e47383'],[.7,'#ffab73'],[.93,'#ffcd93'],[1,'#ec95a0']]),-width,0,width*2,420)
  for(let i=0;i<120;i++){
    const x=(r()-.5)*width*2,y=r()*155
    rect(c,'#ffe7d5a8',x,y,1,1)
    if(r()<.08){rect(c,'#fff2db66',x-2,y,5,1);rect(c,'#fff2db66',x,y-2,1,5)}
  }
  const sunY=227
  glow(c,0,sunY,307,'#ffad59a1')
  glow(c,0,sunY,114,'#ffe086b3')
  const disc=gradient(c,153,142,[[0,'#fffcda'],[.55,'#ffe0a0'],[1,'#ff9767']])
  c.save()
  c.beginPath();c.arc(0,sunY,65,0,Math.PI*2);c.clip()
  rect(c,disc,-70,157,140,65)
  for(let i=0;i<9;i++)rect(c,disc,-70,223+i*9,140,8-i*.72)
  c.restore()
  // Long ribbons of cloud; stair-stepped undersides catch the last light.
  for(let i=0;i<34;i++){
    const x=(r()-.5)*width*2,y=92+r()*183
    if(Math.abs(x)<120&&y>149)continue
    const len=35+r()*168
    const h=r()*17+1
    for(let j=0;j<9;j++){
      const sx=x+len*r()*.71
      const bottom=y+Math.floor(r()*4)*2
      const thick=Math.ceil(r()*h)
      const span=len*(.08+.4*r())
      rect(c,y<162?'#8f4c785e':'#dd737c73',sx,bottom-thick,span,thick)
      rect(c,y<162?'#fa939467':'#ffca8d80',sx,bottom-1,span+4,1)
    }
  }
  for(let i=0;i<37;i++){
    const x=(r()-.5)*width*2,y=135+r()*136
    rect(c,'#ffcca495',x,y,20+r()*82,r()*2+1)
  }
  // Two ridgelines haze out towards the valley in the middle of the scene.
  for(let j=0;j<2;j++){
    let y=0
    for(let x=-width;x<width;x+=4){
      y=y*.97+(r()-.5)*5
      const top=277+Math.sin(x/36+j*8)*11+Math.cos(x/88)*23+y+j*23
      rect(c,j?'#af6589':'#cc778d',x,top,5,151)
    }
  }
}

function city(c,r,w,layer){
  const count=[20,15,10][layer]
  const shade=['#994f78','#60446c','#302f55'][layer]
  const face=['#c06a88','#8c5377','#504469'][layer]
  const edge=['#f69c8e','#f79083','#c5758a'][layer]
  const gas=['#ffcd98','#faa695','#a5afff','#fd838b','#f6879b']
  for(let x=-w;x<w;){
    const width=Math.round((12+r()*22)*(layer*.76+1))
    const side=Math.floor(width*(.12+r()*.29))
    const skyline=248+layer*49+37*Math.cos(x/80)
    const top=Math.round(skyline-18-r()*83)
    const front=x>0?x:x+width-side
    rect(c,shade,x,top,width,409-top)
    rect(c,face,front,top,side,409-top)
    rect(c,edge,x>0?x:x+width-2,top,2,409-top)
    rect(c,edge,x,top,width,1)
    if(r()>.35){
      rect(c,shade,x+3,top-5,width/2,6)
      rect(c,shade,x+width*.62,top-8,5,8)
    }
    if(r()>.44){
      const mast=top-10-Math.round(19*r())
      rect(c,shade,x+width*.36,mast,2,top-mast)
      rect(c,'#ffb998',x+width*.36,mast,2,2)
    }
    const span=x>0?x+side:x
    const cell=layer+3
    const cols=Math.floor((width-side-3)/cell)
    if(layer===2&&r()>.63){
      for(let j=0;j<width-side-6;j+=5)rect(c,'#242747',span+3+j,top+2,2,397-top)
      rect(c,gas[1],span+2,top+5,width-side-5,1)
    }else{
      for(let y=top+5;y<397;y+=cell+2){
        const lit=r()
        if(lit>.94)rect(c,layer===2?'#181d3c83':'#ffd1985a',span+1,y,width-side-2,3)
        for(let j=0;j<cols;j++){
          if(r()>.35)continue
          const color=gas[Math.floor(r()*gas.length)]+(r()>.4?'8e':'40')
          rect(c,color,span+3+j*cell,y,cell-2,layer===0?1:2)
        }
      }
    }
    x+=Math.max(count,Math.round(width*(.68+r()*.6)))
  }
}

function tower(c,x){
  c.save();c.translate(x,0)
  const body='#554066',rim='#eb8283',lamp='#ffdda0'
  rect(c,body,-1,98,2,99)
  for(let i=0;i<5;i++)rect(c,i%2?'#97516b':body,-2,120+i*7,4,7)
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
  c.restore()
}

function billboard(c,x,y){
  c.save();c.translate(x,y)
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

export function horizon(aspect){
  const layers=[]
  const span=Math.ceil(270*aspect),width=span+185
  const towerX=Math.max(132,Math.min(444,span*.73))
  const lights=[]
  function build(speed,draw){
    const pane=document.createElement('canvas')
    pane.width=width*2;pane.height=412
    const c=pane.getContext('2d')
    c.translate(width,0)
    draw(c,random(247+speed),width)
    layers.push({pane,speed})
  }
  build(2,sky)
  build(8,(c,r,w)=>{
    city(c,r,w,0)
    tower(c,towerX)
  })
  build(18,(c,r,w)=>city(c,r,w,1))
  build(32,(c,r,w)=>{
    city(c,r,w,2)
    billboard(c,-Math.min(span*.78,493),282)
    const night=gradient(c,215,193,[[0,'#2e285400'],[1,'#20264ca1']])
    rect(c,night,-width,220,width*2,189)
    for(let x=-width+12;x<width;x+=63)lights.push([x,344+r()*22])
  })
  return (c,mid,tick)=>{
    c.save();c.imageSmoothingEnabled=false
    for(const {pane,speed} of layers)c.drawImage(pane,-width-mid*speed,0)
    c.fillStyle='#ffc793'
    for(const [x,y] of lights){
      if(Math.sin(tick*.07+x)>.62)continue
      rect(c,'#ffb883',x-32*mid,y,2,2)
    }
    if(tick%82<39)glow(c,towerX-8*mid,98,12,'#ff5555ec')
    c.restore()
  }
}

// Project the deck below the railing to the same horizon as the fighters.
// Painted stripes, tie-downs and the center ring all travel with the dolly.
export function rooftop(c,width,mid,unit,tick){
  const edge=377,w=width*.5
  const X=(x,y)=>(x-mid)*unit*(y-187)/267
  const step=unit*.71
  // Floodlit edge, recessed cable runs and safety barrier.
  rect(c,'#262645',-w,369,width,23)
  rect(c,'#f58f86',-w,369,width,1)
  for(let y=331;y<369;y+=18){
    rect(c,'#29273f',-w,y,width,4)
    rect(c,'#ac6e86',-w,y,width,1)
  }
  for(let i=-Math.ceil(w/step)-5;i<=Math.ceil(w/step)+5;i++){
    const x=Math.round((i-mid)*step)
    rect(c,'#252340',x-4,329,8,48)
    rect(c,'#654468',x-4,329,2,48)
    rect(c,'#201d39',x-6,328,12,5)
    rect(c,'#382943',x-5,324,10,4)
    const hue=i%4===0?'#ff694e':'#93c9ff'
    glow(c,x,325,14,hue+'ae')
    rect(c,hue,x-3,324,6,3)
    rect(c,'#ffe7cd',x-2,324,4,1)
    rect(c,'#484363',x+4,371,step-8,5)
    rect(c,'#9398ce',x+10,373,step-20,2)
    for(let j=-1;j<=1;j++)rect(c,'#393047',x+step*.5+j*4,372,2,3)
  }
  const face=gradient(c,edge,165,[[0,'#575279'],[.18,'#6c6a8a'],[.58,'#515275'],[1,'#353858']])
  rect(c,face,-w,edge,width,168)
  const light=c.createLinearGradient(-w,0,w,0)
  for(const [t,s] of [[0,'#13183892'],[.22,'#2525481f'],[.5,'#ffab8b4d'],[.78,'#2525481f'],[1,'#13183892']])light.addColorStop(t,s)
  rect(c,light,-w,edge,width,168)
  for(const y of [387,411,440,478,527]){
    rect(c,'#20214188',-w,y,width,1)
    rect(c,'#f8b6be3d',-w,y+1,width,1)
  }
  for(let j=-Math.ceil(w/step)-5;j<=Math.ceil(w/step)+5;j++){
    const x=j+.5
    line(c,'#24264288',1.45,X(x,377),377,X(x,540),540)
    line(c,'#dba2b534',1,X(x,377)+1,377,X(x,540)+1,540)
    for(const y of [411,440,478,527]){
      rect(c,'#2e2e4d',X(x,y)-2,y-1,5,2)
      rect(c,'#f0c1d155',X(x,y)-2,y+1,5,1)
    }
  }
  for(const y of [395,400,498,505])rect(c,'#fec7958c',-w,y,width,y===400||y===498?1.5:3)
  for(let j=-Math.ceil(w*6/step)-17;j<=Math.ceil(w*6/step)+17;j++){
    const x=j*.17
    line(c,'#a595ad',1,X(x,509),509,X(x-.05,516),516)
    if(j%5===0)line(c,'#e3c4bf',3,X(x,508),508,X(x-.05,521),521)
  }
  for(const [meters,stroke,alpha] of [[1.55,2,.5],[1.48,5,.44],[1.36,1,.58],[.51,2,.4]]){
    c.strokeStyle='#ffdebe';c.globalAlpha=alpha;c.lineWidth=stroke
    c.beginPath()
    const radius=meters*unit
    c.ellipse(-mid*unit,454,radius,radius*.176,0,0,Math.PI*2);c.stroke()
  }
  c.globalAlpha=1
  for(let i=-1;i<=1;i++){
    line(c,'#ffdec280',unit*.076,X(i*.124-.09,463),463,X(i*.124+.09,445),445)
  }
  for(const s of [-1,1]){
    // Faint warm reflections on the outer lane.
    const x=(.26*Math.sin(tick*.01)*.02+s)*w*.82
    for(let i=0;i<9;i++){
      const len=i*4+32
      rect(c,'#ffac8940',x-len*.5+Math.sin(3*i)*15,380+i*2,len,1)
    }
  }
}
