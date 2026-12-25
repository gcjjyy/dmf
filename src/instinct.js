// What the CPU opponent can do and when it does it. Every plan below is a
// generator that yields one input mask per tick. It reads `m`, the memory kept
// by cpu.js: `m.me` and `m.foe` are the fighters as the CPU believes them to be
// right now, `m.seen` is the older picture its eyes have really delivered.
import {bits,createMatch,stepMatch,grabRange,wall} from './combat.js'
import {clips,strikes,skills,traits,grab,dash,hop,rest} from './arsenal.js'
import {habits,stranger,worth,signatures,styles,against,ladder,meaty} from './tactics.js'

const {left,right,up,down,guard,special}=bits
const presses=992|up|special
const masks={jab:bits.jab,cross:bits.cross,hook:bits.hook,front:bits.front,high:bits.high,
  body:down|bits.jab,lowkick:down|bits.front,upper:down|bits.hook,sweep:down|bits.high,
  throw:guard|bits.jab,special}
export const standing=Object.keys(strikes).filter(k=>!strikes[k].air)
const everything=[...standing,'throw','leap','low','tall','step','special','drift']
const calmly=['low','tall','step','drift']
const neutral=new Set(['idle','walk','squat','guard'])
const floored=new Set(['air','down','rise'])
export const clamp=(x,min,max)=>Math.min(max,Math.max(min,x))

export function roll(m){
  m.dice=m.dice+0x6D2B79F5|0
  let t=Math.imul(m.dice^m.dice>>>15,1|m.dice)
  t=t+Math.imul(t^t>>>7,61|t)^t
  return ((t^t>>>14)>>>0)/4294967296
}
const chance=(m,p)=>roll(m)<p
const int=(m,n)=>Math.floor(roll(m)*n)
export const span=(m,[least,more])=>least+int(m,more+1)
function pick(m,weights){
  let sum=0,last=''
  for(const k in weights)if(weights[k]>0){sum+=weights[k];last=k}
  let x=roll(m)*sum
  for(const k in weights)if(weights[k]>0&&(x-=weights[k])<0)return k
  return last
}

// The longest distance at which a strike still lands on someone standing. It is
// tried out on the real rules, so it follows every change of a number or pose.
const reaches=new Map()
export function reach(a,b,move){
  const key=a+'/'+b+'/'+move
  if(!reaches.has(key)){
    const [first,last]=clips[move].active
    let best=0
    for(const frame of [first,Math.min(last,first+2)]){
      let lo=.6,hi=2.4
      for(let i=0;i<6;i++){
        const gap=(lo+hi)/2,s=createMatch(a,b),[me,foe]=s.fighters
        s.phase='fight'
        me.x=-gap/2;foe.x=gap/2
        me.move=move;me.frame=frame-1
        stepMatch(s,[0,0])
        if(foe.hp<100)lo=gap;else hi=gap
      }
      best=Math.max(best,lo)
    }
    reaches.set(key,best+strikes[move].step*traits[a].step)
  }
  return reaches.get(key)
}
const range=(a,b,move)=>move==='throw'?grabRange({id:a},{id:b}):move==='special'?signatures[a].to:reach(a,b,move)
const mine=(m,move)=>range(m.me.id,m.foe.id,move)
const theirs=(m,move)=>range(m.foe.id,m.me.id,move)
function startup(m,move){
  if(move==='throw')return grab.first
  if(move!=='special')return clips[move].active[0]
  const {pulses,quick}=skills[m.me.id]
  return palm(m)?quick.at+pulses[0][0]-quick.to:pulses[0][0]
}
// Fighter 8 only needs the charge for somebody out of reach of the palm.
const palm=m=>skills[m.me.id].quick&&m.gap<=skills[m.me.id].quick.reach-.12

// Ticks until a fighter can act again.
function busy(f){
  if(f.leap)return hop.end-f.leap
  if(f.move==='rise')return rest.rise-f.frame+1
  if(f.move==='down')return rest.down-f.frame+rest.rise+2
  if(f.move==='air')return Math.ceil((f.rise+Math.sqrt(f.rise*f.rise+.0092*f.lift))/.0046)+rest.down+rest.rise
  if(f.move==='held')return 70
  if(f.stun||neutral.has(f.move))return f.stun
  return clips[f.move]?clips[f.move].frames-f.frame:99
}
// The blow somebody is committed to: ticks until it lands, ticks until it is
// spent, and what stops it.
function blow(f){
  if(f.move==='special'){
    const {pulses,lasts=4,level='mid',throws}=skills[f.id],next=pulses.find(([at])=>at+lasts>f.frame)
    return next&&{eta:next[0]-f.frame,end:pulses.at(-1)[0]+lasts-f.frame,level:throws?'throw':level}
  }
  if(f.move==='throw')return {eta:grab.first-f.frame,end:grab.last-f.frame,level:'throw'}
  const strike=strikes[f.move],active=strike&&!strike.air&&clips[f.move].active
  return active&&f.frame<=active[1]&&{eta:active[0]-f.frame,end:active[1]-f.frame,level:strike.level}
}
export const posture=f=>f.move==='guard'?f.hold&down?'crouch':'stand':f.move==='squat'?'squat':
  f.move==='walk'&&f.dir!==f.face?'back':'still'
// What an action counts as when it is remembered as a habit.
export function habit(f){
  if(f.move==='jump'||strikes[f.move]?.air)return 'jump'
  if(f.move==='throw')return 'throw'
  if(f.move==='body'||f.move==='upper')return 'under'
  if(f.move!=='special')return strikes[f.move]?.level
  const {throws,level='mid',hop:hops}=skills[f.id]
  return throws?'throw':hops?'jump':level==='over'?'mid':level
}
const cornered=f=>wall-Math.abs(f.x)<.7&&Math.sign(f.x)!==f.face

export const copy=s=>({...s,fx:[],fighters:s.fighters.map(f=>({...f,queue:[...f.queue]}))})
export const both=(m,own,other)=>m.seat?[other,own]:[own,other]

// Plays the belief on with one more press, now or `later`, and tells what comes
// of it first. A parry or armour is not the end of the story, so those are
// passed over.
const verdicts=new Set(['hit','ko','block','just','grab'])
function imagine(m,mask,ticks,later=0){
  const s=copy(m.now)
  for(let at=1;at<=ticks;at++){
    stepMatch(s,both(m,at>later&&at<later+3?mask:0,m.guess))
    for(const e of s.fx)if(e.tick===s.tick&&verdicts.has(e.type)){
      if(e.attacker!==m.seat)return {what:'hurt',at}
      return {what:e.type==='ko'?'hit':e.type,at,tip:s.fighters[m.seat].tipped,combo:e.combo||0}
    }
  }
  return {what:'',at:ticks}
}
const attempt=(m,move)=>imagine(m,masks[move],startup(m,move)+(move==='special'&&signatures[m.me.id].answer?16:4))
const lands=(m,move)=>['hit','grab'].includes(attempt(m,move).what)
// Whether it still belongs to the same combo. Slow ones often come too late.
const links=(m,move)=>attempt(m,move).combo>1

function* wait(m,ticks,mask=0){
  for(let i=0;i<ticks;i++)yield mask
}
// A press only counts if the button was up before.
function* press(m,mask,ticks=3+int(m,3)){
  if(m.me.last&mask&presses)yield m.me.last&~presses
  yield* wait(m,ticks,mask)
}
// Presses and waits until the action is under way.
function* begin(m,mask,ticks){
  const before=m.me.serial
  yield* press(m,mask,ticks)
  for(let i=0;i<14&&m.me.serial===before;i++)yield 0
  return m.me.serial!==before
}
// What the eyes report about the action with this number: 'hit', 'block' or
// nothing yet.
function report(m,serial){
  const own=m.seen.fighters[m.seat],other=m.seen.fighters[1-m.seat]
  if(own.serial!==serial||!own.touch)return ''
  return other.move==='guard'||other.parry||other.move==='special'?'block':'hit'
}
function* outcome(m){
  const {serial}=m.me
  while(m.me.serial===serial&&busy(m.me)>0){
    const how=report(m,serial)
    if(how)return how
    yield 0
  }
  return ''
}

// Two taps. The second one counts from the tick it is seen.
function* tap(m,side){
  const go=()=>side>0?m.toward:m.away
  if(m.me.last&3)yield* wait(m,2)
  yield* wait(m,2+int(m,2),go())
  yield* wait(m,2+int(m,2))
  yield* wait(m,2,go())
  for(let i=0;i<4&&m.me.move!=='dash'&&m.me.move!=='back';i++)yield 0
}
// How far it looks. Weaker players misjudge it, by as much for a whole exchange.
const off=m=>m.gap+m.blur
// Walks up, or runs when it is far, until a distance is reached.
function* close(m,distance,ticks=55){
  if(off(m)>distance+.42&&chance(m,styles[m.me.id].dash)){
    yield* tap(m,1)
    while(m.me.move==='dash'&&(m.me.frame<dash.cancel||off(m)>distance))yield 0
    if(m.me.move==='dash')return true
  }
  for(let i=0;i<ticks&&off(m)>distance;i++){
    if(floored.has(m.foe.move))return false
    yield m.toward
  }
  return off(m)<=distance
}
// Footwork between exchanges, in steps of some length. Within reach of a fist
// a pause is better spent behind the guard, which beginners forget.
function* drift(m,ticks){
  m.mode='drift'
  const until=m.tick+ticks
  const goal=m.keep+(m.foe.cooldown?0:against[m.foe.id].keep||0)+(m.tick<m.wary?.25:0)+(roll(m)-.5)*.36
  while(m.tick<until){
    const error=m.gap-goal,side=Math.abs(error)<.14||error<0&&cornered(m.me)?0:Math.sign(error)
    // Somebody who runs is followed without a pause.
    if(side)for(let i=(error>.7?30:8)+int(m,10);i>0&&(m.gap-goal)*side>-.1;i--)yield side>0?m.toward:m.away
    const near=m.gap<danger(m)+.12,careful=near&&chance(m,m.level.cover+read(m)-read(m,'throw')*3)
    yield* wait(m,4+int(m,9),careful?guard|(ducks(m)?down:0):!near&&chance(m,.25)?down:0)
  }
}
function* backstep(m){
  m.mode='step'
  yield* tap(m,-1)
  while(m.me.move==='back')yield 0
}
// Things are going badly. Get out of reach and take it slowly for a while.
function* regroup(m){
  m.mode='regroup'
  m.nerve*=.3
  m.breath=m.wary=m.tick+60+int(m,60)
  if(m.gap<1.6&&chance(m,.7))yield* backstep(m)
  m.mode='regroup'
  const goal=Math.max(theirs(m,'front'),theirs(m,'high'))+.3
  for(let i=30+int(m,20);i>0&&m.gap<goal&&!cornered(m.me);i--)yield m.away
}

function able(m,move){
  if(move==='special')return !m.me.cooldown&&off(m)<=mine(m,move)
  return off(m)<=mine(m,move)-.02
}
// One blow, and as many more as the eyes and the level allow.
function* string(m,move,length=0){
  m.mode='string'
  const L=m.level
  while(move){
    if(!(yield* begin(m,masks[move])))return
    const how=yield* outcome(m)
    judge(m,how==='hit'?1.2:how==='block'?-.7:-1)
    if(strikes[m.me.move]?.tier>1)length++
    if(how==='hit')move=length<L.string&&chance(m,L.confirm)?onward(m):''
    else if(how==='block')move=chance(m,L.blind)?onward(m):probe(m)
    else move=''
    if(move==='special')return yield* signature(m)
  }
}
// The next blow of a string that has connected.
function onward(m){
  const next=ladder[m.me.move]||{},{likes}=styles[m.me.id],options={}
  for(const k in next)if(able(m,k))options[k]=next[k]+(likes[k]||0)*.5
  // The signature move ends a string. Early on there is still more to gain.
  const {tier}=strikes[m.me.move]||{}
  if(tier>1&&able(m,'special')&&links(m,'special'))options.special=tier>2?9:4
  return pick(m,options)
}
// Guarded. Mostly that is the end of it. Sometimes the next blow goes low, or a
// kick makes room.
function probe(m){
  const high=!(m.seen.fighters[1-m.seat].hold&down),tier=strikes[m.me.move]?.tier||9
  const options={'':9}
  if(high&&tier<2&&able(m,'lowkick'))options.lowkick=2.5
  if(high&&tier<4&&able(m,'sweep'))options.sweep=1
  if(tier<3&&able(m,'front'))options.front=.7
  return pick(m,options)
}

function* signature(m){
  m.mode='signature'
  const {quick,delay,then={}}=skills[m.me.id]
  // The charge only becomes a beam when the button stays down.
  if(!(yield* begin(m,special,quick&&!palm(m)?quick.at+6:3)))return
  const {serial}=m.me,on=()=>m.me.serial===serial&&m.me.move==='special',how=()=>report(m,serial)
  const until=function*(frame){while(on()&&m.me.frame<frame)yield 0}
  if(delay&&chance(m,.55)){
    // Hold the last kick back while they are still behind the guard.
    yield* until(delay[0]-3)
    if(how()!=='hit')while(on()&&m.me.frame<=delay[0])yield special
  }
  if(then.throw){
    // The duck looks like a sweep. Whoever crouches for it can be thrown.
    yield* until(then.throw[0]+int(m,4))
    if(on()&&m.gap<mine(m,'throw')&&!m.foe.stun&&(posture(m.foe)==='crouch'||chance(m,.45)))yield* press(m,masks.throw)
  }
  if(then.jump){
    yield* until(then.jump[0]-2)
    if(on()&&how()!=='hit'&&chance(m,.6))return yield* leap(m,chance(m,.7)?1:-1)
  }
  if(then.high||then.front){
    // A tip or a guard opens the way for a kick.
    while(on()&&(m.me.frame<25||!how())&&busy(m.me)>16)yield 0
    if(on()&&(then.high?m.me.tipped:how()==='block'||lands(m,'front')))yield* press(m,masks[then.high?'high':'front'])
  }
  while(on()&&busy(m.me)>12){
    if(how())judge(m,how()==='hit'?1.6:-2.4)
    yield 0
  }
  judge(m,-2)
}

// Only the tip of the boot lifts them off the floor. Half a step decides it,
// and the other player moves as well.
function* measure(m){
  for(let i=0;i<8;i++){
    if(imagine(m,special,startup(m,'special')+4).tip)return true
    yield* wait(m,3,m.gap>1.95?m.toward:m.away)
  }
  return false
}

// Towards them with a kick, over their head, or away.
function* leap(m,side=1){
  m.mode='leap'
  const far=m.gap>1.3,button=far||chance(m,.4)?masks.front:masks.jab
  if(!(yield* begin(m,up|(side>0?m.toward:m.away))))return
  // Whoever sits behind the guard expects the kick. Nothing comes until the
  // feet are down, and then something else.
  const empty=side>0&&far&&m.seen.fighters[1-m.seat].move==='guard'&&chance(m,.35)
  // The deeper a blow lands, the sooner the next one can follow, so it waits for
  // the last moment that still finds them. That takes practice.
  const neat=chance(m,m.level.confirm),meets=later=>/hit|block|just/.test(imagine(m,button,24,later).what)
  let met=false
  while(m.me.leap&&m.me.leap<hop.last-22)yield 0
  for(let i=0;!empty&&m.me.leap&&m.me.leap<hop.last-8;i++){
    if(i%3===0&&(met=meets(0))&&!(neat&&meets(4)))break
    yield 0
  }
  if(!m.me.leap)return
  if(!empty)yield* press(m,button)
  while(m.me.leap&&m.me.leap<hop.last)yield 0
  if(!m.me.leap)return judge(m,-2)
  // The eyes are still in the air. Whoever kicked goes on without knowing.
  if(empty)return yield* m.gap<mine(m,'throw')&&chance(m,.6)?clinch(m):string(m,'lowkick')
  if(met&&chance(m,m.level.confirm))return yield* string(m,able(m,'jab')?'jab':'cross')
  judge(m,-1)
}

function* clinch(m){
  m.mode='throw'
  if(!(yield* close(m,mine(m,'throw')-.03,50)))return
  if(m.foe.leap||m.foe.slip>grab.first)return
  yield* press(m,masks.throw)
  // Holding back sends them over the shoulder, out of the corner.
  const back=cornered(m.me)||chance(m,.25)
  for(let i=0;i<14;i++)yield back?m.away:0
  judge(m,m.me.move==='toss'?1.5:-1.5)
  while(m.me.move==='toss'&&busy(m.me)>2)yield back&&m.me.frame<8?m.away:0
}

// Whoever does the same thing over and over is soon read.
const read=(m,move='')=>!move||m.favourite===move?m.rote*m.level.study*.06:0
// How far to stay on guard. That is the reach of a fist, or of the kick that
// keeps coming, and more against somebody who likes to run in.
const danger=m=>Math.max(theirs(m,'cross')+Math.min(1,m.rush*m.level.study*3)*dash.forward*.9,
  m.rote>1&&strikes[m.favourite]&&!strikes[m.favourite].air?theirs(m,m.favourite):0)
// Whoever keeps throwing wants a hand in the face, not a guard.
const jabs=m=>chance(m,m.level.turn+m.tally.throw*m.level.study*.06)&&able(m,'jab')
// High or low when it can only guess. Whoever keeps going low, or keeps jumping
// in, is believed after a while.
const ducks=m=>chance(m,clamp(m.level.low+(m.tally.low-m.tally.jump)*m.level.study*.06,.05,.95))
// Holds the guard until the storm is over. `react` turns it high or low.
function* shield(m,low,ticks){
  m.mode='shield'
  m.low=low
  m.until=m.tick+ticks
  const early=chance(m,m.level.turn+read(m))?2+int(m,4):0
  while(m.tick<m.until||m.me.stun){
    // Their blow is spent and the block is about to end. The next press is ours.
    if(m.me.move==='guard'&&m.me.stun&&m.me.stun<=early&&!blow(m.foe))return
    yield guard|(m.low?down:0)
  }
}
// Hop after hop and never a blow. Nobody has to guard against that. Walk up and
// be there when the feet touch the floor.
function* landing(m){
  m.mode='ward'
  while(m.foe.leap){
    for(const move of ['upper','high','front','cross','jab'])
      if(hop.last-m.foe.leap<startup(m,move)+(move==='upper'?14:2)&&able(m,move)&&lands(m,move))
        return yield* string(m,move,move==='upper'?9:0)
    yield m.gap>mine(m,'cross')-.1?m.toward:0
  }
}
// Somebody is in the air. Meet them, or stand and guard.
function* ward(m,bold){
  m.mode='ward'
  yield* wait(m,int(m,m.level.late))
  for(let i=0;bold&&m.foe.leap&&m.foe.leap<hop.last-3;i++){
    if(i%2===0&&m.gap<mine(m,'upper')+.55){
      const {what,at}=imagine(m,masks.upper,16)
      if(what==='hit')return yield* string(m,'upper',9)
      if(what==='hurt'&&at<9)break
    }
    yield 0
  }
  if(!m.foe.leap)return
  // Nothing comes from above any more shortly before they land. If nothing has,
  // something else is meant to, and a fist gets there first.
  yield* shield(m,false,hop.last-3-m.foe.leap)
  if(m.foe.move==='jump'&&m.foe.leap&&!m.me.stun&&jabs(m))return yield* string(m,'jab')
  yield* shield(m,false,Math.max(8,hop.last+8-m.foe.leap))
}
// Struck, thrown or on the floor.
function* endure(m){
  m.mode='endure'
  if(m.me.move==='held'){
    const left=grab.escape-m.foe.frame-1
    if(m.foe.move==='toss'&&left>=0&&chance(m,m.level.tech+read(m,'throw'))){
      yield* wait(m,int(m,left+1))
      yield* press(m,masks.throw)
    }
    while(m.me.move==='held')yield 0
  }
  const lead=4+int(m,5),cover=chance(m,m.level.guard)?guard:0
  while((floored.has(m.me.move)||m.me.stun)&&busy(m.me)>lead)yield m.me.stun?cover:0
  if(neutral.has(m.me.move))return
  yield* act(m,choose(m,chance(m,m.level.wake)?['low','tall','jab','throw','step','special','upper']:['low','tall']))
}
// Hits somebody who cannot recover in time.
function* counter(m){
  m.mode='punish'
  for(let i=0;i<30;i++){
    const left=busy(m.foe)-busy(m.me)
    if(left<6)return
    const move=opening(m,left)
    if(move)return yield* move==='special'?signature(m):string(m,move)
    yield blow(m.foe)&&m.gap<theirs(m,m.foe.move)+.15?guard:m.toward
  }
}
const openings={cross:5,hook:4,jab:3,front:1.5,high:2.5,body:1,upper:1,special:4}
function opening(m,left){
  if(blow(m.foe))return ''
  const options={}
  for(const k in openings)if(startup(m,k)<left-1&&able(m,k))options[k]=openings[k]
  const move=pick(m,options)
  return move&&chance(m,m.level.check)&&!lands(m,move)?'':move
}

// The first sight of something new. Returns a plan if it changes ours.
export function react(m){
  const {me,foe,level:L}=m
  // One plan for every blow taken. It ends with the first move afterwards, so
  // it must not be started again while that one is being prepared.
  const plight=me.move==='hurt'?'hurt'+me.combo:me.move==='held'?'held':floored.has(me.move)?'floor':''
  if(plight){
    if(plight===m.plight)return null
    m.plight=plight
    judge(m,m.trial==='leap'?-3:-1.4)
    return endure(m)
  }
  m.plight=''
  if(foe.serial===m.judged)return null
  m.judged=foe.serial
  if(foe.leap){
    if(foe.move==='jump'){
      m.hops=m.tick-m.hopped<80?m.hops+1:1
      m.hopped=m.tick
      if(m.hops>2&&busy(me)<=18&&m.mode!=='leap')return landing(m)
    }else m.hops=0
    // The guard is up already. The kick itself is no reason to let go of it.
    if(m.mode==='shield'&&foe.move!=='jump'){
      m.low=false
      m.until=Math.max(m.until,m.tick+hop.last+4-foe.leap)
      return null
    }
    const often=m.tally.jump*L.study*.05
    return busy(me)>18||m.gap>3.1||m.mode==='leap'||!chance(m,L.look+often)?null:ward(m,chance(m,L.uppercut+often))
  }
  // Somebody runs in. Be ready before the blow is on its way.
  if(foe.move==='dash')return !neutral.has(me.move)||m.gap>danger(m)+.4||!chance(m,L.look)?null:
    jabs(m)?string(m,'jab'):shield(m,ducks(m),14+int(m,8))
  const b=blow(foe)
  if(!b)return null
  // A miss right in front of us is an invitation.
  if(m.gap>theirs(m,foe.move)+.1)return neutral.has(me.move)&&chance(m,L.punish+read(m))?counter(m):null
  const awake=chance(m,L.guard+read(m)),low=b.level==='low'?awake:b.level==='over'?!awake:ducks(m)
  // Who does not see it coming stays as he is behind the guard.
  if(m.mode==='shield'){
    if(awake)m.low=low
    m.until=Math.max(m.until,m.tick+b.end+6)
    return null
  }
  if(b.eta<=busy(me)||!awake)return null
  if(neutral.has(me.move)){
    // Parry, armour and duck are answers. A jab may get there first, and what
    // runs along the floor passes below a jump.
    if(chance(m,L.reply*(signatures[me.id].answer||0))&&able(m,'special')&&lands(m,'special'))return signature(m)
    if(chance(m,L.reply*(foe.move==='special'?2:.6))){
      if(b.eta>hop.first+3&&m.gap>1.1&&imagine(m,up|m.toward,b.end+4).what!=='hurt')return leap(m)
      if(b.eta>startup(m,'jab')&&able(m,'jab')&&lands(m,'jab'))return string(m,'jab')
    }
  }
  if(b.level==='throw')return b.eta>hop.first+3&&chance(m,.5)?leap(m,-1):backstep(m)
  return shield(m,low,b.end+4+int(m,6))
}

// Remembers how an idea went. What works is tried again.
function judge(m,good){
  if(!m.trial)return
  for(const k in m.taste)m.taste[k]*=.9
  m.taste[m.trial]=clamp((m.taste[m.trial]||0)+good*m.level.study*.5,-7,5)
  m.trial=''
}
// The chance of each habit at this moment.
function forecast(m){
  const p={},{foe,level:L}=m
  let sum=0
  habits.forEach((k,i)=>{p[k]=stranger[i]+m.tally[k]*L.study})
  if(neutral.has(foe.move))p[posture(foe)]+=foe.move==='walk'?1.5:5
  // Blows matter where they reach.
  const near=m.gap<theirs(m,'cross')+.12?1.6:m.gap<theirs(m,'front')+.1?1:.35
  for(const k of ['high','mid','under','low'])p[k]*=near
  if(m.gap>theirs(m,'throw')+.25)p.throw*=.3
  // Whoever stands over somebody getting up is about to do something.
  if(m.plight)for(const k of ['high','mid','under','low','throw'])p[k]*=2.2
  for(const k in p)sum+=p[k]
  for(const k in p)p[k]/=sum
  p.blow=p.high+p.mid+p.under+p.low
  return p
}
// What an option promises right now, in points of damage.
function value(m,name,p){
  const {me,foe,level:L}=m,signature=signatures[me.id],own=name==='special'?signature.worth:worth[name]
  // Late in the round whoever is ahead can wait, and the other one cannot.
  const clock=m.now.time<12?clamp((me.hp-foe.hp)/5,-6,6):0
  if(name==='drift')return L.calm+clock+(m.tick<m.wary?4:0)
  let sum=(styles[me.id].likes[name]||0)+(L.likes[name]||0)+(m.mood[name]||0)+(m.taste[name]||0)
  habits.forEach((k,i)=>{sum+=p[k]*own[i]})
  if(!foe.cooldown)sum+=against[foe.id][name]||0
  const lead=busy(foe)-busy(me),close=m.gap<theirs(m,'cross')+.12
  if(strikes[name]||name==='throw'){
    // Whoever is free first wins the race, slow blows need a longer lead.
    const race=clamp((lead+8-startup(m,name))/6,-1,1)
    if(race>0||close)sum+=p.blow*race*12
    const need=Math.max(0,m.gap-mine(m,name))
    sum-=need*9+(need?(p.high+p.mid)*4:0)
  }
  if(name==='special'){
    // Most of them are slow. That is a gamble as far as a foot or a dash goes.
    const race=clamp((lead+8-startup(m,name))/6,-1,1),kick=theirs(m,'front')
    const risk=close?1:clamp((kick+.7-m.gap)/.7,0,.8)
    sum+=(race>0?p.blow*race*14:(p.blow+.25)*race*16*risk*(1-(signature.sheltered||0)))-Math.max(0,m.gap-signature.to)*9
    // Parry and armour are for the moments when a blow is on its way.
    if(signature.sheltered===1)sum+=clamp(-lead*.4,-3,3)
    // In grabbing range the duck beats a low guard too.
    if(skills[me.id].then?.throw&&m.gap<mine(m,'throw'))sum+=p.crouch*22
  }
  if(name==='low'||name==='tall')sum+=Math.max(0,clock)*.5+clamp(-lead*.5,-3,4)-(close?0:6)
  // A step back is for getting away from somebody who is there.
  if(name==='step')sum-=(cornered(me)?8:0)+Math.max(0,m.gap-1.7)*6
  // From here the kick comes down on their shoulders. Out of a corner the way
  // leads over their head.
  if(name==='leap')sum-=cornered(me)&&m.gap<1.4?-3:Math.abs(m.gap-2.3)*5
  return sum
}
function choose(m,names){
  const p=forecast(m),weights={}
  const {from,gap=[9,9]}=signatures[m.me.id],blocked=m.me.cooldown||m.gap<from||m.gap>gap[0]&&m.gap<gap[1]
  for(const name of names){
    if(name==='special'&&blocked)continue
    weights[name]=Math.exp(value(m,name,p)/m.level.heat)
  }
  return pick(m,weights)
}
function* act(m,name){
  m.blur=(roll(m)-.5)*2*m.level.aim
  m.trial=''
  if(name==='drift')return yield* drift(m,span(m,m.level.rest))
  if(name==='low'||name==='tall')return yield* shield(m,name==='low',12+int(m,16))
  if(name==='step')return yield* backstep(m)
  // The same thing again surprises nobody, unless it keeps working.
  m.taste[name]=(m.taste[name]||0)-2.2
  m.trial=name
  m.mode='approach'
  if(name==='throw')yield* clinch(m)
  else if(name==='leap'){if(yield* close(m,2.6,40))yield* leap(m)}
  else if(yield* close(m,mine(m,name)-.05)){
    // A moment of doubt, unless it knows what is coming.
    if(chance(m,m.level.doubt-read(m)*1.5))yield* wait(m,8+int(m,14))
    if(name==='special'){
      // Worth it when it would land if they simply carried on. Parry and armour
      // are meant to be struck.
      const good=signatures[m.me.id].sheltered===1||!chance(m,m.level.check)
      if(skills[m.me.id].tip?yield* measure(m):good||lands(m,'special'))yield* signature(m)
    }
    // A big swing is only worth starting when it will arrive.
    else if(startup(m,name)<13||!chance(m,m.level.check)||imagine(m,masks[name],startup(m,name)+4).what)yield* string(m,name)
  }
  m.breath=m.tick+span(m,m.level.rest)
}

export function decide(m){
  const {me,foe,level:L}=m,own=busy(me),left=busy(foe)-own
  if(own>6)return recover(m)
  if(floored.has(foe.move))return hover(m)
  if(left>=6&&m.passed!==foe.serial){
    m.passed=foe.serial
    if(chance(m,L.punish+read(m)))return counter(m)
  }
  if(m.nerve<-.35&&!cornered(me)&&chance(m,.8))return regroup(m)
  const calm=m.round<m.grace||m.tick<m.breath&&left<3
  return act(m,choose(m,!calm?everything:signatures[me.id].sheltered===1?[...calmly,'special']:calmly))
}
// Still recovering. The guard is up by the time it counts.
function* recover(m){
  const low=ducks(m)?down:0,careful=chance(m,m.level.guard)
  while(busy(m.me)>1)yield careful&&busy(m.me)<12?guard|low:0
}
// The other player is on the floor. Meet them as they get up, or keep away.
function* hover(m){
  m.mode='meaty'
  const {me,foe,level:L}=m
  const move=chance(m,L.press)?pick(m,{...meaty,special:me.cooldown>busy(foe)?0:signatures[me.id].meaty||0}):''
  if(!move)return yield* drift(m,30)
  // The best moment is the first one after they are up. Nobody hits it always.
  const waits=move==='low',distance=mine(m,waits?'jab':move)-.05
  const lead=waits?0:startup(m,move)-(move==='throw'?8:3)-int(m,3+L.late)+1
  while(floored.has(m.foe.move)&&busy(m.foe)>lead+1)
    yield m.gap>distance?m.toward:m.gap<distance-.25?m.away:busy(m.foe)<14?guard|down:0
  if(waits)return yield* shield(m,true,24)
  if(move==='throw')return yield* clinch(m)
  if(able(m,move))yield* move==='special'?signature(m):string(m,move)
}
