import {punch as strike,kick} from './striking.js'
import {defend} from "./defense.js"
import {stance as first} from './stances-a.js'
import {stance as second} from './stances-b.js'
import {stance as third} from './stances-c.js'

export const cycleFrames=192
const sets=[first,second,third]
export const ready=(id,frame)=>sets[Math.floor((id-1)/4)](id,(frame-1)/cycleFrames)

const mix=(a,b,k)=>a.map((x,i)=>x+(b[i]-x)*k)
const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
const interval=(f,start,inFrame,outFrame,end)=>ease((f-start)/(inFrame-start))*ease((end-f)/(end-outFrame))

// Individual blocks. Coordinates are wrist offsets from each shoulder.
// The last columns tune the crouch depth, punch line and airborne torso turn.
const guards=[
  [[.18,.124,.116],[.376,.131,-.04],    .00, .01,  .05], // high kickboxer guard
  [[.31,.049,.2],  [.415,.007,-.084],  -.07,-.07,  .32], // brace behind gauntlets
  [[.202,.071,.105],[.34,.034,-.05],   -.02, .055,-.22], // narrow, elbows in
  [[.44,.044,.128],[.325,.079,-.054],   .06, .025,-.41], // extended lead
  [[.28,.034,.064],[.37,.136,-.043],   -.055,.075,-.61], // slip behind rear hand
  [[.297,.132,.179],[.429,.128,-.064],  .075,-.01, .51], // symmetric gate
  [[.238,.038,.08],[.336,.046,-.008],  -.057,.02, -.26], // tucked under cap
  [[.41,.057,.18], [.405,-.06,-.085],  -.025,-.036,.24], // staggered paw parry
  [[.266,.12,.105],[.436,.125,-.007],  -.091,-.13, .34], // shell
  [[.183,.142,.145],[.349,.115,-.055],  .029,.081,-.16], // boxing guard
  [[.339,.167,.127],[.427,-.067,-.13],  .02, .04,  .56], // high and low
  [[.213,.111,.154],[.319,.041,-.008], -.078,-.09, .42], // hide behind forearms
]

// Keep each attack's contact frames, kick swing and planted feet. Start and
// recover with the fighter's own upper-body stance, even in single-clip loops.
const opening=guards.map((_,i)=>ready(i+1,1))
export function styleAction(p,move,f,id){
  const neutral=opening[id-1]
  const [lead,rear,depth,line,turn]=guards[id-1]
  const start=move.active?.[0]??10, finish=move.active?.[1]??move.frames-10
  const action=interval(f,1,Math.max(4,start-2),finish+2,move.frames)
  const punch=move.limb?.endsWith('Hand')
  const free=punch?(move.limb==='leftHand'?'right':'left'):null
  const block=move.id==='guard'
  const tuck=move.id==='squat'
  const leap=move.id==='jump'
  const weight=interval(f,1,block?7:13,block?29:32,move.frames)
  const lift=leap?interval(f,8,21,34,49):0
  // Enter the original high-kick counter-swing before either foot leaves home.
  const rest=move.id==='high'?1-interval(f,1,6,43,move.frames):1-action
  for(const side of ['left','right']){
    const k=side+'Hand', e=side+'Elbow'
    const guard=side==='left'?lead:rear
    // A hanging arm starts partway up before short attacks. Interpolating
    // the full drop in just a few frames would flip the wrist under the elbow.
    const preparation=Math.min(.92,.19/(.035+Math.abs(neutral[k][1])))
    const blend=preparation*(rest+(side===free?.66:0)*(1-rest))
    p[k]=mix(p[k],neutral[k],blend)
    if(neutral[e])p[e]=mix(p[e],neutral[e],blend)
    if(block||tuck){
      p[k]=mix(p[k],guard,(block?.96:.62)*weight)
    }else if(leap){
      const sweep=turn*(side==='left'?1:-1)
      p[k]=mix(p[k],[.25+.12*sweep,.025+.49*sweep,(side==='left'?-1:1)*(.07+.33*Math.abs(turn))],lift)
    }else if(punch&&side!==free){
      const reach=interval(f,1,start,finish,move.frames)
      const [x,y,z]=p[k]
      const recovery=move.id==='cross'?interval(f,14,17,20,23):0
      const target=[x+.054*recovery,y+line*reach,z]
      const limit=Math.max(1,Math.hypot(...target)/.619)
      p[k]=target.map(x=>x/limit)
    }
  }
  p.body=mix(p.body,neutral.body,rest*.82)
  p.head=mix(p.head,neutral.head,rest)
  if(block||tuck){
    p.hip=[p.hip[0],p.hip[1]+depth*weight*(tuck?1:.67),p.hip[2]]
    p.body[1]+=turn*weight*.55
    p.body[2]+=depth*weight
  }
  if(leap){
    p.body[1]+=turn*lift
    p.body[0]+=turn*lift*.27
    p.head[1]+=turn*lift*.47
  }
  if(punch)strike(p,move,f,id)
  if(move.limb?.endsWith('Foot'))kick(p,move,f,id)
  return block ? defend(p,f,id) : p
}
