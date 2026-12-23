// Small synthesized arcade cues. Sound only starts after a user gesture.
let ctx,bus,noise
export function soundOn(yes){
  if(!ctx && yes && window.AudioContext){
    ctx=new AudioContext()
    bus=ctx.createGain()
    bus.connect(ctx.destination)
    noise=ctx.createBuffer(1,ctx.sampleRate*.45,ctx.sampleRate)
    const d=noise.getChannelData(0)
    for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1
  }
  if(!ctx)return
  if(yes&&ctx.state==='suspended')ctx.resume().catch(()=>{})
  bus.gain.setTargetAtTime(yes?.38:0,ctx.currentTime,.008)
}
function pulse(hz,to,duration,level,type='sine',delay=0){
  if(!ctx||ctx.state!=='running')return
  const g=ctx.createGain(),t=ctx.currentTime+delay
  const osc=type==='noise'?ctx.createBufferSource():ctx.createOscillator()
  if(type==='noise'){
    const filter=ctx.createBiquadFilter()
    filter.type='lowpass'
    filter.frequency.setValueAtTime(hz,t)
    filter.frequency.exponentialRampToValueAtTime(to,t+duration)
    osc.buffer=noise
    osc.connect(filter).connect(g)
  }else{
    osc.type=type
    osc.frequency.setValueAtTime(hz,t)
    osc.frequency.exponentialRampToValueAtTime(to,t+duration)
    osc.connect(g)
  }
  g.gain.setValueAtTime(.001,t)
  g.gain.linearRampToValueAtTime(level,t+.003)
  g.gain.exponentialRampToValueAtTime(.0001,t+duration)
  g.connect(bus)
  osc.start(t);osc.stop(t+duration)
}
export function cue(type){
  switch(type){
    case 'hit':pulse(188,38,.26,1.1);pulse(7400,132,.22,.96,'noise');break
    case 'block':pulse(1700,545,.22,.44,'triangle');pulse(9800,790,.12,.56,'noise');break
    case 'swing':pulse(730,4900,.17,.26,'noise');break
    case 'special':pulse(100,880,.39,.56,'triangle');pulse(500,6800,.36,.4,'noise');break
    case 'start':for(const [i,n] of [392,523,784].entries())pulse(n,n,.31,.33,'square',i*.093);break
    case 'ko':pulse(142,26,.91,1);pulse(4200,44,.4,1,'noise');pulse(280,56,.7,.65,'triangle',.08);break
    default:pulse(625,990,.097,.26,'triangle')
  }
}
