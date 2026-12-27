// Use the game's rig, geometry and transparent 3D rasterizer for close-ups.
// One offscreen camera is shared by both sides. Only a new pose needs a render.
import {Scene,DirectionalLight,HemisphereLight,PerspectiveCamera,Vector3} from 'three'
import {fighter,portraitHead} from './fighter.js'
import {pose} from './motion.js'
import {physique} from './physique.js'
import {fallback} from './fallback.js'

function studio(){
  const scene=new Scene(),rig=fighter(scene,1),head=scene.getObjectByName('head')
  const lens=new PerspectiveCamera(24,1,.035,15)
  const key=new DirectionalLight(0xfff3e4,2.68),rim=new DirectionalLight(0xffad74,4.9)
  const fill=new DirectionalLight(0xa7c8ff,1.35)
  key.position.set(4,4,1.3)
  rim.position.set(-1,1.4,-4)
  fill.position.set(-3,1,4)
  scene.add(key,rim,fill,new HemisphereLight(0xe1eaff,0xc7b9d4,1.09))
  const surface=document.createElement('canvas'),renderer=fallback(surface,true)
  renderer.setSize(630,630,false)
  return (id,side)=>{
    const champion=side==='champion'
    const p=pose('idle',1,id),q=physique(id)
    // Relax the guard for the victory portrait.
    if(champion){
      p.body=[0,-.38,-.035]
      for(const [arm,sign] of [['left',-1],['right',1]]){
        p[arm+'Hand']=[p.hip[0]+.27*q.arm,p.hip[1]+.15*q.spine,sign*.25*q.chest]
        p[arm+'Elbow']=[p.hip[0]-.16,p.hip[1]+.25,sign*.46*q.chest]
      }
    }
    p.head=champion?[.04,-.08,.04]:[0,-.29,-.055]
    rig(p,null,{character:id})
    head.geometry=portraitHead(id,champion)
    if(!head.geometry.boundingBox)head.geometry.computeBoundingBox()
    // Hair below the neck and long whiskers would shrink the face. Frame
    // vertically from the crown to the joint, with a little room for shoulders.
    const {max,min}=head.geometry.boundingBox
    const span=Math.max(.53*q.head,max.y*1.58,(max.z-min.z)*1.07)
    const aim=head.position.clone().add(new Vector3(.025,max.y+.046-span*.5,0))
    const angle=champion?.57:.63
    const radius=span/(2*Math.tan(lens.fov*Math.PI/360))
    lens.position.copy(aim).addScaledVector(new Vector3(Math.cos(angle),.036,Math.sin(angle)),radius)
    lens.lookAt(aim)
    rim.color.setHex(side==='guest'?0x65cfff:0xffae78)
    renderer.render(scene,lens)
    const image=document.createElement('canvas')
    image.width=image.height=720
    const ctx=image.getContext('2d')
    ctx.imageSmoothingQuality='high'
    ctx.drawImage(surface,0,0,image.width,image.height)
    return image
  }
}

export function castCamera(){
  let shoot
  const cache=new Map()
  return function frame(id,side){
    const key=id+'-'+side
    if(cache.has(key))return cache.get(key)
    shoot??=studio()
    const image=shoot(id,side)
    if(cache.size>=6)cache.delete(cache.keys().next().value)
    cache.set(key,image)
    return image
  }
}
