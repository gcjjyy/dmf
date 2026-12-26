// What the two pages with a single model can play: the nine motions everybody has,
// then what is the fighter's own, in the order of his list.
import {movesFor,pose} from './motion.js'
import {movesOf} from './kits.js'
import {spoken} from './spelling.js'

const order={super:0,special:1,normal:2}
const ownOf=id=>id?[...movesOf(id)].sort((a,b)=>order[a.kind]-order[b.kind]):[]
const at=(move,id)=>{
  const list=ownOf(id)
  return list[move.own%list.length]
}
export function showcase(id){
  return [...movesFor(id),...ownOf(id).map((skill,own)=>{
    const {id,name,frames,hits:[hit]}=skill,seen=typeof hit?.limb==='string'
    return {id,own,name,frames,command:spoken(skill),limb:seen?hit.limb:null,active:seen?[hit.at,Math.min(frames,hit.to)]:null}
  })]
}
// Side by side everybody shows the move at the same place of his own list.
export const posed=(move,frame,id)=>{
  if(move.own===undefined)return pose(move.id,frame,id)
  const skill=at(move,id)
  return pose('special',Math.min(frame,skill.frames),id,skill.pose)
}
export const titleOf=(move,id)=>move.own===undefined?'':at(move,id).name
