// Which moment of the match is to be drawn, and whether it has been already.
import { stepMatch } from './combat.js'
import { mix } from './ease.js'
import { clamp } from './arena-paint.js'

// The last blow plays at a third of the speed, but the match moves on only
// every third tick. Ask the match what comes next and show the way there.
export function unfold(state){
  const k=(3-state.slow%3)%3/3
  if(!k||state.phase!=='round'||state.stop)return state
  const next=structuredClone(state)
  while(next.slow%3)stepMatch(next,[0,0])
  const fighters=state.fighters.map((f,i)=>{
    const g=next.fighters[i],on=g.move===f.move&&g.serial===f.serial&&g.frame>f.frame
    return {...f,x:mix(f.x,g.x,k),lift:mix(f.lift,g.lift,k),rise:mix(f.rise,g.rise,k),frame:on?mix(f.frame,g.frame,k):f.frame}
  })
  return {...state,fighters}
}

// Rounds do not cut from one picture to the next: 1 is black.
const quarter=15
export function curtain({phase,timer,fighters}){
  if(phase==='intro')return clamp((timer-120+quarter)/quarter)
  return phase==='round'&&!fighters.some(f=>f.wins>=2)?clamp(1-timer/quarter):0
}

// Tells whether a state differs from the one before. Every name and value is
// compared, so two states can only be taken for the same if they are.
export function watcher(){
  const seen=[],open={},close={}
  let n,fresh
  const put=v=>{if(seen[n]!==v){seen[n]=v;fresh=true}n++}
  function visit(v){
    if(v===null||typeof v!=='object')return put(v)
    put(open)
    for(const key in v){put(key);visit(v[key])}
    put(close)
  }
  return state=>{
    n=0;fresh=false
    visit(state)
    return fresh
  }
}
