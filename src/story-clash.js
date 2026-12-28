// The seconds before a bout, played by the rules of the fight itself: the rival
// strikes first and is blocked, the two face each other while they speak, then
// both rush in and meet in the middle. The real match starts afresh after that.
import {bits,createMatch,stepMatch} from './combat.js'
import {gapOf} from './contact.js'
import {movesOf} from './kits.js'
import {strokes} from './repertoire.js'

// What everybody opens with, and from how far away.
export const openers=[null,
  ['beep',1.4],['charge',1.4],['encore',.6],['wedge',1.4],['softly',.6],['chalice',1],
  ['roll',1.4],['bolt',1.4],['belly',.6],['points',1],['reach',1.4],['split',1]]
const patience=150

export function standoff(hero,rival){
  const match=createMatch(hero,rival),[me,foe]=match.fighters,[id,gap]=openers[rival]
  const skill=movesOf(rival).find(move=>move.id===id)
  const keys=[...Array(24).fill(0),...strokes(skill,-1,{force:1})]
  let phase='strike',time=0,quiet=0,blows=0,since=0
  // Air between the two bodies, in metres.
  const between=()=>foe.x-me.x-gapOf(me,foe)
  match.phase='fight'
  me.x=-gap/2-.35;foe.x=gap/2+.35
  return {
    match,
    get phase(){return phase},
    get blocked(){return blows},
    // The sparks of the first blow have settled. Now they can speak.
    get ready(){return phase==='hold'||since>26},
    // Whoever does not wait for the attack goes straight to the rush.
    rush(){if(phase!=='clash'&&phase!=='met'){phase='clash';time=0}},
    step(){
      if(phase==='met')return
      let mine=0,theirs=0
      const still=[me,foe].every(f=>f.move==='idle'||f.move==='walk'||f.move==='guard')&&!match.shots.length
      if(phase==='strike'){
        theirs=keys[time]||0
        // Guard only once the blow is on its way, or he would walk off.
        if(foe.move==='special'||match.shots.length)mine=bits.left
        quiet=time>keys.length&&still?quiet+1:0
        if(quiet>8||time>260)phase='hold'
      }else if(phase==='hold'){
        // They draw apart without turning their backs, to have a run at it.
        if(between()<1.5){mine=bits.left;theirs=bits.right}
      }else if(phase==='clash'){
        if(still||time>patience){
          const near=between()<.42
          mine=near?bits.hook:bits.right;theirs=near?bits.hook:bits.left
        }
      }
      stepMatch(match,[mine,theirs])
      time++
      if(blows)since++
      // Nobody is hurt yet and the clock does not run.
      me.hp=foe.hp=100
      match.remaining=3600
      const fresh=match.fx.filter(e=>e.tick===match.tick)
      if(phase==='strike'&&fresh.some(e=>e.type==='block'))blows++
      if(phase==='clash'&&(fresh.some(e=>e.type==='hit')||time>patience*2))phase='met'
    }
  }
}
