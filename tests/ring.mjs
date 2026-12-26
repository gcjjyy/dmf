// What the tests of the match have in common: two fighters at a given distance,
// hands that press buttons for them, and moves that exist for one test only.
import assert from 'node:assert/strict'
import {bits,createMatch,stepMatch} from '../src/combat.js'
import {maskOfWay,mirror,path} from '../src/commands.js'
import {gauge,hop,stage,strikes} from '../src/arsenal.js'
import {kits,movesOf,own,skillOf,teach} from '../src/kits.js'
import {dangerous,dataOf} from '../src/shots.js'

const {down:D}=bits
export const ids=kits.map((_,id)=>id).slice(1)
// The buttons of everything somebody can do from a stand without a motion.
export const press={jab:bits.jab,cross:bits.cross,hook:bits.hook,shin:bits.shin,front:bits.front,high:bits.high,
  body:D|bits.jab,dig:D|bits.cross,upper:D|bits.hook,toe:D|bits.shin,lowkick:D|bits.front,sweep:D|bits.high,throw:bits.throw}
export const grounded=Object.keys(strikes).filter(id=>!strikes[id].air)
export const flying=Object.keys(strikes).filter(id=>strikes[id].air)

export function advance(s,n,a=0,b=0){
  for(let i=0;i<n;i++)stepMatch(s,[a,b])
  return s
}
// The first round has begun and the two stand `gap` metres apart, the first seat
// on the left.
const begun=new Map()
export function duel(a=1,b=1,gap=.86,options={}){
  const key=[a,b,!!options.drill].join()
  if(!begun.has(key)){
    const s=createMatch(a,b,options)
    advance(s,s.timer)
    assert.equal(s.phase,'fight')
    begun.set(key,JSON.stringify(s))
  }
  return place(JSON.parse(begun.get(key)),gap)
}
export function place(s,gap,middle=0){
  s.fighters[0].x=middle-gap/2
  s.fighters[1].x=middle+gap/2
  return s
}
// One tick with these buttons, then none until `frames` ticks are over.
export function once(s,mask,frames,other=0){
  stepMatch(s,[mask,other])
  return advance(s,frames-1,0,other)
}
const say=(hand,s)=>typeof hand==='function'?hand(s):hand
// Step until a condition holds. A rule that never triggers must fail loudly.
export function until(s,test,a=0,b=0,limit=240){
  for(let i=0;i<limit;i++){
    if(test(s))return i
    stepMatch(s,[say(a,s),say(b,s)])
  }
  assert.fail('condition not reached: '+test)
}
export const events=(s,type)=>s.fx.filter(e=>e.tick===s.tick&&(!type||e.type===type))
// Everything of a kind that happens from now on, until the condition holds.
export function record(s,type,test,a=0,b=0,limit=600){
  const seen=[]
  until(s,()=>{seen.push(...events(s,type));return test(s)},a,b,limit)
  return seen
}
// The way that leads away from the opponent, wherever he is.
export const away=(s,i)=>s.fighters[i].x<s.fighters[1-i].x?bits.left:bits.right
// Holds the guard that is good for what comes next: down there, except against what
// comes from above.
export function shield(s,i){
  const me=s.fighters[i],foe=s.fighters[1-i],blow=strikes[foe.move]||skillOf(foe)?.hits.find(hit=>!hit.held&&foe.frame<hit.to+1)
  const shot=s.shots.filter(e=>e.seat!==i&&dangerous(e)).map(e=>[Math.abs(e.x-me.x),dataOf(e)]).sort((a,b)=>a[0]-b[0])[0]
  const level=shot&&(!blow||shot[0]<.9)?shot[1].level:blow?.level
  return away(s,i)|(level==='over'?0:bits.down)
}
export const free=f=>!f.stun&&!f.leap&&!f.lift&&['idle','walk','guard','squat'].includes(f.move)
export const settled=s=>s.fighters.every(free)&&!s.shots.length&&!s.stop&&!s.flash

// The hand of seat `i` asks for one of his own moves the way a player does, the
// other one does `other`. `beat` is how long a thumb stays on each direction, `rise`
// the tick of the jump on which a move in the air is begun. A super move finds the
// gauge full unless `full` is false.
export function perform(s,i,id,{force=1,beat=2,other=0,rise=hop.first+3,full=true}={}){
  const f=s.fighters[i],skill=own(f.id,id,force),{command,keys}=skill,{face}=f
  const key=keys[Math.min(force,keys.length-1)]
  const step=(dir,more=0)=>{
    const mask=maskOfWay(dir,face)|more
    stepMatch(s,i?[say(other,s),mask]:[mask,say(other,s)])
  }
  if(skill.super&&full)f.gauge=gauge.full
  if(command==='mash'){
    // The first of the presses are still common blows.
    for(let t=0;t<90&&f.skill!==id;t++)step(5,t%3?0:key)
    return s
  }
  if(command==='dash'){
    for(const dir of [6,5,6,5,5,5,5])step(dir)
    step(5,key)
    return s
  }
  // Whoever charges does it crouched, or he would walk away meanwhile.
  const steps=path(command,beat).map(([dir,n],k)=>[!k&&command.startsWith('[4]')?1:dir,n])
  if(skill.air){
    // What has to be charged is charged on the floor, and a jump back keeps it.
    const charged=command.startsWith('[4]')
    if(charged)for(let t=steps.shift()[1];t>0;t--)step(1)
    step(charged?7:8)
    while(f.leap&&f.leap<rise)step(charged?4:5)
  }
  steps.forEach(([dir,n],k)=>{
    for(let t=0;t<n-(k===steps.length-1);t++)step(dir)
  })
  step(steps.at(-1)[0],key)
  return s
}
// Fighter `id` has these moves instead of his own for as long as `play` takes.
export function taught(moves,play,id=1){
  const was=kits[id]
  teach({id,guard:'시험',moves})
  try{return play()}finally{teach(was)}
}

// Hands that press at random, but what a player would press: his own moves with all
// that may follow, blows, strings, throws and guards close by, jumps and steps. The
// same seed plays the same way.
export function player(seed){
  const next=()=>(seed=seed*48271%2147483647)/2147483647
  const pick=list=>list[Math.floor(next()*list.length)],upTo=n=>Math.floor(next()*n)
  const blows=[bits.jab,bits.cross,bits.hook,bits.shin,bits.front,bits.high]
  // How likely far away and close by, and what is pressed then.
  const plans=[
    [[40,30],(f,way,add)=>{
      const moves=movesOf(f.id)
      if(!moves.length)return add(1,0)
      const {command,keys,air}=pick(moves),beat=1+upTo(4),key=pick(keys)
      if(air){add(2,way(8));add(9,0)}
      if(command==='mash')for(let n=0;n<6;n++){add(1,key);add(3,0)}
      else if(command==='dash'){add(1,way(6));add(1,0);add(1,way(6));add(4,0);add(3,key)}
      else{
        const steps=path(command,beat)
        for(const [dir,n] of steps)add(n,way(dir))
        add(next()<.3?upTo(40):2,way(steps.at(-1)[0])|key)
      }
      if(next()<.6)for(let n=0;n<8;n++){add(2,next()<.5?pick(blows)|way(pick([2,4,5,6])):0);add(2,0)}
    }],
    [[8,20],(f,way,add)=>{const dir=way(1+upTo(6));add(3,pick(blows)|dir);add(5,dir)}],
    [[2,10],(f,way,add)=>{for(let n=0,first=pick(blows);n<4;n++){add(2,first);add(4,0)}}],
    [[1,16],(f,way,add)=>add(4,bits.throw|way(pick([4,5,6])))],
    [[12,6],(f,way,add)=>{add(6,way(7+upTo(3)));add(8+upTo(20),0);add(2,pick(blows));add(20,0)}],
    [[5,3],(f,way,add)=>{const dir=way(pick([4,6,6]));add(2,dir);add(2,0);add(2,dir)}],
    [[32,0],(f,way,add)=>add(10+upTo(30),way(pick([2,4,6,6,6,6])))],
    [[0,20],(f,way,add)=>{const dir=way(pick([1,4]));add(5+upTo(30),dir);if(next()<.3){add(16,0);add(8,dir)}}],
  ]
  let plan=[],caught=false
  return (s,i)=>{
    const f=s.fighters[i],held=f.move==='held'
    // Whoever is seized tries to break free, now and then in time.
    if(held&&!caught&&next()<.5)plan=[...Array(upTo(12)).fill(0),bits.throw,bits.throw]
    caught=held
    if(!plan.length){
      const add=(n,mask)=>{for(let t=0;t<n;t++)plan.push(mask)}
      const close=Number(Math.abs(s.fighters[0].x-s.fighters[1].x)<1.25)
      let at=next()*plans.reduce((sum,[often])=>sum+often[close],0)
      plans.find(([often])=>(at-=often[close])<0)[1](f,dir=>maskOfWay(dir,f.face),add)
    }
    return plan.shift()??0
  }
}
// What no moment of any match may look like.
export function sane(s,where=''){
  const wrong=(f,text)=>assert.fail(`${where} ${f.id} ${f.move} ${f.skill} on frame ${f.frame} ${text}`.trim())
  const numbers=(f,o)=>{for(const key in o)if(typeof o[key]==='number'&&!Number.isFinite(o[key]))wrong(f,`has ${key} ${o[key]}`)}
  for(const f of s.fighters){
    numbers(f,f)
    if(Math.abs(f.x)>stage.wall)wrong(f,'stands outside the walls at '+f.x)
    if(f.lift<0||f.lift>4)wrong(f,`is ${f.lift} above the floor`)
    if(f.hp<0||f.hp>100||f.gauge<0||f.gauge>gauge.full)wrong(f,`has ${f.hp} health and ${f.gauge} in the gauge`)
    if(Math.abs(f.face)!==1||f.frame<=0)wrong(f,'looks to '+f.face)
  }
  for(const e of s.shots)numbers(s.fighters[e.seat],e)
}

// The same moment seen in a mirror: left and right change places, and so do the seats.
export const flip=mask=>mask&~(bits.left|bits.right)|(mask&bits.left?bits.right:0)|(mask&bits.right?bits.left:0)
function mirrored(s){
  const m=JSON.parse(JSON.stringify(s)),turn=(o,...keys)=>keys.forEach(key=>o[key]=-o[key]||0)
  m.fighters.reverse()
  for(const f of m.fighters){
    turn(f,'x','face','dir','push','drift','burst')
    if(f.move==='special'&&f.grab)turn(f,'toss')
    f.last=flip(f.last);f.hold=flip(f.hold)
    f.queue=f.queue.map(([mask,...rest])=>[flip(mask),...rest])
    f.stick=f.stick.map(([dir,n])=>[mirror(dir),n])
  }
  for(const e of m.fx){turn(e,'x');e.attacker=1-e.attacker}
  for(const e of [...m.shots,...m.fx.flatMap(({shot})=>shot||[])]){turn(e,'x','dir');e.seat=1-e.seat}
  if(m.flash)m.flash=m.flash.map((n,k)=>k%2?n:1-n)
  if(m.winner>=0)m.winner=1-m.winner
  return m
}
// Swapped seats must not make any difference to a match, except for the order of what
// happens on the same tick, which numbers the shots, and for who is named when something
// belongs to both.
export function alike(s,swapped,where){
  const plain=s=>{
    const listed=list=>list.map(o=>JSON.stringify(o.shot?{...o,shot:{...o.shot,n:0}}:o)).sort()
    return {...s,fighters:s.fighters.map(f=>({...f,by:Math.max(-1,f.by)})),shots:listed(s.shots.map(({n,...e})=>e)),fx:listed(s.fx.map(e=>['clash','tech'].includes(e.type)?{...e,attacker:0,skill:'',owner:0}:e))}
  }
  assert.deepEqual(plain(mirrored(swapped)),plain(JSON.parse(JSON.stringify(s))),where+': the seats are not alike')
}
