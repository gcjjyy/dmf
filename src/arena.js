import * as T from 'three'
import { fighter } from './fighter.js'
import { fallback } from './fallback.js'
import { animator } from './arena-motion.js'
import { combatPose, warm } from './combat.js'
import { hidden } from './contact.js'
import { roster } from './roster.js'
import { physique } from './physique.js'
import { breadth, horizon } from './arena-sky.js'
import {cityHorizon} from './story-stages.js'
import { brink, groundY, rooftop } from './arena-roof.js'
import { center, framing, lookUp, pushIn, shake } from './arena-camera.js'
import { ground, shadow } from './arena-ground.js'
import { impacts } from './arena-impacts.js'
import { moves, shots } from './arena-moves.js'
import { theatre } from './arena-super.js'
import { trails } from './arena-trails.js'
import { themes, themeOf } from './arena-themes.js'
import { governor } from './arena-quality.js'
import { curtain, unfold, watcher } from './arena-time.js'
import { clamp, easel, smooth } from './arena-paint.js'
import { rehearsal } from './arena-rehearsal.js'

function actor(scene,second){
  const root=new T.Group(), v=new T.Vector3()
  let sample=animator(),face=0,turned=-99,shown=0,rig,parts,head,hands,feet
  scene.add(root)
  // Built once somebody has been chosen, which saves the model of nobody. Tells
  // whether there was anything to do.
  function build(id){
    if(rig)return false
    rig=fighter(root,id)
    // Bones and boxes are for the motion viewer. Here they would only cost time.
    parts=root.children.filter(o=>o.geometry?.attributes.color)
    root.clear().add(...parts)
    const find=(...names)=>names.map(name=>root.getObjectByName(name))
    ;[head]=find('head');hands=find('leftForearm','rightForearm');feet=find('leftFoot','rightFoot')
    return true
  }
  function show(f,opponent,state,tremble=0,reset=false){
    const {tick}=state
    build(f.id)
    if(reset){sample=animator();face=0}
    const p=sample(f,opponent,tick,state)
    // Going back to a tick before the turn undoes it, that is not another one.
    if(tick<turned)turned=-99
    if(face&&f.face!==face&&tick>=shown)turned=tick
    face=f.face;shown=tick
    const [dx,dy]=p.root||[0,0],{size=1}=p
    root.position.set(f.x+tremble+f.face*dx,(f.lift||0)+dy,0)
    root.scale.set(f.face*size,size,size)
    root.visible=!hidden(f)
    // Swing round on the spot instead of flipping like a card.
    const turn=Math.max(0,1-(tick-turned+1)/7)
    root.rotation.y=f.move==='held'?0:Math.PI*turn*turn*f.face
    // Two of the same fighter: the right-hand seat wears the second costume.
    rig(p,null,{character:f.id,alternate:second&&opponent.id===f.id})
    return p
  }
  // The figure alone in one pose, for the close-up of its face. Tells where the
  // head is and how large.
  function still(f,opponent,frame){
    build(f.id)
    rig(combatPose({...f,frame},opponent),null,{character:f.id,alternate:second&&opponent.id===f.id})
    root.position.set(0,0,0);root.rotation.y=0;root.scale.set(f.face,1,1);root.visible=true
    root.updateMatrixWorld(true)
    const q=physique(f.id)
    return [root.localToWorld(v.set(.03*q.head,.14*q.head,0).applyQuaternion(head.quaternion).add(head.position)).clone(),q.head]
  }
  // The highest point of the figure, in metres above the floor.
  function top(id){
    const box=head.geometry.boundingBox||(head.geometry.computeBoundingBox(),head.geometry.boundingBox)
    const fist=-.39*physique(id).arm
    let y=head.position.y+box.max.y
    for(const hand of hands)y=Math.max(y,hand.position.y+v.set(0,fist,0).applyQuaternion(hand.quaternion).y+.07)
    for(const foot of feet)y=Math.max(y,foot.position.y+.14)
    return root.position.y+y
  }
  return {root,build,show,still,top,get parts(){return parts}}
}

// The part of a picture that two figures cover, as shares of its size: left,
// top, right, bottom. Laying the rest over the stage would be wasted work.
const ball=new T.Sphere()
function extent(actors,camera){
  const {elements:m}=camera.projectionMatrix,box=[1,1,0,0]
  for(const {root,parts} of actors)if(root.visible)for(const {geometry:g,matrixWorld} of parts){
    if(!g.boundingSphere)g.computeBoundingSphere()
    ball.copy(g.boundingSphere).applyMatrix4(matrixWorld)
    const {center,radius}=ball,far=-center.applyMatrix4(camera.matrixWorldInverse).z
    center.applyMatrix4(camera.projectionMatrix)
    const x=(center.x+1)/2,y=(1-center.y)/2,rx=radius*m[0]/far*.51,ry=radius*m[5]/far*.51
    box[0]=Math.min(box[0],x-rx);box[1]=Math.min(box[1],y-ry)
    box[2]=Math.max(box[2],x+rx);box[3]=Math.max(box[3],y+ry)
  }
  return box.map(v=>clamp(v))
}

// Some browsers without a graphics card emulate one. That is slower than the
// renderer made for the processor.
function emulated(gl){
  const id=gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL
  return /swiftshader|llvmpipe|softpipe|basic render|software/i.test(gl.getParameter(id||gl.RENDERER))
}

export function arena(canvas){
  const c=canvas.getContext('2d',{alpha:false})
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(2*Math.atan(.5/3.4)*180/Math.PI,1,.04,120)
  const key=new T.DirectionalLight()
  key.position.set(2.6,5,3.5)
  const rim=new T.DirectionalLight()
  rim.position.set(-1,2,-4)
  const fill=new T.DirectionalLight()
  fill.position.set(-4,2,1)
  const air=new T.HemisphereLight()
  scene.add(key,rim,fill,air)
  const actors=[actor(scene,false),actor(scene,true)],lens=new T.PerspectiveCamera(20,1,.02,60),stagecraft=theatre()
  const dust=ground(), changed=watcher(), quality=governor()
  const calm=window.matchMedia?.('(prefers-reduced-motion: reduce)')
  let w,h,ratio,density,size,sky,roof,theme,city,shape,fine,framed,track=0,height=3.5,pan=0
  let current,last,waited=0,dirty=true,drew=false,cover=[0,0],jumpers=[]

  // Two ways to draw the fighters. The software one stands in while a graphics
  // card restarts, and for good where there is none.
  let gpu,cpu,output,losses=0
  function hardware(){
    const surface=document.createElement('canvas')
    const context=surface.getContext('webgl2',{antialias:true,alpha:true,powerPreference:'high-performance'})
    if(!context)return null
    if(emulated(context)){
      context.getExtension('WEBGL_lose_context')?.loseContext()
      return null
    }
    const gl=new T.WebGLRenderer({canvas:surface,context,antialias:true,alpha:true})
    // One fighter after the other. Sorted by distance their parts would mix, and
    // the one who is mirrored has to be drawn the other way round.
    gl.sortObjects=false
    const it={surface,gl,
      resize(){gl.setPixelRatio(Math.min(density,1.5)*quality.share);gl.setSize(w,h,false)},
      render(eye=camera){gl.render(scene,eye);return extent(actors,eye)}
    }
    surface.addEventListener('webglcontextlost',()=>{losses++;use(software());setTimeout(revive,3000)})
    // Three has listened first and has set itself up again.
    surface.addEventListener('webglcontextrestored',()=>{if(losses<4)use(it)})
    return it
  }
  // Browsers do not always give a context back. Then ask for a new one, but not
  // for ever: a card that fails again and again is better left alone.
  function revive(){
    if(output!==cpu||losses>3)return
    try{
      const next=hardware()
      if(!next)return
      gpu?.gl.dispose()
      gpu=next
      use(next)
    }catch(error){console.warn(error)}
  }
  function software(){
    if(!cpu){
      const surface=document.createElement('canvas'),raster=fallback(surface,true)
      cpu={surface,
        resize:()=>raster.setSize(w,h,false,quality.share),
        render(eye=camera){raster.render(scene,eye);return raster.extent.map((v,i)=>v/(i%2?surface.height:surface.width))}
      }
    }
    return cpu
  }
  function use(next){
    output=next
    if(w)output.resize()
    repaint()
  }

  function light(p){
    for(const [lamp,[color,strength]] of [[key,p.light.key],[rim,p.light.rim],[fill,p.light.fill]]){
      lamp.color.setHex(color);lamp.intensity=strength
    }
    const [above,below,strength]=p.light.air
    air.color.setHex(above);air.groundColor.setHex(below);air.intensity=strength
  }
  // The backdrop is painted once for a time of the day and a resolution. While
  // fighters are being chosen the hour stays.
  const sketches=[easel(),easel()]
  const backdrop=(hour,place)=>[
    [[hour,shape,place].join(),()=>place?cityHorizon(shape,themes[hour],place):horizon(shape,themes[hour])],
    [[hour,fine,place].join(),()=>rooftop(themes[hour],fine,place)]
  ]
  // Story chapters move from sunset to night and finally to dawn.
  const hourOf=({fighters:[a,b],hour})=>hour??themeOf(a.id,b.id)
  function decorate(state,patient=false){
    const hour=state.phase==='select'&&theme!==undefined&&state.hour===undefined?theme:hourOf(state)
    // A fight gets nearly the whole window. The roof is painted for that at once,
    // or the first round would have to wait for a finer one.
    const wide=breadth(w/h),sharp=clamp(Math.ceil(Math.max(h,window.innerHeight)*density/270)/2,1,2.5)
    if(sky&&city===state.city&&hour===theme&&wide===shape&&sharp===fine)return true
    if(hour!==theme)light(themes[hour])
    theme=hour;city=state.city;shape=wide;fine=sharp
    const panes=backdrop(hour,city)
    if(patient&&panes.some(([key,start],i)=>sketches[i].step(key,start)))return false
    ;[sky,roof]=panes.map(([key,start],i)=>sketches[i].take(key,start))
    return true
  }
  // Backdrop and models take a third of a second. The lobby can do without them
  // for a moment, so it gets one part per call and answers clicks in between.
  const ready=state=>!!last||state.phase!=='select'||
    decorate(state,true)&&!actors.some((actor,i)=>actor.build(state.fighters[i].id))
  function resize(){
    const {clientWidth,clientHeight}=canvas
    if(!clientWidth||!clientHeight)return
    ratio=window.devicePixelRatio
    const next=[clientWidth,clientHeight,ratio,quality.share].join()
    if(next===size)return
    size=next
    w=clientWidth;h=clientHeight
    // Four megapixels are enough for anybody.
    density=Math.min(ratio,1.7,Math.sqrt(4e6/(w*h)))
    canvas.width=Math.round(w*density*quality.share)
    canvas.height=Math.round(h*density*quality.share)
    output.resize()
    camera.aspect=w/h
    dirty=true
  }
  // Also while the match is paused or over and nobody calls show().
  function repaint(){
    dirty=true
    if(current)show(current,0)
  }
  // What takes longer than an image is done bit by bit while the players choose:
  // the backdrop for the two that are chosen, their models, the pictures of their
  // moves, then all other models. So neither a choice nor a blow has to wait.
  // A busy page has no idle time, so it gets a deadline. Only in a fight the work
  // waits for a moment that is really free.
  const idle=(run,calm)=>window.requestIdleCallback?requestIdleCallback(run,calm?{timeout:300}:{}):setTimeout(run,calm?50:2000)
  const absent=roster.map(({id})=>id),practise=rehearsal(),pairOf=({fighters})=>fighters.map(f=>f.id).join()
  let chore,rest=1500,awaited,practised,worked=false
  function build(chosen){
    for(const id of absent.splice(Math.max(0,absent.findIndex(id=>chosen.includes(id))),1)){
      fighter(new T.Group(),id)
      warm([id])
    }
  }
  function prepare(deadline){
    chore=null
    if(theme===undefined)return
    worked=true
    const {phase,fighters}=current,chosen=fighters.map(f=>f.id),pair=pairOf(current)
    if(phase==='select'){
      // Somebody who is still looking around will not stay for long.
      rest=600
      if(pair!==awaited){awaited=pair;return}
      rest=90
      if(backdrop(hourOf(current),current.city).some(([key,start],i)=>sketches[i].step(key,start)))return
      rest=250
      if(practised===pair||absent.some(id=>chosen.includes(id)))return build(chosen)
    }else if(phase!=='intro'&&!(deadline?.timeRemaining?.()>8))return
    rest=60
    const until=performance.now()+6
    do{
      const more=practise(chosen,540*w/h)
      if(more===false)practised=pair
      if(!more)return
    }while(performance.now()<until)
  }

  try{gpu=hardware()}catch(error){console.warn(error)}
  output=gpu||software()
  const observer=new ResizeObserver(()=>{resize();if(dirty)repaint()})
  observer.observe(canvas)
  canvas.addEventListener('contextrestored',repaint)
  resize()

  function show(state,elapsedSeconds=1/60){
    if(!state)return
    current=state
    const choosing=state.phase==='select'
    if(choosing||practised!==pairOf(state))chore||=setTimeout(()=>idle(prepare,choosing||state.phase==='intro'),rest)
    if(!w||!ready(state))return
    // An image that takes too long delays the next call. The time between two
    // images says less: a match may also wait for the other player. What is prepared
    // in between is no fault of the image.
    if(drew&&!worked&&quality.feed(elapsedSeconds)||window.devicePixelRatio!==ratio)resize()
    worked=false
    waited+=elapsedSeconds
    // A fast screen asks more often than the match moves.
    drew=changed(state)||dirty
    if(!drew)return
    const elapsed=Math.min(.18,waited)
    waited=0
    draw(unfold(state),elapsed)
    dirty=false
  }

  function draw(state,elapsed){
    const {fighters:[a,b],tick,phase}=state,aspect=w/h,quiet=!!calm?.matches
    decorate(state)
    // During a conversation the cut-ins take the fighters' place. Keep the
    // city moving without rigging or rendering the models underneath them.
    if(state.dialogue){
      const k=canvas.height/540
      c.setTransform(k,0,0,k,canvas.width/2,0)
      sky(c,0,0,quiet?0:tick,270*aspect)
      roof(c,540*aspect,0,155)
      last={tick,phase}
      return
    }
    const reset=!last||tick<last.tick-12||phase==='intro'&&last.phase!=='intro'
    // In a window of another shape the camera takes its place at once. A paused
    // match would never let it get there.
    const cut=reset||aspect!==framed
    framed=aspect
    const wide=framing(state,aspect)
    height+=(wide-height)*(cut?1:1-Math.exp(-elapsed*(wide>height?16:7)))
    const wait=height*(quiet?1:pushIn(state,aspect))
    track+=(center(state,aspect,wait,cover)-track)*(cut?1:1-Math.exp(-elapsed*11))
    // A super move takes the camera along.
    stagecraft.look(state,reset)
    const [zoom,lead,spot]=stagecraft.camera(state),near=wait/zoom
    const mid=track+(spot-track)*lead,unit=540/near,width=540*aspect
    // Whoever was struck trembles while the blow holds both of them still.
    const tremble=f=>!quiet&&state.stop&&f.frame<2&&(f.move==='hurt'||f.move==='air'||f.move==='ko')?
      [.014,.021,.030][f.pain%3]*Math.min(1,state.stop/6)*(tick%2?1:-1):0
    const poses=[actors[0].show(a,b,state,tremble(a),reset),actors[1].show(b,a,state,tremble(b),reset)]
    const tops=[a,b].map((f,i)=>actors[i].top(f.id))
    pan=phase==='intro'?0:lookUp(Math.max(...tops),unit)
    jumpers=[a,b].flatMap((f,i)=>f.lift>.2?[{x:.5+(f.x-mid)*unit/width,half:.36*unit/width,top:(groundY+pan-tops[i]*unit)/540}]:[])
    camera.position.set(mid,near*.493,near*3.4)
    camera.lookAt(mid,near*.34,0)
    camera.setViewOffset(w,h,0,-pan*h/540,w,h)
    camera.updateMatrixWorld()

    const k=canvas.height/540
    c.globalAlpha=1
    // Everything will be painted over. If the browser knows, it need not carry
    // the last image along, and wait for it.
    c.setTransform(1,0,0,1,0,0)
    c.clearRect(0,0,canvas.width,canvas.height)
    c.setTransform(k,0,0,k,canvas.width/2,0)
    const [jx,jy]=quiet?[0,0]:shake(state)
    c.translate(jx,jy)
    const open=stagecraft.open(state),look={width,mid,unit,calm:quiet}
    if(open<1)sky(c,mid,pan,tick,width/2,brink(mid,unit))
    c.translate(0,pan)
    if(open<1)roof(c,width,mid,unit)
    stagecraft.backdrop(c,state,look)
    ;[a,b].forEach((f,i)=>{
      const [dx,dy]=poses[i].root||[0,0]
      if(actors[i].root.visible)shadow(c,poses[i],{...f,x:f.x+f.face*dx,lift:(f.lift||0)+dy},mid,unit)
    })
    c.translate(0,-pan)
    dim(state,width,quiet)
    dust.look(state)
    world(mid,unit,()=>{
      dust.draw(c,tick,themes[theme].dust,true)
      stagecraft.aura(c,state,quiet)
      moves(c,state,poses,true,quiet)
      shots(c,state,true,quiet)
      impacts(c,state,true)
    })
    const place=project(width)
    trails(c,state,actors,place,unit,true)
    lay(output.surface,output.render(),width)
    trails(c,state,actors,place,unit,false)
    world(mid,unit,()=>{
      moves(c,state,poses,false,quiet)
      shots(c,state,false,quiet)
      dust.draw(c,tick,themes[theme].dust,false)
      impacts(c,state,false)
    })
    c.translate(0,pan)
    stagecraft.front(c,state,look,closeup)
    c.translate(0,-pan)
    const dark=curtain(state)
    if(dark){
      c.fillStyle='#0b0818';c.globalAlpha=dark
      c.fillRect(-width/2-20,-20,width+40,580)
      c.globalAlpha=1
    }
    last={tick,phase}
  }

  // The face of somebody as a picture of its own, 1.7 times as wide as it is high. An
  // upright window has no room for that: there the width is squeezed in and pulled apart
  // again.
  function closeup(i,{frame=10,turn=.66,rise=.05,near=1}){
    const f=current.fighters[i],[target,size]=actors[i].still(f,current.fighters[1-i],frame)
    const far=.50*size/near/(2*Math.tan(lens.fov*Math.PI/360)),{surface}=output
    lens.aspect=Math.max(1.7,w/h);lens.updateProjectionMatrix()
    lens.position.set(target.x+f.face*Math.cos(turn)*far,target.y+rise*far,target.z+Math.sin(turn)*far)
    lens.lookAt(target);lens.updateMatrixWorld()
    const other=actors[1-i].root
    other.visible=false
    output.render(lens)
    other.visible=true
    const high=Math.min(720,surface.height),wide=Math.round(high*1.7),across=surface.width*1.7/lens.aspect
    const image=document.createElement('canvas')
    image.width=wide;image.height=high
    image.getContext('2d').drawImage(surface,(surface.width-across)/2,0,across,surface.height,0,0,wide,high)
    return image
  }

  // The figures, cut out of their picture at whole pixels.
  function lay(surface,[left,top,right,bottom],width){
    const {width:sw,height:sh}=surface,x=Math.floor(left*sw),y=Math.floor(top*sh)
    const dx=Math.ceil(right*sw)-x,dy=Math.ceil(bottom*sh)-y,kx=width/sw,ky=540/sh
    if(dx>0&&dy>0)c.drawImage(surface,x,y,dx,dy,x*kx-width/2,y*ky,dx*kx,dy*ky)
  }
  // Metres in the plane of the fight, y pointing up.
  function world(mid,unit,paint){
    c.save()
    c.translate(-mid*unit,groundY+pan);c.scale(unit,-unit)
    paint()
    c.restore()
  }
  const project=width=>point=>{
    point.project(camera)
    return [point.x*width/2,(1-point.y)*270]
  }
  // The last blow of a round takes the light away from everything but the two.
  function dim({fx,stop,slow,tick,phase,fighters},width,quiet){
    if(phase!=='round'||!fighters.some(f=>!f.hp))return
    const since=tick-(fx?.findLast(e=>e.type==='ko')?.tick??-99),flash=quiet?0:[.85,.5,.22][since|0]||0
    const dark=.62*(stop?smooth((since-2)/6):slow/54)
    c.fillStyle=flash?'#fff3df':'#0d0724'
    c.globalAlpha=flash||dark
    c.fillRect(-width/2-20,-20,width+40,580)
    c.globalAlpha=1
  }
  // The share of the width at either side that is hidden from the player.
  function hide(next){
    if(next.join()===cover.join())return
    cover=next
    dirty=true
  }
  // Whoever is off the floor, as shares of the picture: the middle, half the
  // width of a body and the highest point.
  return {show,hide,jumpers:()=>jumpers,dispose(){
    clearTimeout(chore)
    observer.disconnect()
    canvas.removeEventListener('contextrestored',repaint)
    gpu?.gl.dispose()
  }}
}
