// The fight HUD: health, clock, signature gauge, combos and round calls.
// commentary.js decides what there is to say, this file puts it on the page and
// writes to the DOM only where something changed.
import './hud.css'
import {cooldownFrames} from './arsenal.js'
import {roster} from './roster.js'
import {techniques} from './techniques.js'
import {commentary} from './commentary.js'
import {knockout} from './knockout.js'

const portraits=import.meta.glob('./portraits/*.webp',{eager:true,import:'default'})
// One bar of the gauge is one second of the cooldown.
const bars=Math.ceil(cooldownFrames/60)
export const calm=matchMedia('(prefers-reduced-motion: reduce)')
// The share of the width of `view` where the two halves of the pad lie on it.
// Nothing while they stand below it or are not shown.
export function covered(view){
  const box=view.getBoundingClientRect(),[ways,deck]=document.getElementById('pad')?.children||[]
  const reach=(half,far)=>Math.max(0,...[...half?.children||[]].map(key=>key.getBoundingClientRect())
    .filter(r=>r.width&&r.top<box.bottom-8).map(far))/box.width
  return [reach(ways,r=>r.right-box.left),reach(deck,r=>box.right-r.left)]
}
const $=id=>document.getElementById(id)

export const make=(tag,name,text='')=>{
  const el=document.createElement(tag)
  if(name)el.className=name
  el.textContent=text
  return el
}
// Remembers what is on screen and tells whether a value is news.
export function memory(){
  const shown={}
  return (key,value)=>shown[key]!==value&&(shown[key]=value,true)
}
// One-shot motion. Without it the change itself still shows.
export const play=(el,frames,duration,delay=0)=>calm.matches||el.animate(frames,{duration,delay,easing:'ease-out'})
export const shake=(el,by,duration)=>play(el,[0,-by,by,-by*.6,by*.4,0].map(x=>({translate:x+'em 0'})),duration)

function panel(root,i){
  root.innerHTML='<div class="head"><img alt="" draggable="false"></div><section>'+
    '<div class="names"><em></em><b></b><div class="wins"><i></i><i></i></div></div>'+
    '<div class="hp" role="meter" aria-valuemin="0" aria-valuemax="100"><i></i><b></b></div>'+
    '<div class="charge">'+'<i></i>'.repeat(bars)+'<b></b><span></span></div></section>'+
    '<div class="hud-feed" aria-hidden="true"><p class="hud-word"></p><p class="hud-combo"><b></b><i>HITS</i><span></span></p></div>'
  const at=q=>root.querySelector(q),is=memory(),out=i?1:-1
  const [head,img,label,name,hp,charge,wait,technique,note,chain]=
    ['.head','img','em','.names b','.hp','.charge','.charge b','.charge span','.hud-word','.hud-combo'].map(at)
  const wins=root.querySelectorAll('.wins i'),cells=root.querySelectorAll('.charge i')
  let health=100
  return (f,now,who)=>{
    if(is('id',f.id)){
      const {name:text,color}=roster[f.id-1]
      img.src=portraits['./portraits/'+f.id+'.webp']
      head.style.background=color
      name.textContent=text
      technique.textContent=techniques[f.id-1].name
    }
    if(is('label',who))label.textContent=who
    if(is('wins',now.wins))wins.forEach((el,k)=>el.classList.toggle('won',now.wins>k))
    if(is('hp',now.hp)){
      hp.style.setProperty('--health',now.hp+'%')
      hp.style.setProperty('--gone',1-now.hp/100)
      hp.setAttribute('aria-valuenow',now.hp)
      root.classList.toggle('danger',now.hp<=25&&now.hp>0)
      if(now.hp<health)shake(head,.12,170)
      health=now.hp
    }
    // Somebody else may come in with the same health.
    const spoken=roster[f.id-1].name+' 체력 '+now.hp
    if(is('spoken',spoken))hp.setAttribute('aria-label',spoken)
    if(is('trail',now.trail))hp.style.setProperty('--trail',1-now.trail/100)
    // The gauge runs all the time, so only the bar that moves is written, in
    // steps of about a pixel.
    cells.forEach((cell,k)=>{
      const full=Math.floor(Math.max(0,Math.min(1,now.charge*bars-k))*20)/20
      if(is('bar'+k,full))cell.style.setProperty('--full',full)
    })
    if(is('wait',now.wait)){
      wait.textContent=now.wait?now.wait+'초':''
      charge.classList.toggle('ready',!now.wait)
    }
    if(is('ready',now.ready)&&now.ready){
      // A wave runs through the full gauge and lifts the name at its end.
      cells.forEach((cell,k)=>play(cell,[{},{scale:'1 2.6',filter:'brightness(1.6)',offset:.3},{}],420,k*55))
      play(technique,[{},{scale:1.34,offset:.25},{}],560,200)
    }
    if(is('refused',now.refused)&&now.refused)shake(charge,.5,260)
    if(is('note',now.note?.serial)){
      note.classList.toggle('on',!!now.note)
      if(now.note){
        note.textContent=now.note.text
        play(note,[{translate:out*2+'em 0',opacity:0},{translate:'0 0',opacity:1}],150)
      }
    }
    if(is('chain',now.chain?.serial)){
      chain.classList.toggle('on',!!now.chain)
      if(now.chain){
        const [count,,damage]=chain.children
        count.textContent=now.chain.hits
        damage.textContent='피해 '+now.chain.damage
        play(count,[{scale:1.36},{scale:.96,offset:.55},{scale:1}],210)
      }
    }
  }
}

export function hud(root){
  const desk=commentary(),is=memory()
  const panels=[0,1].map(i=>panel($('fighter'+i),i))
  const clock=$('seconds'),round=$('round'),callout=$('callout'),cueBox=$('skillCue')
  const feeds=[...root.querySelectorAll('.hud-feed')]
  const cues=[0,1].map(i=>{
    const el=make('p','side'+i)
    cueBox.append(el)
    return el
  })
  // Callouts come and go, a screen reader needs a region that stays.
  callout.setAttribute('aria-hidden','true')
  cueBox.setAttribute('aria-hidden','true')
  const voice=make('p','hud-voice')
  voice.setAttribute('role','status')
  root.after(voice)

  // What word and combo take away from the stage at either side.
  function taken({left,right,top,height}){
    return feeds.map((feed,i)=>{
      const r=feed.getBoundingClientRect(),low=[...feed.querySelectorAll('.on')].map(el=>el.getBoundingClientRect().bottom)
      return [low.length?(i?right-r.left:r.right-left)/height:0,(Math.max(top,...low)-top)/height]
    })
  }
  // The K.O. frames the two fighters, wherever the camera has them.
  function frame(s,until,box){
    const stage=root.parentElement.getBoundingClientRect(),unit=x=>x*100+'cqh'
    const {size,top,shrink,from,to}=knockout(s,stage.width/stage.height,until,{taken:taken(stage),still:calm.matches,cover:covered(root.parentElement)})
    const put=(el,vars)=>Object.entries(vars).forEach(([key,value])=>el.style.setProperty('--'+key,value))
    put(box,{size:unit(size),top:unit(top),shrink})
    ;[...box.children].forEach((letter,i)=>put(letter,{from:unit(from[i]),to:unit(to[i])}))
  }

  function shout({kind,parts,rules,winner,name,result,perfect,until},labels,s){
    const box=make('div',parts?'call-shout':'call-verdict')
    if(parts)box.append(...parts.map(part=>make('b','',part)))
    else{
      if(perfect)box.append(make('strong','','PERFECT'))
      const line=make('p',winner===undefined?'':'side'+winner)
      if(winner!==undefined)line.append(make('em','',labels[winner]))
      line.append(make('b','',name?name+' '+result:result))
      box.append(line)
    }
    if(until)frame(s,until,box)
    callout.dataset.call=kind
    callout.replaceChildren(box)
    if(rules){
      const list=make('p','call-rules')
      list.append(...rules.map(rule=>make('span','',rule)))
      callout.append(list)
    }
  }

  // A jump leads up behind the bars. Whichever part of them somebody passes lets
  // him show through, for as long as he is there.
  const parts=[$('fighter0'),clock.parentElement,$('fighter1')],stage=root.parentElement
  let places=[]
  new ResizeObserver(()=>{
    const all=stage.getBoundingClientRect()
    places=parts.map(el=>el.getBoundingClientRect()).map(r=>[(r.left-all.left)/all.width,(r.right-all.left)/all.width,(r.bottom-all.top)/all.height])
  }).observe(root)
  function veil(jumpers){
    const behind=places.map(([left,right,bottom])=>jumpers.some(({x,half,top})=>top<bottom&&x+half>left&&x-half<right))
    if(!is('behind',behind.join()))return
    behind.forEach((on,i)=>parts[i].classList.toggle('sheer',on))
    root.classList.toggle('airy',behind.includes(true))
  }

  let now=[]
  // The state that was just drawn, the player's own seat and what to call both.
  // Online also the last state from the server, to keep false hits off the HUD.
  function update(s,{seat=0,labels=[],confirmed}={}){
    // An older state than the one on screen is only on its way back to it.
    if(!desk.read(s,seat,confirmed))return now[seat]
    now=[0,1].map(i=>desk.seat(s,i,confirmed))
    const who=[0,1].map(i=>labels[i]||i+1+'P')
    for(const i of [0,1])panels[i](s.fighters[i],now[i],who[i])
    if(is('rest',now[0].rest))root.classList.toggle('rest',now[0].rest)
    const time=s.drill?'∞':String(s.time).padStart(2,'0'),hurry=!s.drill&&s.time<=10
    if(is('time',time)){
      clock.textContent=time
      if(hurry&&s.phase==='fight')play(clock,[{scale:1.22},{scale:1}],240)
    }
    if(is('hurry',hurry))clock.classList.toggle('danger',hurry)
    if(is('round',desk.title))round.textContent=desk.title
    const call=desk.call
    if(is('call',call?.id)&&call){
      shout(call,who,s)
      voice.textContent=call.voice
    }
    // Switching screens hides both boxes from outside.
    if(callout.hidden===!!call)callout.hidden=!call
    now.forEach(({cue},i)=>{
      if(!is('cue'+i,cue?.serial))return
      cues[i].classList.toggle('on',!!cue)
      if(!cue)return
      cueBox.hidden=false
      cues[i].textContent=cue.name
      play(cues[i],[{translate:(i?3:-3)+'em 0',opacity:0},{translate:'0 0',opacity:1}],170)
    })
    return now[seat]
  }
  return {update,veil,reset:desk.reset}
}
