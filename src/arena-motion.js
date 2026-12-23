import { combatPose } from './combat.js'
import { pose } from './motion.js'
import { physique } from './physique.js'

const smooth=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)}
const ease=(a,b,t)=>smooth((t-a)/(b-a))
const blend=(a,b,t)=>a.map((x,j)=>x+(b[j]-x)*t)
const tau=Math.PI*2

function stride(f,q){
  const p=pose('guard',3,f.id)
  const t=(f.frame-1)/32
  const speed=(f.speed||1.55)*(f.dir||1)*f.face
  const bob=.025*Math.cos(2*tau*t)
  p.hip=[0,.792*q.leg+.095*q.foot+bob,0]
  p.body=[.025,-.63-.115*Math.cos(t*tau),-.127]
  p.head=[0,-.12,-.05]
  for(const side of ['left','right']){
    const s=side==='left'?-1:1
    const phase=(t+(s>0?.5:0))%1
    // During support the foot travels opposite the root at walking speed.
    const swing=Math.max(0,2*phase-1)
    const displacement=.25-phase+smooth(swing)
    const lift=Math.sin(Math.PI*swing)**2
    const x=-s*.188*q.leg+speed*32/60*displacement
    const yaw=s>0?-.67:.12
    p[side+'Foot']=[x,.095*q.foot+lift*.151*q.leg,s*.192*q.waist]
    p[side+'Toe']=[0,yaw,-lift*.256]
    p[side+'Hand'][1]+=bob-.063
    p[side+'Hand'][0]-=displacement*.114
  }
  return p
}

function reaction(f,q){
  const t=f.frame
  const p=pose('guard',2,f.id)
  const win=f.move==='win',down=f.move==='ko'
  const stagger=ease(0,4,t)*(1-ease(6,19,t))
  const fall=down?ease(5,30,t):0
  const bounce=down?.047*Math.sin(Math.PI*ease(30,42,t)):0
  if(win){
    const rise=ease(8,33,t)-.15*ease(33,48,t)
    const nod=ease(9,44,t)-ease(46,70,t)
    p.body=[.023,-.8-.21*rise,.09*rise-.074]
    p.head=[.07*nod,-.09-.41*rise,.21*nod]
    p.leftHand=blend(p.leftHand,[.3*q.arm,p.hip[1]+.56*q.spine+.56*q.arm,-.25*q.chest],rise)
    p.leftElbow=[.35,p.hip[1]+.86,-.47]
    p.rightHand=blend(p.rightHand,[0,p.hip[1]+.11,.38*q.chest],rise)
    return p
  }
  p.hip=blend(p.hip,[-.10,.15*q.depth+bounce,0],fall)
  p.body=blend([-.035,-.68-.12*stagger,-.08+.42*stagger],[0,0,1.57],fall)
  p.head=blend([.046,-.12,-.11+.51*stagger],[0,-.28,1.24],fall)
  p.hipYaw=-.36*(1-fall)
  for(const side of ['left','right']){
    const s=side==='left'?-1:1
    const hand=p[side+'Hand']
    p[side+'Hand']=blend([hand[0]-.052*stagger,hand[1]-.144*stagger,hand[2]+s*.19*stagger],
      [-.1-.66*q.spine-.04*s,.15,.54*q.chest*s],fall)
    p[side+'Elbow']=blend(p[side+'Elbow'],[-.04,.21,.63*s],fall)
    p[side+'Foot']=blend(p[side+'Foot'],[-.1+q.leg*(.76-.1*s),.095*q.foot,.234*s],fall)
    p[side+'Toe']=blend(p[side+'Toe'],[0,-.13*s,.88],fall)
    p[side+'Knee']=blend(p[side+'Knee'],[.21,.79,.34*s],fall)
  }
  return p
}

function sample(f,rival){
  const q=physique(f.id)
  if(f.move==='walk')return stride(f,q)
  if(['ko','win','hurt'].includes(f.move))return reaction(f,q)
  return combatPose(f,rival)
}

// Blend in joint target space so elbow and knee lengths remain invariant.
// Finish transitions before contact frames; the server's contact poses are exact.
export function animator(){
  let last,from,begin,previous,character
  return (f,rival,tick)=>{
    const p=sample(f,rival)
    if(f.id!==character||tick<previous||tick-previous>12){last=from=null}
    if(last&&last.move!==f.move){
      from=last.pose
      begin=tick-Math.max(0,f.frame-1)
    }
    if(from){
      const duration=f.move==='hurt'?3:f.move==='idle'?8:5
      const amount=smooth((tick-begin+1)/duration)
      if(amount===1)from=null
      else for(const key in p){
        if(Array.isArray(p[key])&&Array.isArray(from[key]))p[key]=blend(from[key],p[key],amount)
        else if(key==='hipYaw')p[key]=from[key]+amount*(p[key]-from[key])
      }
    }
    previous=tick
    last={pose:p,move:f.move}
    character=f.id
    return p
  }
}
