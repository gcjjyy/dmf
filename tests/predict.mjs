// Two predicting clients and the server's loop on a virtual clock and a virtual
// network, so latency and jitter are exact and every run gives the same result.
import assert from 'node:assert/strict'
import {gauge} from '../src/arsenal.js'
import {bits,createMatch,stepMatch} from '../src/combat.js'
import {path,maskOfWay} from '../src/commands.js'
import {feed,horizon} from '../src/inputs.js'
import {createPredictor} from '../src/predict.js'
import {player,taught} from './ring.mjs'

const STEP=1000/60
const seeded=seed=>()=>{
  seed=(seed+0x6D2B79F5)|0
  let t=Math.imul(seed^(seed>>>15),seed|1)
  t^=t+Math.imul(t^(t>>>7),t|61)
  return ((t^(t>>>14))>>>0)/4294967296
}

// `play(client,now,random)` presses buttons, `draw(seat,state,now,truth,known)` looks,
// `known` is the tick of the latest news.
function simulate({rtt,jitter=0,seconds,ids=[1,5],seed=1,play=[],draw=()=>{},setup=()=>{},stall,slow,hertz=60}){
  const random=seeded(seed),events=[]
  let now=0,order=0
  const at=(time,run)=>{
    let i=events.length
    while(i&&(events[i-1].time>time||events[i-1].time===time&&events[i-1].order>order))i--
    events.splice(i,0,{time,order:order++,run})
  }
  // TCP keeps the order, so one late packet holds up those behind it.
  const line=()=>{
    let last=0
    return run=>{
      let time=now+Math.max(0,rtt/2+(random()+random()-1)*jitter)
      if(stall&&now>stall[0]&&now<stall[1])time=stall[1]+rtt/2
      last=Math.max(last,time)
      at(last,run)
    }
  }
  const state=createMatch(...ids)
  while(state.phase!=='fight')stepMatch(state,[0,0])
  setup(state)
  const truth=new Map()
  const sides=[0,1].map(()=>({mask:0,queue:[],ack:0,seq:0,late:0,total:0}))
  const down=[line(),line()],up=[line(),line()]
  let changed=false,next=0
  const broadcast=()=>{
    const text=JSON.stringify(state)
    for(const seat of [0,1]){
      const other=sides[1-seat]
      const news={seat,masks:sides.map(s=>s.mask),ack:sides[seat].ack,ahead:other.queue.map(c=>[c.tick,c.mask])}
      down[seat](()=>{
        const state=JSON.parse(text)
        clients[seat].known=state.tick
        clients[seat].predictor.receive({...news,ping:rtt+2,state},now)
      })
    }
  }
  const loop=()=>{
    let send=changed
    changed=false
    while(now>=next&&state.phase!=='over'){
      stepMatch(state,sides.map((side,i)=>feed(side,state.tick+1,state.fighters[i].last)))
      truth.set(state.tick,{phase:state.phase,fighters:state.fighters.map(({x,move,skill,frame,hp})=>({x,move,skill,frame,hp})),
        shots:state.shots.map(({n,seat,skill,x,y})=>({n,seat,skill,x,y}))})
      next+=STEP
      if(state.tick%3===0)send=true
    }
    if(send)broadcast()
    at(now+8,loop)
  }
  const clients=[0,1].map(seat=>{
    const client={seat,mask:0,seq:0,predictor:createPredictor()}
    client.set=mask=>{
      if(mask===client.mask)return
      client.mask=mask
      client.predictor.press(mask,(mask,tick)=>{
        const seq=++client.seq
        up[seat](()=>{
          const side=sides[seat]
          side.total++
          if(tick<=state.tick)side.late++
          side.queue.push({seq,tick:Math.min(tick,state.tick+horizon),mask})
          changed=true
        })
        return seq
      },now)
    }
    const act=()=>{
      play[seat]?.(client,now,random)
      at(now+5,act)
    }
    at(2+seat,act)
    const paint=()=>{
      const shown=client.predictor.frame(now)
      if(shown){client.shown=shown;draw(seat,shown,now,truth,client.known)}
      at(now+(seat&&slow?2:1)*1000/hertz*(.97+random()*.06),paint)
    }
    at(3+seat*5,paint)
    return client
  })
  at(0,loop)
  while(events.length&&events[0].time<seconds*1000){
    const event=events.shift()
    now=event.time
    event.run()
  }
  return {state,sides,clients,truth}
}

// Presses that were held up on the way and arrive in one bunch all count. Each
// needs a tick on which the button is down and one on which it is up.
for(const [text,ticks,presses] of [
  ['one tap',[0,0],1],['three taps',[0,0,0,0,0,0],3],['two taps a tick apart',[1,1,2,2],2],
  ['a tap and a press that stays',[0,0,1],2],['taps in time',[1,3,5,7],2]
]){
  const side={mask:0,queue:ticks.map((tick,i)=>({seq:i+1,tick,mask:i%2?0:bits.jab})),ack:0}
  let last=0,edges=0
  for(let tick=1;tick<=12;tick++){
    const mask=feed(side,tick,last)
    if(mask&~last)edges++
    last=mask
  }
  assert.equal(edges,presses,text+' came out as '+edges)
  assert.equal(side.ack,ticks.length,text+': everything is confirmed')
  assert.equal(last,ticks.length%2?bits.jab:0,text+': the last word counts')
}

// A quarter circle that arrives within one tick still is a quarter circle, and so is
// one that was held up on the way. Whoever stirs the stick is not kept waiting.
{
  const {down,right,left,jab}=bits,roll=[down,down|right,right,right|jab,0]
  for(const ticks of [[1,1,1,1,1],[1,1,2,2,2],[1,2,3,4,5],[3,3,3,3,3]]){
    const side={mask:0,queue:roll.map((mask,i)=>({seq:i+1,tick:ticks[i],mask}))},seen=[]
    for(let tick=1;tick<=9;tick++)seen.push(feed(side,tick,seen.at(-1)||0))
    const ways=seen.map(mask=>mask&(left|right|down)).filter((way,i,all)=>way&&way!==all[i-1])
    assert.deepEqual(ways,[down,down|right,right],'a roll at '+ticks+' came out as '+seen)
    assert.equal(seen.filter((mask,i)=>mask&jab&&!(seen[i-1]&jab)).length,1)
    assert.ok(seen.findIndex(mask=>mask&jab)<=ticks[3]+2,'the button waits too long at '+ticks)
    assert.equal(side.queue.length+seen.at(-1),0)
  }
  const circle=[down,down|left,left,left|bits.up,bits.up,bits.up|right,right,down|right]
  const side={mask:0,queue:Array.from({length:32},(_,i)=>({seq:i+1,tick:1,mask:circle[i%8]}))}
  let tick=0,last=0
  while(side.queue.length)last=feed(side,++tick,last)
  assert.ok(tick<=20,'four turns of a stick keep the match waiting for '+tick+' ticks')
}

const networks=[[0,0],[20,3],[60,8],[120,15],[200,25]]
const lag={},verbose=process.env.VERBOSE

// A tap that shows up on screen stays there, and shows up exactly once.
for(const [rtt,jitter] of networks){
  for(const watcher of [0,1]){
    let taps=0,starts=0,broken=0,previous=null,waited=[],pressed=0
    const play=(client,now)=>{
      const phase=now%700
      const mask=phase<60&&now>600?bits.jab:0
      if(mask&&!client.mask){taps++;pressed=now}
      client.set(mask)
    }
    const {sides}=simulate({rtt,jitter,seconds:12,seed:7+rtt,play:[play],
      draw(seat,s,now){
        if(seat!==watcher)return
        const {move,frame}=s.fighters[0]
        if(move==='jab'&&previous?.move!=='jab'){
          starts++
          waited.push(watcher?frame:now-pressed)
        }
        // Once started a jab may only move forward until its clip is through.
        if(previous?.move==='jab'&&(move==='jab'?frame<previous.frame:previous.frame<14))broken++
        previous={move,frame}
      }})
    assert.equal(broken,0,'A jab was taken back at '+rtt+' ms, seen by '+watcher)
    assert.ok(Math.abs(starts-taps)<=1,starts+' jabs for '+taps+' taps at '+rtt+' ms')
    assert.ok(sides[0].late/sides[0].total<.05,'Late presses at '+rtt+' ms: '+sides[0].late+'/'+sides[0].total)
    const mean=waited.reduce((a,b)=>a+b)/waited.length
    if(verbose)console.log('tap',rtt,'seen by',watcher,'after',mean.toFixed(1),watcher?'frames':'ms','late',sides[0].late+'/'+sides[0].total)
    ;(lag[rtt]||=[])[watcher]=mean
    if(watcher===0)assert.ok(mean<=50+rtt*.45,'My own jab shows after '+mean.toFixed(0)+' ms at '+rtt+' ms')
    else assert.ok(mean<=3+rtt/STEP*.75,'The other jab starts at frame '+mean.toFixed(1)+' at '+rtt+' ms')
  }
}

// Walking back and forth never jumps for the walker. The other side hears of a
// turn a little late and sees the fighter slide back into place. Both are
// measured in the way a steady walk covers in one tick.
const pace=(()=>{
  const s=createMatch(4,10)
  while(s.phase!=='fight')stepMatch(s,[0,0])
  stepMatch(s,[bits.right,0])
  return s.fighters[0].speed/60
})()
for(const [rtt,jitter] of networks){
  const last=[null,null],worst=[0,0]
  const walk=(client,now)=>client.set(now<500?0:Math.floor(now/430)%2?bits.right:bits.left)
  simulate({rtt,jitter,seconds:10,ids:[4,10],seed:31+rtt,play:[walk],draw(seat,s){
    const x=s.fighters[0].x
    if(last[seat])worst[seat]=Math.max(worst[seat],Math.abs(x-last[seat][0])/Math.max(1,s.tick-last[seat][1]))
    last[seat]=[x,s.tick]
  }})
  const [mine,other]=worst.map(x=>x/pace)
  if(verbose)console.log('walk',rtt,'largest step for me',mine.toFixed(2),'for the other',other.toFixed(2))
  assert.ok(mine<1.1,'My own walk jumps '+mine.toFixed(1)+' steps in a tick at '+rtt+' ms')
  assert.ok(other<4,'The other walk jumps '+other.toFixed(1)+' steps in a tick at '+rtt+' ms')
}

// Nor does anybody shoot up from the floor. A jump that is heard of too late
// catches up with itself within a few images.
for(const [rtt,jitter] of networks){
  const last=[null,null],worst=[0,0],top=[0,0]
  const hop=(client,now)=>client.set(now>500&&now%1500<80?bits.up|bits.right:0)
  simulate({rtt,jitter,seconds:8,ids:[4,10],seed:41+rtt,play:[hop],draw(seat,s){
    const {lift}=s.fighters[0]
    if(last[seat])worst[seat]=Math.max(worst[seat],Math.abs(lift-last[seat][0])/Math.max(1,s.tick-last[seat][1]))
    top[seat]=Math.max(top[seat],lift)
    last[seat]=[lift,s.tick]
  }})
  if(verbose)console.log('jump',rtt,'largest step for me',worst[0].toFixed(3),'for the other',worst[1].toFixed(3),'height',top.map(y=>y.toFixed(2)).join(' '))
  assert.ok(worst[1]<worst[0]*2,'The other shoots up '+worst[1].toFixed(2)+' m in a tick at '+rtt+' ms')
  assert.ok(Math.abs(top[0]-top[1])<.05,'Both see the same height at '+rtt+' ms: '+top)
}

// One mask after the other, each for so many ticks, from `start` on.
const hand=(start,...list)=>(client,now)=>{
  let at=(now-start)/STEP,mask=0
  if(at>=0)for(const [held,ticks] of list){if(at<ticks){mask=held;break}at-=ticks}
  client.set(mask)
}
const roll=(motion,face,button,beat=2)=>path(motion,beat).map(([dir,n],i,all)=>[maskOfWay(dir,face)|(i===all.length-1?button:0),n])

// Something to throw for whoever has nothing else to do.
const thrown=(id,command,shot)=>({id,command,buttons:'punch',frames:34,shots:[{at:10,x:.6,y:1.1,size:[.3,.3],damage:5,life:70,limit:2,...shot}]})
const throws=[thrown('ball','236',{vx:.085}),thrown('lob','214',{vx:.05,vy:.09,ay:-.004,bounce:.6}),thrown('trap','22',{x:1.4,y:.2,wait:20,life:200})]

// A wild fight between two people who know their moves: what is on screen turns out to
// be true, and whatever flies there really is on the stage.
for(const juggling of [false,true]){
  let checked=0,wrong=0,missed=0
  // Of what I threw myself, and of what comes from the other one.
  const count=()=>({flying:0,ghosts:0,unseen:0,strays:[]}),counts=[count(),count()],names=new Set()
  for(const [k,[rtt,jitter]] of networks.entries()){
    const hands=[player(11+rtt),player(12+rtt)],next=[0,0],drawn=[]
    const ids=juggling?[1,2]:[1+k,12-k],learn=(id,play)=>juggling?taught(throws,play,id):play()
    // A thumb moves sixty times a second at most, and it sees what is on its screen.
    const wild=(client,now)=>{
      if(now<next[client.seat]||!client.shown)return
      next[client.seat]=Math.max(now,next[client.seat]+STEP)
      client.set(hands[client.seat](client.shown,client.seat))
    }
    const {truth}=learn(1,()=>learn(2,()=>simulate({rtt,jitter,seconds:12,ids,seed:101+rtt,play:[wild,wild],
      setup(s){for(const f of s.fighters)f.gauge=gauge.full},
      draw(seat,s,now,truth,known){
        drawn.push([seat,s.tick,s.fighters.map(f=>f.move+f.skill),s.shots.map(({n,seat,skill,x,y})=>({n,seat,skill,x,y})),known])
      }})))
    const before=[checked,wrong]
    for(const [seat,tick,moves,shots,known] of drawn){
      const real=truth.get(tick)
      if(!real)continue
      checked++
      // My own fighter is the one that must never lie to me.
      if(real.fighters[seat].move+real.fighters[seat].skill!==moves[seat])wrong++
      if(real.fighters[1-seat].move+real.fighters[1-seat].skill!==moves[1-seat])missed++
      counts.forEach((c,k)=>{
        const of=list=>list.filter(e=>(e.seat===seat)===!k),there=of(real.shots),seen=of(shots)
        c.flying+=there.length
        for(const e of there){names.add(e.skill);if(!seen.some(o=>o.n===e.n&&o.skill===e.skill))c.unseen++}
        for(const e of seen){
          const o=there.find(o=>o.n===e.n&&o.skill===e.skill)
          if(o)c.strays.push(Math.hypot(e.x-o.x,e.y-o.y))
          // Beyond the latest news anything may turn out differently.
          else{c.ghosts++;assert.ok(tick>known,`${e.skill} is not there on tick ${tick}, and that was known on ${known}`)}
        }
      })
    }
    if(verbose)console.log('wild',rtt,'own wrong',((wrong-before[1])/(checked-before[0])*100).toFixed(2)+'%','other so far',(missed/checked*100).toFixed(2)+'%')
  }
  const percent=(part,of)=>(100*part/of).toFixed(1)+'%'
  for(const c of counts)c.strays.sort((a,b)=>a-b)
  if(verbose)for(const [k,{flying,ghosts,unseen,strays}] of counts.entries())console.log(k?'theirs':'mine',flying,'shots:',[...names].join(' '),'| never there',ghosts,'not shown',unseen,
    '| away by',strays[Math.floor(strays.length*.97)]?.toFixed(3),'at most',strays.at(-1)?.toFixed(3))
  assert.ok(checked>6000,'Too few frames compared: '+checked)
  assert.ok(wrong/checked<.04,'My own fighter showed a wrong move in '+percent(wrong,checked)+' of frames')
  if(!juggling)continue
  for(const [k,{flying,ghosts,unseen,strays}] of counts.entries()){
    const whose=k?'theirs':'mine',most=k?.06:.01
    assert.ok(flying>3000&&names.size===3,`Too few shots compared: ${flying} of ${[...names]}`)
    assert.ok(ghosts/flying<most,`${percent(ghosts,flying)} of what flew of ${whose} was never there`)
    assert.ok(unseen/flying<most,`${percent(unseen,flying)} of what flew of ${whose} was not shown`)
    assert.ok(strays[Math.floor(strays.length*.97)]<.35,`What flies of ${whose} is shown somewhere else`)
  }
}

// On his own screen he lays something on the floor, but he had been struck a moment
// before, and only the server knew. With the news of that it is gone, and nothing of it
// is left.
{
  let ghosts=0,runs=0
  taught(throws,()=>{
    for(const rtt of [200,300])for(let late=0;late<170;late+=9){
      let struck=0
      const seen=[]
      const {truth}=simulate({rtt,seconds:2,ids:[2,1],seed:5,setup(s){s.fighters[0].x=-.45;s.fighters[1].x=.45},
        play:[hand(400+late,[bits.jab,3]),hand(400,...roll('22',-1,bits.jab))],
        draw(seat,s,now,truth,known){if(seat&&s.shots.length)seen.push([s.tick,known,s.shots.length])}})
      for(const [tick,{fighters:[,f],shots}] of truth){
        if(f.move==='hurt')struck||=tick
        if(shots.length){struck=0;break}
      }
      if(!struck)continue
      runs++
      ghosts+=seen.length
      for(const [tick,known] of seen)assert.ok(known<struck,`still there on tick ${tick}, he was struck on ${struck} and knew it on ${known}`)
    }
  })
  if(verbose)console.log('struck before it left in',runs,'matches, seen all the same in',ghosts,'pictures')
  assert.ok(runs>3&&ghosts>0,`${runs} matches, ${ghosts} pictures of what never was`)
}

// A cloud drifts over their heads when his guard goes up at the last moment. My screen
// had seen the blow land, which holds everything still for longer. On a long line the
// cloud makes up for that on its way and does not jump.
{
  let corrected=0,most=0,back=0
  taught([thrown('cloud','236',{y:2.6,vx:.06,life:150})],()=>{
    for(let late=0;late<300;late+=13){
      const seen=[]
      const {truth}=simulate({rtt:400,seconds:3,ids:[1,2],seed:6,setup(s){s.fighters[0].x=-.4;s.fighters[1].x=.4},
        play:[hand(400,...roll('236',1,bits.jab),[0,48],[bits.high,3]),hand(1300+late,[bits.right,30])],
        draw(seat,s){if(!seat&&s.shots.length)seen.push([s.shots[0].x,s.tick])}})
      seen.forEach(([x,tick],i)=>{
        const real=truth.get(tick)?.shots[0]
        if(real&&Math.abs(real.x-x)>.04)corrected++
        if(!i)return
        const [was,before]=seen[i-1]
        most=Math.max(most,(x-was)/Math.max(1,tick-before))
        if(x<was-1e-9)back++
      })
    }
  })
  if(verbose)console.log('cloud corrected in',corrected,'pictures, largest step',(most/.06).toFixed(2),'back',back)
  assert.ok(corrected>5,'nothing had to be corrected')
  assert.ok(most<.06*2.2&&!back,`The cloud jumps ${(most/.06).toFixed(1)} steps in a tick, ${back} times back`)
}

// The last blow is seen to land at once, but the round only ends when the server
// says so. Until then the picture holds the moment of contact. A shot that ends it
// does the same.
for(const [apart,play] of [[.4,hand(800,[bits.jab,3])],[1.2,hand(500,...roll('236',1,bits.jab))]])taught(throws,()=>{
  let early=0,ended=0,held=0
  simulate({rtt:160,jitter:10,seconds:4,ids:[2,3],seed:5,
    setup(s){s.fighters[0].x=-apart;s.fighters[1].x=apart;s.fighters[1].hp=3},
    play:[play],
    draw(seat,s,now,truth){
      const real=[...truth.values()].at(-1).fighters
      if(s.phase==='round'){
        ended++
        if(real[1].hp>0)early++
      }else if(!seat&&s.fx.some(event=>event.type==='hit')){
        held++
        assert.equal(s.fighters[1].hp,1)
      }
    }})
  if(verbose)console.log('last blow held for',held,'frames')
  assert.equal(early,0,'A knockout was shown before it happened')
  assert.ok(held>2&&held<20,'The last blow was held for '+held+' frames')
  assert.ok(ended>50,'The knockout never appeared')
},2)

// A throw that has begun goes on when the bell rings, and the round is over when it lets
// go. That, too, is the server's to say, or the screen calls out the end of the time and
// for a moment has the one as the winner who was knocked out.
for(const [hp,winner] of [[5,0],[90,1]]){
  let ended=0,rung=0,early=0,wrong=0
  simulate({rtt:160,jitter:10,seconds:4,ids:[1,4],seed:5,
    setup(s){s.fighters[0].x=-.3;s.fighters[1].x=.3;s.fighters[0].hp=50;s.fighters[1].hp=hp;s.remaining=70},
    play:[hand(800,[bits.throw,3])],
    draw(seat,s,now,truth,known){
      if(s.phase==='fight'&&!s.remaining){rung++;assert.equal(s.time,0,'The clock goes back after the bell')}
      if(s.phase!=='round')return
      ended++
      if(truth.get(known)?.phase!=='round')early++
      if(s.winner!==winner)wrong++
    }})
  if(verbose)console.log('throw after the bell seen in',rung,'pictures, the end in',ended)
  assert.ok(rung>20&&ended>50,`the bell never rang while he was held: ${rung} and ${ended} pictures`)
  assert.equal(early,0,'The end of a throw after the bell was shown before the server had said it')
  assert.equal(wrong,0,'The wrong one had won for a moment')
}

// Screens refresh faster than the match runs. Each refresh still shows a new
// picture, and a knockout that waits for the server does not tremble.
for(const hertz of [60,75,90,120,144,240]){
  let last=null,back=0,still=0,frames=0,worst=0
  simulate({rtt:60,jitter:8,seconds:8,ids:[4,10],seed:400+hertz,hertz,
    play:[(client,now)=>client.set(now<500?0:Math.floor(now/430)%2?bits.right:bits.left)],
    draw(seat,s,now){
      if(seat)return
      const {x,move}=s.fighters[0]
      if(last){
        if(s.tick<last.tick)back++
        if(now>2000){
          frames++
          if(s.tick===last.tick)still++
          worst=Math.max(worst,Math.abs(s.tick-last.tick-60/hertz))
        }
      }
      last={tick:s.tick,x,move}
    }})
  if(verbose)console.log(hertz+' Hz: still',(100*still/frames).toFixed(1)+'%','largest unevenness',worst.toFixed(2),'ticks')
  assert.equal(back,0,'Time ran backwards at '+hertz+' Hz')
  assert.ok(still/frames<.03,(100*still/frames).toFixed(1)+'% of the pictures stand still at '+hertz+' Hz')
}
for(const hertz of [60,144]){
  let trembles=0,previous=null
  simulate({rtt:160,jitter:10,seconds:4,ids:[2,3],seed:5,hertz,
    setup(s){s.fighters[0].x=-.4;s.fighters[1].x=.4;s.fighters[1].hp=3},
    play:[(client,now)=>client.set(now>800&&now<860?bits.jab:0)],
    draw(seat,s){
      if(seat)return
      if(previous!==null&&s.tick<previous)trembles++
      previous=s.tick
    }})
  assert.equal(trembles,0,'The last blow trembles at '+hertz+' Hz')
}

// After half a second without news the picture has stopped, then catches up.
{
  const ticks=[]
  simulate({rtt:60,jitter:5,seconds:5,seed:9,stall:[2000,3000],draw(seat,s,now){if(!seat)ticks.push([now,s.tick])}})
  const at=time=>ticks.find(([now])=>now>=time)[1]
  assert.equal(at(2700),at(2900),'The picture should wait for news')
  assert.ok(at(3400)-at(2900)>40,'The picture should catch up after a stall')
  for(let i=1;i<ticks.length;i++)assert.ok(ticks[i][1]>=ticks[i-1][1],'Time ran backwards')
}
console.log('Prediction OK: nothing taken back, own delay '+networks.map(([rtt])=>Math.round(lag[rtt][0])+' ms at '+rtt).join(', '))
