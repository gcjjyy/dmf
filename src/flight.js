// An equirectangular chart. The coast is Natural Earth 1:110m land, in
// twentieths of a degree, north up. See /map-license.txt for attribution.
import coast from './coastline.txt?raw'
import {leg,tour} from './world.js'
import {make} from './hud.js'
import {roster} from './roster.js'
import {clamp,smooth} from './arena-paint.js'
import './flight.css'

const two=n=>String(n).padStart(2,'0')
const mix=(a,b,t)=>a+(b-a)*t
const orange='#ff6038',ice='#66ecf5',ink='#081330'
const tau=Math.PI*2
let land,jet

function chart(canvas,index){
  const c=canvas.getContext('2d')
  land??=new Path2D(coast)
  jet??=new Path2D('M27 0 Q24 -4 17 -4 L7 -4 -8 -23 -14 -23 -7 -4 -17 -3 -23 -10 -26 -10 -24 0 -26 10 -23 10 -17 3 -7 4 -14 23 -8 23 7 4 17 4 Q24 4 27 0Z')
  const {path,from,to}=leg(index)
  const xs=path.map(p=>p[0]),ys=path.map(p=>p[1])
  const left=Math.min(...xs),top=Math.max(...ys),dx=Math.max(...xs)-left,dy=top-Math.min(...ys)
  const cx=left+dx/2,cy=clamp(top-dy/2,-46,dx>140?23:60)
  let w,h,scale,last,map
  function background(zoom){
    if(zoom===last)return
    last=zoom
    const factor=zoom/20
    map??=document.createElement('canvas')
    map.width=canvas.width;map.height=canvas.height
    const g=map.getContext('2d')
    g.scale(scale,scale)
    const sea=g.createLinearGradient(0,0,0,h)
    sea.addColorStop(0,'#0c1935');sea.addColorStop(.58,'#103052');sea.addColorStop(1,'#091730')
    g.fillStyle=sea;g.fillRect(0,0,w,h)
    g.translate(w/2-cx*zoom,h/2+cy*zoom)
    const step=zoom*(zoom>12?5:zoom>4?15:30)
    g.strokeStyle='#70d8ff23';g.lineWidth=1;g.beginPath()
    for(let x=-step*16;x<=zoom*540;x+=step){g.moveTo(x,-h-zoom*90);g.lineTo(x,h+zoom*90)}
    for(let y=-Math.ceil((h+zoom*90)/step)*step;y<=h+zoom*90;y+=step){g.moveTo(-zoom*550,y);g.lineTo(zoom*550,y)}
    g.stroke()
    const tile=document.createElement('canvas')
    tile.width=tile.height=6
    const dots=tile.getContext('2d')
    dots.fillStyle='#b0f1e32b';dots.fillRect(0,0,2,2)
    for(let k=-1;k<=1;k++){
      g.save()
      g.translate(360*k*zoom,0)
      g.scale(factor,factor)
      g.lineJoin='round'
      g.lineWidth=6/factor;g.strokeStyle='#5ee6e522';g.stroke(land)
      g.fillStyle='#22758a';g.fill(land,'evenodd')
      g.strokeStyle='#59c9d6';g.lineWidth=1/factor;g.stroke(land)
      g.save();g.clip(land,'evenodd')
      g.resetTransform();g.scale(scale,scale)
      g.fillStyle=g.createPattern(tile,'repeat')
      g.fillRect(0,0,w,h)
      g.restore();g.restore()
    }
  }
  function ring(x,y,r,color,fill=false){
    c.beginPath();c.arc(x,y,r,0,tau)
    if(fill){c.fillStyle=color;c.fill()}
    else{c.lineWidth=1.5;c.strokeStyle=color;c.stroke()}
  }
  return (elapsed,travel,focus)=>{
    const ratio=Math.min(2,devicePixelRatio||1)
    if(canvas.clientWidth!==w||canvas.clientHeight!==h||scale!==ratio){
      w=canvas.clientWidth;h=canvas.clientHeight;scale=ratio
      canvas.width=Math.ceil(w*scale);canvas.height=Math.ceil(h*scale)
      last=null
    }
    if(!w||!h)return
    const far=Math.max(w/352,h/177)
    const close=Math.min((w-Math.min(w*.31,230))/Math.max(dx,23),(h-Math.min(h*.48,145))/Math.max(dy+2*Math.abs(cy-top+dy/2),12))
    const zoom=mix(Math.min(far,close),close,focus)
    background(zoom)
    c.setTransform(1,0,0,1,0,0)
    c.drawImage(map,0,0)
    c.scale(scale,scale)
    const project=([x,y])=>[w/2+(x-cx)*zoom,h/2-(y-cy)*zoom]
    const dots=path.map(project)
    // A modest lift makes short hops readable even at the world view.
    const lift=Math.min(h*.13,(90-top)*zoom*.6,Math.abs(dots[0][0]-dots.at(-1)[0])*.23)
    dots.forEach((pt,i)=>{pt[1]-=lift*Math.sin(Math.PI*i/(dots.length-1))})
    for(const city of tour){
      if(city===from||city===to)continue
      const [x,y]=project([city.lon+360*Math.round((cx-city.lon)/360),city.lat])
      ring(x,y,5,ink,true);ring(x,y,3,'#9edce2',true)
    }
    const progress=travel*(dots.length-1),i=Math.min(dots.length-2,Math.floor(progress))
    const [x,y]=dots[i].map((a,k)=>mix(a,dots[i+1][k],progress-i))
    c.lineJoin=c.lineCap='round'
    c.beginPath()
    for(const point of dots)c.lineTo(...point)
    c.setLineDash([4,7]);c.strokeStyle='#ddfaffbd';c.lineWidth=2;c.stroke();c.setLineDash([])
    c.beginPath()
    for(let j=0;j<=i;j++)c.lineTo(...dots[j])
    c.lineTo(x,y)
    c.lineWidth=7;c.strokeStyle='#3011209e';c.stroke()
    c.lineWidth=4;c.strokeStyle=orange;c.stroke()
    c.lineWidth=1.2;c.strokeStyle='#fff3bd';c.stroke()
    const small=h<250||w<510,fs=small?14:19
    function pin([px,py],name,target){
      const color=target?'#ff7046':ice
      const pulse=(elapsed%900)/900
      c.save()
      c.globalAlpha=1-pulse
      ring(px,py,8+pulse*24,color)
      c.restore()
      ring(px,py,8,ink,true);ring(px,py,6,color,true);ring(px,py,2.7,'#fff',true)
      if(focus<.42&&!target)return
      c.font='850 '+fs+'px "Noto Sans KR Variable",sans-serif'
      const len=c.measureText(name).width+24,high=fs+14
      const vertical=dy>dx&&py<h/2
      const lx=clamp(px-(vertical?len+15:len/2),4,w-len-4)
      const ly=vertical?Math.max(3,py-high/2):py+high+17>h?py-high-14:py+14
      c.beginPath();c.roundRect(lx,ly,len,high,4)
      c.fillStyle=target?color:ink;c.fill()
      c.fillStyle=target?ink:'#f2ffff';c.textAlign='center';c.textBaseline='middle'
      c.fillText(name,lx+len/2,ly+high/2)
    }
    pin(dots[0],from.name,false);pin(dots.at(-1),to.name,true)
    if(travel<1){
      c.save();c.translate(x,y)
      c.rotate(Math.atan2(dots[i+1][1]-dots[i][1],dots[i+1][0]-dots[i][0]))
      const size=small?.68:1.03
      c.scale(size,size)
      c.shadowColor='#04132e';c.shadowBlur=7;c.lineWidth=3;c.strokeStyle='#0d2845';c.stroke(jet)
      c.fillStyle='#fffbdc';c.fill(jet);c.shadowBlur=0
      c.fillStyle=orange;c.fillRect(-18,-3,8,6)
      c.fillStyle='#245880';c.fillRect(16,-2.8,4,5.6)
      c.restore()
    }
  }
}

// The flight belongs to a chapter. If a challenge arrives meanwhile, cancelling
// this animation must never bring the old chapter back over an online match.
export function flight({portrait,arrive,cue}){
  const root=make('section'),canvas=make('canvas'),banner=make('div','departure'),footer=make('div','arrival')
  const skip=make('button','','건너뛰기  ›'),track=make('i','track')
  root.id='flight';root.hidden=true;skip.id='land'
  root.setAttribute('aria-label','월드 서킷 비행 지도')
  canvas.setAttribute('aria-hidden','true')
  root.append(banner,canvas,footer,track)
  document.querySelector('main').append(root)
  let frame=0
  const close=()=>{
    cancelAnimationFrame(frame)
    root.hidden=true
  }
  function land(){
    if(root.hidden)return
    close();arrive()
  }
  skip.onclick=land
  canvas.onclick=land
  function open({index,hero,rival,script,count}){
    close()
    const {from,to,km}=leg(index)
    const tag=make('div','flightTag'),dest=make('b','',to.name),route=make('div','flightRoute')
    dest.id='destination'
    tag.append(make('strong','','WORLD CIRCUIT'),make('span','',script.story))
    route.append(make('span','',from.name),make('em','','➜'),dest)
    banner.replaceChildren(tag,route,make('strong','flightNumber',index===count-1?'FINAL':'STAGE '+two(index+1)))
    const badge=make('div','rival'),img=make('img'),copy=make('div'),meter=make('div','distance')
    img.src=portrait(rival);img.alt='';img.style.backgroundColor=roster[rival-1].color
    copy.append(make('span','',to.venue),make('b','',roster[rival-1].name))
    badge.append(img,copy)
    const distance=make('b')
    meter.append(make('span','',roster[hero-1].name+' · '+two(index+1)+' / '+two(count)),distance)
    footer.replaceChildren(badge,meter,skip)
    root.hidden=false
    skip.focus({preventScroll:true})
    const render=chart(canvas,index),still=matchMedia('(prefers-reduced-motion: reduce)').matches
    let start,arrived=false
    function animate(now){
      if(root.hidden)return
      start??=now
      const time=now-start,t=still?1:clamp((time-510)/2090)
      const progress=smooth(t)
      render(still?0:time,progress,still?1:smooth(time/870))
      track.style.transform='scaleX('+progress+')'
      distance.textContent=Math.round(km*progress).toLocaleString('ko-KR')+' km'
      if(t===1&&!arrived){arrived=true;cue('confirm')}
      if(time>=(still?1150:3420))land()
      else frame=requestAnimationFrame(animate)
    }
    frame=requestAnimationFrame(animate)
  }
  return {open,close,land,get active(){return !root.hidden}}
}
