import assert from 'node:assert/strict'
import {bits,createMatch,stepMatch} from '../src/combat.js'
import {clips,strikes,gauge,hop} from '../src/arsenal.js'
import {maskOfWay} from '../src/commands.js'
import {pacer,snapshot,tween} from '../src/pace.js'
import {watcher} from '../src/sound-watch.js'
import {cues} from '../src/sound-effects.js'
import {kits,movesOf,own} from '../src/kits.js'
import {shows} from '../src/kits/shows.js'
import {player as doing} from '../src/hands.js'
import {songs,fights,pairing} from '../src/sound-songs.js'
import {arrange,pickup,strokes} from '../src/sound-arranger.js'
import {isDrum} from '../src/sound-instruments.js'
import {player as musicians} from '../src/music.js'
import {commentary} from '../src/commentary.js'
import {hands as fingers,random} from './random.mjs'

const contacts=['hit','ko','block','just','parry','armor','grab','tech','land','thud','super','clash','fade','warp','heal','reflect','swallow']
const verdicts=['won','lost','draw','victory','defeat']
function copy(v){
  if(!v||typeof v!=='object')return v
  const out=Array.isArray(v)?[]:{}
  for(const k in v)out[k]=copy(v[k])
  return out
}
// Somebody who presses everything, seen from the whole match.
const player=(seat,seed)=>{const hand=fingers(random(seed));return s=>hand(s.fighters[seat],s.fighters[1-seat])}
// A shot and a fist of the same fighter may arrive on one tick. That is one sound,
// and so are two bodies that meet the floor.
const striking=new Set(['hit','ko','block','just','parry','armor','grab'])
const kin=e=>striking.has(e.type)?'blow'+e.attacker:e.type==='land'?'floor'+e.attacker:e.type==='thud'?'floor'+(1-e.attacker):e.type
const once=list=>[...new Map(list.filter(e=>contacts.includes(e.type)&&!e.quiet).map(e=>[kin(e)+'@'+e.tick,e])).values()]
// Listens to drawn states and writes down what would sound and when.
function ears(){
  const log=[],scenes=[],moods=[]
  let tick=0
  const w=watcher({
    play:(name,options={})=>{
      assert.ok(name==='signature'?shows[options.id].sounds[options.skill]?.[options.step]:cues[name],'no recipe for '+name)
      // What stands on the stage may be struck and break with a sound of its own.
      const [,fate]=/\.(struck|broken|driven)$/.exec(options.skill)||[]
      const entry={...options,name:fate?{struck:'clash',broken:'fade',driven:'reflect'}[fate]:name,tick,cut:false}
      log.push(entry)
      return {cut(){entry.cut=true}}
    },
    scene:(name,info)=>scenes.push({name,...info,tick}),
    mood:level=>moods.push(level),
  })
  return {log,scenes,moods,quiet:w.quiet,forget:w.forget,
    count:(...names)=>log.filter(e=>names.includes(e.name)).length,
    listen(s,options){
      tick=s.tick
      const from=log.length
      w.listen(s,options)
      return log.slice(from)
    }}
}
const blowsOf=list=>list.filter(e=>contacts.includes(e.name))
const types=list=>list.map(e=>e.name||e.type).sort()

// Played as it happens, every event sounds once and in its own voice. Slow
// screens show several ticks at once and must not lose anything either.
const met=new Set()
let fought=0
function fight(perFrame,a,b,...seeds){
  const s=createMatch(a,b),ear=ears(),hands=seeds.map((seed,seat)=>typeof seed==='function'?seed(s,seat):player(seat,seed))
  let truth=0,out=-1
  const swung=new Set(),strike=(s,f,i)=>f.serial+'/'+i+'/'+s.round
  for(let n=0;n<6000&&s.phase!=='over';){
    const fresh=[]
    for(let k=0;k<perFrame;k++,n++){
      stepMatch(s,hands.map(h=>h(s)))
      fresh.push(...once(s.fx.filter(e=>e.tick===s.tick)))
      s.fighters.forEach((f,i)=>{if(strikes[f.move]&&f.frame>=clips[f.move].active[0])swung.add(strike(s,f,i))})
    }
    const all=ear.listen(s,{seat:0}),heard=blowsOf(all)
    // Each strike is heard moving before it can arrive, also the tenth in a row.
    if(perFrame===1){
      for(const e of all)if(e.name==='swing')e.key=s.fighters.map((f,i)=>strikes[f.move]&&f.serial+'/'+i+'/'+s.round)
      const known=ear.log.filter(e=>e.name==='swing').slice(-6).flatMap(e=>e.key)
      s.fighters.forEach((f,i)=>{if(strikes[f.move]&&f.frame===clips[f.move].active[0])assert.ok(known.includes(strike(s,f,i)),f.move+' at '+s.tick+' made no wind')})
    }
    fresh.forEach(e=>met.add(e.type))
    truth+=fresh.length
    // One knockout a round. Whoever falls together with the other one takes a heavy blow.
    const due=fresh.map(e=>e.type!=='ko'?e:out===s.round?{type:'hit'}:(out=s.round,e))
    assert.deepEqual(types(heard),types(due),'tick '+s.tick)
  }
  assert.ok(truth>14,'only '+truth+' events in the fight of '+a+' and '+b)
  const rounds=ear.count('round'),judged=ear.count(...verdicts)
  assert.equal(ear.count('fight'),rounds)
  assert.ok(judged===rounds||judged===rounds-1,'one verdict per round')
  assert.equal(ear.count('ko','timeup'),judged+(s.phase==='round'&&!ear.log.some(e=>verdicts.includes(e.name)&&e.tick>s.tick-200)?1:0),'one end per round')
  if(perFrame===1)assert.ok(ear.count('swing')>=swung.size,swung.size+' strikes')
  fought++
}
for(const [perFrame,fights] of [[1,12],[2,6],[5,6]])for(let pair=0;pair<fights;pair++)
  fight(perFrame,1+pair,1+(pair*5+3)%12,99+pair,7+pair*3)
// What random hands seldom bring about: whoever has such a move does it again and
// again until it has happened. Only a warp may be quiet for everybody.
const rare={armor:m=>m.armor,parry:m=>m.parry,reflect:m=>m.reflect,swallow:m=>m.swallow,warp:m=>m.warp.length&&!m.quiet,heal:m=>m.gain.some(([,{hp}])=>hp)}
const insists=(move,seed)=>(s,seat)=>{
  const others=player(seat,seed),roll=random(seed*7)
  let script
  return s=>{
    if(script?.done)script=null
    if(!script&&s.phase==='fight'&&roll()<.08)script=doing(s,seat,{steps:[move],after:0})
    const mask=others(s)
    return script?script.next():mask
  }
}
for(let more=0;more<12&&!met.has('tech');more++)fight(1,1+more,12-more,insists('throw',400+more),insists('throw',500+more))
for(const [type,has] of Object.entries(rare)){
  const owners=kits.flatMap((kit,id)=>movesOf(id)?.filter(has).map(m=>[id,m.id])||[])
  if(!owners.length&&type==='warp'){met.add(type);continue}
  assert.ok(owners.length,'nobody has a move for '+type)
  for(let more=0;more<24&&!met.has(type);more++){
    const [id,move]=owners[more%owners.length]
    fight(1,type==='reflect'||type==='swallow'?1:1+more%12,id,type==='reflect'||type==='swallow'?insists('beep:1',200+more):200+more,insists(move,300+more))
  }
}
assert.deepEqual(contacts.filter(type=>!met.has(type)),[],'the fights did not produce every kind of event')
console.log('Sound: every event of '+fought+' fights heard once, at one, two and five ticks per picture')

// The picture may also be taken between two ticks, with broken numbers.
for(const hz of [50,75,144,240]){
  const s=createMatch(3,10),ear=ears(),hands=[player(0,hz),player(1,hz+1)],beat=pacer(),truth=[]
  let old
  for(let n=0;n<hz*40&&s.phase!=='over';n++){
    for(let k=beat.ticks(1/hz);k>0;k--){
      old=snapshot(s)
      stepMatch(s,hands.map(h=>h(s)))
      truth.push(...once(s.fx.filter(e=>e.tick===s.tick)))
    }
    ear.listen(tween(old,s,beat.share),{seat:0})
  }
  assert.ok(truth.length>20)
  assert.deepEqual(types(blowsOf(ear.log)),types(truth),hz+' Hz')
}
console.log('Sound: the same between ticks at 50, 75, 144 and 240 Hz')

// Online the picture runs ahead of the server. The last ticks are replayed on
// every refresh with a guess at what the opponent does, so events change their
// type, move or vanish. A knockout is only shown once the server says so: until
// then the picture stays on the contact, which is still an ordinary hit.
function online(a,b,seed,delay){
  const roll=random(seed),server=createMatch(a,b),ear=ears(),me=seed%2
  const hands=[player(0,seed*31+5),player(1,seed*17+3)]
  // What the server knew at each tick, and the inputs it was given.
  const past=[copy(server)],given=[[0,0]],truth=[]
  const known=new Map(),tally={changed:0,held:0,back:0},real={swing:0,leap:0,signature:0,ready:0},waved=new Set()
  let clock=0,base=0,shown=0
  while(server.phase!=='over'&&clock<4200){
    const masks=hands.map(h=>h(server)),was=server.fighters.map(({serial,leap,gauge,frame})=>({serial,leap,gauge,frame}))
    stepMatch(server,masks)
    server.fighters.forEach((f,i)=>{
      const fresh=f.serial!==was[i].serial,skill=f.move==='special'&&!shows[f.id].sounds?.[f.skill]&&own(f.id,f.skill,f.force)
      // A move without sounds of its own at least moves the air.
      if(skill)for(const {at,power} of skill.hits)real.swing+=(fresh?0:was[i].frame)<at-[5,7,9][power]&&f.frame>=at-[5,7,9][power]
      // So does a blow, unless it is broken off before the arm comes forward.
      const {power}=strikes[f.move]||{},wind=power!==undefined&&clips[f.move].active[0]-[5,7,9][power]
      if(wind)real.swing+=(fresh?0:was[i].frame)<wind&&f.frame>=wind
      if(fresh){real.swing+=f.move==='toss';real.signature+=f.move==='special'&&!!shows[f.id].sounds?.[f.skill]}
      real.leap+=f.leap>=hop.first&&was[i].leap<hop.first
      real.ready+=i===me&&f.gauge>=gauge.full&&was[i].gauge<gauge.full&&server.phase==='fight'
    })
    given.push(masks);past.push(copy(server))
    truth.push(...once(server.fx.filter(e=>e.tick===server.tick)))
    clock++
    // Snapshots arrive every third tick, late and unevenly.
    const late=delay+Math.floor(roll()*4)
    if(clock%3===0)base=Math.max(base,clock-late)
    const s=copy(past[Math.max(0,base)])
    // Its own clock is corrected now and then, so the picture steps back.
    const start=s.tick,ahead=clock-(roll()<.06?Math.floor(roll()*9):0)
    if(s.phase==='fight')for(let t=start+1;t<=ahead;t++){
      const guess=[...given[t]]
      guess[1-me]=given[start][1-me]
      stepMatch(s,guess)
      if(s.phase==='fight')continue
      s.phase='fight'
      for(const e of s.fx)if(e.type==='ko'&&e.tick===s.tick){e.type='hit';tally.held++}
      break
    }
    if(s.tick<shown)tally.back++
    shown=s.tick
    const heard=ear.listen(s,{seat:me}),listed=new Map()
    for(const e of once(s.fx)){
      const key=kin(e)+'@'+e.tick
      listed.set(key,[...listed.get(key)||[],e])
    }
    // Every strike on the screen makes wind, unless it is shown when it is over.
    let waves=0
    for(const [i,f] of s.fighters.entries()){
      const key=i+f.move+f.serial,{power}=strikes[f.move]||{},[first,last]=clips[f.move]?.active||[]
      if(power===undefined||waved.has(key)||!f.touch&&f.frame<first-[5,7,9][power])continue
      waved.add(key)
      waves+=!f.touch&&f.frame<=last+5
    }
    assert.ok(heard.filter(e=>e.name==='swing').length>=waves,'tick '+s.tick+': a strike without wind')
    // Never more sounds than new events, and a knockout on top.
    let fresh=0
    for(const [key,group] of listed){
      const was=known.get(key)
      if(was&&!group.some(e=>was.types.has(e.type)))tally.changed++
      fresh+=Math.max(0,group.length-(was?.count||0))
      known.set(key,{types:new Set([...was?.types||[],...group.map(e=>e.type)]),count:Math.max(was?.count||0,group.length)})
    }
    const blows=blowsOf(heard).filter(e=>!e.again)
    assert.ok(blows.length<=fresh,'tick '+s.tick+': '+types(blows)+' for '+fresh+' new events')
  }
  return {server,ear,truth,tally,real,me}
}
const sum={changed:0,held:0,back:0,true:0,heard:0},acts={}
for(let n=0;n<12;n++){
  const delay=[3,6,10,14][n%4],{server,ear,truth,tally,real,me}=online(1+n%12,1+(n*7+4)%12,n+1,delay)
  for(const k in tally)sum[k]+=tally[k]
  for(const k in real){
    const heard=k==='signature'?ear.log.filter(e=>e.name===k&&!e.step).length:ear.count(k),[a,b]=acts[k]||[0,0]
    acts[k]=[a+real[k],b+heard]
  }
  const label='online '+n+' delay '+delay
  // Whatever happened on the server was heard, in time, though perhaps as the
  // type it had when it was first shown.
  const blows=blowsOf(ear.log).filter(e=>!e.again),used=new Set()
  for(const e of truth){
    // Whatever happened just before we stopped has not reached the picture yet.
    if(server.phase!=='over'&&e.tick>server.tick-30)continue
    const k=blows.findIndex((x,i)=>!used.has(i)&&x.tick>=e.tick-4&&x.tick<=e.tick+30)
    assert.ok(k>=0,label+': '+e.type+' at '+e.tick+' stayed silent')
    used.add(k)
  }
  sum.true+=truth.length;sum.heard+=blows.length
  const kos=new Set(truth.filter(e=>e.type==='ko').map(e=>e.tick)).size
  assert.equal(ear.count('ko'),kos,label+': one knockout sound per knockout')
  // A match that was stopped in an introduction has a round that nobody has opened yet.
  if(server.phase!=='intro')assert.equal(ear.count('fight'),ear.count('round'),label)
  const said=ear.log.filter(e=>verdicts.includes(e.name)),{wins:[x,y]}={wins:server.fighters.map(f=>f.wins)}
  assert.ok(said.length>=Math.max(x,y),label)
  if(server.phase==='over'){
    const last=server.winner<0?'draw':server.winner===me?'victory':'defeat'
    assert.equal(said.at(-1).name,last,label)
  }
}
assert.ok(sum.changed>5&&sum.back>100&&sum.held>10,'the connection was bad enough to matter')
// Guesses that never came true are heard as well, but they are rare.
assert.ok(sum.heard<sum.true*1.04,'phantom sounds '+(sum.heard-sum.true))
// What the fighters do sounds once each, however often its ticks are replayed.
// A guess that still holds ↑ jumps as soon as it can, when the hand has long let go.
for(const [name,[real,heard]] of Object.entries(acts))
  assert.ok(real>5&&heard<=real*(name==='leap'?1.4:1.03)+3&&heard>real*.8,name+' happened '+real+' times and was heard '+heard+' times')
console.log('Sound: 12 online fights, '+sum.true+' events, '+sum.back+' steps back, '+sum.changed+' changed types, '+(sum.heard-sum.true)+' wrong guesses heard')
console.log('       real and heard: '+Object.entries(acts).map(([k,v])=>k+' '+v.join('/')).join(', '))

// Play until `done`, one picture per tick.
function run(s,ear,hands,done,seat=0){
  for(let n=0;n<6000&&!done(s);n++){
    stepMatch(s,hands(s,n))
    ear.listen(s,{seat})
  }
  return s
}
const idle=()=>[0,0]
const close=s=>{s.fighters[0].x=-.35;s.fighters[1].x=.35}

// Nobody moves: the clock is heard, and a drawn round has a verdict of its own.
{
  const ear=ears(),s=run(createMatch(4,9),ear,idle,s=>s.round===2&&s.phase==='fight')
  assert.deepEqual([ear.count('hurry'),ear.count('tick'),ear.count('timeup'),ear.count('draw'),ear.count('ko')],[1,9,1,1,0])
  assert.deepEqual(ear.log.filter(e=>e.name==='tick').map(e=>e.left),[9,8,7,6,5,4,3,2,1])
  // Every round starts its song at the call. Then the clock runs out: tense for
  // ten seconds, and calm when it is over.
  assert.deepEqual(ear.scenes.map(e=>e.name),['fight','fight'])
  assert.deepEqual(ear.moods,[2,0])
  run(s,ear,idle,s=>s.phase==='over')
  assert.deepEqual(ear.scenes.slice(-1).map(e=>[e.name,e.won]),[['result',null]])
}
// Both fall at once: one knockout, one ordinary blow, nobody has won.
{
  const ear=ears(),s=run(createMatch(5,5),ear,idle,s=>s.phase==='fight')
  close(s);s.fighters.forEach(f=>{f.hp=1})
  run(s,ear,(s,n)=>n<3?[bits.jab,bits.jab]:[0,0],s=>s.round===2)
  assert.deepEqual([ear.count('ko'),ear.count('hit'),ear.count('draw')],[1,1,1])
}
// Every call is heard in the very picture in which the HUD begins to show it.
{
  const names={round:['round'],final:['round'],fight:['fight'],ko:['ko'],double:['double'],time:['timeup'],draw:verdicts,win:verdicts},met=new Set()
  for(const [hp,masks] of [[[100,1],[bits.jab,0]],[[1,1],[bits.jab,bits.jab]],[[50,40],[0,0]],[[60,60],[0,0]]]){
    const ear=ears(),words=commentary(),s=createMatch(5,5)
    let shown
    for(let n=0;n<14000&&s.phase!=='over';n++){
      const began=s.phase==='intro'
      stepMatch(s,s.remaining>3595&&s.phase==='fight'?masks:[0,0])
      if(began&&s.phase==='fight'){close(s);s.fighters.forEach((f,i)=>{f.hp=hp[i]})}
      words.read(s,0)
      const all=ear.listen(s,{seat:0}).map(e=>e.name),heard=all.filter(name=>Object.values(names).flat().includes(name)),call=words.call
      if(call&&call.id!==shown){
        met.add(call.kind)
        assert.ok(heard.length===1&&names[call.kind].includes(heard[0]),call.kind+' at '+s.tick+' sounds like '+heard)
      }else assert.deepEqual(heard,[],'nothing new to read at '+s.tick+', timer '+s.timer)
      assert.equal(all.includes('perfect'),!!call?.perfect&&call.winner===0&&call.id!==shown,'a round without a scratch')
      shown=call?.id
    }
    assert.equal(s.phase,'over')
  }
  assert.deepEqual([...met].sort(),Object.keys(names).sort())
}
// The same verdict from both seats and from the stands.
for(const [seat,won,last] of [[0,'won','victory'],[1,'lost','defeat'],[-1,'won','victory']]){
  const ear=ears(),s=createMatch(1,2)
  for(const round of [1,2]){
    run(s,ear,idle,s=>s.phase==='fight',seat)
    close(s);s.fighters[1].hp=1
    run(s,ear,(s,n)=>[n<3?bits.jab:0,0],s=>s.phase==='over'||s.round>round,seat)
  }
  assert.deepEqual(ear.log.filter(e=>verdicts.includes(e.name)).map(e=>e.name),[won,last],'seat '+seat)
  assert.deepEqual(ear.scenes.at(-1).won,seat!==1)
  assert.equal(ear.count('perfect'),seat===1?0:2,'nobody is teased')
}
// The gauge is announced when it is full, and again only after it has been spent.
{
  const ear=ears(),s=run(createMatch(1,8),ear,idle,s=>s.phase==='fight'),[me]=s.fighters,last=movesOf(1).find(m=>m.super).id
  const jab=()=>{close(s);const {tick}=s;run(s,ear,(s,n)=>[n<3?bits.jab:0,0],s=>s.tick>tick+60)}
  me.gauge=gauge.full-5
  jab();jab()
  assert.equal(ear.count('ready'),1)
  close(s)
  const hand=doing(s,0,{steps:[last],after:0})
  run(s,ear,()=>[hand.next(),0],()=>hand.done)
  assert.deepEqual([ear.count('super'),me.gauge<gauge.full,ear.count('ready')],[1,true,1])
  run(s,ear,idle,s=>s.fighters.every(f=>f.move==='idle'))
  me.gauge=gauge.full-5
  jab()
  assert.equal(ear.count('ready'),2)
}
// A thumb adds the direction a moment after the button. The blow that comes out
// then is heard, the one that was given up is not.
for(const [first,then,move,wind] of [[bits.jab,bits.down,'body',1],[bits.front,bits.up,'airkick',1],[bits.jab,0,'jab',1]]){
  const ear=ears(),s=run(createMatch(1,2),ear,idle,s=>s.phase==='fight'),met=new Set()
  run(s,ear,(s,n)=>{met.add(s.fighters[0].move);return [n<2?first:n<12&&then?first|then:0,0]},s=>s.remaining<3540)
  assert.ok(met.has(move),'it became '+[...met])
  assert.equal(ear.log.filter(e=>e.name==='swing'&&!e.cut).length,wind,move)
}
// The sounds of a move are written next to its frames, not derived from them. A blow
// must have one that leads up to it, with every strength of the button.
for(const [id,kit] of kits.entries())for(const {id:move} of kit?.moves||[])for(const force of [0,1,2]){
  const skill=own(id,move,force),steps=shows[id]?.sounds?.[move],name=skill.name||move
  if(skill.kind!=='normal'&&!skill.part)assert.ok(steps?.length,name+' of '+id+' has no sound')
  if(!steps)continue
  // One button may take longer than another. What can never be heard with this one does
  // not count.
  const heard=when=>!when||when({id,skill:move,force,touch:9,clean:true,tipped:true,count:9,wait:9,lift:1,grab:true})
  for(const [frame,gain,recipe,when,seconds] of steps)
    assert.ok(frame>=1&&(frame<=skill.frames||!heard(when))&&gain>0&&typeof recipe==='function'&&(!when||typeof when==='function')&&!(seconds<=0),name+' of '+id+' at '+frame)
  for(const hit of skill.hits)if(!hit.held)
    assert.ok(steps.some(([at])=>at<=hit.at&&at>=hit.at-13),name+' of '+id+' strikes at '+hit.at+' without a sound')
}
// Practice has no rounds, no clock and no knockout.
{
  const ear=ears(),s=createMatch(6,7,{drill:true}),hand=player(0,5)
  s.phase='fight'
  run(s,ear,s=>[hand(s),0],s=>s.tick>=5400)
  assert.ok(ear.count('hit')>20)
  assert.equal(ear.count('ko','round','fight','hurry','tick','timeup',...verdicts),0)
  assert.deepEqual(ear.scenes.map(e=>e.name),['fight'])
}
// A new match starts over, whether or not the page says so.
for(const tell of [true,false]){
  const ear=ears(),fight=seed=>{const hands=[player(0,seed),player(1,seed+1)],s=createMatch(8,3);run(s,ear,s=>hands.map(h=>h(s)),s=>s.tick>=900);return s}
  fight(11)
  const first=ear.log.length,once=types(ear.log)
  if(tell)ear.quiet()
  fight(11)
  assert.deepEqual(types(ear.log.slice(first)),once,'the second match sounds like the first')
}
// Practice starts without an intro. When the page has played the lobby tune in
// between, the same pairing still gets its song back.
{
  const ear=ears()
  for(let visit=0;visit<2;visit++){
    const s=createMatch(1,2,{drill:true})
    s.phase='fight'
    run(s,ear,idle,s=>s.tick>=200)
    ear.forget()
  }
  assert.deepEqual(ear.scenes.map(e=>e.name),['fight','fight'])
}
// Late input lets a blow land earlier or later than it was first shown, or turns
// it into a block. That is still one blow, but the next one is another.
{
  const ear=ears(),s=createMatch(1,2),show=(tick,...fx)=>blowsOf(ear.listen({...copy(s),phase:'fight',tick,fx:fx.map(([type,tick,attacker=0])=>({type,tick,attacker,x:0,y:1,z:0,power:1,skill:0,move:'jab'}))})).map(e=>e.name)
  show(195)
  assert.deepEqual(show(200,['hit',200]),['hit'])
  assert.deepEqual(show(201),[],'it was taken back')
  assert.deepEqual(show(202,['hit',202]),[],'two ticks later')
  assert.deepEqual(show(201,['block',201]),[],'and blocked')
  assert.deepEqual(show(204,['block',201],['hit',204]),['hit'],'the next pulse of a flurry')
  assert.deepEqual(show(205,['block',201],['hit',204],['hit',205,1]),['hit'],'the other fighter strikes back')
  assert.deepEqual(show(206,['block',201],['hit',204],['ko',205,1]),['ko'],'which decides the round')
  assert.deepEqual(show(207,['block',201],['hit',204],['ko',205,1]),[])
}
// A landing in place of a blow is neither that blow nor silent, and a body that
// falls does not hide the blow which the replay puts on the same tick.
{
  const ear=ears(),s=createMatch(1,2),show=(tick,...fx)=>blowsOf(ear.listen({...copy(s),phase:'fight',tick,fx:fx.map(([type,tick])=>({type,tick,attacker:0,x:0,y:1,power:1,skill:0,move:'jab'}))})).map(e=>e.name)
  show(195)
  assert.deepEqual(show(200,['hit',200]),['hit'])
  assert.deepEqual(show(200,['land',200]),['land'])
  assert.deepEqual(show(202,['land',200],['hit',202]),[],'the same blow, two ticks later')
  assert.deepEqual(show(240,['thud',240]),['thud'])
  assert.deepEqual(show(240,['hit',240]),['hit'])
}
// A picture that steps back behind the start of a blow does not take its wind
// away. Only a blow that is really given up loses it.
for(const [last,cut] of [[[207,'jab',7],false],[[207,'hurt',2],true]]){
  const ear=ears(),s=createMatch(1,2)
  for(const [tick,move,frame] of [[190,'walk',29.5],[201,'jab',1],[203,'jab',3],[199,'walk',7.4],[204,'jab',4],last]){
    const c=copy(s)
    Object.assign(c,{phase:'fight',tick})
    Object.assign(c.fighters[0],{move,frame,serial:move==='jab'?5:move==='hurt'?6:4})
    ear.listen(c,{seat:0})
  }
  assert.deepEqual(ear.log.filter(e=>e.name==='swing').map(e=>e.cut),[cut],last[1])
}
// What the other one does is a guess for a few ticks. When it turns out to be another
// move, the first sound is taken back and the right one is heard.
for(const [moves,heard] of [
  [['homerun','homerun','split','split'],[['homerun',true],['split',false]]],
  [['homerun','homerun','cross','cross'],[['homerun',true],['swing',false]]],
  [['cross','cross','split','split'],[['swing',true],['split',false]]],
  [['homerun','homerun','homerun','homerun'],[['homerun',false]]]
]){
  const ear=ears(),s=createMatch(1,12)
  for(const [i,move] of ['idle',...moves].entries()){
    const c=copy(s),skill=own(12,move)?move:''
    Object.assign(c,{phase:'fight',tick:200+2*i})
    Object.assign(c.fighters[1],i?{move:skill?'special':move,skill,frame:2*i-1,serial:4}:{serial:3})
    ear.listen(c,{seat:0})
  }
  assert.deepEqual(ear.log.filter(e=>['swing','signature'].includes(e.name)&&!e.step).map(e=>[e.skill||e.name,e.cut]),heard,moves.join())
}
// Whoever joins in the middle, or comes back to the page, is not greeted with
// everything that happened in the last half second.
{
  const ear=ears(),s=createMatch(2,11),hands=[player(0,3),player(1,4)]
  for(;s.tick<5000&&(s.fx.length<2||s.fx.some(e=>e.tick>s.tick-6)||s.phase!=='fight');)stepMatch(s,hands.map(h=>h(s)))
  assert.ok(s.fx.length>1)
  assert.equal(blowsOf(ear.listen(s,{seat:0})).length,0)
  assert.equal(ear.count('round','fight'),0)
}
console.log('Sound: clock, double knockout, verdicts, refusals, practice, rematch and late arrival')

// The scores: every tune stays in its key or its chord, leans on chord notes
// where the bar is strong, and the bass starts each bar on the root.
const scale=[0,2,4,5,7,9,11],ranges={bass:[31,58],round:[28,57],lead:[55,96],second:[50,105],drive:[40,64],stab:[58,75],pad:[53,70],arp:[60,112],piano:[50,82],vibes:[60,92],brass:[50,70]}
let count=0
for(const song of [...Object.values(songs),...fights]){
  let strong=0,leaning=0
  for(const [order,name] of song.form.entries()){
    const part=song.sections[name[0]],following=song.form[(order+1)%song.form.length]
    for(const [index,bar] of part.chords.entries()){
      const chordAt=step=>bar[Math.min(bar.length-1,Math.floor(step*bar.length/16))]
      const inChord=(midi,step)=>chordAt(step).notes.some(n=>(chordAt(step).root+n)%12===midi%12)
      for(const level of [0,1,2]){
        const notes=arrange(song,{name,index,level,voice:'reed',following}),list=strokes(notes),tuned=notes.filter(n=>!isDrum(n.part))
        const where=song.name+' '+name+' bar '+index+' level '+level
        assert.ok(notes.length,where)
        for(const n of notes){
          assert.ok(Number.isInteger(n.step)&&n.step>=0&&n.step<16&&n.length>0&&n.length<=16,where)
          assert.ok(n.velocity>0&&n.velocity<=1,where+' '+n.part)
        }
        for(const {part,midi} of tuned)assert.ok(midi>=ranges[part][0]&&midi<=ranges[part][1],where+': '+part+' plays '+midi)
        assert.equal(list.reduce((n,s)=>n+s.notes.length,0),tuned.length,'no note gets lost in a chord')
        count+=notes.length
        if(level!==1||part.opening)continue
        const low=tuned.find(n=>(n.part==='bass'||n.part==='round')&&n.step===0)
        assert.equal(low.midi%12,bar[0].root,where+': the bass begins on the root')
        for(const {midi,step} of notes.filter(n=>n.part==='lead')){
          assert.ok(inChord(midi,step)||scale.includes((midi-song.key+120)%12),where+': '+midi+' is in no key')
          if(step%8===0){strong++;leaning+=inChord(midi,step)}
        }
      }
    }
  }
  assert.ok(!strong||leaning/strong>.6,song.name+' leans on '+leaning+' of '+strong)
}
for(const song of fights)for(const lead of [1,2,3])for(let i=0;i<lead;i++)assert.ok(pickup(song,i,lead).length)
// Two fighters have one key and one lead, whichever side they stand on, and the
// songs take turns.
const heard=new Set()
for(let a=1;a<13;a++)for(let b=1;b<13;b++){
  const x=pairing([a,b])
  assert.deepEqual(x,pairing([b,a]))
  const three=[0,1,2].map(bout=>pairing([a,b],bout))
  assert.equal(new Set(three.map(x=>x.song)).size,3)
  assert.ok(three.every(y=>y.shift===x.shift&&y.lead===x.lead))
  assert.ok(Math.abs(x.shift)<=2)
  heard.add(x.song.name+x.shift+x.lead)
}
assert.ok(heard.size>=24,heard.size+' variants')
console.log('Sound: '+count+' notes in place, '+heard.size+' fight songs for 78 pairings')

// The sequencer on a clock of our own: five minutes with a page that hangs every
// now and then. Nothing is late, nothing drifts, and the first call is short.
{
  let starts=[]
  const params=['gain','frequency','Q','detune','pan','delayTime','playbackRate']
  const quietly=()=>new Proxy({value:0},{get:(o,k)=>k==='value'?o.value:()=>{}})
  const node=()=>({connect:to=>to,disconnect(){},setPeriodicWave(){},stop(){},start(t){starts.push([t,ctx.currentTime])},...Object.fromEntries(params.map(k=>[k,quietly()]))})
  const ctx={currentTime:0,sampleRate:48000,createPeriodicWave:()=>({}),
    createBuffer:(_,length,rate)=>({duration:length/rate,getChannelData:()=>new Float32Array(length)})}
  for(const kind of ['Gain','Oscillator','BufferSource','BiquadFilter','Delay','ChannelSplitter','StereoPanner'])ctx['create'+kind]=node
  for(const [song,name,info] of [[songs.lobby,'lobby'],...fights.map((song,i)=>[song,'fight',{ids:[[1,2],[1,3],[2,3]][i]}])]){
    const beat=15/song.bpm,late=song.swing*beat*2
    const play=hang=>{
      const roll=random(77),band=musicians({ctx,music:node(),musicRoom:node(),crush:node})
      starts=[];ctx.currentTime=0
      band.show(name,info)
      const first=starts.length
      assert.equal(band.playing.song,song.name)
      while(ctx.currentTime<300){
        ctx.currentTime+=.1+(roll()<.03?hang:.02*roll())
        band.pump()
      }
      assert.ok(first>0&&first<starts.length/300,song.name+' writes '+first+' notes at once')
      return starts.filter(([t])=>t<300)
    }
    const notes=play(.3)
    assert.equal(notes.length,play(0).length,song.name+' loses notes')
    assert.ok(notes.every(([t,now])=>t>=now),song.name+' is late')
    const from=Math.min(...notes.map(([t])=>t))
    for(const [t] of notes){
      const off=[0,late].map(x=>(t-from-x)/beat).map(n=>Math.abs(n-Math.round(n))*beat)
      assert.ok(Math.min(...off)<1e-4,song.name+' is off the beat at '+t)
    }
  }
  // An evening of rematches: one song from the first round to the last, another
  // one in the next match, and all of them before one comes back.
  const band=musicians({ctx,music:node(),musicRoom:node(),crush:node}),evening=[]
  for(let match=0;match<4;match++){
    const rounds=[1,2,3].map(()=>{band.show('fight',{ids:[4,7],lead:1.3});return band.playing.song})
    assert.equal(new Set(rounds).size,1,'the song changes between two rounds')
    evening.push(rounds[0])
    band.show(match%2?'lobby':'result',{won:true})
  }
  assert.equal(new Set(evening.slice(0,3)).size,3,evening.join())
  assert.equal(evening[3],evening[0])
}
console.log('Sound: four songs keep time for five minutes while the page hangs now and then')
