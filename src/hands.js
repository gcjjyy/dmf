// Two hands that play what they are told: the demonstrations of the skill guide,
// the partner in the practice mode and the tests all use them. They only press
// buttons, so whatever they show a player can do as well.
//
// step   one thing to do: a blow of arsenal.js, a move of the fighter's own by its
//        id, or a word of `plain` below. `beep:0`, `beep:1` and `beep:2` take the
//        light, the medium and the heavy button. A trailing + keeps the button
//        down, or goes on hammering for as long as that helps. A number is a pause of so many ticks. `guard` waits for an attack
//        before it holds back, `ward` is up from the first tick.
// side   {id,steps,at,hold,after,wait}: holds the directions `hold`, begins at
//        tick `at` and holds `after` when all is done. A guard stays up for `wait`
//        more ticks than it has to. Directions are those of a number pad for
//        somebody who looks to the right, see commands.js.
// play   {me,foe,gap,rise,middle,gauge}: two sides, how far apart they start, the
//        tick of a jump on which a blow in the air leaves, where on the stage, and
//        how full the gauge is.
import {createMatch,stepMatch,wall} from './combat.js'
import {airborne,clips,crouching,dash,gauge,hop,strikes} from './arsenal.js'
import {bits,made,maskOfWay,mirror,motions,path} from './commands.js'
import {drum,finisher,own,skillOf} from './kits.js'

// Words that are no blow: [direction, button] one after the other.
const plain={
  throw:[[5,'throw']],over:[[4,'throw']],tech:[[5,'throw']],
  dash:[[6],[6]],back:[[4],[4]],jump:[[8]],across:[[9]],away:[[7]],
  guard:[[4]],ward:[[4]],just:[[4]],low:[[1]],duck:[[2]],advance:[[6]],retreat:[[4]]
}
const waits=new Set(['guard','ward','just','low','duck'])
const buttonFor=(table,move)=>Object.keys(table).find(button=>table[button]===move)
// What a step is: {id,force,held,skill,blow,word,pause}.
export function parse(id,step){
  if(/^\d+$/.test(step))return {id:step,pause:Number(step)}
  const held=step.endsWith('+'),[name,force='1']=step.replace('+','').split(':'),skill=own(id,name,Number(force))
  if(!skill&&!strikes[name]&&!plain[name])throw new Error('no step '+step+' for fighter '+id)
  return {id:name,force:Number(force),held,skill,blow:skill?null:strikes[name],word:!skill&&!strikes[name]&&plain[name]}
}
// The directions that come before the button of a step, and the button.
export function strokesOf(id,step,beat=2){
  const {id:name,force,skill,blow,word}=parse(id,step)
  if(skill){
    const {command,keys,part}=skill,button=keys[Math.min(force,keys.length-1)]||0
    if(part||command===undefined)return [[[5,1]],0]
    if(command==='dash')return [[[6,3],[5,3],[6,2]],button]
    if(command==='mash')return [[[5,1]],button]
    return [path(command,beat),button]
  }
  if(!blow)return [word.map(([dir])=>[dir,3]),word.at(-1)[1]?bits[word.at(-1)[1]]:0]
  const low=buttonFor(crouching,name),high=buttonFor(airborne,name)
  return [[[low?2:5,1]],bits[low||high||name]]
}

// Free to act, both feet on the ground.
export const calm=f=>!f.stun&&!f.leap&&!f.lift&&['idle','walk','squat','guard'].includes(f.move)
const attacking=f=>!!strikes[f.move]||['special','throw','toss'].includes(f.move)
// A blow of this fighter is still on its way.
// A stance strikes with what a button makes of it.
const opens=(id,skill)=>Math.max(0,...skill.then.filter(({go})=>own(id,go)?.hits.length).map(({to})=>to))
function looming(s,f){
  if(f.move==='throw')return true
  if(s.shots.some(e=>s.fighters[e.seat]===f&&e.hits>0))return true
  const skill=skillOf(f),last=skill?skill.over||opens(f.id,skill):clips[f.move]?.active?.[1]
  return last!==undefined&&f.frame<=last&&!(f.touch&&!skill)
}

// A drill match past its introduction. `middle` is the point between the two.
export function drill(a,b,gap=2,middle=0,full=gauge.full){
  const s=createMatch(a,b,{drill:true})
  while(s.phase!=='fight')stepMatch(s,[0,0])
  const [left,right]=s.fighters
  left.x=Math.max(-wall,middle-gap/2)
  right.x=Math.min(wall,middle+gap/2)
  for(const f of s.fighters)f.gauge=full
  return s
}

const contacts=new Set(['hit','ko','block','just','parry','armor'])
function* rest(ticks,mask=0){while(ticks-->0)yield mask}

// One side of a play. `step` is the one being done, `beat` how many of its
// directions have been pressed, `down` tells whether its button is.
export function player(s,seat,{steps=[],at=0,hold=5,after=hold,wait:pause=0},rise=30){
  const me=s.fighters[seat],foe=s.fighters[1-seat],list=steps.map(step=>parse(me.id,step))
  const side={step:-1,beat:0,down:false,done:false,pressed:0,next:()=>script.next().value}
  const way=(dir,button=0)=>maskOfWay(dir,me.face)|button
  function* until(test,mask=()=>0,limit=150){while(limit-->0&&!test())yield mask()}
  // Moves that are charged want their direction held long before.
  const charge=i=>{
    const next=list.slice(i).find(({skill})=>skill&&motions[skill.command]?.charge)
    return !next?0:motions[next.skill.command].charge.includes('4')?4:2
  }
  // Whoever waits for it crouches, or he would walk away. A blow from a stand keeps
  // the stick back.
  const lean=(dir,i,strike=false)=>!charge(i)?dir:strike&&dir===5?charge(i)===4?4:5:dir===5||dir===2?1:dir
  // The directions of a motion, one after the other.
  function* sweep(ways){
    for(const [dir,ticks] of ways){side.beat++;yield* rest(ticks,way(dir))}
  }
  // Held long enough: the motion would count if the stick went on right now.
  const charged=(motion,rest)=>made(motion,[...me.stick,...rest.map(([dir,n])=>[me.face<0?mirror(dir):dir,n])],me.face,fresh(rest.reduce((sum,[,n])=>sum+n,0)))
  // The way of the last move is no part of this one, see said() in kits.js. How far back
  // a motion may reach in `more` ticks.
  const fresh=more=>me.past>=99||me.move==='special'&&me.touch?Infinity:me.past+more
  function* press(dir,button,ticks=3){
    side.down=true;side.pressed=s.tick+1
    yield* rest(ticks,way(dir,button))
    side.down=false
  }
  // When may the next button be pressed? A blow has to touch before another
  // follows it, a move of his own opens on the ticks its table gives.
  const needs={hit:()=>me.clean,tip:()=>me.tipped,touch:()=>!!me.touch,block:()=>!!me.touch}
  function ready(last,next){
    const skill=skillOf(me)
    if(last.word&&last.id==='jump'||last.id==='across')return next.blow?.air||next.skill?.air||calm(me)
    if(last.word===undefined&&last.pause!==undefined)return true
    if(last.id==='dash')return next.skill?.command==='dash'||me.move!=='dash'||me.frame>=dash.cancel-1
    if(last.id==='back')return me.move!=='back'||me.frame>=clips.back.frames-4
    if(skill&&last.skill){
      const row=skill.then.find(({go})=>go===next.id)
      if(row)return me.frame>=row.from&&(!row.need||needs[row.need]())
      if(next.skill?.super&&skill.kind==='special')return !!me.touch||calm(me)
      if(skill.kind!=='normal')return calm(me)
    }
    if(last.blow?.air||last.skill?.air)return !me.leap&&!me.lift||me.leap>hop.last
    if(last.blow||last.skill?.kind==='normal')return calm(me)||s.fx.some(e=>e.attacker===seat&&!e.held&&e.tick>=side.pressed&&contacts.has(e.type))
    return calm(me)
  }
  // The move of a step has begun, or whatever became of it is over.
  let since=0
  const out=({blow,skill,id})=>!blow&&!skill||me.move===id||me.skill===id||calm(me)&&s.tick>since+12
  function* act(i){
    since=s.tick
    const last=list[i-1],step=list[i],{skill,blow,id,held,pause:ticks}=step
    const go=()=>!last||ready(last,step)
    side.step=i;side.beat=0
    if(ticks)return yield* rest(ticks,way(lean(5,i)))
    // Up in the air first, unless he is there already.
    if((blow?.air||skill?.air)&&!me.leap&&!me.lift){
      yield* until(()=>go()&&calm(me),()=>way(lean(5,i)))
      yield* rest(8,way(9))
    }
    if(blow?.air)yield* until(()=>me.leap>=rise||!me.leap&&me.move!=='jump')
    if(skill?.part){
      // Goes on by itself, or with a button of the move before.
      yield* until(()=>me.skill===id||out(last),()=>last?.held?me.last:0,90)
      const row=skillOf(me)?.then.find(({go})=>go===id)
      yield* until(()=>me.skill===id||!skillOf(me)||row&&go(),()=>last?.held?me.last:0)
      if(me.skill===id||!row)return
      const button={punch:['jab','cross','hook'][step.force],kick:['shin','front','high'][step.force]}[row.on]||row.on
      return yield* press(row.on==='jump'?8:5,row.on==='jump'?0:bits[button]||0)
    }
    const [ways,button]=strokesOf(me.id,steps[i])
    if(skill?.command==='mash'){
      yield* until(go,()=>way(lean(5,i)))
      for(let n=0;n<drum.count+1&&me.skill!==id;n++){yield* press(5,button,2);yield* rest(3)}
      const {mash}=skill
      while(held&&mash&&me.skill===id&&me.count<mash.max&&me.frame<=mash.to){yield* press(5,button,2);yield* rest(3)}
      return
    }
    if(skill&&motions[skill.command]){
      // The motion is made while the blow before it is still out, but not so soon
      // that ↓ would turn that one into a low one.
      yield* until(()=>!last||out(last)&&(!last.blow||me.frame>4),()=>way(lean(5,i)),60)
      if(skill.air)yield* until(()=>me.leap>=rise-6||!me.leap)
      const [first,...others]=motions[skill.command].charge?ways:[null,...ways],end=others.at(-1)[0]
      // Would it count with the button on the next tick?
      const counts=()=>{
        const dir=me.face<0?mirror(end):end,[was,n]=me.stick.at(-1)||[]
        return made(skill.command,was===dir?[...me.stick.slice(0,-1),[dir,n+1]]:[...me.stick,[dir,1]],me.face,fresh(1))
      }
      // Out of a move of his own only the super move comes early, for everything else he
      // waits until his hands are free.
      const best=finisher(me.id),patient=last?.skill&&last.skill.kind!=='normal'&&!skill.super
      if(patient)yield* until(go,()=>way(lean(5,i)))
      // If the blow before takes so long that the motion is forgotten by then, it is made
      // once more, but not so soon that the two would ask for the super move.
      for(let tries=0;!tries||tries<9&&!go();tries++){
        side.beat=0
        if(tries&&!skill.super){
          yield* until(go,()=>way(lean(5,i)))
          if(best)yield* until(()=>!charged(best.command,others),()=>way(lean(5,i)))
        }
        if(first){side.beat++;yield* until(()=>charged(skill.command,others),()=>way(1))}
        yield* sweep(others.slice(0,-1))
        side.beat++
        yield* until(()=>go()||!counts(),()=>way(end))
      }
      return yield* press(end,button,held?1:3)
    }
    yield* until(go,()=>way(lean(waits.has(id)?5:ways[0][0]===2?2:5,i)))
    if(id==='tech')yield* until(()=>me.move==='held')
    if(waits.has(id)){
      // Whoever holds back while nobody strikes only walks away.
      if(id==='guard')yield* until(()=>attacking(foe)||s.shots.length>0,()=>0,400)
      // Keep it up until the attack is spent and the arms are free again.
      let seen=false
      side.down=true;side.pressed=s.tick+1
      yield* until(()=>(seen||=attacking(foe)||s.shots.length>0)&&!looming(s,foe)&&me.stun<2&&!s.stop,()=>way(ways[0][0]))
      yield* rest(pause,way(ways[0][0]))
      side.down=false
      return
    }
    if(id==='dash'||id==='back'){
      yield* rest(3,way(ways[0][0]));yield* rest(3)
      return yield* press(ways[1][0],0)
    }
    if(skill?.command==='dash'){
      for(const [dir,n] of ways)yield* rest(n,way(dir))
      yield* until(()=>me.move==='dash')
      return yield* press(5,button)
    }
    const dir=lean(skill?.command?Number(skill.command):ways.at(-1)[0],i,true)
    yield* press(skill?.command?Number(skill.command):dir,button,id==='over'?12:id==='across'||id==='jump'?8:4)
    if(held)yield* until(()=>!['special',id].includes(me.move),()=>way(dir,button))
  }
  const script=(function*(){
    yield* rest(at,way(lean(hold,0)))
    for(const i of list.keys())yield* act(i)
    side.done=true
    while(true)yield way(after)
  })()
  return side
}

// The same play works from either seat. On the stage it is over after a short
// rest, for a rehearsal as soon as nothing moves.
const pauseAfter=42, endless=1100
export function perform(play,seat=0){
  const {me,foe,gap,rise,middle=0,gauge:full}=play
  const s=drill(seat?foe.id:me.id,seat?me.id:foe.id,gap,seat?-middle:middle,full)
  const mine=player(s,seat,me,rise),theirs=player(s,1-seat,foe,rise)
  let quiet=0,left=endless
  return {
    state:s,play,seat,
    get at(){return mine.step},
    get beat(){return mine.beat},
    get down(){return mine.down},
    get pressed(){return mine.pressed},
    get over(){return quiet>pauseAfter||!left},
    get settled(){return quiet>2||!left},
    step(){
      const a=mine.next(),b=theirs.next()
      stepMatch(s,seat?[b,a]:[a,b])
      left--
      quiet=mine.done&&theirs.done&&!s.shots.length&&s.fighters.every(calm)?quiet+1:0
      return s
    }
  }
}

// Plays a scene to its end without showing it and reports what happened to whom.
// A page has to draw meanwhile, so `watch` pauses after every `portion` ticks.
export const portion=80
export function finish(steps){
  let step=steps.next()
  while(!step.done)step=steps.next()
  return step.value
}
export const rehearse=(play,seat)=>finish(watch(play,seat))
export function* watch(play,seat=0){
  const show=perform(play,seat),{state:s}=show,me=s.fighters[seat],foe=s.fighters[1-seat]
  const events=[],moves=[],side=Math.sign(foe.x-me.x)
  let nearest=9,missed=false,tipped=false,ticks=0
  while(!show.settled){
    const aloft=foe.lift>0,lift=me.lift
    if(++ticks%portion===0)yield
    show.step()
    nearest=Math.min(nearest,Math.abs(foe.x-me.x))
    const now=me.skill||me.move
    if(now!==moves.at(-1))moves.push(now)
    // An attack of the partner that went past its last active tick.
    missed||=!!strikes[foe.move]&&!foe.touch&&foe.frame>clips[foe.move].active[1]||!!skillOf(foe)?.hits.length&&!foe.touch&&foe.frame>skillOf(foe).over
    tipped||=me.tipped
    // How far apart the two were, whether the partner was off the floor and how high this one was.
    for(const e of s.fx)if(e.tick===s.tick)events.push({...e,mine:e.attacker===seat,apart:Math.abs(foe.x-me.x),aloft,lift})
  }
  const of=(mine,...types)=>events.filter(e=>e.mine===mine&&types.includes(e.type)),hits=of(true,'hit','ko')
  return {
    events,moves,hits,nearest,missed,tipped,
    taken:of(false,'hit','ko'),guarded:of(false,'block','just'),kept:of(true,'block','just').length,
    damage:hits.reduce((sum,e)=>sum+e.amount,0),
    combo:Math.max(0,...hits.map(e=>e.combo)),
    swapped:Math.sign(foe.x-me.x)!==side
  }
}
