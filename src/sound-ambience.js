// Evening air on the roof: a breeze that comes and goes and the city far below.
// It runs with the effects, so quiet that it is only noticed when it stops.
export function ambience(desk){
  const {ctx}=desk
  const node=(create,values)=>{
    const n=ctx[create]()
    for(const [name,value] of Object.entries(values))n[name].value=value
    return n
  }
  const out=node('createGain',{gain:0})
  out.connect(desk.effects)
  // The same noise at different speeds never lines up twice.
  const layer=(rate,type,hz,q,level)=>{
    const s=ctx.createBufferSource(),f=node('createBiquadFilter',{frequency:hz,Q:q}),g=node('createGain',{gain:level})
    s.buffer=desk.noise;s.loop=true;s.playbackRate.value=rate
    f.type=type
    s.connect(f).connect(g).connect(out)
    s.start()
    return {f,g}
  }
  const wave=(hz,depth,param)=>{
    const o=node('createOscillator',{frequency:hz}),g=node('createGain',{gain:depth})
    o.connect(g).connect(param)
    o.start()
  }
  const breeze=layer(.77,'bandpass',420,.8,.05),leaves=layer(1.13,'bandpass',2600,.7,.009)
  layer(.61,'lowpass',170,.5,.075)
  wave(.071,.028,breeze.g.gain)
  wave(.113,160,breeze.f.frequency)
  wave(.071,.005,leaves.g.gain)
  return {
    level(value,seconds=1.2){out.gain.setTargetAtTime(value,ctx.currentTime,seconds/3)},
  }
}
