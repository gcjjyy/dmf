// Hands for tests that need many matches: they press what beginners press, in
// bursts, hold back now and then, and get some motions right.
import {clips,strikes} from '../src/arsenal.js'
import {bits,maskOfWay,path} from '../src/commands.js'
import {movesOf} from '../src/kits.js'

export function random(seed){
  let x=seed
  return ()=>{
    x=x+0x6D2B79F5|0
    let t=Math.imul(x^x>>>15,1|x)
    t=t+Math.imul(t^t>>>7,61|t)^t
    return ((t^t>>>14)>>>0)/4294967296
  }
}
const blows=[bits.jab,bits.cross,bits.hook,bits.shin,bits.front,bits.high]
// Called once a tick with himself and the other one, answers with a mask.
export function hands(rand){
  const pick=list=>list[Math.floor(rand()*list.length)]
  let plan=[]
  const press=(mask,ticks)=>{for(let i=0;i<ticks;i++)plan.push(mask)}
  function motion(f){
    const skill=pick(movesOf(f.id)),way=dir=>maskOfWay(dir,f.face),key=pick(skill.keys)
    if(skill.command==='mash'){for(let i=0;i<6;i++){press(key,2);press(0,2)};return}
    if(skill.command==='dash'){press(way(6),2);press(0,2);press(way(6),1);press(0,3)}
    const steps=path(skill.command==='dash'?'':skill.command)
    for(const [dir,ticks] of steps)press(way(dir),ticks+Math.floor(rand()*3))
    press(way(steps.at(-1)[0])|key,rand()<.3?20:3)
  }
  return (f,foe)=>{
    const toward=foe.x>f.x?bits.right:bits.left
    // Now and then the guard goes up at the very last moment.
    if(strikes[foe.move]&&clips[foe.move].active[0]-foe.frame===3&&rand()<.3){plan=[];press(0,1);press(toward^bits.left^bits.right,9);press(0,1)}
    if(plan.length)return plan.shift()
    const roll=rand(),n=2+Math.floor(rand()*9)
    if(Math.abs(foe.x-f.x)>1.1&&roll<.5)press(toward,n)
    else if(roll<.24)press(toward^bits.left^bits.right|(rand()<.4?bits.down:0),n+12)
    else if(roll<.32)press(rand()<.5?bits.up|toward:0,n)
    else if(roll<.40)press(0,n)
    else if(roll<.46)press(bits.throw,n)
    else if(roll<.68)motion(f)
    else press(pick(blows)|(rand()<.3?bits.down:0),n)
    return plan.shift()??0
  }
}
