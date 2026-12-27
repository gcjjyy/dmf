import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

import {physique,sculpt} from './physique.js'
import * as first from './roster-a.js'
import * as second from './roster-b.js'
import * as third from './roster-c.js'
import { alternate } from './alternate.js'

const V = (x=0,y=0,z=0) => new T.Vector3(x,y,z)
const standard={skin:0xc27a51, skinHi:0xc78156, shade:0xa75639, dark:0x693124, hair:0x19191f,
  black:0x191b23, mid:0x292c37, red:0xf0411e, redHi:0xff5021, redLow:0xa52316, white:0xfdf7e9}
const both=[-1,1], tau=Math.PI*2
const mat=new T.MeshLambertMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide})
// Each rigid part is built about its own joint. Bake the surfaces down to one draw per part.
function part(swap) {
  const shapes=[]
  function put(g,color,x=0,y=0,z=0,ax=0,ay=0,az=0){
    if(g.index)g=g.toNonIndexed()
    g.deleteAttribute('uv')
    g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(ax,ay,az,'YZX')))
    g.translate(x,y,z)
    const rgb=new T.Color(swap?.[color]??color), arr=[]
    for(let i=0;i<g.attributes.position.count;i++) arr.push(rgb.r,rgb.g,rgb.b)
    g.setAttribute('color',new T.Float32BufferAttribute(arr,3))
    g.computeVertexNormals()
    shapes.push(g)
  }
  function blob(color,pos,size,rot=[],n=0) {
    put(new T.IcosahedronGeometry(1,n).scale(...size),color,...pos,...rot)
  }
  function patch(color,...points){
    let triangles=[]
    for(let i=1;i<points.length-1;i++)triangles.push(...points[0],...points[i],...points[i+1])
    let g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(triangles,3))
    put(g,color)
  }
  // Cross-sections along Y. Each row is [height, front radius, side radius, offset X, offset Z].
  function loft(color,sections,n=10,power=1,rotation=0){
    const pow=x=>Math.sign(x)*Math.pow(Math.abs(x),power)
    const rows=sections.map(([y,rx,rz,x=0,z=0])=>Array.from({length:n},(_,i)=>{
      const a=tau*(i+.5)/n+rotation
      return [x+rx*pow(Math.cos(a)),y,z+rz*pow(Math.sin(a))]
    }))
    const xyz=[]
    for(let k=1;k<rows.length;k++){
      for(let i=0;i<n;i++){
        const j=(i+1)%n, a=rows[k-1], b=rows[k]
        xyz.push(...a[i],...b[i],...a[j], ...a[j],...b[i],...b[j])
      }
    }
    for (const row of [rows[0],rows.at(-1).slice().reverse()]){
      for(let i=1;i<n-1;i++)xyz.push(...row[0],...row[i],...row[i+1])
    }
    let g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    put(g,color)
  }
  function end(){
    return mergeGeometries(shapes)
  }
  return {put,blob,loft,patch,end}
}

function makeTorso({loft,patch,blob},{skin,skinHi,shade}){
  loft(skin,[
    [-.035,.10,.137],[.115,.125,.151],[.20,.105,.139],[.30,.122,.162],
    [.406,.137,.209,-.006],[.495,.142,.224,-.004],[.557,.118,.224,-.01],
    [.594,.086,.18,-.018],[.647,.077,.089,-.016],[.725,.07,.066,.016]
  ],12,.84)
  for(const s of both){
    // Sculpted planes across the chest and lats.
    loft(skinHi,[[.397,.028,.064,.112,s*.087],[.425,.057,.093,.111,s*.101],
      [.501,.065,.106,.099,s*.11],[.546,.044,.084,.086,s*.093],[.567,.018,.05,.074,s*.073]],8,.76)
    blob(skin,[-.092,.456,s*.107],[.066,.135,.113],[s*.14,0,.02],1)
    patch(shade,[.137,.398,.02*s],[.155,.421,.041*s],[.146,.415,.12*s],[.111,.392,.126*s])
    for(let i=0;i<3;i++){
      const x=[.094,.102,.113][i],y=.215+i*.069
      loft(skin,[[y-.037,.013,.031,x,s*.042],[y-.018,.032,.041,x,s*.042],
        [y+.022,.032,.04,x,s*.043],[y+.037,.011,.035,x,s*.04]],7,.92)
    }
    patch(shade,[.088,.19,.12*s],[.109,.28,.107*s],[.102,.215,.102*s])
    patch(shade,[.103,.563,.026*s],[.121,.548,.084*s],[.074,.566,.176*s])
  }
}

function makeHead({loft,patch,blob},{skin,skinHi,shade,dark,hair,white}){
  loft(skin,[[.002,.045,.046,.078],[.026,.084,.075,.048],[.084,.11,.094,.02],
    [.128,.113,.099,.011],[.185,.108,.096,.003],[.222,.077,.068]],10,.79)
  for (const s of both){
    blob(skin,[.004,.085,s*.097],[.025,.038,.018],[0,0,-.19],1)
    blob(shade,[.011,.087,s*.11],[.012,.022,.006])
    const pt=(x,y,z)=>[x,y,s*z]
    patch(shade,pt(.132,.096,.006),pt(.116,.085,.066),pt(.107,.106,.077),pt(.124,.129,.007))
    patch(white,pt(.132,.103,.012),pt(.120,.111,.063),pt(.120,.094,.054),pt(.132,.095,.018))
    patch(hair,pt(.133,.104,.022),pt(.129,.107,.041),pt(.129,.095,.04),pt(.133,.094,.024))
    patch(hair,pt(.135,.103,.008),pt(.136,.117,.009),pt(.12,.134,.062),pt(.106,.119,.081),pt(.119,.118,.059))
    patch(skinHi,pt(.133,.087,.015),pt(.107,.092,.08),pt(.107,.072,.07),pt(.127,.061,.037))
    patch(shade,pt(.127,.044,.015),pt(.106,.029,.065),pt(.078,.024,.074))
    patch(dark,pt(.147,.072,0),pt(.129,.093,.016),pt(.136,.07,.021))
    patch(hair,pt(.13,.047,0),pt(.131,.041,0),pt(.126,.044,.039))
    patch(hair,pt(.114,.012,0),pt(.116,.018,.034),pt(.08,.016,.062),pt(.094,-.002,.028),pt(.105,-.004,0))
  }
  patch(skinHi,[.131,.113,0],[.15,.075,0],[.134,.073,.017])
  patch(skin,[.131,.113,0],[.15,.075,0],[.134,.073,-.017])
  // Close-cut sides and a swept, faceted crest.
  loft(hair,[[.078,.056,.083,-.043],[.125,.102,.103,-.012],[.174,.124,.114,.002],
    [.209,.117,.103],[.24,.081,.069]],11,.93)
  for(const s of both){
    patch(hair,[.042,.088,.099*s],[.04,.162,.112*s],[.086,.165,.096*s],[.065,.137,.095*s])
    patch(hair,[.074,.154,.09*s],[.105,.17,.078*s],[.124,.168,.027*s],[.125,.204,.027*s])
  }
  for(let i=0;i<7;i++){
    const z=i-3, height=.295-.007*z*z+(i%2)*.012
    loft(i%3===0?0x24242b:hair,[[.18,.093,.04,.018,.027*z],[.219,.12,.042,.012,.032*z],
      [height-.032,.096,.031,-.022,.035*z],[height,.007,.005,-.065-.025*(i%3),.04*z]],6)
  }
}

function hips({loft,patch},{black,mid,red,white}){
  loft(black,[[-.12,.097,.15],[-.064,.143,.202,-.011],[.042,.149,.182],[.124,.128,.156]],12,.88)
  loft(mid,[[.086,.14,.168],[.159,.13,.157]],12,.72)
  loft(black,[[.101,.142,.17],[.14,.136,.164]],12,.72)
  loft(red,[[.15,.134,.16],[.164,.133,.159]],12,.72)
  patch(red,[.143,.092,-.057],[.143,.092,.057],[.135,.153,.057],[.135,.153,-.057])
  for(let i=-1;i<=1;i++){
    let z=i*.022
    patch(white,[.145,.107,z-.012],[.145,.107,z+.001],[.14,.137,z+.012],[.14,.137,z-.001])
  }
}
function bicep({loft,blob},{skin,skinHi},s){
  loft(skin,[[-.36,.05,.05],[-.299,.064,.062],[-.211,.091,.076,-.003],
    [-.177,.092,.075],[-.085,.081,.074],[.004,.085,.084]],10)
  blob(skinHi,[.002,-.023,s*.004],[.115,.115,.112],[],1)
  blob(skinHi,[.043,-.178,.002],[.059,.117,.068],[0,0,-.23],1)
  blob(skin,[-.042,-.175,s*.008],[.062,.126,.069],[0,0,.06],1)
  if(s===1){
    for(const [a,b] of [[-.121,-.087],[-.146,-.136]]){
      loft(0x363039,[[a,.11,.096],[b,.112,.104]],12)
    }
  }
}
function forearm({loft,blob,patch},{skin,black,red,redHi,redLow,white}){
  blob(skin,[0,0,0],[.062,.065,.064],[],1)
  loft(skin,[[-.299,.044,.043],[-.208,.052,.05,.008],[-.098,.075,.072,.009],
   [-.046,.072,.069,.004],[.007,.057,.055]],9)
  // Wrist tape and red striking gloves, boxed knuckles.
  loft(white,[[-.246,.06,.061],[-.194,.059,.058,.009]],10)
  loft(black,[[-.305,.074,.071],[-.221,.072,.07,.004],[-.215,.063,.062,.006]],10,.8)
  loft(red,[[-.293,.076,.073],[-.281,.076,.073]],10,.8)
  loft(redLow,[[-.434,.052,.058],[-.394,.078,.077],[-.299,.061,.061]],9,.68)
  loft(red, [[-.467,.052,.061,-.006],[-.442,.079,.083,-.01],[-.388,.081,.081,-.013],
    [-.327,.068,.075,-.015],[-.299,.06,.064,-.01]],10,.65)
  blob(redHi,[.062,-.359,0],[.042,.066,.055],[0,0,-.25],1)
  for(const s of both){
    for(let i=0;i<2;i++){
      const y=-.382+i*.024
      patch(white,[-.052,y-.02,.083*s],[-.052,y-.005,.083*s],[.014,y+.011,.083*s],[.014,y-.004,.083*s])
    }
  }
}

function thigh({loft,blob,patch},{skin,black,mid,red,white},s){
  loft(skin,[[-.485,.07,.07],[-.427,.088,.077],[-.34,.102,.092],[-.235,.125,.105],[-.09,.117,.114],[.025,.084,.082]],10)
  blob(skin,[.02,-.291,0],[.105,.143,.096],[],1)
  loft(black,[[-.306,.153,.129,.008,.015*s],[-.226,.143,.128,.009,.009*s],
    [-.115,.156,.129,.009],[.006,.149,.118],[.054,.11,.093]],12,.83)
  loft(red,[[-.311,.155,.131,.008,.015*s],[-.286,.154,.132,.009,.015*s]],12,.83)
  loft(mid,[[-.287,.154,.133,.009,.015*s],[-.275,.152,.131,.009,.015*s]],12,.83)
  const p=(x,y,z)=>[x,y,z*s]
  // Lightning side panel and piping
  patch(red,p(-.044,-.301,.146),p(.049,-.3,.146),p(.061,-.225,.139),p(.039,-.134,.135),p(-.023,-.195,.138))
  patch(red,p(-.023,-.22,.141),p(.039,-.134,.135),p(-.03,-.04,.127),p(-.048,-.045,.126))
  patch(white,p(.027,-.283,.148),p(.052,-.276,.146),p(.06,-.225,.135))
  for(let i=0;i<3;i++){
    let y=-.167-.034*i
    patch(white,p(.163,y,.013),p(.163,y-.018,.013),p(.146,y+.012,.091),p(.146,y+.031,.091))
  }
}
function calf({loft,blob},{skin,skinHi,black,red}){
  blob(skin,[.004,0,0],[.08,.083,.076],[],1)
  blob(skinHi,[.051,-.006,0],[.044,.057,.058],[],1)
  loft(skin,[[-.458,.043,.048],[-.339,.051,.047,-.006],[-.198,.083,.078,-.023],
    [-.126,.093,.081,-.025],[-.055,.071,.065,-.008],[.011,.069,.067]],10)
  loft(black,[[-.46,.061,.055],[-.331,.063,.058,-.005],[-.297,.071,.066,-.01]],10)
  loft(red,[[-.327,.066,.062,-.006],[-.31,.069,.065,-.009]],10)
}
function foot({loft,patch},{skin,skinHi,black,red},s){
  loft(skin,[[-.095,.143,.066,.071],[-.068,.149,.069,.074],[-.049,.132,.064,.063],[-.018,.095,.054,.024],[.019,.049,.048]],10,.67)
  loft(black,[[-.096,.089,.071,.046],[-.064,.112,.074,.04],[-.023,.1,.063,.031],[.016,.064,.058]],10,.74)
  for(let i=0;i<5;i++){
    let z=s*(i-2)*.026,l=.042-i*.003
    loft(skinHi,[[-.094,l,.014,.196-i*.004,z],[-.076,l,.014,.199-i*.004,z],[-.055,l*.68,.01,.19-i*.004,z]],6)
  }
  patch(red,[.093,-.033,.065*s],[.108,-.04,.066*s],[.04,-.071,.075*s],[.02,-.07,.075*s])
}

// Two-bone inverse kinematics. The pole chooses the plane of the knee or elbow.
function bend(a,b,pole,u,v){
  const axis=b.clone().sub(a)
  const d=T.MathUtils.clamp(axis.length(),Math.abs(u-v)+.0001,u+v-.00001)
  axis.normalize()
  b.copy(a).addScaledVector(axis,d)
  const x=(u*u-v*v+d*d)/(2*d)
  const side=pole.clone().sub(a)
  side.addScaledVector(axis,-axis.dot(side)).normalize()
  const joint=a.clone().addScaledVector(axis,x).addScaledVector(side,Math.sqrt(Math.max(0,u*u-x*x)))
  return [joint,side]
}
function place(obj,a,b,face){
  const y=a.clone().sub(b).normalize(),z=face.clone().cross(y).normalize(),x=y.clone().cross(z)
  obj.position.copy(a)
  obj.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z))
}
function orient(obj,point,rot){
  obj.position.copy(point)
  obj.rotation.set(...rot,'YZX')
}
function at(bone,x,y,z){
  return V(x,y,z).applyQuaternion(bone.quaternion).add(bone.position)
}
// Costumes share the same joint coordinates. Merge a slot's base and additions
// once so an elaborate outfit costs the same number of draw calls as the boxer.
const baseParts={hip:hips,torso:makeTorso,head:makeHead,arm:bicep,fore:forearm,thigh,calf,foot}
const collections=[first,second,third]
const meshes=new Map()

// A few fighters have a perpetual grin sculpted into the head. Only the
// portrait camera uses a closed mouth. Never mutate shared combat geometry.
const focused=new Map()
export function portraitHead(id,smiling=false){
  if(smiling||![1,3,4,5,8,12].includes(id))return model(id)[2]
  if(!focused.has(id)){
    const b=part()
    collections[Math.floor((id-1)/4)].costume(id,'head',0,{...b,focused:true})
    focused.set(id,sculpt(b.end(),'head',id))
  }
  return focused.get(id)
}

function model(id,alt=false){
  const key=alt?-id:id
  if(meshes.has(key))return meshes.get(key)
  const collection=collections[Math.floor((id-1)/4)]
  const colors={...standard,...collection?.palette(id)}
  function build(slot,s=0){
    const b=part(alt?alternate[id]:null)
    if(!collection?.costume(id,slot,s,b))baseParts[slot](b,colors,s)
    return sculpt(b.end(),slot,id)
  }
  const parts=[build('hip'),build('torso'),build('head')]
  for(const s of both){
    for(const slot of ['arm','fore','thigh','calf','foot'])parts.push(build(slot,s))
  }
  meshes.set(key,parts)
  return parts
}

export function fighter(scene,initial=0){
  let current=initial,dressed=false
  const parts=model(current).map(g=>new T.Mesh(g,mat))
  const [hip,torso,head]=parts
  hip.name='hip';torso.name='torso';head.name='head'
  const limbs=both.map((s,i)=>{
    const side=s===1?'right':'left'
    const [arm,fore,thigh,calf,foot]=parts.slice(3+5*i)
    for(const [k,mesh] of Object.entries({Arm:arm,Forearm:fore,Thigh:thigh,Calf:calf,Foot:foot}))mesh.name=side+k
    return {s,side,arm,fore,thigh,calf,foot}
  })
  for(const mesh of parts)mesh.castShadow=true
  scene.add(...parts)
  const bones=new T.Group()
  const boneMaterial=new T.MeshBasicMaterial({color:0xfff5ac,depthTest:false,transparent:true})
  const ball=new T.SphereGeometry(.019,8,6),rod=new T.CylinderGeometry(.006,.006,1,6)
  scene.add(bones)
  let count
  function bone(a,b){
    let link=bones.children[count++]
    if(!link) {
      link=new T.Group()
      link.add(new T.Mesh(ball,boneMaterial),new T.Mesh(rod,boneMaterial),new T.Mesh(ball,boneMaterial))
      for(const item of link.children)item.renderOrder=11
      link.renderOrder=11
      bones.add(link)
    }
    const [start,line,end]=link.children
    start.position.copy(a)
    end.position.copy(b)
    line.position.lerpVectors(a,b,.5)
    line.quaternion.setFromUnitVectors(V(0,1,0),b.clone().sub(a).normalize())
    line.scale.y=a.distanceTo(b)
  }

  function volume(color){
    const g=new T.BoxGeometry()
    const fill=new T.Mesh(g,new T.MeshBasicMaterial({color,transparent:true,opacity:.17,depthWrite:false,depthTest:false}))
    const outline=new T.LineSegments(new T.EdgesGeometry(g),new T.LineBasicMaterial({color,transparent:true,depthTest:false}))
    fill.renderOrder=8; outline.renderOrder=9
    fill.add(outline)
    scene.add(fill)
    return fill
  }
  const hurts=Array.from({length:11},()=>volume(0x1674ff)),hit=volume(0xff381a)
  let used
  function segment(a,b,width){
    const box=hurts[used++]
    box.position.lerpVectors(a,b,.5)
    box.quaternion.setFromUnitVectors(V(0,1,0),b.clone().sub(a).normalize())
    box.scale.set(width,a.distanceTo(b)+width*.65,width)
  }
  return function update(p,limb,view){
    const id=view.character ?? initial,alt=!!view.alternate
    if(current!==id||dressed!==alt){
      const surfaces=model(id,alt)
      parts.forEach((mesh,i)=>mesh.geometry=surfaces[i])
      current=id;dressed=alt
    }
    const q=physique(id)
    const root=V(...p.hip)
    orient(hip,root,[p.hipTilt ?? 0,p.hipYaw,p.hipPitch ?? 0])
    orient(torso,root,p.body)
    const neck=at(torso,0,.66*q.spine,0),chest=at(torso,0,.45*q.spine,0)
    orient(head,neck,p.head)
    const skull=at(head,.02*q.head,.2*q.head,0)
    count=0;used=0
    bones.visible=!!view.bones
    hurts.forEach(h=>h.visible=!!view.hurt)
    if(view.bones){bone(root,chest);bone(chest,neck);bone(neck,skull)}
    if(view.hurt){
      segment(neck,skull,.215*q.head)
      segment(root,at(torso,0,.2*q.spine,0),.31*q.waist)
      segment(at(torso,0,.31*q.spine,0),at(torso,0,.515*q.spine,0),.372*q.depth)
    }
    const strikes={}
    for(const l of limbs){
      const s=l.s,side=l.side
      const shoulder=at(torso,0,.56*q.spine,.245*s*q.chest),wrist=V(...p[side+'Hand'])
      const [elbow,back]=bend(shoulder,wrist,V(...p[side+'Elbow']),.325*q.arm,.295*q.arm)
      back.negate()
      place(l.arm,shoulder,elbow,back)
      place(l.fore,elbow,wrist,back)
      const socket=at(hip,0,0,.11*s*q.waist),ankle=V(...p[side+'Foot'])
      const [knee,front]=bend(socket,ankle,V(...p[side+'Knee']),.46*q.leg,.455*q.leg)
      place(l.thigh,socket,knee,front)
      place(l.calf,knee,ankle,front)
      orient(l.foot,ankle,p[side+'Toe'])
      const anklePose=p[side+'Ankle']
      if(anklePose){
        const pointed=new T.Quaternion().setFromAxisAngle(V(0,0,1),-anklePose.point)
        pointed.premultiply(l.calf.quaternion)
        l.foot.quaternion.slerp(pointed,anklePose.follow)
      }
      const fist=at(l.fore,0,-.39*q.arm,0),toe=at(l.foot,.154*q.foot,-.044*q.foot,0)
      strikes[side+'Hand']=fist; strikes[side+'Foot']=toe
      if(view.bones){
        bone(chest,shoulder);bone(shoulder,elbow);bone(elbow,wrist);bone(wrist,fist)
        bone(root,socket);bone(socket,knee);bone(knee,ankle);bone(ankle,toe)
      }
      if(view.hurt){
        segment(shoulder,elbow,.165*q.biceps); segment(elbow,fist,.142*q.biceps)
        segment(socket,knee,.215*q.thigh);segment(knee,ankle,.151*q.thigh)
      }
    }
    hit.visible=!!limb&&!!view.hit
    if(!limb)return null
    hit.position.copy(strikes[limb])
    const hand=limb.endsWith('Hand'), girth=hand?q.biceps:q.foot
    hit.scale.set(hand?.21*q.arm:.31*q.foot,.22*girth,.24*girth)
    return {x:hit.position.x,y:hit.position.y,w:hit.scale.x,h:hit.scale.y}
  }
}
