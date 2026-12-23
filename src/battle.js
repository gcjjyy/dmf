import './battle.css'
import {createElement, Users, LogOut, Volume2, VolumeX, Pause, Maximize, Minimize, Zap, Shield, Bot, Globe, ArrowRight, ArrowLeft, ArrowUp, ArrowDown} from 'lucide'
import {arena} from './arena.js'
import {bits,createMatch,cpuInput,stepMatch,cooldownFrames} from './combat.js'
import {connect} from './netplay.js'
import {roster,fighterId} from './roster.js'
import {techniques} from './techniques.js'
import {soundOn,cue} from './impact.js'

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
let online=onlineRoom,picker=0,difficulty=1,mode='lobby',sound=true,seat=0
let match,net,paused=false,network=null,finished=false
let last=0,remainder=0,lastSound=-1,shownPhase='',flashKey='',connectionAt=0
const selectors=roster.map(({id,name,color})=>{
  const b=document.createElement('button')
  b.style.setProperty('--tone',color)
  b.setAttribute('aria-label',name)
  b.innerHTML='<img alt="" draggable="false" src="'+portrait(id)+'"><span>'+name+'</span><i></i>'
  b.onclick=()=>{picks[picker]=id;updatePicker();cue('pick')}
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

const panels=[0,1].map(i=>{
  const el=$('fighter'+i)
  el.innerHTML='<div class="head"><img alt=""></div><section><div class="names"><em></em><b></b><div class="wins"><i></i><i></i></div></div><div class="hp"><i></i><b></b></div><div class="charge"><i></i><span></span></div></section>'
  return {el,img:el.querySelector('img'),name:el.querySelector('.names b'),label:el.querySelector('em'),wins:el.querySelectorAll('.wins i'),bar:el.querySelector('.hp'),power:el.querySelector('.charge')}
})
function updateHUD(s){
  s.fighters.forEach((f,i)=>{
    const h=panels[i]
    if(h.id!==f.id){
      h.id=f.id
      h.img.src=portrait(f.id)
      h.img.parentElement.style.background=roster[f.id-1].color
      h.name.textContent=name(f.id)
    }
    const label=!online&&i===1?'CPU':i+1+'P'+(i===seat&&online?' · 나':'')
    if(h.label.textContent!==label)h.label.textContent=label
    h.wins.forEach((w,j)=>w.classList.toggle('won',f.wins>j))
    h.bar.style.setProperty('--health',f.hp+'%')
    h.bar.classList.toggle('danger',f.hp<=25)
    h.bar.setAttribute('aria-label',name(f.id)+' 체력 '+f.hp)
    h.power.style.setProperty('--charge',(1-f.cooldown/cooldownFrames)*100+'%')
    h.power.classList.toggle('ready',!f.cooldown)
    const title=techniques[f.id-1].name+(f.cooldown?' · '+Math.ceil(f.cooldown/60)+'초':'')
    if(h.power.lastChild.textContent!==title)h.power.lastChild.textContent=title
  })
  const me=s.fighters[seat]
  $('key-special').classList.toggle('empty',me.cooldown>0)
  $('seconds').textContent=String(s.time).padStart(2,'0')
  $('seconds').classList.toggle('danger',s.time<=10)
  $('round').textContent='ROUND '+s.round
  let top='',big=''
  if(s.phase==='intro'){
    top=s.timer>42?'FIRST TO TWO':''
    big=s.timer>42?'ROUND '+s.round:'FIGHT!'
  }else if(s.phase==='round'){
    top=s.winner===-1?'':name(s.fighters[s.winner].id)+' 승리'
    big=s.winner===-1?'DRAW':s.time?'K.O.':'TIME UP'
  }
  if(big!==shownPhase){
    shownPhase=big
    $('callout').hidden=!big
    $('callout').firstElementChild.textContent=top
    $('callout').lastElementChild.textContent=big
    if(big==='FIGHT!')cue('start')
  }
  const actor=s.fighters.find(f=>f.move==='special'&&f.frame<24)
  $('skillCue').hidden=!actor
  if(actor){
    $('skillCue').textContent=techniques[actor.id-1].name
    $('skillCue').classList.toggle('opposite',actor.face===-1)
  }
  const moves=s.fighters.map(f=>f.move).join('|')
  if(moves!==flashKey){
    for(const [i,f] of s.fighters.entries())if(f.move!==flashKey.split('|')[i]){
      if(f.move==='special')cue('special')
      else if(['jab','cross','front','hook','high'].includes(f.move))cue('swing')
    }
    flashKey=moves
  }
  for(const event of s.fx)if(event.tick>lastSound){
    cue(event.type)
    lastSound=event.tick
  }
}
const keys=new Map(), held=new Map()
let input=0,taps=0
const commands=[
  ['left','ArrowLeft','왼쪽'],['up','ArrowUp','점프'],['down','ArrowDown','앉기'],['right','ArrowRight','오른쪽'],
  ['jab','KeyA','잽'],['cross','KeyS','스트레이트'],['hook','KeyD','훅'],
  ['front','KeyZ','앞차기'],['high','KeyX','하이킥'],['guard','KeyC','가드'],['special','Space','전용기']
]
function setInput(token,mask){
  if(mask)held.set(token,mask)
  else held.delete(token)
  let next=0
  for(const v of held.values())next|=v
  if(next===input)return
  taps|=next&~input
  input=next
  if(mode==='online')net?.input(input)
  for(const [action] of commands)$('key-'+action).classList.toggle('held',!!(input&bits[action]))
}
function release(){
  held.clear()
  setInput('',0);taps=0
}
for(const [action,code,label] of commands){
  const k=document.createElement('button'),direction=code.startsWith('Arrow')
  k.id='key-'+action
  k.setAttribute('aria-label',label)
  if(direction)k.append(icon(code))
  else k.innerHTML='<kbd>'+(code==='Space'?'SPACE':code.slice(-1))+'</kbd><span>'+label+'</span>'
  keys.set(code,bits[action])
  k.onpointerdown=e=>{
    e.preventDefault()
    if(paused||finished)return
    k.setPointerCapture(e.pointerId)
    setInput(e.pointerId,bits[action])
  }
  k.onpointerup=k.onpointercancel=k.onlostpointercapture=e=>setInput(e.pointerId,0)
  $(direction?'arrows':'attacks').append(k)
}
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
  cue('pick')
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
$('sound').onclick=()=>{
  sound=!sound;soundOn(sound)
  $('sound').replaceChildren(icon(sound?'Volume2':'VolumeX'))
  $('sound').title=sound?'소리 끄기':'소리 켜기'
  $('sound').setAttribute('aria-label',$('sound').title)
  if(sound)cue('pick')
}
window.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.target.tagName==='INPUT')return
  if(e.code==='Escape'&&!e.repeat)return pause()
  if(mode==='lobby'||finished||paused||!$('overlay').hidden)return
  if(keys.has(e.code)){
    e.preventDefault()
    if(!e.repeat)setInput(e.code,keys.get(e.code))
  }
})
window.addEventListener('keyup',e=>setInput(e.code,0))
window.addEventListener('blur',release)
document.addEventListener('visibilitychange',()=>{
  release();last=0
  if(document.hidden&&mode==='cpu'&&!paused&&!finished)pause()
})
window.addEventListener('pagehide',release)
window.addEventListener('pageshow',e=>{if(e.persisted)lobby()})
$('pad').oncontextmenu=e=>e.preventDefault()

// Rebuild a short prediction from the most recent authoritative snapshot.
// Authoritative health, KO, round state and rematch always come from the server.
function predict(now){
  const {state,masks,ping}=network
  if(state.phase!=='fight')return state
  const steps=Math.min(10,Math.max(1,Math.round((now-connectionAt+ping/2)*.06)))
  const s=JSON.parse(JSON.stringify(state))
  for(let n=0;n<steps;n++){
    const buttons=[...masks]
    buttons[seat]=input|(n===0?taps:0)
    stepMatch(s,buttons)
    if(s.phase!==state.phase)return state
  }
  taps=0
  return s
}
function animate(now){
  const dt=last?Math.min((now-last)/1000,.2):0
  last=now
  if(mode==='lobby'||mode==='online'&&!network){
    match.tick=Math.floor(now*.06)
    for(const [i,f] of match.fighters.entries()){
      f.id=picks[i]
      f.frame=1+match.tick%192
    }
    stage.show(match,dt)
  }else if(mode==='cpu'&&!paused&&!finished){
    remainder+=dt*60
    while(remainder>=1&&match.phase!=='over'){
      stepMatch(match,[input|taps,cpuInput(match,difficulty)])
      taps=0
      remainder--
    }
    stage.show(match,dt)
    updateHUD(match)
    if(match.phase==='over')finish(match)
  }else if(mode==='online'&&network){
    const s=predict(now)
    stage.show(s,dt)
    updateHUD(network.state)
  }
  requestAnimationFrame(animate)
}
lobby()
requestAnimationFrame(animate)
