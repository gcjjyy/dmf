// Draws an online match in the present. The newest state from the server is
// older than one trip through the network. This steps it forward with the
// buttons both sides are known to press, exactly as the server is going to do.
//
// My own buttons take effect a few ticks after the press, on a tick the server
// has not reached when they arrive. So nothing I do is ever taken back, and the
// other side has the same few ticks to hear about it before it shows.
import {stepMatch} from './combat.js'
import {feed} from './inputs.js'
import {same,snapshot,tween} from './pace.js'

const STEP=1000/60
const reach=24 // ticks to go on without news before the picture stops
const copy=value=>JSON.parse(JSON.stringify(value))
const clamp=(value,low,high)=>Math.min(high,Math.max(low,value))

export function createPredictor(){
  let packet=null // the latest news: state, masks, ack, ahead, seat, ping
  let mine=[] // my changes the server has not applied yet
  let base=0 // local time at which tick 0 would have arrived, had it been sent
  let wobble=0 // by how much packets are late on average
  let clock=0,shown=0,then=0,delay=0,settled=0,stamped=0
  let run=null // the simulation from the latest news up to the drawn tick
  let beat=STEP,latest=null,old=null,seen=0 // for screens faster than 60 Hz
  // x and height still to be made up for on screen: of the fighters, and of what flies
  // by its number
  const gap=[[0,0],[0,0]],strays=new Map()

  function restart(){
    const {state,masks,ahead,seat}=packet,sides=[]
    sides[seat]={mask:masks[seat],queue:mine.slice()}
    sides[1-seat]={mask:masks[1-seat],queue:(ahead||[]).map(([tick,mask])=>({tick,mask}))}
    return {state:copy(state),sides,held:false}
  }
  function step(){
    const {state,sides}=run,{phase}=state
    if(phase==='over')return false
    stepMatch(state,sides.map((side,i)=>feed(side,state.tick+1,state.fighters[i].last)))
    return phase!=='fight'||state.phase==='fight'
  }
  function advance(to){
    run||=restart()
    while(run.state.tick<to&&!run.held){
      if(step())continue
      if(run.state.phase==='over')break
      // The end of a round is not ours to call. Let the last blow land, then
      // hold that moment like a longer hit stop until the server confirms it.
      // The bell may have rung before, when a throw was still going on.
      const end=run.state.tick,lost=run.state.fighters.map(f=>!f.hp)
      run=restart()
      while(run.state.tick<end-1)step()
      const {state}=run,{time,remaining}=state,down=state.fighters.filter((f,i)=>lost[i])
      state.remaining+=2
      for(const f of down)f.hp+=100
      step()
      for(const f of down)f.hp=1
      Object.assign(state,{time,remaining})
      run.held=true
    }
    return run.state
  }
  // Ticks by which a press reaches the server early, more on a bumpy line.
  const spare=()=>1+clamp(wobble/STEP-.4,0,3)
  // Ticks between a press and its effect. None on a quick line, more on a long
  // one, otherwise the other side would only see the end of every move.
  const wanted=()=>clamp(Math.round(packet.ping/STEP*.42-.3+(spare()-1)*.5),0,6)

  return {
    // The match at the drawn tick, for bars and sounds. The picture may lie
    // between two ticks.
    get state(){return run?.state},
    receive(next,now){
      const {tick}=next.state,sample=now-tick*STEP
      if(!packet||tick<packet.state.tick){
        packet=next;mine=[];run=null
        base=sample;wobble=0;delay=wanted();settled=now
        shown=stamped=seen=0;then=0;latest=old=null
        for(const g of gap)g.fill(0)
        strays.clear()
        return
      }
      // The quickest packet tells how far away the server is. Follow slower
      // ones only gradually, the route or the server may really have slowed.
      base=sample<base?sample:base+(sample-base)*.02
      wobble+=(sample-base-wobble)*.05
      const before=run&&shown>=tick?run.state:null
      packet=next;run=null
      mine=mine.filter(change=>change.seq>next.ack)
      if(!before)return
      // News may move what is already on screen. Slide, don't jump, unless it is too
      // far, for instance after a throw to the other side.
      const after=advance(shown)
      const slide=(g,was,now)=>g.map((v,k)=>Math.abs(v+=was[k]-now[k])>[.6,1.2][k]?0:v)
      after.fighters.forEach((f,i)=>{
        const o=before.fighters[i]
        gap[i]=slide(gap[i],[o.x,o.lift],[f.x,f.lift])
      })
      // A shot that never was is gone at once.
      const left=new Map(strays)
      strays.clear()
      for(const e of after.shots){
        const o=before.shots.find(o=>same(e,o))
        if(o)strays.set(e.n,slide(left.get(e.n)||[0,0],[o.x,o.y],[e.x,e.y]))
      }
    },
    // Buttons pressed now take effect on a tick that is still to come. `send`
    // passes the change on and returns its number. The clock stands since the
    // last drawn frame, on a slow screen that is a while ago.
    press(mask,send,now){
      if(!packet)return
      const at=clock+(then?(now-then)/STEP:0)
      stamped=Math.max(stamped,shown+1,Math.floor(at)+1+delay)
      const change={tick:stamped,mask,seq:send(mask,stamped)}
      mine.push(change)
      run?.sides[packet.seat].queue.push(change)
    },
    frame(now){
      if(!packet)return null
      const passed=then?now-then:0
      then=now
      if(wanted()===delay)settled=now
      else if(now-settled>1500){delay=wanted();settled=now}
      const target=(now-base+packet.ping)/STEP+spare()-delay
      clock+=passed/STEP
      const error=target-clock
      clock=!passed||Math.abs(error)>8?target:clock+clamp(error*.08,-.25,.25)
      const {tick}=packet.state
      shown=Math.min(Math.max(shown,tick,Math.floor(clock)),Math.max(shown,tick+reach))
      const state=advance(shown)
      const fade=Math.exp(-passed*.01),fading=g=>g.map(v=>Math.abs(v)<.0005?0:v*fade)
      const picture={...state,fighters:state.fighters.map((f,i)=>{
        const [x,y]=gap[i]=fading(gap[i])
        return x||y?{...f,x:f.x+x,lift:Math.max(0,f.lift+y)}:f
      }),shots:state.shots.map(e=>{
        const [x,y]=fading(strays.get(e.n)||[0,0])
        if(!x&&!y){strays.delete(e.n);return e}
        strays.set(e.n,[x,y])
        return {...e,x:e.x+x,y:e.y+y}
      })}
      // A screen at 60 Hz shows the latest tick. On a faster one every tick would
      // stand still for two refreshes or more, so draw the way from the one before.
      // What was drawn never goes back, whatever happens to the clock.
      if(latest?.tick!==picture.tick)old=latest
      latest=snapshot(picture)
      if(passed)beat+=(Math.min(40,passed)-beat)*.05
      const from=picture.tick-1,share=beat<14?clamp(Math.max(seen,clock-1)-from,0,1):1
      const drawn=tween(old,picture,share)
      seen=drawn.tick
      return drawn
    }
  }
}
