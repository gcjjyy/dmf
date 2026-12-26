// What the skill guide teaches about a fighter. The sentences stand at the end of
// kits/NN-name.js, and none of them stands alone: each says which buttons show it.
// This file looks for the distance and the moment at which that works, by playing.
// What cannot be shown is not told.
//
// guide     {summary, combos, plan, against}
// combos    [{name, steps, text}, ...] everything in `steps` belongs to one combo
// plan      [{text, me, foe, want}, ...] how to fight with him
// against   the same for whoever has to fight him: there `me` is the reader and
//           `foe` what this fighter does
//
// me, foe   lists of steps, see hands.js. `foe` may also be left out: then he only
//           stands there
// gap       metres between the two, when only one distance shows it. A list of them
//           is tried in that order
// wall      true if whoever has to take it stands with his back to it
// who       a fighter by his number when it takes a certain one to show it
// want      what has to happen, one of these:
//   hit       everything lands and nothing comes back
//   counter   the first blow lands while the other one attacks
//   punish    the first blow lands because he has not recovered yet
//   air       the first blow meets him off the floor
//   open      he guards, standing or, with `low`, crouching, and is struck
//   shut      every blow is guarded and he cannot answer in time
//   safe      he attacks and the reader is not struck
//   just      the guard went up at the last moment
//   swap      the two have changed sides and nothing came back
import {hop,stage,strikes} from './arsenal.js'
import {finish,parse,watch} from './hands.js'
import {kits} from './kits.js'
import {partnerOf} from './measure.js'

export const distances=[.95,.8,1.15,1.4,1.7,2.05,2.4,2.8,3.3,3.9,4.6,5.4]
const range=(from,to,step)=>Array.from({length:Math.floor((to-from)/step+1.001)},(_,i)=>from+i*step)
const lead=60
const worked={
  hit:seen=>seen.hits.length>0&&!seen.taken.length&&!seen.guarded.length,
  counter:seen=>!!seen.hits[0]?.counter&&!seen.taken.length,
  punish:seen=>!!seen.hits[0]?.punish&&!seen.taken.length,
  air:seen=>!!seen.hits[0]?.aloft&&!seen.taken.length,
  open:seen=>seen.hits.length>0&&!seen.kept&&!seen.taken.length,
  shut:seen=>seen.kept>0&&!seen.hits.length&&!seen.taken.length,
  safe:seen=>!seen.taken.length&&(seen.missed||seen.guarded.length>0||seen.events.some(e=>e.mine&&['reflect','swallow','parry','armor'].includes(e.type)||e.type==='tech')),
  just:seen=>seen.guarded.some(e=>e.type==='just')&&!seen.taken.length,
  swap:seen=>seen.swapped&&!seen.taken.length
}
export const wants=Object.keys(worked)

// The plays that may show a lesson, the best looking first: from further away
// before chest to chest, the answer in time before the answer at the last moment.
function* plays(id,{me,foe=[],want,gap,low,wall,who},against){
  const other=who||partnerOf(id),[reader,partner]=against?[other,id]:[id,other]
  const gaps=gap?[gap].flat():distances,guard=want==='open'||want==='shut'
  // How much later than the other one the reader begins, or how long a guard has
  // been up when he does.
  const moments=guard?[24,8,1]:foe.length?[...range(0,42,3),...range(-36,-3,3)]:[0]
  for(const far of gaps)for(const late of moments)for(const rise of strikes[me[0]]?.air||me[0]==='jump'||me[0]==='across'?[30,26,34]:[30])yield {
    me:{id:reader,steps:me,at:lead+(guard?0:Math.max(0,late))},
    foe:{id:partner,steps:guard?[low?'low':'ward']:foe,at:lead+(guard?-late:Math.max(0,-late)),after:5},
    gap:far,rise,...wall&&{middle:stage.wall-far/2}
  }
}
// Has the reader done all of it? A part may need more than its button, the tip of a
// foot for instance, and only some distances give that.
const done=(id,steps,seen)=>steps.map(step=>parse(id,step)).every(({id:name,blow,skill})=>!blow&&!skill||seen.moves.includes(name))
// Do these steps make one combo, and from where?
function* chains(id,{steps,gap},other){
  const first=parse(id,steps[0]),jump=first.blow?.air||first.skill?.air
  const gaps=gap?[gap].flat():jump?[1.5,1.7,1.3,1.9,2.1,1.1]:[1,.9,1.15,1.35,1.7,.82,2.2]
  for(const far of gaps)for(const rise of jump?range(24,hop.last-6,3):[30])
    yield {me:{id,steps,at:lead},foe:{id:other},gap:far,rise}
}
export const landed=(id,steps)=>steps.map(step=>parse(id,step)).filter(({blow,skill})=>blow||skill&&(skill.hits.length||skill.shots.length||skill.grab||skill.parry))
function connects(id,steps,seen){
  if(!seen.hits.length||seen.combo<seen.hits.length||seen.taken.length)return false
  const names=new Set(seen.hits.map(e=>e.skill||e.move))
  return landed(id,steps).every(({id:name,skill})=>names.has(name)||skill&&skill.hits.concat(skill.grab||[],skill.parry||[]).some(part=>part.go&&names.has(part.go)))
}

// Looks for a play that shows it, one attempt at a time, so that a page can spread
// the search over many images. Ends with the play and what was seen in it, or null.
const memory=new Map()
function* search(key,list,good){
  if(memory.has(key))return memory.get(key)
  let found=null
  for(const play of list){
    const seen=yield* watch(play)
    if(good(seen)){found={...play,seen};break}
  }
  memory.set(key,found)
  return found
}
export const teach=(id,lesson,against=false)=>
  search(['lesson',id,against,JSON.stringify(lesson)].join(),plays(id,lesson,against),
    seen=>!!worked[lesson.want]?.(seen)&&done(against?lesson.who||partnerOf(id):id,lesson.me,seen))
export const chain=(id,combo,other=partnerOf(id))=>
  search(['combo',id,other,JSON.stringify([combo.steps,combo.gap])].join(),chains(id,combo,other),seen=>connects(id,combo.steps,seen))
export const guideOf=id=>kits[id].guide||{summary:'',combos:[],plan:[],against:[]}

// Everything that is wrong with what a kit teaches, as sentences.
export function faults(id){
  const {summary,combos,plan,against}=guideOf(id),out=[]
  if(!summary)out.push('no summary')
  for(const combo of combos)for(let other=1;other<=12;other++){
    let found=null
    try{found=finish(chain(id,combo,other))}catch(e){out.push('combo '+combo.name+': '+e.message);break}
    if(!found)out.push('combo '+combo.name+' ('+combo.steps.join(' ')+') does not connect on fighter '+other)
  }
  for(const [list,turned] of [[plan,false],[against,true]])for(const lesson of list){
    try{if(!finish(teach(id,lesson,turned)))out.push((turned?'against: ':'plan: ')+lesson.text+' is never seen ('+lesson.want+')')}
    catch(e){out.push(lesson.text+': '+e.message)}
  }
  return out
}
