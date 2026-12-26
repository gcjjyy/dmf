// What the match reports as an event becomes a picture here. Shape tells the
// kind apart, size the strength, colour the family: orange for clean blows,
// blue for defence, the fighter's own colour for signature moves.
//
// The large shapes are drawn behind the fighters. In front there is only a
// core that is gone after three ticks and thin splinters, so that the reaction
// of whoever was struck can be read while the blow holds both of them still.
import { physique } from './physique.js'
import { own } from './kits.js'
import { arc, clamp, fill, glow, noise, out, polygon, shard, tau } from './arena-paint.js'

export const tones=[null,'#d7ff54','#ff9a36','#ff5a93','#ff3048','#cf94ff','#ffcd3d','#97da5a',
  '#36cfff','#85baff','#ffcd97','#23f6bc','#ff9d26']
const orange='#ff731a', cream='#fff4cf', blue='#64caff', ice='#e6f8ff', ink='#1a1030'
const {sin,cos,PI}=Math

// Which way a blow drives the sparks, in radians above straight through.
const aims={upper:1.1,high:.16,sweep:.12,airjab:-.4,airtoe:-.4,airpunch:-.6,airkick:-.55,airhammer:-.8,airheel:-.4,toss:.5}
// A move of somebody's own drives them the way the body flies.
function aimOf(e,id){
  const hit=own(id,e.skill)?.hits.findLast(h=>h.fell)
  return !hit?.fell?0:hit.level==='over'?-.8:Math.atan2(hit.fell[0],hit.fell[1])*.7
}
// Light, medium, heavy and the last blow of a round.
const sizes=[.6,.85,1.15,1.5], lives=[11,14,17,29]

// Rays around a point, longest along the blow. With time their roots move
// outwards and leave the middle open.
function rays(c,seed,count,aim,u,size,width){
  const gone=out(u)*.82
  for(let i=0;i<count;i++){
    const a=aim+(i+.7*noise(seed+i)-.35)*tau/count
    const ahead=Math.max(0,cos(a-aim))
    const far=size*(.46+.42*ahead*ahead+.30*noise(seed+i*3)*(i%2?1:.5))
    shard(c,cos(a)*far*gone,sin(a)*far*gone,a,far*(1.04-gone),width*(1-u)*(1-.55*gone)*(i%2?1:.7))
  }
}
// Sparks thrown along the blow in a fan. The head leads, the tail points home.
function sparks(c,seed,count,aim,wide,u,far,length,width,fall=.10){
  for(let i=0;i<count;i++){
    const k=count>1?i/(count-1)*2-1:0,speed=.55+.45*noise(seed+i*3)
    const a=aim+wide*k*(.7+.3*noise(seed+i*7)),r=.05+far*speed*out(u)
    shard(c,cos(a)*r,sin(a)*r-fall*u*u,a+PI-.35*u*k,length*(1-.8*u)*(.5+.5*speed),width*(1-u))
  }
}

// Two crossed blades: struck in the middle of an attack of his own.
function counter(c,t,power){
  if(t>15)return
  const long=(.44+.10*power)*(t<1?.55:t<2?.9:1),open=long*clamp((t-6)/9)
  const blades=(wide,extra)=>{
    for(const a of [.62,PI-.62,PI+.62,-.62])shard(c,cos(a)*open,sin(a)*open,a,long-open+extra,wide)
  }
  const thin=1-clamp((t-5)/11)
  fill(c,ink+'aa',()=>blades(.040*thin+.006,.05))
  fill(c,'#ff1c4d',()=>blades(.030*thin,.02))
  fill(c,'#ffffff',()=>blades(.013*thin,-.05))
}
// Sights that snap shut: struck while recovering from a miss.
function punish(c,t,power){
  if(t>15)return
  const snap=out(t/4),r=(.27+.05*power)*(1.7-.7*snap),turn=.8*(1-snap)
  c.save()
  c.globalAlpha*=1-clamp((t-9)/6)
  arc(c,ink+'aa',0,0,r,r,.050)
  arc(c,'#ffe23f',0,0,r,r,.026)
  const marks=(w,l)=>{for(let i=0;i<4;i++){const a=turn+i*PI/2;shard(c,cos(a)*(r+.13),sin(a)*(r+.13),a+PI,l,w)}}
  fill(c,ink+'aa',()=>marks(.044,.27))
  fill(c,'#fff7b8',()=>marks(.027,.24))
  c.restore()
}

function hit(c,e,t,behind,_,id){
  const last=e.type==='ko',grade=last?3:e.power,size=sizes[grade],life=lives[grade]
  if(t>=life)return
  const u=t/life,seed=e.tick%97*5+e.attacker*31
  const aim=e.skill?aimOf(e,id):aims[e.move]||0
  const tone=e.skill?tones[id]:orange
  if(behind){
    glow(c,0,0,.62*size*(1-.5*u),tone+(t<4?'99':'55'))
    c.globalAlpha=1-u*u
    fill(c,tone,()=>rays(c,seed,9+grade*2,aim,u,.78*size,(last?.055:.075)*size))
    if(t<6)fill(c,cream,()=>rays(c,seed,9+grade*2,aim,t/6,.55*size,.05*size))
    if(grade){
      const r=size*(.22+.50*out(u))
      arc(c,cream,0,0,r,r,.030*size*(1-u),aim-1.25,aim+1.25)
      arc(c,tone,0,0,r*1.12,r*1.12,.020*size*(1-u),aim-1.05,aim+1.05)
    }
    if(last){
      fill(c,cream,()=>rays(c,seed+9,16,aim,clamp(t/12),2.3,.028))
      fill(c,tone,()=>sparks(c,seed+5,14,aim,1.0,u,1.25*size,.36*size,.032))
    }
    return
  }
  if(t<3){
    const k=[1,.66,.34][t|0]*size
    glow(c,0,0,.22*k,'#fff1c4cc')
    fill(c,'#ffffff',()=>{for(let i=0;i<6;i++)shard(c,0,0,aim+i*tau/6+(i%2?.12:0),(i%3?.13:.23)*k,.040*k)})
  }
  c.globalAlpha=1-u**3
  const count=[5,8,11,10][grade]
  fill(c,tone,()=>sparks(c,seed,count,aim,.62+.08*grade,u,.86*size,.34*size,.019*size+.004))
  fill(c,cream,()=>sparks(c,seed,count,aim,.62+.08*grade,u,.86*size,.20*size,.010*size+.002))
  if(e.counter)counter(c,t,grade)
  if(e.punish)punish(c,t,grade)
}

// A shield bent around the defender, facing the blow. Nothing gets past it.
function block(c,e,t,behind){
  const life=10+2*e.power,u=t/life
  if(u>=1)return
  const seed=e.tick%97*5,wide=.62+.13*e.power,r=.27+.05*out(u)
  c.globalAlpha=1-u*u
  if(behind){glow(c,.02,0,.34+.07*e.power,blue+'88');return}
  c.save()
  c.translate(r-.03,0);c.scale(1,1.3)
  for(let i=0;i<=e.power;i++){
    const k=r+i*.058+.05*u
    arc(c,ink+'77',0,0,k,k,.045*(1-u)+.008,PI-wide,PI+wide)
    arc(c,blue,0,0,k,k,.031*(1-u)+.004,PI-wide,PI+wide)
    if(!i)arc(c,ice,0,0,k,k,.014*(1-u)+.002,PI-wide*.8,PI+wide*.8)
  }
  c.restore()
  // What is left of the blow runs off to the sides.
  fill(c,ice,()=>{for(const s of [1,-1])sparks(c,seed+s,2+e.power,s*1.95,.42,u,.34+.09*e.power,.13+.03*e.power,.011)})
}

// A just guard is a cut gem that flashes once.
function just(c,e,t,behind){
  const life=17,u=t/life
  if(u>=1)return
  const k=.26+.24*out(t/7)
  c.globalAlpha=1-u*u
  if(behind){
    glow(c,0,0,.62,'#c9f4ffbb')
    arc(c,ice,0,0,.2+.62*out(u),.2+.62*out(u),.022*(1-u))
    return
  }
  c.lineJoin='miter'
  for(const [color,width] of [[ink+'88',.052],['#8fe6ff',.032],['#ffffff',.013]]){
    polygon(c,6,0,0,k*.62,k,PI/6)
    c.strokeStyle=color;c.lineWidth=width*(1-.8*u);c.stroke()
  }
  if(t<5){c.fillStyle='#e9fbff'+['cc','88','55','33','1a'][t|0];c.fill()}
  const glint=1-clamp(t/9)
  fill(c,'#ffffff',()=>{for(let i=0;i<4;i++)shard(c,0,0,i*PI/2,(i%2?.62:.40)*glint,.040*glint)})
  fill(c,'#bdf1ff',()=>{for(let i=0;i<6;i++){
    const a=i*tau/6+.5,r=.22+.36*out(u)
    for(let j=0;j<4;j++)shard(c,cos(a)*r,sin(a)*r,j*PI/2,.06*(1-u),.012*(1-u))
  }})
}

// Turned aside: two hooks spin past each other and the sparks fly back.
function parry(c,e,t,behind,tone){
  const life=16,u=t/life
  if(u>=1)return
  const seed=e.tick%97*5
  c.globalAlpha=1-u*u
  if(behind){glow(c,0,0,.55,tone+'aa');return}
  const turn=2.4*out(u),r=.20+.17*out(u)
  for(const [color,width] of [[ink+'88',.070],[tone,.046],['#ffffff',.017]])
    for(let i=0;i<2;i++)arc(c,color,0,0,r,r*1.12,width*(1-u),turn+i*PI,turn+i*PI+1.9)
  fill(c,cream,()=>sparks(c,seed,8,PI-.55,.75,u,.75,.30,.017))
  if(t<3)fill(c,'#ffffff',()=>{for(let i=0;i<4;i++)shard(c,0,0,.78+i*PI/2,.30-.08*t,.035)})
}
// The same with a shot, where the one who turns it aside counts as the attacker.
function reflect(c,e,t,behind,_,id){c.scale(-1,1);parry(c,e,t,behind,tones[id])}

// Plates of the armour light up where the blow was swallowed.
const plates=[[0,0],[.13,.20],[.13,-.20],[.26,0]]
function armor(c,e,t,behind,tone){
  const life=14,u=t/life
  if(u>=1)return
  if(behind){c.globalAlpha=1-u;glow(c,.1,0,.46,tone+'99');return}
  for(const [i,[x,y]] of plates.entries()){
    if(t<i-1)continue
    polygon(c,6,x,y,.108,.108)
    c.globalAlpha=(1-u*u)*.42;c.fillStyle=tone;c.fill()
    c.globalAlpha=1-u*u
    for(const [color,width] of [[ink+'99',.034],['#ffd9a0',.017]]){c.strokeStyle=color;c.lineWidth=width;c.stroke()}
  }
  // Square chips drop straight down instead of flying on.
  fill(c,'#ffe6c2',()=>{for(let i=0;i<5+e.power*2;i++){
    const x=-.06-.26*noise(i*3+e.tick%50)*out(u),y=.18*(noise(i)-.5)+.22*u-.9*u*u,k=.018*(1-u*.6)
    c.fillRect(x-k,y-k,2*k,2*k)
  }})
}

// Hands close: everything runs inwards and stays quiet.
function grab(c,e,t,behind){
  const life=13,u=t/life
  if(u>=1||behind)return
  c.globalAlpha=1-u*u
  const r=.46-.26*out(t/6)
  fill(c,'#ffe9c6',()=>{for(let i=0;i<8;i++){
    const a=(i+.5)*tau/8
    shard(c,cos(a)*(r+.02),sin(a)*(r+.02),a+PI,.15*(1-.6*u),.020*(1-u))
  }})
  for(const [color,width] of [[ink+'88',.042],['#fff3dc',.021]])
    for(const s of [0,PI])arc(c,color,0,0,r*.92,r*1.25,width*(1-u*.7),s-.85,s+.85)
}

// Both let go at once: a seam opens and throws the same to either side.
function tech(c,e,t,behind){
  const life=16,u=t/life
  if(u>=1)return
  c.globalAlpha=1-u*u
  if(behind){glow(c,0,0,.60,'#a9c4ffaa');return}
  const slit=1-clamp(t/8)
  fill(c,'#ffffff',()=>{for(const a of [PI/2,-PI/2])shard(c,0,0,a,.62*slit+.05,.055*slit)})
  for(const [color,width] of [[ink+'88',.050],['#a9c4ff',.030],['#ffffff',.012]])
    for(const s of [1,-1])arc(c,color,s*(.02+.34*out(u)),0,.13,.34,width*(1-u),s>0?-1.2:PI-1.2,s>0?1.2:PI+1.2)
  fill(c,'#dfe9ff',()=>{for(const a of [0,PI])sparks(c,e.tick%50+a,5,a,.55,u,.66,.24,.014)})
}

// Two shots have met in the air.
function clash(c,e,t,behind,_,id){
  const life=18,u=t/life,seed=e.tick%97*3
  if(u>=1)return
  c.globalAlpha=1-u*u
  if(behind){glow(c,0,0,.9,'#ffffffaa');return}
  const r=.16+.52*out(u)
  arc(c,'#ffffff',0,0,r,r,.05*(1-u));arc(c,tones[id],0,0,r*.8,r*.8,.03*(1-u))
  fill(c,cream,()=>{for(const a of [0,PI])sparks(c,seed+a,7,a,1.1,u,.9,.32,.022)})
}
// What is left of a shot that has run its course, unless it has a picture of its own.
export function vanish(c,color,t,seed){
  const u=t/14
  if(u>=1)return
  c.globalAlpha=.8*(1-u)
  fill(c,color,()=>sparks(c,seed,7,0,PI,u,.34,.16,.014,-.05))
}
// Out of one place and into another.
function warp(c,e,t,behind,_,id){
  const life=20,u=t/life
  if(u>=1)return
  c.globalAlpha=(1-u)*(behind?.8:.9)
  if(behind){glow(c,0,0,.8,ink+'cc',1.2);return}
  fill(c,tones[id],()=>{for(let i=0;i<9;i++){const x=(i/8-.5)*.8;shard(c,x,-.8+noise(i)*.5,PI/2,(1.1+.6*noise(i*3))*(1-u),.022*(1-u))}})
}
// Strength comes back.
function heal(c,e,t,behind){
  const life=30,u=t/life
  if(u>=1)return
  c.globalAlpha=1-u
  if(behind){glow(c,0,0,.8,'#8dff9a77',1.1);return}
  c.fillStyle='#b9ffc0'
  for(let i=0;i<7;i++){
    const x=(noise(i*3)-.5)*.8,y=-.6+noise(i)*.7+u*.8,k=.03+.02*noise(i*5)
    c.fillRect(x-k*.33,y-k,k*.66,k*2);c.fillRect(x-k,y-k*.33,k*2,k*.66)
  }
}
const looks={hit,ko:hit,block,just,parry,armor,grab,tech,clash,reflect,swallow:grab,warp,heal}
const met=new Set(['hit','ko','block','just','parry','armor'])
// The rules clamp a contact to the body, sometimes to the far side of it. The
// picture belongs on the near side, where the limb was stopped. That is behind
// an attacker who has jumped across. The victim slides on, so remember the place
// from the moment the blow landed.
const places=new Map()
export function place(e,state){
  const key=[e.tick,e.type,e.attacker,e.x,e.y].join()
  const known=places.get(key)
  // Whatever is still on the screen counts as new, the oldest goes first.
  if(known){places.delete(key);places.set(key,known);return known}
  const a=state.fighters[e.attacker],d=state.fighters[1-e.attacker]
  const dir=Math.sign(d.x-a.x)||a.face,spot={x:e.x,y:e.y,dir}
  if(e.move!=='toss'&&met.has(e.type)&&state.stop){
    const near=d.x-dir*.17*physique(d.id).depth
    if((e.x-near)*dir>0)spot.x=near
  }
  if(places.size>40)places.delete(places.keys().next().value)
  places.set(key,spot)
  return spot
}

export function impacts(c,state,behind){
  for(const e of state.fx||[]){
    const look=looks[e.type],t=state.tick-e.tick
    if(!look||t<0||e.quiet)continue
    const {x,y,dir}=place(e,state),victim=state.fighters[1-e.attacker],{id}=state.fighters[e.attacker]
    c.save()
    c.translate(x,y);c.scale(dir,1)
    look(c,e,t,behind,tones[victim.id],id)
    c.restore()
  }
}
