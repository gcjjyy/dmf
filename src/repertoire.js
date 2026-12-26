// What the moves of somebody's own are good for against a particular opponent. The
// CPU asks this file, and this file asks the rules: every move is tried out in
// scratch matches against people who do one simple thing, from more than one
// distance. Nothing is written down about any single move, so a new one is
// understood the first time somebody has it.
//
// Trying takes time, some ten thousand ticks for a whole kit. So a book lists the
// trials and is read page by page, a few with every tick from the announcement of
// a round on. Every pair of fighters is tried once and remembered. A reader still
// only knows the pages he has come to, or a match would depend on those that were
// played before it.
import {bits,createMatch,stepMatch} from './combat.js'
import {clips,gauge,hop,rest,traits} from './arsenal.js'
import {maskOfWay,mirror,motions,numpad,path,remember} from './commands.js'
import {drum,meant,movesOf,own,skillOf,ticksTo} from './kits.js'
import {gapOf,span} from './contact.js'
import {dataOf} from './shots.js'

const {left,right,up,down}=bits
export const neutral=new Set(['idle','walk','squat','guard'])
export const floored=new Set(['air','down','rise'])

// ---------------------------------------------------------------------- hands
// The ticks a charge is held before it counts, and a little more.
export const charging=skill=>motions[skill.command]?.charge||''
export const patience=path('[4]6')[0][1]
// How long the stick has been held where a charge wants it, up to now or up to a
// moment ago.
export function charged(f,skill){
  const ways=charging(skill),{stick,face}=f
  let i=stick.length-1,held=0
  if(i>0&&stick[i][0]===5&&stick[i][1]<4)i--
  for(;i>=0&&ways.includes(face<0?mirror(stick[i][0]):stick[i][0]);i--)held+=stick[i][1]
  return held
}
// What a hand does to get a move: one mask per tick, `beat` ticks on each
// direction, the button with the last of them and `hold` ticks long. `rest` is
// what is left to do of a charge, `last` the mask the stick is held at.
export function strokes(skill,face,{force=1,beat=2,hold=3,rest=patience,last=0}={}){
  const key=skill.keys[Math.min(force,skill.keys.length-1)],rows=[]
  const add=(dir,n)=>{for(let i=0;i<n;i++)rows.push(maskOfWay(dir,face))}
  // Drums on the light one. The last press that counts says how strong it gets.
  if(skill.command==='mash')return Array.from({length:drum.count+4},(_,n)=>[n<drum.count-1?skill.keys[0]:key,0].flatMap(mask=>Array(beat).fill(mask))).flat()
  if(skill.command==='dash'){for(const [dir,n] of [[6,2],[5,2],[6,1],[5,2]])add(dir,n)}
  else path(skill.command,beat).forEach(([dir,n],i,steps)=>{
    // Nobody gets from one side to the other without passing the middle.
    const was=i&&steps[i-1][0]%3
    if(was!==2&&dir%3!==2&&i&&was!==dir%3)add(5,2)
    // A charge is held behind a low guard. A full one may just have been let go, and to
    // take it up again would be to start from nothing.
    if(!i&&charging(skill))add(1,rest)
    else add(dir,n)
  })
  const end=skill.command==='dash'?0:rows.pop()
  for(let i=0;i<hold;i++)rows.push(end|key)
  if((last&3)+(rows[0]&3)===3&&last&3&&rows[0]&3)rows.unshift(0,0)
  // Whoever is on his knees comes up first, or the first tap does not count.
  else if(motions[skill.command]?.clean&&last&down)rows.unshift(0)
  return rows
}
// Which move of his own the last press of these would mean, coming after what the
// stick has been doing. A way that was walked before may be part of a motion.
export function reads(f,rows,possible=()=>true){
  const at=rows.findIndex(mask=>mask&~(left|right|up|down))
  if(at<0)return ''
  const later=n=>Math.min(99,n+at),[button,often,ago,before]=f.drum
  const hand={...f,turned:later(f.turned),past:later(f.past),wait:neutral.has(f.move)?later(f.wait):f.wait,drum:[button,often,later(ago),before]}
  for(let i=0;i<=at;i++)hand.stick=remember(hand.stick,numpad(rows[i]))
  hand.hold=rows[at]
  return meant(hand,rows[at]&~(left|right|up|down)).find(possible)||''
}
// The tick on which the button goes down.
export const lengthOf=(skill,beat=2)=>skill.command==='mash'?(drum.count-1)*2*beat:strokes(skill,1,{beat,hold:1,rest:1}).length-1

// ----------------------------------------------------------------------- time
const flight=(lift,rise,fall)=>Math.ceil((rise+Math.sqrt(rise*rise+2*fall*Math.max(0,lift)))/fall)
// Ticks until a fighter can act again.
export function busy(f){
  if(f.leap)return hop.end-f.leap
  if(f.move==='rise')return rest.rise-f.frame+1
  if(f.move==='down')return rest.down-f.frame+rest.rise+2
  if(f.move==='air')return flight(f.lift,f.rise,.0046)+rest.down+rest.rise
  if(f.move==='held')return 70
  if(f.stun||neutral.has(f.move))return f.stun
  const skill=skillOf(f)
  if(!skill)return clips[f.move]?clips[f.move].frames-f.frame:99
  const frame=Math.floor(f.frame),ticks=(from,to)=>Math.max(0,ticksTo(skill,to)-ticksTo(skill,from))
  const jump=skill.leap.at(-1),fall=jump?.[3]??.0075
  if(f.lift>0||f.rise>0)return flight(f.lift,f.rise,fall)+(skill.land?ticks(Math.max(skill.land,frame),skill.frames):0)
  if(jump&&frame<jump[0])return ticks(frame,jump[0])+flight(0,jump[1],fall)+(skill.land?ticks(skill.land,skill.frames):0)
  return ticks(frame,skill.frames)+1
}

// ---------------------------------------------------------------------- moves
// What sort of thing a move is, read from its data. It decides where the move is
// tried out and what it counts for before that has been done.
function sort(skill){
  const {hits,shots,then,travel,leap,safe}=skill
  if(skill.parry)return 'counter'
  if(skill.reflect||skill.swallow)return 'mirror'
  if(skill.grab)return 'grab'
  if(shots.length)return shots.every(x=>!x.vx&&!x.vy&&x.from!=='foe')?'trap':'shot'
  if(hits.length)return leap.some(([,rise])=>rise>.05)&&safe.length?'riser':travel.reduce((sum,[,,x])=>sum+x,0)>.6?'rush':'blow'
  if(then.length)return 'stance'
  return skill.warp.length?'warp':'boon'
}
// Reaches anybody, wherever he stands.
const everywhere=skill=>skill.shots.length>0||skill.warp.some(([,where])=>where!=='back')
// The first thing somebody can send across the stage.
const flying=id=>movesOf(id).find(skill=>!skill.air&&!skill.super&&sort(skill)==='shot')

// Somebody who does it may get past what flies at him.
const passes=skill=>!!(skill.reflect||skill.swallow||skill.vanish)||skill.leap.some(([,rise])=>rise>.03)||
  skill.safe.some(([,,what='all'])=>what==='all'||what==='shot')||skill.shots.some(shot=>shot.wall||shot.vx&&shot.clash!==false)

// Everybody's own moves the way the CPU thinks of them. A stance that does nothing
// by itself is one entry for each way it can go on, and a hand that is raised one
// for each strength, which may be waiting for different blows. `forces` are the
// strengths that make a difference, the usual one first, `tier` is the place in a
// string.
const lists=new Map()
export function usesOf(id){
  if(!lists.has(id))lists.set(id,movesOf(id).flatMap(skill=>{
    const kind=sort(skill),use={id:skill.id,name:'*'+skill.id,skill,kind,air:!!skill.air,passes:passes(skill),
      forces:skill.by&&skill.keys.length>1?[1,2,0]:[1],tier:skill.super?9:skill.kind==='normal'?skill.tier||3:8}
    if(kind==='counter')return use.forces.map((force,i)=>({...use,name:i?use.name+':'+force:use.name,forces:[force]}))
    return kind!=='stance'?[use]:skill.then.flatMap(({on},via)=>on==='jump'&&skill.then.length>1?[]:[{...use,name:use.name+'>'+via,via}])
  }))
  return lists.get(id)
}
// The sorts of moves somebody has, for whoever stands in front of him.
export const sortsOf=id=>[...new Set(usesOf(id).filter(use=>!use.skill.super).map(use=>use.kind))]

// --------------------------------------------------------------------- scenes
// What a button of one of the parts looks like.
export const keyOf=(on,skill,force=1)=>on==='punch'?[bits.jab,bits.cross,bits.hook][force]:on==='kick'?[bits.shin,bits.front,bits.high][force]:
  on==='jump'?up:on==='throw'?bits.throw:bits[on]||skill.keys[Math.min(force,skill.keys.length-1)]
export const open=(f,{from,to,need})=>f.frame>=from-1&&f.frame<=to&&
  (!need||need==='touch'&&f.touch||need==='hit'&&f.clean||need==='block'&&f.touch&&!f.clean||need==='tip'&&f.tipped)

// Plays a move to its end, as a function of (match, seat, tick). `route` says which
// part follows on which, `hand` is what strokes() wants to know.
export function player(use,force,route={},hand={rest:1}){
  const {skill}=use
  let rows=null,beat=0
  return (s,i,t)=>{
    const f=s.fighters[i]
    if(!t){rows=strokes(skill,f.face,{force,...hand});beat=0}
    if(t<rows.length)return rows[t]
    const now=skillOf(f)
    if(!now)return 0
    const k=now===own(f.id,skill.id,f.force)&&use.via!==undefined?use.via:route[now.id]
    const next=now.then[k]
    if(next&&open(f,next)&&(f.clean||!now.hits.length||next.need))
      return beat++%4<2?next.on==='again'?strokes(skill,f.face,{force,beat:1})[beat]||0:keyOf(next.on,now,force):0
    if(now.mash&&f.frame>=now.mash.from)return beat++%4<2?now.keys[Math.min(force,now.keys.length-1)]:0
    return now.steer?toward(s,i):0
  }
}
const toward=(s,i)=>s.fighters[1-i].x>s.fighters[i].x?right:left
const away=(s,i)=>toward(s,i)^3
const tap=(mask,t)=>t>=0&&t<3?mask:0

// People who do one thing. `t` counts from the tick on which the button of the
// move goes down.
const people={
  calm:()=>0,
  still:s=>Math.abs(s.fighters[0].x-s.fighters[1].x)>1.9?toward(s,1):0,
  stand:s=>away(s,1),
  crouch:s=>away(s,1)|down,
  squat:()=>down,
  high:(s,t)=>tap(bits.cross,t),
  mid:(s,t)=>tap(bits.front,t),
  under:(s,t)=>tap(down|bits.jab,t),
  low:(s,t)=>tap(down|bits.front,t),
  throw:(s,t)=>tap(bits.throw,t),
  jump:(s,t)=>t<0?0:t<5?up|toward(s,1):s.fighters[1].leap>22&&s.fighters[1].leap<26?bits.front:0,
  back:(s,t)=>[-6,-5,-4,0,1].includes(t)?away(s,1):0,
  // The first thing he has that flies.
  shot:(s,t)=>{
    const f=s.fighters[1],skill=flying(f.id)
    return skill&&strokes(skill,f.face,{rest:1})[t+8]||0
  },
}
// When they begin. Somebody who strikes may be a little ahead or a little late.
const starts={high:[-7,3],mid:[-9,2],under:[-5,3],low:[-7,3],throw:[-2],jump:[-14,-3]}
const early={back:6,shot:8}
const contact=new Set(['hit','ko','block','just','grab'])

// One scene, from the first tick of the motion until something meets somebody or
// nothing can any more. `whole` goes on until one of them is free again. All that
// plays scenes gives way after every tick, so that it can be spread over a match.
function* scene(a,b,use,force,{gap,who='calm',when=0,route,whole=false,limit=170}){
  const s=createMatch(a,b),[me,foe]=s.fighters,{skill}=use,hand=player(use,force,route)
  s.phase='fight'
  me.x=-gap/2;foe.x=gap/2
  // Not at full health, so that a move that heals shows it.
  me.hp=60
  if(skill.super)me.gauge=gauge.full
  const held=charging(skill)?1:0
  if(held)me.stick=[[held,patience]]
  const button=lengthOf(skill),wait=Math.max(0,(early[who]||0)-button-when)
  const r={s,met:0,what:'',taken:0,open:0}
  // Something of mine that is still on its way, or has not opened its eyes yet.
  const pending=e=>!e.seat&&(e.vx||e.age<dataOf(e).wait+8)
  let spent=0,begun=false,serial=0
  for(let t=0;t<limit;t++){
    if(t)yield
    // Nobody has to look at a super move here.
    s.flash=null
    stepMatch(s,[t<wait?maskOfWay(held,1):hand(s,0,t-wait),people[who](s,t-wait-button-when)])
    begun||=me.move==='special'
    if(me.serial!==serial){serial=me.serial;spent=0}
    if(!spent&&begun&&(me.move!=='special'||me.frame>skillOf(me).over+1))spent=t
    for(const e of s.fx)if(e.tick===s.tick&&contact.has(e.type)){
      if(e.attacker)r.taken+=e.amount||13
      else if(!r.met){r.met=Math.max(1,t-wait-button);r.what=e.type==='ko'||e.type==='grab'?'hit':e.type==='just'?'block':e.type}
    }
    if(!whole&&(r.met||r.taken))break
    if(s.stop||t<wait+button+3||s.shots.some(pending))continue
    if(spent&&!r.open&&!me.lift&&(me.move!=='special'||!skillOf(me).then.length)){
      r.open=Math.max(1,busy(me))
      if(!whole)break
    }
    if(neutral.has(me.move)&&!me.stun||r.met&&!busy(foe)&&foe.move!=='held')break
  }
  return r
}

// What somebody can do to a fighter who is not free for that many ticks, in points
// of damage, and how likely it is that he does.
const revenge=(ticks,gap)=>gap<1.3?ticks<6?1:ticks<11?8:ticks<20?14:19:gap<1.85?ticks<12?0:ticks<22?7:12:ticks<32?0:8
const apart=s=>Math.abs(s.fighters[0].x-s.fighters[1].x)
// What is left of a move that has been played to its end: what it took, and who may
// go on first from where.
function balance({s}){
  const [me,foe]=s.fighters,gap=apart(s),lead=busy(foe)-busy(me)
  return {loss:100-foe.hp,worth:100-foe.hp+(lead<=0?-revenge(-lead,gap):floored.has(foe.move)?4:gap<1.7?Math.min(4,lead*.4):0)}
}

// ----------------------------------------------------------------------- books
const blank=()=>({reach:0,full:0,from:0,to:0,soon:[],route:{},loss:0,dive:0,places:[],rows:[]})
// Two bodies that touch.
const nearest=(a,b)=>gapOf({id:a},{id:b})+.02
// From where to where a move meets somebody who just stands there, and how soon. What
// meets him with the bodies touching does so still nearer, over his feet or below him in
// the air: that is `from` 0.
function* reachOf(a,b,use,force,note){
  const {skill,kind}=use,near=nearest(a,b)
  if(use.air||kind==='boon'||kind==='mirror'&&!skill.hits.length)return
  if(kind==='counter'){Object.assign(note,{from:0,to:1.8,soon:[[near,8]]});return}
  const at=function*(gap){
    const r=yield* scene(a,b,use,force,{gap})
    if(r.met)note.soon.push([gap,r.met])
    return r.met>0
  }
  if(everywhere(skill)){
    const met=[]
    for(const gap of landings(skill,near))if(yield* at(gap))met.push(gap)
    if(met.length){note.from=met[0]>near?met[0]:0;note.to=met.at(-1)}
  }else{
    const parts=[skill,use.via!==undefined&&own(a,skill.then[use.via].go,force)].filter(Boolean)
    const far=near+.1+parts.reduce((sum,part)=>sum+span({id:a,move:'special',skill:part.id,force},{id:b}),0)
    let lo=0,hi=far
    if(yield* at(near))lo=near
    else for(let k=1;k<5&&!lo;k++)if(yield* at(near+(far-near)*k/5))lo=near+(far-near)*k/5
    if(lo){
      note.from=lo>near?lo:0
      while(hi-lo>.07){const mid=(lo+hi)/2;if(yield* at(mid))lo=mid;else hi=mid}
      note.to=lo
    }
  }
  note.soon.sort((x,y)=>x[0]-y[0])
}
// Where it is worth looking whether a shot arrives. What flies straight is there
// sooner or later, everything else comes down or stays somewhere.
function landings({shots},near){
  const [shot]=shots
  if(!shot||shot.from==='foe'||shot.vx*shot.life>4&&!shot.ay)return [near,2.4,5.2]
  if(shot.vx||shot.ay)return [near,1.4,1.9,2.4,3,3.8,5.2]
  return [near,shot.x-shot.size[0]/2,shot.x,shot.x+shot.size[0]/2+.1].filter((x,i)=>!i||x>near)
}
// Which part to go on with once a blow has landed, and what all of it takes.
function* routeOf(a,b,use,force,note){
  if(!note.to)return
  let now=use.via===undefined&&use.skill
  const whole=function*(route){
    const r=yield* scene(a,b,use,force,{gap:Math.min(note.to,Math.max(note.from,nearest(a,b))+.1),route,whole:true,limit:330})
    return balance(r).loss
  }
  note.loss=yield* whole({})
  for(let depth=0;now&&depth<3;depth++){
    let better=null
    for(const [k,next] of now.then.entries()){
      if(next.on==='jump'||next.go===now.id)continue
      const route={...note.route,[now.id]:k},loss=yield* whole(route)
      if(loss>(better||note).loss)better={loss,route,next}
    }
    if(better)Object.assign(note,{loss:better.loss,route:better.route})
    now=better&&own(a,better.next.go,force)
  }
}
// One line of the table: what it earns against somebody who does one thing, from
// one distance.
const strikers=new Set(['high','mid','under','low','throw'])
function* lineOf(a,b,use,force,note,place,who){
  const gap=note.places[place],row=note.rows[place],{skill}=use,list=starts[who]||[0]
  // Whoever stands too far away to strike is as good as somebody who walks up.
  if(gap>1.9&&strikers.has(who)){row[who]=row.still;return}
  // A counter has to be seen to its end, it only strikes when it was struck.
  const whole=who==='still'||who==='stand'||who==='crouch'&&row.block===undefined||use.kind==='counter'
  let sum=0
  for(const when of list){
    const r=yield* scene(a,b,use,force,{gap,who,when,route:note.route,whole,limit:whole?330:170})
    if(whole&&r.met)row[r.what]??=balance(r).worth
    sum+=earned(r,row,note)
  }
  row[who]=sum/list.length-(skill.super?8:0)
}
function earned(r,row,note){
  const [me,foe]=r.s.fighters,lost=60-me.hp
  return -lost-(r.taken?5+(me.move==='held'?13:0):0)+
    (r.what==='hit'?row.hit??Math.max(note.loss,100-foe.hp)+2:r.what==='block'?row.block??0:
      r.taken?0:(r.s.shots.length?1.5:0)-revenge(r.open,apart(r.s))*.8)
}
// Somebody comes down with a kick, and the move begins at the best moment.
function* diveOf(a,b,use,force,note){
  const gap=hop.speed*traits[b].leap*(hop.last-hop.first+2)/60+.3
  note.dive=-99
  for(const when of [-14,-22,-29]){
    // What only works in the air has not been seen to its end yet.
    const r=yield* scene(a,b,use,force,{gap,who:'jump',when,route:note.route,whole:!note.loss,limit:note.loss?170:240})
    note.dive=Math.max(note.dive,earned(r,{},note))
  }
}
function placesOf(use,note,near){
  const {to}=note,from=Math.max(note.from,near),far=use.kind==='mirror'?[4]:[]
  if(!to)return use.kind==='boon'||use.kind==='mirror'?[1.4,4]:use.kind==='warp'?[1.4,3]:[]
  if(to-from>2&&everywhere(use.skill))return [near+.28,1.85,3,4.8].filter(x=>x>from-.1&&x<to+.6)
  return [...to-from<.3?[(from+to)/2]:to-from<1?[from+.12,to-.07]:[from+.12,(from+to)/2,to-.07],...far]
}
const library=new Map()
const order=['still','stand','crouch','squat','jump','high','low','mid','under','throw','back','shot']
function write(a,b){
  const uses=usesOf(a),notes=new Map(uses.map(use=>[use.name,[blank(),blank(),blank()]])),list=[],near=nearest(a,b)
  // `reach` and `full` are the pages after which the note can be used.
  const page=(use,what,run,force=use.forces[0])=>{
    const note=notes.get(use.name)[force]
    list.push({ticks:0,done:false,work:null,run:()=>run(use,force,note)})
    note[what]=list.length
  }
  const reach=(...args)=>reachOf(a,b,...args)
  for(const use of uses)page(use,'reach',reach)
  for(const use of uses)if(!use.air){
    page(use,'full',(...args)=>routeOf(a,b,...args))
    page(use,'full',(...args)=>diveOf(a,b,...args))
  }
  for(const use of uses)if(!use.air){
    page(use,'full',function*(use,force,note){note.places=placesOf(use,note,near);note.rows=note.places.map(()=>({}))})
    for(let k=0;k<4;k++)for(const who of order)if(who!=='shot'||flying(b))
      page(use,'full',function*(use,force,note){if(k<note.places.length)yield* lineOf(a,b,use,force,note,k,who)})
  }
  for(const use of uses)for(const force of use.forces.slice(1))page(use,'reach',reach,force)
  return {uses,notes,list}
}
export function book(a,b){
  const key=a+'/'+b
  if(!library.has(key))library.set(key,write(a,b))
  return library.get(key)
}
// Somebody who reads a book: the page he has come to and the time he has left. He
// gets `ticks` more of it. What nobody has tried out yet is tried out now, and the
// others need as long for it as the first one did.
export const reader=()=>({page:0,time:0})
export function read({list},who,ticks){
  who.time+=ticks
  while(who.page<list.length){
    const entry=list[who.page]
    if(!entry.done){
      entry.work||=entry.run()
      while(!entry.done&&entry.ticks<=who.time)if(entry.work.next().done){entry.done=true;entry.work=null}else entry.ticks++
    }
    if(!entry.done||entry.ticks>who.time)return who.page
    who.time-=entry.ticks
    who.page++
  }
  who.time=0
  return who.page
}
// What a reader knows about a move: where it reaches, and once he has come far
// enough, what it is worth.
export function known({notes},page,use,force=use.forces[0]){
  const note=notes.get(use.name)[force]
  return page>=note.reach?note:null
}
export const tried=({notes},page,use)=>{
  const note=notes.get(use.name)[use.forces[0]]
  return page>=note.full?note:null
}
// Ticks from the button to the contact at that distance.
export function soon({soon:list},gap){
  if(!list.length)return 20
  const k=list.findIndex(([x])=>x>=gap)
  if(k<1)return list.at(k)[1]
  const [x,s]=list[k-1],[y,t]=list[k]
  return Math.round(s+(t-s)*(gap-x)/(y-x))
}
// What it earns against that habit from that distance. A move that never met
// anybody on the floor has no rows.
export function promise({places,rows},gap,who){
  if(!rows.length)return -9
  const k=places.findIndex(x=>x>=gap),row=rows.at(k),value=row[who]??row.still
  if(k<1)return value
  const last=rows[k-1][who]??rows[k-1].still
  return last+(value-last)*(gap-places[k-1])/(places[k]-places[k-1])
}
