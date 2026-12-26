// What the directions say before a button is pressed. The match keeps a short
// memory of them, this file reads it and also writes it: the CPU, the skill guide
// and the tests get the same motions from here that a player has to make.
//
// Directions are those of a number pad, seen by somebody who faces right: 6 is
// towards the opponent, 4 away, 2 down, 5 the middle.

// The buttons of one tick are one number. Four directions, three punches and
// three kicks from light to heavy, and the throw.
export const bits=Object.freeze({
  left:1,right:2,up:4,down:8,throw:16,jab:32,cross:64,hook:128,shin:256,front:512,high:1024
})
export const everything=2047
export const directions=bits.left|bits.right|bits.up|bits.down
export const heading=mask=>Number(!!(mask&bits.right))-Number(!!(mask&bits.left))
// Opposite keys cancel each other out.
export const numpad=mask=>5+heading(mask)+3*(Number(!!(mask&bits.up))-Number(!!(mask&bits.down)))
export const mirror=dir=>[0,3,2,1,6,5,4,9,8,7][dir]
const masks=[0,1,2,3,4,5,6,7,8,9].map(dir=>!dir?0:
  [0,bits.left,0,bits.right][dir%3||3]|(dir<4?bits.down:dir>6?bits.up:0))
export const maskOfWay=(dir,face=1)=>masks[face<0?mirror(dir):dir]

// A stick is a list of [direction, ticks], the present last. The lists are never
// changed in place, so a copy of a fighter may share them.
const kept=14, longest=120
export function remember(stick,dir){
  const last=stick.at(-1)
  if(last?.[0]===dir)return last[1]<longest?[...stick.slice(0,-1),[dir,last[1]+1]]:stick
  return [...stick.slice(-kept+1),[dir,1]]
}

// steps    what has to come in this order, each a set of directions. Anything
//          may lie in between: thumbs and arrow keys are not exact.
// within   ticks since the stick left the first of them.
//          For a charge, since it was let go.
// charge   directions to be held before that for `hold` ticks.
// circle   all four sides in any order.
// clean    the stick comes to the first of them after the last button. ↓ with one blow
//          and ↓ with the next are no double tap.
// Of the motions that fit, the one the stick came to last is meant, and of two that end
// in the same place the one with the higher rank.
const hold=34
export const motions={
  '236':       {steps:['2','6'],within:30,rank:4},
  '214':       {steps:['2','4'],within:30,rank:4},
  '623':       {steps:['6','123','36'],within:34,rank:6},
  '421':       {steps:['4','123','14'],within:34,rank:6},
  '41236':     {steps:['4','2','6'],within:46,rank:7},
  '63214':     {steps:['6','2','4'],within:46,rank:7},
  '22':        {steps:['2','456789','2'],within:28,rank:5,clean:true},
  '[4]6':      {charge:'147',steps:['369'],within:14,rank:5},
  '[2]8':      {charge:'123',steps:['789'],within:12,rank:5},
  '360':       {circle:true,within:56,rank:8},
  // Two fingers often go down together at the start, and halfway through the one on ↓ is
  // still down when the next turn begins.
  '236236':    {steps:['23','36','2','6'],within:70,rank:9},
  '214214':    {steps:['12','14','2','4'],within:70,rank:9},
  '6321463214':{steps:['36','2','14','36','2','4'],within:100,rank:10},
  '[4]646':    {charge:'147',steps:['6','4','6'],within:44,rank:9},
}
// How long ago the last direction may have been let go when the button comes.
const late=11
// Whoever is only walking about crouches, goes on and strikes without having made a
// motion. He has so many ticks from one step to the next, and from the last one to the
// button.
const brisk=16

// How a stick that faces the other way reads.
const seen=(stick,face)=>face<0?stick.map(([dir,n])=>[mirror(dir),n]):stick

// How many ticks ago the stick came to the end of a motion and left it, 0 if it is
// still there. Infinity if it has not made it at all. A direction that was left more
// than `fresh` ticks ago is part of something else, `strolling` tells that the feet
// have been free all the while, and `calm` how long ago the button before was pressed.
export function ended(motion,stick,face=1,fresh=Infinity,strolling=false,calm=Infinity){
  const rule=motions[motion],never=Infinity
  if(!rule)return never
  const list=seen(stick,face),end=list.length,within=Math.min(rule.within,fresh)
  // Ticks since the stick left each entry.
  const since=Array(end)
  for(let i=end-1,n=0;i>=0;i--){since[i]=n;n+=list[i][1]}
  if(rule.circle){
    const found=new Set(),last=list.findLastIndex(([dir])=>dir!==5)
    if(last<0||since[last]>late)return never
    // A jump away and a step later on are no turn: the hand has to keep going.
    for(let i=last;i>=0&&since[i]<=within;i--){
      found.add(list[i][0])
      if(i<last&&list[i][1]>brisk)break
    }
    return found.has(2)&&found.has(4)&&found.has(6)&&[7,8,9].some(dir=>found.has(dir))?since[last]:never
  }
  // Whoever is down again when he strikes means a low blow, unless the motion ends there.
  if(list.at(-1)?.[0]<4&&!/[1-3]/.test(rule.steps.at(-1)))return never
  let i=end,reached=0,left=0
  for(let n=rule.steps.length-1;n>=0;n--){
    const step=rule.steps[n],last=n===rule.steps.length-1
    do i--; while(i>=0&&!step.includes(list[i][0]))
    if(i<0||since[i]>(last?late:within)||strolling&&(last?since[i]+list[i][1]:since[i]-reached)>brisk)return never
    if(last)left=since[i]
    reached=since[i]+list[i][1]
  }
  if(!rule.charge)return rule.clean&&reached>calm?never:left
  // Between the charge and the way out there is time for a tick in the middle.
  for(i--;i>=0&&!rule.charge.includes(list[i][0]);i--);
  if(i<0||since[i]>within)return never
  let charged=0
  for(;i>=0&&rule.charge.includes(list[i][0]);i--)charged+=list[i][1]
  return charged>=hold?left:never
}
export const made=(...said)=>ended(...said)<Infinity

// Two taps in the same direction with nothing but the middle between them.
export function tapped(stick){
  const [first,pause,again]=stick.slice(-3)
  if(!again||again[1]!==1||again[0]!==first[0]||pause[0]!==5)return 0
  return first[0]===6&&first[1]+pause[1]<=16?1:first[0]===4&&first[1]+pause[1]<=16?-1:0
}

// The way a motion is made, as [direction, ticks]. The button goes down with the
// last one. `beat` is how long a hand stays on each direction.
const paths={
  '236':[2,3,6],'214':[2,1,4],'623':[6,2,3],'421':[4,2,1],
  '41236':[4,1,2,3,6],'63214':[6,3,2,1,4],'22':[2,5,2],
  '360':[6,3,2,1,4,7],
  '236236':[2,3,6,2,3,6],'214214':[2,1,4,2,1,4],
  '6321463214':[6,3,2,1,4,6,3,2,1,4],
}
export function path(motion,beat=2){
  if(motion==='[4]6')return [[4,hold+2],[6,beat]]
  if(motion==='[2]8')return [[2,hold+2],[8,1]]
  if(motion==='[4]646')return [[4,hold+2],[6,beat],[4,beat],[6,beat]]
  const steps=paths[motion]
  return steps?steps.map(dir=>[dir,beat]):motion?[[Number(motion),1]]:[[5,1]]
}

// For the eyes: the arrows of a motion. A charge is held.
const arrows=['','↙','↓','↘','←','·','→','↖','↑','↗']
export const signs=(motion,face=1)=>{
  if(motion==='360')return [{sign:'↻',turn:true}]
  if(motion==='22')return [{sign:'↓'},{sign:'↓'}]
  const out=[]
  for(let i=0;i<motion.length;i++){
    const charge=motion[i]==='[',dir=Number(motion[charge?++i:i])
    if(charge)i++
    out.push({sign:arrows[face<0?mirror(dir):dir],...charge&&{charge}})
  }
  return out
}
