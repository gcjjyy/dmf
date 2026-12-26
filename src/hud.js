// The fight HUD: health, clock, super gauge, combos and round calls.
// commentary.js decides what there is to say, this file puts it on the page and
// writes to the DOM only where something changed.
import './hud.css'
import {signs} from './commands.js'
import {finisher} from './kits.js'
import {roster} from './roster.js'
import {commentary} from './commentary.js'
import {knockout} from './knockout.js'

const portraits=import.meta.glob('./portraits/*.webp',{eager:true,import:'default'})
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
    '<div class="super" role="meter" aria-valuemin="0" aria-valuemax="100"><i></i><p><b>필살기</b><span></span><kbd></kbd></p></div></section>'+
    '<div class="hud-feed" aria-hidden="true"><p class="hud-word"></p><p class="hud-combo"><b></b><i>HITS</i><span></span></p></div>'
  const at=q=>root.querySelector(q),is=memory(),out=i?1:-1
  const [head,img,label,name,hp,power,technique,way,note,chain]=
    ['.head','img','em','.names b','.hp','.super','.super span','.super kbd','.hud-word','.hud-combo'].map(at)
  const wins=root.querySelectorAll('.wins i')
  let health=100
  return (f,now,who,mine)=>{
    if(is('id',f.id)){
      const {name:text,color}=roster[f.id-1]
      img.src=portraits['./portraits/'+f.id+'.webp']
      head.style.background=color
      name.textContent=text
      technique.textContent=finisher(f.id).name
    }
    // The hands that make it are only shown to whom they belong. A motion that has to
    // be made twice is written once, two of them would meet below the clock.
    const {command,buttons}=finisher(f.id),[,half]=command.match(/^(\d+)\1$/)||[]
    const hint=mine?signs(half||command,f.face).map(({sign,charge})=>charge?sign+'모아':sign).join('')+(half?'×2':'')+' + '+(buttons==='kick'?'발':'주먹'):''
    if(is('way',hint))way.textContent=hint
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
    if(is('spoken',spoken)){
      hp.setAttribute('aria-label',spoken)
      power.setAttribute('aria-label',roster[f.id-1].name+' 필살기 게이지')
    }
    if(is('trail',now.trail))hp.style.setProperty('--trail',1-now.trail/100)
    const full=now.gauge>=1,share=full?100:Math.floor(now.gauge*100)
    if(is('gauge',share)){
      power.style.setProperty('--full',share/100)
      power.setAttribute('aria-valuenow',share)
    }
    if(is('full',full))power.classList.toggle('ready',full)
    if(is('ready',now.ready)&&now.ready){
      play(power.firstChild,[{},{scale:'1 2.4',filter:'brightness(1.7)',offset:.3},{}],420)
      // It hops instead of growing, beside it stands the clock.
      play(technique.parentElement,[{},{translate:'0 -.35em',filter:'brightness(1.5)',offset:.25},{}],560,120)
    }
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
        // It stretches upwards, a quick flurry would cover the word beside it all along.
        play(count,[{scale:'1.04 1.42'},{scale:'1 .94',offset:.55},{scale:1}],210)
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
    for(const i of [0,1])panels[i](s.fighters[i],now[i],who[i],i===seat)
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
