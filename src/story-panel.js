import './story.css'
import {createElement,Plane,ArrowRight,RotateCcw,Star,Trophy,X,MapPin,Footprints} from 'lucide'
import {make} from './hud.js'
import {roster} from './roster.js'
import {chapters,ending} from './story-script.js'
import {castCamera} from './story-cast.js'
import {flight} from './flight.js'
import {tour} from './world.js'
import {storyProgress} from './story-progress.js'

const icon=shape=>createElement(shape,{'aria-hidden':'true'})
const name=id=>roster[id-1].name
function button(id,label,shape){
  const el=make('button')
  el.id=id
  el.setAttribute('aria-label',label)
  if(shape)el.append(icon(shape))
  el.append(make('span','',label))
  return el
}

export function storyBook({portrait,back,go,cue,visit}){
  const saves=storyProgress(),shoot=castCamera()
  const root=make('section'),header=make('div','episode'),titles=make('div','titles')
  const title=make('h1'),series=make('div','series'),location=make('div','venue')
  const replay=button('flightReplay','지도',Plane),trip=button('itinerary','여정',Footprints)
  const cast=make('div','cast'),left=make('div','lead'),right=make('div','guest')
  const pairing=make('div','pairing'),panel=make('div','matchInfo'),summary=make('p','summary')
  const mission=make('div','mission'),rules=make('span','rules')
  const play=make('button','accent'),note=make('p','save','저장이 차단되어 이 페이지에서만 이어집니다.')
  root.id='storyPanel'
  title.id='storyHeading'
  root.setAttribute('aria-labelledby',title.id)
  location.id='storyScene'
  titles.append(series,title,location)
  header.append(titles,replay,trip)
  cast.setAttribute('aria-hidden','true')
  cast.append(left,right)
  play.id='storyGo'
  panel.append(pairing,summary,mission,rules,play,note)
  root.append(header,cast,panel)
  root.hidden=true
  document.querySelector('main').append(root)

  const sheet=make('dialog'),heading=make('h2'),contents=make('div','entries')
  const close=button('closeItinerary','닫기',X),exit=button('storyBack','캐릭터 선택')
  sheet.id='storyJournal'
  heading.id='journalTitle'
  sheet.setAttribute('aria-labelledby',heading.id)
  sheet.append(heading,close,contents,exit)
  document.body.append(sheet)
  close.onclick=()=>sheet.close()
  exit.onclick=back
  function closeItinerary(){
    if(!sheet.open)return false
    sheet.close()
    return true
  }
  let chapter
  const journey=flight({portrait,cue,arrive:showCard})
  function hide(){
    closeItinerary()
    journey.close()
    root.hidden=true
  }
  function depart(){
    root.hidden=true
    journey.open(chapter)
  }
  replay.onclick=depart

  function read(hero,difficulty,visitIndex){
    const route=chapters(hero),count=route.length
    const {index:checkpoint,stamps=0}=saves.load(hero,difficulty)
    const revisit=Number.isInteger(visitIndex)&&visitIndex>=0&&visitIndex<checkpoint
    const index=revisit?visitIndex:checkpoint,done=index===count
    const stage=Math.min(index,count-1),place=tour[stage]
    const script=done?ending(hero):route[index]
    return {hero,difficulty,route,index,count,script,done,place,stamps,checkpoint,
      revisit,rival:route[stage].rival,label:done?'우승':script.round,
      action:done?'우승 기록':index?script.round+' 이어하기':'스토리 시작',
      hour:done?2:place.hour}
  }

  function show(next){
    chapter=next
    if(chapter.done)showCard()
    else depart()
  }
  function showCard(){
    const {index,script,place,done,hero,rival,stamps,count,label}=chapter
    root.className=done?'champion':'faceoff'
    root.dataset.index=index
    series.replaceChildren(make('b','',label),script.story)
    title.textContent=script.title
    location.replaceChildren(icon(MapPin),place.name+' · '+place.venue)
    replay.hidden=done
    left.replaceChildren(shoot(hero,done?'champion':'lead'))
    right.hidden=done
    right.replaceChildren()
    pairing.replaceChildren(make('strong','',name(hero)))
    if(done){
      pairing.firstChild.prepend(icon(Trophy))
      rules.textContent=count+'개 도시 제패'
      summary.textContent=script.summary
      mission.replaceChildren(icon(Star),'도시 도장 '+tour.filter((_,i)=>stamps&(1<<i)).length+' / '+count)
    }else{
      right.append(shoot(rival,'guest'))
      pairing.append(make('i','','VS'),make('strong','',name(rival)))
      rules.textContent='2라운드 선취'
      summary.textContent=script.stakes
      mission.replaceChildren(icon(Star),place.task)
    }
    play.replaceChildren(done?'처음부터 다시':'대전 시작',icon(done?RotateCcw:ArrowRight))
    note.hidden=saves.persistent
    root.hidden=false
    play.focus({preventScroll:true})
  }
  play.onclick=go

  function itinerary(){
    const {index,route,checkpoint,stamps,revisit,script}=chapter
    heading.textContent=script.story+' · 여정'
    const trail=make('ol','trail')
    trail.setAttribute('aria-label','진행 상황')
    route.forEach(({round,rival},i)=>{
      const stop=make('li'),stamped=stamps&(1<<i),completed=i<checkpoint
      const canVisit=completed&&i!==index
      const chip=make(canVisit?'button':'div')
      if(canVisit)chip.onclick=()=>visit(i)
      chip.append(make('b','',round+'  '+tour[i].name),make('span','',i>checkpoint?'잠김':name(rival)))
      if(stamped){
        const star=icon(Star)
        star.removeAttribute('aria-hidden')
        star.setAttribute('aria-label','도장 획득')
        chip.append(star)
      }
      chip.append(make('em','',i===index?'현재':completed?'재방문':i===checkpoint?'다음':''))
      if(i===index)stop.setAttribute('aria-current','step')
      stop.append(chip)
      trail.append(stop)
    })
    contents.replaceChildren(trail)
    if(revisit){
      const resume=button('resumeStory','여정 복귀',ArrowRight)
      resume.onclick=()=>visit()
      contents.append(resume)
    }
    sheet.showModal()
    close.focus({preventScroll:true})
    contents.scrollTop=0
  }
  trip.onclick=itinerary
  sheet.onclick=e=>{if(e.target===sheet)sheet.close()}
  function keydown(e,arrow){
    const at=document.activeElement
    if(arrow){
      const buttons=[...(sheet.open?sheet:root).querySelectorAll('button:enabled')].filter(el=>el.offsetWidth)
      const step=arrow[0]+arrow[1]
      const i=buttons.indexOf(at)
      const target=i<0?(sheet.open?close:play):buttons[(i+step+buttons.length)%buttons.length]
      target.focus({focusVisible:true})
    }else if(e.key==='Enter'||e.code==='Space'){
      if(!e.repeat){
        if(at.tagName==='BUTTON')at.click()
        else if(!sheet.open)play.click()
      }
    }else return
    e.preventDefault()
  }
  return {read,show,hide,keydown,closeItinerary,
    get flying(){return journey.active},land:journey.land,
    won:(c,earned)=>saves.win(c.hero,c.difficulty,c.index,earned),
    restart:({hero,difficulty})=>saves.restart(hero,difficulty),
    get persistent(){return saves.persistent},
    cleared:(hero,difficulty)=>saves.load(hero,difficulty).cleared}
}
