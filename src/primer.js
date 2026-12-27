// The control card: every key in the place where the hand will find it, how to
// guard, and two moves of the fighter that was picked. A new player is struck within
// a second of FIGHT!, so it stands in front of the first match, once.
import './primer.css'
import {createElement,ArrowDown,ArrowLeft} from 'lucide'
import {gamepads} from './controls.js'
import {finisher,movesOf} from './kits.js'
import {way} from './movelist.js'
import {make} from './hud.js'
import {hands,lay} from './pad.js'

// Whoever has read the card of the old keys has to see this one.
const key='dmf.primer.2'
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

// What the arrows of a move ask of the hands. Somebody who has never played a game like
// this presses them all at once, and does not know what 모아 stands for.
const asks=({command})=>command[0]==='['?'누르고 있다가 이어 누르면 기술':command==='360'?'네 방향을 이어 돌리면 기술':'차례로 누르면 기술'

// Shows the card in `container` and calls `done` when it is gone. Calls it at
// once if this player has seen the card before.
export function primer(container,done,fighter=1){
  if(known())return done()
  showControls(container,fighter,done)
}

// Reading the card from the guide never starts a match.
export function showControls(container,fighter,done){
  if(off)return
  const input=hands(),touch=input==='touch'
  const cap=(icon,name)=>{
    const key=make('kbd')
    key.append(createElement(icon,{'aria-label':name}))
    return key
  }
  // Words that belong together stay on one line.
  const phrase=(...parts)=>{const span=make('span');span.append(...parts);return span}
  const line=(kind,...parts)=>{const p=make('p',kind);p.append(...parts.flatMap(part=>[part,' ']));return p}
  const card=make('section','primer'),brief=make('div','brief'),title=make('h2','',done?'READY?':'HOW TO')
  const go=make('button','',!done?'가이드로 돌아가기':touch?'화면을 누르면 시작':'아무 키나 누르면 시작')
  const pad=make('div','pad'),halves=[make('div'),make('div')]
  card.dataset.input=input
  card.setAttribute('role','dialog')
  card.setAttribute('aria-modal','true')
  card.setAttribute('aria-label','조작 방법')
  const rules=[['guard','가드','는 타격을 막고,'],['throw','잡기','는 가드를 뚫고,'],['strike','타격','은 잡기를 이긴다.']]
  const special=movesOf(fighter).find(({kind})=>kind==='special'),last=finisher(fighter)
  brief.append(title,
    line('primer-rule',phrase(make('b','primer-guard','가드'),'는 상대 반대쪽 방향을'),phrase('누르고 있으면 된다.'),phrase('상대가 오른쪽에 있으면 ',cap(ArrowLeft,'왼쪽'),'이다.')),
    line('primer-low',phrase('낮은 공격은 ',cap(ArrowDown,'아래'),'도 함께 눌러 막는다.')),
    line('primer-low primer-beats',...rules.map(([who,name,does])=>phrase(make('b','primer-'+who,name),does))),
    ...[[special,asks],[last,()=>'게이지가 차면 필살기']].filter(([move])=>move).map(([move,what])=>
      line('primer-move lettered',phrase(what(move)),make('b','',move.name),way(move))),go)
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
    done?.()
  }
  function type(e){
    if(e.key==='Tab'){
      e.preventDefault()
      return go.focus()
    }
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
