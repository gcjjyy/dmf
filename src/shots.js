// Whatever leaves the hands: bolts, stones, bubbles, pillars and traps. They live
// in the match next to the fighters and go on when whoever sent them does
// something else.
//
// One entry of `shots` in a move, see kits.js. Metres and ticks.
// at        the frame it leaves in
// x, y      where it begins, ahead of the fighter and above the floor. `from` is
//           'foe' for something that comes up where the other one stands
// vx, vy    metres per tick, `ay` changes vy every tick, `ax` vx. It stays in its
//           place for the first `delay` ticks
// size      [width, height] of what can touch and be touched
// wave      [metres, ticks] up and down on the way
// bounce    the share of its speed that is left after the floor. Without it a shot
//           ends there, with `rest` it stays where it falls
// wait      ticks before it can hurt, `life` ticks until it is gone
// back      after so many ticks it turns round
// hits      times it can strike, `every` ticks apart
// limit     how many of this move may be on the stage. It cannot begin again as long
//           as they are there. A part of a move can, and the oldest of them goes
// clash     false for something no other shot can stop
// wall      something that stands in the way of the other one and of his shots. It
//           hurts only for the first `bite` ticks, then `hits` blows or shots break it
// later     never sent by the move itself. It is what `drive`, see kits.js, makes of
//           another one that already lies on the stage
// frail     gone when whoever sent it is struck
// pull      metres per tick the body is drawn towards the sender
// damage, level, stun, block, push, shove, fell, power, spot, stop   as in a blow
import { own } from './kits.js'
import { fixed, gapOf, struckIn } from './contact.js'
import { stage } from './arsenal.js'

export const dataOf=e=>own(e.id,e.skill,e.force).shots[e.k]
const mine=(s,seat,skill)=>s.shots.filter(e=>e.seat===seat&&e.id===skill.fighter&&e.skill===skill.id)
export const crowded=(s,seat,skill)=>skill.shots.length>0&&
  mine(s,seat,skill).length>=skill.shots[0].limit*skill.shots.filter(shot=>shot.at===skill.shots[0].at).length

// `foe` is the other one as he was when this tick began, see exchange(). Returns what
// has left.
export function launch(s,seat,skill,shot,foe=s.fighters[1-seat]){
  const f=s.fighters[seat]
  const x=shot.from==='foe'?foe.x+f.face*shot.x:f.x+f.face*shot.x
  const same=mine(s,seat,skill).filter(e=>e.k===shot.index),gain=(skill.hold?.gain||0)*f.wait
  if(same.length>=shot.limit)same[0].hits=0
  s.made++
  const e={n:s.made,seat,id:f.id,skill:skill.id,force:skill.force,k:shot.index,
    x:fixed(Math.max(-stage.wall-.4,Math.min(stage.wall+.4,x))),y:fixed(shot.y+(shot.from==='foe'?0:f.lift)),
    o:fixed(shot.y+(shot.from==='foe'?0:f.lift)),dir:f.face,vx:shot.vx,vy:shot.vy,age:0,hits:shot.hits,rest:0,
    ...gain&&{gain:fixed(gain)}}
  s.shots=[...s.shots,e]
  return e
}

function fly(e,shot){
  e.age++
  if(e.rest)e.rest--
  if(e.age<=(shot.delay||0))return
  if(shot.back&&e.age===shot.back)e.vx=-e.vx
  e.vx=fixed(e.vx+(shot.ax||0))
  e.vy=fixed(e.vy+shot.ay)
  e.x=fixed(e.x+e.dir*e.vx)
  if(shot.wave)e.y=fixed(e.o+shot.wave[0]*Math.sin(2*Math.PI*e.age/shot.wave[1]))
  else e.y=fixed(e.y+e.vy)
  const floor=shot.size[1]/2
  if(!shot.ay||e.y>floor||e.vy>0)return
  e.y=floor
  if(shot.bounce)e.vy=-e.vy*shot.bounce>.012?fixed(-e.vy*shot.bounce):0
  else if(shot.rest)e.vx=e.vy=0
  else e.age=shot.life
}
const box=(e,shot)=>[e.x-shot.size[0]/2,e.x+shot.size[0]/2,e.y-shot.size[1]/2,e.y+shot.size[1]/2]
const live=(e,shot)=>e.age>shot.wait&&!e.rest&&e.hits>0&&!(shot.wall&&e.age>shot.wait+shot.bite)
// Whatever could still hurt. A wall that only stands there does not, nor does what will
// not have caught its breath before its time is over.
export const dangerous=e=>{const shot=dataOf(e);return e.hits>0&&e.rest<shot.life-e.age&&!(shot.wall&&e.age>shot.wait+shot.bite)}
// Where a shot meets a body, seen from the shot.
export function meets(e,d,sender){
  const shot=dataOf(e)
  if(!live(e,shot))return null
  const [w,h]=shot.size
  return struckIn({id:sender.id,x:e.x,face:e.dir,lift:0},d,[-w/2,w/2,e.y-h/2,e.y+h/2],shot.level)
}

// Will it find somebody within so many ticks who goes `step` metres in each of them?
export function arrives(e,d,sender,step,ticks){
  const shot=dataOf(e),later={...e},body={...d,move:'idle'}
  for(;ticks>0;ticks--){
    fly(later,shot)
    body.x+=step
    if(meets(later,body,sender))return true
  }
  return false
}

// Where somebody may be who was at `was` a tick ago: between the walls of the stage,
// and on his side of what the other one has put up, unless he passes above it. If it
// comes up around him it moves him out of itself. Whoever has left his place without a
// step is there already.
const passing=new Set(['held','air','down','ko'])
export function bounds(s,f,was){
  let low=-stage.wall,high=stage.wall
  const from=Math.abs(f.x-was)>.5?f.x:was
  for(const e of s.shots){
    const shot=dataOf(e),off=from-e.x,[w,h]=shot.size
    if(!shot.wall||s.fighters[e.seat]===f||e.age<=shot.wait||e.hits<1||f.lift>e.y+h/2-.25||passing.has(f.move))continue
    const edge=Math.min((w+gapOf(f,f))/2,Math.abs(off)+.06)
    if((Math.sign(off)||-e.dir)<0)high=Math.min(high,e.x-edge)
    else low=Math.max(low,e.x+edge)
  }
  return [Math.min(low,stage.wall),Math.max(high,-stage.wall)]
}
// Blows break them. `reach` is the box of the limb that strikes, `serial` keeps one
// blow from counting twice.
export function batter(s,seat,reach,serial,tell){
  for(const e of s.shots){
    const shot=dataOf(e)
    if(e.seat===seat||!shot.wall||e.age<=shot.wait||e.hits<1||e.struck===serial)continue
    const [a,b,c,d]=box(e,shot)
    if(reach[0]>b||reach[1]<a||reach[2]>d||reach[3]<c)continue
    e.struck=serial
    e.hits--
    tell('clash',Math.min(b,Math.max(a,(reach[0]+reach[1])/2)),(reach[2]+reach[3])/2,e)
  }
}

// One tick for everything in flight. `tell` reports what became of it.
export function drift(s,tell){
  for(const e of s.shots)fly(e,dataOf(e))
  // Two shots that meet take a hit from each other.
  for(const e of s.shots)for(const o of s.shots){
    if(e.seat!==0||o.seat!==1||e.hits<1||o.hits<1)continue
    const p=dataOf(e),q=dataOf(o)
    if(p.clash===false||q.clash===false||e.age<=p.wait||o.age<=q.wait)continue
    const [a,b,c,d]=box(e,p),[i,j,k,l]=box(o,q)
    if(a>j||b<i||c>l||d<k)continue
    e.hits--;o.hits--
    e.rest=o.rest=6
    tell('clash',(Math.max(a,i)+Math.min(b,j))/2,(Math.max(c,k)+Math.min(d,l))/2,e)
  }
  sweep(s,tell)
}
export function sweep(s,tell){
  if(!s.shots.length)return
  s.shots=s.shots.filter(e=>{
    const shot=dataOf(e)
    if(e.hits>0&&e.age<shot.life&&Math.abs(e.x)<stage.wall+1.2)return true
    if(Math.abs(e.x)<stage.wall+1.2)tell('fade',e.x,e.y,e)
    return false
  })
}
