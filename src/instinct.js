// What the CPU opponent can do and when it does it. Every plan below is a
// generator that yields one input mask per tick. It reads `m`, the memory kept
// by cpu.js: `m.me` and `m.foe` are the fighters as the CPU believes them to be
// right now, `m.seen` is the older picture its eyes have really delivered.
//
// The guard is the way back, and a move of somebody's own is a motion on the
// stick. Both are made here like a hand makes them, tick by tick.
import {bits,createMatch,stepMatch,grabRange,wall} from './combat.js'
import {clips,strikes,traits,gauge,grab,dash,hop} from './arsenal.js'
import {everything as keys,heading,numpad,remember,tapped} from './commands.js'
import {own,skillOf,ticksTo} from './kits.js'
import {span as spread} from './contact.js'
import {crowded,dataOf} from './shots.js'
import {habits,stranger,worth,hunches,styles,against,ladder,meaty,dives,flaps} from './tactics.js'
import {busy,charged,charging,floored,keyOf,known,lengthOf,neutral,open,patience,player,promise,reads,soon,sortsOf,strokes,tried} from './repertoire.js'

const {left,right,up,down}=bits
const presses=keys&~(left|right|down)
// Marks on a mask that never leave the CPU. `rolling` lets the stick turn more
// quickly than in footwork, for motions and for two taps. `urgent` is a guard, which
// cannot wait.
export const rolling=4096, urgent=8192
const masks={jab:bits.jab,cross:bits.cross,hook:bits.hook,shin:bits.shin,front:bits.front,high:bits.high,
  body:down|bits.jab,dig:down|bits.cross,upper:down|bits.hook,toe:down|bits.shin,lowkick:down|bits.front,sweep:down|bits.high,
  airjab:bits.jab,airpunch:bits.cross,airhammer:bits.hook,airtoe:bits.shin,airkick:bits.front,airheel:bits.high,
  throw:bits.throw}
export const standing=Object.keys(strikes).filter(k=>!strikes[k].air)
const common=[...standing,'throw','leap','low','tall','step','drift']
const calmly=['low','tall','step','drift']
const {forward}=dash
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

// ------------------------------------------------------------------- distances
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
const range=(a,b,move)=>move==='throw'?grabRange({id:a},{id:b}):reach(a,b,move)
// Moves of their own go by the length of their limbs and the way they travel.
const theirs=(m,move)=>move==='special'?spread(m.foe,m.me)+.12:range(m.foe.id,m.me.id,move)

// ---------------------------------------------------------------- own moves
// The names of moves of somebody's own begin with a star. `m.book` knows what
// they are good for.
const special=name=>name[0]==='*'
const useOf=(m,name)=>m.uses.get(name)
const note=(m,use,force)=>known(m.book,m.page,use,force)
const facing=m=>m.me.leap||m.me.lift?m.me.face:m.toward===right?1:-1
// Whether the match would let it happen, were it asked for.
const ready=(m,use)=>!(use.skill.super&&m.me.gauge<gauge.full)&&!crowded(m.now,m.seat,use.skill)
// Ticks that are missing to a full charge.
const missing=(m,use)=>charging(use.skill)?Math.max(0,patience-charged(m.me,use.skill)):0
// A strength with which it arrives from here: the quickest one, or any.
function strength(m,use,quick=false){
  const gap=off(m),list=use.forces.filter(force=>{
    const n=note(m,use,force)
    return !n?gap<.9+use.skill.travel.reduce((sum,[,,x])=>sum+x,0):n.to&&gap<=n.to-.02&&gap>=n.from-.06
  })
  if(!list.length)return -1
  return quick?list.reduce((a,b)=>startup(m,use,b)<startup(m,use,a)?b:a):list[int(m,list.length)]
}
// Ticks from now to the contact, the motion included.
function startup(m,what,force){
  if(what==='throw')return grab.first
  if(typeof what==='string')return clips[what].active[0]
  const n=note(m,what,force)
  return lengthOf(what.skill,m.level.beat[0])+missing(m,what)+(n?soon(n,m.gap):14)
}
const mine=(m,name)=>special(name)?note(m,useOf(m,name))?.to||1:range(m.me.id,m.foe.id,name)
const gesture=(m,use,force,beat=m.level.beat[0])=>strokes(use.skill,facing(m),{force,beat,rest:missing(m,use),last:m.me.last})
const costly=use=>!!use.skill.super
// What needs nobody in front of it.
const roaming=(m,use)=>use.skill.shots.length>0||['boon','mirror','warp','trap'].includes(use.kind)||!note(m,use)
// Whether the hands would get what they want. After a guard and a step forward a
// blow with a direction may turn into a shot.
const clear=(m,use,rows=gesture(m,use,use.forces[0]))=>use.skill.command==='dash'||use.skill.command==='mash'||
  reads(m.me,rows,id=>ready(m,{skill:own(m.me.id,id)}))===use.id

// --------------------------------------------------------------- the other one
// The blow somebody is committed to: ticks until it lands, ticks until it is
// spent, and what stops it.
function blow(f){
  const skill=skillOf(f)
  if(skill){
    const frame=Math.floor(f.frame),at=to=>Math.max(0,ticksTo(skill,to)-ticksTo(skill,frame)),hands=skill.grab
    if(hands&&hands.to>=frame&&!f.spent)return {eta:at(hands.from),end:at(hands.to),level:'throw'}
    const next=skill.hits.find(h=>!h.held&&h.to>=frame)
    return next&&{eta:at(next.at),end:at(skill.hits.at(-1).to),level:next.level}
  }
  if(f.move==='throw')return {eta:grab.first-f.frame,end:grab.last-f.frame,level:'throw'}
  const strike=strikes[f.move],active=strike&&!strike.air&&clips[f.move].active
  return active&&f.frame<=active[1]&&{eta:active[0]-f.frame,end:active[1]-f.frame,level:strike.level}
}
// Whether they are waiting for a blow with a hand that turns it aside.
const lurks=f=>{const parry=skillOf(f)?.parry;return !!parry&&f.frame<parry.to-1}
const guarding=f=>heading(f.hold)===-f.face&&!(f.hold&up)
export const posture=f=>f.move==='guard'||guarding(f)?f.hold&down?'crouch':'stand':f.move==='squat'?'squat':'still'
// What an action counts as when it is remembered as a habit.
export function habit(f){
  if(f.move==='jump'||strikes[f.move]?.air)return 'jump'
  if(f.move==='throw'||f.move==='back')return f.move
  if(f.move==='body'||f.move==='dig'||f.move==='upper')return 'under'
  const skill=skillOf(f)
  if(!skill)return strikes[f.move]?.level
  const level=skill.hits[0]?.level
  return skill.grab?'throw':skill.shots.length?'shot':level==='over'?'mid':level
}
const cornered=f=>wall-Math.abs(f.x)<.7&&Math.sign(f.x)!==f.face

// ----------------------------------------------------------------- the belief
export const copy=s=>({...s,fx:[],shots:s.shots.map(e=>({...e})),fighters:s.fighters.map(f=>({...f,queue:[...f.queue]}))})
export const both=(m,own,other)=>m.seat?[other,own]:[own,other]

// Plays the belief on with some more presses, one mask per tick or a function of
// the match, and tells what comes of it first. The other player goes on with what he
// holds unless `theirs` says better. A parry or armour is not the end of the story,
// so those are passed over. With `use` it stops as soon as that move is through.
//
// Whoever holds the stick back looks out for a blow on every tick, and below somebody
// who hangs in the air that takes ten times as long to play. So he is made to stand
// there, and what touches him counts as guarded if a guard like his is good for it.
const verdicts=new Set(['hit','ko','block','just','grab'])
const hanging=(m,use)=>!!(use?use.skill:skillOf(m.me))?.hang&&!!(m.guess&m.toward)
function imagine(m,rows,ticks,{theirs,use=null}={}){
  const play=typeof rows==='function'?rows:(s,t)=>rows[t]||0
  if(theirs||!hanging(m,use))return dream(m,play,ticks,theirs||(()=>m.guess),use)
  const r=dream(m,play,ticks,()=>m.guess&~3,use),me=r.s.fighters[m.seat]
  const level=skillOf(me)?.hits.findLast(h=>me.frame>=h.at)?.level||strikes[me.move]?.level
  return r.what==='hit'&&!r.seized&&level&&level!=='none'&&level!==(m.guess&down?'over':'low')?{...r,what:'block'}:r
}
const belongs=(m,use,did)=>did===use.id||own(m.me.id,did)?.part===use.id
function dream(m,play,ticks,theirs,use){
  const s=copy(m.now)
  // `did` is the last move of its own that has come out.
  let did=''
  for(let at=1;at<=ticks;at++){
    s.flash=null
    stepMatch(s,both(m,play(s,at-1)&keys,theirs(s)))
    const me=s.fighters[m.seat]
    if(me.move==='special')did=me.skill
    for(const e of s.fx)if(e.tick===s.tick&&verdicts.has(e.type)){
      const guard=e.type==='block'||e.type==='just'
      if(e.attacker!==m.seat)return {what:guard?'held':'hurt',at,did,s}
      return {what:guard?'block':'hit',seized:e.type==='grab',at,did,combo:e.combo||0,loss:e.amount||0,s}
    }
    if(use&&me.move!=='special'&&belongs(m,use,did)&&!s.shots.some(e=>e.seat===m.seat&&e.hits>0))break
  }
  return {what:'',at:ticks,did,s}
}
const attempt=(m,name)=>imagine(m,[masks[name],masks[name]],startup(m,name)+4)
const lands=(m,name)=>attempt(m,name).what==='hit'
// The same for a move of its own. `what` stays empty if another one came out.
const trial=(m,use,force,theirs)=>{
  const n=note(m,use,force),{length}=gesture(m,use,force)
  const hand=player(use,force,n?.route,{beat:m.level.beat[0],rest:missing(m,use),last:m.me.last})
  const r=imagine(m,(s,t)=>hand(s,m.seat,t),length+(use.air?56:Math.min(70,n?soon(n,m.gap):20)+(use.kind==='counter'?50:8)),{theirs,use})
  return belongs(m,use,r.did)||r.what==='hurt'||r.what==='held'?r:{...r,what:''}
}

// ---------------------------------------------------------------------- hands
function* wait(m,ticks,mask=0){
  for(let i=0;i<ticks;i++)yield mask
}
// A press only counts if the button was up before.
function* press(m,mask,ticks=3+int(m,3)){
  if(m.me.last&mask&presses)yield m.me.last&~presses
  yield* wait(m,ticks,mask)
}
// Whoever lives on charges keeps the stick back whenever there is nothing better
// to do, also behind a blow of his own and in the air. Down is for whoever is on
// his knees already, or a blow would turn into the one from below.
const hoards=m=>m.hoard??=m.book.uses.some(use=>charging(use.skill)&&!costly(use))
const rest=m=>!hoards(m)?0:strikes[m.me.move]&&!strikes[m.me.move].air&&!(masks[m.me.move]&down)&&m.me.frame<5?m.away:m.away|down
// The buttons of a blow, with the stick where it is, unless that means something
// else.
function keyed(m,name){
  const mask=masks[name],back=mask|(m.me.leap?rest(m):hoards(m)?m.away:0)
  return back!==mask&&!reads(m.me,[back],id=>ready(m,{skill:own(m.me.id,id)}))?back:mask
}
// Presses and waits until the action is under way.
function* begin(m,mask,ticks){
  const before=m.me.serial
  yield* press(m,mask,ticks)
  for(let i=0;i<14&&m.me.serial===before;i++)yield mask&m.away
  return m.me.serial!==before
}
// Makes the motion of a move of its own and tells whether it came out. Hands that
// are not used to it leave something out.
function* invoke(m,use,force,beat=span(m,m.level.beat)){
  const before=m.me.serial,rows=gesture(m,use,force,beat)
  if(rows.length>7&&chance(m,m.level.slip))rows.splice(2+int(m,rows.length-7),2+int(m,2))
  if(m.me.last&presses)yield m.me.last&~presses
  for(const mask of rows){
    // Drumming ends when something has come of it.
    if(use.skill.command==='mash'&&m.me.move==='special'&&m.me.serial!==before)break
    yield mask|rolling
  }
  for(let i=0;i<14&&(m.me.serial===before||m.me.move!=='special');i++){
    if(m.me.serial!==before&&!neutral.has(m.me.move)&&m.me.move!=='jump'&&m.me.move!=='dash')break
    yield 0
  }
  m.shown[use.name]=(m.shown[use.name]||0)+1
  return m.me.move==='special'
}
// What the eyes report about the action with this number: 'hit', 'block' or
// nothing yet.
function report(m,serial){
  const own=m.seen.fighters[m.seat]
  return own.serial!==serial||!own.touch?'':own.clean?'hit':'block'
}
function* outcome(m){
  const {serial}=m.me
  while(m.me.serial===serial&&busy(m.me)>0){
    const how=report(m,serial)
    if(how)return how
    yield rest(m)
  }
  return ''
}
// Two taps. The second one counts from the tick it is seen.
function* tap(m,side){
  const go=()=>(side>0?m.toward:m.away)|rolling
  if(m.me.last&3)yield* wait(m,3)
  yield* wait(m,2+int(m,2),go())
  yield* wait(m,2+int(m,2))
  yield* wait(m,2,go())
  for(let i=0;i<4&&m.me.move!=='dash'&&m.me.move!=='back';i++)yield 0
}
// How the way back is held. Somebody who jumps is guarded where he is going to be by
// the time the thumb has got to the other side, and one who hangs right overhead
// where the thumb is.
function cover(m,low){
  const {me,foe}=m,ahead=foe.leap?Math.min(Math.ceil(m.level.twist/2),Math.max(0,hop.last-foe.leap)):0
  const way=foe.x+foe.dir*foe.speed/60*ahead-me.x-me.face*m.slid
  return (foe.move==='special'&&Math.abs(way)<.07&&me.last&3||(way>0?left:right))|(low?down:0)|urgent
}

// ------------------------------------------------------------------- footwork
// How far it looks. Weaker players misjudge it, by as much for a whole exchange.
const off=m=>m.gap+m.blur
// What they have put on the floor between the two: how far it is, and whether it
// stands in the way.
function obstacle(m){
  for(const e of m.now.shots){
    if(e.seat===m.seat||e.hits<1||Math.abs(e.vx)>.004)continue
    const shot=dataOf(e),ahead=(e.x-m.me.x)*(m.toward===right?1:-1)
    if(ahead>-.1&&ahead<m.gap)return {gap:ahead-shot.size[0]/2,wall:!!shot.wall}
  }
  return null
}
// Over it, or through it if it can be broken.
function* breach(m,wall){
  if(m.gap>1.2&&m.gap<3.2&&chance(m,wall?.5:.8))return yield* leap(m)
  m.mode='breach'
  if(!wall)return yield* wait(m,10+int(m,14),m.away)
  yield* begin(m,masks[pick(m,{front:3,cross:2,high:1})])
  while(busy(m.me)>1)yield 0
}
// Walks up, or runs when it is far, until a distance is reached.
function* close(m,distance,ticks=55){
  if(off(m)>distance+.42&&chance(m,styles[m.me.id].dash)&&!obstacle(m)){
    yield* tap(m,1)
    while(m.me.move==='dash'&&(m.me.frame<dash.cancel||off(m)>distance))yield 0
    if(m.me.move==='dash')return true
  }
  for(let i=0;i<ticks&&off(m)>distance;i++){
    if(floored.has(m.foe.move))return false
    const block=obstacle(m)
    // Beginners walk into whatever lies there.
    if(block&&block.gap<.8&&(block.wall||chance(m,m.level.look))){
      yield* breach(m,block.wall)
      return false
    }
    yield m.toward
  }
  return off(m)<=distance
}
// Footwork between exchanges, in steps of some length. Within reach of a fist
// a pause is better spent behind the guard, which beginners forget.
function* drift(m,ticks){
  m.mode='drift'
  const until=m.tick+ticks,sorts=sortsOf(m.foe.id),hoard=hoards(m)
  // Whoever has something to throw likes some room, at times.
  const room=m.sorts.includes('shot')&&chance(m,.45)?.7+roll(m)*.9:0
  const goal=m.keep+room+sorts.reduce((sum,sort)=>sum+(against[sort]?.keep||0),0)+(m.tick<m.wary?.25:0)+(roll(m)-.5)*.36
  while(m.tick<until){
    const error=m.gap-goal,side=Math.abs(error)<.14||error<0&&cornered(m.me)||error>0&&obstacle(m)?.gap<1?0:Math.sign(error)
    // Somebody who runs is followed without a pause.
    if(side)for(let i=(error>.7?30:8)+int(m,10);i>0&&(m.gap-goal)*side>-.1;i--)yield side>0?m.toward:m.away
    const near=m.gap<danger(m)+.12,careful=near&&chance(m,m.level.cover+read(m)+m.rush*m.level.study*.6-read(m,'throw')*3)
    const low=hoard||(careful?ducks(m):!near&&chance(m,.25))
    for(let i=hoard?20+int(m,30):4+int(m,9);i>0;i--)yield hoard||careful?cover(m,low)&~urgent:low?down:0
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

// -------------------------------------------------------------------- strings
function able(m,name){
  if(!special(name))return off(m)<=mine(m,name)-.02
  const use=useOf(m,name)
  return ready(m,use)&&!missing(m,use)&&strength(m,use,true)>=0&&clear(m,use)
}
// One blow, and as many more as the eyes and the level allow.
function* string(m,name,length=0){
  m.mode='string'
  const L=m.level
  while(name){
    if(special(name))return yield* technique(m,useOf(m,name),strength(m,useOf(m,name),true),L.beat[0])
    if(!(yield* begin(m,keyed(m,name))))return
    const how=yield* outcome(m)
    judge(m,how==='hit'?1.2:how==='block'?-.7:-1)
    if(tierOf(m)>1)length++
    if(how==='hit')name=length<L.string+1&&chance(m,eager(m,L.confirm))?onward(m,length):''
    else if(how==='block')name=chance(m,L.blind)?onward(m,length):probe(m)
    else name=''
  }
}
// With a full gauge everybody watches out for the moment to spend it.
const eager=(m,p)=>m.me.gauge<gauge.full?p:Math.max(p,m.level.burst)
const tierOf=m=>strikes[m.me.move]?.tier||(skillOf(m.me)?.kind==='normal'?skillOf(m.me).tier||3:9)
// The moves of its own that go on with what has just landed, the one that takes the
// most first. The super move is for the moment when nothing else is left to gain, or for
// right now if any other move would use up the charge it needs.
function finish(m,length){
  const L=m.level,tier=tierOf(m)
  const list=m.book.uses.filter(use=>!use.air&&use.tier>tier&&(use.skill.hits.length||use.skill.shots.length)&&use.kind!=='counter'&&
    (!costly(use)||chance(m,L.burst*(m.foe.hp<45||length>1||charging(use.skill)?1:.5)))&&able(m,use.name))
  const value=new Map(list.map(use=>[use,(note(m,use)?.loss||8)*(.6+roll(m)*.8)*(costly(use)?1.6:1)*(1+.6/(1+(m.shown[use.name]||0)))]))
  list.sort((x,y)=>value.get(y)-value.get(x))
  for(const use of list.slice(0,3)){
    const force=strength(m,use,true),{what,combo}=trial(m,use,force)
    // It has to belong to the same combo. Slow ones often come too late.
    if(what==='hit'&&combo>1)return use.name
  }
  return ''
}
// The next blow of a string that has connected.
function onward(m,length){
  const next=ladder[m.me.move]||ladder[tierOf(m)]||{},{likes}=styles[m.me.id],options={}
  // The move of its own ends a string. Early on there is still more to gain.
  if(tierOf(m)>1||chance(m,.35)){
    const end=chance(m,eager(m,m.level.cancel)*(tierOf(m)>2||length>=m.level.string?1:.6))?finish(m,length):''
    if(end)return end
  }
  if(length>=m.level.string)return ''
  for(const k in next)if(able(m,k))options[k]=(next[k]+(likes[k]||0)*.5)*(hoards(m)&&masks[k]&down?1.6:1)
  return pick(m,options)
}
// Guarded. Mostly that is the end of it. Sometimes the next blow goes low, or a
// kick makes room, or something flies after it.
function probe(m){
  const high=!(m.seen.fighters[1-m.seat].hold&down),tier=tierOf(m),options={'':9}
  if(high&&tier<2&&able(m,'lowkick'))options.lowkick=2.5
  if(high&&tier<4&&able(m,'sweep'))options.sweep=1
  if(tier<3&&able(m,'front'))options.front=.7
  for(const use of m.book.uses)if(!use.air&&!costly(use)&&use.tier>tier&&chance(m,m.level.cancel*.5)){
    // Only what is safe on a guard, or gets past this one.
    const row=tried(m.book,m.page,use)?.rows[0]
    if(row&&row[high?'stand':'crouch']>-1&&able(m,use.name)&&(use.kind!=='grab'||trial(m,use,strength(m,use,true)).what==='hit'))
      options[use.name]=clamp(row[high?'stand':'crouch'],.8,4)
  }
  return pick(m,options)
}

// --------------------------------------------------------- a move of their own
// Holds down and back until it is ready, unless something happens.
function* charge(m,use){
  m.mode='charge'
  for(let i=missing(m,use);i>0&&missing(m,use);i--)yield m.away|down
}
// The motion, the move and whatever it opens into. What has to be quick is done with
// the `beat` it was thought through with.
function* technique(m,use,force=use.forces[0],beat){
  m.mode='technique'
  // A moment without directions, if the stick has been somewhere it should not.
  for(let i=0;i<9&&chance(m,m.level.confirm)&&!clear(m,use);i++)yield 0
  if(!(yield* invoke(m,use,Math.max(0,force),beat)))return judge(m,-1)
  yield* through(m,use,force)
}
// Follows a move to its end. Goes on with its parts, keeps the button down or
// drums on it, steers, and puts the super move on top.
function* through(m,use,force){
  const L=m.level
  let told='',next=0,beat=0,grip=L.check?99:chance(m,.4)?int(m,40):0,serial=m.me.serial
  while(m.me.move==='special'){
    const {me}=m,skill=skillOf(me),how=report(m,me.serial)
    if(me.serial!==serial){serial=me.serial;told='';next=0}
    if(how&&how!==told){
      told=how
      judge(m,how==='hit'?1.6:-2)
      // The big one goes on top of whatever touched cleanly, after the last part.
      const more=skill.then[note(m,use)?.route[skill.id]]&&m.foe.hp>30
      if(how==='hit'&&skill.kind==='special'&&me.gauge>=gauge.full&&!me.lift&&chance(m,more?L.burst*.25:L.burst)){
        const big=m.book.uses.find(costly)
        if(big&&!missing(m,big)&&trial(m,big,1).what==='hit'){
          if(yield* invoke(m,big,1,L.beat[0])){use=big;continue}
        }
      }
    }
    if(skill.then.length&&m.tick>=next){
      const rows=continuation(m,use,skill,force,how)
      if(rows){
        next=m.tick+12
        if(me.last&presses)yield me.last&~presses
        for(const mask of rows)yield mask|rolling
        continue
      }
      next=m.tick+2
    }
    if(skill.hold&&me.frame<=skill.hold.at&&grip>0){
      // Let go as soon as it would arrive. Until then it only gets stronger, but
      // nobody stands there for ever.
      if(me.frame===skill.hold.at){
        grip--
        if(L.check&&me.wait%3===0){
          const {what}=imagine(m,[],24)
          if(what==='hit'||what==='hurt'||what==='block'&&chance(m,.12)||me.wait>=skill.hold.max-3)grip=0
        }
      }
      if(grip>0){yield me.button|(m.me.last&3);continue}
    }
    if(skill.mash&&me.frame>=skill.mash.from-4&&me.count<skill.mash.max&&(m.gap<1.6||how))yield beat++%4<2&&(L.check||chance(m,.6))?me.button||skill.keys[1]||skill.keys[0]:0
    else yield skill.steer?m.toward:rest(m)||(skill.super||me.lift||me.frame<=skill.over?0:m.away)
  }
  if(!told)judge(m,use.skill.hits.length?-1.5:0)
}
// The part a move goes on with, as the presses that lead there.
function continuation(m,use,skill,force,how){
  const L=m.level,{me}=m,list=[...skill.then.entries()].filter(([,next])=>open(me,next))
  if(!list.length)return null
  const rows=next=>next.on==='again'?strokes(use.skill,facing(m),{force,beat:L.beat[0]}):Array(3).fill(keyOf(next.on,skill,Math.max(0,force))|(next.on==='jump'?m.toward:0))
  // A stance was taken for one of them.
  if(use.via!==undefined&&skill.id===use.id){
    const planned=skill.then[use.via]
    return open(me,planned)?rows(planned):null
  }
  if(how==='hit'){
    const best=note(m,use)?.route[skill.id]
    const [,next]=list.find(([k])=>k===best)||list[int(m,list.length)]
    return chance(m,L.check?1:L.confirm+.35)?rows(next):null
  }
  const last=list.some(([,next])=>me.frame>=next.to-4)
  if(how==='block'){
    if(!chance(m,L.check?.5:L.blind))return null
    const [,next]=list[int(m,list.length)]
    return !L.check||imagine(m,rows(next),26).what==='hit'?rows(next):null
  }
  // Nothing has been seen yet. Does one of them do what the move itself does not?
  if(!L.check)return last&&chance(m,L.blind)?rows(list[int(m,list.length)][1]):null
  if(imagine(m,[],16).what==='hit')return null
  const found=list.find(([,next])=>imagine(m,rows(next),26).what==='hit')
  return found&&chance(m,.7)?rows(found[1]):null
}

// ------------------------------------------------------------------ in the air
// Towards them with a kick, over their head, or away.
function* leap(m,side=1,use=null){
  m.mode='leap'
  const far=m.gap>1.3
  if(!(yield* begin(m,up|(side>0?m.toward:side<0?m.away:0))))return
  // Whoever sits behind the guard expects the kick. Nothing comes until the
  // feet are down, and then something else.
  const empty=!use&&side>0&&far&&posture(m.seen.fighters[1-m.seat])!=='still'&&chance(m,.3)
  // The deeper a blow lands, the sooner the next one can follow, so it waits for
  // the last moment that still finds them. That takes practice.
  const neat=chance(m,m.level.confirm),meets=(name,later=0)=>/hit|block/.test(imagine(m,(s,t)=>t>=later&&t<later+2?masks[name]:0,later+20).what)
  const strong=dives[int(m,3)],quick=flaps[int(m,3)],names=m.foe.leap?[quick,'airkick']:neat?[strong,'airkick',quick]:[chance(m,.6)?strong:quick,'airkick']
  const flying=m.book.uses.filter(use=>use.air&&ready(m,use)&&!missing(m,use)&&(!costly(use)||chance(m,m.level.burst)))
  const trick=use||(chance(m,.25+(m.level.check?.25:0))&&flying.length?flying[int(m,flying.length)]:null)
  let met=''
  while(m.me.leap&&m.me.leap<hop.first+3)yield rest(m)
  for(let i=0;!empty&&m.me.leap&&m.me.leap<hop.last-8;i++){
    if(trick&&i%3===0&&m.me.leap<hop.last-10){
      const {what}=trial(m,trick,strengthInAir(trick,m))
      // Whoever jumped for its sake is content with less.
      if(what==='hit'||trick.skill.shots.length&&what!=='hurt'&&(m.me.leap>14||what==='block')||use&&m.me.leap>16&&(what==='block'||!what&&!trick.skill.hits.length))
        return yield* technique(m,trick,strengthInAir(trick,m))
    }
    const name=names[i%names.length]
    if(m.me.leap>16&&m.gap<1.9&&meets(name)&&!(neat&&!m.foe.leap&&meets(name,4))){met=name;break}
    yield rest(m)
  }
  if(!m.me.leap)return
  if(!empty)yield* press(m,keyed(m,met||'airkick'))
  while(m.me.leap&&m.me.leap<hop.last)yield rest(m)
  if(!m.me.leap)return judge(m,-2)
  // The eyes are still in the air. Whoever kicked goes on without knowing.
  if(empty)return yield* m.gap<mine(m,'throw')&&chance(m,.6)?clinch(m):string(m,'lowkick')
  if(met&&chance(m,m.level.confirm))return yield* string(m,able(m,'jab')?chance(m,.7)?'jab':'body':able(m,'cross')?'cross':'lowkick')
  judge(m,-1)
}
const strengthInAir=(use,m)=>use.forces[m.shown[use.name]%use.forces.length||0]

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

// -------------------------------------------------------------------- defence
// Whoever does the same thing over and over is soon read.
const read=(m,move='')=>!move||m.favourite===move?m.rote*m.level.study*.06:0
// How often `what` followed on what they are doing right now.
function follows(m,...what){
  const row=m.next[m.favourite]
  if(!row)return 0
  let sum=1.5,n=0
  for(const k in row){sum+=row[k];if(what.includes(k))n+=row[k]}
  return n/sum*Math.min(1,m.level.study)
}
// How far to stay on guard. That is the reach of a fist, or of the kick that
// keeps coming, and more against somebody who likes to run in.
const danger=m=>Math.max(theirs(m,'cross')+Math.min(1,m.rush*m.level.study*3)*forward*.9,
  m.rote>1&&strikes[m.favourite]&&!strikes[m.favourite].air?theirs(m,m.favourite):0)
// Whoever keeps throwing wants a hand in the face, not a guard.
const jabs=m=>chance(m,m.level.turn*.6+m.tally.throw*m.level.study*.06)&&able(m,'jab')
// High or low when it can only guess. Whoever keeps going low, or keeps jumping
// in, is believed after a while.
const ducks=m=>chance(m,clamp(m.level.low+(hoards(m)?.15:0)+(m.tally.low-m.tally.jump)*m.level.study*.06+(follows(m,'low')-follows(m,'jump'))*.6,.05,.95))
// Holds the guard until the storm is over. `react` turns it high or low.
function* shield(m,low,ticks){
  m.mode='shield'
  m.low=low
  m.until=m.tick+ticks
  const early=chance(m,m.level.turn+read(m))?2+int(m,4):0
  while(m.tick<m.until||m.me.stun){
    // Their blow is spent and the block is about to end. The next press is ours.
    if(m.me.move==='guard'&&m.me.stun&&m.me.stun<=early&&!blow(m.foe)&&!coming(m,20))return
    // Some moves strike more than once.
    if(m.me.stun&&blow(m.foe)&&m.gap<theirs(m,m.foe.move))m.until=Math.max(m.until,m.tick+3)
    yield cover(m,m.low)
  }
}
// Ticks for which a super move or a hit holds everything still.
const frozen=m=>(m.now.flash?.[1]||0)+m.now.stop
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
// What meets somebody who comes down from a jump, the best of it first.
function answers(m){
  const L=m.level,list=[['upper',.9+roll(m)]]
  for(const use of m.book.uses){
    const n=note(m,use)
    if(!n||!use.air&&n.dive<=2||use.air||!ready(m,use)||missing(m,use)||costly(use)&&!chance(m,L.burst*.6))continue
    // Not everybody who jumps kicks, and then a raised hand is empty.
    if(chance(m,L.check?.9:.35))list.push([use.name,n.dive/16+roll(m)+.8/(1+(m.shown[use.name]||0))-(use.kind==='counter'?.6:0)])
  }
  return list.sort((x,y)=>y[1]-x[1]).slice(0,3).map(([name])=>name)
}
// Most people who jump in kick on the way down, and nobody knows yet about a kick that
// has just begun.
const kicks=(m,s)=>{
  const {leap}=s.fighters[1-m.seat],from=Math.max(23,m.foe.leap)
  return m.foe.move==='jump'&&leap>=from&&leap<from+3?bits.front:m.guess
}
// Somebody is in the air. Meet them, or stand and guard.
function* ward(m,bold){
  m.mode='ward'
  // Whoever jumps all the time is waited for.
  yield* wait(m,int(m,m.level.late*clamp(1-m.tally.jump*m.level.study*.07,0,1)))
  const list=bold?answers(m):[],wary=chance(m,m.level.check)
  for(let i=0;list.length&&m.foe.leap&&m.foe.leap<hop.last-3;i++){
    const name=list[i%list.length],use=special(name)&&useOf(m,name)
    // A raised hand is there for the kick that is about to come, and goes up late.
    const waits=use?.kind==='counter'
    if(!(waits&&m.foe.leap<17)&&m.gap<(use?Math.max(1,note(m,use).to)+.75:mine(m,'upper')+.55)&&!(use&&missing(m,use))){
      const force=use?use.forces[i%use.forces.length]:1
      const theirs=waits||wary?s=>kicks(m,s):undefined
      const {what,at}=use?trial(m,use,force,theirs):imagine(m,[masks.upper,masks.upper],16,{theirs})
      if(what==='hit'&&(waits||at<hop.last-1-m.foe.leap))return yield* use?technique(m,use,force,m.level.beat[0]):string(m,'upper',9)
      if(what==='hurt'&&at<9)break
    }
    // The hands stay up until the moment comes.
    yield m.foe.leap>19&&m.gap<1.35?cover(m,false):rest(m)
  }
  if(!m.foe.leap)return
  // Nothing comes from above any more shortly before they land. If nothing has,
  // something else is meant to, and a fist gets there first.
  yield* shield(m,false,hop.last-3-m.foe.leap)
  if(m.foe.move==='jump'&&m.foe.leap&&!m.me.stun&&jabs(m))return yield* string(m,'jab')
  yield* shield(m,false,Math.max(8,hop.last+8-m.foe.leap))
}
// The next thing of theirs on the stage that is going to get here, and in how many
// ticks.
function coming(m,within=99){
  let next=null
  for(const e of m.now.shots){
    if(e.seat===m.seat||e.hits<1)continue
    const shot=dataOf(e)
    // A wall only hurts while it is being put up.
    if(shot.wall&&e.age>shot.wait+shot.bite)continue
    const way=e.dir*Math.sign(e.vx||1),ahead=(m.me.x-e.x)*way-shot.size[0]/2-.2,speed=Math.abs(e.vx)
    const eta=ahead<-.8?99:speed>.004?Math.max(0,ahead/speed,shot.wait-e.age):Math.abs(e.x-m.me.x)<shot.size[0]/2+.5?Math.max(0,shot.wait-e.age):99
    if(eta<=within&&eta<(next?.eta??99))next={eta,n:e.n,level:shot.level,e}
  }
  return next
}
// Something flies this way. Take it on the guard, jump over it when the moment is
// right, or use a move that gets past it.
function* dodge(m,first){
  m.mode='dodge'
  const L=m.level
  yield* wait(m,int(m,L.late))
  const uses=m.book.uses.filter(use=>use.passes&&!use.air&&ready(m,use)&&!missing(m,use)&&(!costly(use)||chance(m,L.burst*.5)))
  const plan=pick(m,{...L.shots,pass:uses.length?L.shots.pass:0,leap:L.shots.leap*(m.gap>3.4||m.gap<1?.3:1)})
  if(plan==='none')return
  const low=first.level==='low'||first.level!=='over'&&ducks(m)
  // Over it and onto them, if it is not too far.
  const over=s=>{
    const f=s.fighters[m.seat]
    return !f.leap?up|m.toward:f.leap>26&&f.leap<30?bits.front:0
  }
  for(let i=0,shot;(shot=coming(m))&&shot.n===first.n;i++){
    const {eta}=shot
    if(plan==='leap'&&i%2===0&&eta<34&&eta>2&&neutral.has(m.me.move)){
      const {what}=imagine(m,over,46)
      if(what!=='hurt'&&what!=='held')return yield* leap(m)
    }
    if(plan==='pass'&&eta<30&&neutral.has(m.me.move)){
      const use=uses[i%uses.length],force=use.forces[i%use.forces.length],{what}=missing(m,use)?{}:trial(m,use,force)
      if(what==='hit'||what!==undefined&&eta<16&&what!=='hurt'&&what!=='held')return yield* technique(m,use,force,L.beat[0])
    }
    // Until then there is ground to be gained.
    if(eta<L.twist+7)yield cover(m,low)
    else yield plan==='guard'&&eta>16&&m.gap>1.6&&L.turn>.2?m.toward:0
  }
  while(m.me.stun)yield cover(m,low)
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
  const lead=4+int(m,5),careful=chance(m,m.level.guard),low=ducks(m)
  while((floored.has(m.me.move)||m.me.stun)&&busy(m.me)>lead)yield careful?cover(m,low):0
  if(neutral.has(m.me.move))return
  const bold=chance(m,m.level.wake)
  // The motion of a reversal is made while the feet find the floor.
  if(!bold)return yield* shield(m,ducks(m),12+int(m,16))
  yield* act(m,choose(m,['low','tall','jab','throw','step','upper',...m.book.uses.filter(use=>['riser','counter','grab','warp'].includes(use.kind)).map(use=>use.name)]))
}
// Hits somebody who cannot recover in time.
function* counter(m){
  m.mode='punish'
  const low=ducks(m)
  // Either behind the guard or on the way in, and not one after the other all the time.
  for(let i=0,wary=false;i<30;i++){
    const left=busy(m.foe)-busy(m.me)
    if(left<6)return
    const move=lurks(m.foe)?able(m,'throw')?'throw':'':opening(m,left)
    if(move)return yield* move==='throw'?clinch(m):string(m,move)
    wary=!!blow(m.foe)&&m.gap<theirs(m,m.foe.move)+(wary?.45:.15)
    yield wary?cover(m,low):m.toward
  }
}
const openings={cross:5,hook:4,jab:3,front:1.5,high:2.5,body:1,dig:2,upper:1}
function opening(m,left){
  if(blow(m.foe))return ''
  const options={}
  for(const k in openings)if(startup(m,k)<left-1&&able(m,k))options[k]=openings[k]
  for(const use of m.book.uses){
    if(use.air||use.kind==='counter'||!able(m,use.name)||costly(use)&&!chance(m,m.level.burst))continue
    if(startup(m,use,strength(m,use,true))<left-1)options[use.name]=(note(m,use)?.loss||0)*(costly(use)?.8:.35)*(m.level.check||.4)
  }
  const move=pick(m,options)
  if(!move||!chance(m,m.level.check))return move
  return (special(move)?trial(m,useOf(m,move),strength(m,useOf(m,move),true)).what==='hit':lands(m,move))?move:''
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
  const shot=m.now.shots.length?coming(m,60):null
  if(shot&&shot.n>m.flying&&m.mode!=='leap'){
    // Whoever has his hands full looks again later.
    if(busy(me)>shot.eta)return null
    m.flying=shot.n
    if(m.mode==='shield'){m.until=Math.max(m.until,m.tick+shot.eta+8);return null}
    if(busy(me)<6)return dodge(m,shot)
  }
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
  if(foe.move==='dash')return !neutral.has(me.move)||m.gap>danger(m)+.4||!chance(m,L.look+follows(m,'high','mid','low','under')*.5)?null:
    jabs(m)?string(m,'jab'):shield(m,ducks(m),16+int(m,8))
  const b=blow(foe)
  if(!b)return null
  // A miss right in front of us is an invitation.
  if(m.gap>theirs(m,foe.move)+.1)return neutral.has(me.move)&&chance(m,L.punish+read(m))?counter(m):null
  // A super move stops the world for a moment, and everybody looks up.
  const awake=chance(m,L.guard+read(m)+(skillOf(foe)?.super?.35:0)),low=b.level==='low'?awake:b.level==='over'?!awake:ducks(m)
  // Who does not see it coming stays as he is behind the guard.
  if(m.mode==='shield'){
    if(awake)m.low=low
    m.until=Math.max(m.until,m.tick+b.end+6+frozen(m))
    return null
  }
  if(b.eta<=busy(me)||!awake)return null
  if(neutral.has(me.move)){
    // Parry, armour and whatever cannot be touched are answers. A jab may get
    // there first, and what runs along the floor passes below a jump.
    if(chance(m,L.reply*1.6)){
      const list=m.book.uses.filter(use=>!use.air&&!costly(use)&&answering(m,use,b.level)>0&&able(m,use.name))
      list.sort((x,y)=>answering(m,y,b.level)-answering(m,x,b.level))
      for(const use of list.slice(0,2)){
        const force=strength(m,use,true)
        if(trial(m,use,force).what==='hit')return technique(m,use,force,L.beat[0])
      }
    }
    if(chance(m,L.reply*(foe.move==='special'?2:.6))){
      if(b.eta>hop.first+3&&m.gap>1.1&&!['hurt','held'].includes(imagine(m,(s,t)=>t<3?up|m.toward:0,b.end+4).what))return leap(m)
      if(b.eta>startup(m,'jab')&&able(m,'jab')&&lands(m,'jab'))return string(m,'jab')
    }
  }
  if(b.level==='throw')return b.eta>hop.first+3&&chance(m,.5)?leap(m,-1):backstep(m)
  return shield(m,low,b.end+4+int(m,6)+frozen(m))
}
// What a move earns against a blow of that kind. A raised hand is asked whether it
// takes such a blow at all.
const answering=(m,use,level)=>{
  if(use.kind==='counter')return (own(m.me.id,use.id,use.forces[0]).parry.levels||['high','mid','over']).includes(level)?9:-9
  const n=tried(m.book,m.page,use)
  return n?promise(n,m.gap,level==='over'?'mid':level==='throw'?'throw':level):0
}

// ------------------------------------------------------------------- choosing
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
  if(!sortsOf(foe.id).includes('shot'))p.shot=0
  else if(m.gap>2)p.shot*=1.6
  // Whoever stands over somebody getting up is about to do something.
  if(m.plight)for(const k of ['high','mid','under','low','throw'])p[k]*=2.2
  for(const k in p)sum+=p[k]
  for(const k in p)p[k]/=sum
  p.blow=p.high+p.mid+p.under+p.low
  return p
}
// Late in the round whoever is ahead can wait, and the other one cannot.
const clockOf=m=>m.now.time<12?clamp((m.me.hp-m.foe.hp)/5,-6,6):0
// What an option promises right now, in points of damage.
function value(m,name,p){
  const {me,foe,level:L}=m,clock=clockOf(m)
  if(name==='drift')return L.calm+clock+(m.tick<m.wary?4:0)+m.wariness.drift
  let sum=(L.likes[name]||0)+(m.mood[name]||0)+(m.taste[name]||0)
  if(special(name))return sum+prospect(m,useOf(m,name),p)
  sum+=(styles[me.id].likes[name]||0)+(m.wariness[name]||0)
  habits.forEach((k,i)=>{sum+=p[k]*worth[name][i]})
  const lead=busy(foe)-busy(me),close=m.gap<theirs(m,'cross')+.12
  if(lurks(foe))sum+=strikes[name]?-14:name==='throw'?8:0
  if(strikes[name]||name==='throw'){
    // Whoever is free first wins the race, slow blows need a longer lead.
    const race=clamp((lead+8-startup(m,name))/6,-1,1)
    if(race>0||close)sum+=p.blow*race*12
    const need=Math.max(0,m.gap-mine(m,name))
    sum-=need*9+(need?(p.high+p.mid)*4:0)
  }
  if(name==='low'||name==='tall')sum+=Math.max(0,clock)*.5+clamp(-lead*.5,-3,4)-(close?0:6)
  // A step back is for getting away from somebody who is there.
  if(name==='step')sum-=(cornered(me)?8:0)+Math.max(0,m.gap-1.7)*6
  // From here the kick comes down on their shoulders. Out of a corner the way
  // leads over their head.
  if(name==='leap')sum-=cornered(me)&&m.gap<1.4?-3:Math.abs(m.gap-2.3)*5
  return sum
}
// The same for a move of its own, from what the book says about it.
function prospect(m,use,p){
  const {me,foe,level:L}=m,n=tried(m.book,m.page,use),lead=busy(foe)-busy(me)
  let sum=(L.likes.special||0)+(styles[me.id].likes.special||0)*.5+L.curious*(use.kind==='counter'?2:1)/(1+(m.shown[use.name]||0))
  const about=who=>n?promise(n,m.gap,who):hunches[use.kind][habits.indexOf(who)]
  // Up in the air it is worth what the jump is worth, and a little less.
  if(use.air){
    habits.forEach((k,i)=>{sum+=p[k]*(worth.leap[i]*.6+hunches[use.kind][i]*.3)})
    return sum-Math.abs(m.gap-(use.skill.shots.length?3:2.2))*4
  }
  // What takes long to arrive is seen and guarded, by most people. And few of
  // their blows begin on the very tick that would make a difference, more often
  // they are still thinking about it, or behind the guard.
  const aware=n?.to&&use.kind!=='grab'?clamp((soon(n,m.gap)-11)/18,0,.75):0
  const open=about('still'),shut=(about('stand')+about('crouch'))/2,calm=open*(1-aware)+shut*aware
  // Somebody who is getting up is different, that is when they come.
  const sharp=use.kind==='counter'?m.plight?.6:.45:m.plight?.8:.3
  let even=p.blow*(1-sharp)*(calm*.35+shut*.65)
  for(const k of habits)if(p[k])even+=p[k]*(k==='still'||k==='squat'?calm:blows.has(k)?about(k)*sharp:about(k))
  // Whoever is still busy cannot do anything about it for so long.
  const ticks=startup(m,use),head=clamp((lead-1)/ticks,0,1)
  sum+=even+(open-even)*head
  // Whoever has the first move uses it, and a raised hand is there for just that.
  if(lead<0)sum+=p.blow*clamp(lead/8,-1,0)*(use.kind==='counter'?-6:10)
  // Nobody walks up with a charge, they have to come to him.
  if(n?.to&&use.kind!=='mirror')sum-=Math.max(0,m.gap-Math.max(n.to,use.forces.includes(2)&&note(m,use,2)?.to||0))*(charging(use.skill)?20:9)+Math.max(0,n.from-m.gap)*12
  // Something it has put there before, waiting for a push.
  const {drive}=use.skill
  if(drive&&m.now.shots.some(e=>e.seat===m.seat&&e.skill===drive.skill&&e.k!==drive.k&&e.hits>0&&(e.x-me.x)*me.face>0&&Math.abs(e.x-me.x)<2))sum+=7
  // To hold down and back for a while first is no sacrifice, but it takes time.
  return sum-2-missing(m,use)*.07
}
const blows=new Set(['high','mid','under','low'])
function choose(m,names){
  const p=forecast(m),weights={}
  for(const name of names){
    const use=special(name)&&useOf(m,name)
    if(use&&(!ready(m,use)||costly(use)))continue
    weights[name]=Math.exp(Math.min(30,value(m,name,p))/m.level.heat)
  }
  return pick(m,weights)
}
function* act(m,name){
  m.blur=(roll(m)-.5)*2*m.level.aim
  m.trial=''
  if(name==='drift')return yield* drift(m,span(m,m.level.rest))
  // High or low is a guess, until there is a reason to know better.
  if(name==='low'||name==='tall')return yield* shield(m,chance(m,read(m)*2)?ducks(m):name==='low',12+int(m,16))
  if(name==='step')return yield* backstep(m)
  // The same thing again surprises nobody, unless it keeps working.
  m.taste[name]=(m.taste[name]||0)-2.2
  m.trial=name
  m.mode='approach'
  if(name==='throw')yield* clinch(m)
  else if(name==='leap'){if(yield* close(m,2.6,40))yield* leap(m)}
  else if(special(name))yield* perform(m,useOf(m,name))
  else if(yield* close(m,mine(m,name)-.05)){
    yield* waver(m)
    // A big swing is only worth starting when it will arrive.
    if(startup(m,name)<13||!chance(m,m.level.check)||attempt(m,name).what)yield* string(m,name)
  }
  m.breath=m.tick+span(m,m.level.rest)
}
// A moment of doubt in front of them, unless it knows what is coming. Whoever has
// learned that much keeps his knees bent and his guard up.
function* waver(m){
  if(chance(m,m.level.doubt-read(m)*1.5))yield* wait(m,8+int(m,14),chance(m,m.level.cover)?m.away|down:0)
}
// Gets into place for a move of its own, and does it if it still makes sense.
function* perform(m,use){
  if(use.air){
    if(yield* close(m,use.skill.shots.length?3.4:2.6,40))yield* leap(m,use.skill.shots.length&&m.gap<2&&chance(m,.4)?-1:1,use)
    return
  }
  const {to=0,from=0}=note(m,use)||{},most=Math.max(to,...use.forces.map(force=>note(m,use,force)?.to||0))
  const anywhere=roaming(m,use)
  if(missing(m,use)>4)yield* charge(m,use)
  if(!anywhere&&!(yield* close(m,most-.06-(charging(use.skill)?.1:0))))return
  if(!anywhere&&off(m)<from-.05)for(let i=0;i<20&&off(m)<from;i++)yield m.away
  if(!anywhere)yield* waver(m)
  let force=anywhere?use.forces[int(m,use.forces.length)]:strength(m,use)
  if(force<0)return
  if(chance(m,m.level.check)&&use.kind!=='counter'&&use.kind!=='boon'&&use.kind!=='trap'){
    // Not into an open fist, and a swing has to arrive.
    const {what}=trial(m,use,force)
    if(what==='hurt'||!what&&!anywhere)return
  }
  yield* technique(m,use,force)
}

// A full gauge itches. Whoever is too eager spends it on somebody who is out of reach
// or still on the floor.
function itches(m){
  const big=m.me.gauge>=gauge.full&&m.round>=m.grace&&m.book.uses.find(costly)
  return big&&!missing(m,big)&&chance(m,m.level.wild*(floored.has(m.foe.move)||m.gap>(note(m,big)?.to||0)?1:.15))
}
export function decide(m){
  const {me,foe,level:L}=m,own=busy(me),left=busy(foe)-own
  if(own>6)return recover(m)
  const shot=m.now.shots.length?coming(m,40):null
  if(shot&&shot.n!==m.spared){
    m.spared=shot.n
    m.flying=Math.max(m.flying,shot.n)
    return dodge(m,shot)
  }
  if(itches(m))return technique(m,m.book.uses.find(costly))
  if(floored.has(foe.move))return hover(m)
  if(left>=6&&m.passed!==foe.serial){
    m.passed=foe.serial
    if(chance(m,L.punish+read(m)))return counter(m)
  }
  if(m.nerve<-.35&&!cornered(me)&&chance(m,.8))return regroup(m)
  const calm=m.round<m.grace||m.tick<m.breath&&left<3
  // From afar there is always time for something that flies.
  const names=m.book.uses.filter(use=>!calm||m.round>=m.grace&&use.kind==='counter').map(use=>use.name)
  return act(m,choose(m,[...calm?calmly:common,...names]))
}
// Still recovering. The guard is up by the time it counts.
function* recover(m){
  const low=ducks(m),careful=chance(m,m.level.guard)
  while(busy(m.me)>1)yield careful&&busy(m.me)<12?cover(m,low):0
}
// The other player is on the floor. Meet them as they get up, or keep away.
function* hover(m){
  m.mode='meaty'
  const {foe,level:L}=m,options={...meaty}
  if(chance(m,L.check?.75:.3))for(const use of m.book.uses){
    const n=tried(m.book,m.page,use)
    if(use.air||costly(use)||!n||!ready(m,use))continue
    // Whoever gets up mostly guards. What helps itself has all the time it needs now.
    const row=n.rows[0]
    if(!row)continue
    const good=use.kind==='boon'||use.kind==='trap'?6:.35*row.still+.3*row.stand+.25*row.crouch+.1*row.high
    if(good>0)options[use.name]=clamp(good*.45,0,4)*(1+1/(1+(m.shown[use.name]||0)))
  }
  const move=chance(m,L.press)?pick(m,options):''
  if(!move)return yield* drift(m,30)
  const use=special(move)?useOf(m,move):null
  if(use&&(use.kind==='boon'||use.kind==='trap')){
    // As much of it as there is time for before they are up and here, or nothing at all.
    const time=force=>{const skill=own(m.me.id,use.id,force);return ticksTo(skill,skill.frames)}
    const left=busy(m.foe)+10-lengthOf(use.skill,L.beat[0]),forces=use.forces.filter(force=>time(force)<=left)
    if(forces.length)yield* technique(m,use,forces.reduce((a,b)=>time(b)>time(a)?b:a),L.beat[0])
    return
  }
  // The best moment is the first one after they are up. Nobody hits it always.
  const waits=move==='low',anywhere=use&&roaming(m,use)
  const distance=waits?mine(m,'jab')-.05:anywhere?Math.max(1.4,Math.min(2.6,m.gap)):mine(m,move)-.06
  const lead=waits?0:(use?startup(m,use)-missing(m,use):startup(m,move))-(move==='throw'?8:3)-int(m,3+L.late)+1
  while(floored.has(m.foe.move)&&busy(m.foe)>lead+1)
    yield use&&missing(m,use)&&m.gap<distance+.5?m.away|down:m.gap>distance?m.toward:m.gap<distance-.25?m.away:busy(m.foe)<14?m.away|down:0
  if(waits)return yield* shield(m,true,24)
  if(move==='throw')return yield* clinch(m)
  if(!use){if(able(m,move))yield* string(m,move);return}
  if(missing(m,use))return
  const force=anywhere?use.forces[int(m,use.forces.length)]:strength(m,use)
  if(force>=0)yield* technique(m,use,force)
}
// Nobody turns on the spot. A new direction needs a moment without one, and two
// taps that were not meant as such must not become a dash.
export function steer(m,value){
  const mask=value&keys,quick=value&rolling,side=mask&3
  if(!side||side===3)return mask
  if(side!==m.side&&m.tick-m.turn<(quick?2:m.level.twist+1))return mask&~3
  const twice=!quick&&m.me.stick&&tapped(remember(m.me.stick,numpad(mask)))
  if(twice&&!(value&urgent))return mask&~3
  m.side=side
  m.turn=m.tick
  // By way of the corner of the stick it is no second tap.
  return twice?mask|down:mask
}
