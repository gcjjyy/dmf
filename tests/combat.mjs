import assert from 'node:assert/strict'
import {bits,createMatch,stepMatch,combatPose,wall,grabRange} from '../src/combat.js'
import {clips,strikes,skills,traits,scaling,juggles,cooldownFrames,rest,hop,stage} from '../src/arsenal.js'
import {cpuInput} from '../src/cpu.js'
import {fighter} from '../src/fighter.js'
import {physique} from '../src/physique.js'
import {Scene} from 'three'

const {left:L,right:R,up:U,down:D,guard:G}=bits
const press={jab:bits.jab,cross:bits.cross,hook:bits.hook,front:bits.front,high:bits.high,
  body:D|bits.jab,upper:D|bits.hook,lowkick:D|bits.front,sweep:D|bits.high,special:bits.special,throw:G|bits.jab}
const grounded=Object.keys(strikes).filter(id=>!strikes[id].air)
const heavy=grounded.filter(id=>strikes[id].fell)
const ids=Array.from({length:12},(_,i)=>i+1)
// What fighter 1 has left after one signature blow from full health.
const left=(id,damage)=>100-Math.round(damage*traits[id].power*traits[1].tough)

function advance(s,n,a=0,b=0){
  for(let i=0;i<n;i++)stepMatch(s,[a,b])
  return s
}
function duel(a=1,b=1,gap=.86,options){
  const s=createMatch(a,b,options)
  advance(s,s.timer)
  assert.equal(s.phase,'fight')
  s.fighters[0].x=-gap/2
  s.fighters[1].x=gap/2
  return s
}
function once(s,mask,frames,other=0){
  stepMatch(s,[mask,other])
  return advance(s,frames-1,0,other)
}
const free=f=>!f.stun&&!f.leap&&['idle','walk','guard','squat'].includes(f.move)
// Step until a condition holds. A rule that never triggers must fail loudly.
function until(s,test,a=0,b=0,limit=240){
  for(let i=0;i<limit;i++){
    if(test(s))return i
    stepMatch(s,[typeof a==='function'?a(s):a,typeof b==='function'?b(s):b])
  }
  assert.fail('condition not reached: '+test)
}
const events=(s,type)=>s.fx.filter(e=>e.tick===s.tick&&(!type||e.type===type))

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
  const blocked=duel(1,2,.86)
  once(blocked,press[id],clips[id].frames+8,G|(strikes[id].level==='low'?D:0))
  assert.equal(blocked.fighters[1].hp,100,id+' guarded')
}

// Landing a blow is worth it, having it guarded is not. Quick strikes keep the
// turn, big ones knock the victim down and are open to an answer on guard.
function advantage(id,guarded,a=1,b=1){
  const s=duel(a,b,.80),hold=guarded?G|(strikes[id].level==='low'?D:0):0
  advance(s,24,0,hold)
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
  else assert.ok(hit>=2&&hit<=6,id+' on hit '+hit)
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
  assert.equal(combo(['jab','jab','jab'],a).hits,3,'tapping jab for '+a)
}
{
  const {loss}=combo(['jab','cross','hook'])
  const plain=['jab','cross','hook'].map((id,i)=>Math.round(strikes[id].damage*scaling[i]))
  assert.equal(loss,plain.reduce((x,y)=>x+y))
  const down=combo(['hook','jab'])
  assert.equal(down.hits,1,'a string never goes back to a weaker blow')
  // Drumming the whole string ahead of time works like playing it in rhythm.
  for(const pace of [2,3,5])for(const route of [['jab','cross','hook'],['jab','jab','jab'],['body','lowkick','upper']]){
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
for(const a of ids)for(const first of grounded.filter(id=>!heavy.includes(id)))for(const next of ['jab','body']){
  const s=duel(a,1,.80),[me,foe]=s.fighters
  stepMatch(s,[press[first],0])
  until(s,()=>foe.combo)
  until(s,()=>me.frame===clips[first].frames-2)
  stepMatch(s,[press[next],G])
  until(s,()=>me.move===next,0,G,4)
  for(let t=0;t<14;t++){stepMatch(s,[0,G]);assert.ok(foe.combo<2,first+' links into '+next+' for '+a)}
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
      stepMatch(s,[mask,foe.combo||most?G:0])
      most=Math.max(most,foe.combo)
    }
    assert.ok(most<=8,`${p} and ${q} every ${beat} ticks hold ${b} for ${most} blows of ${a}`)
  }
}
// A late ↓ still changes the next blow of a string, but never into a weaker one.
for(const [first,second,late] of [['jab','hook','upper'],['cross','high','sweep'],['jab','front','lowkick'],['body','cross','cross'],['lowkick','front','front']]){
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
  const s=duel(a,b,gap)
  advance(s,24,0,hold)
  once(s,press[id],clips[id].frames,hold)
  return 100-s.fighters[1].hp
}
for(const id of grounded){
  const level=strikes[id].level
  assert.equal(meets(id,D)>0,level!=='high',id+' against a crouch')
  assert.equal(meets(id,G)>2,level==='low',id+' against a standing guard')
  assert.ok(meets(id,G|D)<=1,id+' against a crouching guard')
}
for(const guard of [G,G|D]){
  for(const button of [bits.jab,bits.front]){
    const s=duel(1,1,1.9)
    advance(s,20,0,guard)
    stepMatch(s,[U|R,guard])
    until(s,()=>s.fighters[0].leap===26,R,guard)
    stepMatch(s,[button,guard])
    advance(s,60,0,guard)
    assert.equal(s.fighters[1].hp<95,guard!==G,'air strike against '+guard)
  }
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
// An uppercut in good time beats a jump kick, whoever jumps and whoever waits.
for(const id of ids)for(const [a,b] of [[id,1],[1,id]]){
  const won=[24,27,30].filter(press=>{
    const s=duel(a,b,2.4),[me,foe]=s.fighters
    stepMatch(s,[U|R,0])
    until(s,()=>me.hp<100||foe.hp<100||!me.leap,s=>me.leap<20?R:me.leap===20?bits.front:0,()=>me.leap===press?D|bits.hook:0)
    return me.hp<100&&foe.hp===100
  })
  assert.ok(won.length>=2,'the uppercut of '+b+' against the jump of '+a+' wins only at '+won)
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
for(const id of ['airpunch','airkick'])assert.ok(strikes[id].block<strikes.jab.block)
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
// Fighter 7 jumps highest.
{
  const peak=id=>{
    const s=duel(id,1,3),[me]=s.fighters
    let top=0
    stepMatch(s,[U,0])
    until(s,()=>{top=Math.max(top,me.lift);return free(me)})
    return top
  }
  assert.ok(peak(1)>1.4&&peak(7)>peak(1)*1.1)
}
// No press gets lost, whenever it comes during a jump.
for(let t=1;t<hop.end;t++){
  const s=duel(1,1,3),[me]=s.fighters
  stepMatch(s,[U,0])
  until(s,()=>me.leap===t)
  const {serial}=me
  stepMatch(s,[bits.jab,0])
  until(s,()=>me.serial>serial,0,0,hop.end-hop.last+9)
  assert.equal(me.move,t<hop.last-7?'airpunch':'jab','a press on tick '+t+' of the jump')
}
// Thumb and finger rarely land together. Up and a button within three ticks
// are a jump with a strike, whichever comes first. Later than that they are not.
for(const [button,air] of [[bits.jab,'airpunch'],[bits.hook,'airpunch'],[bits.front,'airkick'],[bits.high,'airkick']])for(let gap=-3;gap<=3;gap++){
  const s=duel(1,1,3),[me]=s.fighters
  for(let t=0;t<9;t++)stepMatch(s,[(t>=Math.max(0,-gap)?U|R:0)|(t>=Math.max(0,gap)&&t<Math.max(0,gap)+3?button:0),0])
  until(s,()=>me.move===air,0,0,6)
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
for(const [button,move] of [[bits.jab,'body'],[bits.hook,'upper'],[bits.front,'lowkick'],[bits.high,'sweep']])for(const gap of [0,1,2,3,5]){
  const s=duel(1,1,3),[me]=s.fighters
  for(let t=0;t<8;t++)stepMatch(s,[(t<2?button:0)|(t>=gap?D:0),0])
  assert.equal(me.move===move,gap<=3,move+' with ↓ '+gap+' ticks late is '+me.move)
}
// A strike thrown on the way up stays out and lands on the way down.
for(const button of [bits.jab,bits.front]){
  const s=duel(1,1,2.1),[me,foe]=s.fighters
  stepMatch(s,[U|R,0])
  until(s,()=>me.leap===12)
  stepMatch(s,[button,0])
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
    const s=duel(a,b,.8),[me,foe]=s.fighters
    advance(s,10,0,G)
    stepMatch(s,[press.throw,G])
    until(s,()=>me.move==='toss',back?L:0,G)
    assert.equal(foe.move,'held')
    until(s,()=>foe.move==='down',0,0)
    assert.ok(foe.hp<=Math.round(100-10*traits[b].tough)&&foe.hp>70)
    assert.equal(me.x<foe.x,!back,'side after '+(back?'back':'forward')+' throw '+a+' '+b)
    until(s,()=>free(foe)&&free(me))
    assert.equal(me.face,back?-1:1)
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
  const far=duel(1,1,grabRange({id:1},{id:1})+.05)
  once(far,press.throw,40)
  assert.equal(far.fighters[1].hp,100)
  for(const a of ids)for(const b of ids)assert.ok(grabRange({id:a},{id:b})<1.35,a+' holds '+b+' from too far')
  for(const id of ids)if(id!==11)assert.ok(traits[11].clutch>traits[id].clutch&&traits[11].wrench>traits[id].wrench)
  const jumped=duel(1,1,.8)
  advance(jumped,9,0,U)
  once(jumped,press.throw,40)
  assert.equal(jumped.fighters[1].hp,100)
  // Nor does it reach a signature move that has left the floor.
  for(let frame=1;frame<45;frame++){
    const s=duel(1,7,.8),[me,foe]=s.fighters
    Object.assign(foe,{move:'special',frame,spent:true})
    Object.assign(me,{move:'throw',frame:4})
    stepMatch(s,[0,0])
    const [up,down]=skills[7].hop
    assert.equal(foe.move==='held',frame+1<up||frame+1>down,'a throw on frame '+(frame+1)+' of the hop')
  }
  const both=duel(1,1,.8)
  advance(both,8,press.throw,press.throw)
  assert.ok(both.fx.some(e=>e.type==='tech'))
  // Two thumbs rarely land on the same tick.
  const thumbs=duel(1,1,.8)
  stepMatch(thumbs,[bits.jab,0]);stepMatch(thumbs,[bits.jab|G,0])
  assert.equal(thumbs.fighters[0].move,'throw')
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
  const stunned=duel(1,1,.8)
  advance(stunned,20,0,G)
  stepMatch(stunned,[bits.jab,G])
  until(stunned,()=>stunned.fighters[1].stun,0,G)
  stunned.fighters[0].move='throw';stunned.fighters[0].frame=4
  advance(stunned,stunned.stop+4,0,G)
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
  const juggle=combo(['hook','upper','special'],5)
  assert.ok(juggle.hits===3&&juggle.loss>25)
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
    Object.assign(me,{move:'upper',frame:clips.upper.active[0]-1})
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

// Counter, just guard, armour and parry.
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
  for(const [id,window] of [[1,6],[10,9]]){
    for(const late of [window-1,window+3]){
      const g=duel(1,id,.8)
      const first=clips.hook.active[0]
      stepMatch(g,[bits.hook,0])
      advance(g,first-2-late)
      until(g,()=>g.fx.some(e=>['just','block'].includes(e.type)),0,G)
      assert.equal(g.fx.at(-1).type,late<window?'just':'block','fighter '+id+' guard '+late)
      if(late<window)assert.equal(g.fighters[1].stun,5)
    }
  }
  // Tapping the guard over and over is no way to a just guard.
  const outcome=new Set()
  for(let late=0;late<8;late++){
    const drum=duel(1,1,.8)
    for(let t=0;t<48;t++){
      stepMatch(drum,[t===24+late?bits.jab:0,t%8<4?G:0])
      events(drum).forEach(e=>outcome.add(e.type))
    }
  }
  assert.ok(outcome.has('block')&&!outcome.has('just'))
  const armour=duel(2,1,1.0)
  stepMatch(armour,[bits.special,bits.jab])
  until(armour,()=>armour.fx.some(e=>e.type==='armor'))
  assert.equal(armour.fighters[0].move,'special')
  until(armour,()=>armour.fighters[1].hp<100)
  const parry=duel(10,1)
  once(parry,bits.special,34,bits.jab)
  assert.ok(parry.fx.some(e=>e.type==='parry')||parry.fighters[0].parry)
  assert.equal(parry.fighters[0].hp,100)
  assert.equal(parry.fighters[1].hp,left(10,skills[10].parry[2]))
  const swept=duel(10,1,.9)
  stepMatch(swept,[bits.special,press.lowkick])
  until(swept,()=>swept.fighters[0].hp<100,0,0,20)
  // Both protections end. Whoever waits them out strikes a body at rest.
  for(const [id,last] of [[2,skills[2].armor[1]],[10,skills[10].parry[1]]]){
    assert.ok(last<skills[id].pulses[0][0]+4)
    const open=duel(id,1,5)
    stepMatch(open,[bits.special,0])
    until(open,()=>open.fighters[0].frame===Math.max(last,skills[id].pulses[0][0]+4))
    open.fighters[1].x=open.fighters[0].x+.9
    stepMatch(open,[0,bits.jab])
    until(open,()=>open.fighters[0].move==='hurt',0,0,12)
  }
  // Guarding costs a little health against signature moves, never the last of it.
  const thin=duel(12,1,.9)
  thin.fighters[1].hp=1
  once(thin,bits.special,60,G)
  assert.equal(thin.fighters[1].hp,1)
  assert.equal(thin.phase,'fight')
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
// and never on the moment, and the jab button alone carries three blows home.
for(const a of ids)for(const b of ids){
  for(const gap of [.7,1.1,1.5]){
    const s=duel(a,b,gap,{drill:true}),seen={}
    for(let moment=0;moment<6;moment++){
      for(const move of ['jab','cross','hook','front','high']){
        const c=JSON.parse(JSON.stringify(s))
        once(c,press[move],clips[move].active[1]+1)
        ;(seen[move]||=[]).push(c.fighters[1].move!=='idle')
      }
      advance(s,32)
    }
    for(const move in seen)assert.equal(new Set(seen[move]).size,1,`${a} ${move} ${b} at ${gap}: ${seen[move]}`)
    if(gap===.7)assert.ok(Object.values(seen).every(list=>list[0]),`${a} misses ${b} close by`)
  }
  for(const gap of [.62,.9]){
    const s=duel(a,b,gap,{drill:true}),blows=new Set()
    for(let i=0;i<60;i++){
      stepMatch(s,[i%6<3?bits.jab:0,0])
      for(const e of events(s,'hit'))blows.add(e.move)
    }
    assert.deepEqual([...blows].slice(0,3),['jab','cross','hook'],`${a} strings ${b} at ${gap}`)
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
  for(const id of ids){
    const s=duel(id,1,.9)
    for(let t=0;t<60;t++){
      stepMatch(s,[bits.special,0])
      const hit=events(s,'hit')[0],pulse=hit&&skills[id].pulses.findLast(([first])=>s.fighters[0].frame>=first)
      if(!hit||typeof pulse[3]!=='string')continue
      const limb=rig(combatPose(...s.fighters),pulse[3],{character:id})
      assert.ok(Math.abs(hit.y-limb.y-s.fighters[0].lift)<.15,'signature '+id+' sparks away from the limb')
    }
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
  const slide=(id,hold)=>{
    const s=duel(1,1,1),foe=s.fighters[1]
    advance(s,20,0,hold)
    const x=foe.x
    stepMatch(s,[press[id],hold])
    advance(s,60,0,hold)
    return foe.x-x
  }
  for(const id of grounded)if(!heavy.includes(id)){
    const hit=slide(id,0),guarded=slide(id,G|(strikes[id].level==='low'?D:0))
    assert.ok(Math.abs(hit/strikes[id].push/4.3-1)<.12,id+' slides the victim by '+hit)
    assert.ok(Math.abs(guarded/strikes[id].shove/4.3-1)<.12,id+' slides a guard by '+guarded)
    assert.ok(guarded>hit)
  }
  const held=(id,by=1)=>{
    const s=duel(by,id,.9),foe=s.fighters[1]
    advance(s,20,0,G)
    const x=foe.x
    stepMatch(s,[bits.front,G])
    advance(s,60,0,G)
    return foe.x-x
  }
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
    const masks=[i%9<5?seed%2048:0,i%7<4?(seed>>9)%2048:0],tick=s.tick
    stepMatch(s,masks)
    assert.equal(s.tick,tick+1)
    assert.deepEqual(s.fighters.map(f=>f.last),masks)
    s.fighters.forEach((f,n)=>{assert.ok(f.serial>=serial[n]);serial[n]=f.serial})
  }
  // Whoever holds a button before the signal acts on the first tick, in the
  // first round and in every other.
  for(const [button,move] of [[bits.special,'special'],[bits.jab,'jab'],[U,'jump']]){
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

// Signature moves: pulses, reach, guard rules and the cooldown.
for(const id of ids){
  const s=duel(id,1,.90),pulses=skills[id].pulses.length
  let hits=0,lift=0
  for(let i=0;i<110;i++){
    stepMatch(s,[bits.special,0])
    hits+=events(s,'hit').filter(e=>e.skill===id).length
    lift=Math.max(lift,s.fighters[1].lift)
  }
  assert.equal(hits,pulses,'signature '+id)
  assert.equal(s.fighters[0].cooldown,cooldownFrames-109)
  // The parry stance hits hard only as an answer. Everyone else always does.
  assert.ok(s.fighters[1].hp<=(skills[id].parry?88:85))
  if(id===11){
    assert.ok(lift>.8)
    assert.ok(s.fighters[0].x>s.fighters[1].x,'the coil swaps sides')
  }
  for(const hold of [G,G|D]){
    const level=skills[id].level,g=duel(id,1,.9)
    advance(g,20,0,hold)
    once(g,bits.special,70,hold)
    const safe=!skills[id].throws&&(hold===G?level!=='low':level!=='over')
    assert.equal(g.fighters[1].hp>=96,safe,'signature '+id+' against guard '+hold)
  }
}
{
  // Held, the charge becomes a beam. Let go early, it is a short quick palm.
  const beam=duel(8,1,3)
  advance(beam,40,bits.special)
  assert.equal(beam.fighters[1].hp,left(8,skills[8].pulses[0][1]))
  const dodge=duel(8,1,3)
  advance(dodge,40,bits.special,U)
  assert.equal(dodge.fighters[1].hp,100)
  const palm=duel(8,1,.9),far=duel(8,1,2)
  const early=(stepMatch(palm,[bits.special,0]),until(palm,()=>palm.fighters[1].hp<100))
  assert.ok(early<20)
  assert.equal(palm.fighters[1].hp,left(8,skills[8].quick.damage))
  once(far,bits.special,40)
  assert.equal(far.fighters[1].hp,100)
  const tip=duel(4,1,2.0),near=duel(4,1,.9)
  once(tip,bits.special,40);once(near,bits.special,40)
  assert.ok(tip.fighters[1].hp<near.fighters[1].hp)
  // A hit with the tip leaves the victim up long enough for a roundhouse.
  const chain=(gap)=>{
    const s=duel(4,1,gap),[me,foe]=s.fighters
    let most=0
    stepMatch(s,[bits.special,0])
    for(let t=0;t<110;t++){
      stepMatch(s,[me.touch&&!s.stop&&t%4===0?bits.high:0,0])
      most=Math.max(most,foe.combo)
    }
    return most
  }
  assert.equal(chain(2.0),2)
  assert.equal(chain(.9),1)
  const dull=duel(4,1,.9)
  stepMatch(dull,[bits.special,0])
  until(dull,()=>dull.fighters[0].touch)
  for(let t=0;t<20;t++){
    stepMatch(dull,[t%4?0:bits.high,0])
    assert.equal(dull.fighters[0].move,'special','no follow-up without the tip')
  }
  // Most signature moves start from beyond the reach of a jab, and whoever
  // presses in against one is not too close for it.
  for(const id of [1,2,3,4,5,6,7,8,12]){
    const s=duel(id,1,1.5)
    advance(s,60,bits.special)
    assert.ok(s.fighters[1].hp<100,'signature '+id+' from afar')
  }
  // A jump clears the ones that stay low or close, not those that rise.
  for(const id of ids){
    const s=duel(id,1,1),[me,foe]=s.fighters,first=skills[id].pulses[0][0]
    stepMatch(s,[bits.special,0])
    until(s,()=>me.frame===Math.max(1,first-21),bits.special)
    stepMatch(s,[bits.special,U])
    until(s,()=>me.frame===first+4||foe.hp<100,bits.special)
    assert.equal(foe.hp<100,[1,3,4,5,7,10].includes(id),'jump against signature '+id)
  }
  const behind=duel(8,1,2)
  advance(behind,12,bits.special)
  behind.fighters[1].x=behind.fighters[0].x-1
  advance(behind,40,bits.special)
  assert.equal(behind.fighters[1].hp,100,'signature moves strike forward')
  // The coil closes at the very moment the victim's kick lands. Both let go.
  const trade=duel(11,1,1)
  stepMatch(trade,[bits.special,0])
  until(trade,()=>trade.fighters[0].frame===skills[11].pulses[0][0]-1)
  Object.assign(trade.fighters[1],{move:'front',frame:clips.front.active[0]-1})
  stepMatch(trade,[0,0])
  assert.ok(trade.fighters.every(f=>f.hp<100))
  until(trade,()=>trade.fighters.every(free))
  // Two coils on the same tick treat both seats alike.
  const coils=duel(11,11,.8)
  stepMatch(coils,[bits.special,bits.special])
  until(coils,()=>coils.fighters[0].hp<100)
  const [one,other]=coils.fighters.map(f=>[f.move,f.hp,f.stun])
  assert.deepEqual(one,other)
  assert.equal(one[0],'hurt')
  for(const id of ids)if(!skills[id].parry){
    const s=duel(id,5,.8)
    advance(s,60,bits.special,L)
    assert.ok(s.fighters[1].hp<100,'signature '+id+' at close quarters')
  }
}
{
  // Holding the button puts the last kick of the encore off the beat.
  const beat=hold=>{
    const s=duel(3,2,.9)
    stepMatch(s,[bits.special,G])
    let n=0
    until(s,()=>{n+=events(s).filter(e=>['block','just'].includes(e.type)).length;return n===3},hold?bits.special:0,G)
    return s.tick
  }
  assert.equal(beat(true)-beat(false),skills[3].delay[1])
  // Guarded, the rush may push the opponent away with a front kick.
  const push=duel(1,2,.86)
  stepMatch(push,[bits.special,G])
  until(push,()=>push.fighters[0].touch,0,G)
  stepMatch(push,[bits.front,G])
  until(push,()=>push.fighters[0].move==='front',0,G,20)
  // The mushroom springs off the floor a second time.
  const bounce=duel(7,1,2.6)
  stepMatch(bounce,[bits.special,0])
  until(bounce,()=>bounce.fighters[0].frame===skills[7].then.jump[0]-1)
  stepMatch(bounce,[U,0])
  until(bounce,()=>bounce.fighters[0].move==='jump',0,0,6)
  // Sinking under a high strike, then grabbing out of the crouch.
  const sigh=duel(9,1,.8)
  stepMatch(sigh,[bits.special,0])
  advance(sigh,2)
  stepMatch(sigh,[0,bits.jab])
  until(sigh,()=>sigh.fighters[0].frame===14)
  assert.equal(sigh.fighters[0].hp,100)
  stepMatch(sigh,[press.throw,0])
  until(sigh,()=>sigh.fighters[1].move==='held',0,0,20)
}

// Keep feet planted as each guard lowers.
for(const id of ids){
  const s=duel(8,id,1.6),d=s.fighters[1]
  advance(s,12,0,G)
  for(let i=1;i<=6;i++){stepMatch(s,[0,G|D]);assert.equal(d.low,i)}
  const standing=combatPose({...d,low:0}),ducking=combatPose(d)
  assert.ok(standing.hip[1]>ducking.hip[1])
  for(const side of ['left','right']){
    assert.deepEqual(standing[side+'Foot'],ducking[side+'Foot'])
    assert.ok(standing[side+'Hand'][1]>ducking[side+'Hand'][1])
  }
  advance(s,27,bits.special,G)
  assert.equal(d.low,0)
  assert.equal(d.hp,traits[id].chip?99:100)
}

// The wall sends the slide back to the attacker.
{
  const s=duel(1,1,.8),[me,foe]=s.fighters
  foe.x=wall;me.x=wall-.8
  advance(s,20,0,G)
  const x=me.x
  stepMatch(s,[bits.front,G])
  until(s,()=>foe.stun,0,G)
  const near=me.x
  advance(s,30,0,G)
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
// A throw counts if it took hold in time. The verdict waits for it, and nobody
// loses health after the verdict.
for(const [a,button] of [[1,press.throw],[11,bits.special]])for(const [hp,winner] of [[5,0],[60,1]]){
  const s=duel(a,2,.7),[me,foe]=s.fighters
  me.hp=4;foe.hp=hp
  stepMatch(s,[button,0])
  until(s,()=>foe.move==='held')
  s.remaining=3
  until(s,()=>!s.time)
  assert.equal(foe.move,'held')
  until(s,()=>{assert.equal(s.time,0);return s.phase==='round'},0,0,60)
  assert.ok(foe.hp<hp,'the throw of '+a+' was worth nothing')
  assert.equal(s.winner,winner)
  const left=s.fighters.map(f=>f.hp)
  until(s,()=>s.phase!=='round'||assert.deepEqual(s.fighters.map(f=>f.hp),left),0,0,300)
}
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

// Browser prediction and authoritative server can start on either side of a
// JSON snapshot, including buffered input, hitstop, throws and CPU decisions.
for(const level of [0,1,2])for(const [a,b] of [[5,8],[11,2],[7,10]]){
  const s=createMatch(a,b),clone=JSON.parse(JSON.stringify(s))
  let damage=false
  for(let i=0;i<2500&&s.phase!=='over';i++){
    const script=[R,bits.cross,U|R,bits.high,press.throw,bits.special,D|bits.hook][Math.floor(i/30)%7]
    const input=i%30<4||script===R?script:0
    stepMatch(s,[input,cpuInput(s,level,1,{seed:a})])
    stepMatch(clone,[input,cpuInput(clone,level,1,{seed:a})])
    if(s.fighters[0].hp<100)damage=true
    assert.equal(JSON.stringify(s),JSON.stringify(clone))
    for(const f of s.fighters){
      assert.ok(Number.isFinite(f.x)&&Math.abs(f.x)<=wall&&f.lift>=0&&f.lift<2.2)
      assert.ok(f.hp>=0&&f.hp<=100&&Math.abs(f.face)===1)
    }
    if(i%17===0)Object.assign(clone,JSON.parse(JSON.stringify(s)))
  }
  assert.ok(damage)
}
console.log('Combat OK: strikes, strings, levels, throws, jumps, dashes, knockdowns, 12 signature moves, rounds and replay')
