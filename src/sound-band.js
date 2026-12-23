// A band is one take of a song: its own mixer strips and echo. To change the
// arrangement the player fades the whole take out and starts another one on the
// beat.
import {drum,isDrum,strike,nameOf} from './sound-instruments.js'

// Level, place, share of the room, share of the echo, then what the part runs
// through: soft clipping [drive, trim], low cut, high cut. The voices of a
// `wide` part stand on both sides of its place.
const channels={
  kick:[.07,0,.02,0],thump:[.07,0,.04,0],snare:[.25,.06,.16,0],rim:[.13,.2,.2,0],clap:[.26,-.08,.2,0],
  hat:[.38,.34,.03,0],open:[.2,.34,.06,0],shaker:[.3,-.4,.06,0],crash:[.17,-.3,.2,0],tom:[.13,-.16,.14,0],
  bass:[.045,0,0,0],round:[.07,0,.04,0],
  drive:[.085,0,.05,0,{crush:[4,.5],low:180,high:4200,wide:.8}],stab:[.085,.1,.14,.12,{wide:.6}],
  pad:[.026,0,.25,0,{low:190,high:1500,wide:.9}],arp:[.14,-.45,.16,.3],
  lead:[.09,.06,.14,.24],second:[.052,-.25,.14,.14],piano:[.07,-.12,.16,.06],vibes:[.09,.3,.26,.18],brass:[.055,0,.2,.05,{high:3800,wide:.5}],
}
export const sidesOf=part=>channels[part][4]?.wide?2:1

// `quarter` is the length of a beat in seconds.
export function band(desk,{quarter,level=1}){
  const {ctx}=desk,rate=ctx.sampleRate
  const gain=(value,into)=>{const g=ctx.createGain();g.gain.value=value;if(into)g.connect(into);return g}
  const filter=(type,hz,into)=>{
    const f=ctx.createBiquadFilter()
    f.type=type;f.frequency.value=hz;f.Q.value=.7
    f.connect(into)
    return f
  }
  const pan=(value,into)=>{
    if(!value||!ctx.createStereoPanner)return into
    const p=ctx.createStereoPanner()
    p.pan.value=value
    p.connect(into)
    return p
  }
  const out=gain(level,desk.music),wet=gain(level,desk.musicRoom)
  // Dotted eighths that jump from side to side, each darker than the last.
  const echo=ctx.createDelay(1),other=ctx.createDelay(1),again=gain(.4,echo),dull=filter('lowpass',2600,pan(-.7,out))
  echo.delayTime.value=other.delayTime.value=.75*quarter
  echo.connect(dull).connect(gain(.6,other))
  other.connect(pan(.7,out))
  other.connect(again)
  let sources=[]

  const strips={}
  function strip(name){
    if(strips[name])return strips[name]
    const [loud,place,room,delay,{crush,low,high,wide}={}]=channels[name]
    const sides=(wide?[-wide,wide]:[0]).map(side=>{
      const last=gain(loud)
      last.connect(pan(place+side,out))
      // The room has only one ear.
      if(room)last.connect(gain(room*.65,wet))
      if(delay)last.connect(gain(delay,echo))
      let entry=last
      if(high)entry=filter('lowpass',high,entry)
      if(low)entry=filter('highpass',low,entry)
      if(!crush)return entry
      const dirt=desk.crush(crush[0])
      dirt.connect(gain(crush[1],entry))
      return dirt
    })
    return strips[name]={sides,gates:new Map()}
  }
  // The way into a strip for a stroke of this strength. Notes share these, since
  // every node costs time as long as the note waits for its turn.
  function gate(name,velocity){
    const {sides,gates}=strip(name),key=Math.max(1,Math.round(velocity*20))
    if(!gates.has(key)){
      const inputs=sides.map(side=>gain(key/20,side))
      let both=inputs[0]
      if(inputs.length>1){
        both=ctx.createChannelSplitter(2)
        inputs.forEach((g,i)=>both.connect(g,i))
      }
      gates.set(key,{inputs,both})
    }
    return gates.get(key)
  }
  const run=(source,from,until,offset=0)=>{
    source.start(from,...offset?[offset]:[])
    source.stop(until)
    sources.push({source,end:until})
  }
  // A recording that starts between two samples would be resampled. That costs
  // ten times as much and dulls it.
  const whole=t=>Math.ceil(t*rate-.001)/rate
  function playback(buffer,t,seconds,offset,into,speed=1){
    const s=ctx.createBufferSource(),from=whole(t)
    s.buffer=buffer
    if(speed!==1)s.playbackRate.value=speed
    s.connect(into)
    run(s,from,from+seconds/speed,offset)
  }
  function play(stroke,shift,t,seconds){
    const {part,velocity}=stroke,{inputs,both}=gate(part,velocity)
    if(isDrum(part)){
      const buffer=drum(ctx,part)
      playback(buffer,t,buffer.duration,0,both,stroke.rate)
      return
    }
    const kept=desk.bank?.get(nameOf(stroke,shift,seconds,inputs.length))
    if(kept)playback(kept.buffer,t,kept.seconds,kept.from,both)
    else strike(ctx,stroke,shift,t,seconds,inputs,run)
  }
  // Fade out at `when`, in `seconds`. An earlier end replaces a later one.
  let last=Infinity
  function end(when,seconds){
    if(when+seconds>=last)return
    last=when+seconds
    for(const {gain:g} of [out,wet]){
      g.cancelScheduledValues(0)
      g.setValueAtTime(level,when)
      g.linearRampToValueAtTime(0,last)
    }
    for(const {source,end} of sources)if(end>last)try{source.stop(last+.01)}catch{}
  }
  function tidy(){
    sources=sources.filter(s=>s.end>ctx.currentTime)
  }
  // True once it has faded out. Takes it off the desk at the same time.
  function over(){
    if(ctx.currentTime<=last+.05)return false
    for(const node of [out,wet,again])node.disconnect()
    return true
  }
  return {play,end,tidy,over}
}
