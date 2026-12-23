import { combatPose } from './combat.js'
import { cadence, clips, strikes, skills } from './arsenal.js'
import { pose } from './motion.js'
import { physique } from './physique.js'
import { reaction, between } from './reactions.js'
import { victory, entrance } from './ceremony.js'
import { smooth } from './ease.js'

const tau=Math.PI*2

// Everybody walks the way he stands, as far back and no taller. The rules test a
// blow against the standing body, a walk that rose out of it could not be hit.
export function stride(f,q=physique(f.id)){
  const p=pose('guard',3,f.id),{hip:[back,height],body}=pose('idle',1,f.id)
  const t=(f.frame-1)/32
  const speed=(f.speed||1.55)*(f.dir||1)*f.face
  // Seconds that one step with either foot takes.
  const pace=32/60/cadence(Math.abs(speed),q.leg)
  const bob=.025*Math.cos(2*tau*t)
  const tall=.792*q.leg+.095*q.foot,low=Math.min(0,height-tall)
  p.hip=[back,tall+low+bob,0]
  p.body=[.025,-.63-.115*Math.cos(t*tau),.6*body[2]-.051]
  p.head=[0,-.12,-.05]
  for(const side of ['left','right']){
    const s=side==='left'?-1:1
    const phase=(t+(s>0?.5:0))%1
    // During support the foot travels opposite the root at walking speed.
    const swing=Math.max(0,2*phase-1)
    const displacement=.25-phase+smooth(swing)
    const lift=Math.sin(Math.PI*swing)**2
    const x=back-s*.188*q.leg+speed*pace*displacement
    const yaw=s>0?-.67:.12
    p[side+'Foot']=[x,.095*q.foot+lift*.151*q.leg,s*.192*q.waist]
    p[side+'Toe']=[0,yaw,-lift*.256]
    p[side+'Hand'][1]+=low+bob-.063
    p[side+'Hand'][0]+=back-displacement*.114
  }
  return p
}

function sample(f,rival,scene){
  if(scene?.phase==='intro'&&scene.round===1){
    const p=entrance(f,introduction-scene.timer)
    if(p)return p
  }
  if(f.move==='walk')return stride(f)
  if(f.move==='win')return victory(f,physique(f.id))
  return reaction(f,rival)||combatPose(f,rival)
}

// How long a new move takes over from the last one. Strikes must be exact
// before their first active frame, falls continue the motion they came from.
const settle={hurt:2,air:3,down:2,held:4,ko:4,idle:8,walk:6,rise:4}
const guarded=9, introduction=120
const airborne=new Set(['air','held','ko','down','jump','airpunch','airkick'])

// The limbs that are striking right now, from just before the first active
// frame until just after the last.
function striking(f){
  const strike=strikes[f.move]
  if(strike){
    const {limb,active:[first,last]}=clips[f.move]
    return f.frame>=first-3&&f.frame<=last+3?[limb]:[]
  }
  if(f.move!=='special')return []
  const limbs=skills[f.id].pulses.filter(([start,,,limb])=>typeof limb==='string'&&f.frame>=start-3&&f.frame<=start+7).map(row=>row[3])
  return f.id===12&&limbs.length?['leftHand','rightHand']:limbs
}
const crouched=new Set(['squat','body','lowkick','sweep'])
// A blow stops at the body it meets. The rules let a limb pass through so that
// nobody is immune at close range, the picture should not show it.
function stopAtBody(p,f,rival){
  const limbs=striking(f)
  if(!limbs.length||Math.abs((rival.lift||0)-(f.lift||0))>.55||strikes[f.move]?.level==='high'&&crouched.has(rival.move))return
  const q=physique(f.id),distance=(rival.x-f.x)*f.face
  if(distance<=0)return
  for(const limb of limbs){
    const depth=limb.endsWith('Hand')?.095*q.arm:.13*q.foot
    const reach=Math.max(.24,distance-.17*physique(rival.id).depth+.07-depth)
    const over=p[limb][0]-reach
    if(over<=0)continue
    p[limb]=[reach,p[limb][1],p[limb][2]]
    // Too close for a full kick, the hips give way and the body leans off.
    if(limb.endsWith('Foot')&&!f.lift){
      const back=Math.min(.20*q.leg,over*.5)
      for(const part of ['hip','leftHand','rightHand','leftElbow','rightElbow'])p[part]=[p[part][0]-back,p[part][1],p[part][2]]
    }
  }
}

// Blend in joint target space so elbow and knee lengths remain invariant.
// Finish transitions before contact frames; the server's contact poses are exact.
export function animator(){
  let last,from,begin,previous,character,jolt=-99,force=0
  return (f,rival,tick,scene)=>{
    const p=sample(f,rival,scene)
    if(rival)stopAtBody(p,f,rival)
    // Online play rewinds a few ticks now and then. That is not a new scene.
    if(f.id!==character||tick<previous-12||tick-previous>12)last=from=null
    const reversed=f.move==='walk'&&last?.move==='walk'&&f.dir!==last.dir
    if(last&&(last.move!==f.move||last.serial!==f.serial||reversed||f.move==='hurt'&&f.frame<last.frame)){
      from=last.pose
      begin=reversed?tick:tick-Math.max(0,f.frame-1)
    }
    let shown=p
    if(from){
      const amount=smooth((tick-begin+1)/(settle[f.move]||5))
      if(amount===1)from=null
      else{
        shown=between(from,p,amount)
        // Feet that have to move between two stances step instead of sliding.
        if(!f.lift&&!airborne.has(f.move))for(const side of ['leftFoot','rightFoot']){
          const slide=Math.hypot(from[side][0]-p[side][0],from[side][2]-p[side][2])
          if(slide>.05)shown[side]=[shown[side][0],shown[side][1]+Math.min(.06,slide*.4)*Math.sin(Math.PI*amount),shown[side][2]]
        }
      }
    }
    // A guarded blow drives the hands back towards the face.
    if(f.move==='guard'){
      // The stun is also longer again after a rewind. That is no new blow.
      if(last?.move==='guard'&&f.stun>last.stun&&tick>previous){jolt=tick;force=Math.min(1.3,f.stun/16)}
      const age=tick-jolt
      if(age>=0&&age<guarded){
        const k=force*Math.sin(Math.PI*Math.min(1,(age+2)/(guarded+2)))**.8
        shown={...shown,hip:[shown.hip[0]-.06*k,shown.hip[1]-.022*k,shown.hip[2]],
          body:[shown.body[0],shown.body[1],shown.body[2]+.13*k],
          leftHand:[shown.leftHand[0]-.12*k,shown.leftHand[1]+.01*k,shown.leftHand[2]],
          rightHand:[shown.rightHand[0]-.11*k,shown.rightHand[1]+.01*k,shown.rightHand[2]]}
      }
    }
    previous=tick
    last={pose:shown,move:f.move,frame:f.frame,stun:f.stun,dir:f.dir,serial:f.serial}
    character=f.id
    return shown
  }
}
