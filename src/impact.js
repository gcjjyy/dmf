// Everything the page needs to be heard. The page says what it shows, listen()
// finds out what that sounds like. A browser lets nobody make a sound before
// the first click or key, so the audio starts there, wherever the player is.
import {desk,usual} from './sound-desk.js'
import {bank} from './sound-bank.js'
import {play,always,matchday} from './sound-play.js'
import {player,higher} from './music.js'
import {fights} from './sound-songs.js'
import {rehearsal} from './sound-instruments.js'
import {watcher} from './sound-watch.js'
import {ambience} from './sound-ambience.js'
import {panel} from './sound-panel.js'

const store='dmf.sound'
const clamp=v=>Math.min(1,Math.max(0,v))
const settings={on:true,...usual}
try{
  const saved=JSON.parse(localStorage.getItem(store))||{}
  if(typeof saved.on==='boolean')settings.on=saved.on
  for(const bus of ['effects','music'])if(Number.isFinite(saved[bus]))settings[bus]=clamp(saved[bus])
}catch{}
function changed(){
  try{localStorage.setItem(store,JSON.stringify(settings))}catch{}
  mixer?.level(settings)
  window.dispatchEvent(new CustomEvent('soundchange',{detail:{...settings}}))
}

let ctx,mixer,songs,air
// Work that can wait until the click has been answered, one piece per beat.
const chores=[]
// The scene that was asked for last, also while nothing can sound yet.
let wanted=null,tension=1,ids=[1,2]
// Whether somebody has clicked or typed, whether the browser has turned us
// down, and until when a context that was just asked to start counts as running.
let touched=false,refused=false,starting=0

function open(){
  const Context=window.AudioContext||window.webkitAudioContext
  // Asking too early is refused and leaves a warning in the console. A finger
  // only counts once it is lifted.
  if(ctx||refused||!Context||!touched||navigator.userActivation?.isActive===false)return
  // The click that got us here started a match, too. That goes on without sound.
  try{
    ctx=new Context({latencyHint:'interactive'})
    mixer=desk(ctx,{later:job=>chores.push(job)})
    // Not every evening begins with the same song.
    songs=player(mixer,{bout:Math.floor(Math.random()*fights.length)})
    air=ambience(mixer)
  }catch(error){
    console.warn('no sound',error.message)
    ctx=mixer=songs=air=null
    refused=true
    return
  }
  mixer.level(settings)
  mixer.bank=bank(ctx.sampleRate)
  chores.push(...rehearsal(ctx))
  starting=performance.now()+400
  if(wanted){
    const {name,info,at}=wanted,level=tension
    // The match did not wait for the first click.
    scene(name,{...info,lead:Math.max(0,(info.lead||0)-(performance.now()-at)/1000)})
    if(level!==1)mood(level)
  }
  mixer.bank.ask('always',always,2)
  setInterval(beat,100)
}
// Runs, sleeps and wakes with the page and the switch.
let asleep
function update(){
  const awake=settings.on&&!document.hidden
  if(awake)open()
  if(!ctx)return
  clearTimeout(asleep)
  mixer.level(settings)
  mixer.master.gain.setTargetAtTime(awake?1:0,ctx.currentTime,.012)
  if(!awake)asleep=setTimeout(()=>ctx.suspend().catch(()=>{}),70)
  else if(ctx.state!=='running'){
    starting=performance.now()+400
    ctx.resume().catch(()=>{})
  }
}
const audible=()=>ctx&&settings.on&&!document.hidden&&(ctx.state==='running'||performance.now()<starting)

// Ten times a second: write the next notes, and notice when the match stands
// still because somebody paused it.
let idle=0,veiled=false
function beat(){
  if(ctx.state!=='running')return
  songs.pump()
  chores.shift()?.()
  const still=wanted?.name==='fight'&&++idle>4
  if(still!==veiled){
    veiled=still
    mixer.veil(still?520:undefined,{pace:still?.12:.06})
  }
}

function sound(name,options){
  if(!audible())return null
  const v=play(mixer,name,{root:songs.root,...options})
  if(!v)return null
  // The music steps back for whatever deserves it.
  if(name==='ko'){
    mixer.duck(15,1.2,.5)
    mixer.veil(300,{pace:.05,hold:1.5})
  }else if(options?.power===2&&(name==='hit'||name==='thud'))mixer.duck(5,.15)
  return v
}
function scene(name,info={}){
  if(info.ids)ids=info.ids
  wanted={name,info:{ids,...info},at:performance.now()}
  tension=1
  idle=0
  songs?.show(name,wanted.info)
  if(name==='fight'&&mixer){
    const {root}=songs,pair=ids
    mixer.bank.ask('match',()=>matchday(pair,root,higher),2)
  }
  air?.level(name==='lobby'?.6:name?.4:0)
}
function mood(level){
  tension=level
  songs?.mood(level)
}
const ear=watcher({play:sound,scene,mood})
// The loop that draws the game must survive a mistake in here.
let told=''
function hear(ear,state,options){
  try{ear.listen(state,options)}catch(error){
    if(told!==error.message)console.error('sound',error)
    told=error.message
  }
}

// Call once per displayed frame with the state that was drawn. `seat` is the
// player at this screen, 0 or 1, anything else for a spectator.
let last=''
export function listen(state,options){
  const now=state?.phase+state?.tick
  if(now!==last){last=now;idle=0}
  hear(ear,state,options)
}
// Forget everything between two matches that listen() cannot tell apart.
export const quiet=()=>{
  ear.quiet()
  mixer?.hushAll()
}

// The guide plays the same few seconds again and again. Its demonstrations sound
// like a fight while the music stays with the menu. Call it without a state
// before each new one.
const second=watcher({play:sound})
export function demonstrate(state){
  if(state)hear(second,state)
  else second.quiet()
}

// Somebody wants to fight this player. That is worth a sound even while the
// page is in the background, where everything else sleeps.
export function ring(){
  if(!document.hidden)return cue('start')
  if(!ctx||!settings.on)return
  clearTimeout(asleep)
  mixer.level({...settings,music:0})
  mixer.master.gain.setTargetAtTime(1,ctx.currentTime,.012)
  ctx.resume().then(()=>play(mixer,'fight',{root:songs.root})).catch(()=>{})
  asleep=setTimeout(update,1600)
}

// A single sound by name, for menus. Two answers to one click become one.
const aliases={pick:'move',start:'fight'},menu=new Set(['move','confirm','back'])
let answered=-1000
export function cue(name){
  name=aliases[name]||name
  if(menu.has(name)&&performance.now()-answered<70)return
  if(sound(name)&&menu.has(name))answered=performance.now()
}

// 'lobby', 'fight', 'result' or null. listen() asks for these by itself, so a
// page only needs this to have music without a match, or none at all.
// `info` may hold {ids:[a,b]} for a fight and {won} for a result.
export function music(name,info){
  ear.forget()
  scene(name,info)
}

// Slider positions from 0 to 1. Without an argument it only tells them.
export function volume(next={}){
  let news=false
  for(const bus of ['effects','music'])if(Number.isFinite(next[bus])&&clamp(next[bus])!==settings[bus]){
    settings[bus]=clamp(next[bus])
    news=true
  }
  if(news)changed()
  return {effects:settings.effects,music:settings.music}
}
// Turns everything on or off and tells which it is.
export function soundOn(yes){
  if(yes===undefined)return settings.on
  if(!!yes!==settings.on){
    settings.on=!!yes
    changed()
  }
  touched=true
  update()
  return settings.on
}
// A new element with two sliders and a switch, ready to be put anywhere.
export const soundPanel=()=>panel({volume,soundOn,cue})

for(const type of ['pointerdown','pointerup','touchend','keydown','click'])
  window.addEventListener(type,()=>{
    touched=true
    if(settings.on&&ctx?.state!=='running')update()
  },{capture:true,passive:true})
document.addEventListener('visibilitychange',update)
window.addEventListener('pageshow',e=>{if(e.persisted)update()})
