// Who plays what. Turns one bar of a score into notes
// {step, length, part, midi, velocity}, in sixteenths. No audio in here.
import {voicings} from './sound-songs.js'

const force={X:1,x:.78,o:.55,'-':.32}
const hits=(part,pattern,extra)=>[...pattern].flatMap((c,step)=>force[c]?[{part,step,length:1,velocity:force[c],...extra}]:[])
const scale=[0,2,4,5,7,9,11]
const inScale=(song,midi)=>scale.includes((midi-song.key+120)%12)
// The nearest place for a pitch class at or above a note.
const above=(pc,floor)=>floor+(pc-floor%12+12)%12
const chordAt=(bar,step)=>bar[Math.min(bar.length-1,Math.floor(step*bar.length/16))]
// Sevenths and ninths that fit the key.
const colour=(song,c,high,low)=>inScale(song,c.root+high)?high:low

const beats={
  rock:{
    plain:{kick:'X.....x.x.x.....',snare:'....X.......X..-',hat:'x.o.x.o.x.o.x.o.'},
    full:{kick:'X..x..x.X.x...x.',snare:'....X..-.-..X..-',open:'x...o...x...o...',hat:'..o...o...o...o.'},
    thin:{kick:'X.........x.....',snare:'........X.......',hat:'x...o...x...o...'},
    rest:{hat:'x...o...x...o...'},
    hot:{hat:'.-.-.-.-.-.-.-.-',kick:'..............x.'},
  },
  funk:{
    plain:{kick:'X.x.......xx....',snare:'....X..-.-..X..-',hat:'x.oox.oox.oox.oo'},
    full:{kick:'X.x...x...xx..x.',snare:'....X..-.-..X.-x',open:'..............x.',hat:'x.xox.xox.xox.x.'},
    thin:{kick:'X.......x.......',rim:'....x.......x..o',hat:'..o...o...o...o.'},
    rest:{rim:'....o.......o...',hat:'o...o...o...o...'},
    hot:{hat:'.-..-.-..-..-.-.',kick:'.......x........',clap:'....x.......x...'},
  },
  dance:{
    plain:{kick:'X...X...X...X...',clap:'....x.......x...',open:'..x...x...x...x.',hat:'o--oo--oo--oo--o'},
    full:{kick:'X...X...X...X...',clap:'....X.......X...',snare:'....o.......o.-o',open:'..X...X...X...X.',hat:'o--oo--oo--oo--o'},
    thin:{kick:'X.......x.......',hat:'..o...o...o...o.',shaker:'o--oo--oo--oo--o'},
    rest:{shaker:'o--oo--oo--oo--o'},
    hot:{snare:'......-......-.-',tom:'...........o..o.'},
  },
  lounge:{
    plain:{thump:'x.......o.x.....',rim:'....o.......o...',shaker:'x-o-x-o-x-o-x-o-'},
    full:{thump:'x.....o.o.x.....',rim:'....o.......o..-',shaker:'x-o-x-o-x-o-x-o-',hat:'....-.......-...'},
    thin:{rim:'....-.......-...',shaker:'x-o-x-o-x-o-x-o-'},
  },
  finale:{plain:{thump:'x.....o...x.....',rim:'....o.......o...',shaker:'x-o-x-o-x-o-x-o-'}},
}
// The last bar of eight leads on to what follows.
const fills=[
  [['snare','........x.xx....'],['tom','............x.x.',{rate:1.25}],['tom','.............x.x',{rate:.9}]],
  [['snare','........x..x..xx'],['tom','..........x.x...',{rate:1.1}]],
  [['snare','............xxXX'],['tom','........x.x.....',{rate:1.3}]],
]

function drums(song,{mode,level,bar,length,round}){
  const kit=beats[song.style],set=kit[mode]||kit.plain
  const last=bar===length-1&&level>0&&song.style!=='lounge'&&song.style!=='finale'
  const cut=last?[...Array(8).fill(1),...Array(8).fill(0)]:null
  const notes=[]
  for(const part in set)notes.push(...hits(part,set[part]).filter(n=>!cut||cut[n.step]||part==='kick'))
  if(level>1&&kit.hot)for(const part in kit.hot)notes.push(...hits(part,kit.hot[part]).filter(n=>!cut||cut[n.step]))
  if(last)for(const [part,pattern,extra] of fills[round%fills.length])notes.push(...hits(part,pattern,extra))
  if(level>0&&bar===0&&song.style!=='lounge'&&song.style!=='finale')notes.push({part:'crash',step:0,length:16,velocity:mode==='thin'?.6:1})
  return notes
}

// Where the bass is heading: the note right beside the next root, if possible
// out of the chord that still sounds, like the leading note of a dominant.
function approach(song,c,from,to){
  const side=to>=from?-1:1,near=[side,-side,2*side].map(d=>to+d)
  return near.find(n=>c.notes.some(i=>(c.root+i)%12===n%12))??near.find(n=>inScale(song,n))??to+side
}
function bass(song,bar,next,{mode,level}){
  const c=bar[0],low=above(c.root,33),goal=above(next.root,33),up=low+12
  const fifth=low+(c.notes[2]),note=(step,midi,length,velocity=.85)=>({part:'bass',step,midi,length,velocity})
  if(level===0)return [note(0,above(song.root%12,33),15,.5)]
  if(song.style==='rock'){
    if(mode==='thin')return [note(0,low,7),note(8,low,4,.7),note(12,fifth,3,.7)]
    return [0,2,4,6,8,10].map(s=>note(s,mode==='full'&&s===6?up:low,1.7,s%8?.7:.95)).concat(note(12,fifth,1.7,.8),note(14,approach(song,c,fifth,goal),1.7,.8))
  }
  if(song.style==='funk'){
    if(mode==='thin')return [note(0,low,6),note(10,low,2,.6),note(12,up,3,.7)]
    const seventh=low+colour(song,c,10,9)
    return [note(0,low,2.4,1),note(3,low,.8,.6),note(6,up,1.2,.85),note(7,seventh,.9,.6),note(8,low,1.6,.9),note(11,fifth,.9,.65),
      note(12,seventh,1.6,.8),note(14,approach(song,c,low,goal),1.6,.8)]
  }
  if(mode==='thin')return [note(0,low,15,.8)]
  return [0,2,3,6,7,8,10,11,14].map(s=>note(s,s%4===2?up:low,s%4===2?1.5:.9,s%4===2?.9:.75)).concat(note(15,approach(song,c,low,goal),.9,.7))
}

// Three notes around middle C, whichever inversion moves least.
function triad(c,centre=61){
  const tones=c.notes.slice(0,c.notes.length>3?4:3).map(n=>(c.root+n)%12)
  return tones.map(pc=>{const n=above(pc,centre-6);return n>centre+6?n-12:n}).sort((a,b)=>a-b)
}
function backing(song,bar,{mode,level,round}){
  const c=bar[0],notes=[],low=above(c.root,40)
  const power=[low,low+c.notes[2],low+12]
  if(level===0)return triad(c).map(midi=>({part:'pad',step:0,length:15.5,midi,velocity:.7}))
  if(song.style==='rock'){
    const strum=(pattern,length)=>{for(const {step,velocity} of hits('drive',pattern))for(const [i,midi] of power.entries())notes.push({part:'drive',step,length,midi,velocity:velocity*[1,.9,.55][i]})}
    if(mode==='thin')strum('X...............',14)
    else if(mode==='full')strum('X..x..x.X..x..x.',2.6)
    else strum('X.o.o.X.o.o.X.o.',1.1)
  }else{
    const pattern=song.style==='funk'?(mode==='thin'?'..x.......x.....':'..x..o....x..o..'):mode==='thin'?'':'x..x..x...x.x...'
    for(const {step,velocity} of hits('stab',pattern))for(const midi of triad(c,66))notes.push({part:'stab',step,length:song.style==='funk'?.8:1.4,midi,velocity})
  }
  if(mode==='thin'||mode==='full')for(const midi of triad(c))notes.push({part:'pad',step:0,length:15.5,midi,velocity:mode==='full'?.7:1})
  // Broken chords: soft behind the second verse, leading in the break.
  if(mode==='thin'||round%2===1&&mode==='plain'||level>1){
    const ladder=[0,12,24].flatMap(o=>triad(c,68).map(n=>n+o)).slice(0,7),way=[0,1,2,3,4,5,4,3,2,3,4,5,6,5,3,1]
    for(let step=0;step<16;step+=mode==='thin'||song.style==='dance'?1:2)
      notes.push({part:'arp',step,length:1,midi:ladder[way[step]%ladder.length],velocity:(mode==='thin'?1:.6)*(step%4?.7:1)})
  }
  return notes
}

// Notes that lie a semitone above another one, also an octave higher, grate.
const clear=(voicing,n)=>!voicing?.some(v=>n-v===1||n-v===13)
// The highest chord note at least a third below the tune.
function under(c,midi,voicing){
  for(let n=midi-3;n>midi-10;n--)if(c.notes.some(i=>(c.root+i)%12===n%12)&&clear(voicing,n))return n
  return midi-12
}
function tune(song,part,bar,{mode,level,index,voice,round}){
  const notes=[]
  if(part.melody)for(const [step,midi,length] of part.melody[index]){
    const velocity=step%8===0?1:step%4===0?.92:.84
    notes.push({part:'lead',voice,step,midi,length:length*.94,velocity})
    // The chorus is sung in two voices, and higher when it gets tight.
    if(level>1)notes.push({part:'second',voice,step,midi:midi+12,length:length*.94,velocity:velocity*.62})
    if(mode==='full'||round%2===1)notes.push({part:'second',voice,step,midi:under(chordAt(bar,step),midi),length:length*.94,velocity:velocity*.8})
  }
  // A solo that runs through the chords and lands on the third.
  if(part.solo){
    const c=bar[0],tones=[0,12,24].flatMap(o=>c.notes.slice(0,3).map(n=>above(c.root,57)+n+o))
    const figure=[[4,3,2,3,4,5,4,3,2,3,4,5,6,5,4,3],[2,3,4,2,3,4,5,3,4,5,6,4,5,6,7,5],[7,6,5,4,6,5,4,3,5,4,3,2,4,3,2,1]][(index+round)%3]
    if(index%4===3)notes.push({part:'lead',voice,step:0,midi:tones[4],length:7.4,velocity:1},...[8,10,12,14].map((step,i)=>({part:'lead',voice,step,midi:tones[4-i],length:1.7,velocity:.85})))
    else for(let step=0;step<16;step++)notes.push({part:'lead',voice,step,midi:tones[figure[step]],length:.9,velocity:step%4?.7:.95})
  }
  return notes
}

function lounge(song,part,bar,next,{mode,index}){
  const notes=[],soft=song.style==='finale'
  const comp=bar.length>1?[[0,7],[8,7]]:mode==='full'?[[0,5],[6,2],[10,5]]:[[0,6],[7,2],[10,4]]
  for(const [step,length] of comp)for(const [i,midi] of voicings[chordAt(bar,step).name].entries())
    notes.push({part:'piano',step,length,midi,velocity:(step?.6:.8)*(1-.04*i)})
  for(const [i,c] of bar.entries()){
    const step=i*8,low=above(c.root,33),goal=i<bar.length-1?bar[i+1]:next,fifth=low+(c.notes[2]===5?7:c.notes[2])
    notes.push({part:'round',step,length:bar.length>1?6:5,midi:low,velocity:.95})
    if(bar.length<2)notes.push({part:'round',step:7,length:1,midi:low,velocity:.5},{part:'round',step:8,length:5,midi:fifth>45?fifth-12:fifth,velocity:.8})
    notes.push({part:'round',step:step+(bar.length>1?6:14),length:1.8,midi:approach(song,c,low,above(goal.root,33)),velocity:.7})
  }
  if(part.melody)for(const [step,midi,length] of part.melody[index]){
    notes.push({part:'lead',voice:'whistle',step,midi,length:length*.95,velocity:step%4?.8:.92})
    const c=chordAt(bar,step)
    if(mode==='full'&&!soft)notes.push({part:'vibes',step,midi:under(c,midi,voicings[c.name]),length,velocity:.5})
  }
  // Where the tune is silent the vibraphone answers.
  else if(!soft){
    const voicing=voicings[bar[0].name],tones=voicing.map(n=>n+12).filter(n=>clear(voicing,n)),way=index%2?[[0,3],[3,2],[6,1],[8,2],[11,0]]:[[2,0],[4,1],[6,2],[8,3],[12,2]]
    for(const [step,k] of way)notes.push({part:'vibes',step,midi:tones[k%tones.length],length:4,velocity:step%8?.7:.9})
  }
  return notes
}
// Chords under the top line of the victory and defeat cues, at 120 beats a
// minute. The cue places its notes on sixteenths 0, 4, 8 and 12.
function opening(song,bar){
  const won=song.name==='victory'
  const brass=(step,length,list,velocity=.9)=>list.map(midi=>({part:'brass',step,length,midi,velocity}))
  const low=(step,length,midi)=>({part:'round',step,length,midi,velocity:1})
  if(won&&bar===0)return [...hits('snare','x.ox............'),...hits('thump','....X...X.......'),
    ...brass(4,1.8,[53,57,60]),...brass(6,1.8,[55,59,62]),...brass(8,8,[52,55,60,64],1),low(4,1.8,41),low(6,1.8,43),low(8,8,36),{part:'crash',step:8,length:8,velocity:.9}]
  if(won)return [...voicings.C.map(midi=>({part:'piano',step:0,length:15,midi:midi+12,velocity:.6})),...[0,3,6,9,12].map((step,i)=>({part:'vibes',step,length:4,midi:[72,76,79,84,88][i],velocity:.7})),...hits('tom','............x.xx',{rate:1.2}),low(0,8,36)]
  if(bar===0)return [...brass(0,3.8,[55,60,64],.6),...brass(4,3.8,[53,57,62],.6),...brass(8,3.8,[52,56,62],.6),...brass(12,4,[52,57,60],.7),low(0,3.8,45),low(4,3.8,38),low(8,3.8,40),low(12,4,33),...hits('thump','x...x...x...x...')]
  return [...voicings.Am7.map(midi=>({part:'piano',step:0,length:12,midi,velocity:.6})),low(0,8,33),...hits('rim','............o.o.')]
}

// One bar of the section `name`. `level` is 0 while nobody fights, 1 in a fight
// and 2 when it is about to end. `following` is the section that comes next.
export function arrange(song,{name,index,level=1,voice='pulse',following=name}){
  // "A2" is A again with a second voice and broken chords behind it.
  const part=song.sections[name[0]],round=name.length>1?1:0,bar=part.chords[index],length=part.chords.length
  if(part.opening)return opening(song,index)
  const next=(part.chords[index+1]||song.sections[following[0]].chords[0])[0]
  const mode=level===0?'rest':part.full?'full':part.thin?'thin':'plain'
  const how={mode,level,index,bar:index,length,round,voice}
  if(song.style==='lounge'||song.style==='finale')return [...drums(song,how),...lounge(song,part,bar,next,how)]
  if(level===0)return [...drums(song,how),...bass(song,bar,next,how),...backing(song,[{root:song.root%12,notes:[0,7,12]}],how)]
  return [...drums(song,how),...bass(song,bar,next,how),...backing(song,bar,how),...tune(song,part,bar,how)]
}
// The bar that leads into a fight: a roll that grows and a rising line.
export function pickup(song,index,count){
  const left=count-index,notes=[{part:'bass',step:0,midi:above(song.root%12,33),length:15,velocity:.6}]
  if(left>1)return [...notes,...hits('hat','x...x...x...x...')]
  for(let step=0;step<16;step++){
    notes.push({part:'snare',step,length:1,velocity:.12+.5*(step/15)**1.6,...step%4===0&&{velocity:.2+.6*(step/15)**1.3}})
    if(step%2===0)notes.push({part:'arp',step,length:1,midi:above(song.root%12,60)+[0,3,7,12,15,19,24,27][step/2]+(song.key===0&&song.root%12===0?1:0),velocity:.3+step/20})
  }
  return notes
}

// Notes of one part that start and end together become one stroke, with the
// strength of the strongest and a list of [midi, share].
export function strokes(notes){
  const list=new Map()
  for(const {midi,velocity=.8,...n} of notes){
    const key=[n.part,n.step,n.length,n.voice,midi===undefined&&n.rate].join()
    if(!list.has(key))list.set(key,{...n,velocity:0,notes:[]})
    const stroke=list.get(key)
    stroke.velocity=Math.max(stroke.velocity,velocity)
    if(midi!==undefined)stroke.notes.push([midi,velocity])
  }
  for(const s of list.values())s.notes=s.notes.map(([midi,velocity])=>[midi,velocity/s.velocity]).sort((a,b)=>a[0]-b[0])
  return [...list.values()]
}
