// The numbers of everything all twelve have in common: the blows of the six
// buttons, throws, steps and jumps, and what makes one fighter stronger or
// quicker than the next. What each of them can do alone is in kits/. The match
// simulation, the CPU opponent, the training overlay and the command list all
// read the same tables, so what the screen explains is what the game does.
//
// Time is in 60 Hz ticks, distance in metres. A strike that lands on its first
// active frame leaves the attacker (frames - first + 1) ticks of recovery, so
// stun minus that number is the attacker's advantage.
import {moves,maneuvers} from './motion.js'

export const clips=Object.fromEntries([...moves,...maneuvers].map(m=>[m.id,m]))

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
  shin:    {tier:1,level:'mid', damage:5, stun:20,block:15,push:.018,shove:.030,step:.05,power:0,spot:'leg'},
  cross:   {tier:2,level:'high',damage:8, stun:25,block:18,push:.018,shove:.034,step:.13,power:1,spot:'head'},
  hook:    {tier:3,level:'mid', damage:10,stun:28,block:19,push:.022,shove:.044,step:.14,power:1,spot:'head'},
  front:   {tier:3,level:'mid', damage:10,stun:30,block:21,push:.058,shove:.064,step:.10,power:1,spot:'body'},
  high:    {tier:4,level:'high',damage:15,stun:0, block:22,push:0,   shove:.060,step:.12,power:2,spot:'head',fell:[.048,.040]},
  body:    {tier:1,level:'mid', damage:5, stun:23,block:17,push:.014,shove:.026,step:.05,power:0,spot:'body'},
  toe:     {tier:1,level:'low', damage:4, stun:20,block:15,push:.014,shove:.028,step:.03,power:0,spot:'leg'},
  dig:     {tier:2,level:'mid', damage:8, stun:24,block:17,push:.020,shove:.036,step:.09,power:1,spot:'body'},
  lowkick: {tier:2,level:'low', damage:7, stun:26,block:18,push:.016,shove:.034,step:.07,power:0,spot:'leg'},
  upper:   {tier:4,level:'mid', damage:12,stun:0, block:18,push:0,   shove:.040,step:.12,power:2,spot:'head',fell:[.078,.010]},
  sweep:   {tier:4,level:'low', damage:9, stun:0, block:18,push:0,   shove:.040,step:.08,power:1,spot:'leg', fell:[.036,.008]},
  airjab:   {tier:3,level:'over',damage:6, stun:20,block:11,push:.010,shove:.018,step:0,power:0,spot:'head',air:true},
  airtoe:   {tier:3,level:'over',damage:6, stun:20,block:11,push:.010,shove:.018,step:0,power:0,spot:'head',air:true},
  airpunch: {tier:3,level:'over',damage:8, stun:24,block:13,push:.012,shove:.022,step:0,power:1,spot:'head',air:true},
  airkick:  {tier:3,level:'over',damage:9, stun:25,block:14,push:.016,shove:.028,step:0,power:1,spot:'head',air:true},
  airhammer:{tier:3,level:'over',damage:11,stun:26,block:15,push:.018,shove:.032,step:0,power:2,spot:'head',air:true},
  airheel:  {tier:3,level:'over',damage:11,stun:26,block:15,push:.022,shove:.036,step:0,power:2,spot:'head',air:true},
}

// The six buttons, light to heavy, and what they give to somebody who stands,
// crouches or flies. The names on the buttons are those of the standing blows.
export const punches=['jab','cross','hook'], kicks=['shin','front','high']
export const buttons=[...punches,...kicks]
export const crouching={jab:'body',cross:'dig',hook:'upper',shin:'toe',front:'lowkick',high:'sweep'}
export const airborne={jab:'airjab',cross:'airpunch',hook:'airhammer',shin:'airtoe',front:'airkick',high:'airheel'}
// Tapping one of the light buttons walks through its string while each blow
// connects.
export const string={jab:{jab:'cross',cross:'hook'},shin:{shin:'front',front:'high'}}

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

// The super gauge. It fills with what somebody deals, blocks and takes, stays
// from round to round and is spent as a whole on the super move.
// deal, press  per point of damage dealt, and that share of it on a guard
// take         per point of damage taken
// just         for a just guard or a parry
// use          for a special move, whether it meets anybody or not
export const gauge={full:1000,deal:8,press:.4,take:5,just:60,use:8}
// Ticks everything stands still when a super move begins.
export const flash=52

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
  {},                                                                                             // 피시키드, the yardstick
  {power:1.03,tough:.88,walk:.92,dash:.88,reel:1.35,clutch:.04,chip:0,brace:.45},                 // 하늘소
  {power:1.05,tough:.96,punch:1.03,kick:1.03,walk:1.08,dash:1.06,step:1.15},                      // 다럼쥐
  {power:.83,tough:1.05,punch:1.12,kick:1.18,walk:.94},                                           // 레리어리
  {power:1.02,tough:1.12,punch:1.05,kick:1.05,walk:1.06,dash:1.12,safe:4,quick:4},                // Ospaggi
  {power:1.03,tough:.98,punch:1.06,kick:1.06,walk:.94,reel:1.2,chip:0,brace:.45},                 // pgone
  {power:.9,tough:.88,punch:1.20,kick:1.18,walk:1.14,dash:1.15,leap:1.14,step:2.2},               // 키노피오
  {power:1.13,tough:.91,punch:.88,kick:.88,walk:.96,step:1.4,chip:0,brace:.45,quick:5},           // 전기가오리
  {power:1.15,tough:.83,punch:.93,kick:.93,walk:1.06,dash:1.10,step:2.2,low:1.22,chip:0,quick:4}, // 최강맥둥이
  {power:1.04,tough:1.08,punch:1.02,kick:.97,just:9,quick:3},                                     // 다윈의불독
  {power:.93,tough:1.12,punch:1.10,kick:1.10,walk:.95,dash:.94,clutch:.14,wrench:1.3},            // Mahoraga
  {power:1.05,punch:.89,kick:.89,walk:.95,dash:.92,chip:0,brace:.45},                             // 고인돌
].map(t=>({...norm,...t}))
