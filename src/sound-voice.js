// One sounding cue. Its layers share an output, so the whole cue can be placed,
// echoed and cut short as one. Times are seconds after the cue began.
const {random,max,sqrt}=Math
export const between=(a,b)=>a+(b-a)*random()
export const pitch=midi=>440*2**((midi-69)/12)

// Where a sound goes: level, place and a share of the room. Everything that is
// started on it can be cut short as one.
export function outlet(desk,{at=0,pan=0,level=1,room=0,rate=1,rank=1}){
  const {ctx}=desk,sources=[]
  const gain=(value,into)=>{const g=ctx.createGain();g.gain.value=value;if(into)g.connect(into);return g}
  // A panner divides the power between two ears, without one both get all of it.
  const aside=pan&&ctx.createStereoPanner?Math.SQRT2:1,out=gain(level*aside)
  if(aside>1){
    const place=ctx.createStereoPanner()
    place.pan.value=pan
    out.connect(place).connect(desk.effects)
  }else out.connect(desk.effects)
  if(room)out.connect(gain(room/aside,desk.effectsRoom))
  const start=Math.max(at,ctx.currentTime+.004)
  const self={out,level:level*aside,gain,start,rate,rank,end:start,
    run(source,from,until,...offset){
      source.start(from,...offset)
      source.stop(until)
      sources.push(source)
      self.end=Math.max(self.end,until)
    },
    cut(fade=.06){
      const t=ctx.currentTime
      out.gain.setTargetAtTime(0,t,fade/4)
      for(const s of sources)try{s.stop(t+fade*1.6)}catch{}
      self.end=Math.min(self.end,t+fade*1.6)
    }}
  return self
}

export function voice(desk,options={}){
  const {ctx}=desk,self=outlet(desk,options),{out,gain,start,rate}=self

  // Every layer rises from silence, falls by 60 dB and closes the last gap in a
  // straight line, so nothing begins or ends on a sample that is not zero.
  // `swell` seconds of slow growth turn a burst into something passing by.
  function envelope(into,{at=0,attack=.0015,swell=0,hold=0,length=.1,level=.5}){
    const g=gain(0),p=g.gain,t=start+at/rate,top=t+max(swell/rate||attack/rate,.001)
    const fall=top+hold/rate,end=fall+length/rate
    p.setValueAtTime(0,t)
    if(swell>.012)p.linearRampToValueAtTime(level*.03,t+.004).exponentialRampToValueAtTime(level,top)
    else p.linearRampToValueAtTime(level,top)
    if(hold)p.setValueAtTime(level,fall)
    p.exponentialRampToValueAtTime(level*.001,end)
    p.linearRampToValueAtTime(0,end+.004)
    g.connect(into||out)
    return {g,t,top,end:end+.005}
  }
  // From `hz` to `to`, over `over` seconds or the whole layer. `via` is where it
  // is at the loudest moment.
  function glide(p,hz,{to=hz,via,over},e){
    p.setValueAtTime(hz*rate,e.t)
    if(via)p.exponentialRampToValueAtTime(via*rate,e.top)
    if(to!==hz||via)p.exponentialRampToValueAtTime(to*rate,max(over?e.t+over/rate:e.end,e.top+.002))
  }

  // Envelopes open at any time, oscillators start with a block of 128 samples:
  // otherwise Chromium modulates the first block out of step, and a pair at the
  // same frequency leaves a constant offset that thumps.
  const block=t=>Math.floor(t*ctx.sampleRate/128)*128/ctx.sampleRate

  function tone(hz,options={},into){
    const e=envelope(into,options),o=ctx.createOscillator()
    o.type=options.type||'sine'
    glide(o.frequency,hz,options,e)
    if(options.wobble){
      const [speed,cents]=options.wobble,lfo=ctx.createOscillator(),depth=gain(cents,o.detune)
      lfo.frequency.value=speed
      lfo.connect(depth)
      self.run(lfo,e.t,e.end)
    }
    o.connect(e.g)
    self.run(o,block(e.t),e.end)
    return o
  }
  // Filtered noise. Every burst starts somewhere else in the recording. A narrow
  // filter lets little through, so `level` is corrected for its width.
  function air(hz,options={},into){
    const {type='bandpass',q=1,level=.5,via=hz}=options,half=ctx.sampleRate/2
    const width=type==='bandpass'?1.57*via/q:type==='lowpass'?1.2*via:half-via
    const e=envelope(into,{...options,level:level*.57*sqrt(half/width)})
    const s=ctx.createBufferSource(),f=ctx.createBiquadFilter()
    s.buffer=desk.noise;s.loop=true
    f.type=type;f.Q.value=q
    glide(f.frequency,hz,options,e)
    s.connect(f).connect(e.g)
    self.run(s,e.t,e.end,random()*1.9)
  }
  // Struck metal, wood or glass: partials [ratio, share, life]. What never comes below half
  // the sampling rate cannot be played, the browser would only complain about it.
  function ring(hz,partials,options={},into){
    const {level=.3,length=.4,to}=options,lowest=Math.min(hz,to||hz)*rate
    for(const [ratio,share=1,life=1] of partials)if(lowest*ratio<ctx.sampleRate/2)
      tone(hz*ratio,{...options,to:to&&to*ratio,level:level*share,length:length*life},into)
  }
  // Two sines, one bending the other. Bells, electric pianos, sparks.
  function fm(hz,{ratio=2,index=3,fade=.2,...options}={},into){
    const o=tone(hz,options,into),m=ctx.createOscillator()
    const t=start+(options.at||0)/rate,peak=index*hz*ratio*rate,depth=gain(peak,o.frequency)
    m.setPeriodicWave(desk.cosine)
    m.frequency.value=hz*ratio*rate
    depth.gain.setValueAtTime(peak,t)
    depth.gain.exponentialRampToValueAtTime(max(.01,peak*.03),t+fade/rate)
    m.connect(depth)
    self.run(m,block(t),self.end)
  }
  // Many tiny bursts, dying away: cracking stone, sparks, rattling tiles.
  function crumbs(count,{at=0,over=.1,low=900,high=4000,q=2.5,length=.018,level=.2,early=1.5},into){
    for(let i=0;i<count;i++){
      const when=random()**early
      air(between(low,high),{at:at+over*when,q,length:length*between(.6,1.4),level:level*between(.5,1)*(1-.75*when),attack:.001},into)
    }
  }
  // A soft-clipped path into the output. Overtones carry a thump to speakers
  // that cannot play it. `low` removes what the clean layers already provide.
  function crush(amount,share=1,low=0,into=out){
    const shaper=desk.crush(amount),exit=gain(share,into)
    if(low)shaper.connect(sweep('highpass',low,{q:.6},exit))
    else shaper.connect(exit)
    return shaper
  }
  // A filter in the path of several layers, opening or closing with time.
  function sweep(type,hz,{to=hz,over=.2,at=0,q=.8}={},into=out){
    const f=ctx.createBiquadFilter(),p=f.frequency,t=start+at/rate
    f.type=type;f.Q.value=q
    p.setValueAtTime(hz*rate,t)
    if(to!==hz)p.exponentialRampToValueAtTime(to*rate,t+over/rate)
    f.connect(into)
    return f
  }
  // Resonances of a throat, [Hz, width, share], for breath and grunts.
  function mouth(vowel,into=out){
    const entry=gain(1)
    for(const [hz,q,share] of vowel)entry.connect(sweep('bandpass',hz,{q},gain(share,into)))
    return entry
  }
  return Object.assign(self,{tone,air,ring,fm,crumbs,crush,sweep,mouth})
}
