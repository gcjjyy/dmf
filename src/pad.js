// The buttons on the screen. For thumbs a round eight-way pad on the left and
// the attacks on the right, played without looking and without lifting. With a
// keyboard they shrink to a legend that shows the keys.
import './pad.css'
import {createElement,ArrowLeft,ArrowUp,ArrowDown,ArrowRight} from 'lucide'
import {bits} from './combat.js'
import {commands,keyName,maskOf} from './controls.js'
import {calm,make,memory,play,shake} from './hud.js'

const arrows={ArrowLeft,ArrowUp,ArrowDown,ArrowRight}
const {left,right,up,down}=bits,level=left|right,upright=up|down
// Clockwise from the right, the way angles run on a screen.
const compass=[right,right|down,down,left|down,left,left|up,up,right|up]

// Direction of a thumb that far from the middle of the pad. Walking gets the
// widest share, a thumb a little too high must not jump. Whatever is held now
// keeps a few degrees more, so a thumb on the border does not flicker.
function direction(x,y,size,now){
  // A thumb turns round on an arc. Near the middle its few pixels up or down are
  // many degrees, so they count for nothing there.
  if(Math.abs(y)<size*(now&upright?.12:.16))return Math.abs(x)<size*(now?.1:.14)?0:x<0?left:right
  const tilt=Math.atan2(Math.abs(y),Math.abs(x))*180/Math.PI
  const low=27+(now&upright?-4:now?4:0),high=68+(now&level?4:now?-4:0)
  return (tilt<high?x<0?left:right:0)|(tilt>low?y<0?up:down:0)
}

// Thumbs or keys, whatever was used last. A tablet may have a keyboard too.
let current=matchMedia('(pointer:coarse)').matches?'touch':'keys'
export const hands=()=>current

// Fills two halves with all twelve keys, for the pad and for the control card.
export function lay(tag,ways,deck){
  const keys=new Map()
  ways.classList.add('pad-ways')
  deck.classList.add('pad-deck')
  ways.append(make('i','pad-wheel'))
  for(const [action,code,label] of commands){
    const key=make(tag,'pad-key'),cap=make('kbd'),text=make('span')
    key.dataset.key=action
    cap.append(arrows[code]?createElement(arrows[code],{'aria-hidden':'true'}):keyName(code))
    text.append(...action==='cross'?['스트',make('wbr'),'레이트']:[label])
    // In the legend the two arrows share one word.
    if(maskOf(action)&level)text.dataset.legend=action==='right'?'이동':''
    key.append(cap,text)
    if(action==='special')key.prepend(make('i','pad-fill'))
    keys.set(action,key)
    ;(arrows[code]?ways:deck).append(key)
  }
  return keys
}

export function keypad(root,input){
  const floor=root.parentElement,[ways,attacks]=root.children,is=memory()
  root.classList.add('pad')
  const keys=lay('button',ways,attacks),wheel=ways.firstChild
  for(const [action,,label] of commands){
    const key=keys.get(action)
    key.id='key-'+action
    // Keyboard players have the real keys, so none of these is a tab stop.
    key.tabIndex=-1
    key.setAttribute('aria-label',label)
  }
  const special=keys.get('special'),fill=special.firstChild,wait=make('b','pad-wait')
  special.append(wait)

  const using=next=>{
    if(current===next)return false
    floor.dataset.input=current=next
    return true
  }
  floor.dataset.input=current
  addEventListener('pointerdown',e=>{
    // This finger meant a button that has just moved away.
    if(e.pointerType==='touch'&&using('touch')&&root.contains(e.target))e.stopPropagation()
  },true)
  addEventListener('keydown',e=>{
    if(!root.hidden&&commands.some(([,code])=>code===e.code))using('keys')
  },true)

  input.watch(mask=>{
    for(const [action,key] of keys)key.classList.toggle('held',(mask&maskOf(action))===maskOf(action))
    const way=compass.indexOf(mask&(level|upright))
    wheel.classList.toggle('on',way>=0)
    if(way>=0)wheel.style.setProperty('--way',way*45+'deg')
  })

  // A finger belongs to the half it came down on and may slide from there.
  function follow(area,touch,slide){
    const fingers=new Map()
    const move=e=>{
      const finger=fingers.get(e.pointerId)
      if(!finger)return
      finger.mask=slide(e.clientX,e.clientY,finger)
      input.hold(e.pointerId,finger.mask)
    }
    const lift=e=>{if(fingers.delete(e.pointerId))input.hold(e.pointerId,0)}
    area.addEventListener('pointerdown',e=>{
      e.preventDefault()
      if(e.button)return
      area.setPointerCapture(e.pointerId)
      fingers.set(e.pointerId,{mask:0,...touch()})
      move(e)
    })
    area.addEventListener('pointermove',move)
    for(const type of ['pointerup','pointercancel','lostpointercapture'])area.addEventListener(type,lift)
  }
  const boxes=area=>()=>({list:[...keys].filter(([,key])=>area.contains(key)).map(([action,key])=>[maskOf(action),key.getBoundingClientRect()])})
  // The nearest button counts, so there are no gaps between them. Far outside
  // lets go, a change of mind costs nothing.
  function nearest(x,y,{mask,list}){
    let best=0,space=26
    for(const [value,r] of list){
      const away=Math.hypot(Math.max(r.left-x,0,x-r.right),Math.max(r.top-y,0,y-r.bottom))-(value===mask?6:0)
      if(away<space){space=away;best=value}
    }
    return best
  }
  function steer(x,y,finger){
    if(finger.list)return nearest(x,y,finger)
    const {middle,size,mask}=finger,dx=x-middle.x,dy=y-middle.y,far=Math.hypot(dx,dy),over=far-size/2
    // The middle follows a thumb that slides off the pad, so turning round is
    // never further than the pad is wide.
    if(over>0){middle.x+=dx/far*over;middle.y+=dy/far*over}
    return direction(dx,dy,size,mask)
  }
  follow(attacks,boxes(attacks),nearest)
  follow(ways,()=>{
    if(current==='keys')return boxes(ways)()
    const r=wheel.getBoundingClientRect()
    return {middle:{x:r.left+r.width/2,y:r.top+r.height/2},size:r.width}
  },steer)

  // Colour alone still tells ready from refused where motion is switched off.
  const ring=(color,reach,duration)=>special.animate([{outline:'4px solid '+color,outlineOffset:0},{outline:'4px solid '+color+'00',outlineOffset:(calm.matches?0:reach)+'px'}],duration)
  // `me` is what the HUD says about the player at this pad.
  function update(me){
    if(!me)return
    if(is('rest',me.rest))root.classList.toggle('rest',me.rest)
    if(is('wait',me.wait)){
      special.classList.toggle('empty',me.wait>0)
      wait.textContent=me.wait||''
    }
    const charge=Math.floor(me.charge*60)/60
    if(is('charge',charge))fill.style.setProperty('--charge',charge)
    if(is('ready',me.ready)&&me.ready){
      play(special,[{},{scale:1.13,filter:'brightness(1.7)',offset:.25},{}],480)
      ring('#ffe9a8',14,520)
    }
    if(is('refused',me.refused)&&me.refused){
      shake(special,.45,280)
      ring('#ff2a5f',0,420)
    }
  }
  return {update}
}

// A pinch or a double tap in the heat of a fight must not zoom the page.
// Browsers that follow touch-action never get here.
for(const type of ['touchmove','gesturestart'])document.addEventListener(type,e=>{
  if(document.body.classList.contains('playing')&&e.cancelable&&!e.target.closest?.('#overlay'))e.preventDefault()
},{passive:false})
