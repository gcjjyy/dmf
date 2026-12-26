// Every picture of every move of the twelve, painted without a browser: nothing may
// be broken, too much for a phone, blinding, different when the match is wound back,
// or look as if it reached much further than it does. And whatever is written in it is
// among the letters a page asks for beforehand.
//   node tests/painting.mjs [fighter] [--verbose]
import assert from 'node:assert/strict'
import {execFile} from 'node:child_process'
import {availableParallelism} from 'node:os'
import {promisify} from 'node:util'
import {combatPose,limbBox} from '../src/contact.js'
import {groundY} from '../src/arena-roof.js'
import {impacts} from '../src/arena-impacts.js'
import {moves,shots} from '../src/arena-moves.js'
import {rehearsal} from '../src/arena-rehearsal.js'
import {rise} from '../src/arena-camera.js'
import {theatre} from '../src/arena-super.js'
import {perform} from '../src/hands.js'
import {kits,movesOf,own,skillOf} from '../src/kits.js'
import {routeTo} from '../src/measure.js'
import {dataOf} from '../src/shots.js'
import {wordsOf} from '../src/kits/shows.js'
import {pen,withPaper,written} from './pen.mjs'

const verbose=process.argv.includes('--verbose'),only=Number(process.argv[2])||0
// What one picture may cost. A phone paints about a thousand of these in time.
// Megabytes are for all that is painted once and kept, and `late` says how much of it
// may still be painted in the middle of a move, after the rehearsal. That one goes
// through the moves only, so a part may paint twice as much.
const most={things:900,gradients:14,megabytes:40,late:3}
// Metres that solid paint may stand beyond the furthest point a blow reaches, and how
// far short of it the drawing of a blow that is no limb may end.
const beyond=.55,short=.5
const faults=new Map(),fault=text=>faults.set(text,(faults.get(text)||0)+1)

// ----------------------------------------------------------------- one picture
const portrait={width:300,height:200}
function picture(stage,s,{width,calm,mid=0,unit=152}){
  const poses=s.fighters.map((f,i)=>combatPose(f,s.fighters[1-i])),view={width,mid,unit,calm}
  const c=pen(width,540,[1,0,0,1,width/2,0]),own=[]
  const layer=(name,run,metres=true)=>{
    const from=c.log.length
    if(metres){c.save();c.translate(-mid*unit,groundY);c.scale(unit,-unit)}
    const {depth}=c
    try{run(c)}catch(e){fault(name+': '+e.message+(/src\/kits\/\S+/.exec(e.stack)?.[0].replace(/^/,' at ').replace(/\)$/,'')||''))}
    if(c.depth!==depth)fault(name+' leaves '+(c.depth-depth)+' states behind')
    if(c.globalAlpha!==1)fault(name+' leaves an opacity of '+c.globalAlpha)
    if(name.startsWith('moves'))own.push([from,c.log.length])
    c.wipe()
  }
  stage.look(s,false)
  layer('backdrop',c=>stage.backdrop(c,s,view),false)
  if(stage.open(s)===1)covered(c.log,width,s)
  layer('aura',c=>stage.aura(c,s,calm))
  layer('moves behind',c=>moves(c,s,poses,true,calm))
  layer('shots behind',c=>shots(c,s,true,calm))
  layer('impacts behind',c=>impacts(c,s,true))
  layer('moves in front',c=>moves(c,s,poses,false,calm))
  layer('shots in front',c=>shots(c,s,false,calm))
  layer('impacts in front',c=>impacts(c,s,false))
  layer('front',c=>stage.front(c,s,view,()=>portrait),false)
  return {log:c.log,gradients:c.gradients,own:own.flatMap(([from,to])=>c.log.slice(from,to))}
}
// The place goes on above the picture, which moves down for somebody who is high up.
function covered(log,width,s){
  let top=0
  for(let was=NaN;was!==top;){
    was=top
    for(const [kind,l,t,r,b,alpha,,,,mode] of log)if(l<=0&&r>=width&&t<top&&b>=top&&alpha>=.99&&kind!=='stroke'&&mode==='source-over')top=t
  }
  if(top>-rise)fault(s.fighters.map(f=>skillOf(f)).find(skill=>skill?.super)?.id+' leaves the picture open above '+Math.ceil(top/10)*10)
}
// One number for all of it, to tell two pictures apart.
const known=new Map(),numbered=word=>{let n=known.get(word);if(n===undefined)known.set(word,n=known.size*7919+13);return n}
function mark({log}){
  let h=0x811c9dc5
  for(const row of log)for(const v of row)
    h=Math.imul(h^(typeof v==='number'?Math.round(v*1e3):numbered(typeof v==='object'?v.stops.join():v)),0x01000193)
  return h+':'+log.length
}

// How light the picture is where something covers most of it, 0 to 1.
function channel(color){
  const hex=/^#([0-9a-f]{3,8})$/i.exec(color)?.[1]
  if(hex){
    const wide=hex.length>4,at=i=>parseInt(wide?hex.slice(i*2,i*2+2):hex[i]+hex[i],16)/255,alpha=hex.length===8||hex.length===4?at(3):1
    return [.2126*at(0)**2.2+.7152*at(1)**2.2+.0722*at(2)**2.2,alpha]
  }
  return color==='white'?[1,1]:[0,1]
}
function light({log},width){
  let level=0
  for(const [kind,l,t,r,b,alpha,color,,,mode] of log){
    const across=(Math.min(r,width)-Math.max(l,0))*(Math.min(b,540)-Math.max(t,0))
    if(kind==='image'||kind==='text'||across<.6*width*540||r<l)continue
    // A star or a ring is not a sheet, however wide it is.
    if(kind==='stroke')continue
    if(mode==='difference'){level=1-level;continue}
    if(!['source-over','lighter','screen'].includes(mode))continue
    for(const [lum,own] of [typeof color==='object'?color.stops.map(channel).sort((a,b)=>b[0]*b[1]-a[0]*a[1])[0]||[0,0]:channel(color)])
      level=mode==='source-over'?level*(1-alpha*own)+lum*alpha*own:Math.min(1,level+lum*alpha*own)
  }
  return level
}
// Pairs of a rise and a fall by a tenth or more.
function flashes(levels){
  const turns=[];let low=levels[0],high=levels[0],way=0
  levels.forEach((v,n)=>{
    low=Math.min(low,v);high=Math.max(high,v)
    if(way<=0&&v-low>=.1){turns.push([n,1]);way=1;high=v;low=v}
    else if(way>=0&&high-v>=.1){turns.push([n,-1]);way=-1;low=v;high=v}
  })
  return turns.filter(([,up])=>up>0).map(([n])=>n)
}

// ------------------------------------------------------------------ the twelve
// Neither the glow around something nor a mark on the floor looks as if it hurt.
const solid=([,,,,,alpha,,wide])=>alpha>=.5&&wide!==64
const above=([,,top])=>top<groundY-.2*152
const table=[]
// What the moves do not show by themselves: a part may take another button, a hand that
// keeps it down, or somebody who strikes, jumps or shoots.
function playOf(id,part){
  const route=routeTo(id,part)
  for(const steps of [route,route.map((step,i)=>i<route.length-1?step+'+':step)])for(const gap of [1.2,2.2])
    for(const [blow,who=id===7?11:7] of [[],['front'],['airkick'],['beep:0',1]])for(const late of blow?[10,20,40]:[0]){
      const plan={me:{id,steps,at:20+late,after:30},foe:{id:who,steps:blow?[blow]:[],at:50},gap},show=perform(plan)
      while(!show.over)if(show.step().fighters[0].skill===part)return plan
    }
}
const paint=id=>withPaper(()=>{
  const make=document.createElement,kept=[]
  document.createElement=name=>{const canvas=make(name);kept.push(canvas);return canvas}
  for(const width of [960,300]){
    const step=rehearsal()
    while(step([id],width));
    const size=kept.reduce((sum,{width,height})=>sum+width*height*4,0)/1e6
    if(width===960&&size>most.megabytes)fault(id+' keeps '+size.toFixed(0)+' MB of pictures')
  }
  const shown=new Set()
  function* all(){yield* movesOf(id);for(const m of kits[id].moves)if(!shown.has(m.id))yield own(id,m.id)}
  for(const skill of all()){
    const before=kept.length,part=skill.command===undefined&&playOf(id,skill.id)
    const strengths=skill.keys.length>2&&!skill.super?[0,1,2]:[1],name=id+' '+skill.id+' ('+(skill.name||skill.part)+')'
    if(part===undefined){fault(name+' never comes');continue}
    let cost=0,shades=0,over=-9,when=0,sheet=false
    for(const force of strengths){
      const step=skill.id+(skill.keys.length>2?':'+force:''),near=skill.super?1.1:1.2
      const plan=part||{me:{id,steps:[step],at:20,after:30},foe:{id:id===7?11:7},gap:near}
      const run=(plan,seat)=>{const show=perform(plan,seat),line=[];while(!show.over){shown.add(show.step().fighters[seat].skill);line.push(structuredClone(show.state))}return line}
      // Both sides, a wide and an upright window, each strength in one of them.
      for(const [seat,width,calm] of [[0,960,false],[1,300,true]].filter((_,i)=>strengths.length<2||force%2===i)){
        const line=run(plan,seat),stage=theatre(),levels=[],drawn=[]
        for(const s of line){
          const image=picture(stage,s,{width,calm}),things=image.log.length
          if(things>cost){cost=things;when=s.tick}
          shades=Math.max(shades,image.gradients)
          levels.push(light(image,width));drawn.push(mark(image))
        }
        // More than three flashes in a second may hurt somebody. Who asks for a calm
        // picture gets none that lasts a moment only.
        const bright=flashes(levels)
        for(let i=3;i<bright.length;i++)if(bright[i]-bright[i-3]<60){fault(name+' flashes four times within a second, from tick '+line[bright[i-3]].tick);break}
        // Online the match steps back now and then. It has to look the same again.
        if(force===2)continue
        const again=theatre(),backs=[1,4,9,2,7]
        for(let n=0,next=12,turn=0;n<line.length;n++){
          if(mark(picture(again,line[n],{width,calm}))!==drawn[n]){fault(name+' looks different when the match has stepped back, at tick '+line[n].tick+' of seat '+seat);break}
          if(n===next){const back=backs[turn++%backs.length];next=n+13;n-=back+1}
        }
      }
      // With nobody near: how far it seems to reach.
      const line=run({...plan,gap:part?6.4:4.3},0),stage=theatre()
      for(const s of line){
        const f=s.fighters[0],now=skillOf(f),live=now&&!s.flash?now.hits.filter(hit=>!hit.held&&f.frame>=hit.at&&f.frame<hit.to+1):[]
        if(!live.length)continue
        const edge=Math.max(...live.map(hit=>{
          if(hit.box)return hit.box[1]
          let far=-9
          for(let frame=hit.at;frame<=hit.to;frame++)for(const limb of [hit.limb].flat()){const b=limbBox({...f,frame},s.fighters[1],limb);far=Math.max(far,b.x+b.w/2)}
          return far
        }))
        const {own}=picture(stage,s,{width:960,calm:false}),metres=x=>((x-480)/152-f.x)*f.face
        const far=Math.max(-9,...own.filter(row=>solid(row)&&above(row)).map(row=>metres(row[3])))
        over=Math.max(over,far-edge)
        sheet||=live.some(hit=>hit.box)
      }
    }
    if(kept.length-before>most.late*(part?2:1))fault(name+' paints '+(kept.length-before)+' pictures anew while it is on')
    if(cost>most.things)fault(name+' paints '+cost+' things at once, at tick '+when)
    if(shades>most.gradients)fault(name+' makes '+shades+' gradients at once')
    if(over>beyond)fault(name+' looks '+over.toFixed(2)+' m longer than it is')
    if(sheet&&over<-short)fault(name+' is drawn '+(-over).toFixed(2)+' m short of what it reaches')
    table.push([id,skill.id,cost,shades,over<=-9?'':over.toFixed(2)])
  }
  const asked=wordsOf(id).join(''),missing=[...written].filter(letter=>letter!==' '&&!asked.includes(letter))
  if(missing.length)fault('nobody asks for the letters '+missing.join('')+', see words in src/kits/shows.js')
})
if(only){
  paint(only)
  if(verbose)for(const row of table)console.log(row.join('\t'))
  assert.deepEqual([...faults].map(([text,n])=>text+(n>1?' ('+n+' times)':'')),[],'something is wrong with the pictures')
  console.log('painting of '+only+' OK '+JSON.stringify({moves:table.length,things:Math.max(...table.map(row=>row[2]))}))
}else{
  // Everybody in a process of his own, a few at a time.
  const ids=Array.from({length:12},(_,i)=>i+1),run=promisify(execFile),failed=[]
  await Promise.all(Array.from({length:Math.max(2,availableParallelism()>>1)},async()=>{
    while(ids.length)try{
      const {stdout}=await run(process.execPath,[import.meta.filename,ids.shift(),...verbose?['--verbose']:[]],{maxBuffer:1e8})
      process.stdout.write(stdout)
    }catch(e){failed.push(e.stderr)}
  }))
  assert.equal(failed.length,0,failed.join('\n'))
}
