import './brand.css'
import './battle.css'
import './lobby.css'
import './guide.css'
import './training.css'
import {createElement, Users, Trophy, LogOut, Volume2, VolumeX, Pause, Maximize, Minimize, Bot, Globe, BookOpen, MapPin, Target, SlidersHorizontal, X, ArrowRight, ArrowLeft, ArrowUp, ArrowDown} from 'lucide'
import {arena} from './arena.js'
import {createMatch,stepMatch} from './combat.js'
import {cpuInput} from './cpu.js'
import {controls} from './controls.js'
import {covered,hud} from './hud.js'
import {keypad} from './pad.js'
import {primer,dismiss} from './primer.js'
import {connect} from './netplay.js'
import {pacer,snapshot as keep,tween} from './pace.js'
import {createPredictor} from './predict.js'
import {roster,fighterId} from './roster.js'
import {movelist} from './movelist.js'
import {wordsOf} from './kits/shows.js'
import {typeset} from './arena-brushes.js'
import {cue,demonstrate,listen,music,ring,soundOn,soundPanel} from './impact.js'
import {createLobby} from './lobby.js'
import {createGuidePanel} from './guide-panel.js'
import {createTrainingPanel} from './training-panel.js'
import {track,challenge} from './world.js'
import {storyBook} from './story-panel.js'
import {storyScene} from './story-scene.js'
import {standoff} from './story-clash.js'
import {bout} from './story-lines.js'

const $=id=>document.getElementById(id)
const icons={Users,Trophy,LogOut,Volume2,VolumeX,Pause,Maximize,Minimize,Bot,Globe,BookOpen,MapPin,Target,SlidersHorizontal,X,ArrowRight,ArrowLeft,ArrowUp,ArrowDown}
const icon=name=>createElement(icons[name],{'aria-hidden':'true'})
document.querySelectorAll('[data-icon]').forEach(el=>el.replaceWith(icon(el.dataset.icon)))
const press=(element,value)=>element.setAttribute('aria-pressed',value)
const portraits=import.meta.glob('./portraits/*.webp',{eager:true,import:'default'})
const portrait=id=>portraits['./portraits/'+id+'.webp']
const url=new URL(location.href)
// The browser may refuse storage. It is a convenience, never required.
let saved={}
try{saved=JSON.parse(localStorage.getItem('dmf'))||{}}catch{}
function remember(change){
  Object.assign(saved,change)
  try{localStorage.setItem('dmf',JSON.stringify(saved))}catch{}
}
const known=id=>Number.isInteger(id)&&roster[id-1]?id:0
const storyLink=known(Number(url.searchParams.get('story')))
const picks=[storyLink||fighterId(location.href)||known(saved.fighter)||1,known(saved.rival)||2]
if(picks[0]===picks[1])picks[1]=picks[0]===2?11:2
const stage=arena($('arena'))
const name=id=>roster[id-1].name
const record=({wins,losses})=>wins+'승 '+losses+'패'
const touch=matchMedia('(pointer:coarse)')
// Only online matches need an account.
const ways=['online','cpu','training','story']
let way=storyLink?'story':'online',picker=0,mode='lobby',seat=0
const book=storyBook({back:lobby,arrive:playChapter,cue,visit:openChapter})
const talk=storyScene($('arena').parentElement)
let chapter=null,act=null
const localFight=mode=>mode==='cpu'||mode==='story'||mode==='training'
let difficulty=[0,1,2].includes(saved.difficulty)?saved.difficulty:1
let match,net,paused=false,network=null,joined=false,queued=false,heard=0,silent=false,finished=false,players=null,labels=[],opened=0
let last=0,present=null,pace=pacer(),before=null
// The server has to know as well whom I am going to play.
function choose(id,side=0){
  picks[side]=id
  remember({fighter:picks[0],rival:picks[1]})
  if(!side)people.pick(id)
}
const selectors=roster.map(({id,name,color})=>{
  const b=document.createElement('button')
  b.style.setProperty('--tone',color)
  b.setAttribute('aria-label',name)
  b.innerHTML='<img alt="" draggable="false" src="'+portrait(id)+'"><span>'+name+'</span><i></i>'
  b.onclick=()=>{
    choose(id,picker)
    updatePicker()
  }
  $('choices').append(b)
  return b
})
const levels=[...$('difficulty').querySelectorAll('button')]
function card(i,label,title,detail){
  $('label'+i).textContent=label
  $('name'+i).textContent=title
  $('style'+i).textContent=detail
}
const clock=seconds=>Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0')
function updateStart(){
  const {user,state,waited,asking}=people,online=way==='online'
  const busy=online&&(state==='waiting'||asking)
  $('start').hidden=online&&!user
  $('start').classList.toggle('busy',!!busy)
  $('start').firstElementChild.textContent=way==='story'?chapter.action:way==='training'?'연습 시작':!busy?'대전 시작':
    asking?asking.name+'님의 응답을 기다리는 중':'상대 찾는 중 '+clock(waited)
  $('start').lastElementChild.replaceWith(icon(busy?'X':'ArrowRight'))
  $('start').setAttribute('aria-label',$('start').firstElementChild.textContent+(busy?', 누르면 취소':''))
}
function updatePicker(){
  const online=way==='online',story=way==='story',rival=way==='cpu'?'CPU':'상대'
  if(story)chapter=book.read(picks[0],difficulty)
  const address=new URL(location.href)
  if(story)address.searchParams.set('story',picks[0])
  else address.searchParams.delete('story')
  if(address.href!==location.href)try{history.replaceState(history.state,'',address)}catch{}
  for(const id of ways)press($(id),id===way)
  $('picker').dataset.way=way
  document.querySelector('.picker-title h1').textContent=story?'주인공 선택':'캐릭터 선택'
  $('sides').hidden=online||story
  $('itinerary').hidden=!story
  $('p2').textContent=rival
  press($('p1'),picker===0);press($('p2'),picker===1)
  levels.forEach((button,i)=>press(button,i===difficulty))
  $('difficulty').hidden=way!=='cpu'&&!story
  people.show(online)
  updateStart()
  card(0,story&&chapter.done?'우승':'1P',name(picks[0]),roster[picks[0]-1].style)
  if(online)card(1,'ONLINE',people.state==='waiting'?'상대 찾는 중':'도전자','온라인 상대')
  else if(story)card(1,chapter.label,name(chapter.rival),chapter.place.name+' · '+chapter.place.venue)
  else card(1,rival,name(picks[1]),roster[picks[1]-1].style)
  selectors.forEach((button,i)=>{
    const me=picks[0]===i+1,them=!online&&!story&&picks[1]===i+1
    const cleared=story&&book.cleared(i+1,difficulty)
    button.classList.toggle('clear',cleared)
    button.setAttribute('aria-label',name(i+1)+(cleared?', 스토리 완료':''))
    button.classList.toggle('p1',me)
    button.classList.toggle('p2',them)
    button.lastChild.textContent=me&&them?'VS':me?'1P':them?rival:''
    press(button,picks[picker]===i+1)
  })
  if($('movesInfo').dataset.id!==String(picks[picker])){
    $('movesInfo').dataset.id=picks[picker]
    $('moveList').replaceChildren(movelist(picks[picker],{texts:false}))
  }
  $('gallery').href='/roster.html?fighter='+picks[0]
}
$('p1').onclick=()=>{picker=0;updatePicker()}
$('p2').onclick=()=>{picker=1;updatePicker()}
$('itinerary').onclick=()=>book.itinerary(chapter)
for(const id of ways)$(id).onclick=()=>{way=id;picker=0;updatePicker()}
window.addEventListener('storage',e=>{
  if(mode==='lobby'&&way==='story'&&(!e.key||e.key.startsWith('dmf.story.')))updatePicker()
})
levels.forEach((b,i)=>b.onclick=()=>{difficulty=i;remember({difficulty});updatePicker()})

const view=hud($('hud'))
// Online the picture is ahead of the server. Health and words wait for its word.
function updateHUD(s){
  keys.update(view.update(s,{seat,labels,confirmed:network?.state}))
  view.veil(stage.jumpers())
}
const pad=controls({
  blocked:()=>mode==='lobby'||mode==='guide'||mode==='chapter'||mode==='scene'||finished||paused||!$('overlay').hidden,
  changed:mask=>{if(mode==='online'&&net)present.press(mask,net.input,performance.now())},
  pause,
  // In a menu the gamepad does what the arrow keys, Enter and Escape do.
  menu(name){
    const key={left:'ArrowLeft',right:'ArrowRight',up:'ArrowUp',down:'ArrowDown',confirm:'Enter',cancel:'Escape'}[name]
    const at=document.activeElement,event=new KeyboardEvent('keydown',{key,code:key,bubbles:true,cancelable:true})
    if(at.dispatchEvent(event)&&name==='confirm')at.closest('button,a')?.click()
  }
})
const release=pad.release
const keys=keypad($('pad'),pad)
// The sheet of the practice mode ends where the pad begins.
new ResizeObserver(([{target}])=>$('drill').style.setProperty('--pad',target.offsetHeight+'px')).observe($('pad'))
// On a phone held sideways the pad lies on the picture, and the camera makes room.
const thumbs=new ResizeObserver(()=>stage.hide(covered($('arena'))))
for(const node of [$('arena'),...$('pad').children])thumbs.observe(node)
function dialog(tag,title,desc,yes,callback,back='캐릭터 선택'){
  release()
  document.activeElement?.blur()
  opened=performance.now()
  $('overlay').hidden=false
  $('pad').inert=true
  $('tagline').textContent=tag
  $('message').textContent=title
  $('detail').textContent=desc
  $('back').textContent=back
  $('back').onclick=lobby
  $('confirm').hidden=!yes
  $('confirm').textContent=yes||''
  $('confirm').disabled=false
  $('confirm').onclick=callback
  $('ownMoves').hidden=true
}
// The words a move throws on the stage are drawn letter by letter. Ask for their font
// before the fight needs it.
const letters=()=>typeset(match.fighters.flatMap(({id})=>wordsOf(id)))
const looks={lobby:'lobby',guide:'studying',training:'playing drilling',chapter:'playing reading',scene:'playing'}
function close(){
  $('overlay').hidden=true
  $('pad').inert=false
}
function setMode(next){
  const idle=next==='lobby',local=localFight(next)
  if(mode==='chapter'||book.open)book.hide()
  talk.close()
  if(next!=='scene')act=null
  if(mode==='guide'&&next!=='guide')guide.close()
  if(mode==='training'&&next!=='training')room.end()
  mode=next
  // Without the full screen API `immersive` stands in for it. Keep it.
  document.body.className=(looks[next]||'playing')+(document.body.classList.contains('immersive')?' immersive':'')
  for(const k of ['picker','gallery','ranks','study','movesInfo','versus'])$(k).hidden=!idle
  $('exit').hidden=idle
  $('hud').hidden=$('pad').hidden=idle||next==='guide'||next==='chapter'||next==='scene'
  $('guide').hidden=next!=='guide'
  $('drill').hidden=$('drillToggle').hidden=next!=='training'
  $('pause').hidden=!local
  close()
  $('callout').hidden=$('skillCue').hidden=true
  view.reset()
  labels=next==='online'?players.map(p=>p.name):['1P',next==='cpu'||next==='story'?'CPU':'상대']
  finished=paused=false
  last=0;pace=pacer();before=null
  people.solo(local||next==='chapter'||next==='scene')
  linkState()
  release()
}
// The same corner reports the connection in a match and, while a CPU match or
// practice passes the time, how long the search for an opponent has run.
function linkState(text=''){
  if(mode!=='online'&&people.state==='waiting'&&!(mode==='lobby'&&way==='online'))
    text='상대 찾는 중 '+clock(people.waited)
  else if(mode==='story'||mode==='scene')text=chapter.place.name+' · '+chapter.label
  $('linkState').textContent=text
  $('linkState').hidden=!text
}
function lobby(){
  net?.close();net=network=players=null
  // Out of a match one chooses for oneself again. The guide was only a look aside.
  if(mode!=='guide')picker=0
  setMode('lobby')
  updatePicker()
  match=createMatch(...picks)
  match.phase='select'
}
function beginLocal(){
  seat=0
  match=createMatch(...picks)
  setMode('cpu')
  letters()
}
function openChapter(revisit){
  chapter=book.read(picks[0],difficulty,revisit)
  seat=0
  match=createMatch(chapter.hero,chapter.rival)
  match.phase='select'
  match.hour=chapter.hour
  match.city=chapter.place.id
  match.backdropOnly=true
  setMode('chapter')
  talk.prepare(chapter.hero,chapter.rival)
  book.show(chapter)
}
function playChapter(){
  primer(document.body,openScene,chapter.hero)
}
// The rival strikes, both have their say, and the match begins with the blow in
// which they meet. A second try goes straight to the match.
function openScene(){
  const setup=standoff(chapter.hero,chapter.rival)
  match=setup.match
  match.hour=chapter.hour
  match.city=chapter.place.id
  setMode('scene')
  act=setup
  letters()
  talk.announce(bout(chapter.hero,chapter.index),()=>act?.rush())
}
function playScene(dt){
  for(let n=pace.ticks(dt);n&&act.phase!=='met';n--){
    before=keep(match)
    act.step()
  }
  stage.show(tween(before,match,pace.share),dt)
  listen(match,{seat})
  if(act.phase==='met'){
    talk.flash()
    beginStoryFight()
    // They are at it already, nobody walks in again.
    match.timer=42
  }else if(act.ready&&!act.spoken){
    act.spoken=true
    talk.play(chapter.hero,chapter.rival,bout(chapter.hero,chapter.index).talk,()=>act?.rush())
  }
}
function beginStoryFight(){
  match=createMatch(chapter.hero,chapter.rival)
  match.hour=chapter.hour
  match.city=chapter.place.id
  setMode('story')
  letters()
}
function beginTraining(){
  seat=0
  setMode('training')
  match=room.begin(...picks)
  letters()
}
function study(id=picks[picker]){
  setMode('guide')
  music('lobby')
  guide.open(id)
}
// Both sides are known before the first blow. Show who meets whom while the
// two clients join, then the server's first state opens the match.
function beginOnline(found){
  // An absent opponent sends us straight back to matchmaking. The previous
  // connection can still be here, even though its dialog was never dismissed.
  net?.close();net=network=null;joined=false
  dismiss()
  players=found.players;seat=found.seat;queued=found.queued
  setMode('online')
  match=createMatch(...players.map(p=>p.fighter))
  match.phase='select'
  letters()
  $('versus').hidden=false
  $('hud').hidden=$('pad').hidden=true
  players.forEach((p,i)=>card(i,i+1+'P'+(i===seat?' · 나':''),p.name,name(p.fighter)+' · '+record(p)))
  linkState('연결 중')
  ring()
  present=createPredictor()
  // A page in the background joins when its owner looks at it again. If nobody
  // does the server calls the match off, and nothing is recorded.
  const join=()=>{
    if(document.hidden)return
    document.removeEventListener('visibilitychange',join)
    if(mode==='online'&&players===found.players&&!net)
      net=connect({token:found.token,ws:found.ws,onUpdate:snapshot,onError:failure})
  }
  document.addEventListener('visibilitychange',join)
  join()
}
function finish(s,result){
  if(finished)return
  finished=true
  const online=mode==='online',mine=s.fighters[seat],opponent=s.fighters[1-seat]
  const title=i=>online?players[i].name:name(s.fighters[i].id),even=s.winner===-1
  const lines=[title(seat)+'   '+mine.wins+'  –  '+opponent.wins+'   '+title(1-seat)]
  if(mode==='story'){
    const won=s.winner===seat
    let action='다시 도전'
    if(won){
      const earned=challenge(chapter.index,s)
      book.won(chapter,earned)
      action=chapter.revisit?'여정 복귀':chapter.index===chapter.count-1?'우승 기록':'다음 도시'
      if(earned)lines.push('★ '+chapter.place.name+' 도장 획득')
      if(!book.persistent)lines.push('이 페이지를 닫으면 진행 상황이 사라집니다.')
    }
    const tell=()=>dialog(chapter.place.name+'  /  '+chapter.label,even?'무승부':won?'승리':'패배',lines.join('\n\n'),
      action,won?()=>openChapter():()=>beginStoryFight())
    if(even)return tell()
    release()
    $('pad').inert=true
    return talk.play(chapter.hero,chapter.rival,bout(chapter.hero,chapter.index)[won?'won':'lost'],tell)
  }
  if(mine.best>1)lines.push('최다 콤보 '+mine.best+'타 · 최대 피해 '+mine.peak)
  if(result)lines.push(even?'비긴 대전은 전적에 남지 않습니다.':'내 전적 '+record(result.totals[seat]))
  dialog('MATCH RESULT',even?'무승부':s.winner===seat?'승리':'패배',lines.join('\n'),online?'재대결 신청':'다시 대전',()=>{
    if(!online)return beginLocal()
    net.rematch()
    $('confirm').disabled=true
    $('confirm').textContent='상대의 응답을 기다리는 중'
  },online?'로비로':undefined)
}
function failure(message){
  net?.close();network=null
  finished=true
  linkState()
  dialog('ONLINE MATCH','대전 종료',message,null,null,'로비로')
}
// The match is over early. A result that is already on screen stays there.
const endings={
  absent:'상대가 들어오지 않아 대전을 취소했습니다. 전적에는 남지 않습니다.',
  late:'제때 들어오지 않아 대전이 취소됐습니다. 전적에는 남지 않습니다.',
  void:'두 사람의 연결이 모두 끊겨 대전을 끝냈습니다. 전적에는 남지 않습니다.'
}
function departed({result}){
  if(finished){
    $('tagline').textContent='상대가 나갔습니다'
    $('confirm').hidden=true
    return
  }
  // Somebody was missing. If the first news of this match is its end, it was me.
  const ending=result?.ending==='absent'&&!joined?'late':result?.ending
  // Taken from the queue, I am back in it, and the next match may open at once.
  const next=ending==='absent'&&queued?'\n이어서 다른 상대를 찾고 있습니다.':''
  if(ending!=='left')return failure((endings[ending]||'상대가 나가 대전을 끝냈습니다.')+next)
  finished=true
  const won=result.winner===seat
  // The match stops in the middle, so nothing that is drawn tells the outcome.
  music('result',{won})
  cue(won?'victory':'defeat')
  dialog('MATCH RESULT',won?'승리':'패배',(won?'상대가 대전을 떠났습니다.':'연결이 끊겨 패배로 기록됐습니다.')+
    '\n내 전적 '+record(result.totals[seat]),null,null,'로비로')
}
function snapshot(packet){
  if(mode!=='online')return
  heard=performance.now();silent=false
  linkState(packet.away?'상대 연결 끊김 · '+Math.ceil(packet.away/1000)+'초 기다리는 중':
    (packet.transport==='ws'?'WS':'HTTP')+' · '+packet.ping+' ms')
  if(packet.status==='left')return departed(packet)
  joined=true
  if(!packet.state)return
  const reset=!network||network.state.phase==='over'&&packet.state.phase!=='over'
  if(reset)setMode('online')
  network=packet
  present.receive(packet,performance.now())
  if(packet.state.phase==='over'){
    finish(packet.state,packet.result)
    if(packet.rematch[1-seat]&&!packet.rematch[seat])$('tagline').textContent='상대가 재대결을 신청했습니다'
  }
}
function start(){
  if(way==='story')return openChapter()
  const go={cpu:beginLocal,training:beginTraining,online:()=>people.toggle()}[way]
  // Taking a search or a challenge back is no fight.
  if(way==='online'&&(people.state==='waiting'||people.asking))return go()
  // Before the very first fight stands a card with the keys. Online it comes
  // before the search or the challenge, because the opponent would not wait.
  primer(document.body,go,picks[0])
}
$('start').onclick=start
$('study').onclick=$('studyMore').onclick=()=>study()
function resume(){
  paused=false;last=0;close()
}
function pause(){
  if(book.open)return book.closeItinerary()
  if(mode==='guide'||mode==='chapter'||mode==='scene')return lobby()
  if(talk.open)return talk.skip()
  if(finished)return performance.now()-opened>400&&$('back').click()
  if(mode==='online'&&network)return quit()
  if(!localFight(mode))return
  if(paused){resume();return}
  paused=true
  dialog('PAUSE','일시 정지',touch.matches?'계속하기를 누르면 이어집니다.':'Esc나 Enter를 누르면 이어집니다.','계속하기',resume)
  // The arrows point at the opponent, as on the stage behind the dialog.
  $('ownMoves').replaceChildren(movelist(match.fighters[seat].id,{face:match.fighters[seat].face,texts:false}))
  $('ownMoves').hidden=false
}
$('pause').onclick=pause
// Online matches do not pause, and walking out counts. Ask first.
function quit(){
  if(!$('overlay').hidden)return close()
  dialog('ONLINE MATCH','대전을 포기할까요?','지금 나가면 패배로 기록됩니다. 대전은 멈추지 않습니다.',
    '계속 싸우기',close,'포기하고 나가기')
}
$('exit').onclick=()=>{
  if(localFight(mode)&&!finished&&!paused)pause()
  else if(mode==='online'&&network&&!finished){
    // A second tap on Exit must not stand in for the answer.
    if($('overlay').hidden)quit()
  }
  else lobby()
}
$('full').onclick=async()=>{
  try {
    if(document.fullscreenElement)await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }catch{document.body.classList.toggle('immersive')}
}
document.addEventListener('fullscreenchange',()=>$('full').replaceChildren(icon(document.fullscreenElement?'Minimize':'Maximize')))
// Volume and mute in one place that is within reach everywhere.
function showSound(){
  const on=soundOn()
  $('sound').replaceChildren(icon(on?'Volume2':'VolumeX'))
  $('sound').classList.toggle('off',!on)
}
function openMixer(on){
  $('mixer').hidden=!on
  $('sound').setAttribute('aria-expanded',on)
}
$('mixer').append(soundPanel())
$('sound').onclick=()=>openMixer($('mixer').hidden)
window.addEventListener('soundchange',showSound)
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#mixer,#sound'))openMixer(false)},true)
// A slider that keeps the focus would also keep the arrow keys.
$('mixer').addEventListener('pointerup',()=>setTimeout(()=>document.activeElement?.blur()))
// A button up there that was clicked would keep Space and Enter, and leave the full screen
// in the middle of a match. Tab still leads to it.
document.querySelector('header').onmousedown=e=>e.preventDefault()
// Every button answers: a step, a yes or a way back. The pad has its own sounds.
document.addEventListener('click',e=>{
  const button=e.target.closest('button')
  if(button&&!$('pad').contains(button))
    cue(button.matches('.accent')?'confirm':button.matches('#back,#exit,.close,.exit')?'back':'move')
},true)
// Everything works without a mouse: the arrow keys walk through the fighters and past
// them to whatever stands above and below, Enter goes on to the next choice and answers
// dialogs. `reached` is where the arrows have come to outside of the fighters.
let reached=null
function reach(button){
  reached=button
  button.focus({focusVisible:true})
}
function walk(across,down){
  const at=document.activeElement,grid=$('choices')
  const rows=[document.querySelector('.modes'),$('sides'),$('itinerary'),grid,$('difficulty'),$('start')].filter(row=>row.offsetWidth)
  const row=at===reached&&rows.find(row=>row.contains(at))||grid
  let next
  if(row===grid)next=selectors[picks[picker]-1+(across||down*getComputedStyle(grid).gridTemplateColumns.split(' ').length)]
  else if(across){
    const list=[...row.querySelectorAll('button')]
    next=list[list.indexOf(at)+across]
  }
  if(next){
    next.click()
    return reach(next)
  }
  const other=down&&rows[rows.indexOf(row)+down]
  if(other)reach(other===grid?selectors[picks[picker]-1]:other.querySelector('[aria-pressed=true]')||other)
}
document.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.isComposing||e.defaultPrevented)return
  const at=document.activeElement,arrow={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]
  if(at.closest('#mixer'))return
  if(!$('overlay').hidden){
    if(e.repeat||performance.now()-opened<400)return
    const answers=[$('back'),$('confirm')].filter(button=>!button.hidden)
    // Enter means the last one of them unless the arrows have been to another.
    const chosen=answers.includes(at)?answers.indexOf(at):answers.length-1
    if(arrow)answers[chosen+arrow[0]+arrow[1]]?.focus({focusVisible:true})
    else if(at===document.body&&e.key==='Enter')answers[chosen]?.click()
    else return
    e.preventDefault()
  }else if(book.open){
    book.keydown(e,arrow)
  }else if(talk.open&&!at.closest('header,#invite,#skipScene')){
    if(e.key==='Enter'||e.code==='Space'){
      e.preventDefault()
      if(!e.repeat)talk.next()
    }
  }else if(mode==='chapter'&&book.flying&&!at.closest('header,#invite')){
    if(e.key==='Enter'||e.code==='Space'){
      e.preventDefault()
      if(!e.repeat)book.land()
    }
  }else if(mode==='lobby'&&!$('profile').open&&!at.closest('#people,#entry,#invite')){
    if(arrow){
      e.preventDefault()
      walk(...arrow)
    }
    // Enter on any other button means that button.
    if(e.key!=='Enter'||e.repeat||at!==document.body&&at!==selectors[picks[picker]-1])return
    e.preventDefault()
    if(way!=='online'&&way!=='story'&&picker===0){picker=1;updatePicker();selectors[picks[1]-1].focus()}
    else if(!$('start').hidden)start()
  }
})
document.addEventListener('visibilitychange',()=>{
  release();last=0
  if(document.hidden&&localFight(mode)&&!paused&&!finished)pause()
})
window.addEventListener('blur',()=>{if((mode==='cpu'||mode==='story')&&!paused&&!finished)pause()})
// A page restored from the back/forward cache still owns its seat. Returning
// to the lobby would send a leave request while the connection is resuming.
window.addEventListener('pageshow',e=>{if(e.persisted&&mode!=='online')lobby()})
$('pad').oncontextmenu=e=>e.preventDefault()
// While one thumb holds the pad, a second finger never produces a click. A
// browser that sends one after all must not press the button twice.
let second=null,pressed=-Infinity
document.addEventListener('pointerdown',e=>{if(!e.isPrimary)second=e.target.closest('button:not(#pad *),a')})
document.addEventListener('pointerup',e=>{
  if(e.isPrimary||!second?.contains(document.elementFromPoint(e.clientX,e.clientY)))return
  second.click()
  pressed=e.timeStamp
})
document.addEventListener('click',e=>{
  if(!e.isTrusted||!second?.contains(e.target)||e.timeStamp-pressed>500)return
  e.preventDefault();e.stopImmediatePropagation()
},true)

function animate(now){
  // First, so that one bad frame cannot stop the picture for good.
  requestAnimationFrame(animate)
  const dt=last?Math.min((now-last)/1000,.2):0
  last=now
  pad.poll()
  if(mode==='lobby'||mode==='chapter'||mode==='online'&&!network){
    match.tick=Math.floor(now*.06)
    // While the search runs, everyone who might turn up walks past.
    const parade=mode==='lobby'&&way==='online'&&people.state==='waiting'
    if(mode==='lobby'){
      match.city=way==='story'?chapter.place.id:undefined
      match.hour=way==='story'?chapter.hour:undefined
    }
    for(const [i,f] of match.fighters.entries()){
      f.id=players?players[i].fighter:parade&&i===1?1+Math.floor(now/700)%roster.length:
        way==='story'&&i===1?chapter.rival:picks[i]
      f.frame=1+match.tick%192
    }
    stage.show(match,dt)
    listen(match)
  }else if(mode==='scene'){
    playScene(dt)
  }else if(mode==='guide'){
    stage.show(guide.step(dt),dt)
  }else if(localFight(mode)){
    if(!paused&&!finished)for(let n=pace.ticks(dt);n&&match.phase!=='over';n--){
      before=keep(match)
      const mine=pad.take(n)
      if(mode==='training')match=room.step(mine)
      else{
        stepMatch(match,[mine,cpuInput(match,difficulty)])
        if(mode==='story')track(match)
      }
    }
    // Also while nothing moves: a canvas that changes its size comes back empty.
    stage.show(tween(before,match,pace.share),paused?0:dt)
    listen(match,{seat})
    updateHUD(match)
    if(mode==='training')room.render()
    else if(match.phase==='over'&&!finished)finish(match)
  }else if(mode==='online'&&network){
    // The prediction never runs ahead of the server's word on a round, so it
    // can feed the bars and the sound as well as the picture.
    // Packets come all the time. Without them the last ping says nothing.
    if(!finished&&!silent&&now-heard>1500){
      silent=true
      linkState('연결 끊김 · 다시 연결하는 중')
    }
    stage.show(present.frame(now),dt)
    // A match that was given up has no last picture. Its outcome is on already.
    if(!finished||present.state.phase==='over')listen(present.state,{seat})
    updateHUD(present.state)
  }
}
const people=createLobby({
  portrait,cue:ring,fighter:()=>picks[0],ready:go=>primer(document.body,go,picks[0]),onMatch:beginOnline,
  onUpdate(){
    if(mode==='lobby')updatePicker()
    if(mode!=='online')linkState()
  }
})
const guide=createGuidePanel({
  root:$('guide'),caption:$('demoCaption'),portrait,hear:demonstrate,
  onPractice(id){choose(id);way='training';beginTraining()}
})
const room=createTrainingPanel({root:$('drill'),log:$('inputs'),toggle:$('drillToggle')})
showSound()
lobby()
const guideLink=Number(url.searchParams.get('guide'))
if(roster[guideLink-1])study(guideLink)
requestAnimationFrame(animate)
