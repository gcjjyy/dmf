// What each of the twelve can do alone: their own blows, special moves and the
// super move. One file per fighter in kits/ says what a move does and how the
// body moves, this one puts them into the form the match reads.
//
// A move of their own. Frames are those of its clip, 60 a second, distances are
// metres, and x points the way the fighter looks. Everything but `id` may be
// left out.
//
// id        unique within the fighter
// name      as it stands on the screen, `text` one sentence about it
// kind      'normal' a blow with a direction, 'special', or 'super'. After a normal
//           with `cancel` false no special move follows
// command   the motion, see commands.js, or a direction that is held: '6', '4',
//           '3', '1', '2'. 'dash' during a dash, 'mash' a button hit again and
//           again. None for the parts of another move.
// buttons   'punch', 'kick' or a single one of the six
// part      the move with a command this one belongs to, for what only follows on
//           something else. With `cue` its name comes on the screen as well
// air       true for what can only be done in the air
// frames    how long it takes
// clip      tracks for motion.js, `start` and `end` the bearings around them. Or a
//           function that gets {track, from, to, frames} and returns t => pose
// pace      [[frame, rate], ...] up to that frame the clip runs at that rate
// hits      blows, see below
// travel    [[from, to, metres], ...] on the floor, eased at both ends
// leap      [[at, up, forward, fall], ...] metres per tick: leaves the floor or,
//           in the air, takes another way. `fall` is how quickly it comes down.
// hang      [from, to] these frames repeat until the floor is there
// land      the frame that goes on when it is
// shots     what flies, rolls or waits on the stage, see shots.js
// grab      {from,to,reach,go,air,high} hands that close on somebody who stands, or
//           on somebody in the air, `high` metres further up
// carry     {path:[[frame, x, y, pitch], ...], turn, style} how the body that is
//           held moves, x in lengths of the two bodies, `turn` the frame in which
//           the fighter looks the other way
// parry     {from,to,levels,go} blows that are answered with another part
// then      [{on,from,to,need,go}, ...] what a button makes of it. `need` is
//           'touch', 'hit', 'block' or 'tip', `go` a part or a common move
// hold      {at,max,gain,need,go} the button keeps the pose of that frame. Each
//           tick adds `gain` to the damage, `need` ticks lead to another part, and
//           one with a `gain` of its own counts them, too
// mash      {from,to,back,max} pressed again between `from` and `to` it goes back
//           from there to `back`
// safe      [[from, to, against], ...] 'all', 'strike', 'air', 'shot' or 'throw'
// armor     [from, to] blows of the six buttons do not stop it
// duck      [from, to] high blows pass above
// reflect   {from,to,box,speed} sends a shot back, that much quicker, `swallow`
//           {from,to,box,gauge} takes it off the stage
// drive     {from,to,box,skill,k} what the move `skill` has left on the stage becomes
//           the entry `k` of its shots and leaves the way the fighter looks
// steer     [from, to, metres per second] left and right still move it
// warp      [[at, where, metres], ...] 'behind', 'front' or 'back' of the other one
// quiet     true: his warps and landings leave no dust, no light and no sound
// vanish    [from, to] nowhere to be seen and out of reach
// through   [from, to] slips past whoever stands in the way. Otherwise a rush ends at
//           the body in front of it
// gain      [[at, {hp,gauge}], ...]
// tier      for a normal: where it stands in a string
// by        [light, medium, heavy] what the strength of the button changes
//
// A blow. `limb` is measured on the figure itself, `box` [near, far, low, high]
// is for everything that is more than a limb. `grow` makes a limb thicker than it
// is drawn.
//
// at, to    first and last frame
// damage, level, stun, block, push, shove, fell, power, spot   as in arsenal.js.
//           A `push` below zero draws him nearer
// stop      ticks both stand still
// spare     true leaves the last point of health for a blow that comes later
// floor     true for what only strikes somebody whose feet are on the floor
// tip       {beyond,damage,fell} for the end of a long limb
// go        the part that follows on a clean hit. Together with `carry` it keeps
//           hold of the body
// held      a blow to somebody who is being held. The last one has `fell` and lets
//           go of him, `y` is the height of the spark, `side` -1 throws him behind
import {bits,ended,motions,numpad,mirror} from './commands.js'
import {bearing,track} from './motion.js'
import {punches,kicks} from './arsenal.js'
import {kits as all} from './kits/index.js'

const blow={level:'mid',damage:0,stun:26,block:20,push:.020,shove:.052,power:1,spot:'body',fell:null}
const classes={punch:punches.map(name=>bits[name]),kick:kicks.map(name=>bits[name])}
const bitsOf=buttons=>classes[buttons]||[bits[buttons]]
const list=x=>x||[]

const clips=new Map()
let tags=0
// Strengths share a clip unless one of them brings its own.
function animate({clip,frames,start,end,air},id){
  if(!clips.has(clip))clips.set(clip,new Map())
  const known=clips.get(clip),key=[id,frames].join()
  if(!known.has(key)){
    const from=bearing(id,start||(air?'air':'stand')),to=bearing(id,end||(air?'stand':start==='crouch'?'crouch':'stand'))
    known.set(key,typeof clip==='function'?clip({track:tracks=>track(frames,tracks,from,to),from,to,frames}):track(frames,clip,from,to))
  }
  return known.get(key)
}

function settle(move,force,kit){
  const own={frames:40,kind:'special',...move,...list(move.by)[force],force,fighter:kit.id}
  const mother=own.part&&kit.moves.find(m=>m.id===own.part)
  if(mother)own.kind=mother.kind||'special'
  own.super=own.kind==='super'
  own.keys=own.command===undefined?[]:bitsOf(own.buttons)
  own.hits=list(own.hits).map((hit,i,hits)=>({...blow,power:i===hits.length-1?2:1,to:hit.at+3,...hit,index:i,
    ...hit.tip&&{tip:{damage:hit.damage||0,fell:hit.fell||null,...hit.tip}}}))
  own.shots=list(own.shots).map((shot,i)=>({...blow,x:.6,y:1.1,vx:0,vy:0,ay:0,size:[.3,.3],life:90,wait:0,hits:1,every:9,limit:1,power:1,bite:8,...shot,index:i}))
  for(const key of ['travel','leap','safe','warp','then','gain','pace'])own[key]=list(own[key])
  own.pose=own.clip?animate(own,kit.id):null
  // For whoever keeps what he has measured about a move.
  own.tag=++tags
  // From here on the button has nothing left to say.
  own.over=Math.max(0,...own.hits.map(h=>h.to),...own.shots.filter(s=>!s.later).map(s=>s.at),own.grab?.to||0)
  return Object.freeze(own)
}

export const kits=[null]
const tables=[null], shown=[[]], read=[[]]
export const own=(id,skill,force=1)=>tables[id]?.[skill]?.[force]
// What a fighter is doing right now, if it is a move of his own.
export const skillOf=f=>f.move==='special'?tables[f.id][f.skill]?.[f.force]:null

// Everything with a command, the way the lists on the screen show it, and the way
// a press is read: what takes the longer motion first.
const rank=({command})=>motions[command]?.rank??(command==='dash'?3:command==='mash'?3.5:command?2:1)
// The twelve learn their moves here. A test may teach one of them something else for
// a while, to try what nobody can do yet.
export function teach(kit){
  const {id,moves}=kit
  kits[id]=kit
  tables[id]=Object.fromEntries(moves.map(move=>[move.id,[0,1,2].map(force=>settle(move,force,kit))]))
  shown[id]=moves.filter(m=>m.command!==undefined).map(m=>own(id,m.id))
  read[id]=shown[id].map(m=>[m,rank(m)]).sort((a,b)=>b[1]-a[1])
}
for(const kit of all)teach(kit)
export const movesOf=id=>shown[id]
export const finisher=id=>shown[id].find(m=>m.super)

// Mashing means this many presses, none further from the last than this.
export const drum={count:4,pause:13}
// `wait` counts something else in these, see combat.js.
const still=new Set(['guard','jump'])
// How long ago the stick, or the hand, was through with what this move asks for, and
// Infinity if it has not done it. A direction that is held, or a button by itself, is
// less than any motion.
const held=99
function said(f,skill){
  const {command}=skill,now=yes=>yes?held:Infinity
  // The way of one move is no part of the next, or two shots in a row would call
  // the super move. Only what has touched may go on into it that way.
  const fresh=f.past<99&&!(skill.super&&f.move==='special'&&f.touch)?f.past:Infinity
  // Behind something he did or took the stick may have been ready for a while.
  const strolling=f.wait>3&&!still.has(f.move)&&!skillOf(f)?.hold
  // The button before this one, or the last move of his own.
  const calm=f.drum[2]+f.drum[3]<99?f.drum[2]+f.drum[3]:Infinity
  // The other one may have passed him while his hand was moving. For as long as nobody
  // could have noticed, a motion counts for the old side first and then for the new one.
  const ago=face=>ended(command,f.stick,face,fresh,strolling,calm)
  if(motions[command])return f.turned<14?Math.min(ago(-f.face),ago(f.face)+.5):ago(f.face)
  if(command==='dash')return now(f.move==='dash')
  if(command==='mash')return now(f.drum[1]>=drum.count&&skill.keys.includes(f.drum[0]))
  if(!command)return now(!skill.air&&!(f.hold&(bits.down|bits.up)))
  const way=numpad(f.hold),dir=f.face<0?mirror(way):way
  return now(skill.air&&command==='2'?dir<4:dir===Number(command))
}
export const asked=(f,skill)=>said(f,skill)<Infinity
// The moves of his own a press may mean, the likeliest first. `quick` leaves out what
// takes no motion.
export function meant(f,pressed,quick=false){
  const found=[]
  for(const [skill] of read[f.id]){
    const ago=skill.keys.some(bit=>pressed&bit)?said(f,skill):Infinity
    if(ago<(quick?held:Infinity))found.push([ago,skill.id])
  }
  return found.sort((a,b)=>a[0]-b[0]).map(([,id])=>id)
}
// Light, medium or heavy: the button of the move's own kind that was pressed.
export function strength(skill,pressed){
  if(skill.keys.length<3)return 1
  return Math.max(0,skill.keys.findIndex(bit=>pressed&bit))
}

// How quickly the clip runs at a frame, and how many ticks lie before one.
export const rate=(skill,frame)=>skill.pace.find(([to])=>frame<to)?.[1]??1
const times=new Map()
export function ticksTo(skill,at){
  const key=skill.tag+'/'+at
  if(!times.has(key)){
    let ticks=0
    for(let frame=1;frame<at&&ticks<600;ticks++)frame+=rate(skill,frame)
    times.set(key,ticks)
  }
  return times.get(key)
}
