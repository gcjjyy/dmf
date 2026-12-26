// Pictures for the moves of the twelve and for what they send across the stage.
// How each of them looks is in kits/NN-name-show.js. Here is what they all share:
// where a fighter stands, when a blow is out, how far it reaches. Whatever looks
// as if it hurt is on screen for exactly the frames in which it does.
//
// Painters work in metres, x the way the fighter looks and y up. The origin is the
// place between his feet and rises with him, `floor` is where the floor is then.
// For a shot the origin is its own middle and x the way it flies. They are called twice per image, first for what lies behind the
// two fighters and then for what lies in front, and get one object:
//
// c        the canvas
// t        frame of the clip, not always a whole number
// f, foe   both fighters, `skill` the move as in kits.js, `force` 0 to 2
// state    the whole match, `tick` its clock, `calm` true for whoever has asked
//          the system for less motion: no flashes then, no flicker
// color    the colour of the fighter
// behind   true for the first of the two calls
// k(n)     1 while blow n can strike, and three frames of fading after it
// edge(n)  how far blow n reaches, or the skin of whoever stopped it
// high(n)  the height at which it strikes
// at(name) [x, y] of 'leftHand', 'rightHand', 'leftFoot', 'rightFoot', 'head',
//          'chest' or 'hip' as drawn in this image
// gone(at) ticks since a frame of this move, for what stays behind after it
// text(..) letters: text, x, y, size, options, see write() in arena-brushes.js
//
// A painter of a shot gets `e`, the shot, `shot`, its data, `age` in ticks and
// `on`, false while it only waits. One of `gone` paints what is left of it, for up to
// half a second: `e` is the shot as it was then, `t` the ticks since, `broken` tells
// whether something took its last hit or its time was over, and `eaten` whether somebody
// has swallowed it.
import { limbBox } from './contact.js'
import { physique } from './physique.js'
import { own, skillOf } from './kits.js'
import { dataOf } from './shots.js'
import { shows } from './kits/shows.js'
import { arc, bow, clamp, fade, fill, gather, glow, noise, pale, rush, shard, tau, wind, write } from './arena-brushes.js'
import { tones, vanish } from './arena-impacts.js'

const {cos,sin,PI}=Math
const lasting=3
// 1 while a blow is out. It is gone three frames after.
const live=(t,at,to)=>t<at?0:t<to+1?1:clamp(1-(t-to)/lasting)

// Where the limb of a blow is at a frame, seen from the fighter.
function reached(f,foe,hit,frame){
  if(hit.box)return {x:hit.box[1],y:(hit.box[2]+hit.box[3])/2}
  let far=null
  for(const limb of [hit.limb].flat()){
    const b=limbBox({...f,frame:Math.round(clamp(frame,hit.at,hit.to))},foe,limb)
    if(!far||b.x+b.w/2>far.x)far={x:b.x+b.w/2,y:b.y}
  }
  return far
}

// What a move looks like as long as nobody has painted it: a bow of air in front of
// every limb that strikes, a wave for everything that is more than a limb.
function plain({c,skill,color,behind,k,edge,high,t}){
  if(!behind)return
  skill.hits.forEach((hit,n)=>{
    if(hit.held||!k(n))return
    const x=edge(n),y=high(n),big=.18+.05*hit.power
    if(hit.box){
      const [near,,low,top]=hit.box
      bow(c,color,x,(low+top)/2,(top-low)/2,.22,k(n))
      wind(c,pale,x,(low+top)/2,(top-low)/2,Math.min(.5,x-near),n*7,k(n))
    }else{
      bow(c,color,x,y,big,.10+.03*hit.power,k(n))
      wind(c,pale,x,y,big*.7,.24,n*7+(t|0),k(n))
    }
  })
}
function orb({c,shot,color,behind,age,on,e}){
  const [w,h]=shot.size,r=Math.max(w,h)/2*(on?1:.6)
  if(behind){c.globalAlpha=.8;glow(c,0,0,r*2.2,color+'99');return}
  c.globalAlpha=1
  arc(c,color,0,0,r*.8,r*.8,r*.4)
  c.globalAlpha=.9
  glow(c,0,0,r*.9,'#ffffff')
  fill(c,pale,()=>{for(let i=0;i<5;i++){const a=age*.3+i*tau/5;shard(c,cos(a)*r*.5,sin(a)*r*.5,a,r*.8,r*.10)}})
  if(e.vx)fill(c,color,()=>{for(let i=0;i<4;i++)shard(c,-r*.7,(i/3-.5)*r*1.2,PI,r*(1.4+noise(i+(age|0))),r*.12)})
}

// The points of a figure as it is drawn, seen from the place of the fighter.
const joints=(p,q)=>({
  leftHand:p.leftHand,rightHand:p.rightHand,leftFoot:p.leftFoot,rightFoot:p.rightFoot,hip:p.hip,
  chest:[p.hip[0]-Math.sin(p.body[2])*.42*q.spine*cos(p.body[1]),p.hip[1]+Math.cos(p.body[2])*.42*q.spine],
  head:[p.hip[0]-Math.sin(p.body[2])*.80*q.spine*cos(p.body[1]),p.hip[1]+Math.cos(p.body[2])*.80*q.spine+.06*q.head]
})

export function moves(c,state,poses,behind,calm=false){
  state.fighters.forEach((f,i)=>{
    const skill=skillOf(f)
    if(!skill)return
    const foe=state.fighters[1-i],color=tones[f.id],t=f.frame,pose=poses[i],q=physique(f.id)
    // From the hit on, whatever stopped the blow is where it ends.
    const event=state.fx?.findLast(e=>e.attacker===i&&e.skill===skill.id&&(e.type==='hit'||e.type==='ko'||e.type==='block'||e.type==='just'))
    const met=n=>f.touch>=skill.hits[n].at&&f.touch<=skill.hits[n].to+lasting
    const k=n=>{
      const hit=skill.hits[n]
      if(!hit)return 0
      const on=live(t,hit.at,hit.to)
      return met(n)&&event&&!hit.held?on*clamp(1-(state.tick-event.tick-1)/6):on
    }
    const spot=n=>reached(f,foe,skill.hits[n],t)
    const edge=n=>{
      const {x}=spot(n),half=.17*physique(foe.id).depth
      return met(n)?clamp((foe.x-f.x)*f.face-half,.2,x):x
    }
    let places
    const at=name=>{
      places||=joints(pose,q)
      const [x,y]=places[name]
      return [x,y]
    }
    const d={c,t,f,foe,floor:-(f.lift||0),skill,force:f.force,state,tick:state.tick,color,behind,calm,k,edge,high:n=>spot(n).y,at,
      gone:frame=>t-frame,text:(string,x,y,size,options)=>write(c,string,x,y,size,{face:f.face,...options})}
    c.save()
    c.translate(f.x,f.lift||0);c.scale(f.face,1)
    const paint=shows[f.id]?.moves?.[skill.id]
    if(behind&&!paint){
      if(!skill.part&&skill.kind!=='normal')gather(c,color,.05,.8,t,fade(t,1,5,14))
      const way=skill.travel.reduce((k,[start,end,dx])=>dx>.3?Math.max(k,fade(t,start-1,start+3,end+4)):k,0)
      rush(c,color,way)
    }
    ;(paint||plain)(d)
    c.restore()
    c.globalAlpha=1
  })
}

export function shots(c,state,behind,calm=false){
  const draw=(e,paint,more)=>{
    const shot=dataOf(e),way=e.dir*(Math.sign(e.vx)||1)
    c.save()
    c.translate(e.x,e.y);c.scale(way,1)
    paint({c,e,shot,skill:own(e.id,e.skill,e.force),force:e.force,f:state.fighters[e.seat],foe:state.fighters[1-e.seat],state,tick:state.tick,
      age:e.age,on:e.age>shot.wait,floor:-e.y,color:tones[e.id],behind,calm,
      text:(string,x,y,size,options)=>write(c,string,x,y,size,{face:way,...options}),...more})
    c.restore()
    c.globalAlpha=1
  }
  for(const {type,tick,shot:e} of state.fx||[]){
    const t=state.tick-tick
    if(type!=='fade'||t<0)continue
    draw(e,shows[e.id]?.gone?.[e.skill]||(d=>behind||d.eaten||vanish(c,d.color,t,tick%97)),{t,broken:e.hits<1,eaten:!!e.eaten})
  }
  for(const e of state.shots||[])draw(e,shows[e.id]?.shots?.[e.skill]||orb)
}
