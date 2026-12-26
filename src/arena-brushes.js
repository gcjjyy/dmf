// Brushes for the moves of the twelve, see kits/NN-name-show.js. They paint in
// metres with y pointing up. arena-paint.js has the simplest ones, these are made
// of them: compressed air, wind, lightning, light, stone, squares and letters.
import { arc, clamp, fill, glow, noise, out, picture, polygon, shard, smooth, tau } from './arena-paint.js'
export { arc, clamp, fade, fill, glow, noise, out, picture, polygon, shard, smooth, tau } from './arena-paint.js'

const {cos,sin,PI}=Math
export const pale='#fff8dc', ink='#1a1030'

// Mixes two colours of the form #rrggbb.
export function blend(a,b,t){
  const part=(s,i)=>parseInt(s.slice(1+2*i,3+2*i),16)
  return '#'+[0,1,2].map(i=>Math.round(part(a,i)+(part(b,i)-part(a,i))*clamp(t)).toString(16).padStart(2,'0')).join('')
}

// A bow of compressed air. Its outermost point is at x, height y. `tall` and
// `deep` are half its height and depth, `lean` lifts the point.
export function bow(c,color,x,y,tall,deep,alpha,lean=0){
  if(alpha<=0)return
  const crescent=(k,w)=>{
    c.beginPath()
    c.moveTo(x-deep*.9,y+tall*k)
    c.quadraticCurveTo(x+deep*.9*k,y+lean,x-deep*.9,y-tall*k)
    c.quadraticCurveTo(x+deep*.9*k-w*2,y+lean,x-deep*.9,y+tall*k)
    c.fill()
  }
  c.globalAlpha=alpha*.45;fill(c,color,()=>crescent(1,deep*.95))
  c.globalAlpha=alpha*.95;fill(c,color,()=>crescent(1,deep*.45))
  c.globalAlpha=alpha;fill(c,pale,()=>crescent(.80,deep*.16))
}
// Short dashes of wind that run up to x and no further.
export function wind(c,color,x,y,tall,length,seed,alpha){
  if(alpha<=0)return
  c.globalAlpha=alpha*.8
  fill(c,color,()=>{for(let i=0;i<5;i++){
    const h=(i/4-.5)*2
    shard(c,x-.03-.10*h*h,y+h*tall*.8,PI,length*(.55+.45*noise(seed+i)),.014)
  }})
}
// Streaks left behind on a rush, `strength` from 0 to 1. They tell the way, not
// the reach.
export function rush(c,color,strength,seed=0){
  if(strength<=0)return
  c.globalAlpha=strength*.75
  const streaks=(from,step)=>{for(let i=from;i<13;i+=step)
    shard(c,-.30-noise(seed+i*4)*.7,.16+noise(seed+i*3)*1.5,PI,.40+noise(seed+i)*.60,.007+noise(seed+i)*.010)}
  fill(c,color,()=>streaks(0,1))
  fill(c,pale,()=>streaks(2,5))
}
// Splinters that run together at a point, `t` frames after they set out.
export function gather(c,color,x,y,t,strength,size=1){
  if(strength<=0)return
  c.globalAlpha=strength*.8
  glow(c,x,y,.62*size,color+'88')
  fill(c,color,()=>{for(let i=0;i<12;i++){
    const a=i*tau/12+t*.012,d=(.22+.60*clamp(1-t/11))*size
    shard(c,x+d*cos(a),y+d*sin(a),a+PI,.22*size,.012*size)
  }})
}
// Splinters that fly apart from a point, `u` from 0 to 1 over their life.
export function burst(c,color,x,y,u,{count=10,size=.5,width=.026,seed=0,from=0,to=tau,gravity=0}={}){
  if(u<0||u>=1)return
  c.globalAlpha=1-u*u
  fill(c,color,()=>{for(let i=0;i<count;i++){
    const a=from+(to-from)*(i+.6*noise(seed+i))/count,r=size*(.35+.65*noise(seed+i*3))*out(u)
    shard(c,x+cos(a)*r,y+sin(a)*r-gravity*u*u,a+PI,size*.55*(1-u)*(.5+.5*noise(seed+i*7)),width*(1-u*.7))
  }})
}
// A ring on the floor that spreads, `u` from 0 to 1.
export function ripple(c,color,x,u,{size=.7,width=.05}={}){
  if(u<0||u>=1)return
  const r=size*(.25+.75*out(u))
  c.globalAlpha=1-u
  arc(c,color,x,.02,r,r*.176,width*(1-u))
  arc(c,pale,x,.02,r*.84,r*.15,width*.35*(1-u))
}
// A few flashes of lightning, painted once from left to right and stretched
// between two points. `n` picks one of the four, `core` and `edge` its colours.
const flashes=new Map()
const wide=520, tall=150
export function bolt(c,n,[x0,y0],[x1,y1],{color='#36cfff',edge='#2f50ff',size=1}={}){
  const pick=(n|0)%4,key=color+edge+pick
  let image=flashes.get(key)
  if(!image)flashes.set(key,image=picture(wide,tall,c=>{
    const line=(seed,rough,color,width)=>{
      c.beginPath();c.moveTo(0,tall/2)
      for(let i=1;i<=30;i++){
        const u=i/30,ends=Math.min(1,u*6,(1-u)*7)
        c.lineTo(u*wide,tall/2+ends*(sin(i*.55+seed)*8+rough*(noise(seed*5+i)-.5)))
      }
      c.lineWidth=width;c.strokeStyle=color;c.lineJoin='round';c.stroke()
    }
    const seed=pick*1.7
    line(seed,19,edge+'9c',28)
    line(seed,19,color,14)
    line(seed,19,'#f4ffff',5)
    for(const i of [15,30])line(seed+i,66,color,2)
  }))
  // The same height however long it is.
  const length=Math.hypot(x1-x0,y1-y0)||1e-6,u=(x1-x0)/length,v=(y1-y0)/length,h=.0062*size
  c.save()
  c.transform(u*length/wide,v*length/wide,-v*h,u*h,x0,y0)
  c.drawImage(image,0,-tall/2)
  c.restore()
}
// A shaft of light that stands on the floor, brightest there. `half` its width.
const shafts=new Map()
export function pillar(c,x,half,height,alpha,colors=['#ffab2a80','#ffcb45a0','#ffe98acc','#fffdf2']){
  if(alpha<=0||half<=0)return
  const key=colors.join()
  let image=shafts.get(key)
  if(!image)shafts.set(key,image=picture(128,256,c=>{
    for(const [i,part] of [1,.80,.52,.24].entries()){
      c.fillStyle=colors[i];c.fillRect(64-64*part,0,128*part,256)
    }
    c.globalCompositeOperation='destination-in'
    const g=c.createLinearGradient(0,0,0,256)
    g.addColorStop(0,'#0000');g.addColorStop(.45,'#000c');g.addColorStop(1,'#000')
    c.fillStyle=g;c.fillRect(0,0,128,256)
    c.globalCompositeOperation='source-over'
  }))
  c.globalAlpha=alpha
  c.save();c.scale(1,-1)
  c.drawImage(image,x-half,-height,half*2,height)
  c.restore()
}
// A cloud of round puffs, `u` from 0 to 1 over its life.
export function puffs(c,[shade,light],x,y,u,{count=7,size=.3,spread=.4,seed=0,rise=.12}={}){
  if(u<0||u>=1)return
  c.globalAlpha=.9*(1-u*u)
  for(const [color,grow,dy] of [[shade,1,0],[light,.72,.10]])fill(c,color,()=>{for(let i=0;i<count;i++){
    const a=i*tau/count+noise(seed+i),r=spread*(.4+.6*noise(seed+i*3))*out(u*1.3),s=size*(.5+.5*noise(seed+i*5))*(1-.7*u)*grow
    polygon(c,7,x+cos(a)*r,y+sin(a)*r*.6+rise*u+dy*s,s,s,a)
    c.fill()
  }})
}
// A solid thing with flat faces, like everything else on this roof: `points` go
// round it, `lit` is the colour towards the light, `dark` the one away from it.
// Turned by `turn` around x, y.
export function rock(c,x,y,rx,ry,turn,{lit='#cfc6d6',mid='#9a90ad',dark='#5f5680',seed=1,sides=8}={}){
  const points=Array.from({length:sides},(_,i)=>{
    const a=turn+i*tau/sides,k=.86+.22*noise(seed+i)
    return [x+cos(a)*rx*k,y+sin(a)*ry*k]
  })
  const face=(color,list)=>fill(c,color,()=>{c.beginPath();for(const [px,py] of list)c.lineTo(px,py);c.closePath();c.fill()})
  face(ink,points.map(([px,py])=>[x+(px-x)*1.05,y+(py-y)*1.05]))
  face(mid,points)
  // The light comes from above and a little from the front.
  const top=[x+rx*.10,y+ry*.22]
  for(let i=0;i<sides;i++){
    const a=points[i],b=points[(i+1)%sides],up=((a[1]+b[1])/2-y)/ry+.35*((a[0]+b[0])/2-x)/rx
    if(up>.35)face(lit,[a,b,top])
    else if(up<-.25)face(dark,[a,b,top])
  }
}
// Squares of an old screen.
export function pixels(c,color,x,y,size,rows){
  c.fillStyle=color
  const height=rows.length,width=rows[0].length
  rows.forEach((row,j)=>[...row].forEach((cell,i)=>{
    if(cell!==' '&&cell!=='.')c.fillRect(x+(i-width/2)*size,y+(height/2-j-1)*size,size*1.02,size*1.02)
  }))
}
// Letters are painted once and stamped like everything else.
const letters=new Map(),asked=new Map()
export const fonts={ko:'900 100px "Noto Sans KR Variable",sans-serif',en:'italic 900 100px Barlow,"Noto Sans KR Variable",sans-serif',
  mono:'700 100px ui-monospace,Consolas,"DejaVu Sans Mono","Noto Sans KR Variable",monospace'}
// Asks for the letters of these words before they are needed.
export const typeset=words=>globalThis.document?.fonts?.load&&
  Promise.allSettled(["ko","en","mono"].map(font=>document.fonts.load(fonts[font],words.join(''))))
// A page gets its fonts in pieces. Until the piece with these letters has come nothing is
// painted, or they would jump from one face into another. If it cannot come, they are
// painted in whatever there is.
function ready(face,text){
  const {fonts:pieces}=globalThis.document||{},key=face+text
  if(!pieces?.check||asked.get(key)||pieces.check(face,text))return true
  if(!asked.has(key)){
    asked.set(key,false)
    pieces.load(face,text).catch(()=>{}).then(()=>asked.set(key,true))
  }
  return false
}
let probe,nothing
export function word(text,{font='ko',color='#ffffff',edge=ink,width=14}={}){
  const key=[text,font,color,edge,width].join('|')
  let image=letters.get(key)
  if(image)return image
  if(!ready(fonts[font],text))return nothing||=picture(60,150,()=>{})
  if(letters.size>200)letters.delete(letters.keys().next().value)
  probe||=(globalThis.OffscreenCanvas?new OffscreenCanvas(8,8):document.createElement('canvas')).getContext('2d')
  probe.font=fonts[font]
  const long=Math.ceil(probe.measureText(text).width)+60
  image=picture(long,150,p=>{
    p.font=fonts[font];p.textBaseline='middle';p.lineJoin='round'
    if(edge){p.strokeStyle=edge;p.lineWidth=width;p.strokeText(text,30,78)}
    p.fillStyle=color;p.fillText(text,30,78)
  })
  letters.set(key,image)
  return image
}
// `size` is their height in metres. `face` -1 keeps them readable where x points
// to the left. `align` -1 begins at x, 0 is centred, 1 ends there.
export function write(c,text,x,y,size,{face=1,align=0,alpha=1,turn=0,...look}={}){
  if(alpha<=0)return
  const image=word(text,look),k=size/100
  c.save()
  c.translate(x,y);c.scale(face,-1);c.rotate(-turn)
  c.globalAlpha=alpha
  c.drawImage(image,-(image.width*k)*(.5+align*face/2),-75*k,image.width*k,150*k)
  c.restore()
}
