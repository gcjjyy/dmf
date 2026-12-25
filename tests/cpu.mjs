import assert from 'node:assert/strict'
import {bits,createMatch,stepMatch,warm} from '../src/combat.js'
import {strikes} from '../src/arsenal.js'
import {levels} from '../src/tactics.js'
import {cpuInput} from '../src/cpu.js'
import {cpu,dice,habits,partners,play} from '../tools/sparring.mjs'

const [L,R,G]=[bits.left,bits.right,bits.guard]
const used=()=>{const {user,system}=process.cpuUsage();return (user+system)/1000}
warm()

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

// A seed decides everything. Without one no two matches are alike.
{
  const run=(x,y)=>tape(5,9,[cpu(2,x),cpu(1,y)],{ticks:1200})
  const one=run(7,8),again=run(7,8)
  assert.ok(same(one.masks,again.masks)&&same(one.s,again.s),'same seed, same match')
  assert.ok(!same(one.masks,run(7,9).masks),'another seed, another match')
  const free=()=>tape(1,4,[()=>0,(s,i)=>cpuInput(s,1,i)],{ticks:700}).masks
  assert.ok(!same(free(),free()),'the same inputs do not give the same match twice')
}

// Only what is `delay` ticks old may matter. Two matches are the same up to one
// tick, then the other player does something else.
for(const [level,{delay}] of levels.entries()){
  const surprises=[bits.jab,bits.high,bits.down|bits.front,bits.special,bits.up,G|bits.jab]
  let answered=0,cases=0
  for(let k=0;k<9;k++){
    const seat=k%2,ids=[1+k,1+(k*5+3)%12]
    const run=(at,press,ticks)=>{
      const roll=dice(k),free=[]
      let idea=0
      const foe=(s,i)=>{
        const me=s.fighters[i],gap=s.fighters[1-i].x-me.x
        if(!(s.tick%12))idea=Math.abs(gap)>1.3?gap>0?R:L:roll()<.4?G:0
        if(s.phase==='fight'&&!me.stun&&['idle','walk','guard'].includes(me.move)&&Math.abs(gap)<1.6)free.push(s.tick)
        return s.tick>=at&&s.tick<at+20?press:idea
      }
      const players=seat?[foe,cpu(level,k)]:[cpu(level,k),foe]
      return {free,masks:tape(...ids,players,{ticks}).masks.map(m=>m[seat])}
    }
    const calm=run(Infinity,0,650)
    for(const share of [.25,.6]){
      const at=calm.free[Math.floor(calm.free.length*share)],other=run(at,surprises[cases++%surprises.length],at+delay+50)
      const first=other.masks.findIndex((m,i)=>i<calm.masks.length&&m!==calm.masks[i])
      if(first<0)continue
      // The input of one tick shows in the state of the next.
      assert.ok(first>at+delay,'level '+level+' answered after '+(first-at)+' ticks')
      answered++
    }
  }
  assert.ok(answered>cases/3,'level '+level+' does answer: '+answered+' of '+cases)
}

// Every fighter on hard, in one long evening. Everything on the move list has
// its place, the masks are clean, nobody trembles or freezes, and thinking is
// cheap.
{
  const seen=new Set(),skills=new Set(),tapes=[],start=used()
  const list=[...Object.keys(strikes),'throw','toss','tech','block','special','jump','dash','back']
  const missing=()=>[...list.filter(move=>!seen.has(move)),...skills.size<12?['some signature move']:[]]
  let ticks=0,switched=0
  // What is still missing after a match for everybody gets another chance.
  for(let n=0;n<6||n<36&&missing().length;n++){
    const a=1+n%12,players=[cpu(2,n),cpu(2,n+40)],s=createMatch(a,13-a),masks=[],side=[0,0],when=[0,0],still=[0,0]
    while(s.phase!=='over'){
      const now=players.map((p,i)=>p(s,i))
      now.forEach((m,i)=>{
        assert.ok(Number.isInteger(m)&&m>=0&&m<2048,'mask '+m)
        assert.ok((m&(L|R))!==(L|R),'left and right at once')
        if(s.phase!=='fight')assert.equal(m,0,'silent between rounds')
        const way=m&(L|R)
        if(!way)return
        assert.ok(way===side[i]||s.tick-when[i]>=7,'trembles at '+s.tick)
        side[i]=way;when[i]=s.tick
      })
      masks.push(now)
      stepMatch(s,now)
      ticks++
      const [f,g]=s.fighters
      if(f.x>g.x)switched++
      for(const e of s.fx)seen.add(e.type)
      s.fighters.forEach((f,i)=>{
        seen.add(f.move)
        if(f.move==='special')skills.add(f.id)
        still[i]=s.phase==='fight'&&f.move==='idle'&&!s.stop&&Math.abs(s.fighters[0].x-s.fighters[1].x)<1.4?still[i]+1:0
        assert.ok(still[i]<60,'stands around in range')
      })
    }
    tapes.push([a,masks])
    assert.ok(s.winner>=0||s.fighters.every(f=>f.wins),'somebody wins')
  }
  const thinking=used()-start,again=used()
  for(const [a,masks] of tapes){const s=createMatch(a,13-a);for(const m of masks)stepMatch(s,m)}
  const each=(thinking-(used()-again))/ticks/2
  assert.deepEqual(missing(),[],'never seen on hard')
  assert.ok(switched>600,'also plays from the other side')
  assert.ok(each<.1,'thinking takes '+each.toFixed(3)+' ms per tick')
}

// Easy leaves time to find the keys in every round, even to somebody who walks
// straight in.
for(let k=0;k<10;k++){
  const s=createMatch(1+k,12-k),mind=cpu(0,k)
  let start=0,first=0
  while(s.round<(k?1:3)||s.tick<start+200){
    const before=s.phase,m=mind(s,1)
    if(m&2016&&!first)first=s.tick
    stepMatch(s,[s.fighters[1].x>s.fighters[0].x?R:L,m])
    if(before!=='fight'&&s.phase==='fight'){start=s.tick;first=0}
    if(first&&s.phase==='fight')assert.ok(first-start>=90,'attacked after '+(first-start)+' ticks')
    if(s.phase==='over')break
  }
}

// Each level beats the one below from either seat, and one move is not enough
// against any but the first.
const rounds=(level,other,matches)=>{
  let won=0,all=0
  for(let k=0;k<matches;k++){
    const seat=k%2,players=[]
    players[seat]=cpu(level,k);players[1-seat]=other(k)
    for(const r of play(1+k%12,1+(k*7+4)%12,players).rounds){all++;won+=r.winner===seat}
  }
  return won/all
}
for(const [strong,weak] of [[2,1],[1,0]]){
  const share=rounds(strong,k=>cpu(weak,k+90),6)
  assert.ok(share>.65,'level '+strong+' wins '+share.toFixed(2)+' of the rounds against '+weak)
}
const again=['throw','lowkick','front','body']
assert.ok(rounds(2,k=>habits[again[k]](dice(k)),4)>.85,'a single move against hard')
assert.ok(rounds(1,k=>habits[again[k%4]](dice(k)),8)>.5,'a single move against normal')
// Nor is walking forward and drumming on the first button, which is what most
// people try first.
assert.ok(rounds(1,()=>partners.drum(),14)>.5,'drumming on the jab against normal')
// The next idea is to jump in and throw whoever waits behind the guard.
assert.ok(rounds(1,()=>partners.pounce(),14)>.5,'jumping in for a throw against normal')

// Somebody dashes in for a low kick and a sweep. Whoever has blocked the kick on
// his knees is still down there when the sweep comes. Not to see it coming is no
// reason to get up.
// Hard mostly stops the dash itself.
for(const [level,often] of [[1,20],[2,5]]){
  let held=0,rose=0
  for(let k=0;k<12;k++){
    const s=createMatch(1+k,1+(k*5+3)%12,{drill:true}),mind=cpu(level,k)
    for(let t=0,beat=0,low=false;t<3000;t++){
      const [me,foe]=s.fighters,tall=foe.move==='guard'&&!foe.low
      if(beat||Math.abs(foe.x-me.x)<2.3)beat=(beat+1)%64
      const ahead=foe.x>me.x?R:L,kick=beat>14&&beat<18?bits.front:beat>20&&beat<24?bits.high:0
      stepMatch(s,[kick?bits.down|kick:beat<3||beat===5||beat===6?ahead:0,mind(s,1)])
      for(const e of s.fx)if(e.tick===s.tick&&!e.attacker){
        if(e.type==='block'&&e.move==='lowkick')low=true
        else if(e.move==='sweep'&&low){low=false;if(e.type==='block')held++;else if(tall)rose++}
        else low=false
      }
    }
  }
  assert.ok(held>often&&rose<held*.15,'level '+level+' gets up into the sweep '+rose+' times, stays down '+held)
}

// A wound back clock, a match without memory and a drill are nothing special.
{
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
console.log('CPU OK: seeds, reaction delay, full move list, clean masks, either side, levels in order, rewinds')
