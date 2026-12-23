// How each fighter walks on stage and celebrates. Purely for show: the match
// only knows that somebody is waiting or has won.
import { pose } from './motion.js'
import { ease, mix, blend, clamp } from './ease.js'
import { stride } from './arena-motion.js'
import { cadence } from './arsenal.js'
import { physique } from './physique.js'
import { reaction } from './reactions.js'

const {sin,cos,PI,abs,max}=Math

// Wrist targets are measured from the shoulder in arm lengths, in the frame of
// the turned torso: forward, up, outward. A pole in metres from the hip says
// where the elbow points.
function arm(p,q,side,[x,y,z],k,pole){
  const s=side==='left'?-1:1,[,yaw,lean]=p.body
  const place=(forward,up,out)=>[p.hip[0]+forward*cos(yaw)+out*s*sin(yaw),p.hip[1]+up,out*s*cos(yaw)-forward*sin(yaw)]
  const rise=.56*q.spine
  p[side+'Hand']=blend(p[side+'Hand'],place(x*q.arm-rise*sin(lean),rise*cos(lean)+y*q.arm,.245*q.chest+z*q.arm),k)
  if(pole)p[side+'Elbow']=blend(p[side+'Elbow'],place(...pole),k)
}
const arms=(p,q,target,k,pole)=>{arm(p,q,'left',target,k,pole);arm(p,q,'right',target,k,pole)}
function turn(p,body,head,k){
  p.body=blend(p.body,body,k)
  p.head=blend(p.head,head,k)
}
// Both feet leave the floor. The knees tuck on the way up.
function hop(p,q,height,tuck=.12){
  for(const key of ['hip','leftHand','rightHand','leftElbow','rightElbow','leftKnee','rightKnee'])p[key]=[p[key][0],p[key][1]+height,p[key][2]]
  for(const side of ['left','right']){
    p[side+'Foot']=[p[side+'Foot'][0],p[side+'Foot'][1]+height+tuck*clamp(height*5),p[side+'Foot'][2]]
    p[side+'Toe']=[0,p[side+'Toe'][1],-.5*clamp(height*5)]
  }
}
const bounce=(t,start,length,count)=>{
  const u=(t-start)/length
  return u<=0||u>=count?0:sin(PI*(u%1))
}

const cheers=[
  null,
  // Two light hops, one fist up, the other pumping.
  (p,q,t)=>{
    const k=ease(4,16,t),pump=sin(t*.36)*(1-ease(40,56,t))
    turn(p,[.02,-1.0,.05],[0,-.75,.12],k)
    arm(p,q,'left',[.16,.92,.06],k,[.3,.9,.45])
    arm(p,q,'right',[.40,-.12+.10*pump,-.05],k,[-.1,.1,.6])
    hop(p,q,.17*bounce(t,8,18,2))
  },
  // Broad shoulders, double biceps, a slow nod.
  (p,q,t)=>{
    const k=ease(6,30,t),nod=sin(PI*ease(40,70,t))
    turn(p,[.02,-1.25,.10],[0,-1.0,.10-.3*nod],k)
    p.hip=[p.hip[0],p.hip[1]-.06*k,p.hip[2]]
    arms(p,q,[.12,.36+.04*nod,.46],k,[-.1,.62,1.1])
  },
  // Sings into a raised fist, the free arm sweeping over the crowd.
  (p,q,t)=>{
    const k=ease(4,22,t),beat=sin(t*.26)
    turn(p,[.05*beat,-1.28+.10*beat,.06],[.06*beat,-1.15,.16],k)
    p.hip=[p.hip[0]+.03*beat*k,p.hip[1]+.012*abs(beat)*k,p.hip[2]]
    arm(p,q,'right',[.36,.22,-.36],k,[.3,.1,.6])
    arm(p,q,'left',[.30-.25*ease(26,62,t),.55+.30*ease(26,62,t),.40],k,[.0,.5,.9])
  },
  // Half turned away, one hand on the hip, the other on the brooch.
  (p,q,t)=>{
    const k=ease(6,30,t),look=ease(38,58,t)
    turn(p,[-.02,-1.5,.09],[0,-1.55+.75*look,.14],k)
    arm(p,q,'left',[.04,-.60,.24],k,[-.3,.25,.95])
    arm(p,q,'right',[.34,-.10,-.42],k,[.1,-.1,.65])
  },
  // Straightens the lapel, other hand low, weight on the back leg.
  (p,q,t)=>{
    const k=ease(6,26,t),tug=sin(PI*ease(34,50,t))
    turn(p,[.03,-1.05,.11],[.10,-.80,.06],k)
    p.hip=[p.hip[0]-.05*k,p.hip[1],p.hip[2]]
    arm(p,q,'right',[.30,.02-.06*tug,-.38],k,[.15,-.05,.7])
    arm(p,q,'left',[.02,-.80,.10],k,[-.35,.2,.55])
  },
  // Offers the golden cup to the sky.
  (p,q,t)=>{
    const k=ease(6,24,t),up=ease(20,46,t)
    turn(p,[0,-1.0,.05+.10*up],[0,-.85,.10+.22*up],k)
    arm(p,q,'right',[mix(.42,.18,up),mix(-.10,.86,up),mix(-.30,.30,up)],k,[.25,.4,.9])
    arm(p,q,'left',[.34,mix(-.14,-.26,up),-.30],k,[.1,-.1,.8])
  },
  // Springs up and down with both arms in the air.
  (p,q,t)=>{
    const k=ease(3,12,t)
    turn(p,[0,-1.2,.04],[0,-1.05,.10],k)
    arms(p,q,[.10,.88,.30],k,[.1,.8,.8])
    hop(p,q,.34*bounce(t,8,22,3),.20)
  },
  // Rubs the last sparks between the palms, then bows.
  (p,q,t)=>{
    const k=ease(5,20,t),bow=ease(42,56,t)*(1-ease(72,86,t)),rub=sin(t*1.3)*(1-ease(36,42,t))
    turn(p,[0,-.95,-.05-.62*bow],[0,-.85,-.05-.75*bow],k)
    p.hip=[p.hip[0]-.10*bow,p.hip[1]-.02*bow,p.hip[2]]
    const drop=.34*bow
    arm(p,q,'left',[.50+.06*rub+.3*bow,-.16-drop,-.385],k,[.2,-.1,.7])
    arm(p,q,'right',[.50-.06*rub+.3*bow,-.16-drop,-.385],k,[.2,-.1,.7])
  },
  // Sits straight down for a snack.
  (p,q,t)=>{
    const k=ease(6,30,t),bite=.5+.5*sin((t-30)*.21)*ease(30,36,t)
    p.hip=blend(p.hip,[-.12,.18*q.leg,0],k)
    p.hipPitch=.35*k
    turn(p,[.02,-.75,.14],[.04,-.80,.02-.12*bite],k)
    p.leftFoot=blend(p.leftFoot,[.40*q.leg,q.sole*q.foot,-.20*q.waist],k)
    p.rightFoot=blend(p.rightFoot,[.34*q.leg,q.sole*q.foot,.24*q.waist],k)
    p.leftToe=blend(p.leftToe,[0,.1,.1],k);p.rightToe=blend(p.rightToe,[0,-.35,.1],k)
    p.leftKnee=blend(p.leftKnee,[.4,.9,-.3],k);p.rightKnee=blend(p.rightKnee,[.4,.9,.5],k)
    arm(p,q,'left',[.34,-.62,.05],k,[-.2,.1,.8])
    arm(p,q,'right',[.40,mix(-.30,.16,bite),mix(-.05,-.34,bite)],k,[.1,-.2,.9])
  },
  // Sets the bow tie, then takes a bow with one arm across the waistcoat.
  (p,q,t)=>{
    const k=ease(5,20,t),bow=ease(40,56,t)*(1-ease(74,88,t)),fix=ease(34,42,t)
    turn(p,[0,-1.0,.04-.55*bow],[0,-.90,.10-.60*bow],k)
    p.hip=[p.hip[0]-.10*bow,p.hip[1],p.hip[2]]
    arm(p,q,'right',blend([.24,.08+.02*sin(t*.5)*(1-fix),-.34],[.34+.25*bow,-.40-.25*bow,-.32],fix),k,[.1,-.1,.75])
    arm(p,q,'left',blend([.24,.08,-.34],[-.18,-.52,-.10],fix),k,[-.4,.1,.75])
  },
  // Palms together, sinking into stillness.
  (p,q,t)=>{
    const k=ease(6,34,t),bow=sin(PI*ease(44,84,t))
    turn(p,[0,-1.05,-.02-.10*bow],[0,-1.0,-.04-.30*bow],k)
    p.hip=[p.hip[0],p.hip[1]-.09*k*q.leg,p.hip[2]]
    arms(p,q,[.46,.02,-.385],k,[.1,.05,1.0])
  },
  // Drums on the chest, then roars.
  (p,q,t)=>{
    const k=ease(4,14,t),roar=ease(42,54,t),shake=sin(t*1.7)*.02*roar*(1-ease(70,84,t))
    turn(p,[shake,-1.3,.02+.20*roar],[0,-1.1,.05+.42*roar],k)
    p.hip=[p.hip[0],p.hip[1]-.08*k,p.hip[2]]
    for(const [side,phase] of [['left',0],['right',PI]]){
      const hit=max(0,sin(t*.55+phase))
      arm(p,q,side,blend([.30+.10*hit,-.16,-.18+.20*hit],[.06,.62,.46],roar),k,[-.1,.35,1.1])
    }
  },
]

export function victory(f,q){
  const p=pose('guard',2,f.id)
  cheers[f.id](p,q,f.frame)
  return p
}

// Entrances of the first round. `t` counts up from the start of the intro,
// the result carries a root offset: behind the mark, and above it.
const march=64, distance=2.5
const walkOn=(f,t)=>{
  const speed=distance*60/march,rate=cadence(speed,physique(f.id).leg)
  const p=stride({id:f.id,frame:1+t*rate%32,speed,dir:1,face:1})
  p.root=[-distance*(1-t/march),0]
  return p
}
const entrances={
  // Skids in at the last moment.
  5:(f,t)=>{
    const u=clamp((t-26)/34),p=pose('dash',mix(2,14,u),f.id)
    p.root=[-3.1*(1-u)**2,0]
    return t<60?p:null
  },
  // Three springy hops.
  7:(f,t)=>{
    if(t>=66)return null
    const u=t/22%1,air=clamp((u-.18)/.70),p=pose('jump',u<.18?mix(50,54,u/.18):mix(12,46,air),f.id)
    p.root=[-2.4*(1-(Math.floor(t/22)+ease(.18,.88,u))/3),-(p.flight||0)*.45]
    return p
  },
  // Still lying down when the bell is about to ring.
  9:(f,t)=>t<62?reaction({...f,move:'down',frame:24,lift:0}):t<86?reaction({...f,move:'rise',frame:t-61,lift:0}):null,
  // Drops out of the sky.
  12:(f,t)=>{
    const p=pose(t<34?'jump':'squat',t<34?mix(24,44,clamp(t/34)):mix(13,34,clamp((t-34)/30)),f.id)
    const height=t<34?3.2*(1-(t/34)**2):0
    p.root=[0,height-(p.flight||0)]
    return t<64?p:null
  }
}
export function entrance(f,t){
  const show=entrances[f.id]
  return show?show(f,t):t<march?walkOn(f,t):null
}
