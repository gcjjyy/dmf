// Plays one cue on a desk: how loud, how much of the room, and who yields when
// too many sound at once. What the desk has in its bank comes from memory.
import {voice,outlet,between} from './sound-voice.js'
import {cues} from './sound-effects.js'
import {motifs} from './sound-motifs.js'

// Gain (or one per strength), share of the room and rank. The lowest rank gives
// way first: 0 menu, 1 movement, 2 blows, 3 whatever decides a round.
export const mix={
  hit:[1,.12,2],mark:[1,.12,1],counter:[1,.12,1],ko:[.8,.4,3],block:[[.77,.8,.83],.1,2],just:[.63,.3,2],parry:[.77,.3,2],
  armor:[.74,.2,2],grab:[.76,.08,2],tech:[.8,.2,2],swing:[1,.05,1],reach:[.37,.04,1],leap:[.27,.05,1],land:[.46,.06,1],
  thud:[[.79,.79,.67],.16,2],dash:[.26,.05,1],retreat:[.34,.05,1],signature:[1,.2,2],round:[.58,.35,3],fight:[.65,.4,3],
  hurry:[.32,.2,3],tick:[.5,.1,1],timeup:[.4,.4,3],won:[.26,.3,3],lost:[.29,.3,3],draw:[.4,.3,3],double:[.5,.4,3],perfect:[.3,.4,3],
  victory:[.35,.35,3],defeat:[.29,.35,3],ready:[.33,.3,1],deny:[.24,.05,1],move:[.37,.12,0],confirm:[.39,.2,0],back:[.27,.12,0],
}
// Two of these in a row never sound quite alike.
const varied=new Set(['hit','swing','block','land','thud','leap','dash','retreat'])

// What tells one recording of a cue from another, with the usual value. All
// others sound the same every time or are so rare that they are played live.
const traits={
  hit:{kind:'punch',power:1},mark:{skill:0},counter:{},block:{power:0},just:{},parry:{},armor:{power:0},grab:{},tech:{},
  swing:{kind:'punch',power:0},reach:{},leap:{},land:{},thud:{power:1},dash:{},retreat:{},signature:{skill:0,step:0,root:40},
  ko:{root:40},fight:{root:40},hurry:{root:40},tick:{left:5,root:40},ready:{root:40},deny:{},move:{},confirm:{},back:{},
}
const recipeOf=(name,{skill,step})=>name==='signature'?motifs[skill][step]:[0,1,cues[name]]
function nameOf(name,options){
  if(!traits[name])return null
  // Only some motifs follow the key of the music.
  const tuned=name!=='signature'||recipeOf(name,options)[2].length>1
  return name+Object.entries(traits[name]).map(([k,usual])=>k==='root'&&!tuned?'':'|'+(options[k]??usual)).join('')
}

// A recording in place of a voice. `skip` seconds of its beginning are left out.
function replay(desk,kept,{skip,...how}){
  const v=outlet(desk,how),s=desk.ctx.createBufferSource(),{start,rate,out,level}=v
  s.buffer=kept.buffer
  s.playbackRate.value=rate
  if(skip){
    out.gain.setValueAtTime(0,start)
    out.gain.linearRampToValueAtTime(level,start+.004)
  }
  s.connect(out)
  v.run(s,start,start+(kept.seconds-skip)/rate,kept.from+skip)
  return v
}

export function play(desk,name,options){
  const [gain,room,rank]=mix[name]||[]
  if(!gain)return null
  options={root:40,...options}
  const {power=1,skill,counter,again}=options,[,share,recipe]=recipeOf(name,options)
  // A knockout is the last blow and what follows from it.
  if(name==='ko'&&!again)play(desk,'hit',{...options,power:2})
  if(name==='hit'){
    if(skill)play(desk,'mark',options)
    if(counter)play(desk,'counter',{...options,level:counter})
  }
  const kept=desk.bank?.get(nameOf(name,options))
  const how={
    pan:options.pan,room,rank,at:options.at||0,
    level:(Array.isArray(gain)?gain[power]:gain)*share*(options.level??1),
    rate:(options.rate||1)*(varied.has(name)?between(.94,1.06):1),
    skip:0,
  }
  // The loudest moment of a whoosh has to meet the blow: start inside the
  // recording if there is less time, or wait if there is more.
  if(kept?.lead&&options.lead){
    const spare=kept.lead-options.lead*how.rate
    if(spare>0)how.skip=spare
    else how.at=Math.max(how.at,desk.ctx.currentTime)-spare/how.rate
  }
  const v=kept?replay(desk,kept,how):voice(desk,how)
  if(!desk.enter(v)){
    v.cut(0)
    return null
  }
  if(!kept)recipe(v,options)
  return v
}

// Longest duration in seconds, for the recordings.
const lasts={hit:.8,mark:.95,counter:.52,block:.42,just:.6,parry:.66,armor:.34,grab:.22,tech:.27,swing:.46,reach:.2,leap:.32,
  land:.16,thud:.64,dash:.3,retreat:.25,signature:1.9,ko:3.2,fight:2.35,tick:.2,ready:.66,hurry:.55,deny:.18,move:.15,confirm:.55,back:.32}
// How far ahead of the blow a whoosh starts, by strength.
const leads=[5/60,7/60,9/60]
const takes=(count,name,options={})=>Array.from({length:count},()=>{
  const lead=name==='swing'?leads[options.power]:undefined
  return {key:nameOf(name,options),seconds:lasts[name],info:{lead},
    draw:(desk,at)=>recipeOf(name,options)[2](voice(desk,{at}),lead?{...options,lead}:options)}
})
const strengths=[0,1,2],limbs=['punch','kick'],each=(list,run)=>list.flatMap(run)
// Recordings that serve the menus and every fight.
export const always=()=>[
  ...each(['move','confirm','back'],name=>takes(1,name)),
  ...each(limbs,kind=>each(strengths,power=>takes(power>1?2:3,'hit',{kind,power}))),
  ...each(limbs,kind=>each(strengths,power=>takes(2,'swing',{kind,power}))),
  ...each(strengths,power=>takes(2,'block',{power})),
  ...takes(1,'hit',{kind:'slam',power:2}),...each([1,2],power=>takes(1,'thud',{power})),...each([0,1],power=>takes(1,'armor',{power})),
  ...each(['land','leap','dash','retreat','reach','counter','grab','tech','just','parry','deny'],name=>takes(1,name)),
]
// Recordings for two fighters. `root` is the tonic of their song, which rises
// by `higher` in the last seconds.
export const matchday=(ids,root,higher)=>[
  ...takes(1,'fight',{root}),...takes(1,'ko',{root}),...takes(1,'ready',{root}),...takes(1,'hurry',{root:root+higher}),
  ...each([...new Set(ids)],skill=>[
    ...takes(1,'mark',{skill}),
    ...each([...motifs[skill].entries()],([step,[,,recipe]])=>
      each(recipe.length>1?[root,root+higher]:[root],root=>takes(1,'signature',{skill,step,root}))),
  ]),
  ...each([10,5],left=>takes(1,'tick',{left,root:root+higher})),
]
