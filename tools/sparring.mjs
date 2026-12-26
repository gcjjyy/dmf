// Scripted opponents for measuring the CPU, and the loop that plays a match.
// They know nothing about how the CPU thinks and nothing about a particular move:
// what somebody can do is read from his kit. All of them move by a seed, so a
// result can be repeated.
import {bits,createMatch,stepMatch,grabRange,wall} from '../src/combat.js'
import {hop,gauge,strikes} from '../src/arsenal.js'
import {maskOfWay,path} from '../src/commands.js'
import {movesOf,own,skillOf} from '../src/kits.js'
import {span} from '../src/contact.js'
import {cpuInput} from '../src/cpu.js'

const {left,right,up,down}=bits
export const masks={jab:bits.jab,cross:bits.cross,hook:bits.hook,shin:bits.shin,front:bits.front,high:bits.high,
  body:down|bits.jab,dig:down|bits.cross,upper:down|bits.hook,toe:down|bits.shin,lowkick:down|bits.front,sweep:down|bits.high,
  throw:bits.throw}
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
const away=(s,i)=>toward(s,i)^3
const calm=f=>['idle','walk','squat','guard'].includes(f.move)&&!f.stun&&!f.leap
const floored=f=>['air','down','rise'].includes(f.move)

// ------------------------------------------------------------------ own moves
// What a hand does to get a move of its own: one mask per tick, `beat` ticks on
// each direction, the button with the last of them and for `hold` ticks.
export function hands(skill,face,{force=1,beat=3,hold=3}={}){
  const key=skill.keys[Math.min(force,skill.keys.length-1)],rows=[]
  if(skill.command==='mash')return Array(7).fill([key,key,0,0]).flat()
  if(skill.command==='dash'){
    const to=maskOfWay(6,face)
    rows.push(0,to,to,0,0,to,0,0)
  }else for(const [dir,n] of path(skill.command,beat)){
    // Nobody gets from one side to the other without passing the middle.
    const mask=maskOfWay(dir,face),was=rows.at(-1)
    if((was&3)&&(mask&3)&&(was&3)!==(mask&3))rows.push(0,0)
    rows.push(...Array(n).fill(mask))
  }
  const last=rows.pop()
  return [...rows,...Array(hold).fill(last|key)]
}
const moves=(id,test)=>movesOf(id).filter(m=>!m.air&&!m.super&&m.kind==='special'&&test(m))
const shots=id=>moves(id,m=>m.shots.length)
// Goes up and cannot be struck from above on the way.
const risers=id=>moves(id,m=>m.hits.length&&m.leap.length&&m.safe.length)
const rushes=id=>{
  const found=moves(id,m=>m.hits.length&&!m.shots.length)
  return [...found.filter(m=>m.then.length),...found.filter(m=>!m.then.length&&!m.leap.length)]
}
const spanOf=(m,me,foe,force=1)=>span({...me,move:'special',skill:m.id,force},foe)

// Goes on pressing whatever a move of its own opens into.
function parts(f){
  const skill=skillOf(f),next=skill?.then.find(({from,to,need})=>f.frame>=from-1&&f.frame<=to&&(!need||need==='touch'&&f.touch||need==='hit'&&f.clean||need==='tip'&&f.tipped))
  if(!next)return 0
  return next.on==='kick'?bits.front:next.on==='punch'?bits.cross:next.on==='jump'?up:bits[next.on]||0
}

// ------------------------------------------------------------------- partners
// Presses random buttons and mostly walks forward. `least` and `more` are the
// ticks between two ideas. Every five seconds or so the thumb rolls and something
// comes out.
const masher=(least,more)=>roll=>{
  const luck=.72+(least+more/2)/300
  let until=0,mask=0,rows=[]
  return (s,i)=>{
    if(rows.length)return rows.shift()
    if(s.tick<until)return s.tick>until-3?mask&(left|right):mask
    until=s.tick+least+Math.floor(roll()*more)
    const x=roll(),way=roll(),f=s.fighters[i]
    const move=way<.45?toward(s,i):way<.55?away(s,i):way<.65?down:way<.70?up:0
    if(x>=.72&&x<luck){
      const all=movesOf(f.id),skill=all[Math.floor(roll()*all.length)]
      rows=hands(skill,f.face,{force:Math.floor(roll()*3)})
      until=s.tick+rows.length
      return rows.shift()
    }
    return mask=x<.72?masks[['jab','cross','hook','shin','front','high'][Math.floor(roll()*6)]]|move:x<luck+.02?bits.throw:x<luck+.09?away(s,i):move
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
    const me=s.fighters[i],back=away(s,i),wide=wall-Math.abs(me.x)>.5||Math.sign(me.x)===me.face
    if(on)return --on>2?mask:0
    if(!calm(me))return back
    if(!wide&&gapOf(s)<1.6){on=8;return mask=up|toward(s,i)}
    if(gapOf(s)<1.7&&roll()<.08){on=6;return mask=masks[roll()<.5?'front':'lowkick']}
    if(roll()<.02){on=8;return mask=up|back}
    return wide?back:back|down
  }
}
// Dashes in and strikes on the first tick that lets him: a low kick, or the jab
// string. Walks out again and starts over.
const dasher=low=>()=>{
  const jabs=[bits.jab,bits.jab,0,0,0,0,bits.jab,bits.jab,0,0,0,0,0,0,bits.jab,bits.jab,0,0,0,0,0,0]
  let rows=[]
  const strike=()=>low?[masks.lowkick,masks.lowkick,masks.lowkick,0,0]:[...jabs]
  return (s,i)=>{
    const me=s.fighters[i],foe=s.fighters[1-i],to=toward(s,i)
    if(rows.length)return rows.shift()
    if(me.move==='dash'){
      if(me.frame<6)return 0
      rows=strike()
    }else if(!calm(me)||floored(foe))return to^3
    else if(gapOf(s)>2.4)return to
    else rows=gapOf(s)<1.3?[...strike(),...Array(20).fill(to^3)]:[0,0,to,to,0,0,to,to,0,0]
    return rows.shift()
  }
}

// Knows one move of his own and does it whenever it reaches.
const spammer=()=>roll=>{
  let rows=[]
  return (s,i)=>{
    const me=s.fighters[i],foe=s.fighters[1-i],skill=moves(me.id,()=>true)[0]
    if(rows.length)return rows.shift()
    if(me.move==='special'&&skillOf(me).hold)return me.button
    if(!skill||!calm(me)||floored(foe))return 0
    const far=skill.shots.length?6:spanOf(skill,me,foe)-.05
    if(gapOf(s)>far)return toward(s,i)
    rows=hands(skill,me.face,{force:Math.floor(roll()*3)})
    return rows.shift()
  }
}
// Stays away and throws whatever flies. Whoever jumps over it is met in the air,
// whoever walks through it gets a kick at the shins.
const zoner=()=>roll=>{
  let rows=[],wait=0
  return (s,i)=>{
    const me=s.fighters[i],foe=s.fighters[1-i],gap=gapOf(s),mine=shots(me.id)
    if(rows.length)return rows.shift()
    if(!calm(me))return away(s,i)
    if(foe.leap>16&&gap<1.35){
      const [riser]=risers(me.id)
      rows=riser?hands(riser,me.face,{beat:2}):[masks.upper,masks.upper,masks.upper,0]
    }else if(gap<1.5)rows=[masks.lowkick,masks.lowkick,masks.lowkick,...Array(18).fill(away(s,i))]
    else if(wait-->0||floored(foe))return gap<3?away(s,i):0
    else{
      const free=mine.filter(m=>!s.shots.some(e=>e.seat===i&&e.skill===m.id))
      wait=16+Math.floor(roll()*30)
      if(!free.length)return gap>3.4?toward(s,i):away(s,i)
      rows=hands(free[Math.floor(roll()*free.length)],me.face,{force:Math.floor(roll()*3),beat:2})
    }
    return rows.shift()
  }
}
// Sits behind a low guard and waits for somebody to jump. In between he kicks at
// the shins and walks up a step.
const waiter=()=>roll=>{
  let rows=[]
  return (s,i)=>{
    const me=s.fighters[i],foe=s.fighters[1-i],gap=gapOf(s)
    if(rows.length)return rows.shift()
    const rest=away(s,i)|down
    if(!calm(me))return rest
    if(foe.leap>16&&gap<1.4){
      const list=risers(me.id),riser=list[Math.floor(roll()*list.length)]
      rows=riser&&roll()<.7?hands(riser,me.face,{force:2,beat:1}):[masks.upper,masks.upper,masks.upper,0]
    }else if(gap<1.35&&roll()<.05)rows=[masks.lowkick,masks.lowkick,masks.lowkick,0]
    else if(gap>2.2&&roll()<.03)rows=Array(16).fill(toward(s,i))
    else return rest
    return rows.shift()
  }
}
// Runs in with a move of his own and presses on through every part of it. Whoever
// has none like that goes into one from a string.
const presser=()=>roll=>{
  let rows=[],beat=0
  return (s,i)=>{
    const me=s.fighters[i],foe=s.fighters[1-i],gap=gapOf(s)
    if(me.move==='special'){
      rows=[]
      const next=parts(me)
      return next&&beat++%4<2?next:0
    }
    if(rows.length)return rows.shift()
    if(!calm(me)||floored(foe))return away(s,i)
    const list=rushes(me.id),skill=list[Math.floor(roll()*Math.min(2,list.length))]
    if(!skill||roll()<.3&&gap<1.3)rows=[bits.jab,bits.jab,0,0,0,0,0,bits.jab,bits.jab,0,0,0,...skill?hands(skill,me.face,{beat:2}):[]]
    else if(gap>spanOf(skill,me,foe)-.05)return toward(s,i)
    else rows=[...hands(skill,me.face,{force:Math.floor(roll()*3),beat:2}),...Array(14).fill(0)]
    return rows.shift()
  }
}

// Somebody who has read the move list once. Sees everything 18 ticks late, holds
// back when something looks like an attack, stays there for a moment after being
// hit, answers a blocked blow with the jab string and pokes otherwise. His motions
// are slow and one in four is none.
const beginner=()=>roll=>{
  const past=[]
  let until=0,queue=[],mask=0,known=-1,hurt=false,blocked=false,flying=0
  return (s,i)=>{
    past.push({fighters:s.fighters.map(f=>({...f})),shots:s.shots.map(e=>({...e}))})
    if(past.length>19)past.shift()
    const seen=past[0],me=seen.fighters[i],foe=seen.fighters[1-i],now=s.fighters[i],gap=Math.abs(foe.x-now.x),way=foe.x>now.x?right:left
    const ticks=(least,more)=>least+Math.floor(roll()*more)
    const hold=(value,least,more)=>{queue=[];mask=value;until=s.tick+ticks(least,more)}
    const tap=(move,times=1)=>{
      queue=[]
      for(let n=0;n<times;n++)queue.push([masks[move],4],[0,ticks(5,5)])
      queue.push([roll()<.6?way^3:0,ticks(8,14)])
    }
    const special=()=>{
      const all=movesOf(now.id).filter(m=>!m.air&&(!m.super||now.gauge>=gauge.full)),skill=all[Math.floor(roll()*all.length)]
      if(!skill)return tap('front')
      queue=hands(skill,now.face,{force:Math.floor(roll()*3),beat:4,hold:4}).map(m=>[m,1])
      // A direction gets lost on the way.
      if(roll()<.25)queue.splice(1,5)
      queue.push([0,ticks(8,14)])
    }
    const guard=(low,least,more)=>hold((way^3)|(low?down:0),least,more)
    // What the eyes report.
    if(foe.serial!==known){
      known=foe.serial
      const skill=skillOf(foe),level=skill?skill.hits[0]?.level:strikes[foe.move]?.level
      const free=!queue.length||mask===0
      if(level&&gap<2.1&&free&&roll()<.7)guard(level==='low'&&roll()<.6,14,12)
      else if(foe.move==='jump'&&gap<2.2&&free&&roll()<.6)guard(false,26,10)
    }
    const shot=seen.shots.find(e=>e.seat!==i&&e.n>flying&&Math.abs(e.x-now.x)<2)
    if(shot){
      flying=shot.n
      const x=roll()
      if(x<.55)guard(roll()<.3,24,12)
      else if(x<.7)hold(up|way,5,2)
    }
    const struck=me.move==='hurt',guarded=me.move==='guard'&&me.stun>0
    if(struck&&!hurt&&roll()<.7)guard(roll()<.3,16,16)
    if(guarded&&!blocked&&roll()<.6&&gap<1.4)tap('jab',ticks(1,3))
    hurt=struck;blocked=guarded
    if(s.tick<until)return mask
    const next=()=>{
      const [value,time]=queue.shift()
      mask=value;until=s.tick+time
      return mask
    }
    if(queue.length)return next()
    const x=roll()
    if(floored(foe))hold(x<.4?0:x<.7?way:way^3,8,14)
    else if(gap>1.8){
      if(x<.14)special()
      else hold(x<.74?way:x<.80?up|way:x<.88?way^3:0,8,14)
    }else if(gap>1.35){
      if(x<.24)tap('front')
      else if(x<.30)tap('high')
      else if(x<.40)special()
      else if(x<.46)tap('lowkick')
      else if(x<.50)tap('shin')
      else hold(x<.74?way:x<.93?way^3:way^3|down,8,14)
    }else if(x<.28)tap('jab',ticks(1,3))
    else if(x<.34)tap('shin',ticks(1,3))
    else if(x<.42)tap('cross',ticks(1,2))
    else if(x<.46)tap('hook')
    else if(x<.50)tap('front')
    else if(x<.54)tap('lowkick')
    else if(x<.57)tap('upper')
    else if(x<.62)tap('throw')
    else if(x<.67)special()
    else guard(roll()<.3,10,18)
    if(queue.length)return next()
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
  guard:()=>(s,i)=>away(s,i),
  crouch:()=>(s,i)=>away(s,i)|down,
  jump:jumper(),
  pounce:pouncer,
  runner:runner(),
  throw:always('throw'),
  dashlow:dasher(true),
  dashjab:dasher(false),
  zoner:zoner(),
  waiter:waiter(),
  presser:presser(),
  beginner:beginner(),
}
// Every single button, walked into range and repeated.
export const habits=Object.fromEntries([['jab',1.15],['cross',1.3],['hook',1.05],['shin',1.2],['front',1.55],['high',1.5],
  ['body',1.2],['dig',1.25],['toe',1.2],['lowkick',1.3],['upper',1.1],['sweep',1.4],['throw']].flatMap(([move,range])=>
  [[move,always(move,range)],...move==='throw'?[]:[['drum-'+move,drummer(move,7)]]]))

export const cpu=(level,seed)=>(s,i)=>cpuInput(s,level,i,{seed})

// Plays one match between two players, functions of (state, seat) that return a
// mask, and keeps the figures the reports are made of. `special` says for every
// move of somebody's own how often it was begun, connected and was guarded, and
// what it took.
export function play(a,b,players,{limit=60*400}={}){
  const s=createMatch(a,b),rounds=[],damage=[{},{}],used=[{},{}],serial=[0,0],special=[{},{}],open=[{},{}]
  let start=0,first=[0,0]
  // Parts count for the move they belong to, and several blows are one success.
  const mother=(id,skill)=>own(id,skill)?.part||skill
  const row=(i,skill)=>special[i][mother(s.fighters[i].id,skill)]||={used:0,hit:0,block:0,loss:0}
  const once=(i,skill,what)=>{
    const name=mother(s.fighters[i].id,skill)
    if(open[i][name]===what||open[i][name]==='hit')return
    open[i][name]=what
    row(i,skill)[what]++
  }
  for(let n=0;s.phase!=='over'&&n<limit;n++){
    const before=s.phase,input=players.map((p,i)=>p(s,i))
    stepMatch(s,input)
    if(before!=='fight'&&s.phase==='fight')start=s.tick
    s.fighters.forEach((f,i)=>{
      if(f.serial===serial[i])return
      serial[i]=f.serial
      used[i][f.move]=(used[i][f.move]||0)+1
      if(f.skill&&!own(f.id,f.skill).part){row(i,f.skill).used++;open[i][f.skill]=''}
      if(!first[i]&&!['jump','dash','back'].includes(f.move))first[i]=s.tick-start
    })
    for(const e of s.fx)if(e.tick===s.tick){
      const hit=e.type==='hit'||e.type==='ko'
      if(hit)damage[e.attacker][e.move]=(damage[e.attacker][e.move]||0)+e.amount
      if(!e.skill||!own(s.fighters[e.attacker].id,e.skill))continue
      if(hit)row(e.attacker,e.skill).loss+=e.amount
      if(hit||e.type==='grab')once(e.attacker,e.skill,'hit')
      if(e.type==='block'||e.type==='just')once(e.attacker,e.skill,'block')
    }
    if(before==='fight'&&s.phase==='round')rounds.push({ticks:s.tick-start,winner:s.winner,
      end:s.fighters.some(f=>!f.hp)?s.fx.findLast(e=>e.type==='ko')?.move||'ko':'time',hp:s.fighters.map(f=>f.hp)})
  }
  return {winner:s.winner,rounds,damage,used,special,first,ticks:s.tick,wins:s.fighters.map(f=>f.wins),best:s.fighters.map(f=>f.peak)}
}

// Spreads tasks over worker threads. Every worker runs the module at `url`,
// which answers each message with one result. `tell` hears of each as it comes in.
export async function spread(url,tasks,jobs=2,tell){
  // Loaded late, so that a page in the browser can use the rest of this file.
  const {Worker}=await import('node:worker_threads'),results=[]
  let next=0
  await Promise.all(Array.from({length:Math.min(jobs,tasks.length)},()=>new Promise((done,fail)=>{
    const worker=new Worker(url,{workerData:true})
    const feed=()=>next<tasks.length?worker.postMessage(tasks[next++]):worker.terminate().then(done)
    worker.on('message',result=>{results.push(result);tell?.(result);feed()})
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
