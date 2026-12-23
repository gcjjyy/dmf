import assert from 'node:assert/strict'
import {bits,createMatch,stepMatch,cpuInput,cooldownFrames,combatPose} from '../src/combat.js'
import {moves} from '../src/motion.js'

function advance(s,n,left=0,right=0){
  for(let i=0;i<n;i++)stepMatch(s,[left,right])
  return s
}
function duel(a=1,b=1,gap=.86){
  const s=createMatch(a,b)
  advance(s,s.timer)
  assert.equal(s.phase,'fight')
  s.fighters[0].x=-gap/2
  s.fighters[1].x=gap/2
  return s
}
function inputOnce(s,mask,frames,other=0){
  stepMatch(s,[mask,other])
  return advance(s,frames-1,0,other)
}

assert.throws(()=>createMatch(13,2))
const movement=duel(1,1,2)
advance(movement,120,bits.right,bits.left)
assert.ok(movement.fighters[0].x<movement.fighters[1].x)
advance(movement,270,bits.left,bits.right)
assert.deepEqual(movement.fighters.map(f=>f.x),[-2.5,2.5])
advance(movement,60,bits.high)
assert.equal(movement.fighters[1].hp,100)

// All ordinary strikes can hit a stationary target at close distance,
// but only once, and only on a frame shared with the motion viewer.
for(const move of moves.filter(m=>m.active)){
  const s=duel(1,1,.78)
  const target=s.fighters[1]
  advance(s,move.active[0]-1,bits[move.id])
  assert.equal(target.hp,100)
  advance(s,move.active[1]-move.active[0]+1,bits[move.id])
  assert.ok(target.hp<100,move.id)
  const hp=target.hp
  const frame=s.fighters[0].frame
  assert.ok(s.stop>0&&s.fx[0].type==='hit')
  advance(s,s.stop)
  assert.equal(s.fighters[0].frame,frame)
  advance(s,move.frames)
  assert.equal(target.hp,hp)
  const blocked=duel(1,2,.91)
  inputOnce(blocked,bits[move.id],move.frames,bits.guard)
  assert.equal(blocked.fighters[1].hp,100)
}

const squat=duel()
inputOnce(squat,bits.high,40,bits.down)
assert.equal(squat.fighters[1].hp,100)
const trade=duel()
advance(trade,6,bits.jab,bits.jab)
assert.equal(trade.fx.length,2)
assert.equal(trade.fighters[1].hp,93)
assert.equal(trade.fighters[0].hp,93)
const buffered=duel(1,1,3)
advance(buffered,19,bits.jab)
inputOnce(buffered,bits.cross,4)
assert.equal(buffered.fighters[0].move,'cross')

// Targeting is determined by standing size, with reachable contact points
// even when the highest and lowest members of the roster are paired.
for(let i=1;i<=12;i++){
  for(const j of [7,11]){
    const s=duel(i,j,.80)
    inputOnce(s,bits.cross,16)
    assert.ok(s.fighters[1].hp<100,'cross '+i+' against '+j)
    const p=combatPose(...s.fighters)
    assert.ok(p.rightHand.every(Number.isFinite))
  }
}

for(let id=1;id<=12;id++){
  const s=duel(id,1,.90)
  let events=0,lift=0
  for(let i=0;i<95;i++){
    stepMatch(s,[bits.special,0])
    events+=s.fx.filter(e=>e.tick===s.tick&&e.skill===id).length
    lift=Math.max(lift,s.fighters[1].lift)
  }
  assert.equal(events,({1:2,3:3,11:2})[id]||1,'signature '+id)
  assert.equal(s.fighters[0].cooldown,cooldownFrames-94)
  assert.ok(s.fighters[1].hp<100)
  if(id===11)assert.ok(lift>.60)
}
const beam=duel(8,1,3)
inputOnce(beam,bits.special,33)
assert.equal(beam.fighters[1].hp,81)
const dodge=duel(8,1,3)
inputOnce(dodge,bits.special,33,bits.up)
assert.equal(dodge.fighters[1].hp,100)
const parry=duel(10,1)
inputOnce(parry,bits.special,34,bits.jab)
assert.ok(parry.fighters[0].parry)
assert.equal(parry.fighters[0].hp,100)
assert.equal(parry.fighters[1].hp,66)
const sweep=duel(9,1)
inputOnce(sweep,bits.special,45,bits.guard)
assert.equal(sweep.fighters[1].hp,79)
const low=duel(9,1)
inputOnce(low,bits.special,45,bits.down|bits.guard)
assert.ok(low.fighters[1].hp>=98)
const overhead=duel(12,1)
inputOnce(overhead,bits.special,45,bits.down|bits.guard)
assert.equal(overhead.fighters[1].hp,70)
const grab=duel(11,1)
inputOnce(grab,bits.special,64,bits.guard)
assert.equal(grab.fighters[1].hp,72)

// Keep feet planted as each guard lowers. A successful block can limit push,
// negate chip, or shorten recovery depending on the fighter.
for(let id=1;id<=12;id++){
  const s=duel(8,id,1.6)
  const d=s.fighters[1]
  advance(s,12,0,bits.guard)
  advance(s,6,0,bits.guard|bits.down)
  const standing=combatPose({...d,low:0}),ducking=combatPose(d)
  assert.ok(standing.hip[1]>ducking.hip[1])
  for(const side of ['left','right']){
    assert.deepEqual(standing[side+'Foot'],ducking[side+'Foot'])
    assert.ok(standing[side+'Hand'][1]>ducking[side+'Hand'][1])
  }
  advance(s,26,bits.special,bits.guard)
  assert.equal(d.low,0)
  assert.equal(d.hp,[2,6,8,9,12].includes(id)?100:99)
  assert.equal(d.stun,[5,10].includes(id)?4:8)
  assert.equal(d.push,[2,6,8,12].includes(id)?.016:.036)
}
for(const id of [9,12]){
  const s=duel(id,2)
  const [enemy]=s.fighters
  enemy.move='special'
  enemy.frame=15
  const choices=Array.from({length:100},(_,n)=>cpuInput({...s,tick:n*10},2))
  assert.ok(choices.includes(id===9?bits.down|bits.guard:bits.guard))
  assert.ok(!choices.includes(id===9?bits.guard:bits.down|bits.guard))
}

// A tie replays this round, and a second win completes the match.
const result=duel()
advance(result,3600)
assert.equal(result.winner,-1)
assert.equal(result.phase,'round')
advance(result,240)
assert.equal(result.round,1)
result.remaining=1
result.fighters[1].hp=90
advance(result,1)
assert.equal(result.winner,0)
advance(result,240)
assert.equal(result.round,2)
assert.equal(result.fighters[1].hp,100)
result.fighters[0].x=-.45
result.fighters[1].x=.45
result.fighters[1].hp=1
advance(result,140,bits.jab)
assert.equal(result.phase,'over')
assert.equal(result.fighters[0].wins,2)
assert.equal(result.winner,0)

// Browser prediction and authoritative server can start on either side
// of a JSON snapshot, including buffered input, hitstop and CPU decisions.
for(const level of [0,1,2]){
  const s=createMatch(5,8)
  const clone=JSON.parse(JSON.stringify(s))
  let damage=false
  for(let i=0;i<2500&&s.phase!=='over';i++){
    const input=[bits.right,bits.cross,0,bits.high,bits.jab,bits.special][Math.floor(i/40)%6]
    stepMatch(s,[input,cpuInput(s,level)])
    stepMatch(clone,[input,cpuInput(clone,level)])
    if(s.fighters[0].hp<100)damage=true
    assert.equal(JSON.stringify(s),JSON.stringify(clone))
    if(i%17===0)Object.assign(clone,JSON.parse(JSON.stringify(s)))
  }
  assert.ok(damage)
}
console.log('Combat OK: inputs, 5 strikes, 12 signature moves, defense, timer, rounds and replay')
