import './battle.css'
import {createElement, Users, LogOut, Volume2, VolumeX, Pause, Maximize, Minimize, Zap, Shield, Bot, Globe, ArrowRight, ArrowLeft, ArrowUp, ArrowDown} from 'lucide'
import {arena} from './arena.js'
import {createMatch,stepMatch,cooldownFrames} from './combat.js'
import {cpuInput} from './cpu.js'
import {controls} from './controls.js'
import {hud} from './hud.js'
import {keypad} from './pad.js'
import {connect} from './netplay.js'
import {roster,fighterId} from './roster.js'
import {techniques} from './techniques.js'
import {listen,soundOn,soundPanel,cue} from './impact.js'

const $=id=>document.getElementById(id)
const icons={Users,LogOut,Volume2,VolumeX,Pause,Maximize,Minimize,Zap,Shield,Bot,Globe,ArrowRight,ArrowLeft,ArrowUp,ArrowDown}
const icon=name=>createElement(icons[name],{'aria-hidden':'true'})
document.querySelectorAll('[data-icon]').forEach(el=>el.replaceWith(icon(el.dataset.icon)))
const press=(element,value)=>element.setAttribute('aria-pressed',value)
const portraits=import.meta.glob('./portraits/*.webp',{eager:true,import:'default'})
const portrait=id=>portraits['./portraits/'+id+'.webp']
const url=new URL(location.href)
let room=url.searchParams.get('room')||''
const picks=[fighterId(location.href)||1,2]
if(picks[0]===2)picks[1]=11
const stage=arena($('arena'))
const name=id=>roster[id-1].name
let onlineRoom=!!room
let online=onlineRoom,picker=0,difficulty=1,mode='lobby',sound=soundOn(),seat=0
let match,net,paused=false,network=null,finished=false
let last=0,remainder=0,lastSound=-1,shownPhase='',flashKey='',connectionAt=0
const selectors=roster.map(({id,name,color})=>{
  const b=document.createElement('button')
  b.style.setProperty('--tone',color)
  b.setAttribute('aria-label',name)
  b.innerHTML='<img alt="" draggable="false" src="'+portrait(id)+'"><span>'+name+'</span><i></i>'
  b.onclick=()=>{picks[picker]=id;updatePicker()}
  $('choices').append(b)
  return b
})
const levels=[...$('difficulty').querySelectorAll('button')]
function updatePicker(){
  press($('cpu'),!online);press($('online'),online)
  $('sides').hidden=online
  press($('p1'),picker===0);press($('p2'),picker===1)
  levels.forEach((button,i)=>press(button,i===difficulty))
  $('difficulty').hidden=online
  $('roomInfo').hidden=!online
  $('roomInfo').textContent=onlineRoom?'초대를 받았습니다. 캐릭터를 고르고 참가하세요.':'방을 만들면 친구에게 보낼 초대 링크가 생깁니다.'
  $('start').firstElementChild.textContent=online?(onlineRoom?'초대 대전 참가':'초대방 만들기'):'대전 시작'
  $('p1').textContent='1P'
  $('label0').textContent=online&&onlineRoom?'2P':'1P'
  $('label1').textContent=online?'VS ONLINE':'CPU'
  picks.forEach((id,i)=>{
    $('name'+i).textContent=online&&i===1?'도전자':name(id)
    $('style'+i).textContent=online&&i===1?'온라인 상대':roster[id-1].style
  })
  selectors.forEach((button,i)=>{
    const me=picks[0]===i+1,them=!online&&picks[1]===i+1
    button.classList.toggle('p1',me)
    button.classList.toggle('p2',them)
    button.lastChild.textContent=me&&them?'VS':me?(online&&onlineRoom?'2P':'1P'):them?'CPU':''
    press(button,picks[picker]===i+1)
  })
  const id=picks[picker],tech=techniques[id-1]
  $('skill').textContent=tech.name
  $('skillDesc').textContent=tech.description
  $('guardName').textContent=tech.guard
  $('guardDesc').textContent=[2,6,8,12].includes(id)?'막을 때 체력이 줄지 않고 덜 밀려난다.':[5,10].includes(id)?'방어 뒤 빠르게 자세를 되찾아 반격한다.':id===9?'방어에 성공하면 체력이 줄지 않는다.':'C를 누르고 막는다. 아래 방향과 함께 누르면 하단을 막는다.'
  $('gallery').href='/roster.html?fighter='+id
}
$('p1').onclick=()=>{picker=0;updatePicker()}
$('p2').onclick=()=>{picker=1;updatePicker()}
$('cpu').onclick=()=>{online=false;picker=0;updatePicker()}
$('online').onclick=()=>{online=true;picker=0;updatePicker()}
levels.forEach((b,i)=>b.onclick=()=>{difficulty=i;updatePicker()})

const view=hud($('hud'))
function updateHUD(s){
  keys.update(view.update(s,{seat,confirmed:network?.state,labels:[0,1].map(i=>!online&&i===1?'CPU':i+1+'P'+(i===seat&&online?' · 나':''))}))
}
const pad=controls({
  blocked:()=>mode==='lobby'||finished||paused||!$('overlay').hidden,
  changed:mask=>{if(mode==='online')net?.input(mask)},
  pause
})
const release=pad.release
const keys=keypad($('pad'),pad)
function dialog(tag,title,desc,yes,callback,back='캐릭터 선택'){
  release()
  $('overlay').hidden=false
  $('tagline').textContent=tag
  $('message').textContent=title
  $('detail').textContent=desc
  $('share').hidden=true
  $('back').textContent=back
  $('back').onclick=lobby
  $('confirm').hidden=!yes
  $('confirm').textContent=yes||''
  $('confirm').disabled=false
  $('confirm').onclick=callback
}
function setMode(next){
  mode=next
  document.body.className=next==='lobby'?'lobby':'playing'
  for(const k of ['picker','gallery','movesInfo','versus'])$(k).hidden=next!=='lobby'
  for(const k of ['exit','pad','hud'])$(k).hidden=next==='lobby'
  $('pause').hidden=next!=='cpu'
  $('linkState').hidden=next!=='online'
  $('overlay').hidden=$('callout').hidden=$('skillCue').hidden=true
  shownPhase=flashKey=''
  finished=paused=false
  lastSound=-1;last=0;remainder=0
  release()
}
function lobby(){
  if(mode==='online'&&onlineRoom){
    room=''
    onlineRoom=false
    url.searchParams.delete('room')
    history.replaceState(null,'',url)
  }
  net?.close();net=network=null
  setMode('lobby')
  updatePicker()
  match=createMatch(...picks)
  match.phase='select'
}
function beginLocal(){
  match=createMatch(...picks)
  setMode('cpu')
}
function finish(s){
  if(finished)return
  finished=true
  const mine=s.fighters[seat],opponent=s.fighters[1-seat]
  const score=mine.wins+'  –  '+opponent.wins
  dialog('MATCH RESULT',s.winner===seat?'승리':'패배',name(mine.id)+'   '+score+'   '+name(opponent.id),online?'재대결 신청':'다시 대전',()=>{
    if(!online)return beginLocal()
    net.rematch()
    $('confirm').disabled=true
    $('confirm').textContent='상대 대기 중'
  })
}
function waiting(code){
  if($('share').hidden){
    dialog('ONLINE MATCH','상대 기다리는 중','아래 링크를 친구에게 보내세요. 친구가 참가하면 대전이 시작됩니다.',null,null,'방 나가기')
    const link=new URL(location.pathname,location.href)
    link.searchParams.set('room',code)
    $('address').value=link.href
    $('share').hidden=false
    $('copy').textContent='복사'
  }
}
$('copy').onclick=async()=>{
  const field=$('address')
  field.focus();field.select()
  let ok=false
  try{
    if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(field.value);ok=true}
    else ok=document.execCommand('copy')
  }catch{}
  $('copy').textContent=ok?'복사됨':'선택됨'
}
function failure(message){
  net?.close();network=null
  finished=true
  dialog('ONLINE MATCH','대전 종료',message,null)
}
function snapshot(packet){
  if(mode!=='online')return
  seat=packet.seat
  $('linkState').textContent=(packet.transport==='ws'?'WS':'HTTP')+' · '+packet.ping+' ms'
  if(packet.status==='left')return failure('상대가 방을 나갔습니다.')
  if(packet.status==='waiting')return waiting(packet.room)
  if(!packet.state)return
  const reset=!network||network.state.phase==='over'&&packet.state.phase!=='over'
  if(reset){
    setMode('online')
    $('share').hidden=true
  }
  network=packet
  connectionAt=performance.now()
  if(packet.state.phase==='over'){
    finish(packet.state)
    if(packet.rematch[1-seat]&&!packet.rematch[seat])$('tagline').textContent='상대가 재대결을 신청했습니다'
  }
}
function start(){
  soundOn(sound)
  if(!online){seat=0;beginLocal();return}
  setMode('online')
  $('linkState').textContent='연결 중'
  dialog('ONLINE MATCH','서버 연결 중','',null)
  net=connect({id:picks[0],room,onUpdate:snapshot,onError:failure})
}
$('start').onclick=start
function resume(){
  paused=false;last=0;$('overlay').hidden=true
}
function pause(){
  if(finished||mode!=='cpu')return
  if(paused){resume();return}
  paused=true;dialog('PAUSE','일시 정지','대전을 이어가려면 Esc를 누르세요.','계속하기',resume)
}
$('pause').onclick=pause
$('exit').onclick=()=>{
  if(mode==='cpu'&&!finished&&!paused)pause()
  else lobby()
}
$('full').onclick=async()=>{
  try {
    if(document.fullscreenElement)await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }catch{document.body.classList.toggle('immersive')}
}
document.addEventListener('fullscreenchange',()=>$('full').replaceChildren(icon(document.fullscreenElement?'Minimize':'Maximize')))
function showSound(){
  sound=soundOn()
  $('sound').replaceChildren(icon(sound?'Volume2':'VolumeX'))
  $('sound').title=sound?'소리 끄기':'소리 켜기'
  $('sound').setAttribute('aria-label',$('sound').title)
}
showSound()
window.addEventListener('soundchange',showSound)
$('sound').onclick=()=>{if(soundOn(!sound))cue('move')}
$('overlay').firstElementChild.append(soundPanel())
// Every button answers: a step, a yes or a way back. The pad has its own sounds.
document.addEventListener('click',e=>{
  const button=e.target.closest('button')
  if(button&&!$('pad').contains(button))cue(button.matches('.accent')?'confirm':button.matches('#back,#exit')?'back':'move')
},true)
document.addEventListener('visibilitychange',()=>{
  release();last=0
  if(document.hidden&&mode==='cpu'&&!paused&&!finished)pause()
})
window.addEventListener('pageshow',e=>{if(e.persisted)lobby()})
$('pad').oncontextmenu=e=>e.preventDefault()

// Rebuild a short prediction from the most recent authoritative snapshot.
// Authoritative health, KO, round state and rematch always come from the server.
function predict(now){
  const {state,masks,ping}=network
  if(state.phase!=='fight')return state
  const steps=Math.min(10,Math.max(1,Math.round((now-connectionAt+ping/2)*.06)))
  const s=JSON.parse(JSON.stringify(state)),first=pad.take()
  for(let n=0;n<steps;n++){
    const buttons=[...masks]
    buttons[seat]=n===0?first:pad.mask
    stepMatch(s,buttons)
    if(s.phase!==state.phase)return state
  }
  return s
}
function animate(now){
  const dt=last?Math.min((now-last)/1000,.2):0
  last=now
  pad.poll()
  if(mode==='lobby'||mode==='online'&&!network){
    match.tick=Math.floor(now*.06)
    for(const [i,f] of match.fighters.entries()){
      f.id=picks[i]
      f.frame=1+match.tick%192
    }
    stage.show(match,dt)
    listen(match,{seat})
  }else if(mode==='cpu'&&!paused&&!finished){
    remainder+=dt*60
    while(remainder>=1&&match.phase!=='over'){
      stepMatch(match,[pad.take(),cpuInput(match,difficulty)])
      remainder--
    }
    stage.show(match,dt)
    listen(match,{seat})
    updateHUD(match)
    if(match.phase==='over')finish(match)
  }else if(mode==='online'&&network){
    const s=predict(now)
    stage.show(s,dt)
    listen(s,{seat})
    updateHUD(network.state)
  }
  requestAnimationFrame(animate)
}
lobby()
requestAnimationFrame(animate)
