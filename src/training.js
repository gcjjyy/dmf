// A practice match: the drill of the engine, a partner who keeps doing one thing,
// and a record of what worked. The buttons and lists are in training-panel.js.
import {grabRange,stepMatch,wall} from './combat.js'
import {clips,gauge,stage,strikes,traits} from './arsenal.js'
import {bits,directions,heading,maskOfWay,numpad} from './commands.js'
import {cpuInput} from './cpu.js'
import {guide,nameOf} from './guide.js'
import {calm,drill,player} from './hands.js'
import {movesOf,own,skillOf} from './kits.js'
import {landed as striking} from './lessons.js'
import {reach} from './measure.js'
import {crowded} from './shots.js'

export const partners=[
  ['still','가만히'],['duck','앉기'],['jump','뛰어들기'],
  ['guard','서서 막기'],['low','앉아 막기'],['cpu','CPU'],
  ['jab','잽'],['throw','잡기'],['skill','기술']
]
// Where the two stand after a restart: as in a match, or the partner in a corner.
export const places=[['left','왼쪽 구석'],['middle','가운데'],['right','오른쪽 구석']]
const near=1.2, spots={left:[near-wall,-wall],middle:[-stage.home,stage.home],right:[wall-near,wall]}

const helpless=f=>['hurt','air','down','rise','held'].includes(f.move)
const pause=45
// Walk up, or back where a jump needs `room`, attack, take a breath, again. `may`
// tells whether the attack can come out at all.
function* attack(s,steps,reach,{room=0,may=()=>true}={}){
  const [foe,me]=s.fighters
  const way=()=>{
    const gap=Math.abs(foe.x-me.x)
    return gap>reach?6:gap<room&&Math.abs(me.x)<wall?4:5
  }
  for(let turn=0;;turn++){
    let rest=pause
    while(rest||way()!==5||helpless(foe)||!calm(me)||!may()){
      if(rest&&calm(me))rest--
      yield calm(me)&&!helpless(foe)?maskOfWay(way(),me.face):0
    }
    const side=player(s,1,{steps:[steps[turn%steps.length]]})
    // Struck in the middle of it he starts anew.
    while(!side.done&&!helpless(me))yield side.next()
  }
}
// Whoever only guards holds back while something is coming, and stands otherwise.
const menacing=(s,f)=>!!strikes[f.move]||f.move==='special'||s.shots.some(e=>s.fighters[e.seat]===f&&e.hits>0)
function* behave(s,kind,skill){
  const [foe,me]=s.fighters,{id}=me,close=grabRange({id},{id:foe.id})-.06
  // From where a match begins the kick comes down in front of the other one.
  if(kind==='jump')yield* attack(s,['airkick'],(stage.home*2+.3)*traits[id].leap,{room:stage.home*2*traits[id].leap})
  if(kind==='jab')yield* attack(s,['jab'],Math.max(close,reach(id,'jab')*.85))
  if(kind==='throw')yield* attack(s,['throw'],close)
  // Light, medium and heavy in turn.
  const move=kind==='skill'&&own(id,skill)
  if(move){
    const steps=move.keys.length>2?[0,1,2].map(force=>skill+':'+force):[skill]
    yield* attack(s,steps,Math.min(3.2,Math.max(close,reach(id,steps[0])*.8)),{may:()=>!crowded(s,1,move)})
  }
  while(true)yield kind==='cpu'?cpuInput(s):kind==='duck'?bits.down:kind==='low'?maskOfWay(1,me.face):
    kind==='guard'&&(menacing(s,foe)||me.stun)?maskOfWay(4,me.face):0
}

// Who may act first when both let go of the buttons now, and by how many ticks.
// Played out on a copy, so it holds for every move and every body, and a few ticks at a
// time, or a phone would stand still at every blow.
const contact=new Set(['hit','ko','block','just','parry','armor','tech']), portion=12
function* weigh(s){
  const copy=structuredClone(s),free=[0,0]
  for(let i=1;i<400&&!(free[0]&&free[1]);i++){
    if(i%portion===0)yield
    const aloft=copy.fighters.map(f=>f.leap>0),frozen=copy.stop>0||!!copy.flash
    stepMatch(copy,[0,0])
    if(copy.fx.some(e=>e.tick===copy.tick&&contact.has(e.type)))free.fill(0)
    // A landing ends one tick before the next move can begin, and nobody can act while
    // the blow holds both still.
    if(!frozen)copy.fighters.forEach((f,k)=>{if(calm(f))free[k]||=i+(aloft[k]?1:0)})
  }
  return free[1]-free[0]
}

// Everything there is to try with a fighter, each under a key of its own.
const around=['throw','over','dash','back','across'], safely=['guard','low','just','duck','antiair','tech']
export function goals(id){
  const {moves,combos,blows,rules}=guide(id),pick=keys=>keys.map(key=>rules.find(rule=>rule.key===key))
  // A part that follows more than one move stands there once.
  const all=moves.flatMap(move=>[move,...move.parts])
  return [
    ['기술',all.filter(({key},i)=>all.findIndex(other=>other.key===key)===i)],['콤보',combos],
    ...blows.map(({title,moves})=>[title+' 치기',moves]),
    ['잡기와 이동',pick(around)],['막기',pick(safely)]
  ].map(([title,list])=>({title,list:list.map(({key,name,steps})=>({key,name,steps}))}))
}
// What only goes on by itself belongs to the move it came out of.
function rootOf(id,name){
  const mother=own(id,own(id,name)?.part)
  return mother&&[...mother.hits,mother.grab,mother.parry].some(from=>from?.go===name)?rootOf(id,mother.id):name
}
const blowsOf=(id,steps)=>striking(id,steps).map(({id:name})=>rootOf(id,name)).filter((name,i,list)=>strikes[name]||name!==list[i-1])
const ends=(route,blows)=>blows.length<=route.length&&blows.every((name,i)=>name===route.at(i-blows.length).name)

const ways=['left','up','down','right'], strokes=Object.keys(bits).filter(action=>!ways.includes(action))
export function createTraining(a,b,{partner='still',skill=movesOf(b)[0]?.id,place='middle',free=true,landed=new Set}={}){
  const known=new Set(goals(a).flatMap(({list})=>list.map(({key})=>key)))
  const combos=guide(a).combos.map(({key,steps})=>[key,blowsOf(a,steps)])
  // `met` tells whether what he is doing has reached anybody, every part of it.
  let s,theirs,was,route,side,met,last,quiet,rested
  let report,weighing,combo,best=null,inputs
  const land=key=>{if(known.has(key))landed.add(key)}

  function start(){
    const tick=s?s.tick+13:0
    s=drill(a,b)
    // The clock goes on, a screen that has seen later ticks would stay silent.
    s.tick=Math.max(s.tick,tick)
    s.fighters.forEach((f,i)=>{
      f.x=spots[place][i]
      f.face=Math.sign(spots[place][1-i]-f.x)
      f.gauge=free?gauge.full:0
    })
    theirs=behave(s,partner,skill)
    // Keep the personal best and completed goals, but start a fresh attempt.
    was=s.fighters.map(f=>({...f}));route=[];inputs=[]
    report=weighing=combo=null
    side=last=quiet=0
    met=rested=false
    return s
  }

  // What was pressed, latest first: a direction and the buttons that went down while
  // it was held. `apart` marks what came after a rest.
  function record(mask){
    const pressed=strokes.filter(action=>mask&~last&bits[action]),dir=numpad(mask&directions),[latest]=inputs
    const turned=dir!==numpad(last&directions)&&dir!==5
    last=mask
    if(mask)quiet=0
    else if(++quiet>24)rested=true
    if(!turned&&!pressed.length)return
    const apart=rested
    rested=false
    // The button of a motion goes down with its last direction.
    if(!turned&&latest&&latest.dir===dir&&!latest.buttons.length&&dir!==5)inputs=[{...latest,buttons:pressed},...inputs.slice(1)]
    else inputs=[{dir,buttons:pressed,apart,move:''},...inputs.slice(0,17)]
  }

  // In a trade the other blow may already have ended this move. The tick before still
  // knows what it was.
  function tell(mine,move,result,event={}){
    const {id}=was[mine?0:1]
    // What goes through a guard or a shoulder plate is no part of the event.
    const [then,now]=[was,s.fighters].map(pair=>pair[mine?1:0].hp)
    report={mine,result,name:nameOf(id,move),damage:event.amount||(contact.has(result)?Math.max(0,then-now):0),
      counter:!!event.counter,punish:!!event.punish,lead:null}
    weighing=null
  }
  function strike(e){
    const [,foe]=s.fighters,[,them]=was,mine=!e.attacker
    const move=e.skill||(e.move==='toss'?s.fighters[e.attacker].toss<0?'over':'throw':e.move)
    tell(mine,move,'hit',e)
    if(!mine)return
    const name=rootOf(a,move),number=foe.by
    if(e.combo===1)route=[]
    if(!route.length||name!==route.at(-1).name||strikes[name]&&number!==route.at(-1).number)route.push({name,number})
    combo={hits:e.combo,damage:foe.loss}
    if(combo.damage>=(best?.damage||0))best=combo
    if(strikes[move]||move==='throw'||move==='over')land(move)
    if((strikes[move]||own(a,move))&&them.leap&&!s.fighters[0].leap)land('antiair')
    for(const [key,blows] of combos)if(ends(route,blows))land(key)
  }
  function observe(){
    const [me,foe]=s.fighters,[before]=was,news=s.fx.filter(e=>e.tick===s.tick)
    const begun=me.move!==before.move||me.serial!==before.serial||me.skill!==before.skill
    if(begun){
      // A broken grab pushes both back, that is no step of anybody.
      if(me.move==='dash'||me.move==='back'&&!news.some(e=>e.type==='tech'))land(me.move)
      if(me.leap===1)side=Math.sign(foe.x-me.x)
      // A move of his own counts as soon as it comes out, that is what the hands learn.
      if(me.move==='special'){
        land(me.skill)
        const {name,part}=skillOf(me),at=inputs.findIndex(({buttons})=>buttons.length)
        if(name&&at>=0&&!(part&&rootOf(a,me.skill)!==me.skill))inputs=inputs.with(at,{...inputs[at],move:name})
      }
    }
    // Over the partner, not under him while he jumps.
    if(before.leap&&!me.leap&&calm(me)&&Math.sign(foe.x-me.x)===-side&&Math.sign(before.dir)===side)land('across')
    // A high strike of the partner that went over my head.
    if(strikes[foe.move]?.level==='high'&&!foe.touch&&foe.frame===clips[foe.move].active[1]+1&&
      me.move==='squat'&&Math.abs(foe.x-me.x)<reach(b,foe.move))land('duck')
    const swung=(strikes[before.move]||before.move==='throw'||before.move==='special'&&!me.touch)&&!before.touch&&!met
    if(begun&&swung&&me.move!=='special'&&!helpless(me)&&!['throw','toss'].includes(me.move)&&!(before.move==='special'&&!attacks(before)))
      tell(true,before.skill||before.move,'miss')
    if(begun&&!(me.move==='special'&&skillOf(me).part))met=false
    for(const e of news){
      const mine=!e.attacker,actor=was[e.attacker],move=e.skill||e.move||actor.skill||actor.move
      if(mine&&contact.has(e.type))met=true
      if(e.type==='hit'||e.type==='ko')strike(e)
      else if(e.type==='tech')tell(before.move!=='held','throw','tech')
      else if(contact.has(e.type))tell(mine,move,e.type)
      // Between two blows of one attack a guard holds by itself. That one is not his.
      if(!mine&&(e.type==='block'||e.type==='just')&&heading(me.hold)===-Math.sign(foe.x-me.x))land(me.hold&bits.down?'low':'guard')
      if(!mine&&e.type==='just')land('just')
      if(e.type==='tech'&&before.move==='held')land('tech')
    }
    // As long as he holds on to somebody nobody is free to act.
    if(news.some(e=>contact.has(e.type)&&!e.held))weighing=weigh(s)
    const {done,value}=weighing?.next()||{}
    if(done){report={...report,lead:value};weighing=null}
    was=s.fighters.map(f=>({...f}))
  }
  // Something that was meant to strike and has nothing under way any more.
  const attacks=({id,skill,force})=>{
    const move=own(id,skill,force)
    return !!move&&(move.hits.length>0||!!move.grab)&&!move.shots.length
  }

  start()
  const again=()=>{theirs=behave(s,partner,skill)}
  return {
    landed,
    get match(){return s},
    get report(){return report},
    get combo(){return combo},
    get best(){return best},
    get inputs(){return inputs},
    get partner(){return partner},
    set partner(kind){partner=kind;again()},
    get skill(){return skill},
    set skill(id){skill=id;if(partner==='skill')again()},
    get place(){return place},
    set place(name){place=name},
    get free(){return free},
    set free(on){free=on},
    restart:start,
    step(mask){
      record(mask)
      // Whoever only guards has had his hands up all along. Without this every quick blow
      // would meet a guard that has just gone up, and the numbers of a just guard.
      if(partner==='guard')s.fighters[1].rested=0
      stepMatch(s,[mask,theirs.next().value])
      // The CPU plays as in a real match and has to earn it. Whoever repeats a move on
      // request may always do so.
      if(free&&s.fighters[0].move!=='special')s.fighters[0].gauge=gauge.full
      if(partner!=='cpu')s.fighters[1].gauge=gauge.full
      observe()
      return s
    }
  }
}
