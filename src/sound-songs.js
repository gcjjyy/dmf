// The scores. Melodies read "E5/2" for a pitch and its length in sixteenths,
// "r4" for a rest and "|" between bars. Chords are one name per bar, or two
// joined by "/" when the bar is shared. Rhythms are sixteen characters a bar.
// All songs are original.
const letters={C:0,D:2,E:4,F:5,G:7,A:9,B:11}
const pitchOf=name=>letters[name[0]]+(name[1]==='#'?1:name[1]==='b'?-1:0)
const intervals={'':[0,4,7],m:[0,3,7],7:[0,4,7,10],m7:[0,3,7,10],maj7:[0,4,7,11],m7b5:[0,3,6,10],
  maj9:[0,4,7,11,14],m9:[0,3,7,10,14],9:[0,4,7,10,14],13:[0,4,7,10,14,21],sus:[0,5,7,10,14],'7b9':[0,4,7,10,13]}

export function chord(name){
  const [,root,kind]=/^([A-G][#b]?)(.*)$/.exec(name)
  return {name,root:(pitchOf(root)+12)%12,notes:intervals[kind]}
}
// One list of [step, midi, length] per bar.
export function line(text){
  return text.split('|').map(bar=>{
    let step=0
    const notes=[]
    for(const word of bar.trim().split(/\s+/)){
      const [,name,octave,length]=/^(?:([A-G][#b]?)(\d)\/|r)(\d+)$/.exec(word)
      if(name)notes.push([step,pitchOf(name)+12*(+octave+1),+length])
      step+=+length
    }
    if(step!==16)throw new Error('Bar of '+step+' sixteenths: '+bar)
    return notes
  })
}
const chords=text=>text.split(' ').map(bar=>bar.split('/').map(chord))
const section=(harmony,melody,extra)=>({chords:chords(harmony),melody:melody?line(melody):null,...extra})

// Voicings for the electric piano, chosen so that the hand hardly moves.
export const voicings={Fmaj9:[57,60,64,67],E7b9:[56,59,62,65],Am9:[55,59,60,64],Gm7:[53,58,62],C13:[52,57,58,62],
  Dm9:[53,57,60,64],G13:[53,57,59,64],G9:[53,57,59,62],Cmaj9:[52,55,59,62],Esus:[57,59,62,64],E7:[56,59,62,64],Em7:[55,59,62,64],
  A7b9:[55,58,61,64],Am7:[55,60,64],F:[53,57,60],G:[55,59,62],C:[52,55,60],Fmaj7:[52,57,60],Dm7:[53,57,60]}

// Late afternoon on the roof. A minor with a detour to its parallel major.
const lobby={
  name:'lobby',bpm:88,swing:.14,root:45,key:0,style:'lounge',
  form:['A','B','A2','C','B'],
  sections:{
    A:section('Fmaj9 E7b9 Am9 Gm7/C13 Fmaj9 E7b9 Am9 Am9',
      `r2 E5/2 E5/2 D5/2 C5/3 A4/3 C5/2|B4/6 G#4/2 B4/2 D5/4 r2|r2 C5/2 C5/2 B4/2 A4/3 G4/3 A4/2|Bb4/4 D5/2 F5/2 E5/6 r2|
       r2 E5/2 E5/2 F5/2 G5/3 E5/3 C5/2|D5/3 C5/3 B4/2 G#4/6 r2|A4/4 C5/2 E5/2 D5/3 C5/3 A4/2|G4/2 A4/10 r4`),
    B:section('Dm9 G9 Cmaj9 Am7 Dm9 Esus/E7 Am9 Gm7/C13',
      `A5/6 G5/2 F5/3 E5/3 F5/2|G5/4 F5/4 D5/3 B4/3 D5/2|E5/6 D5/2 E5/3 G5/3 B4/2|C5/8 r4 E5/2 G5/2|
       A5/6 G5/2 F5/3 E5/3 D5/2|E5/4 D5/4 B4/4 G#4/4|A4/12 r4|r4 Bb4/2 D5/2 E5/4 G5/4`,{full:true}),
    C:section('Fmaj9 G13 Em7 Am9 Fmaj9 G13 Cmaj9 A7b9',null,{thin:true}),
  },
}

// Running along the eaves. E minor, straight ahead.
const rooftop={
  name:'rooftop',gain:.8,bpm:152,swing:0,root:40,key:7,style:'rock',
  form:['A','B','A2','C','D','B'],
  sections:{
    A:section('Em C G D Em C D B7',
      `B4/3 E5/3 F#5/2 G5/4 F#5/2 E5/2|G5/3 E5/3 C5/2 E5/6 D5/2|D5/3 B4/3 D5/2 G5/4 A5/2 B5/2|A5/6 F#5/2 D5/4 E5/2 F#5/2|
       G5/3 F#5/3 E5/2 B4/4 E5/2 F#5/2|G5/6 A5/2 G5/3 E5/3 C5/2|F#5/3 G5/3 A5/2 F#5/4 D5/4|D#5/4 F#5/4 B5/6 r2`),
    B:section('C D Bm Em C D G B7',
      `G5/6 A5/2 B5/6 A5/2|A5/3 F#5/3 D5/6 E5/2 F#5/2|F#5/6 E5/2 D5/4 B4/4|E5/10 r2 E5/2 F#5/2|
       G5/6 A5/2 B5/4 G5/4|A5/3 B5/3 D6/6 B5/2 A5/2|B5/12 r4|A5/4 F#5/4 D#5/4 B4/4`,{full:true}),
    C:section('Em Em C D Em Em F B7',null,{thin:true}),
    D:section('Em C G D Em C D B7',null,{solo:true}),
  },
}

// Chase through the back lanes. D minor over a broken beat.
const alley={
  name:'alley',gain:.92,bpm:138,swing:.09,root:38,key:5,style:'funk',
  form:['A','A2','B','C','D','B'],
  sections:{
    A:section('Dm C Bb A7 Dm C Bb A7',
      `A4/2 D5/3 D5/1 E5/2 F5/4 E5/2 D5/2|E5/3 C5/3 G4/2 C5/4 D5/2 E5/2|D5/3 F5/3 D5/2 Bb4/4 C5/2 D5/2|C#5/6 E5/2 A4/6 r2|
       A4/2 D5/3 D5/1 E5/2 F5/4 G5/2 A5/2|G5/3 E5/3 C5/2 E5/4 F5/2 G5/2|F5/3 D5/3 F5/2 Bb5/4 A5/2 G5/2|A5/6 G5/2 E5/4 C#5/4`),
    B:section('Gm C7 F Bb Em7b5 A7 Dm A7',
      `Bb5/6 A5/2 G5/4 D5/4|G5/6 F5/2 E5/4 C5/4|A5/6 G5/2 F5/4 C5/4|F5/8 D5/4 F5/4|
       G5/6 F5/2 E5/4 D5/4|C#5/6 D5/2 E5/4 G5/4|F5/4 E5/2 D5/10|r4 A4/4 C#5/4 E5/4`,{full:true}),
    C:section('Dm Dm Bb C Dm Dm Gm A7',null,{thin:true}),
    D:section('Dm C Bb A7 Dm C Bb A7',null,{solo:true}),
  },
}

// Signs and headlights below. A minor, four on the floor.
const boulevard={
  name:'boulevard',gain:.86,bpm:156,swing:0,root:45,key:0,style:'dance',
  form:['A','B','A2','C','B','D'],
  sections:{
    A:section('Am F G Em Am F G E7',
      `A4/2 C5/2 E5/4 D5/2 C5/2 E5/4|F5/4 E5/2 D5/2 C5/4 A4/4|B4/2 D5/2 G5/4 F5/2 E5/2 D5/4|E5/6 D5/2 B4/4 r4|
       A4/2 C5/2 E5/4 D5/2 E5/2 A5/4|A5/4 G5/2 F5/2 E5/4 C5/4|D5/2 E5/2 F5/4 G5/2 A5/2 B5/4|G#5/6 A5/2 B5/4 E5/4`),
    B:section('F G Em Am F G C E7',
      `A5/3 A5/3 C6/2 B5/4 A5/4|B5/3 B5/3 D6/2 C6/4 B5/4|G5/3 G5/3 B5/2 A5/4 G5/4|E5/6 G5/2 A5/8|
       A5/3 A5/3 C6/2 B5/4 A5/4|B5/3 C6/3 D6/2 B5/4 G5/4|E6/6 D6/2 C6/4 G5/4|B5/4 G#5/4 E5/4 B5/4`,{full:true}),
    C:section('Am Am F F Dm Dm E7 E7',null,{thin:true}),
    D:section('Am F G Em Am F G E7',null,{solo:true}),
  },
}

// Both endings open under the top line of their cue in sound-effects.js.
const victory={
  name:'victory',bpm:120,swing:.1,root:48,key:0,style:'finale',
  form:['O','L'],from:1,
  sections:{
    O:section('G F/G C C',null,{opening:true}),
    L:section('C Am7 F G C Am7 F G',
      `r16|r4 E5/2 G5/2 A5/4 G5/4|F5/6 E5/2 C5/8|D5/6 E5/2 D5/4 B4/4|C5/8 r4 E5/2 G5/2|A5/4 G5/2 E5/2 G5/8|A5/3 G5/3 F5/2 E5/4 C5/4|D5/12 r4`),
  },
}
const defeat={
  name:'defeat',bpm:120,swing:.1,root:45,key:0,style:'finale',
  form:['O','L'],from:1,
  sections:{
    O:section('Am7/Dm7 E7/Am7 Am7 E7',null,{opening:true}),
    L:section('Am7 Fmaj7 Dm7 E7 Am7 Fmaj7 Dm7 E7',
      `r16|r4 C5/2 E5/2 D5/4 C5/4|A4/8 F4/4 A4/4|B4/12 r4|r4 A4/2 C5/2 E5/8|D5/6 C5/2 A4/8|F4/4 A4/4 D5/4 C5/4|B4/8 G#4/4 r4`),
  },
}

export const songs={lobby,victory,defeat}
const themes=[rooftop,alley,boulevard]
export const fights=themes
// Which song, how many semitones away and with which lead. Key and lead belong
// to the two fighters, whichever side they stand on. The song is another one in
// every match.
export function pairing([a,b],bout=0){
  return {song:themes[(a+b+bout)%themes.length],shift:(a*b+Math.abs(a-b))%5-2,lead:(a*b)%3}
}
