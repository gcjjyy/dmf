// Whatever a move shows is painted when it is needed for the first time, see
// picture() in arena-paint.js. For a super move that takes a phone longer than an
// image may last, and right when everybody looks. So the fighters go through their
// moves once beforehand, on a canvas nobody sees and a moment at a time.
import { combatPose } from './contact.js'
import { groundY } from './arena-roof.js'
import { typeset } from './arena-brushes.js'
import { impacts } from './arena-impacts.js'
import { moves, shots } from './arena-moves.js'
import { theatre } from './arena-super.js'
import { perform } from './hands.js'
import { movesOf } from './kits.js'
import { wordsOf } from './kits/shows.js'

// Ticks between two moments that are painted, and between two breaks while nothing is.
const every=6, breath=50
const share=.1, unit=152

function* play(id,{id:move,keys,super:last},width){
  const canvas=document.createElement('canvas'),stage=theatre()
  canvas.width=Math.ceil(width*share);canvas.height=540*share
  const c=canvas.getContext('2d'),view={width,mid:0,unit,calm:false}
  c.setTransform(share,0,0,share,canvas.width/2,0)
  const metres=run=>{c.save();c.translate(0,groundY);c.scale(unit,-unit);run();c.restore()}
  const show=perform({me:{id,steps:[move+(keys.length>2&&!last?':2':'')],at:1,after:20},foe:{id:id===1?2:1},gap:last?.95:1.2})
  for(let n=0;!show.settled;n++){
    const s=show.step(),busy=s.shots.length||s.fighters[0].move==='special'
    stage.look(s,false)
    if(n%(busy?every:breath))continue
    if(busy){
      const poses=s.fighters.map((f,i)=>combatPose(f,s.fighters[1-i]))
      stage.backdrop(c,s,view)
      metres(()=>stage.aura(c,s,false))
      for(const behind of [true,false])for(const paint of [()=>moves(c,s,poses,behind,false),()=>shots(c,s,behind,false),()=>impacts(c,s,behind)])metres(paint)
      stage.front(c,s,view,()=>null)
    }
    yield
  }
}

// Call it with the fighters who are about to meet, and with the width of the picture,
// as long as it returns true. While it waits for letters it returns null, and false when
// there is nothing left to do. The super moves come first, they are the ones that count.
export function rehearsal(){
  const known=new Set(),spelled=new Map()
  let name,work
  return (ids,width)=>{
    const [next]=[...new Set(ids)].flatMap(id=>movesOf(id).map(move=>({id,move,name:id+move.id})))
      .filter(({name})=>!known.has(name)).sort((a,b)=>b.move.super-a.move.super)
    if(!next)return false
    // Words can only be painted when the page has their letters.
    if(!spelled.has(next.id)){
      const asking=typeset(wordsOf(next.id))
      spelled.set(next.id,!asking)
      asking?.then(()=>spelled.set(next.id,true))
    }
    if(!spelled.get(next.id))return null
    if(next.name!==name){name=next.name;work=play(next.id,next.move,width)}
    try{if(!work.next().done)return true}catch(error){console.warn('rehearsal',error)}
    known.add(name)
    return true
  }
}
