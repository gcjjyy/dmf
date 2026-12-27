import './story.css'
import {createElement,MapPin,RotateCcw,Star,Trophy,X} from 'lucide'
import {make} from './hud.js'
import {roster} from './roster.js'
import {chapters,storyTitle} from './story-script.js'
import {flight} from './flight.js'
import {tour} from './world.js'
import {storyProgress} from './story-progress.js'

const icon=shape=>createElement(shape,{'aria-hidden':'true'})
const name=id=>roster[id-1].name

// The map leads directly into the fight. The schedule is available from
// the picker and doubles as the results sheet after the sixth victory.
export function storyBook({back,arrive,cue,visit}){
  const saves=storyProgress(),journey=flight({arrive,cue})
  const sheet=make('dialog'),heading=make('h2'),score=make('div','score')
  const close=make('button'),trail=make('ol','trail'),footer=make('div','actions')
  const exit=make('button','','캐릭터 선택'),restart=make('button','accent','처음부터 다시')
  const note=make('p','save','저장이 차단되어 이 페이지에서만 이어집니다.')
  sheet.id='storyJournal'
  heading.id='journalTitle'
  sheet.setAttribute('aria-labelledby',heading.id)
  close.id='closeItinerary'
  close.setAttribute('aria-label','닫기')
  close.append(icon(X))
  trail.setAttribute('aria-label','도시별 진행 상황')
  exit.id='storyBack'
  restart.id='storyGo'
  restart.prepend(icon(RotateCcw))
  footer.append(exit,restart)
  sheet.append(heading,close,score,trail,note,footer)
  document.body.append(sheet)

  function read(hero,difficulty,visitIndex){
    const route=chapters(hero),count=route.length
    const {index:checkpoint,stamps=0}=saves.load(hero,difficulty)
    const revisit=Number.isInteger(visitIndex)&&visitIndex>=0&&visitIndex<checkpoint
    const index=revisit?visitIndex:checkpoint,done=index===count
    const stage=Math.min(index,count-1),place=tour[stage],script=route[stage]
    return {hero,difficulty,route,index,count,script,done,place,stamps,checkpoint,
      revisit,rival:script.rival,label:script.round,
      action:done?'우승 기록':index?script.round+' 이어하기':'스토리 시작',
      hour:done?2:place.hour}
  }

  function hide(){
    sheet.close()
    journey.close()
  }
  function closeItinerary(){
    sheet.close()
    if(sheet.classList.contains('champion'))back()
  }
  close.onclick=exit.onclick=closeItinerary
  sheet.oncancel=e=>{e.preventDefault();closeItinerary()}
  sheet.onclick=e=>{if(e.target===sheet)closeItinerary()}

  function itinerary({hero,difficulty,route,checkpoint,stamps,count,done}){
    sheet.classList.toggle('champion',done)
    heading.replaceChildren(icon(done?Trophy:MapPin),storyTitle+(done?' 우승':' 여정'))
    const earned=tour.filter((_,i)=>stamps&(1<<i)).length
    score.replaceChildren(make('b','',name(hero)),make('span','',checkpoint+'승'),icon(Star),'도시 도장 '+earned+' / '+count)
    trail.replaceChildren()
    route.forEach(({round,rival},i)=>{
      const stop=make('li'),completed=i<checkpoint,stamped=!!(stamps&(1<<i))
      const city=make(completed?'button':'div')
      if(completed)city.onclick=()=>{sheet.close();visit(i)}
      if(i===checkpoint)stop.setAttribute('aria-current','step')
      const info=make('span','stopInfo')
      info.append(make('b','',tour[i].name),make('span','',i>checkpoint?'잠김':name(rival)))
      const goal=make('span','goal',tour[i].task)
      goal.prepend(icon(Star))
      if(stamped){
        goal.classList.add('earned')
        goal.setAttribute('aria-label',tour[i].task+' 도장 획득')
      }
      city.append(make('b','stage',round),info,goal,make('em','',completed?'재방문':i===checkpoint?'현재':''))
      stop.append(city)
      trail.append(stop)
    })
    footer.hidden=!done
    note.hidden=saves.persistent
    restart.onclick=()=>{
      sheet.close()
      saves.restart(hero,difficulty)
      visit()
    }
    sheet.showModal()
    close.focus({preventScroll:true})
    trail.scrollTop=0
  }

  function keydown(e,arrow){
    const at=document.activeElement
    if(arrow){
      const buttons=[...sheet.querySelectorAll('button')].filter(el=>el.offsetWidth)
      const i=buttons.indexOf(at),step=arrow[0]+arrow[1]
      buttons[(i+step+buttons.length)%buttons.length].focus({focusVisible:true})
    }else if(e.key==='Enter'||e.code==='Space'){
      if(!e.repeat&&at.tagName==='BUTTON')at.click()
    }else return
    e.preventDefault()
  }
  return {
    read,hide,itinerary,keydown,closeItinerary,
    show:chapter=>chapter.done?itinerary(chapter):journey.open(chapter),
    get open(){return sheet.open},
    get flying(){return journey.active},land:journey.land,
    won:(c,earned)=>saves.win(c.hero,c.difficulty,c.index,earned),
    get persistent(){return saves.persistent},
    cleared:(hero,difficulty)=>saves.load(hero,difficulty).cleared
  }
}
