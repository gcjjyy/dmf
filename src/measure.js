// What a move is worth, found by playing it: how soon it lands, what it takes, how
// far it carries and who may act first afterwards. The skill guide, the practice
// mode, the tools and the tests take their numbers from here, so none of them can
// say something the match does not do.
import {calm,finish,parse,perform,portion} from './hands.js'
import {stage,strikes,traits} from './arsenal.js'
import {kits,own} from './kits.js'

// Everybody is measured against 피시키드, who takes blows like most do. In a scene
// nobody meets himself, there he has 고인돌, who is hurt as much and whose guard
// lets go as soon.
export const yardstick=1, twin=12
export const partnerOf=id=>id===yardstick?twin:yardstick

const memory=new Map()
// The guards that stop a blow. Somebody who stands and holds back walks out of a short
// one, so whatever can be guarded crouching is tried like that as well.
const stops={low:['low'],mid:['ward','low']}
// It is up a little too early to be a just guard, which would let go sooner, and
// too late for whoever holds back to walk out of reach.
const early=Math.max(...traits.map(({just})=>just))+3

// The steps that lead to a move: a part comes after the move it belongs to.
export function routeTo(id,step){
  const {id:name,skill,force}=parse(id,step)
  if(!skill?.part)return [step]
  const moves=kits[id].moves.filter(m=>m.command!==undefined),seen=new Set()
  let paths=moves.map(m=>[m.id])
  while(paths.length){
    const next=[]
    for(const path of paths){
      const last=own(id,path.at(-1),force)
      const parts=[...last.then.map(({go})=>go),...last.hits.map(hit=>hit.go),last.grab?.go,last.parry?.go,last.hold?.go]
      for(const go of parts){
        if(!go||seen.has(go)||!own(id,go)?.part)continue
        seen.add(go)
        const longer=[...path,go]
        if(go===name)return [longer[0]+':'+force,...longer.slice(1,-1),step]
        next.push(longer)
      }
    }
    paths=next
  }
  return null
}

// One attempt: `hold` is what the other one does with the stick, `does` the steps
// he takes from tick `when`, `foe` who it is.
// The numbers are ticks. `lead` is how much sooner than the other one whoever
// struck may act again, null when somebody fell.
const contacts=new Set(['hit','ko','block','just','parry','armor','grab'])
export const attempt=(id,steps,how)=>finish(trying(id,steps,how))
export function* trying(id,steps,{gap=1,hold=5,foe=yardstick,does=[],at=30,when=at,seat=0,rise}={}){
  // Whoever hammers for a move strikes common blows first. They should not count, so
  // the two meet when the move itself begins.
  const list=[steps].flat(),hammered=parse(id,list[0]).skill?.command==='mash'
  // Those blows would be over for a guard as well, it has to stay up after them.
  const after=!hammered?hold:does.includes('low')?1:does.includes('ward')?4:hold
  const show=perform({me:{id,steps:list,at},foe:{id:foe,hold,steps:does,at:when,after},gap:hammered?stage.apart:gap,rise},seat)
  const {state:s}=show,me=s.fighters[seat],other=s.fighters[1-seat]
  const seen={start:0,first:0,damage:0,chip:0,hits:0,blocks:0,combo:0,lead:null,down:false,length:0,taken:0,far:0}
  let free=[0,0],pressed=0,began=0,ticks=0,still=0,apart=hammered
  while(!show.over){
    const hp=other.hp,frozen=s.stop>0||!!s.flash
    let met=false
    if(++ticks%portion===0)yield
    show.step()
    if(apart&&me.move==='special'){
      const middle=(me.x+other.x)/2,side=Math.sign(other.x-me.x)
      me.x=middle-side*gap/2;other.x=middle+side*gap/2
      apart=false;pressed=s.tick
    }
    if(!apart&&!(hammered&&list.length===1)&&show.at===list.length-1&&show.pressed>pressed){pressed=show.pressed;still=0}
    // While a super move is announced nobody can do anything, that is no delay.
    if(s.flash)still++
    if(!began&&pressed&&(me.move==='special'||strikes[me.move]||me.move==='throw'))began=s.tick
    for(const e of s.fx){
      if(e.tick!==s.tick)continue
      if(e.attacker!==seat){if(e.type==='hit')seen.taken++;continue}
      if(!contacts.has(e.type))continue
      met=true
      seen.first||=ticks
      if(!seen.start&&pressed){seen.start=s.tick-pressed+1-still;seen.far=Math.abs(other.x-me.x)}
      if(e.type==='hit'||e.type==='ko'){seen.hits++;seen.damage+=e.amount;seen.combo=Math.max(seen.combo,e.combo)}
      if(e.type==='block'||e.type==='just'){seen.blocks++;seen.chip+=Math.max(0,hp-other.hp)}
    }
    if(['air','down'].includes(other.move))seen.down=true
    if(began&&!seen.length&&s.tick>began&&calm(me))seen.length=s.tick-began
    // The count begins anew with each contact. While it holds them still nobody can act,
    // not even whoever has thrown something and is free again.
    if(met)free=[0,0]
    else if(!frozen)for(const [k,f] of [me,other].entries())if(calm(f)){free[k]||=s.tick}else free[k]=0
  }
  if((seen.hits||seen.blocks)&&!seen.down&&free[0]&&free[1])seen.lead=free[1]-free[0]
  return seen
}
export const levelOf=(id,step)=>{
  const {skill,blow}=parse(id,step)
  if(blow)return blow.level
  if(!skill)return 'throw'
  return skill.grab?'throw':(skill.hits[0]||skill.shots[0])?.level||'mid'
}
// What a move does to somebody who only stands there, and to somebody who guards.
// The arms of the shortest do not get as far as those of the others, for them the
// two stand closer. What passes over whoever is near is tried from further away.
export function* weighing(id,step,gap=1){
  const key=['worth',id,step,gap].join()
  if(memory.has(key))return memory.get(key)
  const route=routeTo(id,step),{skill}=parse(id,step),able=!skill||skill.hits.length||skill.shots.length||skill.grab
  let found=null
  for(const near of route?[gap,gap*.85,...able&&gap===1?[1.35,1.75,2.3,3]:[]]:[]){
    const open=yield* trying(id,route,{gap:near})
    if(!open.hits){found||={open,shut:open};continue}
    let shut
    for(const guard of stops[levelOf(id,step)]||['ward']){
      shut=yield* trying(id,route,{gap:near,does:[guard],when:Math.max(0,open.first-early)})
      // Struck is not guarded: something slow may go along with him until he lets go.
      if(shut.blocks&&!shut.hits)break
    }
    if(!found?.open.hits||shut.hits||shut.blocks)found={open,shut}
    if(shut.hits||shut.blocks)break
  }
  memory.set(key,found)
  return found
}
export const worth=(id,step,gap)=>finish(weighing(id,step,gap))
// The largest distance at which it still lands on somebody who stands still.
export function* reaching(id,step){
  const key=['reach',id,step].join()
  if(memory.has(key))return memory.get(key)
  const route=routeTo(id,step)
  let near=0,far=stage.apart-.05
  for(const gap of route?[.8,1,1.3,1.7,2.2,3]:[]){
    if((yield* trying(id,route,{gap})).hits){near=gap;break}
  }
  if(near&&(yield* trying(id,route,{gap:far})).hits)near=stage.apart
  else while(near&&far-near>.03){
    const middle=(near+far)/2
    if((yield* trying(id,route,{gap:middle})).hits)near=middle
    else far=middle
  }
  memory.set(key,near)
  return near
}
export const reach=(id,step)=>finish(reaching(id,step))
