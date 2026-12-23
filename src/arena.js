import * as T from 'three'
import { fighter } from './fighter.js'
import { fallback } from './fallback.js'
import { animator } from './arena-motion.js'
import { horizon, rooftop } from './arena-sky.js'
import { effects } from './arena-effects.js'

function renderer(surface){
  const context=surface.getContext('webgl2',{antialias:true,alpha:true,powerPreference:'high-performance'})
  if(!context)return fallback(surface,true)
  const gl=new T.WebGLRenderer({canvas:surface,context,antialias:true,alpha:true})
  gl.setPixelRatio(Math.min(window.devicePixelRatio,1.5))
  return gl
}

function actor(scene){
  const root=new T.Group(), rig=fighter(root),sample=animator()
  scene.add(root)
  return (f,opponent,tick)=>{
    const p=sample(f,opponent,tick)
    root.position.set(f.x,f.lift||0,0)
    root.scale.x=f.face
    rig(p,null,{character:f.id})
    return p
  }
}

function contact(c,x,y,w,h,strength){
  c.save()
  c.translate(x,y);c.scale(w,h)
  const fade=c.createRadialGradient(0,0,0,0,0,1)
  fade.addColorStop(0,'#100f29')
  fade.addColorStop(.49,'#100f2987')
  fade.addColorStop(1,'#100f2900')
  c.fillStyle=fade
  c.globalAlpha=strength
  c.fillRect(-1,-1,2,2)
  c.restore()
}

function shadow(c,p,f,mid,unit){
  const s=unit*(f.move==='ko'?1.32:1)
  const altitude=Math.max(0,Math.min(p.leftFoot[1],p.rightFoot[1])+(f.lift||0)-.1)
  const opacity=Math.max(.16,.55-altitude*.79)
  contact(c,(f.x-mid)*unit,454,s*.84,s*.126,opacity)
  for(const key of ['leftFoot','rightFoot']){
    const [x,y,z]=p[key],intensity=Math.max(0,1.2-(y+(f.lift||0))*3.9)
    if(intensity===0)continue
    const magnify=1/(1-z*unit/(540*3.4))
    contact(c,unit*(f.x-mid+f.face*(x+.068))*magnify,187+267*magnify,
      unit*.29,unit*.052,intensity)
  }
}

export function arena(canvas){
  const c=canvas.getContext('2d',{alpha:false})
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(2*Math.atan(.5/3.4)*180/Math.PI,1,.04,120)
  const key=new T.DirectionalLight(0xffe8cf,2.46)
  key.position.set(2.6,5,3.5)
  const rim=new T.DirectionalLight(0xffab72,4.1)
  rim.position.set(-1,2,-4)
  const fill=new T.DirectionalLight(0x9cbaff,1.51)
  fill.position.set(-4,2,1)
  scene.add(key,rim,fill,new T.HemisphereLight(0xfff8eb,0xe4d8ff,1.59))
  const actors=[actor(scene),actor(scene)]
  let surface=document.createElement('canvas'),output
  let w,h,sky,mid=0,height=3.25,last,dirty=true
  function resize(){
    const width=canvas.clientWidth,height=canvas.clientHeight
    if(!width||!height)return
    const dpr=Math.min(window.devicePixelRatio,1.7)
    canvas.width=Math.round(width*dpr)
    canvas.height=Math.round(height*dpr)
    w=width;h=height
    output.setSize(w,h,false)
    camera.aspect=w/h
    camera.updateProjectionMatrix()
    sky=horizon(w/h)
    dirty=true
  }
  function software(){
    output?.dispose?.()
    surface=document.createElement('canvas')
    output=fallback(surface,true)
    resize()
  }
  try{
    output=renderer(surface)
    surface.addEventListener('webglcontextlost',software)
  }catch{software()}
  const observer=new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  function show(state,elapsedSeconds=1/60){
    if(!state||!w||!h)return
    const {fighters:[a,b],tick,phase,fx=[]}=state
    const elapsed=Math.min(.18,elapsedSeconds)
    const reset=!last||tick<last.tick||phase==='intro'&&last.phase!=='intro'
    if(!dirty&&last?.tick===tick&&last.phase===phase&&last.ids===a.id*16+b.id&&last.frames===a.frame*256+b.frame&&last.moves===a.move+b.move)return
    const spring=reset?1:1-Math.exp(-elapsed*11)
    const goal=(a.x+b.x)/2
    const span=Math.max(3.23,(b.x-a.x+2.03)/(w/h))
    const airborne=state.fighters.some(f=>f.move==='jump'&&f.frame<40||f.lift>.18)
    const distance=Math.max(span,airborne?4:3.23)
    height+=(distance-height)*(reset?1:1-Math.exp(-elapsed*(distance>height?16:7)))
    mid+=(goal-mid)*spring
    const unit=540/height,width=540*w/h
    camera.position.set(mid,height*.493,height*3.4)
    camera.lookAt(mid,height*.34,0)
    const poses=[actors[0](a,b,tick),actors[1](b,a,tick)]
    output.render(scene,camera)
    c.setTransform(canvas.width/width,0,0,canvas.height/540,canvas.width*.5,0)
    const recent=fx.at(-1)
    if(recent){
      const age=tick-recent.tick
      const amount=Math.max(0,1-age/10)*(recent.type==='block'?1.7:recent.type==='ko'?9:4)
      c.translate(Math.sin(age*2.8)*amount,Math.cos(age*2.4)*amount)
    }
    c.fillStyle='#282844'
    c.fillRect(-width/2-12,-12,width+24,564)
    sky(c,mid,tick)
    rooftop(c,width,mid,unit,tick)
    shadow(c,poses[0],a,mid,unit)
    shadow(c,poses[1],b,mid,unit)
    effects(c,state,mid,unit,true)
    c.drawImage(surface,-width/2,0,width,540)
    effects(c,state,mid,unit,false)
    last={tick,phase,ids:a.id*16+b.id,frames:a.frame*256+b.frame,moves:a.move+b.move}
    dirty=false
  }
  return {show,dispose(){observer.disconnect();output.dispose?.()}}
}
