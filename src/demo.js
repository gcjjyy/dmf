// Plays what the guide explains. A demonstration is an ordinary drill match in
// which both sides follow a script, so whatever the stage shows is what the
// game does. The guide takes its numbers from the same performances.
//
// step   one thing a side does: a strike of arsenal.js, `special`, or a word of
//        `plain` below. A trailing + holds the button.
// side   {id,steps,at,hold,after,wait}: holds `hold`, starts its steps at tick
//        `at` and holds `after` when they are done. A guard stays up for `wait`
//        more ticks than it has to.
// play   {me,foe,gap,rise,middle}: two sides, how far apart they start, the
//        tick of a jump on which an air strike leaves, and where on the stage.
import {createMatch,stepMatch,grabRange,wall} from './combat.js'
import {clips,strikes,skills,traits,crouching,airborne,hop,dash,stage} from './arsenal.js'
import {maskOf} from './controls.js'

// Written for a fighter who looks right. `maskFor` turns the chord around.
// Vault and spring are a jump and a kick in one: at somebody, and on the spot.
const plain={
  special:[['special']],throw:[['throw']],over:[['left','throw']],tech:[['throw']],
  dash:[['right'],['right']],back:[['left'],['left']],jump:[['up']],across:[['up','right']],
  vault:[['up','right','front']],spring:[['up','front']],
  guard:[['guard']],just:[['guard']],low:[['down','guard']],duck:[['down']]
}
const leaps=['jump','across','vault','spring']
const buttonFor=(table,move)=>Object.keys(table).find(button=>table[button]===move)
const bare=step=>step.replace('+','')
// Takes the arguments of map(): whoever has jumped before needs only the button.
export function keysOf(step,i,steps){
  const id=bare(step),low=buttonFor(crouching,id)
  const keys=plain[id]||(strikes[id].air?[...steps?.[i-1]==='jump'?[]:[['up','right']],[buttonFor(airborne,id)]]:[low?['down',low]:[id]])
  return step===id?keys:[[...keys[0],'hold']]
}
const mirrored={left:'right',right:'left'}
export const mirror=chord=>chord.map(key=>mirrored[key]||key)
export const maskFor=(chord,face=1)=>
  (face<0?mirror(chord):chord).reduce((mask,key)=>key==='hold'?mask:mask|maskOf(key),0)

// Free to act, both feet on the ground.
export const calm=f=>!f.stun&&!f.leap&&['idle','walk','squat','guard'].includes(f.move)
const attacking=f=>!!strikes[f.move]||['special','throw','toss'].includes(f.move)
// A blow of this fighter is still on its way.
function looming(f){
  if(f.move==='throw')return true
  const pulses=f.move==='special'&&skills[f.id].pulses,active=clips[f.move]?.active
  if(!pulses&&!active)return false
  const [first,last]=pulses?[pulses.at(-1)[0],pulses.at(-1)[0]+(skills[f.id].lasts||4)]:active
  return f.touch<first&&f.frame<=last
}

// A drill match past its introduction. `middle` is the point between the two.
export function drill(a,b,gap=2,middle=0){
  const s=createMatch(a,b,{drill:true})
  while(s.phase!=='fight')stepMatch(s,[0,0])
  const [left,right]=s.fighters
  left.x=Math.max(-wall,middle-gap/2)
  right.x=Math.min(wall,middle+gap/2)
  return s
}

function* wait(ticks,mask=0){while(ticks-->0)yield mask}
function* until(test,mask=0,limit=150){while(limit-->0&&!test())yield mask}
const contacts=new Set(['hit','ko','block','just'])

// One side of a play. `beat` counts the chords pressed so far and `down` tells
// whether the latest is still held. The caption lights up its keys by them.
export function player(s,seat,{steps=[],at=0,hold=[],after=hold,wait:pause=0},rise=30){
  const me=s.fighters[seat],foe=s.fighters[1-seat]
  const side={beat:-1,down:false,done:false,pressed:0,next:()=>script.next().value}
  const press=()=>{side.beat++;side.down=true;side.pressed=s.tick+1}
  function* tap(chord,ticks=4){
    press()
    yield* wait(ticks,maskFor(chord,me.face))
    side.down=false
  }
  function* act(step,i){
    const id=bare(step),keys=keysOf(step,i,steps),mask=maskFor(keys[0],me.face)
    if(strikes[id]?.air){
      if(keys[1])yield* tap(keys[0],10)
      yield* until(()=>me.leap>=rise)
      yield* tap(keys.at(-1))
    }else if(id==='dash'||id==='back'){
      yield* tap(keys[0],3)
      yield* wait(3)
      yield* tap(keys[1],3)
    }else if(id==='tech'){
      yield* until(()=>me.move==='held')
      yield* wait(3)
      yield* tap(keys[0])
    }else if(['guard','just','low','duck'].includes(id)){
      // Keep it up until the attack is spent and the arms are free again.
      let seen=false
      press()
      yield* until(()=>(seen||=attacking(foe))&&!looming(foe)&&me.stun<2&&!s.stop,mask)
      yield* wait(pause,mask)
      side.down=false
    }else if(step!==id){
      const {delay=[0],quick={at:0}}=skills[me.id],limit=Math.max(delay[0],quick.at)
      // After another blow the move begins a little later than the press.
      press()
      yield* until(()=>me.move==='special',mask,30)
      yield* until(()=>me.move!=='special'||me.frame>limit,mask)
      side.down=false
    }else yield* tap(keys[0],id==='over'?12:id==='across'?10:4)
  }
  // When may the next button be pressed? A blow has to touch before another
  // follows it, a signature move opens on the ticks its table gives.
  function ready(last,next){
    if(last==='special'){
      const skill=skills[me.id],[first=0,,need=1]=skill.then?.[next==='across'?'jump':next]||[]
      return me.frame>=first&&(!need||(need===2?me.tipped:me.touch>=skill.pulses.at(-1)[0]))
    }
    if(last==='jump'&&strikes[next]?.air)return true
    if(strikes[last]?.air)return !me.leap||me.leap>hop.last
    if(strikes[last])return s.fx.some(e=>e.attacker===seat&&e.tick>=side.pressed&&contacts.has(e.type))
    if(last==='dash')return me.move!=='dash'||me.frame>=dash.cancel-1
    if(last==='back')return me.move!=='back'||me.frame>=clips.back.frames-4
    return plain[last]&&!leaps.includes(last)||calm(me)
  }
  const script=(function*(){
    yield* wait(at,maskFor(hold,me.face))
    for(const [i,step] of steps.entries()){
      if(i)yield* until(()=>ready(bare(steps[i-1]),bare(step)))
      yield* act(step,i)
    }
    side.done=true
    while(true)yield maskFor(after,me.face)
  })()
  return side
}

// The same play works from either seat. Whoever sits right looks left. On the
// stage it is over after a short rest, for a rehearsal as soon as nothing moves.
const rest=42, endless=700
export function perform(play,seat=0){
  const {me,foe,gap,rise,middle=0}=play
  const s=drill(seat?foe.id:me.id,seat?me.id:foe.id,gap,seat?-middle:middle)
  const mine=player(s,seat,me,rise),theirs=player(s,1-seat,foe,rise)
  let quiet=0,left=endless
  return {
    state:s,play,seat,
    get beat(){return mine.beat},
    get down(){return mine.down},
    get pressed(){return mine.pressed},
    get over(){return quiet>rest||!left},
    get settled(){return quiet>2||!left},
    step(){
      const a=mine.next(),b=theirs.next()
      stepMatch(s,seat?[b,a]:[a,b])
      left--
      quiet=mine.done&&theirs.done&&s.fighters.every(calm)?quiet+1:0
      return s
    }
  }
}

// Run a play to its end at once and report what happened to whom.
export function rehearse(play,seat=0){
  const show=perform(play,seat),{state:s}=show,me=s.fighters[seat],foe=s.fighters[1-seat]
  const events=[],moves=[],side=Math.sign(foe.x-me.x)
  let nearest=9,missed=false,tipped=false
  while(!show.settled){
    const aloft=!!foe.leap,lift=me.lift
    show.step()
    nearest=Math.min(nearest,Math.abs(foe.x-me.x))
    if(me.move!==moves.at(-1))moves.push(me.move)
    // An ordinary strike of the partner that went past its last active tick.
    missed||=!!strikes[foe.move]&&!foe.touch&&foe.frame>clips[foe.move].active[1]
    tipped||=me.tipped
    // How far apart the two were, whether the partner was in the middle of a jump and how high this one was.
    for(const e of s.fx)if(e.tick===s.tick)events.push({...e,mine:e.attacker===seat,apart:Math.abs(foe.x-me.x),aloft,lift})
  }
  const of=(mine,...types)=>events.filter(e=>e.mine===mine&&types.includes(e.type)),hits=of(true,'hit')
  return {
    events,moves,hits,nearest,missed,tipped,
    taken:of(false,'hit'),guarded:of(false,'block','just'),kept:of(true,'block').length,
    damage:hits.reduce((sum,e)=>sum+e.amount,0),
    combo:Math.max(0,...hits.map(e=>e.combo)),
    swapped:Math.sign(foe.x-me.x)!==side
  }
}

// How far a blow carries and how soon it lands, both found by trying.
const memory=new Map()
function once(key,make){
  if(!memory.has(key))memory.set(key,make())
  return memory.get(key)
}
const still=(id,step,gap,foe)=>({me:{id,steps:[step]},foe,gap})
function lands(id,step,gap,foe){
  const show=perform(still(id,step,gap,foe)),{state:s}=show
  for(let i=0;i<90;i++){
    show.step()
    const hit=s.fx.find(e=>e.type==='hit'&&!e.attacker)
    if(hit)return {start:hit.tick-show.pressed+1,damage:hit.amount}
  }
  return null
}
// Whoever is struck shows what the blow is good for: a low one beats a
// standing guard, one from above a crouching guard, a throw any guard.
const open={low:['guard'],over:['down','guard'],throw:['guard']}
const levelOf=(id,step)=>{
  const move=bare(step)
  if(move!=='special')return strikes[move].level
  return skills[id].throws?'throw':skills[id].level||'mid'
}
export const yardstick=1
export const range=(id,step)=>once('range '+id+step,()=>{
  if(step==='throw'||step==='over')return grabRange({id},{id:yardstick})
  const foe={id:yardstick,hold:open[levelOf(id,step)]}
  let near=.8,far=4
  if(!lands(id,step,near,foe))return 0
  while(far-near>.02){
    const middle=(near+far)/2
    if(lands(id,step,middle,foe))near=middle
    else far=middle
  }
  return near
})
export const blow=(id,step)=>once('blow '+id+step,()=>lands(id,step,.8,{id:yardstick,hold:open[levelOf(id,step)]})||{start:0,damage:0})
export const startup=(id,step)=>strikes[bare(step)]?.air?clips[bare(step)].active[0]:blow(id,step).start
// Metres walked in half a second, and what a counter hit adds. Damage comes in
// whole points, so the share is only good to the nearest five percent.
export const pace=id=>once('pace '+id,()=>{
  const s=drill(id,yardstick,5),from=s.fighters[0].x
  for(let i=0;i<30;i++)stepMatch(s,[maskFor(['right']),0])
  return s.fighters[0].x-from
})
export const counterGain=()=>once('counter',()=>{
  const hook=foe=>rehearse({me:{id:yardstick,steps:['hook'],at:2},foe:{id:yardstick,...foe},gap:.8}).hits[0].amount
  return Math.round(hook({steps:['high'],at:2})/hook({})*20)/20
})

// ------------------------------------------------------------------ scenes
// Every row of the guide has a scene: the plays worth trying, best looking
// first, and how to recognise that one worked. Distances and moments are never
// written down, they are found by playing, so a new balance finds new ones.
const lead=26
// Everybody meets the yardstick. He himself meets whoever takes a blow most like
// him, so the numbers of all twelve chapters compare.
const twin=traits.map(({tough},id)=>({id,off:Math.abs(tough-traits[yardstick].tough)})).slice(yardstick+1).sort((a,b)=>a.off-b.off)[0].id
export const partner=id=>id===yardstick?twin:yardstick
export const attackOf=id=>skills[id].quick?'special+':'special'
const blows=(id,steps)=>steps.map(bare).reduce((sum,step)=>
  sum+(strikes[step]?1:step==='special'?skills[id].pulses.length:0),0)
const near=(far,...shares)=>shares.map(share=>Math.max(.8,far*share))
const count=(from,to,step=1)=>Array.from({length:Math.floor((to-from)/step+1.01)},(_,i)=>+(from+i*step).toFixed(2))
const clean=(seen,hits)=>seen.hits.length===hits&&seen.combo===hits&&!seen.taken.length
const told=type=>seen=>seen.events.some(e=>e.type===type)

// `other` stands in for the partner, so the tests can try all twelve bodies.
export const start=stage.home*2
function* jumps(make){
  for(const gap of count(1.2,start,.1).reverse())for(const rise of [28,30,26,32,24,34])yield {...make(gap),rise}
}
function combo(id,steps,other){
  const make=gap=>({me:{id,steps,at:lead},foe:{id:other},gap}),first=steps[0]
  const shares=skills[id].tip?[.97,.94,.9,.87]:[.75,.65,.55]
  const gaps=first.startsWith('special')?near(range(id,first),...shares):count(.8,1.1,.05).reverse()
  return {plays:strikes[first]?.air?jumps(make):gaps.map(make),worked:seen=>clean(seen,blows(id,steps))}
}
function strike(id,move,other){
  const make=gap=>({me:{id,steps:[move],at:lead},foe:{id:other,hold:open[strikes[move].level]},gap})
  return {
    plays:strikes[move].air?jumps(make):near(range(id,move),.88,.8,.7,.6).map(make),
    worked:seen=>clean(seen,1)&&seen.hits[0].move===move
  }
}
// The partner attacks at a fixed moment, this fighter answers at the one that works.
const meet=(id,steps,foe,attack,share,moments)=>{
  const gap=Math.max(.8,range(foe,attack)*share),at=lead+8
  return moments.map(late=>({me:{id,steps,at:at+late},foe:{id:foe,steps:[attack],at},gap}))
}
const signature=(id,foe,steps=[attackOf(id)],shares=[.85,.75,.65])=>
  near(range(id,steps[0]),...shares).map(gap=>({me:{id,steps,at:lead},foe,gap}))
// Whoever faces a sweep for a signature move guards crouched.
const hug=(id,step,other)=>count(.7,1.1,.05).reverse().map(gap=>
  ({me:{id,steps:[step],at:lead},foe:{id:other,hold:skills[id].level==='low'?['down','guard']:['guard']},gap}))
const swung=(id,other,attack)=>meet(id,['special'],other,attack,.85,count(-12,12))
// Walks in until he has been struck.
const walker=(id,at)=>({id,hold:['right'],at,after:[]})

const scenes={
  string:(id,other)=>combo(id,['jab','jab','jab'],other),
  throw:(id,other)=>({plays:hug(id,'throw',other),worked:seen=>seen.hits[0]?.move==='toss'&&!seen.swapped}),
  over:(id,other)=>({plays:hug(id,'over',other),worked:seen=>seen.hits[0]?.move==='toss'&&seen.swapped}),
  dash:(id,other)=>({plays:[{me:{id,steps:['dash'],at:lead},foe:{id:other},gap:start}],worked:seen=>seen.nearest<range(id,'jab')}),
  back:(id,other)=>({plays:meet(id,['back'],other,'cross',.8,count(0,14)),worked:seen=>seen.missed&&!seen.taken.length}),
  across:(id,other)=>({plays:count(.8,1.1,.1).map(gap=>({me:{id,steps:['across'],at:lead},foe:{id:other},gap})),worked:seen=>seen.swapped}),
  guard:(id,other)=>({plays:meet(id,['guard'],other,'high',.8,[-8]),worked:seen=>told('block')(seen)&&!seen.taken.length}),
  low:(id,other)=>({plays:meet(id,['low'],other,'sweep',.8,[-8]),worked:seen=>told('block')(seen)&&!seen.taken.length}),
  just:(id,other)=>({plays:meet(id,['just'],other,'high',.8,count(12,20).reverse()),worked:told('just')}),
  duck:(id,other)=>({plays:meet(id,['duck'],other,'high',.8,[2,0,-4]),worked:seen=>seen.missed&&!seen.taken.length}),
  tech:(id,other)=>({plays:count(.7,1,.05).reverse().map(gap=>
    ({me:{id,steps:['tech'],at:lead},foe:{id:other,steps:['throw'],at:lead+4},gap})),worked:seen=>told('tech')(seen)&&!seen.taken.length}),
  // Somebody walks in for half a second and runs into the kick.
  front:(id,other)=>({plays:count(1.7,2,.1).reverse().map(gap=>({me:{id,steps:['front'],at:30},foe:walker(other,48),gap:gap+pace(other)})),
    worked:seen=>clean(seen,1)}),
  // Somebody jumps in from the start distance and is met at the top of his jump.
  antiair:(id,other)=>({plays:[2.4,2.5,start,2.6].flatMap(gap=>[25,26,24].map(late=>
    ({me:{id,steps:['upper'],at:lead+late},foe:{id:other,steps:['airkick'],at:lead},gap,rise:18}))),
    worked:seen=>clean(seen,1)&&seen.hits[0].aloft}),
  // The signature move against whoever it is meant for, then what else it does.
  special:(id,other)=>({plays:signature(id,{id:other,hold:open[levelOf(id,'special')]},undefined,skills[id].tip?[.7,.65]:undefined),
    worked:seen=>clean(seen,skills[id].pulses.length)}),
  quick:(id,other)=>({plays:signature(id,{id:other},['special']),worked:seen=>clean(seen,1)}),
  tip:(id,other)=>({plays:signature(id,{id:other},undefined,[.97,.94,.9,.87]),worked:seen=>clean(seen,1)&&seen.tipped}),
  // Guarded, 통통 스텝 leaves the floor again. Whoever hits back at once is kicked.
  again:(id,other)=>({plays:near(range(id,'special'),.85,.75,.65).map(gap=>
    ({me:{id,steps:['special','jump','airkick'],at:lead},foe:{id:other,steps:['guard','front'],at:lead-6},gap,rise:28})),
    worked:seen=>seen.kept===1&&clean(seen,1)&&seen.hits[0].move==='airkick'}),
  // The delayed blow is meant for someone who drops the guard to hit back.
  late:(id,other)=>({
    plays:count(24,60,2).map(late=>({me:{id,steps:['special+'],at:lead},
      foe:{id:other,hold:['guard'],steps:['front'],at:lead+late,after:[]},gap:Math.max(.8,range(id,'special')*.6)})),
    worked:seen=>seen.hits.length===1&&!!seen.hits[0].counter&&!seen.taken.length
  }),
  armor:(id,other)=>({plays:swung(id,other,'cross'),worked:seen=>told('armor')(seen)&&clean(seen,blows(id,['special']))}),
  parry:(id,other)=>({plays:swung(id,other,'cross'),worked:seen=>told('parry')(seen)&&clean(seen,blows(id,['special']))}),
  under:(id,other)=>({plays:swung(id,other,'high'),worked:seen=>seen.missed&&clean(seen,blows(id,['special']))}),
  evade:(id,other)=>({plays:swung(id,other,'cross'),worked:seen=>seen.missed&&clean(seen,blows(id,['special']))}),
  // Someone who walks into it, and the way out of a corner. The first is caught
  // far away, which is what the move is for.
  approach:(id,other)=>({plays:count(2.6,Math.min(stage.apart,range(id,attackOf(id))+2.1),.2).reverse().map(gap=>
    ({me:{id,steps:[attackOf(id)],at:lead+10},foe:walker(other,76),gap})),
    worked:seen=>clean(seen,blows(id,['special']))&&seen.hits[0].apart>range(id,attackOf(id))/2}),
  corner:(id,other)=>({plays:signature(id,{id:other,hold:['guard']}).map(play=>({...play,middle:play.gap/2-wall})),
    worked:seen=>seen.swapped&&clean(seen,blows(id,['special']))})
}
// A signature move and its follow-up against a guard that holds.
function pressure(id,{steps,hold=['guard']},other){
  const last=steps.at(-1)
  return {
    plays:signature(id,{id:other,hold},steps,last==='throw'?[.62,.58,.54,.5]:undefined),
    worked:seen=>last==='throw'?seen.hits[0]?.move==='toss':seen.kept===blows(id,steps)&&(last!=='jump'||seen.moves.includes('jump'))
  }
}
// Defence. The reader faces somebody who uses the signature move of `id`, or
// plays `id` against `attack`. The attacker guards again as soon as the move
// lets go, and an answer counts only while it still lands before that. A throw
// does not mind the guard, and who waits meets whatever the attacker does `next`.
const ways={stand:'guard',crouch:'low',duck:'duck',jump:'jump',back:'back',vault:'vault',spring:'spring'}
const answersOf=({way,answer=[]})=>[ways[way],...[answer].flat()]
function defence(id,row,other,gaps){
  const {way,attack,wait:pause,next=[]}=row,[reader,foe,step]=attack?[id,other,attack]:[other,id,attackOf(id)]
  const steps=answersOf(row),last=steps.at(-1),at=lead+10
  const first=attack?clips[attack].active[0]:skills[id].pulses[0][0],guards=way==='stand'||way==='crouch'
  const moments=guards?[-6]:way==='duck'?[12,6,0]:count(0,first,2).reverse()
  return {
    plays:(gaps||near(range(foe,step),.72,.6,.5)).flatMap(gap=>moments.map(late=>
      ({me:{id:reader,steps,at:at+late,wait:pause},foe:{id:foe,steps:[step,...next],at,after:['guard']},gap,rise:28}))),
    worked({hits:[hit],taken,guarded}){
      // On the stage the reader sees every blow of the attack meet the guard.
      if(taken.length||guards&&!gaps&&guarded.length<blows(foe,[step]))return false
      if(leaps.includes(last))return last==='jump'||hit?.move==='airkick'
      return steps.length<2||(last==='throw'?hit?.move==='toss':pause?hit?.move===last:!!hit?.punish)
    }
  }
}
// The reader strikes first, into the signature move of `id`.
function cut(id,{beat},other){
  const at=lead+8
  return {
    plays:near(range(other,beat),.85,.7).flatMap(gap=>count(-6,6).map(late=>
      ({me:{id:other,steps:[beat],at:at+late},foe:{id,steps:['special'],at},gap}))),
    worked:seen=>!seen.taken.length&&seen.hits.length===1&&seen.moves.length<5
  }
}

// The buttons an entry of the guide is about.
const spelled={string:['jab','jab','jab'],quick:['special'],late:['special+'],antiair:['upper'],again:['special','jump','airkick']}
export function stepsOf(id,row){
  if(Array.isArray(row))return row
  if(row.steps||row.beat)return row.steps||[row.beat]
  if(row.way)return answersOf(row)
  return spelled[row]||(strikes[row]||plain[row]&&row!=='special'?[row]:[attackOf(id)])
}

// row   a strike, a name of `scenes`, a list of steps that connect, {steps}
//       against a guard, {way,answer} for the defence, {beat} to strike first.
// gaps  distances to try instead of good looking ones, for the defence only.
export const scene=(id,row,other,gaps)=>scenes[row]?scenes[row](id,other):
  (Array.isArray(row)?combo:row.steps?pressure:row.way?defence:row.beat?cut:strike)(id,row,other,gaps)

// Finds the first play of a row that works, `id` against `other`, and what was
// `seen` in it. It pauses after every attempt, so that a page can spread the
// search over many frames. `plan` finds it at once.
export function* search(id,row,other=partner(id)){
  const key='plan '+id+' '+other+JSON.stringify(row)
  if(memory.has(key))return memory.get(key)
  const {plays,worked}=scene(id,row,other),height=({taken:[blow]})=>blow?.lift||0
  let found
  for(const play of plays){
    const seen=rehearse(play),works=worked(seen)
    // Where jumping is no way out, the picture shows somebody who did jump.
    if(works||!found||height(seen)>height(found.seen))found={...play,seen,works}
    if(works)break
    yield
  }
  memory.set(key,found)
  return found
}
export function plan(id,row,other){
  const attempts=search(id,row,other)
  let step=attempts.next()
  while(!step.done)step=attempts.next()
  return step.value
}
