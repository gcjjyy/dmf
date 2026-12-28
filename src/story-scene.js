// Two faces and what they have to say to each other, over whatever the stage
// shows behind them. One press shows the whole line, the next one goes on.
import './story-scene.css'
import {createElement,ChevronsRight} from 'lucide'
import {calm,make} from './hud.js'
import {roster} from './roster.js'

const paintings=import.meta.glob('./story-faces/*.webp',{eager:true,import:'default'})

// Milliseconds per letter, and how long a new line cannot be waved away.
const pace=24,settle=180
export function storyScene(container){
  const root=make('section'),grudge=make('div','grudge'),busts=[make('div','bust hero'),make('div','bust rival')]
  const speech=make('div','speech'),who=make('b'),words=make('p'),said=make('span'),rest=make('span','rest')
  const more=make('i','more'),skip=make('button','','건너뛰기'),flash=make('div','clash')
  root.id='storyScene';root.hidden=true;flash.hidden=true
  root.setAttribute('aria-label','대전 전후 장면')
  skip.id='skipScene'
  skip.append(createElement(ChevronsRight,{'aria-hidden':'true'}))
  speech.setAttribute('aria-live','polite')
  more.setAttribute('aria-hidden','true')
  words.append(said,rest);speech.append(who,words,more)
  root.append(grudge,...busts,speech,skip)
  container.append(root,flash)
  flash.onanimationend=()=>{flash.hidden=true}
  let lines=[],at=0,ids=[1,2],done=null,typing=0,born=0,cast=''

  function draw(seat,mood,awake){
    const name=ids[seat]+(awake&&ids[seat]===1?'b':'')+'-'+mood
    for(const img of busts[seat].children)img.hidden=img.dataset.face!==name
  }
  // All faces of the two are fetched before they speak, so none comes late.
  function prepare(...pair){
    if(cast===pair.join())return
    cast=pair.join();ids=pair
    busts.forEach((bust,i)=>bust.replaceChildren(...Object.entries(paintings)
      .map(([path,src])=>[path.slice(14,-5),src]).filter(([name])=>parseInt(name)===pair[i])
      .map(([name,src])=>{
        const img=make('img')
        img.alt='';img.draggable=false;img.dataset.face=name;img.src=src;img.hidden=true
        return img
      })))
  }
  function finishLine(){
    cancelAnimationFrame(typing);typing=0
    said.textContent=lines[at].text;rest.textContent=''
    root.classList.add('ready')
  }
  function line(){
    const {text,seat,moods,loud,awake}=lines[at],start=performance.now()
    born=start
    root.classList.remove('ready')
    root.dataset.seat=seat
    root.classList.toggle('loud',!!loud)
    moods.forEach((mood,i)=>draw(i,mood,!!awake&&!i))
    who.textContent=roster[ids[seat]-1].name
    who.style.setProperty('--tone',roster[ids[seat]-1].color)
    // Restart the push of whoever speaks.
    busts.forEach((bust,i)=>{
      bust.classList.remove('speaks')
      if(i===seat){void bust.offsetWidth;bust.classList.add('speaks')}
    })
    if(calm.matches)return finishLine()
    // All of it is laid out at once, so that no word jumps to the next row.
    const type=now=>{
      const n=Math.max(0,Math.floor((now-start)/pace))
      if(n>=text.length)return finishLine()
      said.textContent=text.slice(0,n);rest.textContent=text.slice(n)
      typing=requestAnimationFrame(type)
    }
    said.textContent='';rest.textContent=text
    typing=requestAnimationFrame(type)
  }
  function end(){
    const go=done
    close()
    go?.()
  }
  function next(){
    if(!lines.length)return
    if(typing)return finishLine()
    if(performance.now()-born<settle)return
    if(++at<lines.length)line()
    else end()
  }
  function close(){
    cancelAnimationFrame(typing);typing=0
    lines=[];done=null
    root.hidden=true
  }
  skip.onclick=e=>{e.stopPropagation();end()}
  root.onclick=next
  return {
    prepare,
    // The old score between the two, while the rival is already striking.
    announce({grudge:text,premise},skipped){
      close()
      grudge.replaceChildren(...premise?[make('small','',premise)]:[],make('strong','',text))
      root.className='opening'
      done=skipped
      root.hidden=false
    },
    play(hero,rival,next,then){
      close()
      prepare(hero,rival)
      lines=next;at=0;done=then
      root.className='talking'
      root.hidden=false
      line()
    },
    flash(){
      flash.hidden=true
      if(calm.matches)return
      void flash.offsetWidth
      flash.hidden=false
    },
    next,close,skip:end,
    get open(){return !root.hidden},
    get talking(){return lines.length>0}
  }
}
