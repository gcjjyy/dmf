import {novelsA} from './novel-a.js'
import {novelsB} from './novel-b.js'
import {finale} from './story-dialogue.js'

export const storyTitle='월드 서킷'
const novels={...novelsA,...novelsB}

// The order of opponents is independent of story choices, so a rematch
// always has the same matchup and city challenge.
const rounds=['64강','32강','16강','8강','준결승','결승']
const circuit=[
  [3,9,5,2,8,12],
  [4,8,11,3,12,1],
  [7,12,10,4,6,2],
  [9,6,1,7,5,3],
  [10,3,8,11,4,6],
  [11,2,9,5,3,4],
  [8,5,2,9,11,10],
  [6,10,4,12,1,11],
  [12,11,3,8,10,7],
  [2,7,6,1,9,8],
  [1,4,12,10,7,5],
  [5,1,7,6,2,9],
]

export function novelFor(hero){
  if(!Number.isInteger(hero)||!novels[hero])throw new RangeError('Unknown fighter')
  return novels[hero]
}

export function chapters(hero){
  const {story,bouts}=novelFor(hero)
  return circuit[hero-1].map((rival,i)=>{
    const {title,loss,stakes}=bouts[i]
    return {story,rival,round:rounds[i],title,loss,stakes}
  })
}

export function ending(hero,choices=''){
  const {story,titles}=novelFor(hero)
  return {story,title:titles[finale(choices)]}
}
