// What the CPU promises: that it plays like a hand on the stick, that nothing is
// answered faster than its delay, that three levels are three levels, and that
// everybody's moves are seen. Every part stands on its own, and three of them run
// at a time. One of them alone:
//   node tests/cpu.mjs evening
import assert from 'node:assert/strict'
import {isMainThread,parentPort,workerData} from 'node:worker_threads'
import {bits,createMatch,stepMatch,warm} from '../src/combat.js'
import {gauge,strikes} from '../src/arsenal.js'
import {movesOf,own} from '../src/kits.js'
import {levels} from '../src/tactics.js'
import {cpuInput} from '../src/cpu.js'
import {book,charged,charging,patience,read,reader,strokes,usesOf} from '../src/repertoire.js'
import {cpu,dice,habits,hands,masks as press,partners,play,spread} from '../tools/sparring.mjs'

const {left:L,right:R,up:U,down:D}=bits,everybody=Array.from({length:12},(_,i)=>i+1)
const names=['easy','normal','hard'],landed=new Set(['hit','ko','grab']),guarded=new Set(['block','just'])
// What this thread has worked, in milliseconds. The clock on the wall would also
// count what else the computer is doing.
const used=()=>{const {user,system}=process.threadCpuUsage();return (user+system)/1000}
const percent=x=>(x*100).toFixed(0)+'%'
const toward=(s,i)=>s.fighters[1-i].x>s.fighters[i].x?R:L
const free=f=>['idle','walk','squat','guard'].includes(f.move)&&!f.stun

// Plays two functions of (state, seat) against each other and keeps the masks.
function tape(a,b,players,{ticks=9000,drill=false}={}){
  const s=createMatch(a,b,{drill}),masks=[]
  while(s.phase!=='over'&&masks.length<ticks){
    const now=players.map((p,i)=>p(s,i))
    masks.push(now)
    stepMatch(s,now)
  }
  return {s,masks}
}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)

// A seed decides everything, also if what it finds out about its moves is known
// already. Without a seed no two matches are alike.
function seeds(){
  const run=(x,y)=>tape(5,9,[cpu(2,x),cpu(1,y)],{ticks:1200})
  const one=run(7,8),again=run(7,8)
  assert.ok(same(one.masks,again.masks)&&same(one.s,again.s),'same seed, same match')
  assert.ok(!same(one.masks,run(7,9).masks),'another seed, another match')
  const free=()=>tape(1,4,[()=>0,(s,i)=>cpuInput(s,1,i)],{ticks:700}).masks
  assert.ok(!same(free(),free()),'the same inputs do not give the same match twice')
}

// Only what is `delay` ticks old may matter. Two matches are the same up to one
// tick, then the other player does something else.
function delay(){
  const surprises=['jab','high','lowkick','throw','special','jump','shin','dash'],told=[]
  for(const [level,{delay}] of levels.entries()){
    let answered=0,cases=0,first=99
    for(let k=0;k<9;k++){
      const seat=k%2,ids=[1+k,1+(k*5+3)%12]
      const run=(at,what,ticks)=>{
        const roll=dice(k),calm=[]
        let idea=0
        const foe=(s,i)=>{
          const me=s.fighters[i],gap=Math.abs(s.fighters[1-i].x-me.x),way=toward(s,i)
          if(!(s.tick%12))idea=gap>1.3?way:roll()<.4?way^3:0
          if(s.phase==='fight'&&free(me)&&gap<1.6)calm.push(s.tick)
          const t=s.tick-at
          if(t<0||t>=20)return idea
          return what==='special'?hands(movesOf(me.id)[0],me.face,{beat:1})[t]||0:
            what==='dash'?[way,way,0,0,way][t]||0:what==='jump'?U|way:press[what]
        }
        const players=seat?[foe,cpu(level,k)]:[cpu(level,k),foe]
        return {calm,masks:tape(...ids,players,{ticks}).masks.map(m=>m[seat])}
      }
      const quiet=run(Infinity,'',650)
      for(const share of [.25,.6]){
        const at=quiet.calm[Math.floor(quiet.calm.length*share)],other=run(at,surprises[cases++%surprises.length],at+delay+50)
        const when=other.masks.findIndex((m,i)=>i<quiet.masks.length&&m!==quiet.masks[i])
        if(when<0)continue
        // The input of one tick shows in the state of the next.
        assert.ok(when>at+delay,names[level]+' answered after '+(when-at)+' ticks')
        first=Math.min(first,when-at)
        answered++
      }
    }
    assert.ok(answered>cases/3,names[level]+' does answer: '+answered+' of '+cases)
    told.push(names[level]+' after '+first)
  }
  return 'answers '+told.join(', ')+' ticks'
}

// A long evening on hard, a third of the twelve at a time. Everything on the move
// list has its place, and all that somebody has of his own comes out and does what
// it is there for. The masks are those of a hand: nobody trembles, freezes or turns
// the stick on the spot.
function evening(part){
  const home=everybody.filter(id=>id%3===part),pairs=home.flatMap((a,i)=>home.slice(i+1).map(b=>[a,b]))
  const seen=new Set(),shown=new Set(),tapes=[],slices=[]
  const list=[...Object.keys(strikes),'throw','toss','tech','block','special','super','jump','dash','back']
  // What has something to strike with has to strike somebody.
  const strikesOut=skill=>skill.hits.length||skill.grab||skill.shots.some(shot=>shot.damage)||skill.parry
  const wanted=home.flatMap(id=>movesOf(id).flatMap(skill=>[id+' '+skill.id,...strikesOut(skill)?[id+' '+skill.id+' connects']:[]]))
  const missing=()=>[...list.filter(move=>!seen.has(move)),...wanted.filter(what=>!shown.has(what))]
  let ticks=0,behind=0,flips=0,most=0,supers=0,thinking=0,playing=0
  // Everybody meets everybody, and whoever still lacks something plays on.
  for(let n=0;n<pairs.length||n<100&&missing().length;n++){
    let [a,b]=pairs[n%pairs.length]
    if(n>=pairs.length){
      const lacking=home.filter(id=>wanted.some(what=>parseInt(what)===id&&!shown.has(what)))
      if(lacking.length){
        a=lacking[n%lacking.length]
        b=home.filter(id=>id!==a)[Math.floor(n/lacking.length)%3]
      }
    }
    if(n%2)[a,b]=[b,a]
    // What it takes to find out about the moves, in the slices of a match.
    for(const [x,y] of [[a,b],[b,a]]){
      const pages=book(x,y),who=reader()
      while(who.page<pages.list.length){const start=used();read(pages,who,80);slices.push(used()-start)}
    }
    const players=[cpu(2,n+part*100),cpu(2,n+part*100+1000)],s=createMatch(a,b),masks=[],side=[0,0],when=[-9,-9],turns=[[],[]],still=[0,0]
    const start=used()
    while(s.phase!=='over'){
      const now=players.map((p,i)=>p(s,i))
      now.forEach((m,i)=>{
        assert.ok(Number.isInteger(m)&&m>=0&&m<2048,'mask '+m)
        assert.ok((m&(L|R))!==(L|R),'left and right at once')
        if(s.phase!=='fight')assert.equal(m,0,'silent between rounds')
        const way=m&(L|R)
        if(!way)return
        if(way!==side[i]){
          assert.ok(!side[i]||s.tick-when[i]>1,'turns the stick within one tick at '+s.tick)
          turns[i]=[...turns[i].filter(t=>t>s.tick-60),s.tick]
          flips++
          most=Math.max(most,turns[i].length)
        }
        side[i]=way;when[i]=s.tick
      })
      masks.push(now)
      stepMatch(s,now)
      ticks++
      const [f,g]=s.fighters
      if(f.x>g.x)behind++
      for(const e of s.fx)if(e.tick===s.tick){
        seen.add(e.type)
        const {id}=s.fighters[e.attacker],skill=e.skill&&own(id,e.skill)
        if(skill&&landed.has(e.type))shown.add(id+' '+(skill.part||e.skill)+' connects')
        if(e.type==='super')supers++
      }
      s.fighters.forEach((f,i)=>{
        seen.add(f.move)
        if(f.move==='special'&&f.frame<3)shown.add(f.id+' '+f.skill)
        still[i]=s.phase==='fight'&&f.move==='idle'&&!s.stop&&Math.abs(s.fighters[0].x-s.fighters[1].x)<1.4?still[i]+1:0
        assert.ok(still[i]<60,'stands around in range')
      })
    }
    thinking+=used()-start
    tapes.push([a,b,masks])
    assert.ok(s.winner>=0||s.fighters.every(f=>f.wins),'somebody wins')
  }
  const again=used()
  for(const [a,b,masks] of tapes){const s=createMatch(a,b);for(const m of masks)stepMatch(s,m)}
  playing=used()-again
  const each=(thinking-playing)/ticks/2,slice=slices.sort((x,y)=>x-y)[Math.floor(slices.length*.9)]
  assert.deepEqual(missing(),[],'never seen on hard in '+tapes.length+' matches')
  assert.ok(behind>200,'also plays from the other side')
  assert.ok(most<=8,'trembles: '+most+' turns of the stick within a second')
  assert.ok(each<.1,'thinking takes '+each.toFixed(3)+' ms per tick')
  assert.ok(slice<10,'trying moves out takes '+slice.toFixed(1)+' ms at a time')
  return tapes.length+' matches on hard, '+(flips/ticks*30).toFixed(1)+' turns of the stick a second, at most '+most+', '+supers+' super moves, '+
    each.toFixed(3)+' ms per tick, '+(slices.reduce((x,y)=>x+y,0)/pairs.length/2).toFixed(0)+' ms to read up on somebody, '+slice.toFixed(1)+' ms at a time'
}

// Easy leaves time to find the keys in every round, even to somebody who walks
// straight in.
function grace(){
  for(let k=0;k<10;k++){
    const s=createMatch(1+k,12-k),mind=cpu(0,k)
    let start=0,first=0
    while(s.round<(k?1:3)||s.tick<start+200){
      const before=s.phase,m=mind(s,1)
      if(m&~(L|R|U|D)&&!first)first=s.tick
      stepMatch(s,[toward(s,0),m])
      if(before!=='fight'&&s.phase==='fight'){start=s.tick;first=0}
      if(first&&s.phase==='fight')assert.ok(first-start>=90,'attacked after '+(first-start)+' ticks')
      if(s.phase==='over')break
    }
  }
}

// The share of the rounds that a level wins, from either seat.
function rounds(level,other,matches){
  let won=0,all=0
  for(let k=0;k<matches;k++){
    const seat=k%2,players=[]
    players[seat]=cpu(level,k);players[1-seat]=other(k)
    for(const r of play(1+k%12,1+(k*7+4)%12,players).rounds){all++;won+=r.winner===seat}
  }
  return won/all
}
// Each level beats the one below.
function better(strong){
  const share=rounds(strong,k=>cpu(strong-1,k+90),strong>1?12:20),what=names[strong]+' against '+names[strong-1]+' wins '+percent(share)
  assert.ok(share>.65,what)
  return what
}
// And one idea is not enough against any but the first.
const again=['throw','lowkick','front','body']
const promises=[
  [2,k=>habits[again[k%4]](dice(k)),4,.85,'a single move'],
  [1,k=>habits[again[k%4]](dice(k)),8,.5,'a single move'],
  // Nor is walking forward and drumming on the first button, which is what most
  // people try first.
  [1,()=>partners.drum(),14,.5,'drumming on the jab'],
  // The next idea is to jump in and throw whoever waits behind the guard.
  [1,()=>partners.pounce(),14,.5,'jumping in for a throw'],
  // And then somebody learns his first motion.
  [2,k=>partners.special(dice(k)),12,.85,'one move of his own'],
  [1,k=>partners.special(dice(k)),12,.5,'one move of his own'],
]
function promise(i){
  const [level,other,matches,least,idea]=promises[i],share=rounds(level,other,matches),what=names[level]+' against '+idea+' wins '+percent(share)
  assert.ok(share>least,what)
  return what
}

// Somebody dashes in for a low kick and a sweep. Whoever has blocked the kick on
// his knees is still down there when the sweep comes. Not to see it coming is no
// reason to get up. Hard mostly stops the dash itself.
function knees(){
  const told=[]
  for(const [level,often] of [[1,20],[2,5]]){
    let held=0,rose=0
    for(let k=0;k<12;k++){
      const s=createMatch(1+k,1+(k*5+3)%12,{drill:true}),mind=cpu(level,k)
      for(let t=0,beat=0,low=false;t<3000;t++){
        const [me,foe]=s.fighters,tall=foe.move==='guard'&&!foe.low
        if(beat||Math.abs(foe.x-me.x)<2.3)beat=(beat+1)%64
        const kick=beat>14&&beat<18?bits.front:beat>20&&beat<24?bits.high:0
        stepMatch(s,[kick?D|kick:beat<3||beat===5||beat===6?toward(s,0):0,mind(s,1)])
        for(const e of s.fx)if(e.tick===s.tick&&!e.attacker){
          if(e.type==='block'&&e.move==='lowkick')low=true
          else if(e.move==='sweep'&&low){low=false;if(e.type==='block')held++;else if(tall)rose++}
          else low=false
        }
      }
    }
    told.push(names[level]+' stays down '+held+' times, gets up '+rose)
    assert.ok(held>often&&rose<held*.15,told.at(-1))
  }
  return 'between a low kick and a sweep '+told.join(', ')
}

// Somebody jumps in from close by with a kick or a fist, and often comes down
// behind. The guard is the way back, so it has to turn over with him. Hard meets
// most of it in the air.
function jumps(){
  const told=[],struck=[]
  for(const level of [0,1,2]){
    const count={jump:0,front:[0,0],behind:[0,0]}
    for(let k=0;k<24;k++){
      const s=createMatch(1+k%12,1+(k*5+3)%12,{drill:true}),mind=cpu(level,k),roll=dice(k)
      let from=0,when=0,blow=0,goal=1.2,wait=0
      for(let t=0;t<2400;t++){
        const [me,foe]=s.fighters,gap=Math.abs(foe.x-me.x),way=toward(s,0)
        let mask=0
        if(me.leap){
          if(me.leap===1){from=Math.sign(foe.x-me.x);count.jump++}
          mask=me.leap>=when&&me.leap<when+3?blow:0
          wait=20+Math.floor(roll()*30)
        }else if(s.phase==='fight'&&free(me)&&--wait<0){
          if(gap>goal+.05)mask=way
          else if(gap<goal-.15)mask=way^3
          else{
            mask=U|way
            when=13+Math.floor(roll()*8)
            blow=[bits.front,bits.shin,bits.cross][Math.floor(roll()*3)]
            goal=.95+roll()*.35
          }
        }
        stepMatch(s,[mask,mind(s,1)])
        if(me.leap)for(const e of s.fx)if(e.tick===s.tick&&!e.attacker&&(landed.has(e.type)||guarded.has(e.type)))
          count[Math.sign(foe.x-me.x)===from?'front':'behind'][+guarded.has(e.type)]++
      }
    }
    struck.push((count.front[0]+count.behind[0])/count.jump)
    const turned=count.behind[1]/(count.behind[0]+count.behind[1])
    told.push(names[level]+' '+percent(struck[level])+' (guards '+percent(turned)+' from behind)')
    assert.ok(turned>(level?.2:.02),told.at(-1))
  }
  const what='struck by jumps: '+told.join(', ')
  assert.ok(struck[0]>struck[1]&&struck[1]<.5&&struck[2]<.3,what)
  return what
}

// Somebody stays away and throws. Beginners walk into it, normal is behind the
// guard, and hard also jumps over it or does something that gets past it.
function shots(){
  const told=[],struck=[]
  let ways={}
  for(const level of [0,1,2]){
    const count={thrown:0,hit:0,block:0}
    ways={leap:0,special:0}
    // Sixty shots are too few to tell a fifth from a quarter.
    for(const [k,id] of everybody.filter(id=>usesOf(id).some(shot)).entries())for(const seed of [k,k+50,k+100,k+150]){
      const s=createMatch(id,1+(id*5+seed)%12,{drill:true}),mind=cpu(level,seed),roll=dice(seed),known=new Set(),past=new Set(),{skill}=usesOf(id).find(shot)
      let rows=[],wait=60
      for(let t=0;t<1800;t++){
        const [me,foe]=s.fighters,gap=Math.abs(foe.x-me.x),way=toward(s,0)
        let mask=0
        if(rows.length)mask=rows.shift()
        else if(s.phase==='fight'&&free(me)){
          if(gap<3.2&&Math.abs(me.x)<5)mask=way^3
          else if(--wait<0){
            wait=30+Math.floor(roll()*50)
            rows=hands(skill,me.face,{force:Math.floor(roll()*3),beat:2})
          }
        }
        stepMatch(s,[mask,mind(s,1)])
        for(const e of s.shots)if(!e.seat&&!known.has(e.n)){known.add(e.n);count.thrown++}
        for(const e of s.fx)if(e.tick===s.tick&&!e.attacker&&e.skill===skill.id){
          if(landed.has(e.type))count.hit++
          if(guarded.has(e.type))count.block++
        }
        // It has gone past him.
        for(const e of s.shots)if(!e.seat&&!past.has(e.n)&&(e.x-foe.x)*e.dir*Math.sign(e.vx||1)>.5){
          past.add(e.n)
          if(foe.leap)ways.leap++
          else if(foe.move==='special')ways.special++
        }
      }
    }
    struck.push(count.hit/count.thrown)
    told.push(names[level]+' struck by '+percent(struck[level])+', guards '+percent(count.block/count.thrown))
    if(level)assert.ok(count.block>count.thrown*.08,told.at(-1))
  }
  const what='shots: '+told.join(', ')+', leaps over '+ways.leap+', gets past '+ways.special
  assert.ok(struck[0]>.18&&struck[0]>struck[1]+.05&&struck[2]<.25&&ways.leap&&ways.special,what)
  return what
}
const shot=use=>use.kind==='shot'&&!use.air&&!use.skill.super

// Everybody begins with a full gauge. Hard spends it where it connects, normal now
// and then, and easy seldom and badly.
function supers(){
  const told=[],often=[],well=[]
  for(const level of [0,1,2]){
    let rounds=0,used=0,met=0
    for(let k=0;k<14;k++){
      const s=createMatch(1+k%12,1+(k*5+3)%12),mind=cpu(level,k),foe=partners.beginner(dice(k))
      let last='',open=false
      while(s.phase!=='over'){
        if(s.phase==='fight'&&last!=='fight'){s.fighters[0].gauge=gauge.full;rounds++}
        last=s.phase
        stepMatch(s,[mind(s,0),foe(s,1)])
        for(const e of s.fx)if(e.tick===s.tick&&!e.attacker){
          if(e.type==='super'){used++;open=true}
          else if(open&&landed.has(e.type)&&e.skill){met++;open=false}
        }
        if(s.fighters[0].move!=='special')open=false
      }
    }
    often.push(used/rounds);well.push(used?met/used:0)
    told.push(names[level]+' '+often[level].toFixed(2)+' a round, '+percent(well[level])+' connect')
  }
  const what='super moves: '+told.join(', ')
  assert.ok(often[2]>.4&&well[2]>.7&&often[1]>.08&&often[1]<often[2]&&often[0]<.4&&well[0]<well[2],what)
  return what
}

// A charge counts for a moment after the stick has been let go. Whoever has turned to
// somebody or walked a step may still use it, and does not begin all over again.
function charges(){
  let tried=0
  for(const id of everybody)for(const use of usesOf(id).filter(use=>charging(use.skill)&&use.via===undefined))for(const pause of [0,1,3]){
    const s=createMatch(id,1+id%12),me=s.fighters[0]
    s.phase='fight';me.gauge=gauge.full
    for(let t=0;t<60+pause;t++)stepMatch(s,[t<60?L|D:0,0])
    const rest=Math.max(0,patience-charged(me,use.skill)),rows=strokes(use.skill,me.face,{beat:1,rest,last:me.last})
    assert.equal(rest,0,use.name+' is charged '+pause+' ticks later')
    for(let t=0;t<rows.length&&me.move!=='special';t++)stepMatch(s,[rows[t],0])
    assert.equal(me.move==='special'&&me.skill,use.id,id+' '+use.name+' comes out '+pause+' ticks after the charge')
    tried++
  }
  return tried+' charged moves come out when the stick was let go for a moment'
}
// Nobody saves for ever. A super move that has to be charged or that has to seize
// somebody finds its moment, too.
function thrift(){
  const told=[]
  let full=0,spent=0
  for(const id of everybody.filter(id=>{const {skill}=usesOf(id).find(use=>use.skill.super);return charging(skill)||skill.grab})){
    let had=0,gone=0
    for(let k=0;k<8;k++){
      const seat=k%2,foe=1+(id+k*4+k%3+1)%12,ids=seat?[foe,id]:[id,foe],players=[cpu(2,k*2),cpu(2,k*2+1)],s=createMatch(...ids)
      let before=0
      while(s.phase!=='over'){
        const {gauge:now}=stepMatch(s,players.map((p,i)=>p(s,i))).fighters[seat]
        if(now>=gauge.full&&before<gauge.full)had++
        if(now<gauge.full&&before>=gauge.full)gone++
        before=now
      }
    }
    full+=had;spent+=gone
    told.push(id+': '+gone+' of '+had)
  }
  const what='full gauges spent by '+told.join(', ')
  assert.ok(spent>full*.6,what)
  return what
}

// A wound back clock, a match without memory and a drill are nothing special.
function rewind(){
  const s=createMatch(8,11),mind=cpu(2,3),jab=partners.jab(),old=[]
  for(let i=0;i<900;i++){
    if(i%50===0)old.push(JSON.stringify(s))
    if(i%211===210)Object.assign(s,JSON.parse(old.at(-1)))
    stepMatch(s,[jab(s,0),mind(s,1)])
  }
  const copy=JSON.parse(JSON.stringify(s))
  for(let i=0;i<300;i++)stepMatch(copy,[cpuInput(copy,0,0),cpuInput(copy,2,1)])
  const drill=tape(3,7,[()=>0,cpu(1,5)],{ticks:1500,drill:true}).s
  assert.ok(drill.fighters[1].best>0)
}

const parts={evening,better,promise,delay,knees,jumps,shots,supers,thrift,charges,grace,seeds,rewind}
function work([name,...args]){
  const start=used()
  let what='',failed=''
  try{what=parts[name](...args)||'ok'}catch(error){failed=error.message}
  return {name:[name,...args].join(' '),what,failed,time:used()-start}
}
if(isMainThread){
  const wanted=process.argv.slice(2),all=[['evening',0],['evening',1],['evening',2],['better',2],['better',1],...promises.map((_,i)=>['promise',i]),
    ['jumps'],['shots'],['supers'],['thrift'],['charges'],['delay'],['knees'],['grace'],['seeds'],['rewind']].filter(([name])=>!wanted.length||wanted.includes(name))
  const results=await spread(new URL(import.meta.url),all,3,({name,what,failed,time})=>console.log(name.padEnd(9),failed?'FAILED: '+failed:what,'('+(time/1000).toFixed(0)+' s)'))
  assert.deepEqual(results.filter(r=>r.failed).map(r=>r.name),[],'broken promises')
  console.log('CPU OK: seeds, reaction delay, full move list, clean masks, either side, levels in order, rewinds')
}else if(workerData){
  warm()
  parentPort.on('message',task=>parentPort.postMessage(work(task)))
}
