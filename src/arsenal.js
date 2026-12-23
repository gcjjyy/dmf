// Every number that decides how a move plays lives in this file. The match
// simulation, the CPU opponent, the training overlay and the command list all
// read the same tables, so what the screen explains is what the game does.
//
// Time is in 60 Hz ticks, distance in metres. A strike that lands on its first
// active frame leaves the attacker (frames - first + 1) ticks of recovery, so
// stun minus that number is the attacker's advantage.
import {moves,maneuvers} from './motion.js'

export const clips=Object.fromEntries([...moves,...maneuvers].map(m=>[m.id,m]))
clips.special={id:'special',frames:60}

// tier   A touching strike may be cancelled into any strike of a higher tier.
// level  high: ducking makes it miss. low: only a crouching guard stops it.
//        over: only a standing guard stops it. mid: either guard.
// stun, block   ticks of hit and guard stun.
// push, shove   initial slide per tick on hit and on guard. Total slide is
//               about 4.3 times this value.
// step   root travel during the windup. Keeps strings in range.
// fell   [upward, backward] speed per tick. The victim leaves the ground.
// power  0 light, 1 medium, 2 heavy. Drives hitstop, sparks, sound and shake.
// spot   which part of the body recoils.
export const strikes={
  jab:     {tier:1,level:'high',damage:5, stun:21,block:16,push:.014,shove:.026,step:.06,power:0,spot:'head'},
  body:    {tier:1,level:'mid', damage:5, stun:23,block:17,push:.014,shove:.026,step:.05,power:0,spot:'body'},
  cross:   {tier:2,level:'high',damage:8, stun:25,block:18,push:.018,shove:.034,step:.13,power:1,spot:'head'},
  lowkick: {tier:2,level:'low', damage:7, stun:26,block:18,push:.016,shove:.034,step:.07,power:0,spot:'leg'},
  hook:    {tier:3,level:'mid', damage:10,stun:28,block:19,push:.022,shove:.044,step:.14,power:1,spot:'head'},
  front:   {tier:3,level:'mid', damage:10,stun:30,block:21,push:.058,shove:.064,step:.10,power:1,spot:'body'},
  upper:   {tier:4,level:'mid', damage:12,stun:0, block:18,push:0,   shove:.040,step:.12,power:2,spot:'head',fell:[.078,.010]},
  high:    {tier:4,level:'high',damage:15,stun:0, block:22,push:0,   shove:.060,step:.12,power:2,spot:'head',fell:[.048,.040]},
  sweep:   {tier:4,level:'low', damage:9, stun:0, block:18,push:0,   shove:.040,step:.08,power:1,spot:'leg', fell:[.036,.008]},
  airpunch:{tier:3,level:'over',damage:8, stun:24,block:13,push:.012,shove:.022,step:0,  power:1,spot:'head',air:true},
  airkick: {tier:3,level:'over',damage:10,stun:25,block:14,push:.016,shove:.028,step:0,  power:1,spot:'head',air:true},
}

// Which strike a button gives. Crouching and airborne fighters use their own.
export const crouching={jab:'body',cross:'body',hook:'upper',front:'lowkick',high:'sweep'}
export const airborne={jab:'airpunch',cross:'airpunch',hook:'airpunch',front:'airkick',high:'airkick'}
// Tapping the jab button walks through this string while each blow connects.
export const string={jab:'cross',cross:'hook'}

// Damage of the first, second, third... blow of one combo.
export const scaling=[1,.85,.7,.58,.48,.4]
// Bodies in the air can be struck this many more times before they land.
export const juggles=2

export const grab={first:5,last:7,reach:.22,damage:13,release:28,escape:10}
export const dash={forward:1.25,back:1.15,cancel:7,safe:7}
// Metres per second. Shorter thighs, nimbler feet: `light` is what a fighter
// gains for them. Nobody retreats quite as fast as he advances.
export const walk={forward:2.3,back:.88,light:.75}
// Clip frames per tick. Whoever is faster than his legs are long takes quicker
// steps, not longer ones.
export const cadence=(speed,leg)=>Math.max(1,speed/(2.1*leg))
// Where the stage ends on either side of the middle, how far apart the two may
// get, and how far from the middle they begin. Whoever backs away from the start
// comes as far as the wall, even if the other one never follows.
export const stage={wall:5.5,apart:6.65,home:1.15}

// A jump leaves the floor on tick `first`, is back on tick `last` and over on
// tick `end`. `height` is how far the whole body rises, the knees it pulls up
// come on top of that.
export const hop={speed:2.8,height:1.5,first:5,last:45,end:51}
// How much of the full height is reached on that tick, from 0 to 1 and back.
export const soar=tick=>{
  const u=Math.min(1,Math.max(0,(tick-hop.first)/(hop.last-hop.first)))
  return 4*u*(1-u)
}
// The clip bends the knees for eleven frames, flies for 34 and lands for nine.
// That is too slow for a match: the ends are cut short, the flight in between is
// stretched.
export const leapFrame=tick=>{
  const {first,last,end}=hop
  return tick<first?12-1.9*(first-tick):tick<=last?12+34*(tick-first)/(last-first):46+9*(tick-last)/(end-last)
}
export const rest={down:24,rise:24}
// Guarding within this many ticks of raising the hands is a just guard.
export const justWindow=6
export const cooldownFrames=300

// Signature moves. A pulse is [first active frame, damage, reach, limb]. The
// limb places the spark, a number is a fixed height instead. Travel is
// [start, end, displacement] along the facing direction, eased at both ends.
// The last pulse knocks the victim down with the given `fell` speeds.
//
// then    moves that may cut the clip short: [first frame, last frame, need],
//         need 1 a blow that touched, 2 a clean hit with the tip.
// delay   [frame, ticks] holding the button keeps the pose for that long.
// quick   letting go before frame `at` skips the charge for a short blow.
// duck    frames during which high strikes pass overhead.
// tip     [distance, damage, fell] beyond that distance.
export const skills=[
  null,
  {pulses:[[12,8,1.18,'leftHand'],[22,14,1.26,'rightHand']],travel:[[4,12,.32],[14,22,.32]],fell:[.050,.046],then:{front:[14,44,1]}},
  {pulses:[[18,20,1.02,1.11]],travel:[[6,18,.85]],armor:[4,20],fell:[.040,.085]},
  {pulses:[[10,5,1.12,'leftHand'],[19,7,1.16,'rightHand'],[32,13,1.38,'rightFoot']],travel:[[4,10,.2],[20,32,.18]],fell:[.060,.044],delay:[26,16]},
  {pulses:[[22,19,1.77,'rightFoot']],travel:[[10,22,.36]],tip:[1.42,24,[.070,.003]],fell:[.044,.060],then:{high:[24,44,2],front:[24,44,2],special:[24,44,2]}},
  {pulses:[[24,22,1.12,'leftHand']],travel:[[1,10,-.46],[13,24,1.04]],fell:[.056,.040]},
  {pulses:[[30,21,1.92,.40]],travel:[],fell:[.082,.020]},
  {pulses:[[22,18,1.12,'rightFoot']],travel:[[8,24,.86]],level:'over',fell:[.044,.030],hop:[12,33],then:{jump:[33,48,0]}},
  {pulses:[[26,18,3.55,.90]],travel:[],lasts:5,fell:[.036,.052],quick:{at:12,to:24,damage:15,reach:1.26}},
  {pulses:[[22,19,1.34,'rightFoot']],travel:[[15,22,.31]],level:'low',fell:[.040,.010],duck:[6,34],then:{throw:[10,20,0]}},
  {pulses:[[20,12,1.32,'rightHand']],travel:[[16,20,.18]],parry:[1,17,28],fell:[.046,.058]},
  {pulses:[[22,3,1.08,'rightHand'],[36,22,1.15,.24]],travel:[[13,22,.25]],throws:true,fell:[.030,.014]},
  {pulses:[[25,22,1.29,'rightHand']],travel:[[8,22,.64]],level:'over',fell:[.066,.018]},
]

// What sets the twelve apart beyond their limbs. Multipliers unless noted.
// power damage dealt, tough damage taken, walk, dash, leap (jump distance and
// height), step (strike advance), reel (slide of whoever is hit or guards),
// clutch (extra throw reach in metres), wrench throw damage, safe (extra
// invulnerable ticks on a backstep), just (just guard window in ticks),
// punch, kick, low, air (damage by strike family), chip (share of chip damage
// taken), brace (own slide while guarding), quick (guard stun shaved off).
const norm={power:1,tough:1,walk:1,dash:1,leap:1,step:1,reel:1,clutch:0,wrench:1,
  safe:0,just:justWindow,punch:1,kick:1,low:1,air:1,chip:1,brace:1,quick:0}
export const traits=[
  norm,
  {},                                                                               // 피시키드, the yardstick
  {power:1.03,tough:.84,walk:.92,dash:.88,reel:1.35,clutch:.04,chip:0,brace:.45},   // 하늘소
  {power:1.08,tough:.96,walk:1.08,dash:1.06,step:1.15},                             // 다럼쥐
  {power:.87,tough:1.12,punch:.95,kick:1.05,walk:.94},                              // 레리어리
  {power:1.02,tough:1.12,walk:1.06,dash:1.12,safe:4,quick:4},                       // Ospaggi
  {power:1.05,tough:.98,walk:.94,reel:1.2,chip:0,brace:.45},                        // pgone
  {power:.9,tough:.92,punch:1.12,kick:1.10,walk:1.14,dash:1.15,leap:1.14,step:2.2}, // 키노피오
  {power:1.06,tough:.89,punch:1.06,kick:1.06,walk:.96,step:1.4,chip:0,brace:.45},   // 전기가오리
  {power:1.17,tough:.79,walk:1.06,dash:1.10,step:2.2,low:1.22,chip:0},              // 최강맥둥이
  {power:1.04,tough:1.08,kick:.95,just:9,quick:4},                                  // 다윈의불독
  {power:.93,tough:1.12,walk:.95,dash:.94,clutch:.14,wrench:1.3},                   // Mahoraga
  {power:1.01,tough:1.07,walk:.95,dash:.92,chip:0,brace:.45},                       // 고인돌
].map(t=>({...norm,...t}))
