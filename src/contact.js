// Bodies and what meets them: the pose of a fighter in the match, the limb that
// strikes, the body that can be struck. Everything is measured on the same figure
// that is drawn.
import { Scene } from 'three'
import { fighter } from './fighter.js'
import { pose } from './motion.js'
import { cycleFrames } from './styles-motion.js'
import { physique } from './physique.js'
import { clips,strikes,hop,juggles } from './arsenal.js'
import { kits,own,skillOf } from './kits.js'

const clamp=(x,min,max)=>Math.min(max,Math.max(min,x))
export const fade=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}
// Rounds to a tenth of a millimetre, alike to the left and to the right. Otherwise
// one seat would sooner or later stand closer than the other.
export const fixed=v=>Math.sign(v)*Math.round(Math.abs(v)*10000)/10000

// Short fighters would otherwise be permanently immune to high attacks. Aim at
// the opponent's standing height, never tracking a duck or a jump in progress.
export function height(id){
  const q=physique(id)
  return .88*q.leg+.66*q.spine+.13*q.head
}
function rotate(point,base,angle){
  const c=Math.cos(angle),s=Math.sin(angle),x=point[0]-base[0],y=point[1]-base[1]
  point[0]=base[0]+x*c-y*s
  point[1]=base[1]+x*s+y*c
}

const standing=new Set(['jab','cross','hook','shin','front','high','upper'])
// Swing one limb down from its own shoulder or hip. The angle is negative.
function lower(p,q,limb,angle){
  const side=limb.startsWith('left')?'left':'right',s=side==='left'?-1:1
  if(limb.endsWith('Hand')){
    const [rx,ry,rz]=p.body,k=.245*s*q.chest
    const y=.56*q.spine*Math.cos(rx)-k*Math.sin(rx),z=.56*q.spine*Math.sin(rx)+k*Math.cos(rx)
    const shoulder=[p.hip[0]+z*Math.sin(ry)-y*Math.sin(rz)*Math.cos(ry),p.hip[1]+y*Math.cos(rz)]
    rotate(p[side+'Hand'],shoulder,angle)
    rotate(p[side+'Elbow'],shoulder,angle)
  }else{
    const tilt=p.hipTilt??0,r=.11*q.waist
    const hip=[p.hip[0]+r*Math.sin(p.hipYaw)*Math.cos(tilt),p.hip[1]-r*Math.sin(tilt)]
    rotate(p[side+'Foot'],hip,angle)
    rotate(p[side+'Knee'],hip,angle)
  }
}
function sink(p,amount){
  for(const part of ['hip','leftHand','rightHand','leftElbow','rightElbow','leftKnee','rightKnee'])p[part][1]-=amount
}

// The blows of a fighter's own that are aimed at whoever stands in front of him.
const aimed=(skill,{limb,level,held})=>limb&&!held&&!skill.leap.length&&!skill.air&&(level==='mid'||level==='high')

export function combatPose(f,opponent){
  const skill=skillOf(f),p=pose(f.move,f.frame,f.id,skill?.pose)
  // The match itself raises whoever jumps. The clip only moves the limbs.
  if(f.move==='jump'&&p.flight){
    for(const key of ['hip','leftFoot','rightFoot'])p[key]=[p[key][0],p[key][1]-p.flight,p[key][2]]
    p.flight=0
  }
  // A low block keeps the fighter's individual arm and head motion. Plant the
  // feet, sink the pelvis, and ease back up when the down input is released.
  if(f.move==='guard'&&f.low){
    const w=fade(f.low/6)
    const q=physique(f.id)
    sink(p,Math.max(.058*q.leg,p.hip[1]-.52*q.leg)*w)
    p.leftHand[1]-=.097*w*q.arm
    p.rightHand[1]-=.088*w*q.arm
  }
  if(!opponent||!skill&&!standing.has(f.move))return p
  const excess=Math.max(0,height(f.id)-height(opponent.id)-.07)
  if(!excess)return p
  const q=physique(f.id)
  if(skill){
    // A move of several blows is aimed one limb at a time.
    let bow=0
    for(const hit of skill.hits){
      if(!aimed(skill,hit))continue
      const drop=excess*fade((f.frame-hit.at+8)/8)*fade((hit.at+12-f.frame)/9)
      if(!drop)continue
      for(const limb of [hit.limb].flat()){
        if(limb.endsWith('Hand'))bow=Math.max(bow,drop)
        lower(p,q,limb,-drop*(limb.endsWith('Hand')?.8/q.arm:.7/q.leg))
      }
    }
    if(bow)sink(p,bow*.47)
    return p
  }
  const {frames,active:[start,end],limb}=clips[f.move]
  const drop=excess*fade((f.frame-1)/(start-1))*fade((frames-f.frame)/(frames-end))
  if(drop===0)return p
  if(limb.endsWith('Hand')){
    sink(p,drop*.47)
    lower(p,q,limb,-drop*.8/q.arm)
    return p
  }
  const side=limb.startsWith('left')?'left':'right'
  const angle=-drop*(f.move==='high'?1.12:.7)/q.leg
  lower(p,q,limb,angle)
  if(f.move==='front'||f.move==='shin'){
    const toe=side+'Toe',foot=side+'Foot',pitch=p[toe][2]+angle
    p[toe]=[...p[toe].slice(0,2),pitch]
    if(pitch<0)p[foot][1]=Math.max(p[foot][1],q.foot*(q.sole*Math.cos(pitch)-q.toe*Math.sin(pitch)))
  }
  return p
}

// Use the same articulated hand/sole and elbow/knee as the preview rig. Only
// active frames are sampled. The cache depends on IDs, clip and frame alone.
const contacts=new Map()
let rig,scene
export function limbBox(f,opponent,limb=clips[f.move].limb){
  const key=f.id+'/'+opponent.id+'/'+(skillOf(f)?.tag??f.move)+'/'+f.frame+'/'+limb
  if(!contacts.has(key)){
    if(!rig){
      scene=new Scene()
      rig=fighter(scene,f.id)
    }
    if(contacts.size>30000)contacts.clear()
    const p=combatPose(f,opponent),box=rig(p,limb,{character:f.id})
    const joint=name=>scene.getObjectByName(name).position
    const {x:px,y:py}=joint(limb.replace('Hand','Forearm').replace('Foot','Calf'))
    const {x:sx,y:sy}=joint(limb.replace('Hand','Arm').replace('Foot','Thigh'))
    contacts.set(key,{...box,px,py,sx,sy,hx:p.hip[0],hy:p.hip[1]})
  }
  return contacts.get(key)
}

// Heights of the hips and the chin, and how far forward they are.
function trunk(p,q){
  const [rx,ry,rz]=p.body,back=.66*q.spine
  return {
    hip:p.hip[1],chin:p.hip[1]+back*Math.cos(rx)*Math.cos(rz),
    x:p.hip[0],head:p.hip[0]+back*(Math.sin(rx)*Math.sin(ry)-Math.cos(rx)*Math.sin(rz)*Math.cos(ry))
  }
}
// Everybody sways while standing, and whether a blow lands must not depend on the
// moment. `calm` is the body of somebody who just stands there: where the sway
// comes closest to the place of the fighter, with the usual lean, as tall as at
// the highest and as deep as at the lowest moment. `shift` leads there from the
// middle of the sway.
const stances=new Map()
function stance(id){
  if(!stances.has(id)){
    const q=physique(id),loop=[]
    for(let frame=1;frame<=cycleFrames;frame+=8)loop.push(trunk(pose('idle',frame,id),q))
    const mean=key=>loop.reduce((sum,t)=>sum+t[key],0)/loop.length
    const all=key=>loop.map(t=>t[key]),x=clamp(0,Math.min(...all('x')),Math.max(...all('x')))
    const shift=x-mean('x')
    stances.set(id,{shift,calm:{x,head:mean('head')+shift,hip:mean('hip'),chin:mean('chin'),
      low:Math.min(...all('hip')),high:Math.max(...all('chin'))}})
  }
  return stances.get(id)
}
const upright=new Set(['idle','walk']), planted=new Set(['guard','squat','hurt'])
export function torso(d,a){
  if(!aloft(d)&&upright.has(d.move))return stance(d.id).calm
  const body=trunk(combatPose(d,a),physique(d.id))
  if(!aloft(d)&&planted.has(d.move)){
    const {shift}=stance(d.id)
    body.x+=shift;body.head+=shift
  }
  return {...body,low:body.hip,high:body.chin}
}

// Building twelve skeletons takes a moment. A server calls this before it lets
// anyone in, so that no match stalls on the first blow of a new fighter.
export function warm(ids=kits.keys()){
  for(const id of ids)if(id){
    stance(id)
    for(const move in strikes)limbBox({id,move,frame:clips[move].active[0]},{id})
    for(const {id:skill} of kits[id].moves)combatPose({id,move:'special',skill,force:1,frame:Math.min(8,own(id,skill).frames)},{id})
  }
}

export const aloft=f=>f.move==='air'||f.leap>hop.first&&f.leap<hop.last||f.move==='special'&&f.lift>.05
const within=(range,frame)=>!!range&&frame>=range[0]&&frame<range[1]+1
export const ducking=f=>f.move==='squat'&&f.frame>=7||f.move==='body'||f.move==='dig'||f.move==='toe'||f.move==='lowkick'||
  f.move==='sweep'||f.move==='upper'&&f.frame<9||within(skillOf(f)?.duck,f.frame)
export const hidden=f=>within(skillOf(f)?.vanish,f.frame)

const helpless=new Set(['down','rise','held','ko','win'])
// `turn` is the number of the action that strikes. Its own later blows still find a
// body that has been in the air for too long for anything new.
export const reachable=(d,turn=-1)=>!d.safe&&!helpless.has(d.move)&&!hidden(d)&&!(d.move==='air'&&d.juggle>=juggles&&d.by!==turn)
// The uppercut is the answer to a jump: nothing from above gets past the fist.
const covered=d=>d.move==='upper'&&d.frame>=4&&d.frame<=clips.upper.active[1]+2
// Nothing breaks off a super move that has taken hold of somebody, not even what he had
// sent off before.
const holding=f=>{
  const skill=skillOf(f)
  return !!skill?.super&&f.grab&&skill.hits.some(hit=>hit.held&&f.frame<=hit.at)
}
// Some moves cannot be touched by everything for a while. `kind` is 'strike',
// 'shot' or 'throw', a blow from above counts as 'air' as well.
export const immune=(d,kind,above=false)=>above&&covered(d)||holding(d)||
  !!skillOf(d)?.safe.some(([from,to,against='all'])=>within([from,to],d.frame)&&(against==='all'||against===kind||above&&against==='air'))

// The part of a body that can be struck, in metres from the place of `a` and
// along the way he looks. `low` takes the lead leg in.
export function region(a,d,low=false){
  const q=physique(d.id),body=torso(d,a),raised=d.lift-a.lift,side=d.face===-a.face?1:-1
  const floating=aloft(d),legs=low&&!floating
  return {q,floating,legs,raised,hip:body.hip+raised,chin:body.chin+raised,
    near:(d.x-a.x)*a.face-body.x*side,head:(d.x-a.x)*a.face-body.head*side,
    lower:legs?raised:body.low+raised-(floating?.12:.34)*q.leg,upper:body.high+raised+.235*q.head}
}
// How thick a body is at a height, and where its middle is.
function slice(r,y){
  const t=clamp((y-r.hip)/Math.max(.1,r.chin-r.hip),0,1)
  return [r.near+(r.head-r.near)*t,y>r.chin?.15*r.q.head:r.legs&&y<r.hip-.3*r.q.leg?.25*r.q.leg:.195*r.q.depth]
}

// A limb, tested from its tip to the elbow or knee against the expanded hurt
// region in the side plane. This also covers a strike whose tip has passed the
// target at close range, which is why it goes on to the middle of the thigh or
// the upper arm. Whoever comes down on somebody's head does so with the drawn up
// legs, too.
export function struckBy(a,d,limb,{level,above=false,grow=0}={}){
  const b=limbBox(a,d,limb),r=region(a,d,level==='low')
  const steps=above?12:9
  const [bx,by]=above?[b.hx-.12,b.hy-.42*physique(a.id).leg]:[b.sx,b.sy]
  for(let i=0;i<=steps;i++){
    const x=i<=6?b.x+(b.px-b.x)*i/6:b.px+(bx-b.px)*(i-6)/6
    const y=i<=6?b.y+(b.py-b.y)*i/6:b.py+(by-b.py)*(i-6)/6
    if(y+b.h/2+grow<r.lower||y-b.h/2-grow>r.upper)continue
    const [cx,radius]=slice(r,y)
    if(Math.abs(x-cx)>radius+b.w/2+grow)continue
    return {x:fixed(a.x+a.face*clamp(x,cx-radius,cx+radius)),y:fixed(clamp(y,r.lower,r.upper)+a.lift)}
  }
  return null
}
// A box [near, far, low, high] in front of `a`, for waves, clouds and whole
// bodies. The spark sits where the box enters the body.
export function struckIn(a,d,[near,far,low,high],level){
  const r=region(a,d,level==='low')
  const from=Math.max(low,r.lower),to=Math.min(high,r.upper)
  if(from>to)return null
  const y=clamp((low+high)/2,from,to),[cx,radius]=slice(r,y)
  if(cx+radius<near||cx-radius>far)return null
  return {x:fixed(a.x+a.face*clamp(cx-radius,near,far)),y:fixed(y+a.lift)}
}

// How far a move reaches from where the fighter stands, for whoever has to decide
// whether to be afraid of it.
const spans=new Map()
export function span(f,opponent){
  const skill=skillOf(f),key=f.id+'/'+opponent.id+'/'+(skill?.tag??f.move)
  if(!spans.has(key)){
    const tip=(limb,frame)=>{const b=limbBox({...f,frame},opponent,limb);return b.x+b.w/2}
    let far=0
    if(skill){
      const travels=at=>skill.travel.reduce((sum,[from,to,dx])=>sum+(from<at?dx*fade((Math.min(at,to)-from)/(to-from)):0),0)
      const jumps=at=>skill.leap.reduce((sum,[from,,forward])=>sum+(from<at?forward*(at-from):0),0)
      for(const hit of skill.hits)if(!hit.held)
        far=Math.max(far,travels(hit.at)+jumps(hit.at)+(hit.box?hit.box[1]:Math.max(...[hit.limb].flat().map(limb=>tip(limb,hit.at)))))
      if(skill.grab)far=Math.max(far,travels(skill.grab.from)+skill.grab.reach+.6)
    }else if(strikes[f.move])far=tip(clips[f.move].limb,clips[f.move].active[0])+strikes[f.move].step
    spans.set(key,far)
  }
  return spans.get(key)
}

// How close two bodies may stand. A stance that keeps the trunk behind the lead
// leg brings that much less body.
const bulk=id=>.42*physique(id).waist+Math.min(0,pose('idle',1,id).hip[0]*.4)
const rooms=new Map()
export function gapOf(a,b){
  for(const {id} of [a,b])if(!rooms.has(id))rooms.set(id,bulk(id))
  return rooms.get(a.id)+rooms.get(b.id)
}
