import {createElement,Plane,ChevronsRight,Star} from 'lucide'
import {leg} from './world.js'
import {make} from './hud.js'
import {roster} from './roster.js'
import {clamp,smooth,tau} from './arena-paint.js'
import {dot,poly,rect} from './story-brushes.js'
import {atlas} from './flight-atlas.js'
import {sticker} from './flight-stickers.js'
import {airliner,weather} from './flight-air.js'
import './flight.css'

const two=n=>String(n).padStart(2,'0')
const mix=(a,b,t)=>a+(b-a)*t
const orange='#ff5c2e',ice='#73f3f4',ink='#101932',ivory='#fff8dc'

function compass(c,w,unit,angle,side){
  c.save()
  c.translate(side>0?w-48*unit:48*unit,50*unit)
  c.scale(unit,unit);c.rotate(angle)
  dot(c,'#172749b8',0,0,25)
  for(let i=0;i<16;i++){
    rect(c,'#fbffedc7',-1,19,2,i%4?2:5)
    c.rotate(tau/16)
  }
  poly(c,ivory,-5,0,0,20,5,0)
  poly(c,orange,-6,2,0,-21,6,2)
  poly(c,'#982941',0,-21,6,2,0,0)
  dot(c,ink,0,1,3)
  c.fillStyle=ivory;c.font='700 16px sans-serif';c.textAlign='center'
  c.lineWidth=4;c.strokeStyle=ink;c.strokeText('N',0,-26);c.fillText('N',0,-26)
  c.restore()
}

function pin(c,[x,y],city,target,side,time,unit){
  const color=target?'#ff7848':ice,pulse=(time%1030)/1030
  c.save();c.translate(x,y);c.scale(unit,unit)
  const dx=side*55
  c.shadowColor='#071332aa';c.shadowBlur=4;c.shadowOffsetY=3
  c.drawImage(sticker(city.id),dx-63,-87,126,106)
  c.shadowColor='transparent'
  c.fillStyle=ink;c.font='900 22px "Noto Sans KR Variable",sans-serif'
  const half=Math.ceil(c.measureText(city.name).width/2)+22
  const tag=(color,offset,pad)=>{
    c.beginPath();c.roundRect(dx-half-pad,9+offset-pad,2*half+2*pad,37+2*pad,6)
    c.fillStyle=color;c.fill()
  }
  tag('#15213bac',4,3);tag(ink,0,3);tag(target?orange:ink,0,0)
  c.textAlign='center';c.textBaseline='middle';c.fillStyle=target?'#fff':ice
  c.fillText(city.name,dx,26)
  c.globalAlpha=1-pulse
  dot(c,color,0,0,9+pulse*22)
  c.globalAlpha=1
  dot(c,ink,0,0,12);dot(c,color,0,0,9);dot(c,'#fffff8',0,0,4)
  c.restore()
}

function route(c,course,progress,unit){
  const n=progress*(course.length-1),i=Math.min(course.length-2,Math.floor(n))
  const [x,y]=course[i].map((a,k)=>mix(a,course[i+1][k],n-i))
  const bearing=Math.atan2(course[i+1][1]-course[i][1],course[i+1][0]-course[i][0])
  c.lineJoin=c.lineCap='round'
  const stroke=(color,w)=>{c.strokeStyle=color;c.lineWidth=w*unit;c.stroke()}
  c.beginPath()
  for(const point of course)c.lineTo(...point)
  stroke('#09173655',8)
  c.setLineDash([6*unit,12*unit])
  stroke('#0d1e41cc',7);stroke(ivory,3.6)
  c.setLineDash([])
  c.beginPath()
  for(let j=0;j<=i;j++)c.lineTo(...course[j])
  c.lineTo(x,y)
  stroke('#361933be',10);stroke(orange,7);stroke('#ffdf75',2)
  return {x,y,bearing}
}

function chart(canvas,{path,from,to}){
  const c=canvas.getContext('2d',{alpha:false})
  let w,h,scale,map,unit,last
  return (elapsed,travel,focus)=>{
    const ratio=Math.min(2,devicePixelRatio||1)
    if(canvas.clientWidth!==w||canvas.clientHeight!==h||scale!==ratio){
      w=canvas.clientWidth;h=canvas.clientHeight;scale=ratio
      canvas.width=Math.ceil(w*scale);canvas.height=Math.ceil(h*scale)
      if(!w||!h)return
      unit=clamp(Math.min(w/1000,h/365),h>w?.66:.54,1.78)
      map=atlas(path,w,h,unit)
      const a=map.course[0],b=map.course.at(-1),dx=Math.abs(a[0]-b[0])
      // The painted arc rises off the ground. Endpoints stay exactly on
      // their projected coordinates, including in the reduced-motion frame.
      const lift=Math.min(h*.23,dx*.23)
      const bend=h>w?Math.min(dx*.19,w*.11)*Math.sign((a[0]-b[0])*(a[1]-b[1])):0
      map.course.forEach((pt,i)=>{
        const u=Math.sin(Math.PI*i/(path.length-1))
        pt[1]-=lift*u
        pt[0]+=bend*u
      })
      map.ships=map.ships.filter(([x,y])=>map.course.every(([u,v])=>
        Math.hypot(x*w/map.terrain.width-u,y*h/map.terrain.height-v)>72*unit))
    }else if(elapsed===last)return
    if(!w||!h)return
    last=elapsed
    const points=map.course,a=points[0],b=points.at(-1),side=Math.sign(a[0]-b[0])
    const inAir=Math.sin(travel*Math.PI)
    const zoom=1+.045*focus+.10*inAir
    const cx=mix(a[0],b[0],travel),cy=mix(a[1],b[1],travel)
    const project=([x,y])=>[cx+(x-cx)*zoom,cy+(y-cy)*zoom]
    const course=points.map(project)
    c.setTransform(scale,0,0,scale,0,0)
    c.imageSmoothingEnabled=false
    c.save()
    c.translate(cx*(1-zoom),cy*(1-zoom));c.scale(zoom,zoom)
    c.drawImage(map.terrain,0,0,w,h)
    weather(c,map,w,h,elapsed,unit)
    c.restore()
    compass(c,w,unit,map.angle,a[1]<b[1]?-side:side)
    const {x,y,bearing}=route(c,course,travel,unit)
    pin(c,course[0],from,false,side,elapsed,unit)
    pin(c,course.at(-1),to,true,-side,elapsed,unit)
    if(travel<1){
      c.imageSmoothingEnabled=true
      const size=unit*(.52+.5*smooth(inAir*1.8))*smooth((1-travel)*55)
      airliner(c,x,y,bearing,size,13+inAir*21)
    }
  }
}

// The flight belongs to a chapter. If a challenge arrives meanwhile, cancelling
// this animation must never bring the old chapter back over an online match.
export function flight({arrive,cue}){
  const root=make('section'),canvas=make('canvas'),banner=make('div','departure'),footer=make('div','arrival')
  const skip=make('button','','건너뛰기'),track=make('i','track')
  skip.append(createElement(ChevronsRight,{'aria-hidden':'true'}))
  root.id='flight';root.hidden=true;skip.id='land'
  root.setAttribute('aria-label','월드 서킷 비행 지도')
  canvas.setAttribute('aria-hidden','true')
  root.append(banner,canvas,footer)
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
    const journey=leg(index),{from,to,km}=journey
    const tag=make('div','flightTag'),route=make('div','flightRoute'),stage=make('div','flightNumber')
    tag.append(make('strong','','WORLD CIRCUIT'))
    for(const city of [from,to]){
      const stop=make('span'),title=make('b','',city.name)
      if(city===to){
        const arrow=make('i')
        arrow.append(createElement(Plane,{'aria-hidden':'true'}))
        route.append(arrow)
        title.id='destination'
      }
      stop.append(title,make('small','',city.en))
      route.append(stop)
    }
    const steps=make('div')
    for(let n=0;n<count;n++)steps.append(make('i',n===index?'current':n<index?'done':''))
    stage.append(make('strong','',script.round),steps)
    banner.replaceChildren(tag,route,stage)
    const badge=make('div','rival'),goal=make('div','flightGoal'),meter=make('div','distance')
    const opponent=make('div')
    opponent.append(make('small','','상대'),make('b','',roster[rival-1].name))
    badge.append(make('span','',to.country+' · '+to.venue),opponent)
    const label=make('span')
    label.append(createElement(Star,{'aria-hidden':'true'}),'도시 도장')
    goal.append(label,make('b','',to.task))
    // Reserve the distance row before measuring the canvas. An empty row
    // would resize a portrait chart and rebuild its terrain one frame later.
    const distance=make('b','','0 km'),progressBar=make('div','runway')
    progressBar.append(track)
    meter.append(make('span','',roster[hero-1].name+' · '+two(index+1)+' / '+two(count)),distance,progressBar)
    footer.replaceChildren(badge,goal,meter,skip)
    root.hidden=false
    skip.focus({preventScroll:true})
    const render=chart(canvas,journey),still=matchMedia('(prefers-reduced-motion: reduce)').matches
    let start,arrived=false,previous
    function animate(now){
      if(root.hidden)return
      start??=now
      const time=now-start,t=still?1:clamp((time-510)/2090)
      const progress=smooth(t)
      render(still?0:time,progress,still?1:smooth(time/870))
      if(progress!==previous){
        track.style.transform='scaleX('+progress+')'
        distance.textContent=Math.round(km*progress).toLocaleString('ko-KR')+' km'
        previous=progress
      }
      if(t===1&&!arrived){arrived=true;cue('confirm')}
      if(time>=(still?1150:3420))land()
      else frame=requestAnimationFrame(animate)
    }
    frame=requestAnimationFrame(animate)
  }
  return {open,close,land,get active(){return !root.hidden}}
}
