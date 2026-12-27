// Natural Earth 1:110m coastlines from world-atlas, twentieths of a degree.
// See /map-license.txt. Project around the halfway point of the great circle
// so the Arctic flight crosses the date line without a seam or a second world.
import coast from './coastline.txt?raw'
import {clamp,picture} from './arena-paint.js'
import {dice,rect} from './story-brushes.js'

const degree=Math.PI/180
const {sin,cos,abs,min,max,round,floor}=Math
let rings,land

function projection(path,width,height,unit){
  const [lon,lat]=path[path.length>>1],s=sin(lat*degree),c=cos(lat*degree)
  // Local east and south on a stereographic chart.
  function local(x,y){
    const a=(x-lon)*degree,b=y*degree
    const u=cos(b)*cos(a),v=sin(b),k=2/(1+c*u+s*v)
    return [k*cos(b)*sin(a),k*(s*u-c*v)]
  }
  const [dx,dy]=local(...path.at(-1))
  // Leave room for the illustrated pins. Roll long north-south trips to the
  // long side of the screen. The compass turns with the chart.
  const spanX=max(width*.34,width-270*unit)*(abs(dx)<.15?.69:.80)
  const spanY=max(1,height-194*unit)
  const slope=dy/dx,limit=spanY/spanX
  const pitch=Math.sign(slope)*clamp(abs(slope),height>width?.67*limit:0,.8*limit)
  const angle=Math.atan(pitch)-Math.atan(slope)
  const zoom=spanX/(2*Math.hypot(dx,dy))*Math.hypot(1,pitch)
  const ox=width/2,oy=height/2+unit*18
  const u=cos(angle),v=sin(angle)
  function point(x,y){
    const [a,b]=local(x,y)
    return [ox+zoom*(a*u-b*v),oy+zoom*(a*v+b*u)]
  }
  function biome(x,y,rough){
    const a=(x-ox)/zoom,b=(y-oy)/zoom
    const east=a*u+b*v,south=b*u-a*v,k=4/(4+a*a+b*b)
    const north=(2*k-1)*s-k*c*south
    if(abs(north)>.897+rough*.08)return 2
    if(north<.13||north>.8)return 0
    const longitude=lon+Math.atan2(k*east,(2*k-1)*c+k*s*south)/degree
    const meridian=longitude-360*Math.round(longitude/360)
    if(meridian< -18||meridian>110)return 0
    const latitude=Math.asin(north)/degree+rough*6
    // The Sahara, Arabian peninsula, central Asian and Gobi deserts.
    if(meridian<=58)return latitude>12&&latitude<34?1:0
    if(meridian<75)return latitude>21&&latitude<40?1:0
    return latitude>37&&latitude<45?1:0
  }
  function coastline(ctx){
    land??=new Path2D(coast)
    rings??=coast.trim().slice(1,-1).split('ZM').map(seq=>seq.split(' ').map(pair=>{
      const [x,y]=pair.split(',')
      return [x/20,-y/20]
    }))
    const mask=new Path2D()
    // The ring around the antipode becomes the outside of the chart.
    if(ctx.isPointInPath(land,(lon+(lon>0?-180:180))*20,lat*20,'evenodd')){
      mask.rect(0,0,width,height)
    }
    for(const ring of rings){
      mask.moveTo(...point(...ring[0]))
      for(const pair of ring)mask.lineTo(...point(...pair))
      mask.closePath()
    }
    ctx.fill(mask,'evenodd')
  }
  return {point,biome,coastline,angle}
}

// A two-pass distance field gives even bands of cliff, surf and shallow
// water. Work on the small pixel-art canvas once, never in the frame loop.
function distance(w,h,data,land){
  const d=new Uint16Array(w*h)
  for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){
    if((data[i*4+3]>=128)===land)continue
    d[i]=x?d[i-1]+3:4096
    if(y)d[i]=min(d[i],d[i-w]+3,x?d[i-w-1]+4:4096,x<w-1?d[i-w+1]+4:4096)
  }
  for(let y=h-1,i=d.length-1;y>=0;y--)for(let x=w-1;x>=0;x--,i--){
    if(!d[i])continue
    if(x<w-1)d[i]=min(d[i],d[i+1]+3)
    if(y<h-1)d[i]=min(d[i],d[i+w]+3,x?d[i+w-1]+4:4096,x<w-1?d[i+w+1]+4:4096)
  }
  return d
}
function texture(w,h,random){
  const tiles=Float32Array.from({length:16384},()=>random()-.5)
  const sample=(x,y)=>tiles[(y&127)*128+(x&127)]
  const field=new Float32Array(w*h)
  // Interpolate a whole scanline at once. At each scale, neighbouring
  // pixels between grid points share the same slope.
  for(const [s,amp] of [[22,1],[9,.52],[4,.3]])for(let y=0;y<h;y++){
    const j=floor(y/s),b=y/s-j
    let base=(1-b)*sample(0,j)+b*sample(0,j+1)
    for(let x=0,i=1;x<w;x+=s,i++){
      const next=(1-b)*sample(i,j)+b*sample(i,j+1),step=(next-base)/s
      for(let k=0;k<s&&x+k<w;k++)field[y*w+x+k]+=amp*(base+k*step)
      base=next
    }
  }
  return field
}

const palettes=[
  [0x277368,0x36986b,0x53ad64,0x78c85e,0x98d560,0xb8de70,0xd6e87b],
  [0xb87c46,0xd99c53,0xe7aa56,0xefbd60,0xffcc71,0xffda84,0xffe99d],
  [0x4d87b8,0x6fa6ce,0x8fbddb,0xadd4e3,0xcaedea,0xdff8ec,0xfffdef]
]
const ocean=[0x4ae1d1,0x28cccd,0x17b5c8,0x109cc1,0x1388bc,0x1177b3,0x1469a8,0x175d9f,0x185197]
function base(ctx,w,h,map,random){
  map.coastline(ctx)
  const pixels=ctx.getImageData(0,0,w,h),data=pixels.data
  const shore=distance(w,h,data,true),inland=distance(w,h,data,false)
  const field=texture(w,h,random),zones=new Uint8Array(w*h)
  for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){
    const rough=field[i]+random()*.08
    let rgb
    if(shore[i]){
      const under=y>2&&!shore[i-3*w]
      if(shore[i]<=3)rgb=under?0x96634a:0xb2ffe4
      else if(under)rgb=shore[i]<=6?0x734658:0x225375
      else if(y>=4&&!shore[i-4*w])rgb=0x116c92
      else{
        const depth=Math.sqrt(shore[i]-3)*.44+rough*1.55
        rgb=ocean[clamp(floor(depth),0,8)]
      }
    }else{
      const zone=map.biome(x,y,rough)
      zones[i]=zone
      const above=y&&shore[i-w],below=y<h-1&&shore[i+w]
      const tone=clamp(round(3.55+rough*5),0,6)
      rgb=palettes[zone][tone]
      if(inland[i]<=3)rgb=zone===2?0xf4faff:above?0xffef9c:below?0xedb35d:0xffdc7e
    }
    data[4*i]=rgb>>16;data[4*i+1]=(rgb>>8)&255;data[4*i+2]=rgb&255;data[4*i+3]=255
  }
  ctx.putImageData(pixels,0,0)
  return {shore,inland,zones}
}

function pine(c,x,y,h){
  rect(c,'#2b695c77',x-h*.46,y,h*1.4,2)
  rect(c,'#58473a',x,y-2,1,3)
  for(let i=0;i<h-1;i++){
    const r=floor(i*.48)
    rect(c,'#175456',x-r,y-h+i,2*r+1,1)
    if(i<h-2)rect(c,i<h*.52?'#65be6b':'#2c8b56',x-r,y-h+i,r+1,1)
  }
}
const cliff=[
  ['#367263','#4b9380','#819967','#adbb79','#dde793'],
  ['#a25e44','#b56e4c','#da9557','#f7c873','#ffe0a5'],
  ['#43749b','#528bb0','#78a7cd','#b7dbec','#fcfffa']
]
function summit(c,x,y,h,zone){
  const shade=cliff[zone],w=round(h*.88)
  rect(c,'#26454d57',x-w+1,y,w*2+3,2)
  for(let i=0;i<h;i++){
    const stripe=round(i*.9+sin(i*1.6)*.6),ridge=round(sin(i*.65)*i*.16)
    const left=x-stripe,right=x+stripe+1
    rect(c,shade[0],left,y-h+i,right-left,1)
    rect(c,shade[1],left,y-h+i,2*stripe,1)
    rect(c,shade[3],left,y-h+i,stripe+ridge+1,1)
    rect(c,shade[4],left,y-h+i,round(i*.24),1)
    if(i>h*.5){
      rect(c,shade[0],x+round(i*.47),y-h+i,round(i*.2),1)
      rect(c,shade[2],x+ridge-round(i*.23),y-h+i,round(i*.15),1)
    }
    if(zone!==1&&(h>=11||zone===2)&&i<h*.42){
      rect(c,'#faffed',left,y-h+i,stripe+ridge+1,1)
      rect(c,'#acdbea',x+ridge+1,y-h+i,stripe-ridge,1)
      if(i>=h*.32)rect(c,shade[1],x+ridge-1,y-h+i,2,1)
    }
  }
}

// Repeat trees and ridges by stamping one sprite of each height.
const stamps=new Map()
function feature(c,x,y,h,zone){
  const key=zone===undefined?h:(zone+1)*100+h
  if(!stamps.has(key)){
    const draw=zone===undefined?pine:summit
    stamps.set(key,picture(2*h+7,h+2,g=>draw(g,h+3,h,h,zone)))
  }
  c.drawImage(stamps.get(key),x-h-3,y-h)
}

// Small rivers on the travel atlas, from source towards the sea. Sampling
// only over land also clips deltas at the actual outline of the coast.
const rivers=[
  [[128.7,37],[128.2,37.2],[127.9,37.1],[127.4,37.5],[126.9,37.5],[126.2,37.8]],
  [[128.9,36.9],[128.3,36.5],[128.4,35.7],[129.1,35.1]],
  [[139,36.8],[139.5,36.3],[140.6,35.9],[140.9,35.7]],
  [[95,33],[100,27],[104,29],[111,30],[114,30.5],[117,30],[122,32]],
  [[31,2],[30,8],[32,12],[33,17],[30,19],[33,24],[31,29],[31,32]],
  [[82,31],[87,29],[95,29],[92,26],[90,25],[90,21]],
  [[74,35],[72,32],[71,29],[68,27],[67,23]],
  [[-74,-5],[-69,-3],[-63,-4],[-60,-3],[-56,-2],[-52,-2],[-48,-.5]],
  [[-93,47],[-91,43],[-90,38],[-90,34],[-92,31],[-89,28]],
  [[-120,61],[-125,64],[-129,65],[-135,70]],
  [[107,54],[115,59],[124,60],[130,62],[124,66],[126,73]]
]
function streams(c,map,w,h,{inland}){
  for(const stream of rivers){
    const points=[]
    let [x,y]=map.point(...stream[0])
    for(const pos of stream.slice(1)){
      const [a,b]=map.point(...pos),length=Math.hypot(a-x,b-y)
      if(length<w+h)for(let j=0;j<length;j++){
        const t=j/length,bend=Math.sin(j*.33)*Math.sin(Math.PI*t)
        const u=round(x+t*(a-x)+bend),v=round(y+t*(b-y)-bend)
        if(u>=0&&u<w&&v>=0&&v<h&&inland[u+v*w])points.push([u,v])
      }
      x=a;y=b
    }
    for(const [u,v] of points)rect(c,'#5eaa76',u-1,v-1,4,4)
    for(const [u,v] of points)rect(c,'#259ac0',u,v,2,2)
    for(const [u,v] of points)rect(c,'#62dede',u,v,1,1)
  }
}

// Geographic spines of the taller ranges. Densities and sprite sizes stay
// constant in screen space, including the close view of Korea and Japan.
const ranges=[
  [[128,42],[128.6,38],[128.8,36],[127.7,35.5]],
  [[130.9,33.2],[133.2,35],[136.1,35.3],[138.2,36],[140.7,38],[140.6,40.7],[142.6,43.6]],
  [[120.9,22.7],[121.3,24.4]],[[102,33],[110,30],[117,26],[118,28]],
  [[66,32],[73,35],[80,31],[88,28],[96,29],[103,24]],
  [[39,37],[49,35],[55,29]],[[78,43],[88,46],[104,48]],
  [[5,44],[10,47],[16,47]],[[44,11],[37,8],[31,-2]],
  [[-123,56],[-113,45],[-106,38],[-103,23],[-91,15]],
  [[-74,9],[-79,-5],[-70,-16],[-67,-25],[-71,-47]],
  [[-85,35],[-80,38],[-73,45]],[[111,54],[126,55],[141,51]]
]
function features(c,map,w,h,{shore,inland,zones},r){
  const items=[],sparkles=[],ships=[]
  for(let i=0;i<w*h/57;i++){
    const x=floor(r()*w),y=floor(r()*h),j=x+y*w,zone=zones[j]
    if(shore[j]){
      if(shore[j]>24&&r()<.21)sparkles.push([x,y,6*r()])
      else if(shore[j]>60&&r()<.02&&ships.length<4&&ships.every(([a,b])=>Math.hypot(x-a,y-b)>85))ships.push([x,y,r()])
      else rect(c,r()>.5?'#b5fff23c':'#70eaee44',x,y,2+r()*6,1)
    }else if(inland[j]>7){
      if(zone===1){
        rect(c,'#ce7b446e',x,y,6,1);rect(c,'#fff3ad98',x+2,y-1,5,1)
      }else if(zone===0&&r()>.69){
        for(let n=0;n<4;n++){
          const dx=x+floor(r()*12-6),dy=y+floor(r()*6-3)
          if(inland[dx+dy*w]>4)items.push([dx,dy,4+floor(r()*4)])
        }
      }else rect(c,'#ffffff5c',x,y,1+r()*2,1)
    }
  }
  for(const range of ranges){
    let prev
    for(const pos of range){
      const p=map.point(...pos)
      if(prev){
        const n=min(110,Math.ceil(Math.hypot(p[0]-prev[0],p[1]-prev[1])/11))
        for(let j=0;j<n;j++){
          const x=round(prev[0]+(p[0]-prev[0])*j/n+r()*6-3)
          const y=round(prev[1]+(p[1]-prev[1])*j/n+r()*8-4)
          const k=x+y*w
          if(x>=0&&x<w&&y>=0&&y<h&&inland[k]>5)
            items.push([x,y,min(10+floor(r()*11),6+round(inland[k]/2)),zones[k]])
        }
      }
      prev=p
    }
  }
  items.sort((a,b)=>a[1]-b[1])
  for(const item of items)feature(c,...item)
  return {sparkles,ships}
}

export function atlas(path,width,height,unit){
  const pixel=clamp(max(width/560,height/328),1.4,8)
  const w=Math.ceil(width/pixel),h=Math.ceil(height/pixel)
  const map=projection(path,w,h,unit/pixel)
  const random=dice(419)
  let details
  const terrain=picture(w,h,c=>{
    const fields=base(c,w,h,map,random)
    streams(c,map,w,h,fields)
    details=features(c,map,w,h,fields,random)
  })
  const screen=([x,y])=>[width*x/w,height*y/h]
  return {terrain,course:path.map(pos=>screen(map.point(...pos))),...details,angle:map.angle}
}
