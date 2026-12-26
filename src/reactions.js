// Everything a fighter does without wanting to: recoil, flight, the fall and
// the way back up. Poses are in metres around the root with the wrists already
// in world space, like the output of pose().
import { pose } from './motion.js'
import { physique } from './physique.js'
import { rest } from './arsenal.js'
import { grip } from './combat.js'
import { clamp, smooth, ease, mix, blend } from './ease.js'

const {sin,cos,PI,min,max}=Math
const both=[['left',-1],['right',1]]
const gravity=.0046

function track(rows,u){
  const i=max(1,rows.findIndex((r,j)=>j&&u<=r[0]))
  const a=rows[i-1],b=rows[i],t=smooth((u-a[0])/(b[0]-a[0]))
  return a.slice(1).map((x,j)=>mix(x,b[j+1],t))
}

// A body that hangs from nothing. Hands are given from the shoulder and feet
// from the socket, forward, up and outward in the frame of the pelvis, which
// then pitches as a whole. Positive pitch falls backwards.
function limp(q,{x=0,y,pitch,yaw=0,fold=0,nod=0,twist=0,arms,legs,spread=.16,open=.12,floor=0}){
  const turn=([a,b,c],angle)=>{
    const u=a*cos(angle)-b*sin(angle),v=a*sin(angle)+b*cos(angle)
    return [u*cos(yaw)+c*sin(yaw),v,c*cos(yaw)-u*sin(yaw)]
  }
  const hip=[x,y,0],torso=pitch+fold
  const p={hip,hipYaw:yaw,hipPitch:pitch,body:[0,yaw,torso],head:[twist*.4,yaw+twist,torso+nod]}
  both.forEach(([side,s],i)=>{
    const [ax,ay,az=spread]=arms[i%arms.length],[lx,ly,lz=open]=legs[i%legs.length]
    const shoulder=turn([0,.56*q.spine,.245*q.chest*s],torso)
    const hand=turn([ax*q.arm,ay*q.arm,az*s*q.arm],torso)
    const socket=turn([0,0,.11*q.waist*s],pitch)
    const foot=turn([lx*q.leg,ly*q.leg,(lz-.11)*s*q.waist],pitch)
    p[side+'Hand']=hip.map((h,j)=>h+shoulder[j]+hand[j])
    p[side+'Elbow']=hip.map((h,j)=>h+shoulder[j]+turn([-.15,-.4,.5*s],torso)[j])
    p[side+'Foot']=hip.map((h,j)=>h+socket[j]+foot[j])
    p[side+'Knee']=hip.map((h,j)=>h+socket[j]+turn([.9,-.25,.12*s],pitch)[j])
    p[side+'Toe']=[0,yaw+.1*s,pitch-.45]
    // Nothing reaches through the floor, however low the body flies.
    p[side+'Hand'][1]=max(p[side+'Hand'][1],.07-floor)
    p[side+'Foot'][1]=max(p[side+'Foot'][1],q.sole*q.foot-floor)
  })
  return p
}

// Flat on the back. `slack` keeps the limbs in the air right after impact.
function flat(q,slack=0,knee=0){
  const p={hip:[-.10,.15*q.depth+.05*slack,0],hipYaw:0,hipPitch:1.5,body:[0,0,1.57],head:[0,-.28,1.24+.3*slack]}
  for(const [side,s] of both){
    const up=side==='left'?knee:0
    p[side+'Hand']=blend([-.1-.66*q.spine-.04*s,.10,.54*q.chest*s],[-.05-.5*q.spine,.45,.36*q.chest*s],slack)
    p[side+'Elbow']=[-.04,.21,.63*s]
    p[side+'Foot']=blend(blend([-.1+q.leg*(.76-.1*s),q.sole*q.foot,.234*s],[-.02+.70*q.leg,.40,.20*s],slack),
      [-.1+.47*q.leg,q.sole*q.foot,.19*s],up)
    p[side+'Toe']=[0,-.13*s,mix(mix(.88,1.3,slack),.05,up)]
    p[side+'Knee']=[.21,.79,.34*s]
  }
  return p
}

function airborne(f,q){
  const lift=f.lift||0,rise=f.rise||0
  const left=(rise+Math.sqrt(max(0,rise*rise+2*gravity*lift)))/gravity
  const u=clamp((f.frame-1)/max(1,f.frame-1+left))
  const spot=Math.floor((f.pain||0)/3),side=f.combo%2?1:-1
  const tall=.86*q.leg,ground=.15*q.depth
  // Struck again in flight, the body is already on its back.
  if(spot===3||f.juggle){
    const start=spot===3?1.5:.95
    const [pitch,ax,ay,fx,fy]=track([[0,start,.42,-.05,.34,-.62],[.35,start+.25,.5,.12,.3,-.7],[1,1.55,.40,.05,.12,-.80]],u)
    return limp(q,{x:-.1*u,y:mix(spot===3?ground+.08:.62*q.leg,ground,smooth(u*1.1)),pitch,yaw:mix(-.35,-.05,u),
      nod:-.3+.35*u,arms:[[ax,ay],[ax*.8,ay+.12]],legs:[[fx,fy],[fx*.5,fy-.05]],floor:lift})
  }
  if(spot===1){
    // Folded around the blow, limbs trailing behind the flight.
    const [pitch,fold,ax,ay,fx,fy]=track([[0,-.10,-.55,.42,-.18,.28,-.78],[.22,-.02,-.85,.58,.02,.55,-.60],
      [.55,.55,-.45,.55,.08,.52,-.62],[.85,1.32,.05,.46,.10,.30,-.76],[1,1.52,.05,.40,.06,.16,-.80]],u)
    return limp(q,{x:mix(-.12,-.1,u),y:mix(tall,ground,ease(.12,1,u)),pitch,fold,yaw:mix(-.6,-.05,u),
      nod:mix(-.45,-.2,u),arms:[[ax,ay],[ax*.92,ay-.07]],legs:[[fx,fy],[fx*.7,fy]],floor:lift})
  }
  const swept=spot===2
  const [pitch,ax,ay,fx,fy]=track(swept?
    [[0,.05,.35,-.1,.2,-.82],[.3,.6,.45,.1,.55,-.65],[.65,1.35,.5,.2,.42,-.7],[1,1.55,.42,.05,.14,-.8]]:
    [[0,.32,.25,-.30,.05,-.86],[.2,.46,.30,-.26,.12,-.84],[.6,1.05,.46,.02,.24,-.76],[.88,1.62,.5,.12,.22,-.76],[1,1.57,.42,.05,.14,-.8]],u)
  return limp(q,{x:-.1*u,y:mix(tall,ground,ease(swept?.05:.18,1,u)),pitch,fold:.16*sin(PI*u),yaw:mix(-.65,-.05,u),
    nod:swept?-.35:mix(.56,-.22,ease(.1,.9,u)),twist:swept?0:.35*side*(1-u),
    arms:[[ax,ay,.2],[ax*.85,ay+.1,.24]],legs:[[fx,fy],[fx*.6,fy+.02]],floor:lift})
}

function fallen(f,q){
  const t=f.frame
  return flat(q,(1-ease(1,7,t))*.9+.28*sin(PI*ease(7,14,t)),ease(14,rest.down,t))
}

function getUp(f,q){
  const u=clamp(f.frame/rest.rise)
  const ground=flat(q,0,1),ready=pose('idle',1,f.id)
  // Sit up over the planted foot, gather the other one, then stand.
  const sit={...ground,hip:[-.12,.21*q.leg,0],hipYaw:-.15,hipPitch:.5,body:[.03,-.2,.35],head:[0,-.1,-.05],
    leftHand:[.18,.52*q.leg,-.24*q.chest],rightHand:[-.42*q.arm-.1,.08,.30*q.chest],
    leftElbow:[.1,.2,-.6],rightElbow:[-.6,.5,.4],
    leftFoot:[.36*q.leg,q.sole*q.foot,-.17*q.waist],rightFoot:[.18*q.leg,q.sole*q.foot+.03,.2*q.waist],
    leftToe:[0,.1,.1],rightToe:[0,-.5,-.1],leftKnee:[.6,.9,-.25],rightKnee:[.6,.9,.45]}
  const gather={...sit,hip:[.02,.50*q.leg,0],hipYaw:-.3,hipPitch:-.1,body:[.05,-.45,-.62],head:[0,-.1,-.25],
    leftHand:[.34*q.arm,.62*q.leg,-.16*q.chest],rightHand:[.14*q.arm,.50*q.leg,.22*q.chest],
    leftElbow:[-.2,.4,-.6],rightElbow:[-.3,.4,.6],
    leftFoot:[.355*q.leg,q.sole*q.foot,-.185*q.waist],rightFoot:[-.26*q.leg,q.sole*q.foot+.075,.21*q.waist],
    leftToe:[0,.12,0],rightToe:[0,-.7,-.6],leftKnee:[.75,.6,-.3],rightKnee:[.5,.35,.5]}
  ready.hipPitch=0
  const stages=[[0,ground],[.38,sit],[.70,gather],[1,ready]]
  const i=stages.findIndex((s,j)=>j&&u<=s[0]),[a,from]=stages[i-1],[b,to]=stages[i]
  return between(from,to,smooth((u-a)/(b-a)))
}

// Somebody else decides where the body hangs, see `carry` in kits.js.
function dragged(f,q,{pitch,style}){
  const t=f.frame,shake=sin(t*1.7)*.05*max(0,1-t/12)
  // On his feet and unable to get away: every blow goes through him.
  if(style==='stand'||!style&&Math.abs(pitch)<.2&&(f.lift||0)<.15)return struck({...f,stun:max(3,18-t)},q)
  if(style==='hang')return limp(q,{y:.86*q.leg,pitch:.10+pitch+shake,nod:-.35,arms:[[.05,-.60,.10],[.02,-.61,.12]],legs:[[.10+shake,-.86],[-.06-shake,-.84]],floor:f.lift||0})
  const u=min(1,Math.abs(pitch)/1.5),kick=.12*sin(t*.6)
  return limp(q,{x:-.06*u,y:mix(.86*q.leg,.30*q.leg,u*(1-min(1,(f.lift||0)*1.4))),pitch,fold:-.16*sin(PI*u),nod:-.2,
    arms:[[.40,-.10+kick,.2],[.34,.05-kick,.24]],legs:[[.22+kick,-.72],[.08-kick,-.78]],floor:f.lift||0})
}
function seized(f,q,rival){
  const hold=rival&&grip(rival)
  if(hold?.own)return dragged(f,q,hold)
  const turn=hold?.turn??0,over=hold?.over
  const pull=1-ease(0,.22,turn)
  if(turn<=0){
    // Caught by the collar, off balance, still on the toes.
    const p=pose('idle',1,f.id),k=ease(0,5,f.frame),shake=sin(f.frame*1.9)*.03*k
    p.hip=[p.hip[0]+.06*k,p.hip[1]-.02*k,shake]
    p.body=[.04,-.35,-.34*k+shake];p.head=[0,-.2,.28*k]
    p.leftHand=blend(p.leftHand,[.42*q.arm,p.hip[1]+.42*q.spine,-.12],k)
    p.rightHand=blend(p.rightHand,[.44*q.arm,p.hip[1]+.36*q.spine,.14],k)
    p.rightToe=blend(p.rightToe,[0,-.5,-.7],k)
    p.hipPitch=0
    return p
  }
  // Tumbling over the holder turns three quarters forward. A slam to the
  // front tips the body back onto its shoulders.
  const pitch=over?-4.72*turn:1.55*ease(.05,.9,turn)
  const kick=.16*sin(f.frame*.75)*sin(PI*turn)
  return limp(q,{x:0,y:mix(.88*q.leg,.17*q.depth,ease(.45,1,turn)),pitch,fold:(over?-.35:.12)*sin(PI*turn),
    yaw:mix(-.55,-.05,turn),nod:over?-.2:.25*pull,
    arms:[[.42,-.12+kick,.2],[.36,.05-kick,.24]],legs:[[.22+kick,-.72],[.10-kick,-.78]],floor:f.lift||0})
}

// Recoil in the joints that were struck. The envelope follows the stun, so a
// long stun shows a long recovery and nobody freezes in a half pose.
function struck(f,q){
  const t=f.frame,total=t+(f.stun||0)
  // Most of the recoil shows while the blow still holds both of them.
  const k=mix(.78,1,ease(1,4,t))*(1-ease(max(5,total-12),total,t))
  const spot=Math.floor((f.pain||0)/3),power=(f.pain||0)%3
  const a=k*[1,1.18,1.4][power],side=f.combo%2?1:-1
  const p=pose('idle',1,f.id)
  const shift=(key,x,y,z=0)=>{p[key]=[p[key][0]+x*a,p[key][1]+y*a,p[key][2]+z*a]}
  if(spot===1){
    // Wind knocked out: fold over the glove, hips shoot back, arms cover up.
    shift('hip',-.27,-.105)
    shift('body',.02,.10,-.52);shift('head',0,.05,-.40)
    p.leftHand=blend(p.leftHand,[p.hip[0]+.28,p.hip[1]+.20*q.spine,-.13*q.chest],min(1,a*.85))
    p.rightHand=blend(p.rightHand,[p.hip[0]+.24,p.hip[1]+.13*q.spine,.14*q.chest],min(1,a*.85))
    shift('leftElbow',-.1,-.1,-.12);shift('rightElbow',-.1,-.1,.12)
    shift('leftFoot',-.05,0);shift('rightFoot',-.17,0)
  }else if(spot===2){
    // The lead leg gives way.
    shift('hip',.03,-.145,-.03)
    shift('body',.17,-.1,-.24);shift('head',.12,0,-.12)
    shift('leftKnee',.10,-.05,.30)
    shift('leftFoot',-.13,.0,-.05);shift('leftToe',0,.5,0)
    shift('leftHand',-.03,-.20,-.12);shift('rightHand',-.12,.02,.22)
  }else{
    // Snapped back and round, guard torn open.
    shift('hip',-.075,-.03)
    shift('body',.10*side,.34*side,.34);shift('head',.24*side,.62*side,.52)
    shift('leftHand',-.10,-.17,side>0?-.20:.05);shift('rightHand',-.14,-.15,side>0?.06:.22)
    shift('rightFoot',-.13,0);shift('rightToe',0,0,-.22)
  }
  for(const s of ['left','right'])p[s+'Foot'][1]=max(p[s+'Foot'][1],q.sole*q.foot)
  // The heel comes up with the toes on the mat, never through it.
  const heel=p.rightToe[2]
  if(heel<0)p.rightFoot[1]=max(p.rightFoot[1],q.foot*(q.sole*cos(heel)-q.toe*sin(heel)))
  return p
}

// Interpolate two poses. Angles take the short way round, so a body that has
// tumbled a full turn does not unwind.
const turning=new Set(['body','head'])
const near=d=>d-2*PI*Math.round(d/(2*PI))
export function between(a,b,t){
  const p={...b}
  for(const key in b){
    if(Array.isArray(b[key])){
      if(Array.isArray(a[key]))p[key]=b[key].map((x,j)=>a[key][j]+(turning.has(key)?near(x-a[key][j]):x-a[key][j])*t)
    }else if(key==='hipYaw')p[key]=mix(a[key],b[key],t)
    else if(key==='size')p[key]=mix(a[key]??1,b[key],t)
  }
  if(a.hipPitch||b.hipPitch){
    const from=a.hipPitch||0
    p.hipPitch=from+near((b.hipPitch||0)-from)*t
  }
  return p
}

const poses={hurt:struck,air:airborne,ko:airborne,down:fallen,rise:getUp,held:seized}
export function reaction(f,rival){
  const show=poses[f.move]
  if(!show)return null
  const q=physique(f.id)
  return f.move==='ko'&&!f.lift&&!f.rise?flat(q):show(f,q,rival)
}
