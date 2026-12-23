// The instruments. Drums are computed sample by sample, everything else is a few
// oscillators per note. A stroke is a note or a chord struck as one. It can be
// played live, or drawn once into the sound bank and then played from memory.
import {pitch} from './sound-voice.js'
import {shared} from './sound-desk.js'
const {sin,cos,exp,tanh,random,min,max,PI,round}=Math

const square=(t,hz)=>t*hz%1<.5?1:-1
const bursts=t=>exp(-t*190)+(t>.011?exp(-(t-.011)*190):0)+(t>.024?exp(-(t-.024)*24):0)
// [seconds, edge, sample(t, hiss, turn)]. `hiss` is noise without its lows, the
// lower the edge the thinner it gets. `turn` is a sine of a changing pitch.
const drums={
  thump:[.26,.5,(t,h,turn)=>turn(52+62*exp(-t*40))*exp(-t*15)*.9],
  rim:[.07,.7,(t,h)=>(sin(2*PI*1720*t)*.6+sin(2*PI*515*t)*.5)*exp(-t*95)+h*exp(-t*260)*.4],
  shaker:[.09,.26,(t,h)=>h*min(1,t/.02)*exp(-max(0,t-.02)*62)*1.5],
  hat:[.07,.22,(t,h)=>h*exp(-t*78)*1.7],
  kick:[.28,.5,(t,h,turn)=>tanh(2.2*turn(49+250*exp(-t*55))*exp(-t*13)+1.6*h*exp(-t*300))*.85],
  snare:[.24,.62,(t,h,turn)=>tanh(turn(178+70*exp(-t*50))*exp(-t*26)*.8+h*exp(-t*19)*.95)],
  open:[.32,.24,(t,h)=>h*exp(-t*13)*1.4],
  clap:[.24,.55,(t,h)=>h*bursts(t)*.8],
  tom:[.36,.6,(t,h,turn)=>tanh(1.5*turn(92+58*exp(-t*22))*exp(-t*9.5)+h*exp(-t*200)*.5)],
  crash:[1.7,.3,(t,h)=>(h*1.1+.1*(square(t,2478)+square(t,3622)+square(t,4873)+square(t,6384)))*exp(-t*2.9)],
}
export const isDrum=part=>part in drums
export const drum=(ctx,name)=>shared(ctx,name,()=>{
  const rate=ctx.sampleRate,[seconds,edge,sample]=drums[name]
  const buffer=ctx.createBuffer(1,round(seconds*rate),rate),data=buffer.getChannelData(0)
  let last=0,hiss=0,phase=0
  const turn=hz=>sin(phase+=2*PI*hz/rate)
  for(let i=0;i<data.length;i++){
    const noise=random()*2-1,t=i/rate
    hiss=edge*(hiss+noise-last)
    last=noise
    data[i]=sample(t,hiss,turn)*min(1,t/.0008)*min(1,(data.length-i)/(.006*rate))
  }
  return buffer
})
// One function per drum, so that a page can spread the work over the time
// before the first fight.
export const rehearsal=ctx=>Object.keys(drums).map(name=>()=>drum(ctx,name))

// Pulse waves of a given width: the narrower, the more nasal.
const pulse=(ctx,width)=>shared(ctx,'pulse'+width,()=>{
  const real=new Float32Array(41),imag=new Float32Array(41)
  for(let n=1;n<41;n++){
    real[n]=2/(n*PI)*sin(2*PI*n*width)
    imag[n]=2/(n*PI)*(1-cos(2*PI*n*width))
  }
  return ctx.createPeriodicWave(real,imag)
})

// `voices` are [detune in cents, octave, share]. `body` is [attack, seconds to
// fall, share kept while held, release], `lid` the low-pass at the start, where
// it settles and how fast. With `ratio` and `index` one sine bends another
// instead: a soft hammer, brighter the harder it is played.
const timbres={
  bass:{wave:'sawtooth',voices:[[0,0,1]],under:.55,body:[.004,.16,.55,.03],lid:[2600,760,.09],q:1.8},
  round:{wave:'triangle',voices:[[0,0,1],[0,1,.16]],body:[.006,.5,.3,.05],lid:[900,380,.2],q:.8},
  drive:{wave:'sawtooth',voices:[[-6,0,.6],[6,0,.6]],body:[.003,.1,.55,.035]},
  stab:{wave:.32,voices:[[-5,0,.6],[6,0,.5]],body:[.003,.12,.3,.04],lid:[4200,1300,.09],q:1.4},
  pad:{wave:'sawtooth',voices:[[-9,0,.5],[8,0,.5]],body:[.14,.6,.8,.22]},
  arp:{wave:.14,voices:[[0,0,1]],body:[.002,.11,.12,.03]},
  pulse:{wave:.25,voices:[[0,0,1]],body:[.004,.24,.62,.05],scoop:70,vibrato:16},
  blade:{wave:'sawtooth',voices:[[-7,0,.55],[7,0,.55]],body:[.006,.3,.7,.06],lid:[5200,2700,.16],q:.9,scoop:40,vibrato:13},
  reed:{wave:'square',voices:[[0,0,.62],[4,1,.2]],body:[.007,.26,.66,.05],lid:[4400,2400,.12],q:1.1,scoop:55,vibrato:18},
  whistle:{wave:'triangle',voices:[[0,0,1],[0,1,.12]],body:[.022,.4,.78,.09],scoop:30,vibrato:14},
  piano:{ratio:2,index:.55,body:[.004,.9,.2,.09]},
  vibes:{ratio:4,index:.4,body:[.003,1.1,.1,.2],least:.5},
}
// Lead voices for the fight songs.
export const leads=['pulse','blade','reed']
const usual={lead:'whistle',second:'whistle',brass:'blade'}

// `part` of a stroke is the place in the band, its timbre is what it sounds like.
const timbreOf=({part,voice})=>voice||usual[part]||part
const span=({least=0,body},seconds)=>max(seconds,least,body[0]+.01)
// How long it sounds, with its release.
export const lasts=(stroke,seconds)=>{
  const t=timbres[timbreOf(stroke)]
  return span(t,seconds)+t.body[3]+.005
}

// Up in a line, down along a curve to the held level, then out.
function shape(p,t,seconds,level,[attack,fall,keep,release]){
  const top=t+attack,end=t+seconds,settled=top+fall
  const held=end<settled?level*keep**((end-top)/fall):level*keep
  p.setValueAtTime(0,t)
  p.linearRampToValueAtTime(level,top)
  p.exponentialRampToValueAtTime(held,min(end,settled))
  p.setValueAtTime(held,end)
  p.exponentialRampToValueAtTime(level*.002,end+release)
  p.linearRampToValueAtTime(0,end+release+.004)
  return end+release+.005
}

// Draws a stroke at the time `t` into `sides`: one input, or a left and a right
// one between which its voices are divided. `run(source,from,until)` starts them.
export function strike(ctx,stroke,shift,t,seconds,sides,run){
  const timbre=timbres[timbreOf(stroke)],bright=stroke.velocity<.7?.55:1
  const gain=(value,into)=>{const g=ctx.createGain();g.gain.value=value;if(into)g.connect(into);return g}
  for(const [midi,share] of stroke.notes){
    const hz=pitch(midi+shift),long=span(timbre,seconds)
    let end
    if(timbre.ratio){
      const {ratio,index,body}=timbre,g=gain(0,sides[0])
      const o=ctx.createOscillator(),m=ctx.createOscillator(),depth=gain(0,o.frequency),peak=index*hz*ratio*bright
      end=shape(g.gain,t,long,share,body)
      o.frequency.value=hz
      m.frequency.value=hz*ratio
      depth.gain.setValueAtTime(peak,t)
      depth.gain.setTargetAtTime(peak*.12,t,.09)
      m.connect(depth)
      o.connect(g)
      run(o,t,end);run(m,t,end)
      continue
    }
    const {wave,voices,body,lid,q,under,scoop=0,vibrato}=timbre
    // Voices of the same strength need no gain of their own.
    const each=!under&&voices.every(v=>v[2]===voices[0][2])?voices[0][2]:1
    const inputs=sides.map(side=>{
      const g=gain(0,side)
      end=shape(g.gain,t,long,share*each,body)
      if(!lid)return g
      const f=ctx.createBiquadFilter()
      f.type='lowpass';f.Q.value=q
      f.frequency.setValueAtTime(lid[0]*(.4+.6*bright),t)
      f.frequency.setTargetAtTime(lid[1],t+.004,lid[2])
      f.connect(g)
      return f
    })
    // Long notes begin to sing after a moment.
    let sway
    if(vibrato&&seconds>.3){
      const lfo=ctx.createOscillator()
      sway=gain(0)
      sway.gain.setValueAtTime(0,t+.16)
      sway.gain.linearRampToValueAtTime(vibrato,t+.36)
      lfo.frequency.value=5.4
      lfo.connect(sway)
      run(lfo,t,end)
    }
    const add=(into,type,cents,octave,part)=>{
      const o=ctx.createOscillator()
      if(typeof type==='string')o.type=type
      else o.setPeriodicWave(pulse(ctx,type))
      o.frequency.value=hz*2**octave
      if(scoop){
        o.detune.setValueAtTime(cents-scoop,t)
        o.detune.linearRampToValueAtTime(cents,t+.035)
      }else o.detune.value=cents
      sway?.connect(o.detune)
      o.connect(part===each?into:gain(part/each,into))
      run(o,t,end)
    }
    for(const [i,voice] of voices.entries())add(inputs[i%inputs.length],wave,...voice)
    if(under)add(inputs[0],'sine',0,0,under)
  }
}

// The name of a stroke in the bank, and how to record it there.
export const nameOf=(stroke,shift,seconds,sides)=>
  ['~'+timbreOf(stroke)+sides,stroke.notes.map(([midi,share])=>midi+shift+(share===1?'':'*'+share.toFixed(2))),round(seconds*1000),stroke.velocity<.7?'soft':''].join('|')
export const recording=(stroke,shift,seconds,sides)=>({
  key:nameOf(stroke,shift,seconds,sides),seconds:lasts(stroke,seconds),channels:sides,
  draw({ctx},at){
    let into=[ctx.destination]
    if(sides>1){
      const merger=ctx.createChannelMerger(2)
      merger.connect(ctx.destination)
      into=[0,1].map(side=>{const g=ctx.createGain();g.connect(merger,0,side);return g})
    }
    strike(ctx,stroke,shift,at,seconds,into,(source,from,until)=>{source.start(from);source.stop(until)})
  },
})
