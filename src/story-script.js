import {routesA} from './story-routes-a.js'
import {routesB} from './story-routes-b.js'

export const storyTitle='월드 서킷'

function route(hero){
  const story=routesA[hero]||routesB[hero]
  if(!Number.isInteger(hero)||!story)throw new RangeError('Unknown fighter')
  return story
}
export function chapters(hero){
  const {title:story,bouts}=route(hero)
  return bouts.map(bout=>({story,...bout}))
}
export function ending(hero){
  const {title:story,ending}=route(hero)
  return {story,...ending}
}
