// Scripted opponents for measuring the CPU, and the loop that plays a match.
// They know nothing about how the CPU thinks. All of them move by a seed, so a
// result can be repeated.
import {bits,createMatch,stepMatch,grabRange,wall} from '../src/combat.js'
import {clips,hop,strikes,skills} from '../src/arsenal.js'
import {cpuInput} from '../src/cpu.js'

const {left,right,up,down,guard}=bits
export const masks={jab:bits.jab,cross:bits.cross,hook:bits.hook,front:bits.front,high:bits.high,
  body:down|bits.jab,lowkick:down|bits.front,upper:down|bits.hook,sweep:down|bits.high,
  throw:guard|bits.jab,special:bits.special}
export function dice(seed){
  let a=Math.imul(seed+1,0x9E3779B1)|0
  return ()=>{
    a=a+0x6D2B79F5|0
    let t=Math.imul(a^a>>>15,1|a)
    t=t+Math.imul(t^t>>>7,61|t)^t
    return ((t^t>>>14)>>>0)/4294967296
  }
}
const gapOf=s=>Math.abs(s.fighters[0].x-s.fighters[1].x)
const toward=(s,i)=>s.fighters[1-i].x>s.fighters[i].x?right:left
const calm=f=>['idle','walk','squat','guard'].includes(f.move)&&!f.stun&&!f.leap

// Presses random buttons and mostly walks forward. `least` and `more` are the
// ticks between two ideas.
const masher=(least,more)=>roll=>{
  let until=0,mask=0
  return (s,i)=>{
    if(s.tick<until)return s.tick>until-3?mask&(left|right):mask
    until=s.tick+least+Math.floor(roll()*more)
    const x=roll(),way=roll()
    const move=way<.45?toward(s,i):way<.55?toward(s,i)^3:way<.65?down:way<.70?up:0
    return mask=x<.72?masks[['jab','cross','hook','front','high'][Math.floor(roll()*5)]]|move:x<.78?masks.special:x<.86?guard:move
  }
}
// Walks into range and does one thing forever.
const always=(move,range)=>()=>{
  let on=0
  return (s,i)=>{
    const me=s.fighters[i],foe=s.fighters[1-i]
    if(on)return --on>2?masks[move]:0
    if(!calm(me)||foe.move==='down'||foe.move==='air')return 0
    if(gapOf(s)>(range??grabRange(me,foe)-.02))return toward(s,i)
    on=6
    return 0
  }
}
// Walks forward and drums on one button without looking, as beginners do. A press
// that comes early waits for the first tick on which it can be used.
const drummer=(move,beat)=>()=>(s,i)=>(s.tick%beat<2?masks[move]:0)|(masks[move]&(left|right|down)?0:toward(s,i))
// Jumps in from the best distance with a late kick and goes low after it.
const jumper=()=>()=>{
  let kick=0
  return (s,i)=>{
    const me=s.fighters[i],after=me.touch&&me.leap?masks.lowkick:0
    if(me.leap)return me.leap>hop.last-10?kick++%6<3?after||bits.front:0:toward(s,i)
    kick=0
    return s.tick%3?toward(s,i):gapOf(s)<2.7?up|toward(s,i):toward(s,i)
  }
}
// Jumps in and drums on the throw while coming down. A guard is no help there.
const pouncer=()=>(s,i)=>{
  const me=s.fighters[i]
  if(me.leap)return me.leap>hop.last-7&&s.tick%6<3?masks.throw:toward(s,i)
  return !calm(me)?0:gapOf(s)<2.4&&s.tick%3===0?up|toward(s,i):toward(s,i)
}
// Never stays. Walks and hops back, kicks whoever follows, and leaves the
// corner over their head.
const runner=()=>roll=>{
  let on=0,mask=0
  return (s,i)=>{
    const me=s.fighters[i],away=toward(s,i)^3,wide=wall-Math.abs(me.x)>.5||Math.sign(me.x)===me.face
    if(on)return --on>2?mask:0
    if(!calm(me))return guard
    if(!wide&&gapOf(s)<1.6){on=8;return mask=up|toward(s,i)}
    if(gapOf(s)<1.7&&roll()<.08){on=6;return mask=masks[roll()<.5?'front':'lowkick']}
    if(roll()<.02){on=8;return mask=up|away}
    return wide?away:guard
  }
}
const spammer=()=>()=>(s,i)=>{
  const me=s.fighters[i],{pulses,travel}=skills[me.id]
  const far=pulses[0][2]+travel.reduce((sum,[,,x])=>sum+x,0)-.1
  if(me.move==='special'&&me.id===8)return masks.special
  if(me.cooldown)return gapOf(s)<1.7?guard:0
  return gapOf(s)>far?toward(s,i):s.tick%4<2?masks.special:0
}

// Somebody who has read the move list once. Sees everything 18 ticks late,
// blocks what looks like an attack, stays behind the guard for a moment after
// being hit, answers a blocked blow with the jab string and pokes otherwise.
const beginner=()=>roll=>{
  const past=[]
  let until=0,queue=[],mask=0,known=-1,hurt=false,blocked=false
  return (s,i)=>{
    past.push(s.fighters.map(f=>({...f})))
    if(past.length>19)past.shift()
    const me=past[0][i],foe=past[0][1-i],gap=Math.abs(foe.x-s.fighters[i].x),way=foe.x>s.fighters[i].x?right:left
    const ticks=(least,more)=>least+Math.floor(roll()*more)
    const hold=(value,least,more)=>{queue=[];mask=value;until=s.tick+ticks(least,more)}
    const tap=(move,times=1)=>{
      queue=[]
      for(let n=0;n<times;n++)queue.push([masks[move],4],[0,ticks(5,5)])
      queue.push([roll()<.6?guard:0,ticks(8,14)])
    }
    // What the eyes report.
    if(foe.serial!==known){
      known=foe.serial
      const level=foe.move==='special'?skills[foe.id].level||'mid':strikes[foe.move]?.level
      const free=!queue.length||mask===0
      if(level&&gap<2.1&&free&&roll()<.7)hold(guard|(level==='low'&&roll()<.6?down:0),14,12)
      else if(foe.move==='jump'&&gap<2.2&&free&&roll()<.6)hold(guard,26,10)
    }
    const struck=me.move==='hurt',guarded=me.move==='guard'&&me.stun>0
    if(struck&&!hurt&&roll()<.7)hold(guard|(roll()<.3?down:0),16,16)
    if(guarded&&!blocked&&roll()<.6&&gap<1.4)tap('jab',ticks(1,3))
    hurt=struck;blocked=guarded
    if(s.tick<until)return mask
    if(queue.length){
      const [next,time]=queue.shift()
      mask=next;until=s.tick+time
      return mask
    }
    const x=roll()
    if(['down','air','rise'].includes(foe.move))hold(x<.4?0:x<.7?way:guard,8,14)
    else if(gap>1.8){
      if(x<.10&&!me.cooldown)tap('special')
      else hold(x<.74?way:x<.80?up|way:0,8,14)
    }else if(gap>1.35){
      if(x<.30)tap('front')
      else if(x<.36)tap('high')
      else if(x<.46&&!me.cooldown)tap('special')
      else if(x<.50)tap('lowkick')
      else hold(x<.74?way:x<.93?guard:way^3,8,14)
    }else if(x<.34)tap('jab',ticks(1,3))
    else if(x<.42)tap('cross',ticks(1,2))
    else if(x<.46)tap('hook')
    else if(x<.50)tap('front')
    else if(x<.54)tap('lowkick')
    else if(x<.57)tap('upper')
    else if(x<.62)tap('throw')
    else if(x<.66&&!me.cooldown)tap('special')
    else hold(x<.94?guard|(roll()<.3?down:0):way^3,10,18)
    if(queue.length){
      const [next,time]=queue.shift()
      mask=next;until=s.tick+time
    }
    return mask
  }
}

export const partners={
  idle:()=>()=>0,
  masher:masher(8,14),
  frantic:masher(4,6),
  slow:masher(14,20),
  jab:always('jab',1.15),
  drum:drummer('jab',6),
  special:spammer(),
  guard:()=>()=>guard,
  crouch:()=>()=>guard|down,
  jump:jumper(),
  pounce:pouncer,
  runner:runner(),
  throw:always('throw'),
  beginner:beginner(),
}
// Every single button, walked into range and repeated.
export const habits=Object.fromEntries([['jab',1.15],['cross',1.3],['hook',1.05],['front',1.55],['high',1.5],
  ['body',1.2],['lowkick',1.3],['upper',1.1],['sweep',1.4],['throw']].flatMap(([move,range])=>
  [[move,always(move,range)],...move==='throw'?[]:[['drum-'+move,drummer(move,7)]]]))

export const cpu=(level,seed)=>(s,i)=>cpuInput(s,level,i,{seed})

// Plays one match between two players, functions of (state, seat) that return a
// mask, and keeps the figures the reports are made of.
export function play(a,b,players,{limit=60*400}={}){
  const s=createMatch(a,b),rounds=[],damage=[{},{}],used=[{},{}],serial=[0,0]
  let start=0,first=[0,0]
  for(let n=0;s.phase!=='over'&&n<limit;n++){
    const before=s.phase,input=players.map((p,i)=>p(s,i))
    stepMatch(s,input)
    if(before!=='fight'&&s.phase==='fight')start=s.tick
    s.fighters.forEach((f,i)=>{
      if(f.serial===serial[i])return
      serial[i]=f.serial
      used[i][f.move]=(used[i][f.move]||0)+1
      if(!first[i]&&!['jump','dash','back'].includes(f.move))first[i]=s.tick-start
    })
    for(const e of s.fx)if(e.tick===s.tick&&(e.type==='hit'||e.type==='ko'))
      damage[e.attacker][e.move]=(damage[e.attacker][e.move]||0)+e.amount
    if(before==='fight'&&s.phase==='round')rounds.push({ticks:s.tick-start,winner:s.winner,
      end:s.fighters.some(f=>!f.hp)?s.fx.findLast(e=>e.type==='ko')?.move||'ko':'time',hp:s.fighters.map(f=>f.hp)})
  }
  return {winner:s.winner,rounds,damage,used,first,ticks:s.tick,wins:s.fighters.map(f=>f.wins),best:s.fighters.map(f=>f.peak)}
}

// Spreads tasks over worker threads. Every worker runs the module at `url`,
// which answers each message with one result.
export async function spread(url,tasks,jobs=2){
  // Loaded late, so that a page in the browser can use the rest of this file.
  const {Worker}=await import('node:worker_threads'),results=[]
  let next=0
  await Promise.all(Array.from({length:Math.min(jobs,tasks.length)},()=>new Promise((done,fail)=>{
    const worker=new Worker(url,{workerData:true})
    const feed=()=>next<tasks.length?worker.postMessage(tasks[next++]):worker.terminate().then(done)
    worker.on('message',result=>{results.push(result);feed()})
    worker.on('error',fail)
    feed()
  })))
  return results
}
// Reads name=value pairs. Anything else is a typo, not a wish.
export function settings(defaults){
  const all={...defaults}
  for(const word of process.argv.slice(2)){
    const [name,value]=word.split('=')
    if(!(name in defaults)||value===undefined)throw new Error('Use '+Object.keys(defaults).map(k=>k+'=...').join(' '))
    all[name]=typeof defaults[name]==='number'?+value:value
  }
  return all
}
export const numbers=list=>list.split(',').map(Number)
