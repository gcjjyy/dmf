// The control card: every key in the place where the hand will find it, and what
// beats what. A new player is struck within a second of FIGHT!, so it stands in
// front of the first match, once.
import './primer.css'
import {createElement,ArrowDown,ArrowUp} from 'lucide'
import {gamepads} from './controls.js'
import {make} from './hud.js'
import {hands,lay} from './pad.js'

const key='dmf.primer'
// The click that opened the card, or a finger still hitting keys, must not
// close it again. Counted from the first frame that shows it.
const settle=300
const mute=['Shift','Control','Alt','Meta','CapsLock','Tab']
let seen=false,off=null

// Storage may be switched off. Then the card comes back with the next visit.
function known(){
  try{return seen||!!localStorage.getItem(key)}catch{return seen}
}
function remember(){
  seen=true
  try{localStorage.setItem(key,'1')}catch{}
}
const pressed=()=>gamepads().some(pad=>pad.buttons.some(b=>b.pressed))

// An online match does not wait for its reader. The card goes away, nothing is
// started, and the next fight that can wait shows it again.
export const dismiss=()=>off?.()

// Shows the card in `container` and calls `done` when it is gone. Calls it at
// once if this player has seen the card before.
export function primer(container,done){
  if(known())return done()
  if(off)return
  const input=hands(),rule=make('p','primer-rule'),both=make('p','primer-low'),low=make('p','primer-low')
  const way=(icon,name)=>{
    const key=make('kbd')
    key.append(createElement(icon,{'aria-label':name}))
    return key
  }
  const card=make('section','primer'),brief=make('div','brief'),title=make('h2','','READY?')
  const go=make('button','',input==='touch'?'화면을 누르면 시작':'아무 키나 누르면 시작')
  const pad=make('div','pad'),halves=[make('div'),make('div')]
  card.dataset.input=input
  card.setAttribute('role','dialog')
  card.setAttribute('aria-modal','true')
  card.setAttribute('aria-label','조작 방법')
  for(const [who,name,does] of [['guard','가드','는 타격을 막고,'],['throw','잡기','는 가드를 뚫고,'],['strike','타격','은 잡기를 이긴다.']]){
    const part=make('span')
    part.append(make('b','primer-'+who,name),does)
    rule.append(part,' ')
  }
  for(const [icon,name,does] of [[ArrowUp,'위','+공격은 점프 공격,'],[ArrowDown,'아래','+공격은 앉아 공격.']]){
    const part=make('span')
    part.append(way(icon,name),does)
    both.append(part,' ')
  }
  // The particle stays with its key.
  const held=make('span')
  held.append(way(ArrowDown,'아래'),'를 누른 채')
  low.append('낮은 공격은 ',held,' 가드한다.')
  brief.append(title,rule,both,low,go)
  pad.append(...halves)
  lay('div',...halves)
  card.append(brief,pad)

  const before=document.activeElement
  let still=pressed(),frame,shown=Infinity
  off=()=>{
    off=null
    cancelAnimationFrame(frame)
    removeEventListener('keydown',type,true)
    card.remove()
    before?.focus?.({preventScroll:true})
  }
  // `time` is when it was pressed, not when a busy page came to notice.
  function close(time){
    if(!off||!(time-shown>=settle))return
    remember()
    off()
    done()
  }
  function type(e){
    if(mute.includes(e.key)||e.ctrlKey||e.altKey||e.metaKey)return
    // The key belongs to the card, neither the lobby nor the match may see it.
    e.preventDefault()
    e.stopImmediatePropagation()
    if(!e.repeat)close(e.timeStamp)
  }
  function poll(time){
    const now=pressed(),fresh=now&&!still
    still=now
    shown=Math.min(shown,time)
    frame=requestAnimationFrame(poll)
    if(fresh)close(time)
  }
  addEventListener('keydown',type,true)
  // When the finger lifts, and without the click that follows: that would go on to
  // press whatever lies behind the card. Two thumbs at once or one that rolls over
  // the pad make no click at all, but they mean the same.
  card.addEventListener('touchend',e=>{
    if(e.cancelable)e.preventDefault()
    close(e.timeStamp)
  })
  card.onclick=e=>close(e.timeStamp)
  card.oncontextmenu=e=>e.preventDefault()
  container.append(card)
  go.focus({preventScroll:true})
  frame=requestAnimationFrame(poll)
}
