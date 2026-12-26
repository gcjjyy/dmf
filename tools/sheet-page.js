// The page behind tools/sheet.mjs: plays one move with real inputs on the real
// stage and collects single images of it.
import '../src/battle.css'
import {arena} from '../src/arena.js'
import {bits,createMatch,stepMatch} from '../src/combat.js'
import {gauge} from '../src/arsenal.js'
import {maskOfWay,path} from '../src/commands.js'
import {kits,own,skillOf} from '../src/kits.js'
import {wordsOf} from '../src/kits/shows.js'
import {roster} from '../src/roster.js'
import {typeset} from '../src/arena-brushes.js'

const canvas=document.getElementById('stage')
let stage,size
const settle=()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))

// The parts that lead to one: [mother, ..., part].
function route(id,skill){
  const kit=kits[id],part=kit.moves.find(m=>m.id===skill)
  if(!part)throw new Error('no move '+skill+', there are '+kit.moves.map(m=>m.id).join(' '))
  if(!part.part)return [skill]
  const trails=[[part.part]]
  for(const trail of trails){
    const m=own(id,trail.at(-1)),next=[m.grab?.go,m.parry?.go,m.hold?.go,...m.hits.map(h=>h.go),...m.then.map(t=>t.go)]
    if(next.includes(skill))return [...trail,skill]
    for(const go of next)if(go&&own(id,go)&&!trail.includes(go))trails.push([...trail,go])
  }
  return [part.part,skill]
}

window.sheet=async({id,move,force=1,foe=id===6?1:6,gap,seat=0,guard,crouch,air,follow='',strike='',from=1,to,every=3,at,columns=5,cell=[480,270],hold=0,hp=100,still})=>{
  if(cell.join()!==size){
    size=cell.join()
    canvas.style.width=cell[0]+'px';canvas.style.height=cell[1]+'px'
    stage?.dispose()
    stage=arena(canvas)
    await settle()
  }
  await typeset(wordsOf(id))
  const trail=route(id,move),mother=own(id,trail[0],force),me=seat,other=1-seat
  const s=createMatch(...(seat?[foe,id]:[id,foe]))
  while(s.phase!=='fight')stepMatch(s,[0,0])
  const wide=gap??(mother.grab?.98:mother.super?2.2:mother.shots.length?3.4:1.25)
  s.fighters[0].x=-wide/2;s.fighters[1].x=wide/2
  s.fighters[me].gauge=gauge.full
  s.fighters[other].hp=hp
  const log=[],shots=[],f=()=>s.fighters[me],sheet=document.createElement('canvas')
  // What the hands do: the motion, then the buttons that lead on.
  const face=f().face,hands=[],put=(mask,n=1)=>{for(let i=0;i<n;i++)hands.push(mask)}
  if(air)put(bits.up,3),put(0,air===true?14:Number(air))
  const {command}=mother,last=mother.keys[Math.min(force,mother.keys.length-1)]
  if(command==='dash'){put(maskOfWay(6,face),3);put(0,3);put(maskOfWay(6,face),6);put(last)}
  else if(command==='mash')for(let i=0;i<4;i++){put(0,4);put(last,2)}
  else{
    const steps=path(command,2)
    // Whoever charges backwards does it crouched, or he would walk away meanwhile.
    steps.forEach(([dir,n],i)=>put(maskOfWay(!i&&command.startsWith('[4]')?1:dir,face),n-(i===steps.length-1)))
    put(maskOfWay(steps.at(-1)[0],face)|last,1+Number(hold))
  }
  const later=follow?follow.split(',').map(row=>row.split('@')):[],blows=strike?strike.split(',').map(row=>row.split('@')):[]
  let begun=-1,n=0,pressed=0
  const wanted=at?at.split(',').map(Number):null,limit=wanted?Math.max(...wanted):to??999
  const cells=[]
  stage.show(s,1)
  for(let tick=0;tick<900;tick++){
    let mask=hands.length?hands.shift():0,theirs=0
    const now=begun<0?-1:s.tick-begun
    const skill=skillOf(f())
    if(begun>=0){
      for(const [button,when] of later)if(Number(when)===now)mask|=bits[button]
      // On to the next part of the trail.
      const k=skill?trail.indexOf(skill.id):-1,next=trail[k+1]
      const row=k>=0&&next&&skill.then.find(t=>t.go===next)
      if(row&&f().frame>=row.from&&!(pressed++%2))mask|=row.on==='punch'?bits.cross:row.on==='kick'?bits.front:row.on==='auto'||!row.on?0:bits[row.on]
    }
    for(const [button,when] of blows)if(Number(when)===(begun<0?-1:now)||when===undefined&&begun>=0&&now===1)theirs|=bits[button]
    if(guard)theirs|=maskOfWay(crouch?1:4,s.fighters[other].face)
    else if(crouch)theirs|=bits.down
    stepMatch(s,me?[theirs,mask]:[mask,theirs])
    if(begun<0&&f().move==='special'){begun=s.tick;n=0}
    if(begun<0&&!hands.length&&tick>200)throw new Error(move+' never came out, last move '+f().move+' '+f().skill)
    stage.show(s,1/60)
    if(begun<0)continue
    n=s.tick-begun+1
    const k=skillOf(f())
    for(const e of s.fx)if(e.tick===s.tick)log.push('t'+n+' '+(k?k.id+' f'+f().frame:f().move)+': '+e.type+' '+(e.skill||e.move||'')+(e.type==='hit'||e.type==='ko'?' hp '+s.fighters[1-e.attacker].hp:''))
    if(wanted?wanted.includes(n):n>=from&&(n-from)%every===0){
      const copy=document.createElement('canvas')
      copy.width=cell[0];copy.height=cell[1]
      copy.getContext('2d').drawImage(canvas,0,0,cell[0],cell[1])
      cells.push([copy,'t'+n+'  '+(k?k.id+' '+Math.round(f().frame*10)/10:f().move+' '+f().frame)+(s.flash?'  flash '+s.flash[1]:'')+(s.stop?'  stop '+s.stop:'')])
    }
    if(n>=limit||to===undefined&&!wanted&&!k&&!s.shots.length&&f().move!=='jump'&&n>to-0||!k&&!s.shots.length&&!s.fx.some(({type})=>type==='fade')&&f().move==='idle'&&(still??n>20))break
  }
  const rows=Math.ceil(cells.length/columns),[w,h]=cell,bar=20
  sheet.width=w*Math.min(columns,cells.length||1);sheet.height=rows*(h+bar)
  const c=sheet.getContext('2d')
  c.fillStyle='#111';c.fillRect(0,0,sheet.width,sheet.height)
  c.font='13px monospace';c.fillStyle='#fff';c.textBaseline='middle'
  cells.forEach(([image,label],i)=>{
    const x=i%columns*w,y=Math.floor(i/columns)*(h+bar)
    c.drawImage(image,x,y+bar);c.fillText(label,x+6,y+bar/2)
  })
  return {url:sheet.toDataURL('image/png'),log,ticks:n,cells:cells.length}
}
window.ready=true
