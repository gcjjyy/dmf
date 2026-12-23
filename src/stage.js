import { roster } from './roster'
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { fighter } from './fighter'
import { pose } from './motion'
import { physique } from './physique'

function floor(scene){
  // Antialiased ground markings in world space so the grid stays fixed during orbit.
  const ground=new T.Mesh(new T.PlaneGeometry(160,160),new T.ShaderMaterial({
    vertexShader:`
      varying vec2 world;
      void main(){
        vec4 p = modelMatrix*vec4(position,1.);
        world=p.xz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 world;
      float band(float v,float w){return 1.-smoothstep(w,w+max(fwidth(v),.0001),abs(v));}
      void main(){
        vec2 cell=world*2.0;
        vec2 edge=abs(fract(cell-.5)-.5)/max(fwidth(cell),vec2(.000001));
        float d=length(world);
        float fade=1.-smoothstep(1.,6.5,d);
        vec3 col=vec3(.918,.927,.94);
        col+=.045*(1.-smoothstep(.2,4.,d));
        col-=fade*.083*(1.-smoothstep(0.,.92,min(edge.x,edge.y)));
        float angle=atan(world.x,world.y);
        float ticks=band(sin(60.*angle),.045)*step(.735,d)*step(d,.759);
        float ring=max(band(d-.77,.0015),ticks);
        col=mix(col,vec3(.54,.57,.61),.65*ring);
        float mark=step(abs(sin(2.*angle)),.088)*band(d-.769,.006);
        col=mix(col,vec3(.98,.27,.12),mark);
        gl_FragColor=vec4(col,1.);
      }`
  }))
  ground.rotation.x=-Math.PI/2
  scene.add(ground)
  const shadow=new T.Mesh(new T.PlaneGeometry(8,8),new T.ShadowMaterial({opacity:.16,color:0x192235}))
  shadow.rotation.x=-Math.PI/2;shadow.position.y=.001
  shadow.receiveShadow=true;scene.add(shadow)
  return contacts(scene)
}

function contacts(scene){
  // A broad soft shadow and smaller contact patches beneath each foot.
  const contact=(w,h,alpha)=>{
    const obj=new T.Mesh(new T.PlaneGeometry(w,h),new T.ShaderMaterial({
      transparent:true,depthWrite:false,
      vertexShader:`varying vec2 p; void main(){p=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 p;void main(){float r=length(p);gl_FragColor=vec4(.08,.11,.16,${alpha}*exp(-19.*r*r));}`
    }))
    obj.rotation.order='YXZ'
    obj.rotation.x=-Math.PI/2
    scene.add(obj)
    return obj
  }
  const base=contact(2.35,1.27,.24),l=contact(.73,.33,.58),r=contact(.73,.33,.58)
  base.position.set(-.07,.002,.01);base.rotation.y=.37
  return p=>{
    for(const [name,mesh] of [['left',l],['right',r]]){
      const [x,y,z]=p[name+'Foot'],angle=p[name+'Toe'][1]
      mesh.rotation.y=angle
      mesh.position.set(x+Math.cos(angle)*.08,.003,z-Math.sin(angle)*.08)
      mesh.scale.setScalar(T.MathUtils.clamp(1.3-y*3,.001,1))
    }
  }
}

// Hit tests use the same side-on game plane regardless of the viewer angle.
function overlaps(strike,distance){
  return !!strike && Math.abs(strike.x-distance-.125)<(strike.w+.25)/2 && Math.abs(strike.y-1.09)<(strike.h+1.48)/2
}
function target(scene){
  const g=new T.Group(), box=new T.BoxGeometry(.25,1.48,.32)
  const wire=new T.LineSegments(new T.EdgesGeometry(box),new T.LineBasicMaterial({color:0x546477,transparent:true,opacity:.6}))
  const surface=new T.Mesh(box,new T.MeshBasicMaterial({transparent:true,opacity:.11,depthWrite:false}))
  const stripes=new T.Group()
  for(let i=0;i<3;i++){
    const t=new T.Mesh(new T.TorusGeometry(.065+i*.045,.003,6,32),new T.MeshBasicMaterial({color:0x59687a,transparent:true,opacity:.58}))
    t.rotation.y=Math.PI/2
    t.position.set(-.126,.36,0);stripes.add(t)
  }
  g.add(wire,surface,stripes);scene.add(g)
  return (view,strike)=>{
    g.visible=!!view.target
    const d=view.distance
    g.position.set(d+.125,1.09,0)
    const hits=view.target && overlaps(strike,d)
    surface.material.color.set(hits?0xff481d:0x667589)
    surface.material.opacity=hits?.45:.11
    wire.material.color.set(hits?0xf83900:0x546477)
    return !!hits
  }
}

// Draw all fighters at one physical scale. One orthographic camera keeps
// ground lines and limb lengths comparable, with no extra WebGL contexts.
function comparison(grid,lights){
  const scene=new T.Scene()
  scene.background=new T.Color(0xf0f2f5)
  for(const light of lights){
    const copy=light.clone()
    copy.castShadow=false
    scene.add(copy)
  }
  const camera=new T.OrthographicCamera(-1,1,1,-1,.03,60)
  camera.position.set(12,2.3,14)
  camera.lookAt(0,0,0)
  const actors=roster.map(({id})=>{
    const group=new T.Group()
    scene.add(group)
    return {id,group,rig:fighter(group,id),shadow:contacts(group)}
  })
  let columns=0
  return (renderer,aspect,move,frame,viewportHeight)=>{
    const count=aspect>1.82?6:aspect>.85?4:3
    if(columns!==count){
      columns=count
      grid.style.setProperty('--columns',columns)
    }
    const rows=actors.length/columns
    const ratio=aspect*rows/columns
    const special=move.id==='special', labeled=special||move.id==='guard'
    const compact=labeled&&viewportHeight/rows<154
    const kick=move.limb?.endsWith('Foot')
    const h=Math.max(move.id==='jump'?3.43:compact?3.4:special?3.14:labeled||kick?2.94:2.75,
      (special?2.37:kick?2.15:move.limb?2.06:2)/ratio)
    const w=h*ratio
    camera.top=rows*h/2
    camera.right=columns*w/2
    camera.bottom=-camera.top
    camera.left=-camera.right
    camera.updateProjectionMatrix()
    const dx=special?.25:move.limb?(kick?.32:.25):.086
    for(const [i,{id,group,rig,shadow}] of actors.entries()){
      const center=(i%columns+.5-columns/2)*w-dx
      const ground=(rows/2-Math.floor(i/columns)-(compact?.725:labeled?.787:.831))*h
      group.position.set(center,ground,0).applyQuaternion(camera.quaternion)
      const p=pose(move.id,frame,id)
      rig(p,null,{})
      shadow(p)
    }
    renderer.render(scene,camera)
  }
}

export function stage(canvas,axis,preview=false,grid=null){
  let renderer, dirty=true, usingFallback=false
  async function useCanvas(){
    if(usingFallback)return
    usingFallback=true
    try {
      const {fallback}=await import('./fallback')
      const surface=document.createElement('canvas')
      surface.className='software'
      canvas.after(surface)
      renderer=fallback(surface)
      renderer.setSize(canvas.clientWidth,canvas.clientHeight,false)
      dirty=true
    } catch(err){
      document.querySelector('#error').hidden=false
      console.error(err)
    }
  }
  canvas.addEventListener('webglcontextlost',useCanvas)
  try {
    const context=canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'})
    if(context){
      renderer=new T.WebGLRenderer({canvas,context,antialias:true})
      renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.75))
      renderer.shadowMap.enabled=true
      renderer.shadowMap.type=T.PCFSoftShadowMap
      renderer.setClearColor(0xeaecf0)
    }else useCanvas()
  }catch{ useCanvas() }
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(27,1,.035,95)
  const shadow=floor(scene)
  const overlay=target(scene)
  const rig=fighter(scene)
  const head=scene.getObjectByName('head')
  // Slow displays can skip a whole active window. Samples now depend on reach.
  const windows=new Map()
  function strikes(move,character){
    const key=character+'-'+move.id
    if(!windows.has(key)){
      const samples=[]
      for(let f=move.active[0];f<=move.active[1];f++){
        samples.push(rig(pose(move.id,f,character),move.limb,{character}))
      }
      windows.set(key,samples)
    }
    return windows.get(key)
  }
  const main=new T.DirectionalLight(0xfff4e6,2.52)
  main.position.set(3.4,6,2)
  main.castShadow=true
  main.shadow.mapSize.set(1024,1024)
  main.shadow.radius=4
  main.shadow.normalBias=.012
  Object.assign(main.shadow.camera,{left:-2,right:2,bottom:-2,top:2,near:.5,far:14})
  const rim=new T.DirectionalLight(0xe1eeff,2.6)
  rim.position.set(-2,3,-4)
  const sky=new T.HemisphereLight(0xfffaff,0xffe4da,1.71)
  scene.add(main,rim,sky)
  let lineup
  const controls=new OrbitControls(camera,canvas)
  controls.enablePan=true;controls.enableDamping=false
  controls.zoomToCursor=true
  controls.minDistance=1.55;controls.maxDistance=10
  controls.maxPolarAngle=Math.PI*.493
  controls.minPolarAngle=.06
  controls.rotateSpeed=.78
  controls.zoomSpeed=1.15
  const framing=new T.Vector3(.066,.916,0)
  function reset(close=false){
    controls.target.copy(framing)
    const angle=close?[1,.065,.54]:preview?[1.05,.212,1]:[.42,.193,1]
    camera.position.copy(controls.target).add(new T.Vector3(...angle).normalize().multiplyScalar(close?1.98:preview?5.14:4.91))
    controls.update()
    dirty=true
  }
  reset()
  const ctx=axis?.getContext('2d')
  function drawAxes(){
    const q=camera.quaternion.clone().invert()
    ctx.clearRect(0,0,160,160)
    ctx.font='bold 21px Arial'
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=3.6
    for(const [x,y,z,c,name] of [[1,0,0,'#e45131','X'],[0,1,0,'#359863','Y'],[0,0,1,'#477be4','Z']]){
      let v=new T.Vector3(x,y,z).applyQuaternion(q)
      ctx.strokeStyle=ctx.fillStyle=c
      ctx.beginPath();ctx.moveTo(80,86);ctx.lineTo(80+v.x*44,86-v.y*44);ctx.stroke()
      ctx.fillText(name,80+v.x*62,86-v.y*62+(z?9:0))
    }
    ctx.fillStyle='#545965'
    ctx.beginPath();ctx.arc(80,86,6,0,Math.PI*2);ctx.fill()
  }
  const resize=()=>{
    const {clientWidth:w,clientHeight:h}=canvas
    if(!w||!h)return
    renderer?.setSize(w,h,false)
    camera.aspect=w/h
    dirty=true
  }
  new ResizeObserver(resize).observe(canvas)
  resize()
  controls.addEventListener('change',()=>dirty=true)
  let last='',lastHit=false
  function show(move,frame,view,elapsed=0){
    controls.enabled=!view.compare
    if(!view.compare && view.spin && elapsed){
      controls.autoRotate=true
      controls.autoRotateSpeed=3.5
      controls.update(elapsed)
      controls.autoRotate=false
    }
    const state=move.id+frame+JSON.stringify(view)
    if(state===last&&!dirty)return lastHit
    last=state
    if(view.compare && renderer){
      lineup??=comparison(grid,[main,rim,sky])
      lineup(renderer,camera.aspect,move,frame,canvas.clientHeight)
      dirty=false
      return false
    }
    const jump=move.id==='jump',high=move.id==='high',special=move.id==='special'
    const character=view.character||0
    const q=physique(character)
    const recovery=view.target && move.active && frame>move.active[1]
    const samples=recovery?strikes(move,character):null
    const p=pose(move.id,frame,character)
    const active=move.active&&frame>=move.active[0]&&frame<=move.active[1]
    const strike=rig(p,active?move.limb:null,view)
    const close=preview&&view.close
    // Keep a common floor and a similar field of view so stature is legible.
    // Reserve more space for long legs at full extension and tall headpieces.
    const height=.92*q.leg+.66*q.spine+.35*q.head
    const extra=Math.max(0,height-1.94)
    const rise=high?Math.max(extra,(q.leg-1)*1.9):extra
    const margin=view.target?Math.max(1.13,(view.distance+1.15)/2.12):special?(character===4?1.3:1.08):
      move.limb?1.12*Math.max(1,q.leg):character===6?.94:.8
    const regular=character?(preview?1:.95)/(1+rise*.42):1
    const overhead=special&&[6,11,12].includes(character)
    const zoom=close?1/q.head:jump?.83*regular:overhead?.87*regular:regular
    camera.zoom=Math.min(zoom,camera.aspect/(close?.85*q.head:margin))
    const weight=view.target?Math.max(.39,view.distance*.42):special?(character===4?.47:.19):move.limb?.29*q.leg:.066
    const focusY=character?(jump?1.15:overhead?1.104:.955)+rise*.4+Math.min(0,height-1.85)*.28:jump?1.15:.916
    const center=close?head.position.clone().add(new T.Vector3(.025,-.027,0)):
      new T.Vector3(weight,focusY,0)
    const offset=center.sub(framing)
    framing.add(offset)
    controls.target.add(offset);camera.position.add(offset)
    camera.updateProjectionMatrix()
    lastHit=overlay(view,strike)
    if(samples)lastHit=samples.some(strike=>overlaps(strike,view.distance))
    shadow(p)
    if(dirty&&ctx)drawAxes()
    renderer?.render(scene,camera)
    dirty=false
    return lastHit
  }
  return {reset,show}
}
