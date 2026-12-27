import './story.css'
import {createElement,Plane,ArrowRight,RotateCcw,BookOpen,Star,Play,ChevronsRight,X,MapPin,Footprints} from 'lucide'
import {make,calm} from './hud.js'
import {roster} from './roster.js'
import {chapters,ending,novelFor} from './story-script.js'
import {dialogue,partner,speaker,unfoldLines} from './story-dialogue.js'
import {castCamera} from './story-cast.js'
import {flight} from './flight.js'
import {tour} from './world.js'
import {storyProgress} from './story-progress.js'

const two=n=>String(n).padStart(2,'0')
const icon=shape=>createElement(shape,{'aria-hidden':'true'})
const name=id=>typeof id==='number'?roster[id-1].name:id
function button(id,label,shape){
  const el=make('button')
  el.id=id
  el.setAttribute('aria-label',label)
  if(shape)el.append(icon(shape))
  el.append(make('span','',label))
  return el
}

export function storyBook({portrait,back,go,cue,visit}){
  const saves=storyProgress()
  const root=make('section'),header=make('div','episode'),titles=make('div','titles')
  const title=make('h1'),series=make('div','series'),location=make('div','venue')
  const replay=button('flightReplay','지도',Plane),trip=button('itinerary','여정',Footprints)
  const cast=make('div','cast'),left=make('div','lead'),right=make('div','guest')
  const shoot=castCamera(),pairing=make('div','pairing')
  const panel=make('div','dialogue'),box=make('div','words'),tag=make('strong','speaker'),line=make('p')
  const count=make('span','counter'),mission=make('div','mission'),options=make('div','answers')
  const actions=make('div','actions'),log=button('storyLog','대화록',BookOpen)
  const auto=button('storyAuto','자동',Play),skip=button('storySkip','건너뛰기',ChevronsRight)
  const play=make('button','accent'),note=make('p','save')
  root.id='storyPanel'
  title.id='storyHeading'
  title.tabIndex=-1
  root.setAttribute('aria-labelledby',title.id)
  location.id='storyScene'
  titles.append(series,title,location)
  header.append(titles,replay,trip)
  cast.setAttribute('aria-hidden','true')
  cast.append(left,right)
  box.setAttribute('aria-live','polite')
  box.setAttribute('aria-atomic','true')
  box.append(tag,line)
  play.id='storyGo'
  auto.setAttribute('aria-pressed','false')
  actions.append(log,auto,skip,mission,play)
  panel.append(note,options,pairing,box,count,actions)
  root.append(header,cast,panel)
  root.hidden=true
  document.querySelector('main').append(root)

  const sheet=make('dialog'),heading=make('h2'),contents=make('div','entries')
  const close=button('closeStoryLog','닫기',X),exit=button('storyBack','캐릭터 선택')
  sheet.id='storyJournal'
  heading.id='journalTitle'
  sheet.setAttribute('aria-labelledby',heading.id)
  sheet.append(heading,close,contents,exit)
  document.body.append(sheet)
  close.onclick=()=>sheet.close()
  exit.onclick=back
  const closeLog=()=>{if(sheet.open){sheet.close();return true}return false}
  let chapter,novel,lines,flashback,rival,position,choosing
  let timer=0,frame=0,reading=false,automatic=false
  function stop(){
    clearTimeout(timer)
    cancelAnimationFrame(frame)
  }
  function toggle(on){
    automatic=on
    auto.setAttribute('aria-pressed',String(on))
    clearTimeout(timer)
    if(on&&!reading)schedule()
  }
  function hide(){
    stop();toggle(false);closeLog();journey.close()
    root.hidden=true
  }
  const journey=flight({portrait,cue,arrive(){
    root.hidden=false
    render()
  }})
  function depart(){
    stop()
    root.hidden=true
    journey.open(chapter)
  }
  replay.onclick=depart

  function read(hero,difficulty,visitIndex){
    const route=chapters(hero),count=route.length
    const {index:checkpoint,stamps=0,choices='',line=0,after}=saves.load(hero,difficulty)
    const revisit=Number.isInteger(visitIndex)&&visitIndex>=0&&visitIndex<checkpoint
    const index=revisit?visitIndex:after?checkpoint-1:checkpoint
    const done=index===count,phase=done?'end':after&&!revisit?'post':'pre'
    const place=tour[Math.min(index,count-1)]
    const number=index+1,script=done?ending(hero,choices):route[index]
    return {hero,difficulty,route,index,count,script,done,place,stamps,checkpoint,
      phase,revisit,choices,line:revisit?0:line,rival:route[Math.min(index,count-1)].rival,
      label:done?'ENDING':script.round,
      action:done?'엔딩 다시 보기':after?'제'+number+'장 뒷이야기':index||line?'제'+number+'장 이어하기':'스토리 시작',
      hour:done?2:place.hour}
  }

  function sequence(scene){
    if(scene.history.length)return scene.history[0].lines
    // A distinct ring entrance belongs to the match, never to a flashback
    // or epilogue. Fast-forward must stop for it even on a rematch.
    return chapter.phase==='pre'?[...scene.lines,{faceoff:true}]:scene.lines
  }
  function prepare(){
    const scene=dialogue(novel,chapter)
    flashback=scene.history[0]
    lines=sequence(scene)
    rival=flashback?.rival||chapter.rival
    const {phase,index,script,place,done,hero,choices,stamps}=chapter
    const step=flashback?.memory??index
    const stage=flashback?tour[step]:place
    const part=flashback?'회상':done?'ENDING '+(scene.branch?'B':'A'):phase==='post'?script.round+' 종료':script.round
    root.dataset.index=index
    root.dataset.phase=phase
    series.replaceChildren(make('b','',part),script.story)
    title.textContent=flashback?chapter.route[step].title:done?ending(hero,choices).title:script.title
    location.replaceChildren(icon(MapPin),stage.name+' · '+stage.venue)
    replay.hidden=done||!!flashback
    mission.replaceChildren(icon(Star),done?'도시 도장 '+tour.filter((_,i)=>stamps&(1<<i)).length+' / 6':place.task)
    mission.hidden=!!flashback||phase==='post'
    if(phase==='pre'&&!flashback){
      pairing.replaceChildren(make('strong','',name(hero)),make('i','','VS'),make('strong','',name(rival)))
    }
    const unanswered=lines.findIndex(l=>l.pick!==undefined&&choices[l.pick]===undefined)
    position=Math.min(chapter.line,unanswered<0?lines.length-1:unanswered)
  }
  function show(next){
    chapter=next
    novel=novelFor(chapter.hero)
    prepare()
    if(chapter.phase==='pre'&&!flashback&&!position)return depart()
    root.hidden=false
    render()
  }
  function bookmark(){
    // Let a completed ending play from the first line when opened again.
    const finished=chapter.done&&position===lines.length-1
    if(!chapter.revisit)saves.bookmark(chapter.hero,chapter.difficulty,chapter.index,chapter.phase,flashback||finished?0:position,chapter.choices)
    note.hidden=saves.persistent
    note.textContent=note.hidden?'':'저장이 차단되어 이 페이지에서만 이어집니다.'
  }
  function answer(pick,value){
    chapter.choices=chapter.choices.slice(0,pick)+value
    if(flashback){
      chapter.line=0
      prepare()
      bookmark()
      if(!flashback&&chapter.phase==='pre')return depart()
    }else{
      lines=sequence(dialogue(novel,chapter))
      position++
    }
    render()
  }

  function portraitPose(node,id,mood,dim){
    const pose=id+'-'+mood
    if(node.dataset.pose!==pose){
      node.dataset.pose=pose
      node.replaceChildren(shoot(id,mood,node===left?'lead':'guest'))
    }
    node.classList.toggle('quiet',dim)
  }
  function pose({who,mood,match}){
    const hero=chapter.hero
    const guest=partner(lines,position,hero,rival,chapter.phase)
    right.hidden=!guest
    cast.classList.toggle('solo',!guest)
    portraitPose(left,hero,match?'ready':who===hero?mood:'neutral',!!who&&who!==hero)
    if(guest)portraitPose(right,guest,match?'ready':who===guest?mood:'neutral',!!who&&who!==guest)
    root.dataset.side=who===hero?'left':who===guest?'right':'narrator'
  }
  function schedule(){
    if(!automatic||choosing||position===lines.length-1||root.hidden)return
    timer=setTimeout(()=>{
      if(document.hidden||sheet.open)return toggle(false)
      position++
      render()
    },1300+line.textContent.length*67)
  }
  function type(text,instant){
    line.setAttribute('aria-label',text)
    const words=make('span'),rest=make('span')
    words.setAttribute('aria-hidden','true')
    rest.setAttribute('aria-hidden','true')
    rest.style.visibility='hidden'
    line.replaceChildren(words,rest)
    reading=!instant&&!calm.matches
    if(!reading){
      words.textContent=text
      return schedule()
    }
    const start=performance.now()
    function write(now){
      const n=1+Math.floor((now-start)/26)
      words.textContent=text.slice(0,n)
      rest.textContent=text.slice(n)
      if(n<text.length)frame=requestAnimationFrame(write)
      else{reading=false;schedule()}
    }
    write(start)
  }
  function lastLabel(){
    if(chapter.phase==='post')return chapter.revisit?'여정 복귀':chapter.index===chapter.count-1?'엔딩 보기':'다음 도시'
    return chapter.done?'여정 마치기':'대전 시작'
  }
  function render(instant=false){
    stop()
    const item=lines[position],last=position===lines.length-1
    choosing=item.pick!==undefined&&chapter.choices[item.pick]===undefined
    if(choosing||last)toggle(false)
    const current=choosing?lines[position-1]:item
    const match=!!current.faceoff
    const speech=match?{match,text:chapter.script.stakes}:current.pick===undefined?speaker(current,chapter.hero,rival):
      {who:'나의 선택',text:current.options[chapter.choices[current.pick]]}
    pose(speech)
    root.classList.toggle('faceoff',match)
    pairing.hidden=!match
    tag.textContent=match?chapter.place.name+'  ·  '+chapter.script.round:name(speech.who)||name(chapter.hero)+'  ·  독백'
    const length=lines.length-(lines.at(-1).faceoff?1:0)
    count.textContent=match?'2라운드 선취  ·  패자 탈락':choosing?'선택 '+(item.pick+1)+' / 3':two(position+1)+' / '+two(length)
    options.hidden=!choosing
    options.replaceChildren()
    if(choosing)item.options.forEach((label,i)=>{
      const option=make('button')
      option.append(make('b','',String(i+1)),label)
      option.onclick=()=>answer(item.pick,i)
      options.append(option)
    })
    play.hidden=choosing
    const enter=lines[position+1]?.faceoff
    play.replaceChildren(last?lastLabel():enter?'링으로':'다음',icon(last&&chapter.done?RotateCcw:ArrowRight))
    skip.disabled=auto.disabled=choosing||last
    root.classList.toggle('question',choosing)
    root.classList.toggle('last',last&&!choosing)
    bookmark()
    type(speech.text,instant||choosing||match)
    title.focus({preventScroll:true})
  }
  function advance(allowLeave){
    if(choosing||sheet.open||root.hidden)return
    if(reading)return render(true)
    if(position===lines.length-1){
      if(allowLeave){
        if(chapter.done)return journal(true)
        go()
      }
      return
    }
    position++
    render()
  }
  play.onclick=()=>advance(true)
  box.onclick=cast.onclick=()=>advance(false)
  auto.onclick=()=>{toggle(!automatic);title.focus({preventScroll:true})}
  skip.onclick=()=>{
    toggle(false)
    const next=lines.findIndex((item,i)=>i>position&&item.pick!==undefined&&chapter.choices[item.pick]===undefined)
    position=next<0?lines.length-1:next
    render(true)
  }
  function itinerary(){
    const {index,route,checkpoint,stamps,phase,choices}=chapter
    const trail=make('ol','trail')
    trail.setAttribute('aria-label','진행 상황')
    route.forEach(({title},i)=>{
      const stop=make('li'),stamped=stamps&(1<<i),completed=i<checkpoint
      const canVisit=completed&&i!==index
      const chip=make(canVisit?'button':'div')
      if(canVisit)chip.onclick=()=>visit(i)
      chip.append(make('b','',route[i].round+'  '+tour[i].name),make('span','',i>checkpoint?'잠김':title))
      if(stamped)chip.append(icon(Star))
      chip.append(make('em','',i===index?'현재':completed?'재방문':i===checkpoint?'다음':''))
      if(i===index)stop.setAttribute('aria-current','step')
      stop.append(chip)
      if(choices[i/2]!==undefined){
        const question=novel.bouts[i].pre.find(l=>l.pick!==undefined)
        stop.append(make('p','','선택 · '+question.options[choices[i/2]]))
      }
      trail.append(stop)
    })
    contents.append(trail)
    if(phase==='end'){
      const restart=button('newStory','도장을 유지하고 처음부터 다시',RotateCcw)
      restart.onclick=()=>{sheet.close();go()}
      contents.append(restart)
    }else if(chapter.revisit){
      const resume=button('resumeStory','여정 복귀',ArrowRight)
      resume.onclick=()=>visit()
      contents.append(resume)
    }
  }
  function history(){
    const {hero,index,phase,choices,route}=chapter
    function add(items,other){
      for(const item of items){
        if(item.faceoff)continue
        if(item.pick!==undefined){
          if(choices[item.pick]!==undefined)contents.append(make('p','chosen','선택 · '+item.options[choices[item.pick]]))
          continue
        }
        const {who,text}=speaker(item,hero,other),entry=make('p')
        if(who)entry.append(make('b',who===hero?'me':'',name(who)))
        entry.append(text)
        contents.append(entry)
      }
    }
    if(!flashback)for(let i=0;i<=index&&i<route.length;i++){
      contents.append(make('h3','',tour[i].name+' · '+route[i].title))
      if(i===index&&phase==='pre')break
      add(unfoldLines(novel.bouts[i].pre,choices),route[i].rival)
      if(i!==index)add(unfoldLines(novel.bouts[i].post,choices),route[i].rival)
    }
    if(flashback||chapter.done)contents.append(make('h3','',title.textContent))
    add(lines.slice(0,position+1),rival)
  }
  function journal(travel){
    toggle(false)
    if(reading)render(true)
    heading.textContent=travel?chapter.script.story:'대화록'
    contents.replaceChildren()
    if(travel)itinerary()
    else history()
    sheet.showModal()
    close.focus({preventScroll:true})
    contents.scrollTop=travel?0:contents.scrollHeight
  }
  trip.onclick=()=>journal(true)
  log.onclick=()=>journal(false)
  sheet.onclick=e=>{if(e.target===sheet)sheet.close()}
  sheet.onclose=()=>{if(!root.hidden)title.focus({preventScroll:true})}
  function keydown(e,arrow){
    const at=document.activeElement
    if(arrow){
      const buttons=[...(sheet.open?sheet:root).querySelectorAll('button:enabled')].filter(el=>el.offsetWidth)
      const step=arrow[0]+arrow[1]
      const i=buttons.indexOf(at)
      const target=i<0?(choosing?options.firstChild:play):buttons[(i+step+buttons.length)%buttons.length]
      target?.focus({focusVisible:true})
    }else if(e.key==='Enter'||e.code==='Space'){
      if(!e.repeat){
        if(at.tagName==='BUTTON')at.click()
        else if(choosing)options.firstChild.focus({focusVisible:true})
        else advance(true)
      }
    }else if(!sheet.open&&choosing&&['1','2'].includes(e.key)){
      if(!e.repeat)options.children[Number(e.key)-1].click()
    }else return
    e.preventDefault()
  }
  return {read,show,hide,keydown,closeLog,
    get memoryCity(){return flashback&&tour[flashback.memory]},
    get flying(){return journey.active},land:journey.land,
    won:(c,earned)=>{
      const next=saves.win(c.hero,c.difficulty,c.index,earned,c.choices)
      c.stamps=next.stamps||0
      c.checkpoint=next.index
    },
    continue:c=>{if(!c.revisit)saves.continue(c.hero,c.difficulty,c.index)},
    restart:({hero,difficulty})=>saves.restart(hero,difficulty),
    get persistent(){return saves.persistent},
    cleared:(hero,difficulty)=>saves.load(hero,difficulty).cleared}
}
