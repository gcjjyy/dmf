// The mixing desk. Effects and music each have a bus, both share one room, and a
// limiter with a hard ceiling keeps any pile-up below full scale. It accepts
// every audio context: the graph that plays is the graph that gets measured.
const {min,max,abs,exp,random,round,sign,tanh}=Math

// Highest sample that ever leaves the desk, about -1.3 dBFS.
const ceiling=.86
// Two sliders at these positions give the balance the sounds were tuned to.
export const usual={effects:.8,music:.7}
// More cues than this at once turn into noise. The least important one yields.
const crowd=18

// A straight line up to the knee, bending towards a value it never reaches.
function bent(knee,top,range=1){
  const curve=new Float32Array(4097)
  for(const i of curve.keys()){
    const x=(i/2048-1)*range,over=abs(x)-knee
    curve[i]=over<0?x:sign(x)*(knee+(top-knee)*tanh(over/(top-knee)))
  }
  return curve
}

// Buffers and waves are made once and shared by all contexts of the same rate.
const shelf=new Map()
export function shared(ctx,name,make){
  const key=name+ctx.sampleRate
  if(!shelf.has(key))shelf.set(key,make())
  return shelf.get(key)
}
// What the instruments need, on any context.
const tools=ctx=>({
  ctx,
  get noise(){
    return shared(ctx,'noise',()=>{
      const buffer=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),data=buffer.getChannelData(0)
      for(let i=0;i<data.length;i++)data[i]=random()*2-1
      return buffer
    })
  },
  get cosine(){
    return shared(ctx,'cosine',()=>ctx.createPeriodicWave(new Float32Array([0,1]),new Float32Array(2),{disableNormalization:true}))
  },
  // Soft clipping for one cue or instrument.
  crush(amount){
    const shaper=ctx.createWaveShaper()
    shaper.curve=shared(ctx,'crush'+amount,()=>bent(.05,.9,amount))
    return shaper
  },
})
// A bare output. Sounds that are computed ahead of time are made on it.
export const bench=ctx=>Object.assign(tools(ctx),{effects:ctx.destination,music:ctx.destination})

// A flat roof between taller houses: a few early echoes, then a short tail
// that loses its treble first.
function echoes(ctx,seconds=1.15){
  const rate=ctx.sampleRate,length=round(rate*seconds),buffer=ctx.createBuffer(1,length,rate),data=buffer.getChannelData(0)
  let dull=0,deep=0
  for(let i=0;i<length;i++){
    const t=i/rate,k=.62*exp(-t*3.4)+.05
    dull+=k*((random()*2-1)*exp(-t*6.1/seconds)*min(1,t/.012)-dull)
    deep+=.03*(dull-deep)
    data[i]=(dull-deep)*min(1,(length-i)/240)
  }
  for(const [t,level] of [[.013,.42],[.031,.3],[.047,.26],[.066,.2]])data[round(t*rate)]+=level
  return buffer
}

// `later(job)` may put off what takes long and is not missed for a moment.
export function desk(ctx,{later=job=>job()}={}){
  // The veil lets everything through at this frequency. Headsets may run at 16 kHz.
  const open=min(19000,ctx.sampleRate*.45)
  const gain=(value,into)=>{const g=ctx.createGain();g.gain.value=value;if(into)g.connect(into);return g}
  const master=gain(1,ctx.destination)
  const lid=ctx.createWaveShaper(),limiter=ctx.createDynamicsCompressor()
  // The curve covers -2 to 2, so the signal goes in at half its size.
  lid.curve=bent(.62,ceiling,2)
  const entry=gain(.5,lid)
  lid.connect(master)
  for(const [name,value] of Object.entries({threshold:-9,knee:5,ratio:12,attack:.002,release:.14}))limiter[name].value=value
  limiter.connect(entry)
  // Below 28 Hz there is only offset and rumble that would push the limiter.
  const floor=ctx.createBiquadFilter()
  floor.type='highpass';floor.frequency.value=28;floor.Q.value=.6
  // Firefox may click when a filter goes from one channel to two and back.
  floor.channelCount=2;floor.channelCountMode='explicit'
  floor.connect(limiter)
  // Undo the make-up gain the browser adds to every compressor.
  const sum=gain(.631,floor)
  // One room for both ears costs half of two. Unequal delays spread it out.
  const room=ctx.createConvolver(),wet=gain(.55,sum),sides=ctx.createChannelMerger(2)
  room.channelCount=1;room.channelCountMode='explicit'
  later(()=>{room.buffer=echoes(ctx)})
  for(const [side,seconds] of [.004,.013].entries()){
    const late=ctx.createDelay(.05)
    late.delayTime.value=seconds
    room.connect(late).connect(sides,0,side)
  }
  sides.connect(wet)

  const effects=gain(1,sum),music=gain(1,sum)
  const effectsRoom=gain(1,room),musicRoom=gain(1,room)
  // The music, and what it sends into the room, pass a veil that makes it dull
  // and a gain that steps back behind a heavy blow.
  const lanes=[music,musicRoom].map(volume=>{
    const veil=ctx.createBiquadFilter(),duck=gain(1,volume)
    veil.type='lowpass';veil.frequency.value=open;veil.Q.value=.4
    veil.channelCount=volume===music?2:1;veil.channelCountMode='explicit'
    veil.connect(duck)
    return {veil,duck}
  })

  let hush={until:0,depth:1},voices=[]
  const self={
    master,
    effects,effectsRoom,music:lanes[0].veil,musicRoom:lanes[1].veil,
    level(volume){
      const t=ctx.currentTime
      for(const [name,nodes] of [['effects',[effects,effectsRoom]],['music',[music,musicRoom]]]){
        const value=(volume[name]/usual[name])**2
        for(const node of nodes)node.gain.setTargetAtTime(value,t,.015)
      }
    },
    // Make room for a blow. A lighter one never lifts a deeper duck.
    duck(db,hold,back=.18){
      const t=ctx.currentTime,depth=10**(-db/20)
      if(t<hush.until&&depth>=hush.depth)return
      hush={until:t+hold,depth}
      for(const {duck:{gain:g}} of lanes){
        g.cancelScheduledValues(t)
        g.setTargetAtTime(depth,t,.012)
        g.setTargetAtTime(1,t+hold,back)
      }
    },
    // Music from the next room: while the match is paused or a body falls.
    veil(hz=open,{pace=.09,hold=0}={}){
      const t=ctx.currentTime
      for(const {veil:{frequency:p}} of lanes){
        p.cancelScheduledValues(t)
        p.setTargetAtTime(hz,t,pace)
        if(hold)p.setTargetAtTime(open,t+hold,.35)
      }
    },
    get voices(){return voices},
    enter(voice){
      const now=ctx.currentTime
      voices=voices.filter(v=>v.end>now)
      while(voices.length>=crowd){
        // Oldest of the least important ones first.
        const spare=voices.reduce((a,b)=>b.rank<a.rank?b:a)
        if(spare.rank>voice.rank)return false
        spare.cut(.02)
        voices=voices.filter(v=>v!==spare)
      }
      voices.push(voice)
      return true
    },
    hushAll(fade=.12){
      for(const v of voices)v.cut(fade)
      voices=[]
    },
  }
  return Object.defineProperties(self,Object.getOwnPropertyDescriptors(tools(ctx)))
}
