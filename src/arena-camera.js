// Framing. Where the camera wants to be follows from the match and from what
// is being drawn. Only the spring that takes it there has a memory.
import * as T from 'three'
import { hop, traits } from './arsenal.js'
import { combatPose } from './combat.js'
import { fighter } from './fighter.js'
import { clamp, smooth } from './arena-paint.js'
import { groundY, limit } from './arena-roof.js'

// Metres from the lower to the upper edge of the picture when nobody forces
// the camera back. A fighter fills half of it.
const close=3.5
// The picture may slide down this far, or feet leave it at the bottom.
export const rise=72
const ceiling=2

// The highest point of a jump, hair and hat included. Measured on the figure
// itself the first time somebody is in a match.
const peaks=new Map()
let scene,rig
function peak(id){
  if(!peaks.has(id)){
    if(!scene){scene=new T.Group();rig=fighter(scene,id)}
    rig(combatPose({id,move:'jump',frame:29}),null,{character:id})
    scene.updateMatrixWorld(true)
    let top=0
    scene.traverseVisible(o=>{if(o.geometry?.attributes.color)top=Math.max(top,new T.Box3().setFromObject(o).max.y)})
    peaks.set(id,top+hop.height*traits[id].leap)
  }
  return peaks.get(id)
}

// How far a figure reaches from its place to the edge of the picture. Whoever
// falls or lies there takes more room behind him.
const long=new Set(['air','down','rise','ko','held'])
const room=f=>long.has(f.move)?1.38:1.015
function span({fighters:[a,b]}){
  const [p,q]=a.x<b.x?[a,b]:[b,a]
  return [p.x-room(p),q.x+room(q)]
}

// How many metres have to fit between the edges.
export function framing(state,aspect){
  const [left,right]=span(state)
  let height=Math.max(close,(right-left)/aspect)
  // Look ahead: the camera has the way up to get there, not just the apex.
  for(const f of state.fighters)if(f.leap&&f.leap<hop.last)height=Math.max(height,peak(f.id)*540/(groundY+rise-ceiling))
  return height
}

// In the middle between the two, unless that would cut somebody off. The camera
// stops soon after a wall, so that it comes into view for whoever is cornered
// and nobody sees much of what lies behind. `cover` is the share of the width at
// either side where the pad lies on the picture: there it goes on until the wall
// stands beside the pad, or the cornered one would hide behind it.
export function center(state,aspect,height,cover=[0,0]){
  const [a,b]=state.fighters,[left,right]=span(state),half=aspect*height/2,verge=limit+.45
  const x=right-left>2*half?(left+right)/2:clamp((a.x+b.x)/2,right-half,left+half)
  const [low,high]=cover.map(share=>half*(1-2*share))
  return clamp(x,Math.min(0,Math.min(-verge,left)+low),Math.max(0,Math.max(verge,right)-high))
}

// Look up at a jump instead of backing away from it. Nothing moves until the
// highest hand or head comes close to the upper edge.
export function lookUp(top,unit){
  const need=top*unit-groundY+ceiling,soft=40
  return Math.min(rise,need<=-soft?0:need<soft?(need+soft)**2/(4*soft):need)
}

// Pixels of a 540 pixel high picture, by the weight of the blow.
const jolts={hit:[1.5,3.5,6],block:[.8,1.5,2.5],armor:[1.5,2.5,3.5],just:[1.5,1.5,1.5],parry:[2,2,2],tech:[1.5,1.5,1.5],ko:[9,9,9]}
const landing=[0,2.2,3.2], settle=9
export function shake(state){
  let x=0,y=0
  // Whoever still trembles from an earlier blow does not do so twice as hard.
  const latest=state.fx?.findLast(e=>jolts[e.type]&&e.tick<=state.tick)?.tick
  for(const e of state.fx||[]){
    const age=state.tick-e.tick
    if(age<0)continue
    if(e.type==='thud'&&age<settle){
      y+=landing[e.power]*(1-age/settle)*Math.cos(age*2.1)
      continue
    }
    // As long as the blow holds them. A second blow has its own.
    const force=jolts[e.type]?.[e.power]
    if(!force||!state.stop||e.tick<latest)continue
    const left=state.stop/(state.stop+age)
    x+=force*left*Math.cos(age*2.4)*state.fighters[e.attacker].face
    y+=force*left*.55*Math.sin(age*2.9)
  }
  return [x,y]
}

// After the last blow of a round the camera creeps in on the two.
export function pushIn(state,aspect){
  if(state.phase!=='round'&&state.phase!=='over'||!state.fighters.some(f=>!f.hp))return 1
  const since=state.phase==='over'?200:200-state.timer+(state.stop?22-state.stop:22)
  return 1-.15*smooth(since/120)*clamp((aspect-.8)/.7)
}
