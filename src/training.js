// A practice match: the drill of the engine, a partner who keeps doing one
// thing, and a record of what worked. The buttons and lists are in
// training-panel.js.
import {stepMatch,bits,wall,grabRange} from './combat.js'
import {clips,strikes,skills,string,stage,traits} from './arsenal.js'
import {commands} from './controls.js'
import {cpuInput} from './cpu.js'
import {guide,nameOf} from './guide.js'
import {drill,calm,keysOf,maskFor,player,range,attackOf,start as opening} from './demo.js'

export const partners=[
  ['still','가만히'],['duck','앉기'],['jump','뛰어들기'],
  ['guard','서서 막기'],['low','앉아 막기'],['cpu','CPU'],
  ['jab','잽'],['throw','잡기'],['special','전용기']
]
// Where the two stand after a restart: as in a match, or the partner in a corner.
export const places=[['left','왼쪽 구석'],['middle','가운데'],['right','오른쪽 구석']]
const near=1.2, spots={left:[near-wall,-wall],middle:[-stage.home,stage.home],right:[wall-near,wall]}

const helpless=f=>['hurt','air','down','rise','held'].includes(f.move)
const pause=45
// Walk up, or back where a jump needs `room`, attack, take a breath, again.
function* attack(s,steps,reach,room=0){
  const [foe,me]=s.fighters
  const way=()=>{
    const gap=Math.abs(foe.x-me.x)
    return gap>reach?'right':gap<room&&Math.abs(me.x)<wall?'left':''
  }
  for(let turn=0;;turn++){
    const step=steps[turn%steps.length]
    let rest=pause
    while(rest||way()||helpless(foe)||!calm(me)||me.cooldown&&step.startsWith('special')){
      if(rest&&calm(me))rest--
      yield calm(me)&&way()&&!helpless(foe)?maskFor([way()],me.face):0
    }
    const script=player(s,1,{steps:[step]})
    // Struck in the middle of it he starts anew.
    while(!script.done&&!helpless(me))yield script.next()
  }
}
function* behave(s,kind){
  const [{id:foe},{id}]=s.fighters,close=grabRange({id},{id:foe})
  // From where a match begins the kick comes down in front of the other one.
  if(kind==='jump')yield* attack(s,['airkick'],(opening+.3)*traits[id].leap,opening*traits[id].leap)
  if(kind==='jab')yield* attack(s,['jab'],Math.max(close-.1,range(id,'jab')*.85))
  if(kind==='throw')yield* attack(s,['throw'],close-.06)
  // A signature move with two rhythms shows both of them in turn.
  if(kind==='special')yield* attack(s,skills[id].delay?['special','special+']:[attackOf(id)],
    Math.max(close-.06,range(id,attackOf(id))*.8))
  while(true)yield kind==='cpu'?cpuInput(s):kind==='still'?0:maskFor(keysOf(kind)[0])
}

// Who may act first when both let go of the buttons now, and by how many ticks.
// Played out on a copy, so it holds for every move and every body.
const contact=new Set(['hit','ko','block','just','parry','armor','tech'])
function lead(s){
  const copy=structuredClone(s),free=[0,0]
  for(let i=1;i<300&&!(free[0]&&free[1]);i++){
    const aloft=copy.fighters.map(f=>f.leap>0)
    stepMatch(copy,[0,0])
    if(copy.fx.some(e=>e.tick===copy.tick&&contact.has(e.type)))free.fill(0)
    // A landing ends one tick before the next move can begin.
    copy.fighters.forEach((f,k)=>{if(calm(f))free[k]||=i+(aloft[k]?1:0)})
  }
  return free[1]-free[0]
}

// Everything there is to try with a fighter, each under a key of its own.
export const keyOf=({row})=>typeof row==='string'?row:(row.steps||row).join(' ')
export function goals(id){
  const {skill,combos,groups}=guide(id)
  const forms=skill.forms.filter(({row})=>row!=='special')
  return [
    ['전용기',[{row:'special',keys:skill.keys,name:skill.name},...forms]],
    ['콤보',combos],...groups.map(({title,moves})=>[title,moves])
  ].map(([title,list])=>({title,list:list.map(entry=>({key:keyOf(entry),name:entry.name,keys:entry.keys}))}))
}
// The blows a list of buttons lands. Another jab goes on with the string, those
// blows carry a mark. A signature move that has a quick version is only the
// long one while held.
const tapped=move=>move+'~', next=blow=>string[blow?.replace('~','')]
const blowsOf=(id,row)=>row.reduce((blows,step)=>[...blows,...step.startsWith('special')?
  skills[id].pulses.map(()=>step==='special'&&skills[id].quick?'quick':'special'):
  [step==='jab'&&next(blows.at(-1))?tapped(next(blows.at(-1))):step]],[])
// A row that asks for the jab button alone wants nothing else. Any other row
// does not mind where its blows came from.
const ends=(route,blows)=>blows.length<=route.length&&blows.every((move,i)=>[move,tapped(move)].includes(route.at(i-blows.length)))
const directions=['left','up','down','right'], holds=bits.left|bits.right|bits.up|bits.down|bits.guard
const strokes=commands.map(([action])=>action).filter(action=>!directions.includes(action)&&action!=='throw')
const blowKeys=[...strokes.filter(action=>action!=='guard'),'throw']

export function createTraining(a,b,{partner='still',place='middle',free=true,landed=new Set}={}){
  const book=guide(a),known=new Set(goals(a).flatMap(({list})=>list.map(({key})=>key)))
  const combos=book.combos.map(entry=>[keyOf(entry),blowsOf(a,entry.row)])
  let s,theirs,was,route,side,from,after,hopped,grabbed,typed,last=0
  let report=null,combo=null,best=null,inputs=[]
  const land=key=>{if(known.has(key))landed.add(key)}

  function start(){
    const tick=s?s.tick+13:0
    s=drill(a,b)
    // The clock goes on, a screen that has seen later ticks would stay silent.
    s.tick=Math.max(s.tick,tick)
    s.fighters.forEach((f,i)=>{
      f.x=spots[place][i]
      f.face=Math.sign(spots[place][1-i]-f.x)
    })
    theirs=behave(s,partner)
    was=s.fighters.map(f=>({...f}));route=[]
    return s
  }

  // What was pressed, latest first. A direction or guard that is still held
  // when a button follows belongs to that button.
  function record(mask){
    const edge=mask&~last,[latest]=inputs
    last=mask
    if(latest?.open)latest.open=(latest.mask&mask)===latest.mask
    if(!edge)return
    const toss=!!(edge&bits.jab&&mask&bits.guard)
    const pressed=strokes.filter(action=>edge&bits[action]&&!(toss&&(action==='jab'||action==='guard')))
    if(mask&bits.guard&&!toss&&!pressed.includes('guard'))pressed.unshift('guard')
    if(toss)pressed.unshift('throw')
    inputs=[{keys:[...directions.filter(action=>mask&bits[action]),...pressed],mask,open:!(edge&~holds)},
      ...inputs.slice(latest?.open?1:0,11)]
  }

  // In a trade the other blow may already have ended this move. The tick before
  // still knows what it was.
  function tell(mine,move,result,event={}){
    const {id,quick}=was[mine?0:1],{skill}=guide(id)
    const short=quick&&skill.forms.find(({row})=>row==='quick')
    // Where a grab would have thrown to is only settled when it holds. And what
    // goes through a guard or a shoulder plate is no part of the event.
    const [then,now]=[was,s.fighters].map(pair=>pair[mine?1:0].hp)
    report={mine,result,name:move==='special'?(short||skill).name:move==='throw'&&result!=='hit'?'잡기':nameOf(move),
      damage:event.amount||(contact.has(result)?Math.max(0,then-now):0),counter:!!event.counter,punish:!!event.punish,lead:null}
  }
  function strike(e){
    const [,foe]=s.fighters,[before,them]=was,mine=!e.attacker
    const move=e.move==='toss'?s.fighters[e.attacker].toss<0?'over':'throw':e.move
    tell(mine,move,'hit',e)
    if(!mine)return
    const blow=move==='special'&&before.quick?'quick':move,step=typed==='jab'&&(move==='cross'||move==='hook')?tapped(move):blow
    route=e.combo===1?[step]:[...route,step]
    combo={hits:e.combo,damage:foe.loss}
    if(combo.damage>=(best?.damage||0))best=combo
    land(blow)
    if(move==='upper'&&them.leap)land('antiair')
    if(move==='special'&&before.wait)land('late')
    if((move==='throw'||move==='over')&&grabbed)land('special throw')
    if(move==='special'&&Math.abs(from)>wall-.5&&Math.abs(foe.x)>wall-.5)land('corner')
    if(ends(route,blowsOf(a,['jab','jab','jab'])))land('string')
    for(const [key,blows] of combos)if(ends(route,blows))land(key)
  }
  function observe(){
    const [me,foe]=s.fighters,[before]=was,news=s.fx.filter(e=>e.tick===s.tick)
    const begun=me.move!==before.move||me.serial!==before.serial
    if(begun){
      // A broken grab pushes both back, that is no step of anybody.
      if(me.move==='dash'||me.move==='back'&&!news.some(e=>e.type==='tech'))land(me.move)
      if(me.move==='special')from=me.x
      // Straight out of the signature move, not after it has run out.
      after=before.move==='special'&&before.frame<clips.special.frames
      if(after&&me.move==='front'&&report?.mine&&(report.result==='block'||report.result==='just'))land('special front')
      if(me.move==='throw')grabbed=after
      if(me.leap===1){side=Math.sign(foe.x-me.x);hopped=after}
      typed=inputs.find(({keys})=>keys.some(key=>blowKeys.includes(key)))?.keys.at(-1)
    }
    // Over the partner, not under him while he jumps.
    if(before.leap&&!me.leap&&calm(me)&&Math.sign(foe.x-me.x)===-side&&Math.sign(before.dir)===side)land('across')
    // A high strike of the partner that went over my head.
    if(strikes[foe.move]?.level==='high'&&!foe.touch&&foe.frame===clips[foe.move].active[1]+1&&
      me.move==='squat'&&Math.abs(foe.x-me.x)<range(b,foe.move))land('duck')
    const swung=strikes[before.move]||before.move==='throw'||before.move==='special'&&before.frame>=clips.special.frames
    if(begun&&swung&&!before.touch&&!helpless(me)&&!['throw','toss'].includes(me.move))tell(true,before.move,'miss')
    for(const e of news){
      const mine=!e.attacker,move=e.move||was[e.attacker].move
      if(e.type==='hit'||e.type==='ko')strike(e)
      else if(e.type==='tech')tell(before.move!=='held','throw','tech')
      else if(contact.has(e.type))tell(mine,move,e.type)
      if(mine&&hopped&&move==='airkick'&&contact.has(e.type))land('again')
      if(!mine&&me.hold&bits.guard&&(e.type==='block'||e.type==='just'))land(me.hold&bits.down?'low':'guard')
      if(!mine&&e.type==='just')land('just')
      if(e.type==='tech'&&before.move==='held')land('tech')
    }
    if(news.some(e=>contact.has(e.type)))report.lead=lead(s)
    was=s.fighters.map(f=>({...f}))
  }

  start()
  return {
    landed,
    get match(){return s},
    get report(){return report},
    get combo(){return combo},
    get best(){return best},
    get inputs(){return inputs},
    get partner(){return partner},
    set partner(kind){partner=kind;theirs=behave(s,kind)},
    get place(){return place},
    set place(name){place=name},
    get free(){return free},
    set free(on){free=on},
    restart:start,
    step(mask){
      record(mask)
      stepMatch(s,[mask,theirs.next().value])
      // The CPU plays as in a real match and has to wait.
      if(free)for(const f of s.fighters.slice(0,partner==='cpu'?1:2))f.cooldown=0
      observe()
      return s
    }
  }
}
