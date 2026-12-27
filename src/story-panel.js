import './story.css'
import {createElement,Plane,ArrowRight,RotateCcw,Check,Star,Trophy} from 'lucide'
import {make} from './hud.js'
import {roster} from './roster.js'
import {chapters,ending,storyTitle} from './story-script.js'
import {flight} from './flight.js'
import {tour} from './world.js'
import {storyProgress} from './story-progress.js'

const two=n=>String(n).padStart(2,'0')
const icon=shape=>createElement(shape,{'aria-hidden':'true'})
const pages=new Map()

// Keep selection separate from the CPU and training opponent. The same save
// determines the preview, the person on the rooftop and the next fight.
export function storyBook({portrait,back,go,cue,visit}){
  const saves=storyProgress()
  const root=make('aside'),caption=make('div'),body=make('div','page'),title=make('h1')
  root.id='storyPanel'
  caption.id='storyScene'
  title.id='storyHeading'
  title.tabIndex=-1
  root.setAttribute('aria-labelledby',title.id)
  const replay=make('button')
  replay.id='flightReplay'
  replay.title='비행 지도 다시 보기'
  replay.setAttribute('aria-label',replay.title)
  replay.append(icon(Plane),'지도')
  const journey=flight({portrait,cue,arrive(){
    hidden(false)
    title.focus({preventScroll:true})
  }})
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

  function read(hero,difficulty,revisit){
    if(!pages.has(hero))pages.set(hero,chapters(hero))
    const route=pages.get(hero),count=route.length
    const {index:checkpoint,stamps=0}=saves.load(hero,difficulty)
    const index=Number.isInteger(revisit)&&revisit>=0&&revisit<checkpoint?revisit:checkpoint
    const done=index===count
    const place=tour[Math.min(index,count-1)]
    const number=index+1,script=done?ending(hero):route[index]
    return {hero,difficulty,route,index,count,script,done,place,stamps,checkpoint,
      rival:route[Math.min(index,count-1)].rival,
      label:done?'ENDING':number===count?'FINAL':'CH. '+two(number)+' / '+two(count),
      action:done?'엔딩 다시 보기':index?'제'+number+'장 이어하기':'스토리 시작',
      hour:done?2:place.hour}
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
  function show(chapter){
    const {index,route,done,difficulty,script,hero,rival,label,place,stamps,checkpoint}=chapter
    const city=make('div')
    city.append(make('small','',done?'WORLD CHAMPION':place.en+'  /  '+place.country),
      make('strong','',done?roster[hero-1].name+' · '+place.venue:place.name+' · '+place.venue))
    caption.replaceChildren(city)
    if(!done)caption.append(replay)
    const depart=()=>{hidden(true);journey.open(chapter)}
    replay.onclick=depart
    root.dataset.index=index
    const head=make('div','folio'),trail=make('ol','trail')
    head.append(make('b','',label),make('strong','',script.story),make('span','',['쉬움','보통','어려움'][difficulty]))
    trail.setAttribute('aria-label','진행 상황')
    route.forEach(({title},i)=>{
      const stop=make('li',i<checkpoint?'won':'')
      const stamped=stamps&(1<<i)
      const chip=make(i<checkpoint&&i!==index?'button':'span','',tour[i].name)
      if(chip.tagName==='BUTTON')chip.onclick=()=>visit(i)
      if(stamped){stop.classList.add('stamped');chip.append(icon(Star))}
      chip.setAttribute('aria-label',tour[i].name+' '+(i>checkpoint?'잠김':title+(i<checkpoint?' 다시 도전':''))+(stamped?' 도장 획득':''))
      stop.append(chip)
      stop.title=tour[i].task
      if(i===index)stop.setAttribute('aria-current','step')
      trail.append(stop)
    })
    title.textContent=script.title
    const lines=make('div','lines')
    if(!done)lines.append(speech(rival,script.foe,false))
    lines.append(speech(hero,script.hero,true))
    const note=make('p','save')
    const mission=make('div','mission')
    const count=route.filter((_,i)=>stamps&(1<<i)).length
    mission.append(icon(done?Trophy:stamps&(1<<index)?Check:Star),make('b','',done?storyTitle:'도시 도장'),
      make('span','',done?'우승  ·  도장 '+count+' / '+route.length:place.task))
    if(done)note.append(icon(Check))
    note.append(!saves.persistent?'저장이 차단되어 이 페이지에서만 이어집니다.':
      checkpoint?'지나온 도시를 누르면 기록을 유지하며 다시 도전합니다.':'도장 과제는 선택입니다. 승리하면 자동 저장됩니다.')
    body.replaceChildren(head,trail,title,make('p','narration',script.scene),lines,mission,note)
    play.replaceChildren(done?'처음부터 다시':'대전 시작',icon(done?RotateCcw:ArrowRight))
    body.scrollTop=0
    if(done){hidden(false);title.focus({preventScroll:true})}
    else depart()
  }
  return {read,show,hide(){journey.close();hidden(true)},
    get flying(){return journey.active},land:journey.land,
    won:({hero,difficulty,index},earned)=>saves.win(hero,difficulty,index,earned),
    restart:({hero,difficulty})=>saves.restart(hero,difficulty),
    get persistent(){return saves.persistent},
    cleared:(hero,difficulty)=>saves.load(hero,difficulty).cleared}
}
