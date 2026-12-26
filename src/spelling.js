// How a move is written down: the arrows and buttons of everything a step of
// hands.js can be. No page is needed for this, movelist.js and guide-panel.js make
// key caps of it.
import {airborne,crouching} from './arsenal.js'
import {mirror,signs} from './commands.js'
import {parse} from './hands.js'

export const buttonNames={punch:'주먹',kick:'발',jab:'잽',cross:'스트레이트',hook:'훅',shin:'정강이차기',front:'앞차기',high:'하이킥',throw:'잡기'}
const punches=new Set(['punch','jab','cross','hook'])
export const kindOf=button=>button==='throw'?'throw':punches.has(button)?'punch':'kick'
export const rows={punch:['jab','cross','hook'],kick:['shin','front','high']}
const arrows=['','↙','↓','↘','←','·','→','↖','↑','↗']
export const arrow=(dir,face=1)=>arrows[face<0?mirror(dir):dir]

// What the hands have to do, as [text, kind, button]: 'way' for a direction, 'hold'
// for one that is held, 'punch', 'kick' or 'throw' for a button, 'word' for
// everything else. Directions are drawn for somebody who looks to the right, or to
// the left with `face` -1.
export function spell({command,buttons,air},face=1){
  const out=air?[['공중에서','word']]:[]
  if(command==='dash')out.push([face<0?'←←':'→→','way'],['중','word'])
  else if(command&&command!=='mash')for(const {sign,charge,turn} of signs(command,face))
    out.push(charge?[sign+' 모아','hold']:turn?['한 바퀴','way']:[sign,'way'])
  if(out.length)out.push(['+','plus'])
  out.push([buttonNames[buttons],kindOf(buttons),buttons])
  if(command==='mash')out.push(['연타','word'])
  return out
}
// The same as one line of text.
export const spoken=(skill,face)=>spell(skill,face).map(([text])=>text).join(' ')

// One step of a list, with the very button it takes, or with `any` that would do as
// well. `before` is the step in front of it: a part is called with a button of the
// move it follows. `next` is the one behind it, which says for itself how long a button
// has to be held.
const words={dash:[[6],[6]],back:[[4],[4]],jump:[[8]],across:[[9]],away:[[7]],guard:[[4]],ward:[[4]],just:[[4]],low:[[1]],duck:[[2]],advance:[[6]],retreat:[[4]]}
export function write(id,step,before,{face=1,any=false,next}={}){
  const {id:name,force,skill,blow,pause,held}=parse(id,step)
  if(pause)return []
  if(skill?.part){
    const mother=before&&parse(id,before),row=(mother?.skill?.then||[]).find(({go})=>go===name)
    if(!row)return mother?.skill?.hold?.go===name?[['끝까지 누르기','word']]:[]
    const on=row.on==='again'?mother.skill.buttons:row.on,button=!any&&rows[on]?.[Math.min(force,2)]||on
    return row.on==='jump'?[[arrow(8),'way']]:[[buttonNames[button],kindOf(button),button]]
  }
  if(skill){
    const button=!any&&rows[skill.buttons]?.[force]||skill.buttons
    return [...spell({...skill,buttons:button},face),...held&&!(next&&parse(id,next).skill?.part)?[['길게','word']]:[]]
  }
  if(blow){
    const low=Object.keys(crouching).find(button=>crouching[button]===name),high=Object.keys(airborne).find(button=>airborne[button]===name)
    const button=low||high||name
    return [...low?[[arrow(2),'way'],['+','plus']]:high?[['공중에서','word']]:[],[buttonNames[button],kindOf(button),button]]
  }
  if(name==='throw'||name==='tech')return [[buttonNames.throw,'throw','throw']]
  if(name==='over')return [[arrow(4,face),'way'],['+','plus'],[buttonNames.throw,'throw','throw']]
  return words[name].map(([dir])=>[arrow(dir,face),'way'])
}
