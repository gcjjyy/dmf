// The numbers of one fighter, measured in the match itself, and the combos the
// machine finds with him.
//
//   node tools/moves.mjs <fighter> [--combos] [--foe=6] [--only=beep,boot] [--guide]
//
// --guide checks what the kit teaches: every combo against all twelve bodies, every
// sentence by playing it, see src/lessons.js.
//
// start   ticks from the button to the blow, close by
// length  ticks until the fighter may act again when nothing was touched
// open    damage to somebody who does nothing, shut to somebody who guards
// lead    ticks the fighter may act sooner (+) or later (-) than the other one
//         after a hit and after a block, `fall` when the other one goes down
// reach   metres between the two at which it still lands, `all` for the whole stage
import {kits,movesOf,own} from '../src/kits.js'
import {attempt,reach,routeTo,worth} from '../src/measure.js'
import {rehearse} from '../src/hands.js'
import {strikes,stage} from '../src/arsenal.js'
import {roster} from '../src/roster.js'

const [who,...rest]=process.argv.slice(2),flags=Object.fromEntries(rest.map(a=>a.replace(/^--/,'').split('=')))
const id=Number(who),only=flags.only?.split(','),foe=Number(flags.foe||0)||undefined
if(!kits[id]){console.error('usage: node tools/moves.mjs <1..12> [--combos]');process.exit(1)}
const pad=(x,n)=>{const s=String(x),wide=[...s].reduce((w,ch)=>w+(ch>'ᄀ'?2:1),0);return s+' '.repeat(Math.max(0,n-wide))}
const row=(...cells)=>console.log([22,14,7,8,7,7,7,7,8].map((n,i)=>pad(cells[i]??'',n)).join(''))
const lead=seen=>seen.down?'fall':seen.lead===null?'-':(seen.lead>0?'+':'')+seen.lead

console.log(roster[id-1].name)
row('name','step','start','length','open','shut','hit','block','reach')
const steps=[]
for(const move of kits[id].moves){
  if(only&&!only.includes(move.id))continue
  const forces=own(id,move.id).keys.length===3||move.by?[0,1,2]:[1]
  for(const force of forces)steps.push([move.name||move.id,move.id+(forces.length>1?':'+force:'')])
}
if(!only)for(const [blow,{air}] of Object.entries(strikes))if(!air)steps.push([blow,blow])
for(const [name,step] of steps){
  const route=routeTo(id,step)
  if(!route){row(name,step,'no way to it');continue}
  const {open,shut}=worth(id,step),empty=attempt(id,route,{gap:stage.apart-.3})
  const far=reach(id,step)
  row(name,step,open.start||'-',empty.hits?'':empty.length||'-',open.damage||'-',shut.damage||shut.chip||(shut.blocks?0:'-'),
    open.hits?lead(open):'-',shut.hits?'lands':shut.blocks?lead(shut):'-',far>=stage.apart?'all':far?far.toFixed(2):'-')
}

if('guide' in flags){
  const {faults,guideOf}=await import('../src/lessons.js'),{combos,plan,against}=guideOf(id),found=faults(id)
  console.log('\nguide: '+combos.length+' combos, '+plan.length+' + '+against.length+' lessons, '+found.length+' faults')
  for(const fault of found)console.log('  '+fault)
}

// ------------------------------------------------------------------- combos
// Grows lists of steps for as long as every one of them adds to the same combo.
if('combos' in flags){
  const words=[...Object.keys(strikes).filter(blow=>!strikes[blow].air),
    ...movesOf(id).flatMap(m=>m.air?[]:own(id,m.id).keys.length===3?[m.id+':0',m.id+':2']:[m.id]),
    ...kits[id].moves.filter(m=>m.part&&m.command===undefined&&m.name).map(m=>m.id)]
  const against=foe||(id===6?1:6)
  const play=steps=>{
    try{return rehearse({me:{id,steps,at:44},foe:{id:against},gap:.95,rise:32})}catch{return null}
  }
  const supers=new Set(movesOf(id).filter(m=>m.super).map(m=>m.id))
  const last=step=>supers.has(step.split(':')[0])
  let beam=[[]],best=[],longest=[]
  const starts=[...words,...Object.keys(strikes).filter(blow=>strikes[blow].air)]
  for(let depth=1;depth<=Number(flags.depth||6);depth++){
    const grown=[]
    for(const {steps=[],combo=0,damage=0} of depth===1?[{}]:beam)for(const step of depth===1?starts:words){
      if(steps.some(last))continue
      const seen=play([...steps,step])
      if(!seen||seen.combo<=combo||seen.hits.length!==seen.combo||seen.damage<=damage)continue
      grown.push({steps:[...steps,step],combo:seen.combo,damage:seen.damage})
    }
    if(!grown.length)break
    best.push(...grown);longest=grown
    beam=[...grown].sort((a,b)=>b.damage-a.damage).slice(0,9)
    for(const more of [...grown].sort((a,b)=>b.combo-a.combo).slice(0,5))if(!beam.includes(more))beam.push(more)
  }
  const show=list=>{for(const {steps,combo,damage} of list)console.log('  '+pad(damage,5)+pad(combo+' hits',9)+steps.join(' > '))}
  const top=(list,n)=>[...list].sort((a,b)=>b.damage-a.damage).slice(0,n)
  console.log('\nbest combos against '+roster[against-1].name+', from close by')
  show(top(best.filter(c=>!c.steps.some(last)),8))
  console.log('ending in the super move')
  show(top(best.filter(c=>c.steps.some(last)),5))
  console.log('the longest that were still growing after '+longest[0]?.steps.length+' steps')
  show(top(longest,3))
}
