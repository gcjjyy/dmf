// The rules everybody shares: steps, jumps, the blows of the six buttons, strings,
// guards, throws, knockdowns, rounds, and that a match can be replayed. How a move of
// somebody's own is asked for and what it may consist of is in commands.mjs, whether
// the real ones keep to the rules in kits.mjs.
import assert from 'node:assert/strict'
import {bits,createMatch,stepMatch,combatPose,wall,grabRange} from '../src/combat.js'
import {airborne,clips,crouching,hop,juggles,kicks,punches,rest,scaling,stage,strikes,traits} from '../src/arsenal.js'
import {everything} from '../src/commands.js'
import {aloft,gapOf} from '../src/contact.js'
import {fighter} from '../src/fighter.js'
import {kits,teach} from '../src/kits.js'
import {physique} from '../src/physique.js'
import {advance,alike,away,duel,events,flip,flying,free,grounded,ids,once,perform,place,player,press,record,sane,taught,until} from './ring.mjs'
import {Scene} from 'three'

const {left:L,right:R,up:U,down:D}=bits
const heavy=grounded.filter(id=>strikes[id].fell)
// What the second seat holds to guard: away from the first one, and low for what
// comes low.
const guardOf=id=>R|(strikes[id].level==='low'?D:0)
// The second seat has held something for a while and stands at `gap` again, or with his
// back to the wall. In the open whoever guards walks out of the reach of slow blows.
function ready(a,b,gap,hold,cornered=false){
  const s=duel(a,b,gap)
  if(hold)advance(s,20,0,hold)
  return place(s,gap,cornered?wall-gap/2:0)
}

// Up to the last section nobody has any moves of his own. What is checked here holds
// for all twelve, and no kit may change it.
const theirs=ids.map(id=>kits[id])
for(const kit of theirs)teach({...kit,moves:[]})

assert.throws(()=>createMatch(13,2))

// Footwork. Nobody walks through anybody, and the walls hold.
{
  const s=duel(1,1,2)
  advance(s,120,R,L)
  assert.ok(s.fighters[0].x<s.fighters[1].x)
  // Both may back away until the picture is full, and no further.
  advance(s,270,L,R)
  assert.deepEqual(s.fighters.map(f=>f.x),[-stage.apart/2,stage.apart/2])
  once(s,bits.high,60)
  assert.equal(s.fighters[1].hp,100)
  // Whoever follows gives the other one room again, up to the wall.
  advance(s,200,R,R)
  assert.equal(s.fighters[1].x,wall)
  assert.ok(s.fighters[0].x>wall-1)
  advance(s,400,L,0)
  assert.deepEqual(s.fighters.map(f=>f.x),[+(wall-stage.apart).toFixed(4),wall])
  advance(s,200,L,L)
  assert.equal(s.fighters[0].x,-wall)
}
// From the start there is room to retreat as far as the wall, though nobody
// follows.
for(const seat of [0,1]){
  const s=createMatch(1,1)
  advance(s,s.timer)
  until(s,()=>Math.abs(s.fighters[seat].x)===wall,seat?0:L,seat?R:0)
}
// Walking takes two seconds from the middle to the wall. Backwards it is only
// a little slower than forwards, and a jump leads over the head of anybody.
for(const id of ids){
  const pace=side=>{
    const s=duel(id,1,3),[me]=s.fighters,from=me.x
    advance(s,30,side)
    return Math.abs(me.x-from)*2
  }
  const ahead=pace(R),back=pace(L)
  assert.ok(ahead>1.9&&ahead<2.7,id+' walks at '+ahead)
  assert.ok(back>ahead*.8&&back<ahead,id+' retreats at '+back)
  assert.ok(wall/back>2,'room to retreat for '+id)
  // Two steps never cover more ground than the legs can reach.
  const s=duel(id,1,3),[me]=s.fighters
  stepMatch(s,[R,0])
  const frame=me.frame
  advance(s,12,R)
  assert.ok(ahead/60*32/((me.frame-frame)/12)<1.2*physique(id).leg,'the feet of '+id+' slide')
}

// Six buttons, three heights. From light to heavy a blow comes later, takes longer
// and hurts more.
for(const row of [punches,kicks])for(const [where,name] of [['standing',id=>id],['crouching',id=>crouching[id]],['airborne',id=>airborne[id]]]){
  const blows=row.map(name)
  for(const [what,of] of [['first frame',id=>clips[id].active[0]],['length',id=>clips[id].frames],['damage',id=>strikes[id].damage]])
    assert.ok(of(blows[0])<of(blows[1])&&of(blows[1])<of(blows[2]),`${where} ${blows}: ${what} ${blows.map(of)}`)
}
assert.equal(new Set([...grounded,...flying]).size,18)
for(const id of grounded){
  const s=duel(1,1,3)
  stepMatch(s,[press[id],0])
  assert.equal(s.fighters[0].move,id)
}
// Every strike touches a standing opponent up close, once, on a frame that the
// motion viewer also marks as active. A sturdy guard loses nothing to it.
for(const id of grounded){
  const s=duel(1,1,.80),[me,foe]=s.fighters,[first,last]=clips[id].active
  stepMatch(s,[press[id],0])
  advance(s,first-2)
  assert.equal(foe.hp,100,id+' early')
  until(s,()=>foe.hp<100,0,0,last-first+2)
  const hp=foe.hp,frame=me.frame
  assert.ok(frame>=first&&frame<=last,id)
  assert.ok(s.stop>0&&s.fx.some(e=>e.type==='hit'&&e.move===id&&e.power===strikes[id].power))
  advance(s,s.stop)
  assert.equal(me.frame,frame)
  advance(s,clips[id].frames)
  assert.equal(foe.hp,hp)
  for(const b of ids){
    const blocked=ready(1,b,.86,guardOf(id),true)
    stepMatch(blocked,[press[id],guardOf(id)])
    until(blocked,()=>events(blocked,'block').length,0,guardOf(id),30)
    assert.equal(blocked.fighters[1].hp,100,id+' guarded by '+b)
  }
}
// At arm's length it reaches a standing body of everybody, from the hand of
// everybody.
for(const a of ids)for(const b of ids){
  const gap=gapOf({id:a},{id:b})+.10
  for(const id of grounded){
    const s=duel(a,b,gap)
    stepMatch(s,[press[id],0])
    until(s,()=>s.fighters[1].hp<100,0,0,clips[id].active[1]+1)
  }
}
// So does every blow from a jump, for whoever chooses the right moment.
for(const a of ids)for(const b of ids)for(const button in airborne){
  const lands=[18,22,26,30].some(when=>{
    const s=duel(a,b,1.7),[me,foe]=s.fighters
    stepMatch(s,[U|R,0])
    until(s,()=>me.leap===when,R)
    stepMatch(s,[bits[button],0])
    assert.equal(me.move,airborne[button])
    until(s,()=>foe.hp<100||!me.leap)
    return foe.hp<100
  })
  assert.ok(lands,`${airborne[button]} of ${a} never reaches ${b}`)
}

// Landing a blow is worth it, having it guarded is not. Quick strikes keep the
// turn, big ones knock the victim down and are open to an answer on guard.
function advantage(id,guarded,a=1,b=1){
  const hold=guarded?guardOf(id):0,s=ready(a,b,.8,hold,guarded)
  stepMatch(s,[press[id],hold])
  until(s,()=>s.fighters[0].touch,0,hold)
  let me=0,foe=0
  for(let t=1;t<200&&!(me&&foe);t++){
    stepMatch(s,[0,0])
    if(!me&&free(s.fighters[0]))me=t
    if(!foe&&free(s.fighters[1]))foe=t
  }
  return foe-me
}
for(const id of grounded){
  const hit=advantage(id,false),block=advantage(id,true)
  if(heavy.includes(id))assert.ok(hit>20,id+' should floor the victim')
  else assert.ok(hit>=1&&hit<=6,id+' on hit '+hit)
  assert.ok(block<0,id+' on guard '+block)
  if(heavy.includes(id))assert.ok(block<=-9,id+' must be punishable, got '+block)
  else assert.ok(block>=-8,id+' too slow on guard '+block)
}
for(const id of ids)assert.equal(advantage('jab',true,1,1)-advantage('jab',true,1,id),traits[id].quick,'guard recovery of '+id)

// Strings: a blow that touched flows into a stronger one, a whiff never does.
function combo(route,a=1,b=1,gap=.84,other=0){
  const s=duel(a,b,gap),[me,foe]=s.fighters
  let step=0,hits=0,loss=0
  for(let t=0;t<260;t++){
    let mask=0
    if(step===0||step<route.length&&me.touch&&!me.queue.length&&!s.stop)mask=press[route[step++]]
    stepMatch(s,[mask,other])
    hits=Math.max(hits,foe.combo);loss=Math.max(loss,foe.loss)
  }
  return {s,hits,loss,me,foe}
}
for(const a of ids){
  const {hits,loss,me}=combo(['jab','cross','hook','high'],a)
  assert.equal(hits,4,'full string for '+a)
  assert.equal(me.best,4)
  assert.equal(me.peak,loss)
  assert.ok(loss>20&&loss<40)
  // Hands and feet mix, from light to heavy.
  assert.equal(combo(['shin','cross','front','high'],a).hits,4,'mixed string for '+a)
  assert.equal(combo(['toe','lowkick','sweep'],a).hits,3,'low string for '+a)
  // Tapping one of the light buttons is a string of its own.
  assert.equal(combo(['jab','jab','jab'],a).hits,3,'tapping jab for '+a)
  assert.equal(combo(['shin','shin','shin'],a).hits,3,'tapping shin for '+a)
}
{
  const {loss}=combo(['jab','cross','hook'])
  const plain=['jab','cross','hook'].map((id,i)=>Math.round(strikes[id].damage*scaling[i]))
  assert.equal(loss,plain.reduce((x,y)=>x+y))
  const down=combo(['hook','jab'])
  assert.equal(down.hits,1,'a string never goes back to a weaker blow')
  // Nor sideways to one of the same weight.
  for(const pair of [['jab','shin'],['hook','front'],['high','upper']])assert.equal(combo(pair).hits,1,pair.join())
  // Drumming the whole string ahead of time works like playing it in rhythm.
  for(const pace of [2,3,5])for(const route of [['jab','cross','hook'],['jab','jab','jab'],['shin','shin','shin'],['body','dig','upper'],['body','lowkick','upper']]){
    const s=duel(1,1,.8)
    let hits=0
    for(let t=0;t<130;t++){
      const k=t/pace
      stepMatch(s,[route[k]?press[route[k]]:0,0])
      hits=Math.max(hits,s.fighters[1].combo)
    }
    assert.equal(hits,3,route+' at pace '+pace)
  }
  // When the opponent slips out of the string, its last blow stays unspent.
  const broken=duel(1,1,.8)
  for(const button of [bits.jab,0,bits.cross,0,bits.hook,0])stepMatch(broken,[button,0])
  until(broken,()=>broken.fighters[0].move==='cross')
  broken.fighters[1].x+=1.6
  until(broken,()=>{assert.notEqual(broken.fighters[0].move,'hook');return free(broken.fighters[0])})
  advance(broken,30)
  assert.equal(broken.fighters[0].move,'idle')
  const whiff=duel(1,1,2.6)
  once(whiff,bits.jab,8)
  once(whiff,bits.cross,2)
  assert.equal(whiff.fighters[0].move,'jab')
  const held=duel(1,1,.8)
  advance(held,90,bits.jab)
  assert.equal(held.fx.length+held.fighters[1].combo,0)
  assert.equal(held.fighters[1].hp,95,'holding a button strikes once')
}
// Nothing links after a full recovery, so no string can loop. The press comes a
// little early, as it does from a hammering thumb, and leaves with the first tick.
for(const a of ids)for(const first of grounded.filter(id=>!heavy.includes(id)))for(const next of ['jab','shin','body','toe']){
  const s=duel(a,1,.80),[me,foe]=s.fighters
  stepMatch(s,[press[first],0])
  until(s,()=>foe.combo)
  until(s,()=>me.frame===clips[first].frames-2)
  stepMatch(s,[press[next],R])
  until(s,()=>me.move===next,0,R,4)
  for(let t=0;t<14;t++){stepMatch(s,[0,guardOf(next)]);assert.ok(foe.combo<2,first+' links into '+next+' for '+a)}
}
// Whoever guards from the first blow on gets out, whatever one or two buttons
// the other one drums on, at any speed, standing or walking.
{
  const drums={...press,jump:U},names=Object.keys(drums)
  let n=0
  for(const p of names)for(const q of names)for(const beat of [4,5,7,9,13]){
    const [a,b]=[1+n%12,1+(n*5+3)%12],s=duel(a,b,.85,{drill:true}),[me,foe]=s.fighters,walk=n++%2
    let most=0
    for(let t=0;t<260;t++){
      const mask=(t%beat<2?drums[t%(2*beat)<beat?p:q]:0)|(walk?foe.x>me.x?R:L:0)
      stepMatch(s,[mask,foe.combo||most?away(s,1):0])
      most=Math.max(most,foe.combo)
    }
    assert.ok(most<=8,`${p} and ${q} every ${beat} ticks hold ${b} for ${most} blows of ${a}`)
  }
}
// A late ↓ still changes the next blow of a string, but never into a weaker one.
for(const [first,second,late] of [['jab','hook','upper'],['cross','high','sweep'],['jab','front','lowkick'],['body','cross','dig'],['shin','cross','dig'],
  ['cross','front','front'],['dig','front','front'],['lowkick','front','front']]){
  const s=duel(1,1,.8),[me]=s.fighters
  stepMatch(s,[press[first],0])
  until(s,()=>me.touch)
  stepMatch(s,[press[second],0])
  until(s,()=>me.move===second)
  stepMatch(s,[D,0]);stepMatch(s,[0,0])
  assert.equal(me.move,late,first+', '+second+' and a late ↓')
  const up=duel(1,1,.8),[jumper]=up.fighters
  stepMatch(up,[press[first],0])
  until(up,()=>jumper.touch)
  stepMatch(up,[press[second],0])
  until(up,()=>jumper.move===second)
  stepMatch(up,[U,0]);stepMatch(up,[0,0])
  assert.equal(jumper.leap,0,'no jump out of a string')
}

// High, low, overhead and throw. Each answer beats something and loses to
// something, so no way of standing still is safe.
function meets(id,hold,a=1,b=1,gap=.86){
  const s=ready(a,b,gap,hold,true)
  once(s,press[id],clips[id].frames,hold)
  return 100-s.fighters[1].hp
}
for(const id of grounded){
  const level=strikes[id].level
  assert.equal(meets(id,D)>0,level!=='high',id+' against a crouch')
  assert.equal(meets(id,R)>0,level==='low',id+' against a standing guard')
  assert.equal(meets(id,R|D),0,id+' against a crouching guard')
}
// All of what a jump brings comes from above.
for(const button in airborne)for(const guard of [R,R|D]){
  const s=ready(1,1,1.9,guard)
  stepMatch(s,[U|R,guard])
  until(s,()=>{s.fighters[1].x=s.fighters[0].dir?s.fighters[1].x:.95;return s.fighters[0].leap===24},R,guard)
  s.fighters[1].x=s.fighters[0].x+1.05
  stepMatch(s,[bits[button],guard])
  assert.equal(s.fighters[0].move,airborne[button])
  until(s,()=>events(s).some(e=>e.attacker===0&&/hit|block|just/.test(e.type)),0,guard,30)
  assert.equal(s.fighters[1].hp<100,guard!==R,`${airborne[button]} against ${guard}`)
}

// Jumps clear the opponent. Both turn around and the match goes on mirrored.
for(const id of ids){
  const s=duel(id,1,.9),[me,foe]=s.fighters
  stepMatch(s,[U|R,0])
  let top=0,landings=0
  for(let t=0;t<70;t++){
    stepMatch(s,[0,0])
    top=Math.max(top,me.lift);landings+=events(s,'land').length
  }
  assert.ok(top>1.45,'fighter '+id+' rises '+top)
  assert.equal(landings,1)
  assert.ok(me.x>foe.x,'fighter '+id+' should land behind')
  assert.equal(me.face,-1)
  assert.equal(foe.face,1)
  assert.equal(me.lift,0)
  me.x=foe.x+.8
  once(s,bits.jab,20)
  assert.ok(foe.hp<100,'strikes work facing left')
}
// An uppercut in good time beats a jump strike, whoever jumps and whoever waits,
// and whatever he brings along.
for(const id of ids)for(const [a,b] of [[id,1],[1,id]])for(const button of id===1?Object.keys(airborne):['front','high']){
  const won=[24,27,30].filter(press=>{
    const s=duel(a,b,2.4),[me,foe]=s.fighters
    stepMatch(s,[U|R,0])
    until(s,()=>me.hp<100||foe.hp<100||!me.leap,s=>me.leap<20?R:me.leap===20?bits[button]:0,()=>me.leap===press?D|bits.hook:0)
    return me.hp<100&&foe.hp===100
  })
  assert.ok(won.length>=2,`the uppercut of ${b} against the ${airborne[button]} of ${a} wins only at ${won}`)
}
// The same with the back to the wall. Nobody fits behind there, so the jump ends
// in front.
for(const id of ids)for(const [a,b] of [[id,1],[1,id]])for(const gap of [.9,1.6]){
  const won=[16,20,24,28].filter(press=>{
    const s=duel(a,b,.9),[me,foe]=s.fighters
    foe.x=wall-.1;me.x=foe.x-gap
    stepMatch(s,[U|R,R])
    until(s,()=>me.hp<100||foe.hp<100||!me.leap,()=>me.leap<9?R:me.leap===30?bits.front:0,()=>me.leap===press?D|bits.hook:me.leap<9?R:0)
    return me.hp<100&&foe.hp===100
  })
  assert.ok(won.length>=2,'cornered, the uppercut of '+b+' against '+a+' from '+gap+' wins only at '+won)
}
// Whoever steps back to the wall under a jumper moves him aside, not in one jerk.
{
  const s=duel(1,1,.9),[me,foe]=s.fighters
  foe.x=wall-.65;me.x=foe.x-.9
  let x=me.x,most=0,aside=0
  stepMatch(s,[U|R,0])
  until(s,()=>{
    most=Math.max(most,Math.abs(me.x-x));aside+=me.x<x-.05
    x=me.x
    return !me.leap
  },R,()=>me.leap>20?R:0)
  assert.ok(aside>1&&most<.13,'moved aside on '+aside+' ticks, by '+most+' at most')
  assert.ok(me.x<foe.x)
}
// From the ground it can be struck like any other blow, from above when its
// moment is over. Guarding a jump strike does not hold anybody for long.
for(const frame of [5,16]){
  const s=duel(1,1,.8),[me,foe]=s.fighters
  Object.assign(me,{move:'upper',frame,spent:true})
  Object.assign(foe,{move:'body',frame:clips.body.active[0]-1})
  stepMatch(s,[0,0])
  assert.ok(me.hp<100,'an uppercut on frame '+frame+' against a body blow')
}
{
  const s=duel(1,1,2.1),[me,foe]=s.fighters
  stepMatch(s,[U|R,0])
  until(s,()=>me.leap===28)
  stepMatch(s,[bits.front,0])
  until(s,()=>me.leap===34)
  Object.assign(foe,{move:'upper',frame:19,spent:true})
  until(s,()=>foe.hp<100,0,0,hop.last-34)
}
for(const id of flying)assert.ok(strikes[id].block<strikes.jab.block)
// ↑ may come at any moment of another move. Held, it waits for the end of it,
// and one press makes one jump. Let go of long before, it is forgotten.
for(const mask of Object.values(press))for(const at of [6,14]){
  const jumps=hold=>{
    const s=duel(1,1,4),[me]=s.fighters
    let n=0
    for(let t=0;t<200;t++){
      stepMatch(s,[(t<3?mask:0)|(t>=at&&t<at+hold?U:0),0])
      n+=me.leap===1
    }
    return n
  }
  assert.equal(jumps(150),1,mask+' then ↑ held from tick '+at)
  if(at===6)assert.equal(jumps(2),0,mask+' then ↑ tapped on tick '+at)
}
// Asked for in the middle of a string, the jump follows the last blow.
{
  const s=duel(),[me]=s.fighters,seen=[]
  for(let t=0;t<120;t++){
    stepMatch(s,[(t<3?bits.jab:0)|(t>=5&&t<8?bits.cross:0)|(t>=6?U:0),0])
    if(seen.at(-1)!==me.move)seen.push(me.move)
  }
  assert.deepEqual(seen.slice(0,3),['jab','cross','jump'])
}
// The heading is settled on the ground.
{
  const s=duel(1,1,2.6),[me]=s.fighters,from=me.x
  advance(s,hop.first+2,U)
  until(s,()=>free(me),R)
  assert.equal(me.x,from)
  const late=duel(1,1,2.6)
  advance(late,hop.first-1,U)
  until(late,()=>free(late.fighters[0]),R)
  assert.ok(late.fighters[0].x-from>1.8,'a thumb may roll onto the direction')
}
// Off the floor within a tenth of a second, down again after two thirds.
{
  const s=duel(1,1,2.6),[me]=s.fighters
  stepMatch(s,[U,0])
  assert.equal(until(s,()=>me.lift>0),hop.first)
  assert.equal(until(s,()=>me.lift===0),hop.last-hop.first-1)
  assert.equal(until(s,()=>free(me)),hop.end-hop.last)
  assert.ok(hop.first<=6&&hop.end-hop.last<=8,'quick off the floor and quick on the feet')
}
// Whoever connects on the way down is on the feet a little sooner.
{
  const landing=gap=>{
    const s=duel(1,1,gap),[me]=s.fighters
    stepMatch(s,[U|R,0])
    until(s,()=>me.leap===30)
    stepMatch(s,[bits.front,0])
    until(s,()=>!me.lift)
    return until(s,()=>free(me))
  }
  assert.equal(landing(4)-landing(2.1),3)
}
// Whoever is said to jump higher does.
{
  const peak=id=>{
    const s=duel(id,1,3),[me]=s.fighters
    let top=0
    stepMatch(s,[U,0])
    until(s,()=>{top=Math.max(top,me.lift);return free(me)})
    return top
  }
  const ordinary=ids.find(id=>traits[id].leap===1),highest=ids.reduce((a,b)=>traits[b].leap>traits[a].leap?b:a)
  assert.ok(peak(ordinary)>1.4&&peak(highest)>peak(ordinary)*1.1)
}
// No press gets lost, whenever it comes during a jump.
for(const button of ['jab','high'])for(let t=1;t<hop.end;t++){
  const s=duel(1,1,3),[me]=s.fighters
  stepMatch(s,[U,0])
  until(s,()=>me.leap===t)
  const {serial}=me
  stepMatch(s,[bits[button],0])
  until(s,()=>me.serial>serial,0,0,hop.end-hop.last+9)
  assert.equal(me.move,t<hop.last-7?airborne[button]:button,'a press on tick '+t+' of the jump')
}
// Thumb and finger rarely land together. Up and a button within three ticks
// are a jump with a strike, whichever comes first. Later than that they are not.
for(const button in airborne)for(let gap=-3;gap<=3;gap++){
  const s=duel(1,1,3),[me]=s.fighters
  for(let t=0;t<9;t++)stepMatch(s,[(t>=Math.max(0,-gap)?U|R:0)|(t>=Math.max(0,gap)&&t<Math.max(0,gap)+3?bits[button]:0),0])
  until(s,()=>me.move===airborne[button],0,0,6)
  assert.ok(me.leap>0&&me.dir===1)
}
{
  const s=duel(1,1,3),[me]=s.fighters
  once(s,bits.jab,6)
  stepMatch(s,[U,0]);advance(s,8)
  assert.equal(me.move,'jab')
  const low=duel(1,1,3)
  stepMatch(low,[D|U|bits.hook,0])
  assert.equal(low.fighters[0].move,'upper','an uppercut is no jump')
}
// The same for ↓ and a button.
for(const button in crouching)for(const gap of [0,1,2,3,5]){
  const s=duel(1,1,3),[me]=s.fighters
  for(let t=0;t<8;t++)stepMatch(s,[(t<2?bits[button]:0)|(t>=gap?D:0),0])
  assert.equal(me.move===crouching[button],gap<=3,crouching[button]+' with ↓ '+gap+' ticks late is '+me.move)
}
// A strike thrown on the way up stays out and lands on the way down.
for(const button in airborne){
  const s=duel(1,1,2.4),[me,foe]=s.fighters
  stepMatch(s,[U|R,0])
  until(s,()=>me.leap===12)
  stepMatch(s,[bits[button],0])
  until(s,()=>foe.hp<100,0,0,hop.last-hop.first)
  assert.ok(me.leap>25&&me.leap<hop.last)
  let landings=0
  until(s,()=>{landings+=events(s,'land').length;return free(me)})
  assert.equal(landings,1,'one landing after an air strike')
}
{
  const s=duel(4,1,2.4),[me]=s.fighters
  stepMatch(s,[U|R,0])
  until(s,()=>me.leap===16)
  stepMatch(s,[bits.front,0])
  assert.equal(me.move,'airkick')
  stepMatch(s,[bits.jab,0])
  advance(s,6)
  assert.equal(me.move,'airkick','one strike per jump')
  until(s,()=>free(me))
  assert.equal(me.lift,0)
}

// Throws ignore the guard, swap sides when held back, whiff against a jump and
// can be answered in time.
for(const [a,b] of [[1,1],[7,2],[11,9],[2,11],[3,12]]){
  for(const back of [false,true]){
    const s=ready(a,b,.8,R),[me,foe]=s.fighters
    stepMatch(s,[press.throw,R])
    until(s,()=>me.move==='toss',back?L:0,R)
    assert.equal(foe.move,'held')
    until(s,()=>foe.move==='down',0,0)
    assert.ok(foe.hp<=Math.round(100-10*traits[b].tough)&&foe.hp>70)
    assert.equal(me.x<foe.x,!back,'side after '+(back?'back':'forward')+' throw '+a+' '+b)
    until(s,()=>free(foe)&&free(me))
    assert.equal(me.face,back?-1:1)
  }
}
// The guard is a step back as long as nothing threatens, but nobody walks out of
// hands that already reach for him, high or low. From further away he may.
for(const a of ids)for(const b of ids)for(const hold of [R,R|D]){
  const range=grabRange({id:a},{id:b})
  for(const [gap,caught] of [[range-.05,true],[range+.05,false]]){
    const s=ready(a,b,gap,hold)
    stepMatch(s,[press.throw,hold])
    until(s,()=>s.fighters[0].move!=='throw'||s.fighters[0].frame>8,0,hold)
    assert.equal(s.fighters[1].move==='held',caught,`${a} reaches for ${b} at ${gap}`)
  }
}
{
  const s=duel(1,1,.8)
  stepMatch(s,[press.throw,0])
  until(s,()=>s.fighters[1].move==='held')
  stepMatch(s,[0,press.throw])
  until(s,()=>s.fighters[1].move!=='held')
  assert.ok(events(s,'tech').length)
  assert.deepEqual(s.fighters.map(f=>f.hp),[100,100])
  for(const a of ids)for(const b of ids)assert.ok(grabRange({id:a},{id:b})<1.35,a+' holds '+b+' from too far')
  const jumped=duel(1,1,.8)
  advance(jumped,9,0,U)
  once(jumped,press.throw,40)
  assert.equal(jumped.fighters[1].hp,100)
  // Nor does it reach somebody whose own move has taken him off the floor.
  taught([{id:'leap',command:'236',buttons:'punch',frames:44,leap:[[8,.05,.01,.0046]],land:36}],()=>{
    const seen=new Set()
    for(let frame=1;frame<40;frame++){
      const s=duel(1,7,.8),[me,foe]=s.fighters
      Object.assign(foe,{move:'special',skill:'leap',frame:1})
      until(s,()=>foe.frame===frame)
      Object.assign(me,{move:'throw',frame:4,x:foe.x-.8})
      stepMatch(s,[0,0])
      assert.equal(foe.move!=='held',aloft(foe),'a throw on frame '+frame+' of a leap')
      seen.add(foe.move)
    }
    assert.equal(seen.size,2)
  },7)
  const both=duel(1,1,.8)
  advance(both,8,press.throw,press.throw)
  assert.ok(both.fx.some(e=>e.type==='tech'))
  assert.deepEqual(both.fighters.map(f=>f.move),['back','back'])
  // Both light buttons are a throw as well. Two thumbs rarely land on the same tick.
  for(const [first,second] of [[bits.jab,bits.shin],[bits.shin,bits.jab]])for(const late of [0,1,2,3,4]){
    const thumbs=duel(1,1,.8)
    if(late)advance(thumbs,late,first)
    stepMatch(thumbs,[first|second,0])
    assert.equal(thumbs.fighters[0].move==='throw',late<=3,'second thumb '+late+' ticks late')
    // A button that is still down from the blow before is no thumb at all.
    const held=duel(1,1,3),[me]=held.fighters
    advance(held,2,first)
    until(held,()=>free(me),first)
    advance(held,late,first)
    advance(held,3,first|second)
    assert.equal(press[me.move],second)
  }
  // Whoever reaches back within three tenths of a second gets free, and nobody is too
  // quick for it.
  for(let late=1;late<=22;late++){
    const s=duel(1,1,.8)
    let out=''
    for(let t=0;t<40&&!out;t++){
      stepMatch(s,[t<3?press.throw:0,t>=late&&t<late+3?press.throw:0])
      out=events(s,'tech').length?'tech':s.fighters[1].hp<100?'thrown':''
    }
    assert.equal(out,late<=18?'tech':'thrown','the other one reaches '+late+' ticks later')
  }
  // The escape has to come early.
  const slow=duel(1,1,.8)
  stepMatch(slow,[press.throw,0])
  until(slow,()=>slow.fighters[0].move==='toss'&&slow.fighters[0].frame===11)
  stepMatch(slow,[0,press.throw])
  until(slow,()=>slow.fighters[1].move==='down')
  assert.ok(slow.fighters[1].hp<100)
  // Whoever recovers from a blow or gets up cannot be held at once.
  for(const [button,over] of [[bits.jab,f=>f.stun===1],[press.upper,f=>f.move==='rise'&&f.frame===rest.rise]]){
    const s=duel(1,1,.8),[me,foe]=s.fighters
    stepMatch(s,[button,0])
    until(s,()=>over(foe)&&!s.stop)
    Object.assign(me,{move:'throw',frame:4,x:foe.x-.8})
    advance(s,3)
    assert.equal(me.move,'throw')
    assert.notEqual(foe.move,'held')
  }
  // Guard stun protects from an immediate throw, so a string is not a trap.
  const stunned=ready(1,1,.8,R)
  stepMatch(stunned,[bits.jab,R])
  until(stunned,()=>stunned.fighters[1].stun,0,R)
  stunned.fighters[0].move='throw';stunned.fighters[0].frame=4
  advance(stunned,stunned.stop+4,0,R)
  assert.notEqual(stunned.fighters[1].move,'held')
}

// Dashes come from two taps. A backstep starts untouchable.
function doubleTap(s,side){
  stepMatch(s,[side,0]);stepMatch(s,[0,0]);stepMatch(s,[side,0]);stepMatch(s,[0,0])
}
{
  const s=duel(1,1,3),[me]=s.fighters,from=me.x
  doubleTap(s,R)
  assert.equal(me.move,'dash')
  until(s,()=>free(me))
  assert.ok(me.x-from>1.2)
  const far=me.x
  doubleTap(s,L)
  assert.equal(me.move,'back')
  assert.ok(me.safe>0)
  until(s,()=>free(me))
  assert.ok(far-me.x>1.1)
  const slow=duel(1,1,3)
  stepMatch(slow,[R,0]);advance(slow,20);stepMatch(slow,[R,0]);stepMatch(slow,[0,0])
  assert.equal(slow.fighters[0].move,'idle')
  const evade=duel(1,1,.8)
  stepMatch(evade,[L,0]);stepMatch(evade,[0,bits.jab]);stepMatch(evade,[L,0])
  advance(evade,12)
  assert.equal(evade.fighters[0].hp,100)
  const rush=duel(1,1,2.2)
  doubleTap(rush,R)
  advance(rush,8)
  stepMatch(rush,[bits.jab,0])
  assert.equal(rush.fighters[0].move,'jab','a dash flows into a strike')
  // Whoever holds back in the middle of a rush is not carried on into a fist.
  const brake=duel(1,1,2.2)
  doubleTap(brake,R)
  advance(brake,8)
  stepMatch(brake,[L,0])
  assert.notEqual(brake.fighters[0].move,'dash')
}

// Knockdown: launched, floored, back on the feet. Never struck while down.
{
  const s=duel(1,1,.8),[me,foe]=s.fighters
  stepMatch(s,[press.upper,0])
  until(s,()=>foe.move==='air')
  let top=0
  until(s,()=>{top=Math.max(top,foe.lift);return foe.move==='down'})
  assert.ok(top>.5)
  const hp=foe.hp
  const time=until(s,()=>free(foe),()=>s.tick%9?0:bits.front)
  assert.ok(time>=rest.down+rest.rise-1)
  assert.equal(foe.hp,hp)
  assert.equal(foe.lift,0)
  // What launches is a good place for a move of his own. He still lands.
  taught([{id:'lift',command:'623',buttons:'punch',frames:40,hits:[{at:6,to:14,box:[0,1.6,0,2.4],damage:12,fell:[.05,.03]}]}],()=>{
    const s=duel(5,1,.84),[me,foe]=s.fighters
    stepMatch(s,[bits.hook,0])
    until(s,()=>me.touch&&!s.stop)
    stepMatch(s,[press.upper,0])
    until(s,()=>me.move==='upper'&&me.touch)
    perform(s,0,'lift')
    const [last]=record(s,'hit',()=>foe.move==='down')
    assert.ok(last.combo===3&&last.skill==='lift')
    assert.ok(foe.loss>25)
  },5)
  // Struck in the air means falling, and every further launch is a lower one.
  const caught=duel(1,1,.9)
  stepMatch(caught,[0,U])
  until(caught,()=>caught.fighters[1].leap===hop.first+3)
  Object.assign(caught.fighters[0],{move:'front',frame:clips.front.active[0]-1,x:caught.fighters[1].x-1})
  until(caught,()=>caught.fighters[1].hp<100,0,0,8)
  assert.equal(caught.fighters[1].move,'air')
  const rises=[0,1].map(used=>{
    const s=duel(1,1,.8),[me,foe]=s.fighters
    if(used)Object.assign(foe,{move:'air',lift:.4,rise:.01,combo:1})
    Object.assign(me,{move:'upper',frame:clips.upper.active[0]-1,serial:1})
    until(s,()=>foe.hp<100,0,0,8)
    return foe.rise
  })
  assert.ok(rises[1]<rises[0])
  assert.ok(juggles<=3,'nobody is kept in the air')
  for(const used of [juggles-1,juggles]){
    const s=duel(1,1,.8),[,foe]=s.fighters
    Object.assign(foe,{move:'air',lift:.5,rise:.03,combo:1,juggle:used})
    once(s,bits.jab,12)
    assert.equal(foe.hp<100,used<juggles,'body in the air struck '+used+' times')
  }
}

// Counter, punish, trade and just guard.
{
  const s=duel(1,1,.8)
  stepMatch(s,[0,bits.high])
  advance(s,4)
  stepMatch(s,[bits.jab,0])
  until(s,()=>s.fighters[1].hp<100)
  assert.equal(s.fighters[1].hp,94)
  assert.ok(s.fx.at(-1).counter&&!s.fx.at(-1).punish)
  const plain=duel(1,1,.8)
  stepMatch(plain,[bits.jab,0])
  until(plain,()=>plain.fighters[1].hp<100)
  assert.ok(!plain.fx.at(-1).counter&&!plain.fx.at(-1).punish)
  assert.equal(s.fighters[1].stun-plain.fighters[1].stun,5)
  // The same blow after a whiffed roundhouse is a punish.
  const late=duel(1,1,2.6)
  stepMatch(late,[0,press.high])
  until(late,()=>late.fighters[1].frame>clips.high.active[1]+2)
  late.fighters[0].x=late.fighters[1].x-.8
  stepMatch(late,[bits.jab,0])
  until(late,()=>late.fighters[1].hp<100,0,0,12)
  assert.ok(late.fx.at(-1).punish&&!late.fx.at(-1).counter)
  const trade=duel(1,1,.8)
  stepMatch(trade,[bits.jab,bits.jab])
  advance(trade,5)
  assert.deepEqual(trade.fighters.map(f=>f.hp),[94,94])
  // Whoever presses the way back early enough to be sure just holds a guard.
  for(const id of ids){
    const window=traits[id].just
    for(const late of [window-1,window+3]){
      const g=place(duel(1,id,.8),.8,wall-.4)
      const first=clips.hook.active[0]
      stepMatch(g,[bits.hook,0])
      advance(g,first-2-late)
      until(g,()=>g.fx.some(e=>['just','block'].includes(e.type)),0,R)
      assert.equal(g.fx.at(-1).type,late<window?'just':'block','fighter '+id+' guard '+late)
      if(late<window)assert.equal(g.fighters[1].stun,5)
    }
  }
}

// Aim follows the opponent's height, and nobody is too close to be struck. Try
// every pair from the closest stance the bodies allow.
for(const i of ids)for(const j of ids){
  for(const id of grounded){
    const s=duel(i,j,.4)
    advance(s,14,press[id]&D)
    stepMatch(s,[press[id],0])
    until(s,()=>s.fighters[1].hp<100,0,0,40)
    assert.ok(combatPose(...s.fighters).rightHand.every(Number.isFinite))
  }
}

// Everybody sways while standing. Whether a blow lands depends on the distance
// and never on the moment, and one light button alone carries three blows home.
for(const a of ids)for(const b of ids){
  for(const gap of [.7,1.1,1.5]){
    const s=duel(a,b,gap,{drill:true}),seen={}
    for(let moment=0;moment<6;moment++){
      for(const move of [...punches,...kicks]){
        const c=JSON.parse(JSON.stringify(s))
        once(c,press[move],clips[move].active[1]+1)
        ;(seen[move]||=[]).push(c.fighters[1].move!=='idle')
      }
      advance(s,32)
    }
    for(const move in seen)assert.equal(new Set(seen[move]).size,1,`${a} ${move} ${b} at ${gap}: ${seen[move]}`)
    if(gap===.7)assert.ok(Object.values(seen).every(list=>list[0]),`${a} misses ${b} close by`)
  }
  for(const gap of [.62,.9])for(const [button,string] of [['jab',punches],['shin',kicks]]){
    const s=duel(a,b,gap,{drill:true}),blows=new Set()
    for(let i=0;i<90;i++){
      stepMatch(s,[i%6<3?bits[button]:0,0])
      for(const e of events(s,'hit'))blows.add(e.move)
    }
    assert.deepEqual([...blows].slice(0,3),string,`${a} strings ${b} at ${gap}`)
  }
}

// A blow lands where the limb is drawn. Look for the greatest distance at which
// each strike still connects and compare the spark with the hand or foot.
{
  const scene=new Scene(),rig=fighter(scene,1)
  for(const [a,b] of [[1,1],[7,11],[11,7],[3,12]])for(const id of grounded){
    let hit=null
    for(let gap=2.5;gap>.8&&!hit;gap-=.03){
      const s=duel(a,b,gap),[me]=s.fighters
      stepMatch(s,[press[id],0])
      for(let t=clips[id].active[1];t>0&&!(hit=s.fx.find(e=>e.type==='hit'));t--)stepMatch(s,[0,0])
      if(!hit)continue
      const box=rig(combatPose(...s.fighters),clips[id].limb,{character:a})
      assert.ok(Math.abs(hit.x-me.x-me.face*box.x)<box.w/2+.01,id+' connects out of reach, '+a+' against '+b)
      assert.ok(Math.abs(hit.y-box.y)<.26,id+' sparks away from the limb, '+a+' against '+b)
    }
    assert.ok(hit,id+' never connects')
  }
}
// A short fighter's jab lands in the belly of a tall one, and it shows there.
for(const [a,b,part] of [[1,1,0],[7,11,3],[11,7,0]]){
  const s=duel(a,b,.9)
  stepMatch(s,[bits.jab,0])
  until(s,()=>s.fighters[1].hp<100)
  assert.equal(s.fighters[1].pain,part,a+' struck '+b)
}
// Every blow moves its victim by what the table says, and a guard gives more
// ground than a hit. One metre keeps the bodies themselves apart.
{
  const slide=(id,hold,a=1,b=1,gap=1)=>{
    const s=ready(a,b,gap,hold),[me,foe]=s.fighters
    stepMatch(s,[press[id],hold])
    // Whoever guards may be on his way out of reach. Here the blow finds him.
    until(s,()=>{foe.x=gap/2;return me.frame>=clips[id].active[0]-2},0,hold)
    until(s,()=>me.touch,0,hold)
    const x=foe.x
    advance(s,60)
    return foe.x-x
  }
  for(const id of grounded)if(!heavy.includes(id)){
    const hit=slide(id,0),guarded=slide(id,guardOf(id))
    assert.ok(Math.abs(hit/strikes[id].push/4.3-1)<.12,id+' slides the victim by '+hit)
    assert.ok(Math.abs(guarded/strikes[id].shove/4.3-1)<.12,id+' slides a guard by '+guarded)
    assert.ok(guarded>hit)
  }
  const held=(id,by=1)=>slide('front',R,by,id,.9)
  for(const id of ids){
    assert.ok(Math.abs(held(id)/held(1)-traits[id].brace)<.12,'footing of '+id)
    assert.ok(Math.abs(held(1,id)/held(1)-traits[id].reel)<.15,'weight behind the blows of '+id)
  }
}
// Legs drawn up in a jump clear a sweep.
{
  const s=duel(1,1,.9)
  advance(s,12,0,U)
  once(s,press.sweep,30)
  assert.equal(s.fighters[1].hp,100)
}

// Online play stamps inputs with ticks and tells taps from held buttons by the
// previous mask. Both must hold through every phase, hitstop and slow motion.
{
  const s=createMatch(3,8),serial=[0,0]
  for(let i=0,seed=7;i<4000&&s.phase!=='over';i++){
    seed=seed*48271%2147483647
    const masks=[i%9<5?seed&everything:0,i%7<4?(seed>>9)&everything:0],tick=s.tick
    stepMatch(s,masks)
    assert.equal(s.tick,tick+1)
    assert.deepEqual(s.fighters.map(f=>f.last),masks)
    s.fighters.forEach((f,n)=>{assert.ok(f.serial>=serial[n]);serial[n]=f.serial})
  }
  // Nobody can press a button that does not exist.
  const odd=duel(1,1,3)
  stepMatch(odd,[everything+1|bits.jab,1<<20])
  assert.deepEqual(odd.fighters.map(f=>[f.last,f.move]),[[bits.jab,'jab'],[0,'idle']])
  // Whoever holds a button before the signal acts on the first tick, in the
  // first round and in every other.
  for(const [button,move] of [[bits.high,'high'],[bits.jab,'jab'],[bits.throw,'throw'],[U,'jump']]){
    const early=createMatch(1,2)
    until(early,()=>early.phase==='fight',button)
    stepMatch(early,[button,0])
    assert.equal(early.fighters[0].move,move)
    Object.assign(early,{remaining:1})
    until(early,()=>early.phase==='intro',0,0,400)
    until(early,()=>early.phase==='fight',button,0,400)
    stepMatch(early,[button,0])
    assert.equal(early.fighters[0].move,move)
  }
  // One count per action, however long the button is held.
  const actions=(play,gap=.8)=>{
    const s=duel(1,1,gap)
    play(s)
    until(s,()=>free(s.fighters[0]))
    return s.fighters[0].serial
  }
  assert.equal(actions(s=>advance(s,60,bits.jab)),1)
  assert.equal(actions(s=>{once(s,bits.jab,30);once(s,bits.jab,30)},2.6),2)
  assert.equal(actions(s=>{once(s,bits.jab,3);once(s,bits.jab,3);once(s,bits.jab,3)}),3)
  assert.equal(actions(s=>{once(s,U,20);once(s,bits.front,3)}),2)
  assert.equal(actions(s=>doubleTap(s,R),2.6),1)
  assert.equal(actions(s=>doubleTap(s,L)),1)
}

// Feet stay planted while a guard goes down and comes up again.
for(const id of ids){
  const s=duel(8,id,1.6),d=s.fighters[1]
  Object.assign(d,{move:'guard',stun:60})
  for(let i=1;i<=6;i++){stepMatch(s,[0,R|D]);assert.equal(d.low,i)}
  assert.equal(d.move,'guard')
  const standing=combatPose({...d,low:0}),ducking=combatPose(d)
  assert.ok(standing.hip[1]>ducking.hip[1])
  for(const side of ['left','right']){
    assert.deepEqual(standing[side+'Foot'],ducking[side+'Foot'])
    assert.ok(standing[side+'Hand'][1]>ducking[side+'Hand'][1])
  }
  advance(s,6,0,R)
  assert.equal(d.low,0)
}

// The wall sends the slide back to the attacker.
{
  const s=ready(1,1,.8,R),[me,foe]=s.fighters
  foe.x=wall;me.x=wall-.8
  advance(s,4,0,R)
  const x=me.x
  stepMatch(s,[bits.front,R])
  until(s,()=>foe.stun,0,R)
  const near=me.x
  advance(s,30,0,R)
  assert.equal(foe.x,wall)
  assert.ok(near>=x&&me.x<near-.15)
}

// A drawn round counts for both, so even two statues finish their match.
{
  const s=duel()
  advance(s,3600)
  assert.equal(s.winner,-1)
  assert.equal(s.phase,'round')
  assert.deepEqual(s.fighters.map(f=>f.wins),[1,1])
  until(s,()=>s.phase==='fight',0,0,400)
  assert.equal(s.round,2)
  const decided=structuredClone(s)
  until(s,()=>s.phase==='over',0,0,4000)
  assert.equal(s.winner,-1)
  Object.assign(decided,{remaining:1}).fighters[0].hp=90
  until(decided,()=>decided.phase==='over',0,0,400)
  assert.equal(decided.winner,1)
}
// Whoever leads takes the match with a double knockout.
{
  const s=duel()
  s.remaining=1
  s.fighters[0].hp=90
  until(s,()=>s.phase==='fight'&&s.round===2,0,0,400)
  s.fighters.forEach((f,i)=>Object.assign(f,{hp:1,x:i?.4:-.4}))
  stepMatch(s,[bits.jab,bits.jab])
  until(s,()=>s.phase==='round')
  assert.equal(s.winner,-1)
  until(s,()=>s.phase==='over',0,0,400)
  assert.equal(s.winner,1)
}
// A throw counts if it took hold in time, the common one as well as one of somebody's
// own. The verdict waits for it, and nobody loses health after the verdict.
taught([{id:'coil',command:'360',buttons:'punch',frames:40,grab:{from:5,to:8,reach:.4,go:'squeeze'}},
  {id:'squeeze',part:'coil',frames:44,carry:{path:[[1,1,0,0],[30,1,.4,0]]},hits:[{at:14,held:true,damage:6},{at:30,held:true,damage:9,fell:[.04,.05]}]}],()=>{
  for(const own of [false,true])for(const [hp,winner] of [[5,0],[60,1]]){
    const s=duel(11,2,.7),[me,foe]=s.fighters
    me.hp=4;foe.hp=hp
    if(own)Object.assign(me,{move:'special',skill:'coil',frame:1})
    else stepMatch(s,[press.throw,0])
    until(s,()=>foe.move==='held')
    s.remaining=3
    until(s,()=>!s.time)
    assert.equal(foe.move,'held')
    until(s,()=>{assert.equal(s.time,0);return s.phase==='round'},0,0,60)
    assert.ok(foe.hp<hp,'the throw was worth nothing')
    assert.equal(s.winner,winner)
    const left=s.fighters.map(f=>f.hp)
    until(s,()=>s.phase!=='round'||assert.deepEqual(s.fighters.map(f=>f.hp),left),0,0,300)
  }
},11)
{
  const s=duel(1,1,.7),[,foe]=s.fighters
  foe.hp=90
  stepMatch(s,[press.throw,0])
  until(s,()=>foe.move==='held')
  s.remaining=1
  stepMatch(s,[0,press.throw]);until(s,()=>s.phase==='round',0,0,12)
  assert.deepEqual([foe.hp,s.winner],[90,0],'broken free at the bell')
}

// The blow that ends a match is played out before anybody celebrates.
{
  const s=duel()
  s.remaining=1
  Object.assign(s.fighters[0],{best:3,peak:24})
  s.fighters[1].hp=90
  advance(s,1)
  assert.equal(s.winner,0)
  until(s,()=>s.phase==='fight',0,0,400)
  assert.equal(s.round,2)
  assert.equal(s.fighters[1].hp,100)
  assert.deepEqual([s.fighters[0].best,s.fighters[0].peak],[3,24],'records outlast the round')
  s.fighters[0].x=-.4
  s.fighters[1].x=.4
  s.fighters[1].hp=1
  stepMatch(s,[bits.hook,0])
  until(s,()=>s.phase==='round')
  assert.equal(s.fighters[0].move,'hook','the winning blow stays on screen')
  assert.equal(s.fighters[1].move,'ko')
  assert.ok(s.slow>0&&s.fx.some(e=>e.type==='ko'))
  assert.ok(s.stop>=18,'the picture freezes on the last blow')
  let celebrated=false,floored=false,flown=0
  until(s,()=>{
    flown=Math.max(flown,s.fighters[1].lift)
    celebrated||=s.fighters[0].move==='win'
    floored||=s.fx.some(e=>e.type==='thud')
    return s.phase==='over'
  },0,0,400)
  assert.ok(celebrated&&floored&&flown>.3)
  assert.equal(s.fighters[0].wins,2)
  assert.equal(s.winner,0)
}

// A drill has no clock and nobody stays down.
{
  const s=duel(1,1,.8,{drill:true}),foe=s.fighters[1]
  foe.hp=3
  stepMatch(s,[bits.high,0])
  until(s,()=>foe.combo)
  assert.equal(s.phase,'fight')
  until(s,()=>foe.hp===100,0,0,400)
  assert.equal(s.time,60)
}
// Down to the last point of health, the next jab must still leave the same window
// for a follow-up. No knockout freeze or launch in a drill.
{
  const s=duel(1,1,.8,{drill:true}),foe=s.fighters[1]
  once(s,bits.jab,clips.jab.active[0]-1)
  foe.hp=1
  stepMatch(s,[0,0])
  assert.deepEqual(events(s).map(e=>e.type),['hit'])
  assert.deepEqual([foe.hp,foe.move,foe.stun,foe.loss],[1,'hurt',strikes.jab.stun,strikes.jab.damage])
  stepMatch(s,[bits.cross,0])
  until(s,()=>foe.combo===2)
  assert.equal(events(s,'hit')[0].move,'cross')
}

// Browser prediction and authoritative server can start on either side of a JSON
// snapshot, including buffered input, hitstop, throws, shots and super moves. And
// it makes no difference who sits on which side: the same hands in the other seats
// give the same match, seen in a mirror. Everybody has his own moves again.
theirs.forEach(teach)
{
  const kinds=new Set()
  let damage=0,shots=0
  for(const a of ids){
    const b=1+(a*5+2)%12,s=createMatch(a,b),clone=JSON.parse(JSON.stringify(s)),other=createMatch(b,a)
    const hands=[player(a*101),player(b*977)]
    for(let i=0;i<5000&&s.phase!=='over';i++){
      const input=hands.map((hand,seat)=>hand(s,seat))
      stepMatch(s,input)
      stepMatch(clone,input)
      stepMatch(other,[flip(input[1]),flip(input[0])])
      if(i%3===0)assert.equal(JSON.stringify(clone),JSON.stringify(s))
      sane(s,`${a} against ${b}, tick ${s.tick}:`)
      if(i%7===0)alike(s,other,`${a} against ${b} on tick ${s.tick}`)
      if(i%17===0)Object.assign(clone,JSON.parse(JSON.stringify(s)))
      for(const e of events(s))kinds.add(e.type)
      damage=Math.max(damage,...s.fighters.map(f=>100-f.hp));shots=Math.max(shots,s.shots.length)
    }
  }
  assert.ok(damage===100&&shots)
  for(const type of ['hit','block','just','grab','tech','land','thud','super','shot','ko'])assert.ok(kinds.has(type),'nobody saw a '+type)
}
console.log('Combat OK: 18 blows, strings, levels, throws, jumps, dashes, knockdowns, rounds, replay and both seats alike')
