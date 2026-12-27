// Does the match hold what the twelve kits promise? The numbers of a move are quickly
// written and hard to judge by reading, so this plays every one of them: with each
// button, from both seats, against a body that stands, guards or is not there, in the
// middle and at the wall. It names the fighter and the move and goes on, so one run
// shows everything that is wrong.
//
//   node tests/kits.mjs            all twelve, in three processes side by side
//   node tests/kits.mjs 7          one fighter, with notes on what is not finished yet
//   node tests/kits.mjs 7 beep     only this move of his and what belongs to it
//
// Nothing here knows a particular move. What a kit may say is in src/kits.js, what a
// shot may say in src/shots.js.
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {Scene} from 'three'
import {bits,combatPose,stepMatch,wall} from '../src/combat.js'
import {buttons,clips,gauge,hop,kicks,punches,strikes} from '../src/arsenal.js'
import {maskOfWay,motions,path} from '../src/commands.js'
import {fixed,gapOf,struckIn} from '../src/contact.js'
import {fighter} from '../src/fighter.js'
import {kits,movesOf,own,rate,skillOf} from '../src/kits.js'
import {bearing,pose,track} from '../src/motion.js'
import {roster} from '../src/roster.js'
import {crowded,launch} from '../src/shots.js'
import {advance,alike,duel,events,flip,free,grounded,ids,perform,place,player,press,sane,shield} from './ring.mjs'

const {up:U,down:D}=bits
const args=process.argv.slice(2),chosen=args.map(Number).filter(id=>ids.includes(id)),only=args.filter(arg=>!Number(arg))

// Three processes, because the twelve take a while.
if(!chosen.length){
  const shares=[0,1,2].map(k=>ids.filter(id=>id%3===k)),file=fileURLToPath(import.meta.url)
  const ends=await Promise.all(shares.map(share=>new Promise(done=>{
    let said=''
    const child=spawn(process.execPath,[file,...share],{stdio:['ignore','pipe','pipe']})
    for(const stream of [child.stdout,child.stderr])stream.on('data',data=>{said+=data})
    child.on('close',(code,signal)=>{
      process.stdout.write(said)
      if(signal)console.error('Kits '+share.join(', ')+' stopped by '+signal)
      done(code)
    })
  })))
  process.exit(ends.every(code=>code===0)?0:1)
}

// ------------------------------------------------------------------- findings
let who=0
const faults=new Map(),notes=new Map()
const forceNames=['light','medium','heavy']
// The same words about several strengths of a move make one line.
function tell(book,move,text){
  const key=[who,move?.id||'',text].join('|')
  if(!book.has(key))book.set(key,{who,id:move?.id,text,forces:new Set()})
  if(move?.force!==undefined)book.get(key).forces.add(move.force)
}
const fault=(move,text)=>tell(faults,move,text),note=(move,text)=>tell(notes,move,text)
// Whatever fails or falls over is a fault of the move, and the next check goes on.
function attempt(move,what,play){
  try{return play()}catch(error){
    const at=error.code==='ERR_ASSERTION'?'':` (${error.stack.match(/[\w-]+\.m?js:\d+/)?.[0]})`
    fault(move,what+': '+error.message.split('\n')[0]+at)
    return null
  }
}
const lines=book=>[...book.values()].map(({who,id,text,forces})=>
  `${who} ${roster[who-1].name}${id?' '+id:''}${forces.size&&forces.size<3?' ('+[...forces].map(force=>forceNames[force]).join(', ')+')':''}: ${text}`)

// ------------------------------------------------------------------ the table
const blow=['damage','level','stun','block','push','shove','fell','power','spot','stop','spare']
const fields={
  move:['id','name','text','kind','command','buttons','part','cue','quiet','air','frames','clip','start','end','pace','hits','travel','leap','hang','land',
    'shots','grab','carry','parry','then','hold','mash','safe','armor','duck','reflect','swallow','drive','steer','warp','vanish','through','gain','tier','cancel','by'],
  hits:[...blow,'at','to','limb','box','grow','floor','tip','go','held','y','side'],
  shots:[...blow,'at','x','y','from','vx','vy','ay','ax','delay','size','wave','bounce','rest','wait','life','back','hits','every','limit',
    'clash','wall','bite','later','frail','pull'],
  then:['on','from','to','need','go'],hold:['at','max','gain','need','go'],mash:['from','to','back','max'],
  grab:['from','to','reach','go','air','high'],carry:['path','turn','style'],parry:['from','to','levels','go'],
  reflect:['from','to','box','speed'],swallow:['from','to','box','gauge'],drive:['from','to','box','skill','k'],
}
// What the strength of a button cannot change. All three may say the same, that keeps a
// field of a move from being handed on to its parts.
const fixedFields=['id','name','text','kind','command','buttons','part','air','tier','cancel','by']
const channels={hip:3,body:3,head:3,hipYaw:1,spin:1,flip:1,tilt:1,size:1}
// What a pose may leave out.
const loose=['spin','flip','tilt','size']
for(const side of ['left','right'])for(const part of ['Hand','Elbow','Foot','Knee','Toe'])channels[side+part]=3
const limbs=['leftHand','rightHand','leftFoot','rightFoot'],levels=['high','mid','low','over','none']
const directions=['6','4','3','1','2'],common=[...Object.keys(strikes),'jump','throw']
const taken=new Set([...Object.keys(strikes),'idle','walk','squat','guard','jump','throw','toss','dash','back','hurt','air','down','rise','held','ko','win','special'])
const korean=/[가-힣]/,number=Number.isFinite,whole=Number.isInteger
const range=row=>Array.isArray(row)&&row.length===2&&row.every(number)

function spelt(move,part,table,where){
  for(const key of Object.keys(table))if(!fields[part].includes(key))fault(move,`there is no field '${key}'${where}`)
}
// Everything of a move that names another one.
const edgesOf=skill=>[...skill.then.map(row=>({...row,by:'then'})),...skill.hits.filter(hit=>hit.go).map(({go})=>({go,by:'hit'})),
  ...['grab','parry','hold'].filter(by=>skill[by]?.go).map(by=>({go:skill[by].go,by}))]
const strengths=skill=>skill.keys.length>2||skill.part?[0,1,2]:[1]
const every=(id,list=kits[id].moves)=>list.flatMap(move=>[0,1,2].map(force=>own(id,move.id,force)))
// The moves whose feet are off the floor at some time: those that jump, those that are
// done up there, and what either of them goes on with.
function flying(id){
  const all=every(id),found=new Set(all.filter(skill=>skill.air||skill.leap.length).map(skill=>skill.id))
  for(let grown=-1;grown!==found.size;){
    grown=found.size
    for(const skill of all)if(found.has(skill.id))for(const {go} of edgesOf(skill))if(own(id,go))found.add(go)
  }
  return found
}

function table(kit){
  const {id,moves}=kit,seen=new Set(),names=new Set()
  if(id!==who)fault(null,'the kit says it is number '+id)
  if(!korean.test(kit.guard||''))fault(null,'the name of the guard is missing or not Korean')
  for(const move of moves){
    if(!/^[a-z][a-zA-Z0-9]*$/.test(move.id||''))fault(move,`'${move.id}' cannot be an id`)
    if(seen.has(move.id))fault(move,'there are two moves of this id')
    if(taken.has(move.id))fault(move,'this id belongs to something everybody does')
    seen.add(move.id)
    for(const [table,where] of [[move,''],...(move.by||[]).map((table,force)=>[table,' in the '+forceNames[force]+' one'])]){
      spelt(move,'move',table,where)
      for(const part of ['hits','shots','then'])for(const [k,row] of (table[part]||[]).entries())spelt(move,part,row,` in ${part} ${k+1}`+where)
      for(const part of ['hold','mash','grab','carry','parry','reflect','swallow','drive'])if(table[part])spelt(move,part,table[part],' in '+part+where)
    }
    for(const key of fixedFields)if(new Set([0,1,2].map(force=>JSON.stringify((move.by||[])[force]?.[key]))).size>1)
      fault(move,`the strength of the button cannot change '${key}'`)
    if((move.by||[]).length>3)fault(move,'there are only three strengths')
    if(move.command===undefined&&move.part===undefined)fault(move,'has neither a command nor a move it belongs to')
    if(move.command!==undefined&&move.part!==undefined)fault(move,'has a command and belongs to another move')
    if(move.part!==undefined&&moves.find(m=>m.id===move.part)?.command===undefined)fault(move,`belongs to '${move.part}', which is no move with a command`)
    if(!['normal','special','super',undefined].includes(move.kind))fault(move,`there is no kind '${move.kind}'`)
    if(move.command===undefined)continue
    // What the player reads.
    if(!move.name)fault(move,'has no name')
    else if(names.has(move.name))fault(move,`there are two moves called '${move.name}'`)
    names.add(move.name)
    if(!korean.test(move.text||''))fault(move,'its sentence is missing or not Korean')
    else if(!/[.!?]$/.test(move.text))fault(move,'its sentence does not end')
    // What the hand has to do.
    if(!motions[move.command]&&!directions.includes(move.command)&&!['dash','mash',''].includes(move.command))fault(move,`there is no command '${move.command}'`)
    if(!['punch','kick',...buttons].includes(move.buttons))fault(move,`there is no button '${move.buttons}'`)
    if(move.kind==='normal'&&move.tier!==undefined&&![1,2,3,4].includes(move.tier))fault(move,'the tier of a blow is 1 to 4, not '+move.tier)
    if(move.command===''&&move.air)fault(move,'a move in the air needs a direction or a motion')
  }
  // Two moves on the same button must not be asked for in the same way, or almost.
  // A thumb that leaves a low guard comes by ↓ and ↘ on its way to →.
  const shown=movesOf(id),easily=[['236','623'],['214','421'],['236','41236'],['214','63214'],['236','[4]6'],['41236','[4]6']]
  shown.forEach((a,k)=>{
    for(const b of shown.slice(k+1)){
      if(!!a.air!==!!b.air||!a.keys.some(key=>b.keys.includes(key)))continue
      if(a.command===b.command)fault(b,`the same command on the same button as ${a.id}`)
      else if(easily.some(pair=>pair.includes(a.command)&&pair.includes(b.command)))
        fault(b,`${b.command} is easily mistaken for the ${a.command} of ${a.id}, they must not share a button`)
    }
  })
  // Everything has to be reachable, and nothing may lead nowhere.
  const found=new Set(moves.filter(m=>m.command!==undefined).map(m=>m.id))
  for(let grown=-1;grown!==found.size;){
    grown=found.size
    for(const from of [...found])for(const force of [0,1,2])for(const {go} of edgesOf(own(id,from,force)))if(own(id,go))found.add(go)
  }
  for(const move of moves)if(!found.has(move.id))fault(move,'nothing leads to it')
  const supers=shown.filter(m=>m.super)
  if(supers.length>1)fault(supers[1],'there is more than one super move')
  if(shown.length<5)note(null,`only ${shown.length} ${shown.length===1?'move has a command':'moves have a command'}`+(supers.length?'':', none of them is a super move'))
  else if(!supers.length)fault(null,'there is no super move')
  if(!kit.guide)note(null,'there is no guide yet')
}

// The numbers of one strength of a move, against each other and against its length.
function numbers(skill){
  const {frames,hits,shots,carry}=skill,need=(fine,text)=>{if(!fine)fault(skill,text)}
  const inside=(from,to=from,least=1)=>number(from)&&number(to)&&from>=least&&from<=to&&to<=frames
  need(whole(frames)&&frames>=8&&frames<=400,`takes ${frames} frames`)
  need(skill.pose,'has no clip, the body would only stand there')
  // A key frame behind the end is never reached.
  const from=bearing(who,skill.start||(skill.air?'air':'stand')),written=[]
  if(typeof skill.clip==='function')skill.clip({track:rows=>{written.push(rows);return track(frames,rows,from)},from,to:from,frames})
  else if(skill.clip)written.push(skill.clip)
  for(const clip of written)for(const [channel,rows] of Object.entries(clip)){
    if(!channels[channel]){
      // Whoever writes a function may keep something of his own in a track.
      need(typeof skill.clip==='function',`the clip moves '${channel}', there is no such thing`)
      continue
    }
    need(rows.length&&rows.every(row=>row.length===channels[channel]+1&&row.every(number)),`${channel} of the clip needs rows of a frame and ${channels[channel]} numbers`)
    const back=rows.findIndex((row,k)=>k&&row[0]<=rows[k-1][0])
    need(back<0,back>0&&(rows[back][0]===rows[back-1][0]?`${channel} of the clip has two keys on frame ${rows[back][0]}`:`${channel} of the clip goes back from frame ${rows[back-1][0]} to ${rows[back][0]}`))
    need(rows[0][0]>=1,`${channel} of the clip has a key on frame ${rows[0][0]}`)
    // The whole body may go on turning behind the end, a limb would be cut off.
    if(rows.at(-1)[0]>frames)(channels[channel]===1&&channel!=='hipYaw'?note:fault)(skill,`${channel} of the clip has a key on frame ${rows.at(-1)[0]} of ${frames}`)
  }
  const strikesOf=(list,what)=>list.forEach((hit,k)=>{
    const name=`${what} ${k+1}`
    need(levels.includes(hit.level),`${name} has the level '${hit.level}'`)
    need([0,1,2].includes(hit.power),`${name} has the power ${hit.power}`)
    need(['head','body','leg','slam'].includes(hit.spot),`${name} strikes the spot '${hit.spot}'`)
    // What pushes the other way draws him nearer.
    need(['damage','stun','block','push','shove'].every(key=>number(hit[key])&&(hit[key]>=0||key==='push')),`${name} has a number that is none`)
    need(hit.fell===null||range(hit.fell),`fell of ${name} needs two numbers, up and away`)
  })
  strikesOf(hits,'hit');strikesOf(shots,'shot')
  hits.forEach((hit,k)=>{
    const name=`hit ${k+1}`
    // Before the first frame, while somebody is held, it strikes nobody and only shapes
    // the picture.
    need(inside(hit.at,hit.to)||carry&&hit.at<1&&hit.to<hits.find(hit=>hit.held)?.at,`${name} lasts from ${hit.at} to ${hit.to} of ${frames} frames`)
    need(!k||hit.at>hits[k-1].at,`${name} does not come after the one before it`)
    if(hit.held)need(skill.carry,`${name} is for somebody who is held, but there is no carry`)
    else need(hit.box?hit.box.length===4&&hit.box.every(number)&&hit.box[0]<hit.box[1]&&hit.box[2]<hit.box[3]:hit.limb&&[hit.limb].flat().every(limb=>limbs.includes(limb)),
      `${name} needs a limb or a box [near, far, low, high]`)
    if(hit.tip)need(number(hit.tip.beyond)&&number(hit.tip.damage),`the tip of ${name} needs beyond and damage`)
  })
  shots.forEach((shot,k)=>{
    const name=`shot ${k+1}`
    if(shot.later)need(every(who).some(m=>m.drive?.skill===skill.id&&m.drive.k===k),`${name} comes later, but no drive makes it`)
    else need(inside(shot.at),`${name} leaves on frame ${shot.at} of ${frames}`)
    need(range(shot.size)&&shot.size.every(x=>x>0),`${name} needs a size [width, height]`)
    need(['x','y','vx','vy','ay','wait','every'].every(key=>number(shot[key])),`${name} has a number that is none`)
    // Something that nothing can stop may be there only to be seen.
    need(shot.life>0&&shot.life<=900&&(shot.life>shot.wait||shot.clash===false),`${name} lives for ${shot.life} ticks and waits for ${shot.wait}`)
    need(shot.hits>=1&&shot.limit>=1,`${name} needs hits and a limit of at least 1`)
    need([undefined,'foe'].includes(shot.from),`${name} cannot come from '${shot.from}'`)
  })
  for(const {on,from,to,need:when,go} of skill.then){
    need(['punch','kick','jump','throw','again',...buttons].includes(on),`then cannot wait for '${on}'`)
    need(inside(from,to),`then waits for ${on} from ${from} to ${to} of ${frames} frames`)
    need([undefined,'touch','hit','block','tip'].includes(when),`then cannot need '${when}'`)
    if(when)need(hits.length||skill.reflect||skill.swallow,`then needs a ${when}, but nothing here strikes`)
    if(when==='tip')need(hits.some(hit=>hit.tip),'then needs a tip, but no hit has one')
  }
  for(const {go,by} of edgesOf(skill)){
    const next=own(who,go)
    need(next||common.includes(go)&&!strikes[go]?.air&&(by==='then'||strikes[go]),`${by} leads to '${go}', which does not exist`)
    need(!next?.super||skill.super,`${by} leads to ${go}, a super move for nothing`)
    if(by==='grab')need(next?.carry,`grab leads to ${go}, which has no carry for the body`)
  }
  const {grab,parry,hold,mash,hang,land,steer,drive,reflect,swallow}=skill
  if(grab)need(inside(grab.from,grab.to)&&grab.reach>0&&grab.go,`grab needs from, to, reach and go inside ${frames} frames`)
  if(carry){
    need(Array.isArray(carry.path)&&carry.path.length&&carry.path.every((row,k)=>row.length>=3&&row.every(number)&&(!k||row[0]>carry.path[k-1][0])),'carry needs a path of [frame, x, y, pitch]')
    need(hits.findLast(hit=>hit.held)?.fell,'the last blow to a body that is held needs fell, or nobody lets go of it')
    need(hits.filter(hit=>hit.held).slice(0,-1).every(hit=>!hit.fell),'only the last blow to a body that is held may have fell')
  }
  if(parry)need(inside(parry.from,parry.to)&&parry.go&&(parry.levels||[]).every(level=>levels.includes(level)),'parry needs from, to and go')
  if(hold){
    need(inside(hold.at,hold.at,2)&&hold.max>0&&hold.max<=240,`hold keeps frame ${hold.at} of ${frames} for up to ${hold.max} ticks`)
    need(!hold.go===!hold.need&&(!hold.need||hold.need<=hold.max),'hold needs both need and go, or neither, and need within max')
  }
  if(mash)need(inside(mash.from,mash.to)&&mash.back<=mash.from&&mash.back>=1&&mash.max>0,'mash needs back <= from <= to and a max')
  if(hang)need(inside(...hang)&&skill.land>hang[1],'hang needs two frames and a land behind them')
  if(land!==undefined){
    need(inside(land),`land goes on with frame ${land} of ${frames}`)
    need(flying(who).has(skill.id),'land is for what leaves the floor')
  }
  if(steer)need(steer.length===3&&inside(steer[0],steer[1])&&number(steer[2]),'steer needs [from, to, metres per second]')
  if(drive)need(inside(drive.from,drive.to)&&own(who,drive.skill)?.shots[drive.k]?.later,`drive needs from, to and a later shot ${drive.k} of ${drive.skill}`)
  for(const [name,turn] of Object.entries({reflect,swallow}))if(turn)need(inside(turn.from,turn.to),`${name} needs from and to`)
  for(const name of ['armor','duck','vanish','through'])if(skill[name])need(range(skill[name])&&inside(...skill[name]),`${name} needs two frames`)
  for(const [from,to,far] of skill.travel)need(inside(from,to)&&from<to&&number(far),`travel goes from ${from} to ${to} of ${frames} frames`)
  for(const [at,up,forward,fall=0] of skill.leap)need(inside(at)&&[up,forward,fall].every(number),`leap needs [at, up, forward, fall] inside ${frames} frames`)
  for(const [from,to,against='all'] of skill.safe){
    need(inside(from,to),`safe lasts from ${from} to ${to} of ${frames} frames`)
    need(['all','strike','air','shot','throw'].includes(against),`safe cannot be against '${against}'`)
  }
  for(const [at,where] of skill.warp)need(inside(at)&&['behind','front','back'].includes(where),`warp needs one of ${frames} frames and behind, front or back`)
  for(const [at,more] of skill.gain)need(inside(at)&&Object.keys(more).every(key=>['hp','gauge'].includes(key)&&number(more[key])),`gain needs one of ${frames} frames and hp or gauge`)
  skill.pace.forEach(([to,fast],k)=>need(to>1&&fast>0&&(!k||to>skill.pace[k-1][0]),'pace needs growing frames and rates above 0'))
  // A clip that runs quicker than its blows are out jumps over them.
  if(skill.pace.every(([,fast])=>fast>0)){
    const played=[]
    for(let frame=1;frame<frames&&played.length<2000;frame=fixed(frame+rate(skill,Math.floor(frame))))played.push(frame)
    for(const [name,window] of [...hits.map((hit,k)=>['hit '+(k+1),hit]),['grab',grab],['parry',parry],['reflect',reflect],['swallow',swallow],['drive',drive]])
      need(!window||window.at<1||played.some(frame=>frame>=(window.from??window.at)&&frame<window.to+1),`the pace jumps over ${name}`)
  }
}

// ------------------------------------------------------------------- the body
// The lowest point of the whole figure in a pose. The same skin that is drawn.
const scene=new Scene(),rig=fighter(scene,1),skin=scene.children.filter(o=>o.geometry?.attributes?.color)
const surfaces=new WeakMap()
function surface(geometry){
  if(!surfaces.has(geometry)){
    const {array}=geometry.attributes.position,seen=new Map()
    for(let i=0;i<array.length;i+=3)seen.set(array[i].toFixed(3)+array[i+1].toFixed(3)+array[i+2].toFixed(3),[array[i],array[i+1],array[i+2]])
    surfaces.set(geometry,[...seen.values()].flat())
  }
  return surfaces.get(geometry)
}
function lowest(p,id){
  rig(p,null,{character:id})
  let low=[Infinity,'']
  for(const mesh of skin){
    const {x,y,z,w}=mesh.quaternion,points=surface(mesh.geometry)
    const a=2*(x*y+w*z),b=1-2*(x*x+z*z),c=2*(y*z-w*x)
    for(let i=0;i<points.length;i+=3){
      const height=mesh.position.y+a*points[i]+b*points[i+1]+c*points[i+2]
      if(height<low[0])low=[height,mesh.name]
    }
  }
  return low
}
// So much of a sole may go into the mat before anybody sees it.
const mat=.03
const boots=['left','right'].map(side=>[side+'Foot',skin.find(mesh=>mesh.name===side+'Foot')])
function figure(skill){
  let floating=0,sunk=null,short=null
  for(let frame=1;frame<=skill.frames;frame++){
    const p=pose('special',frame,who,skill.pose)
    const odd=Object.keys(channels).find(key=>!(loose.includes(key)&&p[key]===undefined)&&![p[key]].flat().every(number))
    if(odd)return fault(skill,`${odd} is nowhere on frame ${frame}`)
    // Only the picture knows of it, the rules go on with the body everybody has. Who
    // wants to be gone for a moment may shrink to next to nothing.
    const {size=1}=p
    if(!(size>0&&size<=3))return fault(skill,`the body is ${size.toFixed(2)} times as large as it should be on frame ${frame}`)
    if(frame===skill.frames&&Math.abs(size-1)>.02)note(skill,`ends ${size.toFixed(2)} times as large as it goes on`)
    // Somebody who flies is looked at while he does.
    if(skill.air||skill.leap.some(([at])=>frame>=at)&&!(frame>=skill.land))continue
    const [low,name]=lowest(p,who)
    for(const [part,{position}] of boots){
      const miss=Math.hypot(...p[part].map((at,k)=>at-position.getComponent(k)))
      if(miss>.03&&!(miss<short?.miss))short={miss,part,frame}
    }
    if(low*size<-mat&&(!sunk||low*size<sunk.low))sunk={low:low*size,name,frame}
    if(low>.10)floating++
  }
  if(sunk)fault(skill,`${sunk.name} is ${Math.round(-sunk.low*100)} cm below the floor on frame ${sunk.frame}`)
  if(short)note(skill,`${short.part} is to go ${Math.round(short.miss*100)} cm further than the leg is long on frame ${short.frame}, and the hips drop for it`)
  if(floating>8)note(skill,`stands on nothing for ${floating} frames, without a leap`)
}

// ------------------------------------------------------------------- the match
const close=foe=>gapOf({id:who},{id:foe})+.06
const nobody=()=>0
// One move from its first tick until both can act again and nothing flies any more.
// It is asked for far away and put in its place as soon as it begins, so the steps of
// a motion change nothing. `other` is what the second seat does, `hand` the first one
// while the move lasts and for four seconds at most, `t` counts from its beginning.
//
// lead   how much sooner than the other one whoever struck may act again, null when
//        somebody fell. last: the contact it belongs to, `body` unless it was a shot
const deepest=new Map()
// A box close to the floor may pass under almost everybody who stands, and nobody notices
// while the two who are struck are the ones it is tried on. What strikes above the heads
// is for those who jump, and what comes out of a jump has its own height.
const aimed=new Set()
function aims(f){
  const skill=skillOf(f),k=skill.hits.findIndex(hit=>f.frame>=hit.at&&f.frame<hit.to+1),{box,held,level}=skill.hits[k]||{}
  if(!box||held||f.lift||box[2]>=1.2||aimed.has(skill.tag+k))return
  aimed.add(skill.tag+k)
  const [near,far]=box,places=Array.from({length:11},(_,i)=>near+(far-near)*i/10)
  const missed=ids.filter(id=>!places.some(x=>struckIn({id:who,x:0,face:1,lift:0},{id,x,face:-1,lift:0,move:'idle',frame:12},box,level)))
  if(missed.length>2)fault(skill,`hit ${k+1} never finds ${missed.join(', ')}, who stand`)
}
function play(skill,{gap,middle=0,other=nobody,hand=nobody,after=nobody,foe=1,rise,watch,full=0,limit=700}){
  const s=duel(who,foe,5),[me,you]=s.fighters
  you.gauge=full
  perform(s,0,skill.id,{force:skill.force,rise,other:s=>other(s,-1)})
  assert.equal(me.skill,skill.id,'does not begin')
  place(s,gap,middle)
  const out={s,me,you,hits:[],blocks:[],ticks:0,last:null,lead:null},busy=[0,0]
  let own=true,fell=false
  for(let calm=0;calm<4;out.ticks++){
    assert.ok(out.ticks<limit,`after ${limit} ticks it is not over: ${me.move} ${me.skill} on frame ${me.frame}, the other one ${you.move}, ${s.shots.length} shots`)
    own&&=me.move==='special'&&out.ticks<240
    const was=me.move,{force}=me,{made}=s,flying=s.shots.some(e=>e.seat===0)
    stepMatch(s,[own?hand(s,out.ticks):after(s,out.ticks),other(s,out.ticks)])
    sane(s,'')
    if(me.move==='special')aims(me)
    if(me.move==='special'&&me.lift){
      // In the air the lift of the body counts.
      const key=skillOf(me).tag+'/'+me.frame
      if(!deepest.has(key))deepest.set(key,lowest(combatPose(me),who))
      const [low,name]=deepest.get(key)
      if(low+me.lift<-mat)fault(skillOf(me),`${name} is below the floor in the air on frame ${Math.round(me.frame)}`)
    }
    for(const e of events(s)){
      if(e.attacker===0&&(e.type==='hit'||e.type==='ko'))out.hits.push(e)
      if(e.attacker===0&&(e.type==='block'||e.type==='just'))out.blocks.push(e)
      if(e.attacker===0&&/hit|ko|block|just/.test(e.type))
        out.last={skill:e.skill,force,guard:/block|just/.test(e.type),body:!flying&&made===s.made}
    }
    fell||=['air','down','held'].includes(you.move)
    for(const [k,f] of [me,you].entries())if(!free(f))busy[k]=out.ticks
    watch?.(s,was,out)
    calm=free(me)&&free(you)&&!s.shots.length&&!s.stop&&!s.flash?calm+1:0
  }
  out.taken=100-you.hp
  if(out.last&&!fell)out.lead=busy[1]-busy[0]
  return out
}
// Something of fighter 1 that flies.
const thrown=movesOf(1).map(m=>own(1,m.id)).find(m=>m.shots.length&&!m.super)
// How the other one may come to be struck, the plainest way first: he stands there,
// close by or further away, he strikes into it, he is in the air, he sends a shot.
function* meetings(skill){
  const near=close(1),rises=skill.air?[8,14,20,26,32]:[undefined]
  const far=skill.hits.some(hit=>hit.tip)?[1.2,1.4,1.8,2,2.2,2.6,2.9]:[]
  for(const gap of [near,near+.35,1.6,2.4,3.4,...far])for(const rise of rises)yield {gap,rise}
  for(const id of ['jab','front','toe','high'])for(const late of [1,4,8,12,16,22])
    yield {gap:near+.15,rise:rises[0],other:(s,t)=>t===late?press[id]:0,wants:'an answer'}
  for(const late of [1,4,8,14,20])for(const gap of [near,1.6])for(const rise of rises)
    yield {gap,rise,other:(s,t)=>t>=late&&t<late+3?U:0,wants:'a jump'}
  for(const late of [1,6,12,18])for(const rise of rises)
    yield {gap:2,rise,other:(s,t)=>{if(t===late)launch(s,1,thrown,thrown.shots[0]);return 0},wants:'a shot'}
}
// Every wall, every kind of opponent, every way to go on pressing.
function endings(skill){
  const near=close(1),drum=(...names)=>(s,t)=>t%4?0:bits[names[Math.floor(t/4)%names.length]]
  const hands=[nobody,drum(...punches),drum(...kicks),()=>skill.keys.reduce((mask,key)=>mask|key,0),(s,t)=>drum('jab','shin')(s,t)|(t%30<15?U:0)]
  const crowd=[{gap:near},{gap:near,other:s=>shield(s,1)},{gap:6}]
  const places=gap=>[0,wall-gap/2,gap/2-wall]
  const known=new Set()
  for(const {gap,other} of crowd)for(const middle of gap>5?[0]:places(gap))for(const [k,hand] of hands.entries())for(const rise of skill.air?[8,24]:[undefined]){
    if(k&&middle<0)continue
    const seen=attempt(skill,'does not end well',()=>play(skill,{gap,middle,other,hand,rise}))
    if(!seen)return
    for(const e of [...seen.hits,...seen.blocks])known.add(e.skill)
  }
}

// ---------------------------------------------------------------- the command
// Made slowly or quickly, from either seat, out of a stand, a guard or a walk, it is
// always this move that comes.
const feet={'a stand':[[5,14]],'a step forward':[[6,14]],'a step back':[[4,14]],'a guard':[[4,40]],'a crouching guard':[[1,14]],'a long crouching guard':[[1,40]],
  'a jump back':[[7,4],[5,48]],'a jump back and a guard':[[7,4],[4,48]],'a jump forward':[[9,4],[5,48]],'a crouch':[[2,12],[5,4]]}
function command(skill){
  const quick=['mash','dash'].includes(skill.command)
  // Whatever the feet did before, and whatever else he did, the hand gets what it asks for.
  const calls=(s,seat,how,options)=>{
    const me=s.fighters[seat]
    if(crowded(s,seat,skill))return true
    if(!attempt(skill,'cannot be asked for '+how,()=>{perform(s,seat,skill.id,{force:skill.force,...options});return true}))return false
    // Something that flew has just met the other one, and both hold still.
    if(s.stop)advance(s,s.stop+1)
    if(me.skill===skill.id&&me.force===skill.force)return true
    fault(skill,`${skill.command||'the button alone'} ${how} gives ${me.skill?me.skill+(me.skill===skill.id?' '+forceNames[me.force]:''):me.move}`)
    return false
  }
  const apart=seat=>place(seat?duel(1,who,3):duel(who,1,3),6)
  // Up from a crouch and a direction at once is itself a motion, and so is a step
  // forward for whoever has held a guard for long.
  const ways=quick||skill.air?['a stand']:Object.keys(feet).slice(0,motions[skill.command]?undefined:3)
  for(const seat of [0,1])for(const beat of quick?[2]:[1,2,3,5])for(const way of ways)for(const rise of skill.air?[8,18,28]:[undefined]){
    // The jump has to last long enough for it.
    if(rise+path(skill.command,beat).reduce((sum,[,n])=>sum+n,0)>hop.last-6)continue
    const s=apart(seat),{face}=s.fighters[seat]
    for(const [dir,n] of feet[way])advance(s,n,seat?0:maskOfWay(dir,face),seat?maskOfWay(dir,face):0)
    if(!calls(s,seat,`with ${beat} ticks on each direction out of ${way}`,{beat,rise}))return
  }
  for(const other of quick||skill.air?[]:movesOf(who))if(other.id!==skill.id&&!other.air)for(const beat of [2,3]){
    const s=apart(0)
    if(!attempt(skill,'cannot be asked for behind '+other.id,()=>{perform(s,0,other.id);for(let t=0;t<400&&!free(s.fighters[0]);t++)stepMatch(s,[0,0]);return true}))return
    s.fighters[0].gauge=0
    if(!calls(s,0,'behind '+other.id,{beat}))return
  }
}
// Every part can really be reached by somebody who presses the right thing at the
// right moment, against somebody who does what it takes. There may be several ways to
// it, out of what follows on a clean hit and out of what follows on a guard.
function waysTo(id){
  const ways=[],walk=(out,way)=>{
    for(const force of way.length?[way[0].force]:[0,1,2])for(const edge of edgesOf(own(who,out,force))){
      if(!own(who,edge.go)||way.some(step=>step.out===edge.go)||edge.go===out)continue
      const next=[...way,{out,force,...edge}]
      if(edge.go===id)ways.push(next)
      else walk(edge.go,next)
    }
  }
  for(const move of movesOf(who))walk(move.id,[])
  return ways.sort((a,b)=>a.length-b.length)
}
function reached(part){
  const ways=waysTo(part.id)
  if(ways.length&&!ways.some(way=>led(part,way)))
    fault(part,`is never reached by way of ${ways[0].map(({out,by,on})=>out+' '+(on||by)).join(', ')}`)
}
function led(part,way){
  const first=own(who,way[0].out,way[0].force),wait={jump:U,throw:bits.throw,punch:bits.jab,kick:bits.shin,again:first.keys[first.force]||first.keys[0]}
  const hand=s=>{
    const me=s.fighters[0],edge=way.find(({out})=>out===me.skill)
    if(!edge)return 0
    if(edge.by==='hold')return me.button||bits.jab
    if(edge.by==='then'&&me.frame>=edge.from&&me.frame<=edge.to&&!s.stop)me.queue=[[wait[edge.on]||bits[edge.on],11,...edge.on==='again'?[first.id]:[]]]
    return 0
  }
  function* tries(){
    for(const how of meetings(first)){
      yield how
      if(!how.other)yield {...how,other:s=>shield(s,1)}
    }
  }
  let there=false
  for(const how of tries()){
    const once=how=>attempt(part,'does not end well',()=>play(first,{...how,hand,watch:s=>{there||=s.fighters[0].skill===part.id}}))
    const seen=once(how)
    if(seen)judge(seen)
    if(!there)continue
    // The same to somebody who guards.
    const kept=!how.other&&once({...how,other:s=>shield(s,1)})
    if(kept)judge(kept)
    return true
  }
}

// ---------------------------------------------------------------- super moves
function finale(skill){
  // Not without the whole gauge, and it takes all of it.
  attempt(skill,'gauge',()=>{
    const s=duel(who,1,3),[me]=s.fighters
    me.gauge=gauge.full-1
    perform(s,0,skill.id,{force:skill.force,full:false})
    advance(s,6)
    assert.notEqual(me.skill,skill.id,'begins without a full gauge')
    const t=duel(who,1,3)
    perform(t,0,skill.id,{force:skill.force})
    assert.equal(t.fighters[0].gauge,0,`leaves ${t.fighters[0].gauge} in the gauge`)
  })
  let most=0,met=null
  // What follows the super move, while the body still falls, is not part of it.
  const worth=seen=>seen?seen.hits.filter(e=>own(who,e.skill)?.super).reduce((sum,e)=>sum+e.amount,0):0
  const drums=[nobody,...[punches,kicks].map(row=>(s,t)=>t%4?0:bits[row[Math.floor(t/4)%3]])]
  for(const how of meetings(skill)){
    const seen=attempt(skill,'super move',()=>play(skill,how))
    if(!seen)return
    if(!seen.hits.length)continue
    met={...how,taken:worth(seen)}
    for(const hand of drums)most=Math.max(most,worth(attempt(skill,'super move',()=>play(skill,{...how,hand}))))
    break
  }
  if(!met)return fault(skill,'the super move never meets anybody')
  const way=met.wants?' (it takes '+met.wants+')':met.gap>close(1)+.1?` (from ${met.gap.toFixed(1)} m, not close by)`:''
  if(met.taken<26||most>48)fault(skill,`takes ${met.taken===most?most:met.taken+' to '+most} from full health${way}, a super move takes 26 to 48`)
  else if(way)note(skill,`takes ${met.taken}${way}`)
  // Once it has struck, nothing that the other one had sent off before breaks it off.
  const kept=worth(attempt(skill,'super move and a shot',()=>play(skill,{...met,watch(s,was,out){
    const me=s.fighters[0],last=skillOf(me)?.hits.at(-1)
    if(!out.hits.length||!skillOf(me)?.super||me.frame>=last.at)return
    s.shots=[]
    launch(s,1,thrown,thrown.shots[0])
    s.shots[0].x=me.x
  }})))
  if(kept!==met.taken)fault(skill,`is broken off by a shot from before: it takes ${kept} instead of ${met.taken}`)
  // On a guard. A throw is not guarded, it is jumped over.
  if(skill.grab)return note(skill,'is a throw, no guard helps')
  let chipped=0
  for(const hand of drums)chipped=Math.max(chipped,attempt(skill,'super move on a guard',()=>play(skill,{...met,hand,other:s=>shield(s,1)}))?.taken||0)
  if(chipped>22)fault(skill,`takes ${chipped} from somebody who guards, more than 22`)
}

// ------------------------------------------------------------- who may act first
// The fastest blow lands for certain on whoever comes to himself so many ticks later,
// and it would lead to the next.
const fastest=Math.min(...grounded.map(id=>clips[id].active[0]))
function judge({last,lead}){
  const skill=last&&own(who,last.skill,last.force)
  if(!skill||skill.super||lead===null)return
  if(!last.guard&&lead>=fastest)fault(skill,`leaves him ${lead} ticks ahead after a hit, at ${fastest} the next blow is certain`)
  // A shot is seen coming.
  if(last.guard&&last.body&&lead>0)fault(skill,`leaves him ${lead} ticks ahead of somebody who guarded it`)
}
function leads(skill){
  for(const other of [nobody,s=>shield(s,1)])for(const gap of [close(1),1,1.3])for(const rise of skill.air?[8,16,24,30]:[undefined]){
    const seen=attempt(skill,'close by',()=>play(skill,{gap,rise,other}))
    if(!seen)return
    judge(seen)
  }
}

// ------------------------------------------------------------------ on a guard
// What fighter 1 may answer with as soon as his arms are free again.
const answers=[...grounded.filter(id=>id!=='high').map(id=>[id,press[id]]),['throw',press.throw],
  ...movesOf(1).filter(m=>!m.air&&!['mash','dash'].includes(m.command)).map(m=>[m.id,m.keys.at(-1),m.id])]
function open(skill){
  const near=close(1),rises=skill.air?[8,16,24,30]:[undefined]
  for(const rise of rises){
    const how={gap:near,rise,other:s=>shield(s,1)}
    const plain=attempt(skill,'on a guard',()=>play(skill,how))
    if(!plain)return
    if(!plain.blocks.length||plain.hits.length)continue
    const count=plain.blocks.length
    let least=null
    for(const [name,mask,own] of answers){
      let got=false,serial=0
      const seen=attempt(skill,'on a guard',()=>play(skill,{...how,full:gauge.full,after:s=>shield(s,0),watch:(s,was,{blocks,you})=>{
        // As soon as his arms are free, and only once.
        if(blocks.length<count)serial=you.serial
        else if(you.serial===serial&&you.stun<2)you.queue=[[mask,11,...own?[own]:[]]]
        for(const e of events(s))got||=e.attacker===1&&(e.type==='hit'&&(e.punish||e.counter)||e.type==='grab'&&was==='special')
      }}))
      if(seen&&got){least=name;break}
    }
    // Behind something that flies or stands there, or high above, somebody may well be
    // safe. That is worth knowing.
    if(!least)(skill.air||!skill.hits.length||skill.shots.some(shot=>shot.wall)?note:fault)(skill,`heavy and guarded close by, it is safe from everything ${roster[0].name} has`)
    return
  }
}

// ------------------------------------------------------------------ for ever
// Ticks the hand needs for a command after the last press.
const least=skill=>skill.command==='mash'?8:motions[skill.command]?path(skill.command,1).reduce((sum,[,n])=>sum+n,0):1
// The same things again and again, each on the very first tick the match allows. No
// hand can do it better. Counts how many follow each other before the other one, who
// guards from the first touch on, could do anything. `whole` lets the button lead to
// whatever a move opens into, otherwise it waits until that is over.
function rounds(steps,{gap,middle=0,guard,whole=false,rise=hop.first+3}){
  const s=duel(who,1,gap,{drill:true}),[me,you]=s.fighters
  place(s,gap,middle)
  if(guard)advance(s,20,0,shield(s,1)|bits.down)
  place(s,gap,middle)
  let next=0,since=0,count=0,most=0,met=false,still=0
  for(let t=0;t<420;t++){
    const step=steps[next%steps.length],{serial}=me,{skill}=step
    if(!whole&&skillOf(me)?.then.some(({to})=>me.frame<to+1))me.queue=[]
    else if(t>=since){
      const air=skill?.air,ready=[[step.mask,11,...skill?[skill.id]:[]]]
      if(skill?.command==='dash'&&me.move!=='dash'){me.queue=[];if(free(me))me.burst=me.face*6}
      else if(!air)me.queue=ready
      else if(me.leap>=rise)me.queue=ready
      else if(free(me))me.queue=[[U|(me.face>0?bits.right:bits.left),11]]
    }
    stepMatch(s,[0,guard||met?shield(s,1):0])
    if(me.serial>serial&&(skill?me.skill===skill.id:me.move===step.move)){
      next++;since=t+least(steps[next%steps.length].skill||{})
      // Still caught in what came before?
      if(met&&!still)most=Math.max(most,++count)
      else count=1
    }
    for(const e of events(s))if(e.attacker===0&&/hit|block|just/.test(e.type)){met=true;still=0}
    if(s.stop||s.flash)continue
    if(!you.stun&&!you.combo&&!['air','down','rise','held'].includes(you.move)||['down','rise'].includes(you.move)){
      if(met&&!guard)break
      still++
      count=0
    }
  }
  return most
}
// Somebody who guards and has had enough: after three blows he answers as soon as his
// arms are free. Says what became of it, or how many he had to guard in eight seconds.
const outs=[['a jab',bits.jab],['a throw',bits.throw],['a jump',U],['an uppercut',D|bits.hook],['a step back',0]]
function siege(steps,middle,answer){
  const s=duel(who,1,3,{drill:true}),[me,you]=s.fighters
  advance(s,20,0,shield(s,1)|D)
  place(s,close(1),middle)
  let next=0,since=0,guards=0,struck=0,quiet=0
  for(let t=0;t<480;t++){
    const {mask,skill}=steps[next%steps.length],{serial}=me
    if(t>=since)me.queue=[[mask,11,...skill?[skill.id]:[]]]
    if(answer&&guards>=3){
      if(answer[1])you.queue=[[answer[1],11]]
      else if(free(you))you.burst=-you.face*6
    }
    stepMatch(s,[0,shield(s,1)])
    if(me.serial>serial&&me.skill===(skill?.id||'')){next++;since=t+least(steps[next%steps.length].skill||{})}
    quiet=s.stop||s.flash||you.stun?0:quiet+1
    for(const e of events(s)){
      if(e.attacker===1&&/hit|grab/.test(e.type))return 'out'
      if(e.attacker===0&&/block|just/.test(e.type)){guards++;quiet=0}
      if(e.attacker===0&&/hit|grab/.test(e.type)){struck++;quiet=0}
    }
    // Free for so long that he may do what he likes, or out of reach.
    if(guards&&quiet>(answer?50:8)||Math.abs(me.x-you.x)>2.2)return 'out'
    if(struck>2)return 'struck'
  }
  return guards
}
function endless(moves){
  const near=close(1)
  const step=(skill,force)=>({skill:own(who,skill.id,force),mask:skill.keys[Math.min(force,skill.keys.length-1)]})
  for(const move of moves){
    if(move.super)continue
    for(const force of strengths(move)){
      const skill=own(who,move.id,force),again=[step(move,force)]
      const worst={hit:0,guard:0},ways=skill.then.length?[false,true]:[false]
      if(!move.air&&move.command!=='dash')for(const first of ['','jab','shin','toe','lowkick'])for(const middle of [0,wall-.45]){
        const steps=[...first?[{mask:press[first]}]:[],...again],held=siege(steps,middle)
        // Whoever only guards is let go by itself, or something gets him out.
        if(!(held>7)||outs.some(answer=>(!middle||answer[1])&&siege(steps,middle,answer)==='out'))continue
        fault(skill,`again and again${first?' behind '+first:''}${middle?', in the corner,':''} it keeps a guard up for ever, and neither ${outs.filter(([,mask])=>!middle||mask).map(([name])=>name).join(' nor ')} gets out`)
      }
      for(const guard of [false,true])for(const whole of ways)for(const gap of [near,1.3,2.2])for(const middle of [0,wall-gap/2])for(const rise of move.air?[8,20,30]:[undefined]){
        const most=attempt(skill,'again and again',()=>rounds(again,{gap,middle,guard,whole,rise}))||0
        worst[guard?'guard':'hit']=Math.max(worst[guard?'guard':'hit'],most)
      }
      if(worst.hit>4)fault(skill,`follows itself ${worst.hit} times without letting go, that never ends`)
      if(worst.guard>5)fault(skill,`${worst.guard} of them in a row leave a guard no time to act, that never ends`)
      if(move.air||move.kind==='normal')continue
      // Behind a common blow, and that blow again behind it.
      for(const first of grounded)for(const guard of [false,true])for(const whole of ways){
        const most=attempt(skill,'behind '+first,()=>rounds([{move:first,mask:press[first]},...again],{gap:near,middle:wall-near/2,guard,whole}))||0
        if(most>9)fault(skill,`${first} and this in turn ${guard?'leave a guard no time to act':'never let go of anybody'}`)
      }
    }
  }
}

// ----------------------------------------------------------------------- all
for(who of chosen){
  const kit=kits[who],wanted=kit.moves.filter(m=>!only.length||only.includes(m.id)||only.includes(m.part))
  table(kit)
  const before=faults.size
  for(const skill of every(who,wanted))attempt(skill,'the table',()=>numbers(skill))
  // What the table gets wrong the match would only repeat in other words.
  if(faults.size>before)continue
  for(const skill of every(who,wanted))attempt(skill,'the clip',()=>figure(skill))
  const shown=wanted.filter(m=>m.command!==undefined)
  for(const move of shown)for(const force of strengths(own(who,move.id))){
    const skill=own(who,move.id,force)
    command(skill)
    endings(skill)
    if(skill.super)finale(skill)
    else leads(skill)
  }
  for(const move of wanted)if(move.command===undefined)reached(own(who,move.id))
  for(const move of shown)if(own(who,move.id).kind==='special')open(own(who,move.id,own(who,move.id).keys.length>2?2:1))
  endless(shown.map(m=>own(who,m.id)))
  // Whole matches against others, with hands that press what players press.
  if(!only.length)for(const [k,foe] of [who,1+(who+4)%12,1+(who+8)%12].entries())attempt(null,'against '+roster[foe-1].name,()=>{
    const s=duel(who,foe,2.3),twin=duel(foe,who,2.3),hands=[player(who*131+k),player(foe*977+k)]
    for(let t=0;t<3600&&s.phase!=='over';t++){
      const input=hands.map((hand,seat)=>hand(s,seat))
      stepMatch(s,input);stepMatch(twin,[flip(input[1]),flip(input[0])])
      sane(s)
      if(t%16===0)alike(s,twin,'tick '+s.tick)
    }
  })
}
for(const line of lines(notes))console.log('note  '+line)
for(const line of lines(faults))console.log('WRONG '+line)
const checked=chosen.map(id=>kits[id].moves.length).reduce((a,b)=>a+b)
console.log(faults.size?`kits of ${chosen.join(', ')}: ${faults.size} wrong`:`kits of ${chosen.join(', ')} ok: ${checked} moves`)
process.exit(faults.size?1:0)
