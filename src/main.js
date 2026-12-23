import './styles.css'
import {createElement,Keyboard,RotateCcw,Maximize,Minimize,Orbit,Mouse,Bone,Crosshair,StepBack,StepForward,Pause,Play,Repeat2,Users,Swords,X} from 'lucide'
import {stage} from './stage'
import {movesFor,specialMove} from './motion'
import {techniques} from './techniques'
import {roster,fighterId} from "./roster"
import {pictogram} from './icons'

const $ = id=>document.getElementById(id)
const symbols={Keyboard,RotateCcw,Maximize,Minimize,Orbit,Mouse,Bone,Crosshair,StepBack,StepForward,Pause,Play,Repeat2,Users,Swords,X}
const icon=name=>createElement(symbols[name],{'aria-hidden':'true'})
document.querySelectorAll('[data-icon]').forEach(el=>el.replaceWith(icon(el.dataset.icon)))
const pad=n=>String(n).padStart(2,'0')
const character=fighterId(location.href)
const moves=[...movesFor(character)]
if(character){
  moves.push({...specialMove,name:techniques[character-1].name})
  $('battle').href='/battle.html?fighter='+character
  $('specialKey').hidden=false
  $("roster").href+="?fighter="+character
  $("roster").lastChild.textContent=roster[character-1].name
}
const view={character,hit:true,hurt:false,bones:false,target:false,distance:.85}
let index=0,clock=0,rate=1,loop=true,playing=true,then=0,shown=-1
const current=()=>moves[index]
const setPressed=(btn,yes)=>btn.setAttribute('aria-pressed',yes)
const setLabel=(btn,text,key)=>{
  btn.setAttribute('aria-label',text)
  btn.title=text+' ('+key+')'
}
let engine
try{
  engine=stage($('scene'),$('axis'))
} catch(err) {
  $('error').hidden=false
  console.error(err)
}

const buttons=moves.map(({name,id},i)=>{
  const b=document.createElement('button')
  const key=(i+1)%10
  if(id==='special')b.className='special'
  b.innerHTML='<em aria-hidden="true">'+key+'</em>'+pictogram(id)+'<span>'+(id==='special'?'전용기 · ':'')+name+'</span>'
  b.title=name+' ('+key+')'
  b.onclick=()=>select(i)
  $('motions').append(b)
  return b
})

function play(yes){
  if(yes&&!playing&&clock>=current().frames-1)clock=0
  playing=yes;then=0
  $('play').replaceChildren(icon(yes?'Pause':'Play'))
  setLabel($('play'),yes?'일시 정지':'재생','Space')
}
function ruler(){
  const total=current().frames
  const width=$('ruler').clientWidth
  const gap=Math.min(Math.floor(width/36),12)
  const step=[2,4,5,6,8,10,12,15,20,24].find(n=>n*gap>=total-1)||24
  const unit=step%5===0?step/5:step%3===0?step/3:step/2
  const marks=document.createDocumentFragment()
  for(let i=1;i<=total;i++){
    let major=i===1||i===total||(!(i%step)&&total-i>step*.55&&i-1>step*.55)
    if(!major&&i%unit)continue
    const m=document.createElement('span')
    if(major){m.className='major';m.textContent=i}
    m.style.left=((i-1)*100/(total-1))+'%'
    marks.append(m)
  }
  $('ruler').replaceChildren(marks)
}
new ResizeObserver(ruler).observe($('ruler'))
function select(i){
  index=i;clock=0;shown=-1
  const {name,frames,active}=current()
  buttons.forEach((el,k)=>setPressed(el,k===index))
  $('number').textContent=pad(i+1)
  $('title').textContent=name
  $('title').classList.toggle('technique',current().id==='special')
  if(character)$('roster').href='/roster.html?fighter='+character+'&move='+current().id
  $('total').textContent=pad(frames)
  $('scrub').max=frames
  $('active').hidden=$('window').hidden=!active
  if(active){
    $('window').style.left=(active[0]-1.5)*100/(frames-1)+'%'
    $('window').style.width=(active[1]-active[0]+1)*100/(frames-1)+'%'
    $('active').textContent='판정 '+active[0]+'–'+active[1]+'F'
  }
  ruler()
  play(true)
  paint()
}
function paint(){
  const move=current(),f=1+Math.floor(clock)
  const hit=engine?.show(move,f,view)
  if(f!==shown){
    shown=f
    $('current').textContent=pad(f)
    $('scrub').value=f
    $('scrub').setAttribute('aria-valuetext',f+' 프레임')
    document.querySelector('.timeline').style.setProperty('--progress',(f-1)*100/(move.frames-1)+'%')
  }
  if(!view.target||!move.active){
    if(!$('contact').hidden)$('contact').hidden=true
    return
  }
  const contact=$('contact')
  const active=f>=move.active[0]
  // Leave the result on screen during recovery, including when frames are skipped.
  if(active) {
    contact.hidden=false
    contact.classList.toggle('yes',hit)
    const text=hit?'HIT':'MISS'
    if(contact.textContent!==text)contact.textContent=text
  } else contact.hidden=true
}

function seek(n) {
  if(playing)play(false)
  clock=Math.max(0,Math.min(current().frames-1,n-1))
  paint()
}
function step(amount){
  const total=current().frames
  seek(1+(Math.floor(clock)+amount+total)%total)
}
$('prev').onclick=()=>step(-1)
$('next').onclick=()=>step(1)
$('play').onclick=()=>play(!playing)
$('loop').onclick=()=>setPressed($('loop'),loop=!loop)
$('active').onclick=()=>seek(current().active[0])
$('scrub').oninput=e=>seek(+e.target.value)
$('scrub').onpointerdown=()=>play(false)
const speeds=[...document.querySelectorAll('[data-speed]')]
speeds.forEach(btn=>btn.onclick=()=>{
  rate=+btn.dataset.speed
  speeds.forEach(s=>setPressed(s,s===btn))
})
for(const key of ['hit','hurt','bones','target']){
  $(key).checked=view[key]
  $(key).onchange=()=>{
    view[key]=$(key).checked
    $('distance-row').hidden=!view.target
    if(key==='target'&&view.target&&window.innerWidth>780)$('distance-row').scrollIntoView({block:'nearest'})
    paint()
  }
}
$('distance').oninput=e=>{
  view.distance=+e.target.value
  $('meters').textContent=view.distance.toFixed(2)+' m'
  paint()
}
$('reset').onclick=()=>engine?.reset()
$('expand').onclick=()=>{
  const expanded=document.body.classList.toggle('expanded')
  $('expand').replaceChildren(icon(expanded?'Minimize':'Maximize'))
  setPressed($('expand'),expanded)
  setLabel($('expand'),expanded?'화면 복귀':'화면 확장','F')
  window.scrollTo(0,0)
}
$('keys').onclick=()=>$('guide').showModal()
$('close').onclick=()=>$('guide').close()
$('guide').onclick=e=>{
  if(e.target!==$('guide'))return
  const r=$('guide').getBoundingClientRect()
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$('guide').close()
}
const shortcuts={KeyR:'reset',KeyL:'loop',KeyF:'expand',KeyB:'bones',KeyT:'target',KeyH:'hit',KeyJ:'hurt'}
// Leave Space available as a global shortcut following pointer clicks.
document.addEventListener('click',e=>{
  if(e.detail>0)e.target.closest('button,input[role=switch]')?.blur()
})
window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||$('guide').open)return
  if(e.code==='Escape'&&document.body.classList.contains('expanded'))return $('expand').click()
  if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
    if(e.target===$('distance'))return
    e.preventDefault()
    return step(e.code==='ArrowLeft'?-1:1)
  }
  if(e.code==='Space'){
    if(e.target.matches('button:focus-visible,input[role=switch]:focus-visible'))return
    e.preventDefault()
    if(!e.repeat)play(!playing)
  } else if(!e.repeat){
    if(/^(Digit|Numpad)[1-9]$/.test(e.code)) select(Number(e.code.at(-1))-1)
    if(character&&/^(Digit|Numpad)0$/.test(e.code))select(moves.length-1)
    if(shortcuts[e.code])$(shortcuts[e.code]).click()
  }
})
let ticks=0,from=0
function animate(t){
  if(!from)from=t
  if(playing&&then){
    clock+=Math.min(250,t-then)*.06*rate
    if(clock>=current().frames){
      if(loop)clock%=current().frames
      else{clock=current().frames-1;play(false)}
    }
  }
  then=t
  ticks++
  if(t-from>=1000){
    $('fps').textContent=Math.min(60,Math.round(ticks*1000/(t-from)))+' FPS'
    ticks=0;from=t
  }
  paint()
  requestAnimationFrame(animate)
}
document.addEventListener('visibilitychange',()=>{then=from=ticks=0})
select(Math.max(0,moves.findIndex(m=>m.id===new URL(location.href).searchParams.get("move"))))
requestAnimationFrame(animate)
