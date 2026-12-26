import './brand.css'
import './styles.css'
import './preview.css'
import {createElement,Activity,Grid2X2,ArrowUpRight,RotateCcw,Rotate3D,ScanFace,Maximize,Minimize,ChevronLeft,ChevronRight,Orbit,Mouse,Pause,Play,Check,Swords} from 'lucide'
import {stage} from './stage'
import {roster,fighterId} from './roster'
import {showcase,titleOf} from './showcase'
import {pictogram} from './icons'

const portraits=import.meta.glob('./portraits/*.webp',{eager:true,import:'default'})
const $=id=>document.getElementById(id)
const symbols={Activity,Grid2X2,ArrowUpRight,RotateCcw,Rotate3D,ScanFace,Maximize,Minimize,ChevronLeft,ChevronRight,Orbit,Mouse,Pause,Play,Check,Swords}
const icon=name=>createElement(symbols[name],{'aria-hidden':'true'})
document.querySelectorAll('[data-icon]').forEach(el=>el.replaceWith(icon(el.dataset.icon)))
const pad=n=>String(n).padStart(2,'0')
const press=(id,value)=>$(id).setAttribute('aria-pressed',value)
const toggleIcon=(id,symbol,label,key)=>{
  const button=$(id)
  button.replaceChildren(icon(symbol))
  button.title=label+' ('+key+')'
  button.setAttribute('aria-label',label)
}

const view={character:fighterId(location.href)||1,spin:false,close:false}
let moves=showcase(view.character),actions=[]
let engine
try {
  engine=stage($('scene'),null,true,$('lineup'))
} catch(err) {
  $('error').hidden=false
  console.error(err)
}
let move=moves[0], clock=0, playing=true
function updateSelection(){
  $('lab').href='/lab.html?fighter='+view.character+'&move='+move.id
  $('battle').href='/?fighter='+view.character
  $('technique').hidden=!move.command
  $('technique').textContent=move.command||''
}
const cards=roster.map(({id,name,color})=>{
  const button=document.createElement('button')
  button.style.setProperty('--tint',color)
  button.setAttribute('aria-label',name)
  const portrait=document.createElement('img')
  portrait.alt=''
  portrait.src=portraits['./portraits/'+id+'.webp']
  portrait.draggable=false
  const title=document.createElement('span')
  title.textContent=name
  const number=document.createElement('em')
  number.textContent=pad(id)
  number.setAttribute('aria-hidden','true')
  button.append(portrait,title,number,icon('Check'))
  button.onclick=()=>choose(id)
  $('fighters').append(button)
  return button
})

const lineup=roster.map(({id,name})=>{
  const b=document.createElement('button')
  b.innerHTML='<span><i>'+pad(id)+'</i>'+name+'</span><small></small>'
  b.onclick=()=>{choose(id);compare(false)}
  $('lineup').append(b)
  return b
})
function compare(yes){
  if(yes&&view.close)focusFace(false)
  if(yes&&document.body.classList.contains('expanded'))$('expand').click()
  if(yes)spin(false)
  view.compare=yes
  document.body.classList.toggle('comparing',yes)
  $('lineup').hidden=!yes
  press('compare',yes)
  $('compare').querySelector('span').textContent=yes?'개별 보기':'전원 비교'
  document.title=yes?'전원 비교 · 도스박물관 파이터즈':roster[view.character-1].name+' · 도스박물관 파이터즈'
  const url=new URL(location.href)
  if(yes)url.searchParams.set('compare','1')
  else url.searchParams.delete('compare')
  history.replaceState(null,'',url)
}
$('compare').onclick=()=>compare(!view.compare)

function choose(id){
  const entry=roster[id-1]
  view.character=id
  fill()
  cards.forEach((b,i)=>b.setAttribute('aria-pressed',i+1===id))
  lineup.forEach((b,i)=>b.setAttribute('aria-pressed',i+1===id))
  $('number').textContent=pad(id)
  $('name').textContent=entry.name
  $('style').textContent=entry.style
  if(!view.compare)document.title=entry.name+' · 도스박물관 파이터즈'
  const url=new URL(location.href)
  if(fighterId(url)!==id){
    url.searchParams.set('fighter',id)
    history.replaceState(null,'',url)
  }
  updateSelection()
}
function step(n){
  choose(1+(view.character-1+n+cards.length)%cards.length)
  if(view.compare)return
  const b=cards[view.character-1]
  if(document.activeElement.parentElement===$('fighters'))b.focus({preventScroll:true})
  b.scrollIntoView({block:'nearest',inline:'nearest'})
}
// The list changes with the fighter. Whoever was on a move of the last one goes on
// with the one at the same place.
function fill(){
  const place=moves.indexOf(move)
  moves=showcase(view.character)
  actions=moves.map(({id,name,own,command},i)=>{
    const button=document.createElement('button')
    if(command)button.className='special'
    button.innerHTML=pictogram(command?'special':id)+'<span>'+name+'</span>'
    button.title=name+(command?' · '+command:'')+(own?'':' ('+(i+1)%10+')')
    button.onclick=()=>select(i)
    return button
  })
  $('actions').replaceChildren(...actions)
  const own=moves.filter(({command})=>command).length
  select(place<moves.length-own?place:moves.length-own+(place-moves.length+own)%own,false)
}
// The list goes on to the side, a wheel only turns up and down.
$('actions').addEventListener('wheel',event=>{
  if(event.deltaX||event.ctrlKey)return
  event.preventDefault()
  $('actions').scrollBy({left:event.deltaY,behavior:'instant'})
},{passive:false})
new ResizeObserver(()=>actions[moves.indexOf(move)]?.scrollIntoView({block:'nearest',inline:'nearest'})).observe($('actions'))
function play(yes){
  playing=yes
  toggleIcon('play',playing?'Pause':'Play',playing?'일시 정지':'재생','Space')
}
function select(index,again=true){
  move=moves[Math.max(0,index)]
  index=moves.indexOf(move)
  $("actionName").textContent=move.name
  $('lineup').classList.toggle('labeled',!!move.command)
  lineup.forEach((button,i)=>button.querySelector('small').textContent=titleOf(move,i+1))
  clock=0
  actions.forEach((b,i)=>b.setAttribute('aria-pressed',index===i))
  actions[index].scrollIntoView({block:'nearest',inline:'nearest'})
  if(view.close&&index!==0)focusFace(false)
  if(again)play(true)
  updateSelection()
  const url=new URL(location.href)
  if(index===0)url.searchParams.delete('move')
  else url.searchParams.set('move',move.id)
  history.replaceState(null,'',url)
}
function spin(yes){
  view.spin=yes
  press('spin',yes)
}
function focusFace(yes){
  if(yes&&move!==moves[0])select(0)
  view.close=yes
  press('closeup',yes)
  engine?.reset(yes)
}
$('play').onclick=()=>play(!playing)
$('spin').onclick=()=>spin(!view.spin)
$('scene').addEventListener('pointerdown',()=>spin(false))
$('closeup').onclick=()=>focusFace(!view.close)
$('reset').onclick=()=>{spin(false);focusFace(false)}
$('expand').onclick=()=>{
  const full=document.body.classList.toggle('expanded')
  press('expand',full)
  toggleIcon('expand',full?'Minimize':'Maximize',full?'화면 복귀':'화면 확장','F')
}
$('previous').onclick=()=>step(-1)
$('next').onclick=()=>step(1)
const keys={KeyV:"compare",ArrowRight:'next',ArrowLeft:'previous',KeyR:'reset',KeyC:'closeup',KeyF:'expand',KeyA:'spin',Space:'play'}
document.addEventListener('click',event=>{
  if(event.detail>0)event.target.closest('button')?.blur()
})
window.addEventListener('keydown',event=>{
  if(event.ctrlKey||event.altKey||event.metaKey||event.repeat)return
  const {code}=event
  if(code==='Space'&&event.target.matches('button:focus-visible'))return
  if(code==='Escape'&&view.compare)return compare(false)
  if(code==='Escape'&&document.body.classList.contains('expanded'))$('expand').click()
  if(view.compare&&['KeyF','KeyC','KeyA'].includes(code))compare(false)
  if(keys[code]){
    event.preventDefault()
    $(keys[code]).click()
  }
  if(/^(Digit|Numpad)[1-9]$/.test(code))select(Number(code.at(-1))-1)
  // Zero walks through what is his own.
  if(/^(Digit|Numpad)0$/.test(code)){
    const first=moves.findIndex(({command})=>command),place=moves.indexOf(move)
    select(place<first||place===moves.length-1?first:place+1)
  }
})

let last=0,from=0,ticks=0
function animate(t){
  if(!from)from=t
  const elapsed=last?Math.min(t-last,160)/1000:0
  last=t
  if(playing)clock=(clock+60*elapsed)%move.frames
  engine?.show(move,1+Math.floor(clock),view,elapsed)
  ticks++
  if(t-from>=1000){
    $('fps').textContent=Math.min(60,Math.round(ticks*1000/(t-from)))+' FPS'
    ticks=0
    from=t
  }
  requestAnimationFrame(animate)
}
document.addEventListener('visibilitychange',()=>{last=from=ticks=0})
// What the address asks for. Choosing a fighter writes it anew.
const asked=new URL(location.href).searchParams
choose(view.character)
select(moves.findIndex(m=>m.id===asked.get('move')))
if(asked.get('compare')==='1')compare(true)
requestAnimationFrame(animate)
