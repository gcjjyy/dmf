// Who says what around a bout, and with which face. Seat 0 is the fighter that
// was picked, 1 the rival.
import {linesA} from './story-lines-a.js'
import {linesB} from './story-lines-b.js'

const lines=[...linesA,...linesB]
// Stands above the first bout of everybody.
export const premise='지면 자기 게임이 지워진다. 끝까지 살아남은 하나만 되살아난다.'

export function bout(hero,index){
  const entry=lines[hero-1]?.[index]
  if(!entry)throw new RangeError('Unknown bout')
  const [grudge,talk,[beaten,last],taunt]=entry
  // Only against the champion who ruined him does 피시키드 open his eyes.
  const awake=hero===1&&index===5
  return {
    grudge,premise:index?'':premise,
    talk:talk.map((text,i)=>({text,seat:1-i%2,moods:i<4?['glare','glare']:i===4?['glare','fury']:['fury','glare'],
      loud:i>3,awake:awake&&i===5})),
    won:[{text:beaten,seat:1,moods:['glare','beaten'],awake},{text:last,seat:0,moods:['glare','beaten'],awake}],
    lost:[{text:taunt,seat:1,moods:['beaten','fury'],loud:true}]
  }
}
