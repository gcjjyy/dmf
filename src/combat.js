// Fixed simulation ticks. The only inputs are the two direction/button masks.
// All mutable play state lives in the snapshot so clients can rewind and replay.
import { Scene } from 'three'
import { fighter } from './fighter.js'
import { pose, moves } from './motion.js'
import { physique } from './physique.js'

export const bits=Object.freeze({
  left:1,right:2,up:4,down:8,guard:16,jab:32,cross:64,hook:128,front:256,high:512,special:1024
})
const clips=Object.fromEntries(moves.map(m=>[m.id,m]))
clips.special={frames:60}
const attacks=['jab','cross','hook','front','high']
const damage={jab:7,cross:13,hook:16,front:14,high:21}
const stagger={jab:10,cross:15,hook:18,front:15,high:18}
const wall=2.5
const clamp=(x,min,max)=>Math.min(max,Math.max(min,x))
const fade=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}
const fixed=v=>Math.round(v*10000)/10000

function player(id,face,wins=0){
  return {id,face,x:-.93*face,hp:100,wins,move:'idle',frame:1,dir:0,speed:0,
    push:0,stun:0,spent:false,last:0,low:0,queued:0,buffer:0,cooldown:0,lift:0,grab:false,parry:false}
}

export function createMatch(p1Id,p2Id){
  for(const id of [p1Id,p2Id]){
    if(!Number.isInteger(id)||id<1||id>12)throw new RangeError('Unknown fighter')
  }
  return {tick:0,phase:'intro',timer:120,time:60,remaining:3600,round:1,winner:-1,
    fighters:[player(p1Id,1),player(p2Id,-1)],fx:[],stop:0}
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

export function combatPose(f,opponent){
  const p=pose(f.move,f.frame,f.id)
  // A low block keeps the fighter's individual arm and head motion. Plant the
  // feet, sink the pelvis, and ease back up when the down input is released.
  if(f.move==='guard'&&f.low){
    const w=fade(f.low/6)
    const q=physique(f.id)
    const dip=Math.max(.058*q.leg,p.hip[1]-.52*q.leg)*w
    for(const key of ['hip','leftKnee','rightKnee','leftHand','rightHand','leftElbow','rightElbow'])p[key][1]-=dip
    p.leftHand[1]-=.097*w*q.arm
    p.rightHand[1]-=.088*w*q.arm
  }
  const clip=clips[f.move]
  if(!clip?.active||!opponent)return p
  const [start,end]=clip.active
  const q=physique(f.id)
  const amount=fade((f.frame-1)/(start-1))*fade((clip.frames-f.frame)/(clip.frames-end))
  const drop=Math.max(0,height(f.id)-height(opponent.id)-.07)*amount
  if(drop===0)return p
  if(clip.limb.endsWith('Hand')){
    const crouch=drop*.47
    for(const part of ['hip','leftHand','rightHand','leftElbow','rightElbow','leftKnee','rightKnee']){
      p[part][1]-=crouch
    }
    const side=clip.limb==='leftHand'?'left':'right'
    const [rx,ry,rz]=p.body,k=side==='left'?-.245*q.chest:.245*q.chest
    const y=.56*q.spine*Math.cos(rx)-k*Math.sin(rx),z=.56*q.spine*Math.sin(rx)+k*Math.cos(rx)
    const shoulder=[p.hip[0]+z*Math.sin(ry)-y*Math.sin(rz)*Math.cos(ry),p.hip[1]+y*Math.cos(rz)]
    const angle=-drop*.8/q.arm
    rotate(p[side+'Hand'],shoulder,angle)
    rotate(p[side+'Elbow'],shoulder,angle)
  }else{
    const tilt=p.hipTilt??0,r=.11*q.waist
    const hip=[p.hip[0]+r*Math.sin(p.hipYaw)*Math.cos(tilt),p.hip[1]-r*Math.sin(tilt)]
    const angle=-drop*(f.move==='high'?1.12:.7)/q.leg
    rotate(p.rightFoot,hip,angle)
    rotate(p.rightKnee,hip,angle)
    if(f.move==='front'){
      const pitch=p.rightToe[2]+angle
      p.rightToe=[...p.rightToe.slice(0,2),pitch]
      if(pitch<0)p.rightFoot[1]=Math.max(p.rightFoot[1],q.foot*(q.sole*Math.cos(pitch)-q.toe*Math.sin(pitch)))
    }
  }
  return p
}

// Use the same articulated hand/sole and elbow/knee as the preview rig. Only
// active frames are sampled. The cache depends on IDs, clip and frame alone.
const contacts=new Map()
let rig,scene
function strike(f,opponent){
  const key=f.id+'/'+opponent.id+'/'+f.move+'/'+f.frame
  if(!contacts.has(key)){
    if(!rig){
      scene=new Scene()
      rig=fighter(scene,f.id)
    }
    const limb=clips[f.move].limb
    const box=rig(combatPose(f,opponent),limb,{character:f.id})
    const pivot=scene.getObjectByName(limb.replace('Hand','Forearm').replace('Foot','Calf')).position
    contacts.set(key,{...box,px:pivot.x,py:pivot.y})
  }
  return contacts.get(key)
}

function contact(attacker,defender){
  const clip=clips[attacker.move]
  if(!clip?.active||attacker.spent||attacker.frame<clip.active[0]||attacker.frame>clip.active[1])return null
  if(attacker.move==='high'&&defender.move==='squat'&&defender.frame>=9)return null
  const b=strike(attacker,defender), q=physique(defender.id)
  const p=combatPose(defender,attacker)
  const [rx,ry,rz]=p.body
  const chin=p.hip[1]+.66*q.spine*Math.cos(rx)*Math.cos(rz)
  const near=(defender.x-attacker.x)*attacker.face-p.hip[0]
  const headX=near-.66*q.spine*(Math.sin(rx)*Math.sin(ry)-Math.cos(rx)*Math.sin(rz)*Math.cos(ry))
  const airborne=defender.move==='jump' && defender.frame>=13 && defender.frame<=45
  const lower=p.hip[1]-(airborne?.12:.34)*q.leg
  const upper=chin+.235*q.head
  // Test the limb segment against the expanded hurt region in the side plane.
  // This also covers a strike whose tip has passed the target at close range.
  for(let i=0;i<=6;i++){
    const x=b.x+(b.px-b.x)*i/6,y=b.y+(b.py-b.y)*i/6
    if(y+b.h/2<lower||y-b.h/2>upper)continue
    const t=clamp((y-p.hip[1])/Math.max(.1,chin-p.hip[1]),0,1)
    const radius=y>chin?.15*q.head:.195*q.depth
    const cx=near+(headX-near)*t
    if(Math.abs(x-cx)>radius+b.w/2)continue
    return {x:fixed(attacker.x+attacker.face*clamp(x,cx-radius,cx+radius)),y:fixed(clamp(y,lower,upper))}
  }
  return null
}

// Signature move data. A pulse is [first active frame, damage, reach in m].
// Travel is [start, end, displacement in m], measured along facing, eased at
// both ends. Durations and cooldowns are ticks, independent of browser FPS.
export const cooldownFrames=300
const skills=[
  null,
  {pulses:[[12,10,1.18],[22,17,1.26]],travel:[[4,12,.32],[14,22,.32]]},
  {pulses:[[18,24,1.02]],travel:[[6,18,.85]]},
  {pulses:[[10,7,1.12],[19,8,1.16],[32,14,1.38]],travel:[[4,10,.2],[20,32,.18]]},
  {pulses:[[22,22,1.77]],travel:[[10,22,.36]]},
  {pulses:[[24,27,1.12]],travel:[[1,10,-.46],[13,24,1.04]]},
  {pulses:[[30,25,1.92]],travel:[]},
  {pulses:[[26,24,1.12]],travel:[[8,26,.86]]},
  {pulses:[[26,19,3.55]],travel:[]},
  {pulses:[[22,21,1.34]],travel:[[15,22,.31]]},
  {pulses:[[20,13,1.32]],travel:[[16,20,.18]]},
  {pulses:[[22,2,1.04],[36,26,1.15]],travel:[[13,22,.25]]},
  {pulses:[[27,30,1.29]],travel:[[8,22,.64]]},
]

function specialMotion(f){
  const skill=skills[f.id]
  for(const [start,end,dx] of skill.travel){
    const t=f.frame-start
    f.x+=f.face*dx*(fade(t/(end-start))-fade((t-1)/(end-start)))
  }
  if(skill.pulses.some(([start])=>f.frame===start))f.spent=false
}

function specialContact(f,d){
  const pulse=skills[f.id].pulses.find(([start])=>f.frame>=start&&f.frame<start+(f.id===8?5:4))
  if(!pulse||f.spent)return null
  const [start,base,reach]=pulse
  const distance=Math.abs(f.x-d.x)
  const airborne=(d.move==='jump'&&d.frame>=13&&d.frame<=45)||
    (d.move==='special'&&d.id===7&&d.frame>=10&&d.frame<=24)
  if(f.id===11&&start===36){
    if(!f.grab)return null
    return {x:d.x,y:.24,power:base}
  }
  if(distance>reach)return null
  if(f.id===6&&distance<.64)return null
  if(airborne&&[2,6,8,9,11,12].includes(f.id))return null
  const power=f.id===10&&f.parry?34:f.id===4&&distance>1.45?30:base
  const y=f.id===9?.24:f.id===8?.90:f.id===6?.40:height(d.id)*(d.move==='squat'?.61:.86)
  return {x:fixed(d.x+d.face*.13),y:fixed(y),power}
}

// The armored fighters absorb chip and displacement. The two counter
// specialists recover four ticks sooner, leaving room for a punish.
function resolve(s,i,hit){
  const a=s.fighters[i],d=s.fighters[1-i]
  const {spot,move,block,parry}=hit
  const special=move==='special'
  const amount=special?spot.power:damage[move]
  a.spent=true
  if(parry){
    d.parry=true
    s.stop=Math.max(s.stop,6)
  }else if(block){
    const heavy=[2,6,8,12].includes(d.id)
    const chip=heavy||d.id===9?0:Math.floor(amount/10)
    d.hp=Math.max(1,d.hp-chip)
    d.push=a.face*(heavy?.016:.036)
    d.stun=[5,10].includes(d.id)?4:8
    s.stop=Math.max(s.stop,3)
  }else{
    const grab=special&&a.id===11&&a.frame<36
    const combo=special&&skills[a.id].pulses.at(-1)[0]>a.frame
    d.hp=Math.max(0,d.hp-amount)
    const knockback=special&&a.id===2?.21:special&&a.id===6?.15:.027+amount*.003
    d.push=fixed(a.face*(grab?0:combo?.012:knockback))
    setMove(d,'hurt')
    d.stun=special?(grab?22:combo?14:18):stagger[move]
    if(grab&&a.move==='special')a.grab=true
    s.stop=Math.max(s.stop,amount>=15?7:5)
  }
  s.fx.push({x:spot.x,y:spot.y,tick:s.tick,type:parry||block?'block':d.hp?'hit':'ko',attacker:i,skill:special?a.id:0})
}

function setMove(f,move){
  if(f.move===move)return
  f.move=move;f.frame=1
  f.dir=f.speed=0
  f.spent=f.parry=f.grab=false
}

function remember(f,mask){
  const pressed=(mask & ~f.last) & (992|bits.up|bits.special)
  if(pressed){
    f.queued=pressed
    f.buffer=7
  }else if(f.buffer&&!--f.buffer)f.queued=0
  f.last=mask
}

function advance(f){
  const clip=clips[f.move]
  if(f.stun){
    f.stun--
    if(f.move==='hurt')f.frame=Math.min(18,f.frame+1)
    else if(f.stun)f.frame=f.frame>=29?10:f.frame+1
    if(!f.stun&&f.move==='hurt')setMove(f,'idle')
    if(f.stun)return
  }
  if(clip?.active||f.move==='jump'||f.move==='special'){
    if(f.frame<clip.frames){
      f.frame++
      if(f.move==='special')specialMotion(f)
      if(f.move==='jump'&&f.frame>=9&&f.frame<=47)f.x+=f.dir*f.speed/60
      return
    }
    setMove(f,'idle')
  }
  const mask=f.last
  const dir=Number(!!(mask&bits.right))-Number(!!(mask&bits.left))
  if(mask&bits.guard){
    setMove(f,'guard')
    f.frame=f.frame>=29?10:f.frame+1
    return
  }
  const action=f.queued||mask
  const attack=attacks.find(name=>action&bits[name])
  if(action&bits.special&&!f.cooldown){
    setMove(f,'special')
    f.cooldown=cooldownFrames
    f.queued=f.buffer=0
  }else if(attack||action&bits.up){
    setMove(f,attack||'jump')
    f.buffer=f.queued=0
    if(!attack){f.dir=dir;f.speed=1.82}
  }else if(mask&bits.down){
    setMove(f,'squat')
    f.frame=Math.min(17,f.frame+1)
  }else if(dir){
    setMove(f,'walk')
    f.dir=dir
    f.speed=fixed((1.55+(1-physique(f.id).thigh)*.75)*(dir===f.face?1:.8))
    f.x+=dir*f.speed/60
    f.frame=1+f.frame%32
  }else{
    setMove(f,'idle')
    f.frame=1+f.frame%192
  }
}

function separate([a,b]){
  for(const f of [a,b]) {
    f.x=clamp(f.x+f.push,-wall,wall)
    f.push=Math.abs(f.push)<.001?0:fixed(f.push*.77)
  }
  const gap=.33*(physique(a.id).waist+physique(b.id).waist)
  if(b.x-a.x<gap){
    a.x=clamp((a.x+b.x-gap)/2,-wall,wall-gap)
    b.x=a.x+gap
  }
  a.x=fixed(a.x);b.x=fixed(b.x)
}

function finish(s){
  const [a,b]=s.fighters
  s.winner=a.hp===b.hp?-1:a.hp>b.hp?0:1
  s.phase='round'
  s.timer=120
  for(const [i,f] of s.fighters.entries()){
    if(i===s.winner)f.wins++
    f.lift=0
    setMove(f,f.hp===0?'ko':i===s.winner?'win':'idle')
  }
}

function interlude(s){
  for(const f of s.fighters){
    if(f.move==='idle')f.frame=1+f.frame%192
    else f.frame=Math.min(90,f.frame+1)
  }
  if(--s.timer>0)return
  if(s.phase==='intro'){
    s.phase='fight'
  }else if(s.fighters.some(f=>f.wins>=2)){
    s.phase='over'
  }else{
    if(s.winner!==-1)s.round++
    s.phase='intro';s.timer=120;s.time=60;s.remaining=3600;s.winner=-1
    s.fighters=s.fighters.map(f=>player(f.id,f.face,f.wins))
    s.fx=[]
  }
}

export function stepMatch(s,input){
  if(s.phase==='over')return s
  s.tick++
  if(s.fx.length)s.fx=s.fx.filter(event=>s.tick-event.tick<19)
  if(s.phase==='fight')s.fighters.forEach((f,i)=>{
    remember(f,input[i]&2047)
    f.low=clamp(f.low+((f.last&bits.guard)&&(f.last&bits.down)?1:-1),0,6)
    if(f.cooldown)f.cooldown--
  })
  if(s.stop>0){s.stop--;return s}
  if(s.phase!=='fight'){interlude(s);return s}
  s.fighters.forEach(advance)
  separate(s.fighters)
  s.fighters.forEach((f,i)=>{
    const other=s.fighters[1-i]
    f.lift=other.grab&&other.frame<36?fixed(.65*Math.sin(Math.PI*(other.frame-22)/14)):0
  })
  // Resolve both contacts before applying stun. A trade can cause a double KO.
  const hits=s.fighters.map((a,i)=>{
    const d=s.fighters[1-i],special=a.move==='special'
    const spot=special?specialContact(a,d):contact(a,d)
    if(!spot)return null
    const low=special&&a.id===9
    const crouched=!!(d.last&bits.down)
    const overhead=special&&a.id===12
    const grab=special&&a.id===11
    const parry=d.id===10&&d.move==='special'&&d.frame<=17&&!grab&&!low
    const block=d.move==='guard'&&!grab&&(!low||crouched)&&(!overhead||!crouched)
    return {spot,move:a.move,block,parry}
  })
  hits.forEach((hit,i)=>{if(hit)resolve(s,i,hit)})
  s.time=Math.ceil(--s.remaining/60)
  if(!s.remaining||s.fighters.some(f=>!f.hp))finish(s)
  return s
}

// Deterministic decision windows. Difficulty 0, 1, 2 means easy, normal, hard.
// A slower opponent notices windups later and leaves longer recovery openings.
export function cpuInput(s,difficulty=1){
  if(s.phase!=='fight')return 0
  const level=clamp(difficulty|0,0,2)
  const [enemy,self]=s.fighters,dist=self.x-enemy.x
  const slot=Math.floor(s.tick/[24,15,10][level])
  let roll=(slot+13*s.round+17*self.id+7*enemy.id)>>>0
  roll=Math.imul(roll^(roll>>>16),0x45d9f3b)
  roll=Math.imul(roll^(roll>>>16),0x45d9f3b)
  const pick=((roll^(roll>>>16))>>>0)%100
  if(enemy.frame>=[15,8,4][level]&&pick<[15,42,73][level]){
    const threat=clips[enemy.move]?.active
    if(threat&&enemy.frame<=threat[1]+2&&dist<1.64)return bits.guard
    if(enemy.move==='special'){
      const {pulses,travel}=skills[enemy.id]
      const pulse=pulses.find(([start])=>enemy.frame<=start+4)
      const approach=travel.reduce((dx,[,end,m])=>dx+(end>enemy.frame?Math.max(0,m):0),0)
      if(pulse&&dist<=pulse[2]+approach+.12){
        if(enemy.id===11)return bits.right
        return enemy.id===9?bits.down|bits.guard:bits.guard
      }
    }
  }
  if(pick<[34,19,7][level])return 0
  const skill=skills[self.id]
  const range=skill.pulses[0][2]+skill.travel.reduce((x,m)=>x+m[2],0)
  if(!self.cooldown&&dist<=range&&pick>=[88,78,65][level])return bits.special
  const reach=.85*physique(self.id).arm+.22
  if(dist>reach+.35)return bits.left
  if(pick>94)return bits.right
  if(dist>reach){
    if(pick<57||dist>1.22*physique(self.id).leg+.2)return bits.left
    return pick<81?bits.front:bits.high
  }
  if(pick<40)return bits.jab
  if(pick<62)return bits.cross
  if(pick<75&&dist<.9)return bits.hook
  return pick<88?bits.front:bits.high
}
