// The moves of a fighter as a list: what the hands do, what it is called and what
// it is good for. The lobby, the pause menu, the skill guide and the practice
// screen all show this one.
import './movelist.css'
import {commands,keyName} from './controls.js'
import {movesOf} from './kits.js'
import {rows,spell} from './spelling.js'

// Every button of the keyboard has a letter, which stands beside its name wherever
// the style sheet asks for it.
const letters=new Map(commands.map(([action,code])=>[action,keyName(code)]))
const letterOf=button=>(rows[button]||[button]).map(name=>letters.get(name)).join(' ')
// Key caps of what spelling.js returns.
export function caps(parts){
  const el=document.createElement('span')
  el.className='way'
  for(const [text,kind,button] of parts){
    const part=document.createElement(kind==='word'||kind==='plus'?'i':'kbd')
    part.className='way-'+kind
    part.textContent=text
    if(button){
      const letter=document.createElement('small')
      letter.textContent=letterOf(button)
      part.dataset.button=button
      part.append(letter)
    }
    el.append(part)
  }
  return el
}
export const way=(skill,face)=>caps(spell(skill,face))

// `texts` adds the sentence about each move. The super move comes first, the blows
// with a direction last.
const order={super:0,special:1,normal:2}
export function movelist(id,{face=1,texts=true}={}){
  const list=document.createElement('ol')
  list.className='movelist'
  for(const skill of [...movesOf(id)].sort((a,b)=>order[a.kind]-order[b.kind])){
    const row=document.createElement('li'),name=document.createElement('strong')
    row.className='move-'+skill.kind
    row.dataset.move=skill.id
    name.textContent=skill.name
    row.append(name,way(skill,face))
    if(texts){
      const text=document.createElement('p')
      text.textContent=skill.text
      row.append(text)
    }
    list.append(row)
  }
  return list
}
