// Fixed simulation ticks. The only inputs are the two direction/button masks.
// All mutable play state lives in the snapshot so clients can rewind and replay.
import { clips,strikes,crouching,airborne,string,scaling,grab,dash,walk,cadence,stage,rest,buttons,punches,
  hop,soar,leapFrame,traits,gauge,flash } from './arsenal.js'
import { physique } from './physique.js'
import { bits,everything,heading,motions,numpad,remember as recall,tapped } from './commands.js'
import { asked,drum,finisher,kits,meant,movesOf,own,rate,skillOf,strength,ticksTo } from './kits.js'
import { aloft,ducking,fade,fixed,gapOf,height,immune,limbBox,reachable,struckBy,struckIn } from './contact.js'
import { arrives,batter,bounds,crowded,dangerous,dataOf,drift,launch,meets,sweep } from './shots.js'
export { bits } from './commands.js'
export { combatPose,warm } from './contact.js'

const blows=buttons.reduce((mask,name)=>mask|bits[name],0)
const throws=bits.jab|bits.shin
const holds=bits.left|bits.right|bits.down
export const {wall}=stage
const gravity=.0046, minute=3600
// How quickly somebody who leapt comes down again, the same as in a jump.
const fall=fixed(8*hop.height/(hop.last-hop.first)**2)
// A press is remembered for `memory` ticks. Once a string is under way the
// presses behind it wait for the next blow to connect, but only for that.
const memory=11, patience=32, stringOnly=2048
// Fingers are not exact. For this many frames a press may still become what the
// rest of it says, and for this many ticks a jump may.
const second=4, crouched=6
export const neutral=new Set(['idle','walk','squat','guard'])
// A slam is a body that already lies flat when it leaves the thrower's hands.
const spots={head:0,body:3,leg:6,slam:9}
const clamp=(x,min,max)=>Math.min(max,Math.max(min,x))

// face   side the fighter looks to, 1 or -1. Follows the opponent when free.
//        turned: ticks since it last changed.
// skill  the move of his own that he is doing while `move` is 'special', force
//        how hard the button was, button the bit of it.
// lift   height of the whole body above its clip, rise its vertical speed, drift
//        the horizontal one while a move of his own carries him.
// leap   tick within a jump, kept while an air strike replaces the clip.
// touch  frame on which the current move met the opponent, 0 on a whiff, clean
//        whether that was more than a guard.
// after  tier of the blow that the current one follows, 0 outside a string, and 8
//        more once there was a special move in it.
// combo, loss   blows and damage taken since this fighter last had control.
//        links: how many actions that took, by: the number of the last one.
// best, peak    longest combo and largest combo damage dealt in the match.
// safe   ticks nothing can touch this fighter, slip ticks no throw can.
// raise  ticks since the way back was pressed, used to detect a just guard.
// wait   ticks a pose has been held, or the feet had been free before a common blow,
//        count how often a move began again, tipped whether it struck with the tip.
// serial counts the actions this fighter has started. Sound and animation tell
//        a second jab from the first by it.
// last, hold   the raw mask of the previous tick and the part of it that
//        steers the fighter, empty outside the fight.
// stick, drum  what the directions and one button have been doing: which one it is, how
//        often it was hit in a row, how long ago, and how long after the one before.
// past   ticks since he last asked for the special move he did then, prior the same for
//        the one before, ready whether the gauge was full before he did.
// gauge  0 to 1000, see arsenal.js.
function player(id,face,past={}){
  return {id,face,turned:99,x:-stage.home*face,hp:100,wins:past.wins||0,best:past.best||0,peak:past.peak||0,
    gauge:past.gauge||0,move:'idle',skill:'',force:1,button:0,frame:1,dir:0,speed:0,push:0,lift:0,rise:0,drift:0,leap:0,
    stun:0,pain:0,combo:0,links:0,by:0,loss:0,juggle:0,safe:0,slip:0,
    spent:false,touch:0,clean:false,after:0,grab:false,pull:[0,0],parry:false,toss:0,wait:0,count:0,tipped:false,
    last:0,hold:0,serial:past.serial||0,low:0,raise:99,rested:99,queue:[],stick:[],drum:[0,0,99,0],past:99,prior:99,ready:false,burst:0}
}

// A drill never ends: health refills once the victim recovers and the clock
// stands still. Everything else about it is an ordinary match.
export function createMatch(p1Id,p2Id,{drill=false}={}){
  for(const id of [p1Id,p2Id]){
    if(!Number.isInteger(id)||id<1||id>=kits.length)throw new RangeError('Unknown fighter')
  }
  // `flash` holds [seat, ticks left] while everything stands still for a super
  // move, `made` counts the shots.
  const s={tick:0,phase:'intro',timer:120,time:60,remaining:minute,round:1,winner:-1,
    fighters:[player(p1Id,1),player(p2Id,-1)],shots:[],made:0,fx:[],stop:0,slow:0,flash:null}
  if(drill)s.drill=true
  return s
}

function note(s,type,x,y,attacker,more){
  s.fx.push({x:fixed(x),y:fixed(y),tick:s.tick,type,attacker,skill:'',power:0,...more})
}
// A shot that was sent back is still a move of the other one. `owner` says whose. One
// that is gone is kept as it was, for whoever paints what is left of it. Nothing is heard
// of one that was swallowed but the swallowing.
const ownerOf=(s,e,seat=e.seat)=>s.fighters[seat].id===e.id?null:{owner:e.id}
const report=(s,seat)=>(type,x,y,e)=>note(s,type,x,y,seat??e.seat,{skill:e.skill,...ownerOf(s,e,seat),...type==='fade'&&{shot:{...e}},...e.eaten&&{quiet:true}})
function setMove(f,move,frame=1){
  f.move=move;f.frame=frame;f.skill=''
  f.dir=f.speed=f.drift=0
  f.spent=f.clean=f.parry=f.grab=f.tipped=false
  f.touch=f.toss=f.wait=f.count=f.after=f.button=0
}
const hold=(f,move)=>{if(f.move!==move)setMove(f,move)}
const toward=(f,foe)=>Math.sign(foe.x-f.x)||f.face
function aim(f,foe){
  const face=toward(f,foe)
  if(face===f.face)return
  f.face=face
  f.turned=0
}
const fill=(f,n)=>{f.gauge=Math.min(gauge.full,f.gauge+Math.round(n))}
const strikeOf=f=>{
  const skill=skillOf(f)
  return skill?skill.kind==='normal'?skill:null:strikes[f.move]
}

// ---------------------------------------------------------------------- guard
// Holding the way that leads away from the opponent is the guard. As long as
// nothing threatens it is a step back.
const backs=(f,side)=>heading(f.hold)===-side&&!(f.hold&bits.up)
const stands=d=>!d.leap&&!d.lift&&neutral.has(d.move)
// `sides` are the ways the blow may be coming from. While a guard is being shaken
// it holds by itself.
const shields=(d,sides)=>d.move==='guard'&&d.stun>0||stands(d)&&!d.stun&&sides.some(side=>backs(d,side))
function guarded(d,level,sides){
  const low=!!(d.hold&bits.down)
  return level!=='none'&&shields(d,sides)&&(level!=='low'||low)&&(level!=='over'||!low)
}

// Metres per second on foot, towards the opponent or away from him.
const stride=(f,ahead)=>fixed((walk.forward+(1-physique(f.id).thigh)*walk.light)*(ahead?1:walk.back)*traits[f.id].walk)

// What somebody is in the middle of, a tick further on.
function goOn(s,f,foe){
  if(f.leap)fly(s,f,foe)
  else if(f.move==='special')perform(s,f,foe)
  else{f.frame++;travel(f)}
}
// Is there anything on its way that he has to guard? A blow that will be there in a
// moment and finds him where he stands stops his feet, high or low: whoever holds
// straight back against a low one stands there with the wrong guard and is struck.
// Until then he walks, so a slow blow or one from further away meets nobody. In front
// of a shot he walks on for as long as that keeps it off him.
const soon=9
function strikesSoon(f,skill){
  if(!skill){
    const active=strikes[f.move]&&clips[f.move].active
    return !!active&&!f.spent&&f.frame<=active[1]&&f.frame>=active[0]-soon
  }
  // Whoever hangs in the air goes through the same frames again.
  return f.lift>0&&!!skill.hang||
    skill.hits.some(hit=>!hit.held&&f.frame<hit.to+1&&ticksTo(skill,hit.at)-ticksTo(skill,Math.floor(f.frame))<=soon)
}
function threatened(s,f,foe){
  const gap=Math.abs(foe.x-f.x),skill=skillOf(foe),low=!!(f.hold&bits.down)
  const step=low?0:-f.face*stride(f)/60,helps=({level})=>level!=='none'
  if(strikesSoon(foe,skill)){
    // Both of them as they will be, on a stage of their own.
    const a={...foe,queue:[]},d={...f,move:'guard',frame:f.move==='guard'?f.frame:1},apart={phase:'',tick:0,fx:[],shots:[],fighters:[a,d]}
    for(let n=0;n<soon;n++){
      goOn(apart,a,d)
      d.frame++
      const met=strikeAt(a,d)
      if(met&&helps(met.hit))return true
    }
  }
  // Nobody walks out of hands that are already reaching for him: a guard is what a
  // throw is there to beat.
  if(foe.move==='throw'&&foe.frame<=grab.last&&gap<=grabRange(foe,f))return true
  if(skill?.grab&&!skill.grab.air&&foe.frame<=skill.grab.to&&gap<=gapOf(foe,f)+skill.grab.reach)return true
  // What leaves the hands on this very tick is not seen yet.
  return s.shots.some(e=>e.age&&s.fighters[e.seat]!==f&&dangerous(e)&&helps(dataOf(e))&&arrives(e,f,foe,step,soon+5))
}

// Caught before its last active frame, a strike is answered with a counter.
function exposed(d){
  if(d.move==='throw')return true
  const skill=skillOf(d)
  if(skill)return d.frame<=skill.over
  return !!strikes[d.move]&&d.frame<=clips[d.move].active[1]
}

// A short fighter's jab lands in the belly of a tall one. The body recoils
// where it was struck, not where the move usually goes.
function struck(d,y,spot){
  if(spot==='leg'||spot==='slam')return spot
  const at=(y-d.lift)/(height(d.id)*(ducking(d)?.72:1))
  return at>.70?'head':at>.34?'body':'leg'
}

// ---------------------------------------------------------------------- blows
// `turn` is the number of the action the blow belongs to, `side` the way it
// drives the body.
function wound(s,i,{x,y,damage,stun=0,push=0,fell=null,power=1,spot='head',skill='',move='',supreme=false,stop,held=false,spare=false,thrown=false,turn,side,whose}){
  const a=s.fighters[i],d=s.fighters[1-i]
  const from=traits[a.id],to=traits[d.id]
  const linked=d.move==='air'||d.move==='held'||d.move==='hurt'&&d.stun>0
  const before=linked?d.combo:0,number=turn??a.serial
  const links=!before?0:d.by===number?d.links:d.links+1
  const counter=!before&&exposed(d)
  const punish=!before&&!counter&&(!!strikes[d.move]||d.move==='special')
  // A super move keeps more of its force at the end of a combo.
  const amount=Math.max(1,Math.round(damage*from.power*to.tough*
    Math.max(supreme?.6:0,scaling[Math.min(links,scaling.length-1)])*(counter?1.2:1)))
  const away=side||Math.sign(d.x-a.x)||a.face
  const floating=aloft(d),lift=d.lift,part=struck(d,y,spot)
  const juggle=d.move==='air'?d.juggle+(d.by===number?0:1):held||d.move==='held'?d.juggle:0
  // Restoring the last point after the exchange would already have launched the
  // partner and interrupted the combo with a knockout freeze.
  d.hp=Math.max(s.drill||held||spare?1:0,d.hp-amount)
  d.combo=before+1
  d.links=links
  d.by=number
  d.loss=(before?d.loss:0)+amount
  a.best=Math.max(a.best,d.combo)
  a.peak=Math.max(a.peak,d.loss)
  if(!supreme)fill(a,amount*gauge.deal)
  fill(d,amount*gauge.take)
  if(held){
    d.pain=spots[part]+power
    d.frame=1
    s.stop=Math.max(s.stop,stop??5)
    note(s,'hit',x,y,i,{skill,power,move,combo:d.combo,amount,held:true})
    return
  }
  if(!fell&&(floating||!d.hp))fell=[.044,.030]
  // The last blow of a round sends him flying. What drives him down does so then, too,
  // and the end of a hold goes where it always does.
  if(!d.hp&&!thrown&&fell[0]>=0)fell=[Math.max(.056,fell[0]),Math.max(.044,fell[1])]
  setMove(d,fell?'air':'hurt')
  d.leap=0
  if(fell){
    d.lift=Math.max(lift,.001)
    d.rise=fell[0]*(juggle?.8:1)
    d.push=fixed(away*fell[1]*(fell[1]>.05?1:from.reel))
    d.juggle=juggle
    d.stun=0
  }else{
    d.rise=0
    d.lift=0
    d.stun=stun+(counter?5:0)
    d.push=fixed(away*push*from.reel)
  }
  d.pain=spots[part]+power
  s.stop=Math.max(s.stop,d.hp?stop??(skill?[7,9,14]:[6,9,12])[power]:22)
  note(s,d.hp?'hit':'ko',x,y,i,{skill,power,move,combo:d.combo,amount,...whose,
    ...counter&&{counter:true},...punish&&{punish:true}})
  for(const e of s.shots)if(e.seat===1-i&&dataOf(e).frail)e.hits=0
}

// Everything about the blow comes in with the hit. In a trade the first blow
// has already replaced the other attacker's move by the time his lands.
function resolve(s,i,{hit,spot,skill,move,frame,answer,serial,wait,shot,trade}){
  const a=s.fighters[i],d=s.fighters[1-i]
  const from=traits[a.id],to=traits[d.id]
  const mine=!shot&&a.serial===serial&&a.move===move
  const limb=skill?'':clips[move].limb
  const family=skill?1:(limb.endsWith('Foot')?from.kick:from.punch)*
    (hit.level==='low'?from.low:1)*(hit.air?from.air:1)
  const tip=!!hit.tip&&spot.far>hit.tip.beyond
  const charge=1+(shot?shot.gain||0:skill?(skill.hold?.gain||0)*wait:0)
  const damage=(tip?hit.tip.damage:hit.damage)*family*charge,{power}=hit
  const side=shot?shot.dir*Math.sign(shot.vx||1):Math.sign(d.x-a.x)||a.face
  if(mine){a.spent=true;a.touch=frame}
  const named=skill?.id||'',supreme=!!skill?.super,whose=shot&&ownerOf(s,shot)
  if(answer==='parry'){
    const next=skillOf(d).parry
    s.stop=Math.max(s.stop,11)
    fill(d,gauge.just)
    note(s,'parry',spot.x,spot.y,i,{power:1})
    // He answers whoever has jumped over him as well.
    if(!d.lift)aim(d,a)
    enter(s,1-i,next.go)
    s.fighters[1-i].parry=true
    return
  }
  if(answer==='block'){
    const just=d.raise<=to.just&&!d.stun
    // Only what takes a command goes through a guard. A blow with a direction is a blow.
    const chip=just||!skill||skill.kind==='normal'?0:Math.max(1,Math.floor(damage/8))*to.chip
    d.hp=Math.max(1,d.hp-chip)
    hold(d,'guard')
    d.push=fixed(side*hit.shove*from.reel*to.brace*(just?.4:1))
    d.stun=just?5:Math.max(4,hit.block-to.quick)
    s.stop=Math.max(s.stop,just?10:hit.stop??[4,6,8][power])
    if(just)fill(d,gauge.just)
    if(!supreme)fill(a,damage*gauge.deal*gauge.press)
    note(s,just?'just':'block',spot.x,spot.y,i,{skill:named,power,move,...whose})
    return
  }
  if(answer==='armor'){
    // The shoulder plate takes the blow at half damage and keeps coming.
    d.hp=Math.max(1,d.hp-Math.max(1,Math.round(damage*from.power*to.tough*.5)))
    s.stop=Math.max(s.stop,7)
    note(s,'armor',spot.x,spot.y,i,{power})
    return
  }
  const next=hit.go&&mine&&!trade?own(a.id,hit.go,a.force):null
  if(next?.carry){
    // Whoever is struck on the same tick cannot hold on to anybody. The body is
    // still needed, so this blow does not finish it.
    wound(s,i,{...hit,...spot,damage,stun:30,fell:null,spare:true,skill:named,move,supreme,turn:serial})
    seize(s,i,next.id)
    return
  }
  const later=skill&&!shot&&!hit.fell&&skill.hits.find(h=>h.at>frame)
  wound(s,i,{...hit,...spot,damage,skill:named,move,supreme,turn:serial,side:shot?side:0,whose,
    stun:later?Math.max(hit.stun,later.at-frame+8):hit.stun,fell:tip?hit.tip.fell:hit.fell})
  if(mine){
    a.clean=true
    a.tipped=tip
    if(hit.go&&!trade)enter(s,i,hit.go)
  }
}

// ---------------------------------------------------------------------- input
// Remember presses for a few ticks, with the directions held at that moment and
// the moves of his own they ask for. ↓ and a button may be released before the
// fighter is free to act on them. A button already down when the fight starts
// counts as pressed at that moment.
function remember(f,foe,mask,frozen){
  const edge=mask&~f.hold,was=f.hold
  // Read a throw before the two light buttons can complete a special move.
  const pressed=edge&bits.throw||(edge&throws)===throws?bits.throw:edge&(blows|bits.up)
  f.hold=mask
  if(f.turned<99)f.turned++
  if(f.past<99)f.past++
  if(f.prior<99)f.prior++
  // Presses do not grow old while a blow holds both fighters still. What comes
  // too late for a strike in the air waits for the floor, and a jump, but nothing
  // else, waits for as long as ↑ is held.
  if(f.queue.length&&!frozen&&(!f.leap||f.leap<hop.last-7))
    f.queue=f.queue.map(([m,ttl,...skills])=>[m,m&mask&bits.up&&!(m&(blows|bits.throw))?ttl:ttl-1,...skills]).filter(([,ttl])=>ttl>0)
  f.stick=recall(f.stick,numpad(mask))
  const struck=pressed&blows
  if(struck){
    const kind=punches.some(name=>struck&bits[name]),before=punches.some(name=>f.drum[0]&bits[name])
    f.drum=[struck,kind===before&&f.drum[2]<=drum.pause?f.drum[1]+1:1,0,f.drum[2]+1]
  }else if(f.drum[2]<99){
    const [button,often,ago,before]=f.drum
    f.drum=[button,often,ago+1,before]
  }
  if(pressed){
    // Up and a strike on the same tick are meant one after the other, unless they
    // are the end of a motion.
    const skills=struck?meant(f,struck):[]
    const q=pressed|mask&holds,both=pressed&bits.up&&struck&&!(q&(bits.down|bits.throw))
    f.queue=[...f.queue,...both&&!skills.length?[[q&~blows,memory],[q&~bits.up,memory]]:[[q,memory,...skills]]].slice(-3)
  }
  const tap=tapped(f.stick)
  if(tap)f.burst=tap*6
  else if(f.burst&&!frozen)f.burst-=Math.sign(f.burst)
  // The guard is as old as the press that raised it.
  const side=toward(f,foe),back=m=>heading(m)===-side&&!(m&bits.up)
  if(back(mask)){
    if(!back(was))f.raise=f.rested>=16?0:99
    else if(f.raise<99)f.raise++
    f.rested=0
  }else{
    f.raise=99
    if(f.rested<99)f.rested++
  }
}

function intent(q){
  if(q&bits.throw)return 'throw'
  const button=buttons.find(name=>q&bits[name])
  if(button)return q&bits.down?crouching[button]:button
  return q&bits.up?'jump':''
}
const buttonIn=q=>buttons.find(name=>q&bits[name])||''

// What one press may mean, the most special first.
function* wishes(f,[mask,,...skills]){
  const pressed=mask&blows
  for(const id of skills){
    const force=strength(own(f.id,id),pressed)
    yield {move:'special',skill:id,force}
  }
  const plain=intent(mask)
  if(plain)yield {move:plain,skill:'',force:1}
}
// Where a move stands in a string: the light blows below the heavy ones, special
// moves above them, super moves on top.
const above=8, highest=9
const tierOf=(f,want)=>{
  if(want.move!=='special')return strikes[want.move]?.tier||0
  const skill=own(f.id,want.skill,want.force)
  return skill.super?highest:skill.kind==='normal'?skill.tier||3:above
}
// Whether the match lets somebody do a move of his own right now. A special move that
// opens into a common blow or a jump cannot follow itself behind it, or it would never
// let go of anybody.
function able(s,f,want,air=false){
  if(want.move!=='special')return true
  const skill=own(f.id,want.skill,want.force)
  if(!!skill.air!==air||f.after>=above&&!air&&skill.kind==='special')return false
  if(skill.super&&f.gauge<gauge.full)return false
  return !crowded(s,s.fighters.indexOf(f),skill)
}

// The first remembered press that the current situation has a use for.
function choose(f,usable){
  for(const [k,entry] of f.queue.entries())for(const wish of wishes(f,entry)){
    const want=usable(wish,entry[0])
    if(want)return {...want,mask:entry[0],rest:f.queue.slice(k+1)}
  }
  return null
}
// `after` is the tier of the blow that this one follows, 0 out of a free stance.
function begin(s,f,{move,skill='',force=1,mask:q=0,rest=[]},foe,after=0){
  const {lift,leap,dir,speed,wait}=f,fresh=skill&&own(f.id,skill,force),strolled=neutral.has(f.move)
  if(!fresh?.air)aim(f,foe)
  setMove(f,move)
  // The first frames of a blow still belong to what the stick was doing.
  if(strolled&&(strikes[move]||fresh?.kind==='normal'&&!fresh.hold))f.wait=wait
  f.after=after
  f.serial++
  f.queue=rest
  f.burst=0
  f.button=q&blows
  if(move==='jump'){
    f.leap=1
    f.frame=leapFrame(1)
    f.dir=heading(q)
    f.speed=fixed(hop.speed*traits[f.id].leap)
  }else if(fresh){
    f.skill=skill;f.force=force
    // A motion counts once, see asked(). The next one may have begun right behind the
    // button.
    if(fresh.kind!=='normal'){f.prior=f.past;f.past=f.drum[2]}
    f.drum=[0,0,0,0]
    if(fresh.air){
      // The jump goes on until the move says otherwise.
      const height=hop.height*traits[f.id].leap
      f.rise=fixed((soar(leap+1)-soar(leap))*height)
      f.drift=fixed(dir*speed/60)
    }
    f.leap=0
    f.lift=fresh.air?lift:0
    const seat=s.fighters.indexOf(f)
    if(fresh.super){
      f.gauge=0
      s.flash=[...s.flash||[],seat,flash]
      note(s,'super',f.x,1,seat,{skill})
    }else if(fresh.kind==='special'){f.ready=f.gauge>=gauge.full;fill(f,gauge.use)}
  }
}
// Goes on with another part of the same move. It is a new action for the eye and
// the ear, but nobody has to press anything.
function enter(s,i,id,force=s.fighters[i].force){
  const f=s.fighters[i],{lift,rise,drift,button,touch,clean}=f
  if(!own(f.id,id)){
    // A common blow instead of a part.
    setMove(f,id)
    f.after=above
    f.lift=f.rise=0
  }else{
    setMove(f,'special')
    f.skill=id;f.force=force
    Object.assign(f,{lift,rise,drift})
  }
  f.leap=0
  f.button=button
  f.serial++
  return {touch,clean}
}

// A blow that touched, clean or guarded, may flow into a stronger one.
function follow(s,f,foe){
  const strike=strikeOf(f),skill=skillOf(f),seat=s.fighters.indexOf(f)
  // Drumming on a button starts a common blow with the first stroke. It gives way as
  // soon as the rhythm is there, or a slow one would keep the hands waiting.
  if(strike&&!skill&&!f.leap){
    const next=choose(f,want=>want.move==='special'&&own(f.id,want.skill).command==='mash'&&able(s,f,want)?want:null)
    if(next){
      begin(s,f,next,foe,!f.touch?f.after:f.after<above?strike.tier:above+strike.tier)
      return true
    }
  }
  if(strike&&f.touch){
    const {frames}=skill||clips[f.move]
    if(f.frame<f.touch+2||f.frame>frames-4||f.lift)return false
    const tier=strike.tier||3
    const next=choose(f,want=>{
      const chained=string[want.move]?.[f.move]
      if(chained)want={...want,move:chained}
      if(skill?.cancel===false&&want.move==='special')return null
      return tierOf(f,want)>tier&&able(s,f,want)?want:null
    })
    if(next){
      // A jump asked for on the way comes when the string is over.
      const jumps=f.queue.filter(([mask])=>!(mask&(blows|bits.throw)))
      next.rest=[...jumps,...next.rest.filter(press=>!jumps.includes(press)).map(([mask,,...skills])=>[mask|stringOnly,patience,...skills])]
      begin(s,f,next,foe,f.after<above?tier:above+tier)
      return true
    }
    if(!skill)return false
  }
  if(skill){
    // Moves of his own open into the parts listed for them, and into the super
    // move once they have touched.
    for(const {on,from,to,need,go} of skill.then){
      if(f.frame<from||f.frame>=to+1)continue
      if(need==='touch'&&!f.touch||need==='hit'&&!f.clean||need==='block'&&!(f.touch&&!f.clean)||need==='tip'&&!f.tipped)continue
      const part=own(f.id,go),k=f.queue.findIndex(([mask,,...skills])=>{
        const pressed=mask&blows,throwing=intent(mask)==='throw'
        return on==='jump'?mask&bits.up:on==='throw'?throwing:on==='again'?skills.includes(skill.part||skill.id):
          on==='punch'?!throwing&&punches.some(name=>pressed&bits[name]):
          on==='kick'?!throwing&&buttons.slice(3).some(name=>pressed&bits[name]):pressed&bits[on]
      })
      if(k<0||part?.air&&!f.lift)continue
      const [mask]=f.queue[k],pressed=mask&blows,rest=f.queue.slice(k+1)
      if(go==='jump'||go==='throw'||strikes[go]){
        begin(s,f,{move:go,mask,rest},foe,above)
        return true
      }
      const row=on==='kick'?buttons.slice(3):on==='punch'||on==='again'?punches:null
      const force=row?Math.max(0,row.findIndex(name=>pressed&bits[name])):f.force
      if(!f.lift)aim(f,foe)
      enter(s,seat,go,on==='again'?Math.max(0,own(f.id,skill.part||skill.id).keys.findIndex(bit=>pressed&bit)):force)
      f.button=pressed
      f.queue=rest
      if(on==='again')f.past=f.drum[2]
      return true
    }
    if(skill.kind==='special'&&f.touch&&!f.lift&&foe.move!=='held'&&f.frame<skill.frames-4){
      const next=choose(f,want=>want.move==='special'&&own(f.id,want.skill).super&&able(s,f,want)?want:null)
      if(next){begin(s,f,next,foe,above);return true}
    }
    // What had been made when the button came was a special move already, and only now, a
    // moment after it, the stick has got to the end of the super move. The hand must have
    // kept going all the while, as if his feet had been free.
    if(skill.kind==='special'&&f.ready&&!f.touch&&f.past<=second+1&&f.button&&!f.lift){
      const best=finisher(f.id),want=best&&{move:'special',skill:best.id,force:strength(best,f.button)}
      if(want&&best.keys.some(bit=>f.button&bit)&&asked({...f,past:f.prior,move:'idle',wait:99},best)&&able(s,f,want)){
        begin(s,f,{...want,mask:f.button|f.hold&holds,rest:f.queue},foe,f.after)
        return true
      }
    }
    if(!strike||f.touch||f.frame>second)return false
  }
  // The stick may reach the end of a motion a moment after the button.
  if(strike&&f.frame<=second&&!f.touch&&f.button){
    for(const id of meant(f,f.button,true)){
      const want={move:'special',skill:id,force:strength(own(f.id,id),f.button)}
      if(id===f.skill||!able(s,f,want,!!strike.air))continue
      begin(s,f,{...want,mask:f.button|f.hold&holds,rest:f.queue},foe,f.after)
      return true
    }
  }
  if(skill)return false
  // Two thumbs rarely land on the same tick. Let a late one make it a throw, but not
  // one that has been there all along.
  if((f.move==='jab'||f.move==='shin')&&f.frame<=3&&!f.after&&
    f.queue.some(([mask,ttl])=>mask&(f.move==='jab'?bits.shin:bits.jab)&&ttl>memory-3)){
    begin(s,f,{move:'throw'},foe)
    return true
  }
  // In the same way a late ↓ still makes it a low strike, and a late jump takes
  // the strike along into the air. Within a combo neither may lead back to a
  // weaker blow, or two buttons in turn would never let go of anybody.
  const low=crouching[f.move]
  if(low&&f.frame<=3&&!f.touch&&f.hold&bits.down&&strikes[low].tier>f.after%above){
    begin(s,f,{move:low,mask:f.button,rest:f.queue},foe,f.after)
    return true
  }
  if(airborne[f.move]&&f.frame<=3&&!f.touch&&!f.after){
    const next=choose(f,want=>want.move==='jump'?want:null)
    if(next){
      next.rest=[[bits[f.move],memory],...next.rest]
      begin(s,f,next,foe)
      return true
    }
  }
  if(f.move==='dash'){
    const next=choose(f,(want,mask)=>mask&stringOnly||!able(s,f,want)||
      f.frame<(want.move==='special'?3:dash.cancel)?null:want)
    if(next){begin(s,f,next,foe);return true}
    if(f.frame>=dash.cancel&&heading(f.hold)===-f.face){setMove(f,'idle');control(s,f,foe);return true}
  }
  return false
}

// ----------------------------------------------------------------- movement
function glide(f,distance,start,end,was=f.frame-1){
  const n=end-start,from=fade((was-start)/n),to=fade((f.frame-start)/n)
  if(to>from)f.x+=f.face*distance*(to-from)
}
function travel(f){
  const q=traits[f.id],strike=strikes[f.move]
  if(strike)glide(f,strike.step*q.step,1,clips[f.move].active[0])
  else if(f.move==='dash')glide(f,dash.forward*q.dash,1,14)
  else if(f.move==='back')glide(f,-dash.back*q.dash,1,15)
}

// A stick that goes round ends on the way up, and so does one that was held down for a
// while and goes straight up. The button comes a moment later. Whoever knows something to
// do with that crouches for so many ticks longer before he leaves the floor.
const turning=6
const turned=f=>movesOf(f.id).some(skill=>!skill.air&&(motions[skill.command]?.circle||skill.command==='[2]8'&&!heading(f.hold))&&asked(f,skill))

// The arc depends on the leap tick alone, so an air strike never bends it.
function fly(s,f,foe){
  if(f.leap===hop.first-2&&f.move==='jump'&&f.wait<turning&&turned(f)){f.leap--;f.wait++}
  const t=++f.leap
  // A thumb rolls onto the direction a moment after the jump.
  if(t<=hop.first+1)f.dir=heading(f.hold)||f.dir
  if(t>=hop.first-1&&t<=hop.last)f.x+=f.dir*f.speed/60
  f.lift=fixed(soar(t)*hop.height*traits[f.id].leap)
  // The way up is part of some motions. Barely off the floor, they still count.
  if(t<=crouched&&f.move==='jump'){
    const next=choose(f,want=>want.move==='special'&&own(f.id,want.skill).kind!=='normal'&&able(s,f,want)?want:null)
    if(next)return begin(s,f,next,foe)
  }
  const strike=strikes[f.move]
  if(t>hop.first+2&&t<hop.last-4&&(!strike||f.touch)){
    const next=choose(f,want=>want.move==='special'&&able(s,f,want,true)?want:null)
    if(next)return begin(s,f,next,foe)
  }
  if(strike?.air){
    if(f.frame<=second&&!f.touch&&follow(s,f,foe))return
    if(t<hop.last){
      // The limb stays out until it has met somebody or the floor is there.
      const {frames,active:[,last]}=clips[f.move]
      if(f.touch||f.frame<last)f.frame=Math.min(frames,f.frame+1)
      return
    }
    // A blow that connected on the way down leaves less time to be punished.
    f.leap=f.touch?hop.last+3:hop.last
    setMove(f,'jump',fixed(leapFrame(f.leap)))
  }else f.frame=fixed(leapFrame(t))
  if(t===hop.last)note(s,'land',f.x,0,s.fighters.indexOf(f))
  if(t>hop.first+2&&t<hop.last-6){
    const next=choose(f,(want,mask)=>{
      const button=buttonIn(mask)
      return want.move!=='special'&&button?{...want,move:airborne[button]}:null
    })
    if(next){
      const {dir,speed}=f
      setMove(f,next.move)
      f.serial++
      f.dir=dir;f.speed=speed
      f.button=next.mask&blows
      f.queue=[]
    }
  }
  if(f.leap>=hop.end){
    f.leap=0
    setMove(f,'idle')
  }
}

// Launched bodies follow a ballistic arc until they meet the floor.
function tumble(s,f){
  f.frame++
  if(!f.lift&&!f.rise)return
  f.lift=fixed(f.lift+f.rise)
  f.rise=fixed(f.rise-gravity)
  if(f.lift>0)return
  f.lift=0
  const i=s.fighters.indexOf(f)
  note(s,'thud',f.x,0,1-i,{power:f.rise<-.055?2:1})
  if(f.move==='ko'){f.rise=f.rise<-.05?.022:0;return}
  const {combo,links,by,loss,pain}=f
  setMove(f,'down')
  Object.assign(f,{combo,links,by,loss,pain,rise:0})
}

// One tick of a move of his own.
function perform(s,f,foe){
  const skill=skillOf(f),seat=s.fighters.indexOf(f),was=f.frame,{hold:pause,mash,hang}=skill
  const flying=f.lift>0||f.rise>0,fighting=s.phase==='fight'
  let next=fixed(was+rate(skill,Math.floor(was)))
  if(pause){
    if(was<pause.at&&next>pause.at)next=pause.at
    // The button keeps the pose.
    if(was===pause.at&&f.wait<pause.max&&f.hold&f.button&&!flying){
      f.wait++
      return
    }
    if(was===pause.at&&pause.go&&f.wait>=pause.need){
      const {wait}=f
      enter(s,seat,pause.go)
      f.wait=wait
      return
    }
  }
  if(mash&&was<mash.to&&f.count<mash.max){
    const again=([mask])=>skill.keys.some(bit=>mask&bit)
    // A press in between is not forgotten until the time has come.
    if(was>=mash.from)f.queue=f.queue.map(press=>again(press)?[press[0],memory,...press.slice(2)]:press)
    const k=next<mash.to?-1:f.queue.findIndex(again)
    if(k>=0){
      f.queue=f.queue.slice(k+1)
      f.count++
      f.frame=mash.back
      f.spent=false
      return
    }
  }
  if(hang&&flying&&next>=hang[1]+1)next=hang[0]
  f.frame=Math.min(next,skill.frames)
  // What stands on the first frame happens with the first step.
  const passed=at=>(was<at||was===1&&at===1)&&f.frame>=at
  for(const hit of skill.hits)if(passed(hit.at))f.spent=false
  for(const [start,end,dx] of skill.travel)glide(f,dx,start,end,was)
  for(const [at,where,distance=0] of skill.warp)if(passed(at)){
    const side=toward(f,foe),gap=gapOf(f,foe)+distance
    if(where==='behind')f.x=foe.x+side*gap
    else if(where==='front')f.x=foe.x-side*gap
    else f.x-=side*distance
    f.x=clamp(f.x,-wall,wall)
    aim(f,foe)
    note(s,'warp',f.x,1,seat,{skill:skill.id,...skill.quiet&&{quiet:true}})
  }
  for(const [at,up,forward] of skill.leap)if(passed(at)){f.rise=up;f.drift=f.face*forward}
  // Once the round is decided the body goes on with what it was doing, but nothing
  // comes of it any more.
  if(fighting)for(const [at,{hp=0,gauge:more=0}] of skill.gain)if(passed(at)){
    if(hp){f.hp=Math.min(100,f.hp+hp);note(s,'heal',f.x,1.2,seat,{skill:skill.id,amount:hp})}
    if(more)fill(f,more)
  }
  if(skill.steer&&f.frame>=skill.steer[0]&&f.frame<=skill.steer[1])f.x+=heading(f.hold)*skill.steer[2]/60
  if(fighting)for(const shot of skill.shots)if(!shot.later&&passed(shot.at)){
    const {x,y}=launch(s,seat,skill,shot,foe)
    note(s,'shot',x,y,seat,{skill:skill.id})
  }
  if(f.lift>0||f.rise>0){
    const weight=skill.leap.findLast(([at])=>f.frame>=at)?.[3]??fall
    f.x+=f.drift
    f.lift=fixed(f.lift+f.rise)
    f.rise=fixed(f.rise-weight)
    if(f.lift>0)return
    f.lift=f.rise=f.drift=0
    note(s,'land',f.x,0,seat,skill.quiet?{quiet:true}:{})
    if(skill.land)f.frame=Math.max(f.frame,skill.land)
  }
  if(f.frame>=skill.frames)setMove(f,'idle')
}

function advance(s,f,foe){
  if(f.safe)f.safe--
  if(f.slip)f.slip--
  if(f.leap)return fly(s,f,foe)
  if(f.move==='air'||f.move==='ko')return tumble(s,f)
  if(f.move==='held'){f.frame++;return}
  if(f.move==='down'){
    if(++f.frame>rest.down)setMove(f,'rise')
    return
  }
  if(f.move==='rise'){
    if(++f.frame<=rest.rise)return
    setMove(f,'idle')
    f.combo=f.links=f.loss=f.juggle=0
    f.safe=2;f.slip=9
  }
  if(f.stun){
    f.stun--
    if(f.move==='hurt')f.frame++
    else if(f.stun)f.frame=f.frame>=29?10:f.frame+1
    if(f.stun)return
    if(f.move==='hurt')setMove(f,'idle')
    f.combo=f.links=f.loss=0
    f.slip=6
  }
  if(f.move==='special'){
    if(!follow(s,f,foe))perform(s,f,foe)
    if(f.move!=='idle')return
  }else if(!neutral.has(f.move)&&clips[f.move]){
    if(follow(s,f,foe))return
    if(f.frame<clips[f.move].frames){
      f.frame++
      travel(f)
      return
    }
    setMove(f,'idle')
  }
  control(s,f,foe)
}

// Ticks the guard stays up when what threatened is gone.
const linger=5
function control(s,f,foe){
  aim(f,foe)
  const next=choose(f,(want,mask)=>mask&stringOnly||!able(s,f,want)?null:want)
  if(next)return begin(s,f,next,foe)
  if(f.burst){
    const back=f.burst*f.face<0
    f.burst=0
    // With the wall right behind him a step back leads nowhere. Whoever has let go of
    // the guard for a moment there wants it back.
    if(!back||f.x*f.face>0||wall-Math.abs(f.x)>.3){
      setMove(f,back?'back':'dash')
      f.serial++
      if(back)f.safe=dash.safe+traits[f.id].safe
      return
    }
  }
  const mask=f.hold,dir=heading(mask)
  if(backs(f,f.face)){
    const wait=threatened(s,f,foe)?linger:f.move==='guard'?f.wait-1:0
    if(wait>0){
      hold(f,'guard')
      f.wait=wait
      f.frame=f.frame>=29?10:f.frame+1
      return
    }
  }
  // How long his feet have been free to do this.
  const {wait}=f
  if(mask&bits.down){
    // Rise from a low strike straight into the held crouch.
    hold(f,'squat')
    f.frame=Math.min(17,f.frame+1)
  }else if(dir){
    hold(f,'walk')
    f.dir=dir
    f.speed=stride(f,dir===f.face)
    f.x+=dir*f.speed/60
    f.frame=fixed(1+(f.frame-1+cadence(f.speed,physique(f.id).leg))%32)
  }else{
    hold(f,'idle')
    f.frame=1+f.frame%192
  }
  f.wait=Math.min(99,wait+1)
}

// Someone who commits to a strike may lean in further, otherwise the short
// uppercut would never reach a wide opponent.
const striking=f=>!!strikes[f.move]||f.move==='special'
const leaning=f=>striking(f)||f.move==='hurt'

// Some moves slip past whoever stands in the way.
const slips=f=>{
  const skill=skillOf(f)
  return !!skill&&[skill.vanish,skill.through].some(range=>range&&f.frame>=range[0]&&f.frame<range[1]+1)
}
// How far a rush may press into a body before it is stopped.
const press=.12

// `was` is where they stood a tick ago.
function separate(s,was){
  const [a,b]=s.fighters,rooms=s.fighters.map((f,i)=>bounds(s,f,was[i]))
  const inside=(f,x=f.x)=>clamp(x,...rooms[f===a?0:1])
  // Both slide before either of them is asked where the other one is.
  const left=s.fighters.map(f=>{
    if(!f.push)return 0
    const next=f.x+f.push,over=next-inside(f,next)
    f.x=next-over
    f.push=Math.abs(f.push)<.001?0:fixed(f.push*(f.lift?.985:.77))
    return over
  })
  // Against the wall the slide goes to whoever is pressing in.
  if(Math.abs(b.x-a.x)<1.7){
    if(!b.lift)b.x-=left[0]
    if(!a.lift)a.x-=left[1]
  }
  for(const f of s.fighters)f.x=inside(f)
  // Nobody fits between the wall and whoever stands right in front of it. A
  // jump at him ends on the near side, where the uppercut finds it.
  for(const [f,o] of [[a,b],[b,a]])if(f.leap&&!o.leap&&o.move!=='air'){
    const side=Math.sign(o.x),room=gapOf(a,b)*.6,near=(o.x-f.x)*side
    if(wall-Math.abs(o.x)<room&&near>=0&&near<room)f.x-=side*Math.min(room-near,.12)
  }
  const held=a.move==='held'||b.move==='held'
  if(!held&&!slips(a)&&!slips(b)&&Math.abs(a.lift-b.lift)<.5){
    const gap=gapOf(a,b)*(leaning(a)||leaning(b)?.83:1),before=was[1]-was[0]
    // Nobody runs through anybody else, however fast he is: whoever came too far on
    // this tick goes no further than the body in front of him. A warp is no way.
    if(before&&!a.leap&&!b.leap&&!s.fx.some(e=>e.type==='warp'&&e.tick===s.tick)){
      const way=Math.sign(before),deep=Math.min(gap-press,Math.abs(before))-(b.x-a.x)*way
      const into=[Math.max(0,(a.x-was[0])*way),Math.max(0,(was[1]-b.x)*way)],sum=into[0]+into[1]
      if(deep>0&&sum>0){
        const back=Math.min(deep,sum)*way/sum
        a.x-=back*into[0];b.x+=back*into[1]
      }
    }
    // On the very same spot, and with both looking the same way, whoever strikes has the
    // other one in front of him.
    const side=Math.sign(b.x-a.x)||(a.face===b.face&&striking(b)&&!striking(a)?-b.face:a.face)
    const overlap=gap-Math.abs(b.x-a.x)
    if(overlap>0){
      // Landing on someone slides both bodies apart instead of teleporting.
      const slide=Math.min(overlap,overlap>.2?.12:.03)*side
      a.x-=slide/2;b.x+=slide/2
      const over=a.x-inside(a)+b.x-inside(b)
      a.x-=over;b.x-=over
      // Between the wall and something in the way there may be no room for two.
      a.x=inside(a);b.x=inside(b)
    }
  }
  a.x=fixed(a.x);b.x=fixed(b.x)
}

// One picture has to hold both of them. Whoever backs away from the other stops
// where it ends.
function tether({fighters:[a,b]},[wasA,wasB]){
  const side=Math.sign(b.x-a.x),over=Math.abs(b.x-a.x)-stage.apart
  const left=Math.max(0,(wasA-a.x)*side),right=Math.max(0,(b.x-wasB)*side)
  if(over<=0||!left&&!right)return
  a.x=fixed(a.x+side*over*left/(left+right))
  b.x=fixed(b.x-side*over*right/(left+right))
}

// --------------------------------------------------------------------- throws
// Reach is measured between bodies, so wide fighters are no harder to hold.
export const grabRange=(a,b)=>gapOf(a,b)+grab.reach+traits[a.id].clutch
// Who is within reach of somebody's hands. Common throws and those of his own
// follow the same rules, but only his own may reach into the air.
function clutches(a,d){
  const skill=skillOf(a),hands=skill?.grab
  if(hands?a.spent||a.frame<hands.from||a.frame>=hands.to+1:a.move!=='throw'||a.frame<grab.first||a.frame>grab.last)return false
  if(d.slip&&!hands?.air||!reachable(d,a.serial)||immune(d,'throw'))return false
  const up=aloft(d)||d.leap>=hop.first-1
  if(hands?.air?!up||Math.abs(d.lift+.5-a.lift-(hands.high||0))>1:up||d.stun)return false
  const ahead=(d.x-a.x)*a.face
  return ahead>-.1&&ahead<=(hands?gapOf(a,d)+hands.reach:grabRange(a,d))
}
function breakaway(s){
  for(const [i,f] of s.fighters.entries()){
    const foe=s.fighters[1-i]
    setMove(f,'back',4)
    aim(f,foe)
    f.lift=f.rise=0
    f.queue=[]
    f.slip=20
  }
  const [a,b]=s.fighters
  s.stop=Math.max(s.stop,8)
  note(s,'tech',(a.x+b.x)/2,1.15,0,{power:1})
}
// `part` is what a fighter does with the body when it is a throw of his own.
function seize(s,i,part=''){
  const a=s.fighters[i],d=s.fighters[1-i],backward=heading(a.hold)===-a.face
  // Hands that close on a body in the air count like a blow to it, or they would never
  // let it come down.
  d.juggle=d.move==='air'?d.juggle+(d.by===a.serial?0:1):0
  if(part){
    enter(s,i,part)
    a.toss=a.face
    a.grab=true
  }else{
    setMove(a,'toss')
    a.toss=backward?-1:1
  }
  const {combo,links,by,loss,pain,lift}=d,kept=d.move==='hurt'||d.move==='air'
  setMove(d,'held')
  d.push=d.rise=d.leap=d.stun=0
  d.lift=part?lift:0
  d.combo=d.links=d.loss=0
  if(part&&kept)Object.assign(d,{combo,links,by,loss,pain})
  const [side,x,y]=hands(a,d,grip(a))
  a.pull=[fixed((d.x-x)*side),fixed(d.lift-y)]
  s.stop=Math.max(s.stop,5)
  note(s,'grab',(a.x+d.x)/2,1.1+d.lift*.6,i,{skill:part})
}

const between=(path,frame)=>{
  const k=path.findIndex(row=>row[0]>=frame)
  if(k<1)return path.at(k)
  const a=path[k-1],b=path[k],t=fade((frame-a[0])/(b[0]-a[0]))
  return a.map((x,j)=>x+(b[j]-x)*t)
}
// Where a held body hangs. Both the match and the animator read this. `turn`
// runs from 0 to 1, `over` tells whether the body crosses to the other side. A
// throw of somebody's own gives the path itself.
export function grip(a){
  const skill=skillOf(a)
  if(skill?.carry&&a.grab){
    const [,x,y,pitch=0]=between(skill.carry.path,a.frame)
    return {own:true,x,y,pitch,style:skill.carry.style||''}
  }
  if(a.move!=='toss')return null
  const over=a.toss<0,from=7,to=grab.release,top=over?.96:.62
  return {over,from,to,top,turn:fade((a.frame-from)/(to-from))}
}
// Where that puts the other one, and on which side. He may have been further away or
// higher up when they closed on him. `pull` is how much, and he is drawn in within the
// first frames.
function hands(a,d,hold){
  const {over,from,to,top,turn}=hold
  if(hold.own)return [a.toss,a.x+a.toss*gapOf(a,d)*hold.x,a.lift+hold.y]
  const front=over&&a.frame>=Math.round((from+to)/2)?-a.face:a.face
  return [front,a.x+front*gapOf(a,d)*(over?Math.cos(Math.PI*turn):1+.18*turn),top*Math.sin(Math.PI*turn)]
}
// Whoever held him was struck by something else.
function drop(d){setMove(d,'air');d.rise=.02}
function carry(s,i){
  const a=s.fighters[i],d=s.fighters[1-i]
  if(d.move!=='held')return
  const hold=grip(a)
  if(!hold)return drop(d)
  const throwing=a.move==='toss'
  if(throwing&&a.frame<=grab.escape&&d.queue.some(([mask])=>intent(mask)==='throw'))return breakaway(s)
  if(hold.own){
    // `toss` remembers which way he looked when he took hold.
    const {turn}=skillOf(a).carry
    if(turn&&a.frame>=turn&&a.face===a.toss)a.face=-a.face
    d.face=-a.toss
  }else{
    // The body keeps its heading while it tumbles over. The holder turns with it.
    const {over,from,to}=hold,half=Math.round((from+to)/2)
    if(over&&a.frame===half)a.face=-a.face
    d.face=over&&a.frame>=half?a.face:-a.face
  }
  const [side,x,y]=hands(a,d,hold),left=1-fade((a.frame-1)/6)
  d.x=x+side*a.pull[0]*left
  d.lift=fixed(Math.max(0,y+a.pull[1]*left))
  const out=d.x-clamp(d.x,-wall,wall)
  a.x=fixed(a.x-out);d.x=fixed(d.x-out)
  if(throwing&&a.frame===grab.release)
    wound(s,i,{x:d.x,y:.2,damage:grab.damage*traits[a.id].wrench,power:2,spot:'slam',move:'toss',fell:[.036,.050]})
  if(!hold.own||a.spent)return
  const skill=skillOf(a),hit=skill.hits.find(h=>h.held&&a.frame>=h.at&&a.frame<h.to+1)
  if(!hit)return
  a.spent=true
  const last=!!hit.fell,throws=skill.super?1:traits[a.id].wrench
  wound(s,i,{...hit,x:d.x,y:hit.y??Math.max(.2,d.lift+.9),damage:hit.damage*throws,skill:skill.id,move:'special',supreme:skill.super,held:!last,thrown:last,
    side:hit.side?a.toss*hit.side:0,spot:last?hit.spot==='body'?'slam':hit.spot:hit.spot})
}

// --------------------------------------------------------------------- rounds
function finish(s){
  const [a,b]=s.fighters,ko=!a.hp||!b.hp
  s.winner=a.hp===b.hp?-1:a.hp>b.hp?0:1
  s.phase='round'
  s.timer=ko?200:140
  s.slow=ko?54:0
  s.shots=[]
  for(const [i,f] of s.fighters.entries()){
    // A drawn round counts for both, so no match goes past the third.
    if(i===s.winner||s.winner===-1)f.wins++
    f.hold=f.burst=0
    f.queue=[];f.stick=[]
    if(f.hp)continue
    const {lift,rise,push,pain,combo,links,by,loss}=f
    setMove(f,'ko')
    Object.assign(f,{lift,rise:rise||.05,push,pain,combo,links,by,loss,stun:0,leap:0})
  }
}

function interlude(s){
  if(s.phase==='intro'){
    for(const f of s.fighters)f.frame=1+f.frame%192
  }else if(s.slow){
    // The last blow plays at a third of the speed.
    if(--s.slow%3===0)settle(s)
  }else settle(s)
  if(--s.timer>0)return
  if(s.phase==='intro'){
    s.phase='fight'
  }else if(s.fighters.some(f=>f.wins>=2)){
    // From here on `winner` is that of the match, -1 if both have two rounds.
    const [a,b]=s.fighters
    s.winner=a.wins===b.wins?-1:a.wins>b.wins?0:1
    s.phase='over'
  }else{
    s.round++
    s.phase='intro';s.timer=120;s.time=60;s.remaining=minute;s.winner=-1
    s.fighters=s.fighters.map((f,i)=>player(f.id,i?-1:1,f))
    s.fx=[];s.shots=[]
  }
}
// Nobody is in control any more. Swings, falls and landings play out, then the
// winner celebrates.
function settle(s){
  s.fighters.forEach((f,i)=>{
    if(f.move==='win')f.frame=Math.min(90,f.frame+1)
    else advance(s,f,s.fighters[1-i])
    if(i===s.winner&&f.move==='idle'&&s.timer<=118)setMove(f,'win')
  })
  s.shots=[]
  s.fighters.forEach((f,i)=>carry(s,i))
  separate(s,s.fighters.map(f=>f.x))
}

// ----------------------------------------------------------------------- tick
// What an attack meets when it arrives: the guard, a hand that turns it aside, a
// plate that swallows it, or nothing.
function answerOf(d,hit,skill,sides,shot){
  const defence=skillOf(d)
  if(defence&&!shot){
    const {parry,armor}=defence,at=range=>range&&d.frame>=range[0]&&d.frame<range[1]+1
    if(parry&&at([parry.from,parry.to])&&(parry.levels||['high','mid','over']).includes(hit.level))return 'parry'
    if(armor&&at(armor)&&!skill?.super&&(!skill||skill.kind==='normal'||defence.super))return 'armor'
  }
  return guarded(d,hit.level,sides)?'block':''
}
// The blow somebody is striking on this tick, and where it meets the other one.
function strikeAt(a,d){
  const skill=skillOf(a),above=aloft(a)
  if(a.spent||!skill&&!strikes[a.move]||!reachable(d,a.serial)||immune(d,'strike',above&&a.lift>.25))return null
  if(!skill){
    const hit=strikes[a.move],{limb,active:[first,last]}=clips[a.move]
    if(a.frame<first||a.frame>last||hit.level==='high'&&ducking(d))return null
    const spot=struckBy(a,d,limb,{level:hit.level,above:!!hit.air})
    return spot&&{hit,spot,frame:a.frame}
  }
  const hit=skill.hits.findLast(h=>a.frame>=h.at&&a.frame<h.to+1)
  if(!hit||hit.held||hit.level==='high'&&ducking(d)||hit.floor&&aloft(d))return null
  let spot=hit.box&&struckIn(a,d,hit.box,hit.level)
  if(!hit.box)for(const limb of [hit.limb].flat())spot||=struckBy(a,d,limb,{level:hit.level,above,grow:hit.grow||0})
  return spot&&{hit,spot:{...spot,far:Math.abs(d.x-a.x)},frame:Math.floor(a.frame),skill}
}

// What stands in the way can be broken. Where the limbs of a blow are on this tick:
// [left, right, low, high].
function swings(a,d){
  const skill=skillOf(a),limbs=[]
  if(skill){
    const hit=skill.hits.findLast(h=>a.frame>=h.at&&a.frame<h.to+1)
    if(!hit||hit.held)return []
    if(hit.box){
      const [near,far,low,high]=hit.box,ends=[a.x+a.face*near,a.x+a.face*far]
      return [[Math.min(...ends),Math.max(...ends),low+a.lift,high+a.lift]]
    }
    limbs.push(...[hit.limb].flat())
  }else{
    const strike=strikes[a.move],clip=clips[a.move]
    if(!strike||a.frame<clip.active[0]||a.frame>clip.active[1])return []
    limbs.push(clip.limb)
  }
  // The whole limb counts: whoever stands close has his fist behind it.
  return limbs.map(limb=>{
    const b=limbBox(a,d,limb),across=[b.sx,b.x-b.w/2,b.x+b.w/2].map(x=>a.x+a.face*x),up=[b.py,b.y-b.h/2,b.y+b.h/2]
    return [Math.min(...across),Math.max(...across),Math.min(...up)+a.lift,Math.max(...up)+a.lift]
  })
}
function exchange(s){
  const was=s.fighters.map(f=>f.x)
  // Each of them sees the other one as he was a tick ago. Whoever moves second
  // would otherwise know about every blow and every step before the first one does.
  const seen=s.fighters.map(f=>({...f}))
  s.fighters.forEach((f,i)=>advance(s,f,seen[1-i]))
  s.fighters.forEach((f,i)=>carry(s,i))
  separate(s,was)
  tether(s,was)
  // A super move has begun: from here on everything holds its breath.
  if(s.flash)return
  if(s.shots.length)drift(s,report(s))
  // Resolve both contacts before applying stun. A trade can cause a double KO.
  const hits=s.fighters.map((a,i)=>{
    const d=s.fighters[1-i],met=strikeAt(a,d)
    return met&&{...met,move:a.move,serial:a.serial,wait:a.wait,answer:answerOf(d,met.hit,met.skill,[Math.sign(a.x-d.x)||-a.face])}
  })
  turnShots(s)
  if(s.shots.length)s.fighters.forEach((a,i)=>{
    for(const reach of swings(a,s.fighters[1-i]))batter(s,i,reach,a.serial,report(s,i))
  })
  const thrown=s.shots.flatMap(e=>{
    const a=s.fighters[e.seat],d=s.fighters[1-e.seat],hit=dataOf(e)
    if(!reachable(d,-e.n)||immune(d,'shot')||hit.level==='high'&&ducking(d))return []
    const spot=meets(e,d,a)
    return spot?[{shot:e,hit,spot:{...spot,far:0},move:'special',frame:0,skill:own(e.id,e.skill,e.force),serial:-e.n}]:[]
  })
  const holding=s.fighters.map((a,i)=>!hits[0]&&!hits[1]&&!thrown.length&&clutches(a,s.fighters[1-i]))
  // What his armour takes has not struck him.
  hits.forEach((hit,i)=>{if(hit)resolve(s,i,{...hit,trade:!!hits[1-i]&&hits[1-i].answer!=='armor'})})
  for(const met of thrown){
    const {shot:e,hit}=met,a=s.fighters[e.seat],d=s.fighters[1-e.seat]
    // A blow of the same tick has changed how he stands. If it took hold of him, he
    // is out of reach, and so is he whose super move has just struck.
    if(d.hp&&(!reachable(d,-e.n)||immune(d,'shot')))continue
    e.hits--
    e.rest=hit.every
    if(!d.hp)continue
    const heading=e.dir*Math.sign(e.vx||1)
    resolve(s,e.seat,{...met,answer:answerOf(d,hit,null,[-heading,Math.sign(a.x-d.x)||-a.face],true)})
    if(hit.pull&&d.move==='hurt')d.push=fixed(-e.dir*hit.pull)
  }
  sweep(s,report(s))
  // He falls at once and does not hang in the air by himself while the blow is felt.
  s.fighters.forEach((d,i)=>{if(d.move==='held'&&!grip(s.fighters[1-i]))drop(d)})
  // Two who reach for each other let go again: with a throw of their own on the same
  // tick, with the common one whoever was a moment quicker. A throw of somebody's own
  // is stronger than that.
  const parts=s.fighters.map(f=>skillOf(f)?.grab?.go),i=holding[0]&&(parts[0]||!holding[1])?0:holding[1]?1:-1
  if(i>=0){
    const other=s.fighters[1-i]
    if(parts[i]?holding[1-i]&&parts[1-i]:other.move==='throw'&&other.frame<=grab.last)breakaway(s)
    else seize(s,i,parts[i])
  }
  if(s.drill){
    for(const f of s.fighters)if(f.hp<100&&!f.combo&&neutral.has(f.move)&&!f.stun)f.hp=Math.min(100,f.hp+2)
    return
  }
  // The clock waits for a super move until its last blow is out: nobody spends his
  // whole gauge on the bell.
  if(s.remaining&&!s.fighters.some(f=>{const skill=skillOf(f);return skill?.super&&f.frame<=skill.over}))
    s.time=Math.ceil(--s.remaining/60)
  // Whoever was seized in time is still thrown, and that counts.
  if(s.fighters.some(f=>!f.hp)||!s.remaining&&s.fighters.every(f=>f.move!=='held'))finish(s)
}
// Some moves send a shot back where it came from, or take it off the stage.
function turnShots(s){
  for(const [i,f] of s.fighters.entries()){
    const skill=skillOf(f),turn=skill?.reflect||skill?.swallow,drive=skill?.drive
    if(drive&&f.frame>=drive.from&&f.frame<drive.to+1){
      const [near,far,low,high]=drive.box||[-.2,1.2,0,2]
      for(const e of s.shots){
        const [w,h]=dataOf(e).size,ahead=(e.x-f.x)*f.face
        if(e.seat!==i||e.skill!==drive.skill||e.led===f.serial||e.hits<1||ahead+w/2<near||ahead-w/2>far||
          e.y+h/2<low+f.lift||e.y-h/2>high+f.lift)continue
        e.k=drive.k;e.led=f.serial
        const next=dataOf(e)
        Object.assign(e,{dir:f.face,vx:next.vx,vy:next.vy,o:e.y,age:0,rest:0,hits:next.hits})
        s.stop=Math.max(s.stop,6)
        // `own` is what he has hit of his own.
        note(s,'reflect',e.x,e.y,i,{skill:skill.id,own:e.skill})
      }
    }
    if(!turn||f.frame<turn.from||f.frame>=turn.to+1)continue
    const [near,far,low,high]=turn.box||[-.2,1,0,2]
    for(const e of s.shots){
      const shot=dataOf(e),ahead=(e.x-f.x)*f.face,half=shot.size
      if(e.seat===i||e.hits<1||shot.clash===false||ahead+half[0]/2<near||ahead-half[0]/2>far||
        e.y+half[1]/2<low+f.lift||e.y-half[1]/2>high+f.lift)continue
      if(skill.reflect){
        e.seat=i
        e.dir=f.face
        e.vx=fixed(Math.abs(e.vx)*(turn.speed||1.25))
        e.age=Math.min(e.age,shot.wait+1)
        e.rest=0
      }else{
        e.hits=0
        e.eaten=true
        // One mouthful, however many pieces it came in.
        if(!f.touch)fill(f,turn.gauge||0)
      }
      f.touch||=Math.floor(f.frame)
      s.stop=Math.max(s.stop,6)
      note(s,skill.reflect?'reflect':'swallow',e.x,e.y,i,{skill:skill.id})
    }
  }
}

// One 60 Hz tick. The clock always moves by one and `last` always becomes the
// mask that was passed in, also while nobody is in control. Online play relies
// on both. What steers a fighter is `hold`, which is empty outside the fight.
export function stepMatch(s,input){
  if(s.phase==='over')return s
  s.tick++
  if(s.fx.length)s.fx=s.fx.filter(event=>s.tick-event.tick<30)
  const fighting=s.phase==='fight'
  if(fighting)s.fighters.forEach((f,i)=>{
    remember(f,s.fighters[1-i],input[i]&everything,s.stop>0||!!s.flash)
    f.low=clamp(f.low+(f.hold&bits.down?1:-1),0,6)
  })
  if(s.flash){
    // One super move after the other holds its breath.
    s.flash=s.flash[1]>1?[s.flash[0],s.flash[1]-1,...s.flash.slice(2)]:s.flash.length>2?s.flash.slice(2):null
  }else if(s.stop>0)s.stop--
  else if(fighting)exchange(s)
  else interlude(s)
  s.fighters.forEach((f,i)=>{f.last=input[i]&everything})
  return s
}
