import './story.css'
import {createElement,Save,ArrowRight,RotateCcw,Check} from 'lucide'
import {make} from './hud.js'
import {roster} from './roster.js'
import {chapters,ending,storyTitle} from './story-script.js'
import {storyProgress} from './story-progress.js'

const two=n=>String(n).padStart(2,'0')
const icon=shape=>createElement(shape,{'aria-hidden':'true'})
const pages=new Map()

// Keep selection separate from the CPU and training opponent. The same save
// determines the preview, the person on the rooftop and the next fight.
export function storyBook({portrait,back,go}){
  const saves=storyProgress()
  const root=make('aside'),caption=make('div'),body=make('div','page'),title=make('h1')
  root.id='storyPanel'
  caption.id='storyScene'
  title.id='storyHeading'
  title.tabIndex=-1
  root.setAttribute('aria-labelledby',title.id)
  caption.append(icon(Save),make('span','',storyTitle))
  caption.hidden=root.hidden=true
  document.querySelector('.scene').append(caption)
  document.querySelector('main').append(root)
  const actions=make('div','actions'),exit=make('button','','캐릭터 선택'),play=make('button','accent')
  exit.id='storyBack'
  play.id='storyGo'
  exit.onclick=back
  play.onclick=go
  actions.append(exit,play)
  root.append(body,actions)
  const hidden=hide=>{root.hidden=caption.hidden=hide}

  function read(hero,difficulty){
    if(!pages.has(hero))pages.set(hero,chapters(hero))
    const route=pages.get(hero),count=route.length
    const {index}=saves.load(hero,difficulty),done=index===count
    const number=index+1,script=done?ending(hero):route[index]
    return {hero,difficulty,route,index,count,script,done,
      rival:route[Math.min(index,count-1)].rival,
      label:done?'ENDING':'CH. '+two(number)+' / '+two(count),
      action:done?'엔딩 다시 보기':index?'제'+number+'장 이어하기':'스토리 시작',
      hour:done?2:index===0?0:1}
  }

  function speech(id,text,me){
    const {name,color}=roster[id-1]
    const row=make('div','speech'+(me?' hero':'')),img=make('img'),line=make('div')
    img.src=portrait(id)
    img.alt=''
    img.draggable=false
    img.style.setProperty('--tone',color)
    line.append(make('b','',name),make('p','',text))
    row.append(img,line)
    return row
  }
  function show({index,route,done,difficulty,script,hero,rival,label}){
    hidden(false)
    root.dataset.index=index
    const head=make('div','folio'),trail=make('ol','trail')
    head.append(make('b','',label),make('span','',['쉬움','보통','어려움'][difficulty]))
    trail.setAttribute('aria-label','진행 상황')
    route.forEach(({title},i)=>{
      const stop=make('li',i<index?'won':'')
      stop.setAttribute('aria-label','제'+(i+1)+'장 '+(i>index?'잠김':title+(i<index?' 완료':'')))
      if(i===index)stop.setAttribute('aria-current','step')
      trail.append(stop)
    })
    title.textContent=script.title
    const lines=make('div','lines')
    if(!done)lines.append(speech(rival,script.foe,false))
    lines.append(speech(hero,script.hero,true))
    const note=make('p','save')
    if(done)note.append(icon(Check))
    note.append(!saves.persistent?'저장이 차단되어 이 페이지에서만 이어집니다.':
      done?'다섯 장을 모두 마쳤습니다.':'승리하면 이 브라우저에 자동 저장됩니다.')
    body.replaceChildren(head,trail,title,make('p','narration',script.scene),lines,note)
    play.replaceChildren(done?'처음부터 다시':'대전 시작',icon(done?RotateCcw:ArrowRight))
    body.scrollTop=0
    title.focus({preventScroll:true})
  }
  return {read,show,hide:()=>hidden(true),
    won:({hero,difficulty,index})=>saves.win(hero,difficulty,index),
    restart:({hero,difficulty})=>saves.restart(hero,difficulty),
    get persistent(){return saves.persistent},
    cleared:(hero,difficulty)=>saves.load(hero,difficulty).cleared}
}
