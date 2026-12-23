// Fixed simulation ticks. The only inputs are the two direction/button masks.
// All mutable play state lives in the snapshot so clients can rewind and replay.
import { Scene } from 'three'
import { fighter } from './fighter.js'
import { pose } from './motion.js'
import { cycleFrames } from './styles-motion.js'
import { physique } from './physique.js'
import { clips,strikes,crouching,airborne,string,scaling,juggles,grab,dash,walk,cadence,stage,rest,
  hop,soar,leapFrame,skills,traits,cooldownFrames } from './arsenal.js'
export { cooldownFrames } from './arsenal.js'

export const bits=Object.freeze({
  left:1,right:2,up:4,down:8,guard:16,jab:32,cross:64,hook:128,front:256,high:512,special:1024
})
const buttons=['jab','cross','hook','front','high']
const blows=buttons.reduce((mask,name)=>mask|bits[name],0)
const presses=blows|bits.up|bits.special
const holds=bits.left|bits.right|bits.down|bits.guard
export const {wall}=stage
const gravity=.0046, minute=3600
// A press is remembered for `memory` ticks. Once a string is under way the
// presses behind it wait for the next blow to connect, but only for that.
const memory=11, patience=32, stringOnly=2048
const neutral=new Set(['idle','walk','squat','guard'])
const helpless=new Set(['down','rise','held','ko','win'])
// A slam is a body that already lies flat when it leaves the thrower's hands.
const spots={head:0,body:3,leg:6,slam:9}
const clamp=(x,min,max)=>Math.min(max,Math.max(min,x))
const fade=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}
const fixed=v=>Math.round(v*10000)/10000

// face   side the fighter looks to, 1 or -1. Follows the opponent when free.
// lift   height of the whole body above its clip, rise its vertical speed.
// leap   tick within a jump, kept while an air strike replaces the clip.
// touch  frame on which the current strike met the opponent, 0 on a whiff.
// after  tier of the blow that the current one follows, 0 outside a string.
// combo, loss   blows and damage taken since this fighter last had control.
// best, peak    longest combo and largest combo damage dealt in the match.
// safe   ticks nothing can touch this fighter, slip ticks no throw can.
// raise  ticks since the guard went up, used to detect a just guard.
// wait, quick, tipped   how the button of a signature move was held, and
//        whether it struck with the tip.
// serial counts the actions this fighter has started. Sound and animation tell
//        a second jab from the first by it.
// last, hold   the raw mask of the previous tick and the part of it that
//        steers the fighter, empty outside the fight.
function player(id,face,past={}){
  return {id,face,x:-stage.home*face,hp:100,wins:past.wins||0,best:past.best||0,peak:past.peak||0,
    move:'idle',frame:1,dir:0,speed:0,push:0,lift:0,rise:0,leap:0,
    stun:0,pain:0,combo:0,loss:0,juggle:0,safe:0,slip:0,
    spent:false,touch:0,after:0,grab:false,parry:false,toss:0,wait:0,quick:false,tipped:false,
    last:0,hold:0,serial:past.serial||0,low:0,raise:99,rested:99,queue:[],tap:0,tapAge:99,burst:0,cooldown:0}
}

// A drill never ends: health refills once the victim recovers and the clock
// stands still. Everything else about it is an ordinary match.
export function createMatch(p1Id,p2Id,{drill=false}={}){
  for(const id of [p1Id,p2Id]){
    if(!Number.isInteger(id)||id<1||id>12)throw new RangeError('Unknown fighter')
  }
  const s={tick:0,phase:'intro',timer:120,time:60,remaining:minute,round:1,winner:-1,
    fighters:[player(p1Id,1),player(p2Id,-1)],fx:[],stop:0,slow:0}
  if(drill)s.drill=true
  return s
}

// Short fighters would otherwise be permanently immune to high attacks. Aim at
// the opponent's standing height, never tracking a duck or a jump in progress.
function height(id){
  const q=physique(id)
  return .88*q.leg+.66*q.spine+.13*q.head
}
function rotate(point,base,angle){
  const c=Math.cos(angle),s=Math.sin(angle),x=point[0]-base[0],y=point[1]-base[1]
  point[0]=base[0]+x*c-y*s
  point[1]=base[1]+x*s+y*c
}

const standing=new Set(['jab','cross','hook','front','high','upper'])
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

export function combatPose(f,opponent){
  const p=pose(f.move,f.frame,f.id)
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
  if(!opponent||f.move!=='special'&&!standing.has(f.move))return p
  const excess=Math.max(0,height(f.id)-height(opponent.id)-.07)
  if(!excess)return p
  const q=physique(f.id)
  if(f.move==='special'){
    // The blows of a signature move are aimed one limb at a time.
    let bow=0
    for(const [start,,,limb] of skills[f.id].pulses){
      if(typeof limb!=='string'||skills[f.id].level||skills[f.id].throws)continue
      const drop=excess*fade((f.frame-start+8)/8)*fade((start+12-f.frame)/9)
      if(!drop)continue
      if(limb.endsWith('Hand'))bow=Math.max(bow,drop)
      lower(p,q,limb,-drop*(limb.endsWith('Hand')?.8/q.arm:.7/q.leg))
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
  const angle=-drop*(f.move==='high'?1.12:.7)/q.leg
  lower(p,q,limb,angle)
  if(f.move==='front'){
    const pitch=p.rightToe[2]+angle
    p.rightToe=[...p.rightToe.slice(0,2),pitch]
    if(pitch<0)p.rightFoot[1]=Math.max(p.rightFoot[1],q.foot*(q.sole*Math.cos(pitch)-q.toe*Math.sin(pitch)))
  }
  return p
}

// Use the same articulated hand/sole and elbow/knee as the preview rig. Only
// active frames are sampled. The cache depends on IDs, clip and frame alone.
const contacts=new Map()
let rig,scene
function limbBox(f,opponent,limb=clips[f.move].limb){
  const key=f.id+'/'+opponent.id+'/'+f.move+'/'+f.frame
  if(!contacts.has(key)){
    if(!rig){
      scene=new Scene()
      rig=fighter(scene,f.id)
    }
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
function torso(d,a,q){
  if(!aloft(d)&&upright.has(d.move))return stance(d.id).calm
  const body=trunk(combatPose(d,a),q)
  if(!aloft(d)&&planted.has(d.move)){
    const {shift}=stance(d.id)
    body.x+=shift;body.head+=shift
  }
  return {...body,low:body.hip,high:body.chin}
}

// Building twelve skeletons takes a moment. A server calls this before it lets
// anyone in, so that no match stalls on the first blow of a new fighter.
export function warm(ids=skills.keys()){
  for(const id of ids)if(id){
    stance(id)
    for(const move in strikes)limbBox({id,move,frame:clips[move].active[0]},{id})
  }
}

const aloft=f=>f.move==='air'||f.leap>hop.first&&f.leap<hop.last||
  f.move==='special'&&!!skills[f.id].hop&&f.frame>=skills[f.id].hop[0]&&f.frame<=skills[f.id].hop[1]
const ducking=f=>f.move==='squat'&&f.frame>=7||f.move==='body'||f.move==='lowkick'||f.move==='sweep'||
  f.move==='upper'&&f.frame<9||
  f.move==='special'&&!!skills[f.id].duck&&f.frame>=skills[f.id].duck[0]&&f.frame<=skills[f.id].duck[1]
const reachable=d=>!d.safe&&!helpless.has(d.move)&&!(d.move==='air'&&d.juggle>=juggles)
// The uppercut is the answer to a jump: nothing from above gets past the fist.
const covered=d=>d.move==='upper'&&d.frame>=4&&d.frame<=clips.upper.active[1]+2

function contact(a,d){
  const strike=strikes[a.move]
  if(!strike||a.spent||!reachable(d))return null
  const [first,last]=clips[a.move].active
  if(a.frame<first||a.frame>last)return null
  if(strike.level==='high'&&ducking(d)||strike.air&&covered(d))return null
  const b=limbBox(a,d),q=physique(d.id)
  const body=torso(d,a,q),raised=d.lift-a.lift,side=d.face===-a.face?1:-1
  const hip=body.hip+raised,chin=body.chin+raised
  const near=(d.x-a.x)*a.face-body.x*side,headX=(d.x-a.x)*a.face-body.head*side
  const floating=aloft(d)
  // A low blow looks for the lead leg, everything else for hips and above.
  const low=strike.level==='low'&&!floating
  const lower=low?raised:body.low+raised-(floating?.12:.34)*q.leg
  const upper=body.high+raised+.235*q.head
  // Test the limb against the expanded hurt region in the side plane, from the
  // tip to the elbow or knee. This also covers a strike whose tip has passed
  // the target at close range, which is why it goes on to the middle of the
  // thigh or the upper arm. Whoever comes down on somebody's head does so with
  // the drawn up legs, too.
  const steps=strike.air?12:9
  const [bx,by]=strike.air?[b.hx-.12,b.hy-.42*physique(a.id).leg]:[b.sx,b.sy]
  for(let i=0;i<=steps;i++){
    const x=i<=6?b.x+(b.px-b.x)*i/6:b.px+(bx-b.px)*(i-6)/6
    const y=i<=6?b.y+(b.py-b.y)*i/6:b.py+(by-b.py)*(i-6)/6
    if(y+b.h/2<lower||y-b.h/2>upper)continue
    const t=clamp((y-hip)/Math.max(.1,chin-hip),0,1)
    const radius=y>chin?.15*q.head:low&&y<hip-.3*q.leg?.25*q.leg:.195*q.depth
    const cx=near+(headX-near)*t
    if(Math.abs(x-cx)>radius+b.w/2)continue
    return {x:fixed(a.x+a.face*clamp(x,cx-radius,cx+radius)),y:fixed(clamp(y,lower,upper)+a.lift)}
  }
  return null
}

function specialContact(f,d){
  const skill=skills[f.id]
  const index=skill.pulses.findIndex(([start])=>f.frame>=start&&f.frame<start+(skill.lasts||4))
  if(index<0||f.spent)return null
  const [start,full,far,limb]=skill.pulses[index],final=index===skill.pulses.length-1
  const base=f.quick?skill.quick.damage:full,reach=f.quick?skill.quick.reach:far
  if(skill.throws&&final){
    if(!f.grab||f.frame!==start)return null
    return {x:d.x,y:.24,damage:base*traits[f.id].wrench,final}
  }
  if(!reachable(d))return null
  const ahead=(d.x-f.x)*f.face,distance=Math.abs(ahead)
  if(distance>reach||ahead<-.25)return null
  // Ground waves, sweeps and grabs pass below a jump. A body that was already
  // launched can still be caught by anything that rises above the knees.
  if(d.move==='air'?skill.throws||skill.level==='low':aloft(d)&&![1,3,4,5,7,10].includes(f.id))return null
  if(skill.throws&&(d.slip||d.stun&&d.move==='guard'))return null
  const tip=!!skill.tip&&distance>skill.tip[0]
  const damage=f.parry?skill.parry[2]:tip?skill.tip[1]:base
  // Put the spark where the limb is, on the near side of the body it struck.
  const size=height(d.id)*(ducking(d)?.72:1),floor=altitude(d)
  const y=typeof limb==='number'?limb:limbBox(f,d,limb).y+f.lift
  return {x:fixed(d.x-Math.sign(ahead)*f.face*Math.min(distance,.17*physique(d.id).depth)),
    y:fixed(clamp(y,floor+.12,floor+size)),damage,final,tip}
}

function note(s,type,x,y,attacker,more){
  s.fx.push({x:fixed(x),y:fixed(y),tick:s.tick,type,attacker,skill:0,power:0,...more})
}
function setMove(f,move,frame=1){
  f.move=move;f.frame=frame
  f.dir=f.speed=0
  f.spent=f.parry=f.grab=f.quick=f.tipped=false
  f.touch=f.toss=f.wait=f.after=0
}
const hold=(f,move)=>{if(f.move!==move)setMove(f,move)}
function aim(f,foe){
  if(foe.x!==f.x)f.face=foe.x>f.x?1:-1
}

// Caught before its last active frame, a strike is answered with a counter.
function exposed(d){
  if(d.move==='throw')return true
  if(d.move==='special')return d.frame<=skills[d.id].pulses.at(-1)[0]+3
  return !!strikes[d.move]&&d.frame<=clips[d.move].active[1]
}

// A short fighter's jab lands in the belly of a tall one. The body recoils
// where it was struck, not where the move usually goes.
function struck(d,y,spot){
  if(spot==='leg'||spot==='slam')return spot
  const at=(y-altitude(d))/(height(d.id)*(ducking(d)?.72:1))
  return at>.70?'head':at>.34?'body':'leg'
}

function wound(s,i,{x,y,damage,stun=0,push=0,fell=null,power=1,spot='head',skill=0,move=''}){
  const a=s.fighters[i],d=s.fighters[1-i]
  const from=traits[a.id],to=traits[d.id]
  const linked=d.move==='air'||d.move==='held'||d.move==='hurt'&&d.stun>0
  const before=linked?d.combo:0
  const counter=!before&&exposed(d)
  const punish=!before&&!counter&&(!!strikes[d.move]||d.move==='special')
  const amount=Math.max(1,Math.round(damage*from.power*to.tough*
    scaling[Math.min(before,scaling.length-1)]*(counter?1.2:1)))
  const away=Math.sign(d.x-a.x)||a.face
  const floating=aloft(d),lift=altitude(d),part=struck(d,y,spot)
  const juggle=d.move==='air'?d.juggle+1:0
  d.hp=Math.max(0,d.hp-amount)
  d.combo=before+1
  d.loss=(before?d.loss:0)+amount
  a.best=Math.max(a.best,d.combo)
  a.peak=Math.max(a.peak,d.loss)
  if(!fell&&(floating||!d.hp))fell=[.044,.030]
  if(!d.hp)fell=[Math.max(.056,fell[0]),Math.max(.044,fell[1])]
  setMove(d,fell?'air':'hurt')
  d.leap=0
  if(fell){
    d.lift=Math.max(lift,.001)
    d.rise=fell[0]*(juggle?.8:1)
    d.push=fixed(away*fell[1]*(fell[1]>.05?1:from.reel))
    d.juggle=juggle
    d.stun=0
  }else{
    d.stun=stun+(counter?5:0)
    d.push=fixed(away*push*from.reel)
  }
  d.pain=spots[part]+power
  s.stop=Math.max(s.stop,d.hp?(skill?[7,9,14]:[6,9,12])[power]:22)
  note(s,d.hp?'hit':'ko',x,y,i,{skill,power,move,combo:d.combo,amount,
    ...counter&&{counter:true},...punish&&{punish:true}})
}

// Everything about the blow comes in with the hit. In a trade the first blow
// has already replaced the other attacker's move by the time his lands.
function resolve(s,i,{move,frame,spot,block,parry,armor},trade){
  const a=s.fighters[i],d=s.fighters[1-i]
  const special=move==='special',strike=strikes[move],skill=skills[a.id]
  const from=traits[a.id],to=traits[d.id]
  const family=special?1:(clips[move].limb.endsWith('Foot')?from.kick:from.punch)*
    (strike.level==='low'?from.low:1)*(strike.air?from.air:1)
  const damage=special?spot.damage:strike.damage*family
  const power=special?(spot.final?2:1):strike.power
  if(a.move===move){a.spent=true;a.touch=frame}
  if(parry){
    d.parry=true
    s.stop=Math.max(s.stop,9)
    note(s,'parry',spot.x,spot.y,i,{power:1})
    return
  }
  if(block){
    const just=d.raise<=to.just&&!d.stun
    const chip=just?0:Math.floor(damage/10)*to.chip
    d.hp=Math.max(1,d.hp-chip)
    const away=Math.sign(d.x-a.x)||a.face
    d.push=fixed(away*(special?.052:strike.shove)*from.reel*to.brace*(just?.4:1))
    d.stun=just?5:Math.max(4,(special?20:strike.block)-to.quick)
    s.stop=Math.max(s.stop,just?10:[4,6,8][power])
    note(s,just?'just':'block',spot.x,spot.y,i,{skill:special?a.id:0,power,move})
    return
  }
  if(armor){
    // The shoulder plate takes the blow at half damage and keeps coming.
    d.hp=Math.max(1,d.hp-Math.max(1,Math.round(damage*from.power*to.tough*.5)))
    s.stop=Math.max(s.stop,7)
    note(s,'armor',spot.x,spot.y,i,{power})
    return
  }
  if(special&&skill.throws&&!spot.final){
    // Whoever is struck on the same tick cannot hold on to anybody.
    a.grab=a.move===move&&!trade
    wound(s,i,{...spot,stun:30,power:0,spot:'body',skill:a.id,move})
    if(!a.grab)return
    setMove(d,'held')
    d.push=0
    return
  }
  if(special){
    const next=skill.pulses.find(([start])=>start>frame)
    wound(s,i,{...spot,power,skill:a.id,move,
      spot:skill.throws?'slam':skill.level==='low'?'leg':skill.level==='over'||a.id===6?'head':'body',
      stun:next?next[0]-frame+8:0,push:.008,fell:next?null:spot.tip?skill.tip[2]:skill.fell})
    a.tipped=!!spot.tip&&a.move===move
    return
  }
  wound(s,i,{...spot,damage,power,spot:strike.spot,move,stun:strike.stun,push:strike.push,fell:strike.fell})
}

// Remember presses for a few ticks, with the directions held at that moment.
// ↓ and a button may be released before the fighter is free to act on them.
// A button already down when the fight starts counts as pressed at that moment.
function remember(f,mask,frozen){
  const edge=mask&~f.hold,pressed=edge&presses
  // Presses do not grow old while a blow holds both fighters still. What comes
  // too late for a strike in the air waits for the floor, and a jump waits for as
  // long as ↑ is held.
  if(f.queue.length&&!frozen&&f.leap<hop.last-7)
    f.queue=f.queue.map(([m,ttl])=>[m,m&mask&bits.up?ttl:ttl-1]).filter(([,ttl])=>ttl>0)
  if(pressed){
    // Up and a strike on the same tick are meant one after the other.
    const q=pressed|mask&holds,both=pressed&bits.up&&pressed&blows&&!(q&(bits.down|bits.guard|bits.special))
    f.queue=[...f.queue,...both?[[q&~blows,memory],[q&~bits.up,memory]]:[[q,memory]]].slice(-3)
  }
  const side=edge&3
  if(side===1||side===2){
    if(f.tap===side&&f.tapAge<=14){f.burst=(side===2?1:-1)*6;f.tap=0}
    else{f.tap=side;f.tapAge=0}
  }else if(f.burst)f.burst-=Math.sign(f.burst)
  if(f.tapAge<99)f.tapAge++
  if(mask&bits.guard){
    if(edge&bits.guard)f.raise=f.rested>=16?0:99
    else if(f.raise<99)f.raise++
    f.rested=0
  }else{
    f.raise=99
    if(f.rested<99)f.rested++
  }
  f.hold=mask
}

function intent(f,q){
  if(q&bits.special&&(!f.cooldown||f.tipped))return 'special'
  const button=buttons.find(name=>q&bits[name])
  if(button==='jab'&&q&bits.guard)return 'throw'
  if(button)return q&bits.down?crouching[button]:button
  return q&bits.up?'jump':''
}
const heading=mask=>Number(!!(mask&bits.right))-Number(!!(mask&bits.left))

// The first remembered press that the current situation has a use for.
function choose(f,usable){
  for(const [k,[mask]] of f.queue.entries()){
    const move=usable(intent(f,mask),mask)
    if(move)return {move,mask,rest:f.queue.slice(k+1)}
  }
  return null
}
// `after` is the tier of the blow that this one follows, 0 out of a free stance.
function begin(f,{move,mask:q=0,rest=[]},foe,after=0){
  aim(f,foe)
  setMove(f,move)
  f.after=after
  f.serial++
  f.queue=rest
  f.burst=0
  if(move==='jump'){
    f.leap=1
    f.frame=leapFrame(1)
    f.dir=heading(q)
    f.speed=fixed(hop.speed*traits[f.id].leap)
  }else if(move==='special')f.cooldown=cooldownFrames
}

// A blow that touched, clean or guarded, may flow into a stronger one.
function follow(f,foe){
  const strike=strikes[f.move]
  if(strike&&f.touch){
    if(f.frame<f.touch+2||f.frame>clips[f.move].frames-4)return false
    const next=choose(f,want=>{
      if(want==='jab'&&string[f.move])want=string[f.move]
      return want==='special'||strikes[want]?.tier>strike.tier?want:''
    })
    if(!next)return false
    // A jump asked for on the way comes when the string is over.
    const jumps=f.queue.filter(([mask])=>!(mask&(blows|bits.special)))
    next.rest=[...jumps,...next.rest.filter(press=>!jumps.includes(press)).map(([mask])=>[mask|stringOnly,patience])]
    begin(f,next,foe,strike.tier)
    return true
  }
  // Signature moves open into the follow-ups listed for that fighter.
  if(f.move==='special'){
    const next=choose(f,want=>{
      const [first,last,need]=skills[f.id].then?.[want]||[]
      return f.frame>=first&&f.frame<=last&&(need===2?f.tipped:need===1?f.touch:true)?want:''
    })
    if(!next)return false
    if(next.move==='special')next.move='high'
    begin(f,next,foe,9)
    return true
  }
  // Two thumbs rarely land on the same tick. Let a late guard make it a throw.
  if(f.move==='jab'&&f.frame<=3&&f.hold&bits.guard){
    begin(f,{move:'throw'},foe)
    return true
  }
  // In the same way a late ↓ still makes it a low strike, and a late jump takes
  // the strike along into the air. Within a combo neither may lead back to a
  // weaker blow, or two buttons in turn would never let go of anybody.
  const low=crouching[f.move]
  if(low&&f.frame<=3&&!f.touch&&f.hold&bits.down&&strikes[low].tier>f.after){
    begin(f,{move:low,rest:f.queue},foe,f.after)
    return true
  }
  if(airborne[f.move]&&f.frame<=3&&!f.touch&&!f.after){
    const next=choose(f,want=>want==='jump'?want:'')
    if(next){
      next.rest=[[bits[f.move],memory],...next.rest]
      begin(f,next,foe)
      return true
    }
  }
  if(f.move==='dash'&&f.frame>=dash.cancel){
    const next=choose(f,(want,mask)=>mask&stringOnly?'':want)
    if(next){begin(f,next,foe);return true}
    if(f.hold&bits.guard){setMove(f,'guard');return true}
  }
  return false
}

function glide(f,distance,start,end){
  const t=f.frame-start,n=end-start
  if(t>0&&t<=n)f.x+=f.face*distance*(fade(t/n)-fade((t-1)/n))
}
function travel(f){
  const q=traits[f.id],strike=strikes[f.move]
  if(strike)glide(f,strike.step*q.step,1,clips[f.move].active[0])
  else if(f.move==='dash')glide(f,dash.forward*q.dash,1,14)
  else if(f.move==='back')glide(f,-dash.back*q.dash,1,15)
  else if(f.move==='special'){
    const skill=skills[f.id]
    for(const [start,end,dx] of skill.travel)glide(f,dx,start,end)
    if(skill.pulses.some(([start])=>f.frame===start))f.spent=false
  }
}

// A few signature moves read how long their button is held.
function linger(f){
  const {delay,quick}=skills[f.id],held=f.hold&bits.special
  if(delay&&f.frame===delay[0]&&held&&f.wait<delay[1]){f.wait++;return true}
  if(quick){
    if(f.frame===quick.at&&!held)f.quick=true
    if(f.quick&&f.frame<quick.to)f.frame+=2
  }
  return false
}

// The arc depends on the leap tick alone, so an air strike never bends it.
function fly(s,f,foe){
  const t=++f.leap
  // A thumb rolls onto the direction a moment after the jump.
  if(t<=hop.first+1)f.dir=heading(f.hold)||f.dir
  if(t>=hop.first-1&&t<=hop.last)f.x+=f.dir*f.speed/60
  f.lift=fixed(soar(t)*hop.height*traits[f.id].leap)
  if(strikes[f.move]?.air){
    if(t<hop.last){
      // The limb stays out until it has met somebody or the floor is there.
      const {frames,active:[,last]}=clips[f.move]
      if(f.touch||f.frame<last)f.frame=Math.min(frames,f.frame+1)
      return
    }
    // A blow that connected on the way down leaves less time to be punished.
    f.leap=f.touch?hop.last+3:hop.last
    setMove(f,'jump',fixed(leapFrame(f.leap)))
  }else f.frame=fixed(leapFrame(t))
  if(t===hop.last)note(s,'land',f.x,0,s.fighters.indexOf(f))
  if(t>hop.first+2&&t<hop.last-6){
    const next=choose(f,(want,mask)=>airborne[buttons.find(name=>mask&bits[name])])
    if(next){
      const {dir,speed}=f
      setMove(f,next.move)
      f.serial++
      f.dir=dir;f.speed=speed
      f.queue=[]
    }
  }
  if(f.leap>=hop.end){
    f.leap=0
    setMove(f,'idle')
  }
}

// Launched bodies follow a ballistic arc until they meet the floor.
function tumble(s,f){
  f.frame++
  if(!f.lift&&!f.rise)return
  f.lift=fixed(f.lift+f.rise)
  f.rise=fixed(f.rise-gravity)
  if(f.lift>0)return
  f.lift=0
  const i=s.fighters.indexOf(f)
  note(s,'thud',f.x,0,1-i,{power:f.rise<-.055?2:1})
  if(f.move==='ko'){f.rise=f.rise<-.05?.022:0;return}
  const {combo,loss,pain}=f
  setMove(f,'down')
  Object.assign(f,{combo,loss,pain,rise:0})
}

function advance(s,f,foe){
  if(f.safe)f.safe--
  if(f.slip)f.slip--
  if(f.leap)return fly(s,f,foe)
  if(f.move==='air'||f.move==='ko')return tumble(s,f)
  if(f.move==='held'){f.frame++;return}
  if(f.move==='down'){
    if(++f.frame>rest.down)setMove(f,'rise')
    return
  }
  if(f.move==='rise'){
    if(++f.frame<=rest.rise)return
    setMove(f,'idle')
    f.combo=f.loss=f.juggle=0
    f.safe=2;f.slip=9
  }
  if(f.stun){
    f.stun--
    if(f.move==='hurt')f.frame++
    else if(f.stun)f.frame=f.frame>=29?10:f.frame+1
    if(f.stun)return
    if(f.move==='hurt')setMove(f,'idle')
    f.combo=f.loss=0
    f.slip=6
  }
  if(!neutral.has(f.move)&&clips[f.move]){
    if(follow(f,foe))return
    if(f.frame<clips[f.move].frames){
      if(f.move==='special'&&linger(f))return
      f.frame++
      travel(f)
      return
    }
    setMove(f,'idle')
  }
  control(f,foe)
}

function control(f,foe){
  aim(f,foe)
  const next=choose(f,(want,mask)=>mask&stringOnly?'':want)
  if(next)return begin(f,next,foe)
  if(f.burst){
    setMove(f,Math.sign(f.burst)===f.face?'dash':'back')
    f.serial++
    if(f.move==='back')f.safe=dash.safe+traits[f.id].safe
    f.burst=0
    return
  }
  const mask=f.hold,dir=heading(mask)
  if(mask&bits.guard){
    hold(f,'guard')
    f.frame=f.frame>=29?10:f.frame+1
  }else if(mask&bits.down){
    // Rise from a low strike straight into the held crouch.
    hold(f,'squat')
    f.frame=Math.min(17,f.frame+1)
  }else if(dir){
    hold(f,'walk')
    f.dir=dir
    f.speed=fixed((walk.forward+(1-physique(f.id).thigh)*walk.light)*(dir===f.face?1:walk.back)*traits[f.id].walk)
    f.x+=dir*f.speed/60
    f.frame=fixed(1+(f.frame-1+cadence(f.speed,physique(f.id).leg))%32)
  }else{
    hold(f,'idle')
    f.frame=1+f.frame%192
  }
}

// How close two bodies may stand. Someone who commits to a strike may lean in
// further, otherwise the short uppercut would never reach a wide opponent.
// A stance that keeps the trunk behind the lead leg brings that much less body.
const bulk=id=>.42*physique(id).waist+Math.min(0,pose('idle',1,id).hip[0]*.4)
const rooms=new Map()
function gapOf(a,b){
  for(const {id} of [a,b])if(!rooms.has(id))rooms.set(id,bulk(id))
  return rooms.get(a.id)+rooms.get(b.id)
}
const leaning=f=>!!strikes[f.move]||f.move==='special'||f.move==='hurt'
// Some signature moves leave the floor within their own clip.
const altitude=f=>f.lift+(f.move==='special'?pose('special',f.frame,f.id).flight||0:0)

function separate(s){
  const [a,b]=s.fighters
  for(const f of s.fighters){
    if(!f.push)continue
    const next=f.x+f.push,over=next-clamp(next,-wall,wall)
    f.x=next-over
    // Against the wall the slide goes to whoever is pressing in.
    const foe=f===a?b:a
    if(over&&!foe.lift&&Math.abs(foe.x-f.x)<1.7)foe.x-=over
    f.push=Math.abs(f.push)<.001?0:fixed(f.push*(f.lift?.985:.77))
  }
  for(const f of s.fighters)f.x=clamp(f.x,-wall,wall)
  // Nobody fits between the wall and whoever stands right in front of it. A
  // jump at him ends on the near side, where the uppercut finds it.
  for(const [f,o] of [[a,b],[b,a]])if(f.leap&&!o.leap&&o.move!=='air'){
    const side=Math.sign(o.x),room=gapOf(a,b)*.6,near=(o.x-f.x)*side
    if(wall-Math.abs(o.x)<room&&near>=0&&near<room)f.x-=side*Math.min(room-near,.12)
  }
  const held=a.move==='held'||b.move==='held'
  if(!held&&Math.abs(altitude(a)-altitude(b))<.5){
    const gap=gapOf(a,b)*(leaning(a)||leaning(b)?.83:1),side=b.x===a.x?a.face:Math.sign(b.x-a.x)
    const overlap=gap-Math.abs(b.x-a.x)
    if(overlap>0){
      // Landing on someone slides both bodies apart instead of teleporting.
      const slide=Math.min(overlap,overlap>.2?.12:.03)*side
      a.x-=slide/2;b.x+=slide/2
      for(const [f,o] of [[a,b],[b,a]]){
        const over=f.x-clamp(f.x,-wall,wall)
        f.x-=over;o.x-=over
      }
    }
  }
  a.x=fixed(a.x);b.x=fixed(b.x)
}

// One picture has to hold both of them. Whoever backs away from the other stops
// where it ends.
function tether({fighters:[a,b]},[wasA,wasB]){
  const side=Math.sign(b.x-a.x),over=Math.abs(b.x-a.x)-stage.apart
  const left=Math.max(0,(wasA-a.x)*side),right=Math.max(0,(b.x-wasB)*side)
  if(over<=0||!left&&!right)return
  a.x=fixed(a.x+side*over*left/(left+right))
  b.x=fixed(b.x-side*over*right/(left+right))
}

// Reach is measured between bodies, so wide fighters are no harder to hold.
export const grabRange=(a,b)=>gapOf(a,b)+grab.reach+traits[a.id].clutch
function clutches(a,d){
  if(a.move!=='throw'||a.frame<grab.first||a.frame>grab.last)return false
  if(d.leap>=hop.first-1||aloft(d)||d.stun||d.slip||!reachable(d))return false
  const ahead=(d.x-a.x)*a.face
  return ahead>0&&ahead<=grabRange(a,d)
}
function breakaway(s){
  for(const [i,f] of s.fighters.entries()){
    const foe=s.fighters[1-i]
    setMove(f,'back',4)
    aim(f,foe)
    f.lift=0
    f.queue=[]
    f.slip=20
  }
  const [a,b]=s.fighters
  s.stop=Math.max(s.stop,8)
  note(s,'tech',(a.x+b.x)/2,1.15,0,{power:1})
}
function seize(s,i){
  const a=s.fighters[i],d=s.fighters[1-i]
  const backward=heading(a.hold)===-a.face
  setMove(a,'toss')
  a.toss=backward?-1:1
  setMove(d,'held')
  d.leap=d.combo=d.loss=0
  s.stop=Math.max(s.stop,5)
  note(s,'grab',(a.x+d.x)/2,1.1,i)
}

// Where a held body hangs. Both the match and the animator read this. `turn`
// runs from 0 to 1, `over` tells whether the body crosses to the other side.
export function grip(a){
  const toss=a.move==='toss'
  if(!toss&&!(a.move==='special'&&a.grab))return null
  const over=!toss||a.toss<0
  const [from,to,top]=toss?[7,grab.release,over?.96:.62]:[23,36,1.02]
  return {over,from,to,top,turn:fade((a.frame-from)/(to-from))}
}
function carry(s,i){
  const a=s.fighters[i],d=s.fighters[1-i]
  if(d.move!=='held')return
  const hold=grip(a)
  if(!hold){
    // The holder was struck by something else. Let go.
    setMove(d,'air');d.rise=.02
    return
  }
  const throwing=a.move==='toss',{over,from,to,top,turn}=hold
  if(throwing&&a.frame<=grab.escape&&d.queue.some(([mask])=>intent(d,mask)==='throw'))return breakaway(s)
  // The body keeps its heading while it tumbles over. The holder turns with it.
  const half=Math.round((from+to)/2)
  if(over&&a.frame===half)a.face=-a.face
  const front=over&&a.frame>=half?-a.face:a.face
  const reach=gapOf(a,d)*(throwing?1:.92)
  d.x=a.x+front*reach*(over?Math.cos(Math.PI*turn):1+.18*turn)
  d.lift=fixed(top*Math.sin(Math.PI*turn))
  d.face=-front
  const out=d.x-clamp(d.x,-wall,wall)
  a.x=fixed(a.x-out);d.x=fixed(d.x-out)
  if(throwing&&a.frame===grab.release){
    wound(s,i,{x:d.x,y:.2,damage:grab.damage*traits[a.id].wrench,power:2,spot:'slam',move:'toss',fell:[.036,.050]})
  }
}

function finish(s){
  const [a,b]=s.fighters,ko=!a.hp||!b.hp
  s.winner=a.hp===b.hp?-1:a.hp>b.hp?0:1
  s.phase='round'
  s.timer=ko?200:140
  s.slow=ko?54:0
  for(const [i,f] of s.fighters.entries()){
    // A drawn round counts for both, so no match goes past the third.
    if(i===s.winner||s.winner===-1)f.wins++
    f.hold=f.burst=0
    f.queue=[]
    if(f.hp)continue
    const {lift,rise,push,pain,combo,loss}=f
    setMove(f,'ko')
    Object.assign(f,{lift,rise:rise||.05,push,pain,combo,loss,stun:0,leap:0})
  }
}

function interlude(s){
  if(s.phase==='intro'){
    for(const f of s.fighters)f.frame=1+f.frame%192
  }else if(s.slow){
    // The last blow plays at a third of the speed.
    if(--s.slow%3===0)settle(s)
  }else settle(s)
  if(--s.timer>0)return
  if(s.phase==='intro'){
    s.phase='fight'
  }else if(s.fighters.some(f=>f.wins>=2)){
    // From here on `winner` is that of the match, -1 if both have two rounds.
    const [a,b]=s.fighters
    s.winner=a.wins===b.wins?-1:a.wins>b.wins?0:1
    s.phase='over'
  }else{
    s.round++
    s.phase='intro';s.timer=120;s.time=60;s.remaining=minute;s.winner=-1
    s.fighters=s.fighters.map((f,i)=>player(f.id,i?-1:1,f))
    s.fx=[]
  }
}
// Nobody is in control any more. Swings, falls and landings play out, then the
// winner celebrates.
function settle(s){
  s.fighters.forEach((f,i)=>{
    if(f.move==='win')f.frame=Math.min(90,f.frame+1)
    else advance(s,f,s.fighters[1-i])
    if(i===s.winner&&f.move==='idle'&&s.timer<=118)setMove(f,'win')
  })
  s.fighters.forEach((f,i)=>carry(s,i))
  separate(s)
}

function exchange(s){
  const was=s.fighters.map(f=>f.x)
  s.fighters.forEach((f,i)=>advance(s,f,s.fighters[1-i]))
  s.fighters.forEach((f,i)=>carry(s,i))
  separate(s)
  tether(s,was)
  // Resolve both contacts before applying stun. A trade can cause a double KO.
  const hits=s.fighters.map((a,i)=>{
    const d=s.fighters[1-i],special=a.move==='special'
    const spot=special?specialContact(a,d):contact(a,d)
    if(!spot)return null
    const skill=special?skills[a.id]:null,level=special?skill.level:strikes[a.move].level
    const crouched=!!(d.hold&bits.down)
    const own=d.move==='special'?skills[d.id]:null
    const parry=!!own?.parry&&d.frame<=own.parry[1]&&level!=='low'&&!skill?.throws
    const armor=!!own?.armor&&!special&&d.frame>=own.armor[0]&&d.frame<=own.armor[1]
    const block=d.move==='guard'&&!skill?.throws&&(level!=='low'||crouched)&&(level!=='over'||!crouched)
    return {move:a.move,frame:a.frame,spot,block,parry,armor}
  })
  const holding=s.fighters.map((a,i)=>!hits[0]&&!hits[1]&&clutches(a,s.fighters[1-i]))
  hits.forEach((hit,i)=>{if(hit)resolve(s,i,hit,!!hits[1-i])})
  if(holding[0]&&holding[1])breakaway(s)
  else holding.forEach((yes,i)=>{if(yes)seize(s,i)})
  if(s.drill){
    for(const f of s.fighters)if(f.hp<100&&!f.combo&&neutral.has(f.move)&&!f.stun)f.hp=Math.min(100,f.hp+2)
    if(s.fighters.some(f=>!f.hp))for(const f of s.fighters)if(!f.hp)f.hp=1
    return
  }
  if(s.remaining)s.time=Math.ceil(--s.remaining/60)
  // Whoever was seized in time is still thrown, and that counts.
  if(s.fighters.some(f=>!f.hp)||!s.remaining&&s.fighters.every(f=>f.move!=='held'))finish(s)
}

// One 60 Hz tick. The clock always moves by one and `last` always becomes the
// mask that was passed in, also while nobody is in control. Online play relies
// on both. What steers a fighter is `hold`, which is empty outside the fight.
export function stepMatch(s,input){
  if(s.phase==='over')return s
  s.tick++
  if(s.fx.length)s.fx=s.fx.filter(event=>s.tick-event.tick<30)
  const fighting=s.phase==='fight'
  if(fighting)s.fighters.forEach((f,i)=>{
    remember(f,input[i]&2047,s.stop>0)
    f.low=clamp(f.low+((f.hold&bits.guard)&&(f.hold&bits.down)?1:-1),0,6)
    if(f.cooldown)f.cooldown--
  })
  if(s.stop>0)s.stop--
  else if(fighting)exchange(s)
  else interlude(s)
  s.fighters.forEach((f,i)=>{f.last=input[i]&2047})
  return s
}
