// Keyboard, gamepad and the pad on the screen, all reduced to the 11-bit mask of
// combat.js.
import {bits} from './combat.js'

// Action, key code, label. The on-screen pad, the skill guide and the practice
// screen all read this table, so the names on screen are the keys that work.
export const commands=[
  ['left','ArrowLeft','왼쪽'],['up','ArrowUp','점프'],['down','ArrowDown','앉기'],['right','ArrowRight','오른쪽'],
  ['jab','KeyA','잽'],['cross','KeyS','스트레이트'],['hook','KeyD','훅'],['throw','KeyF','잡기'],
  ['front','KeyZ','앞차기'],['high','KeyX','하이킥'],['guard','KeyC','가드'],['special','Space','전용기'],
]
const arrows={ArrowLeft:'←',ArrowUp:'↑',ArrowDown:'↓',ArrowRight:'→'}
export const keyName=code=>arrows[code]||(code==='Space'?'SPACE':code.replace('Key',''))
// A throw is guard and jab at once. One key sends both.
export const maskOf=action=>action==='throw'?bits.guard|bits.jab:bits[action]

// Standard gamepad layout, button number to action. Start opens the pause menu.
const buttons=[[0,'front'],[1,'high'],[2,'jab'],[3,'cross'],[4,'throw'],[5,'hook'],[6,'guard'],[7,'special'],
  [12,'up'],[13,'down'],[14,'left'],[15,'right']]
const start=9
// A page shown inside another one may be forbidden to ask, and that throws.
export function gamepads(){
  try{return [...navigator.getGamepads?.()||[]].filter(pad=>pad?.connected)}catch{return []}
}
// The same gamepad in a menu. The bottom button accepts, the right one goes back.
const menuKeys=[['left',bits.left],['right',bits.right],['up',bits.up],['down',bits.down],
  ['confirm',bits.front],['cancel',bits.high]]
const directions=bits.left|bits.right|bits.up|bits.down
// A player still hitting buttons when a dialog opens has not answered it.
const calm=400

export function controls({blocked,changed,pause,menu}){
  const held=new Map(),keys=new Map(commands.map(([action,code])=>[code,maskOf(action)])),watchers=[]
  let mask=0,taps=0
  function set(token,value){
    if(value)held.set(token,value)
    else held.delete(token)
    let next=0
    for(const v of held.values())next|=v
    if(next===mask)return
    // Remember a press shorter than a frame until the simulation has seen it.
    const pressed=next&~mask
    taps|=pressed
    mask=next
    for(const tell of watchers)tell(mask,pressed)
    changed?.(mask)
  }
  function release(){
    held.clear()
    set('',0)
    taps=0
  }
  window.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.target.closest?.('input,textarea,select'))return
    if(e.code==='Escape'&&!e.repeat)return pause()
    if(blocked()||!keys.has(e.code))return
    e.preventDefault()
    if(!e.repeat)set(e.code,keys.get(e.code))
  })
  window.addEventListener('keyup',e=>set(e.code,0))
  window.addEventListener('blur',release)
  window.addEventListener('pagehide',release)

  let last=0,started=false,closed=false,since=0,muted=0
  // A stick that is already leaning has to come back further than it went.
  const leans=(value,limit,bit)=>value>limit-(last&bit?.12:0)?bit:0
  function read(gamepad){
    let value=0
    for(const [index,action] of buttons)if(gamepad.buttons[index]?.pressed)value|=maskOf(action)
    const [x=0,y=0]=gamepad.axes
    return value|leans(-x,.45,bits.left)|leans(x,.45,bits.right)|leans(-y,.55,bits.up)|leans(y,.55,bits.down)
  }
  // Browsers report a gamepad only when asked. Call this once per frame.
  function poll(){
    let value=0,starts=false
    for(const gamepad of gamepads()){
      value|=read(gamepad)
      starts||=!!gamepad.buttons[start]?.pressed
    }
    const shut=blocked(),fresh=value&~last,begins=starts&&!started,now=performance.now()
    if(shut&&!closed)since=now
    // The button that closes a menu is not a kick yet. The control card notices
    // it before this does.
    muted=shut||closed?value&~directions:muted&value
    last=value;started=starts;closed=shut
    if(shut)for(const [name,bit] of menuKeys)if(fresh&bit&&(bit&directions||now-since>calm))menu?.(name)
    if(begins)shut&&menu?menu('confirm'):pause()
    set('gamepad',shut||blocked()?0:value&~muted)
  }
  return {poll,release,
    // Press or let go from anywhere else. One token is one finger.
    hold(token,value){set(token,blocked()?0:value)},
    // Hear about every change: what is held now and what was just pressed.
    watch(tell){watchers.push(tell)},
    get mask(){return mask},
    // The mask for the next tick, including presses already let go.
    take(){const value=mask|taps;taps=0;return value},
    peek(){return mask|taps}}
}
