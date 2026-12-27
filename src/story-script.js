export const storyTitle='월드 서킷'

const rounds=['64강','32강','16강','8강','준결승','결승']
const routes=[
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
  [5,1,7,6,2,9]
]

export function chapters(hero){
  if(!Number.isInteger(hero)||hero<1||hero>routes.length)throw new RangeError('Unknown fighter')
  return routes[hero-1].map((rival,i)=>({rival,round:rounds[i]}))
}
