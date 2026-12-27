// The page with the records of all online matches. It needs no sign-in.
import './brand.css'
import './battle.css'
import './ranking.css'
import {account} from './session.js'
import {roster} from './roster.js'

const portraits=import.meta.glob('./portraits/*.webp',{eager:true,import:'default'})
const $=id=>document.getElementById(id)
const make=(tag,...content)=>{
  const element=document.createElement(tag)
  element.append(...content)
  return element
}
const rate=({wins,losses})=>Math.round(wins/(wins+losses)*100)+'%'

function row(person,own){
  const {name}=roster[person.fighter-1],face=make('img'),who=make('div',face,make('b',person.name),make('small',name))
  face.src=portraits['./portraits/'+person.fighter+'.webp']
  face.alt=''
  who.className='who'
  const line=make('tr',...[person.place,who,person.wins,person.losses,rate(person)].map(x=>make('td',x)))
  line.classList.toggle('top',person.place<=3)
  line.classList.toggle('own',own)
  return line
}

let latest=0
async function load(){
  const request=++latest
  $('retry').disabled=true
  $('retry').textContent='불러오는 중'
  const data=await account('ranking')
  if(request!==latest)return
  $('retry').disabled=false
  $('retry').textContent=data.error?'다시 불러오기':'새로고침'
  if(data.error){
    // What is on the page already stays there.
    $('note').textContent=data.error
    return
  }
  const {ranking,players,mine}=data
  $('mine').hidden=!mine
  if(mine)$('mine').replaceChildren(make('b',mine.name),mine.place
    ?' · '+mine.place+'위 · '+mine.wins+'승 '+mine.losses+'패 · 승률 '+rate(mine)
    :' · 온라인 대전을 한 번 끝내면 순위에 오릅니다.')
  $('board').hidden=!ranking.length
  $('board').tBodies[0].replaceChildren(...ranking.map(person=>row(person,person.id===mine?.id)))
  $('note').textContent=!players?'아직 온라인 대전 기록이 없습니다. 첫 승의 주인공이 되어 보세요.'
    :'모두 '+players+'명'+(players>ranking.length?' 가운데 '+ranking.length+'명까지 보여 줍니다.':'')+' · 캐릭터는 가장 많이 쓴 것입니다.'
}
$('retry').onclick=load
// Somebody who comes back to the tab after a match wants to see that match.
document.addEventListener('visibilitychange',()=>{if(!document.hidden)load()})
load()
