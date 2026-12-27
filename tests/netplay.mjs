// A match between two pages. First the rules of the duel server, on a clock that
// this test moves and with sockets that exist only in memory, so that ticks and
// countdowns are exact. Then src/netplay.js plays over a loopback port, where
// Node supplies the same fetch, WebSocket, URL and EventTarget as a browser.
import assert from 'node:assert/strict'
import { EventEmitter, once } from 'node:events'
import { createServer } from 'node:http'
import { connect as dial } from 'node:net'
import { setTimeout as sleep } from 'node:timers/promises'
import { WebSocket as RawSocket } from 'ws'
import { bits, createMatch, warm } from '../src/combat.js'
import { everything } from '../src/commands.js'
import { createDuelServer } from '../src/duel-server.js'
import { createGameServer } from '../src/game-server.js'
import { connect } from '../src/netplay.js'
import { player } from './ring.mjs'

// Fighters 1 and 2 get a match one blow from its end, everybody else a whole one.
function begin(a,b){
  const s=createMatch(a,b)
  s.timer=2
  if(a!==1||b!==2)return s
  s.fighters[0].wins=1
  s.fighters[0].x=-.4
  s.fighters[1].x=.4
  s.fighters[1].hp=1
  return s
}
// What the simulation really got: [tick, buttons] for every tick of a round.
function record({state},seat){
  const log=[]
  let value=0
  Object.defineProperty(state.fighters[seat],'last',{enumerable:true,configurable:true,
    get:()=>value,set(next){value=next;log.push([state.tick,next])}})
  return log
}
const changes=log=>log.filter(([,mask],i)=>mask!==(log[i-1]?.[1]??0))
const presses=(log,button)=>changes(log).filter(([,mask],i,all)=>mask&button&&!((all[i-1]?.[1]??0)&button)).length

let weight=''
function rules(){
  let now=1000
  const recorded=[]
  const duel=createDuelServer({begin,clock:()=>now,onResult({winner,loser,ending,seconds}){
    recorded.push([winner.user.name,winner.rounds,loser.user.name,loser.rounds,ending,seconds])
    winner.user.wins++
    loser.user.losses++
    return {winner:winner.user,loser:loser.user}
  }})
  const pass=(ms,after=()=>{})=>{
    for(const end=now+ms;now<end;){
      now=Math.min(end,now+8)
      duel.update(now)
      after()
    }
  }
  // A socket without a network.
  function wire(player,page,server=duel){
    const ws=Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,got:[],sizes:[],pings:0,
      send(text){assert.equal(ws.readyState,1);ws.last=JSON.parse(text);ws.got.push(ws.last);ws.sizes.push(Buffer.byteLength(text))},
      ping(){ws.pings++;if(!ws.deaf)ws.emit('pong')},
      close(code){if(ws.readyState===1){ws.readyState=2;ws.code=code}},
      // The other end is gone, or has answered a close.
      drop(){ws.readyState=3;ws.emit('close')},
      terminate(){ws.drop()},
      say(msg){ws.emit('message',Buffer.from(JSON.stringify(msg)),false)},
      update(seq,inputs,more){ws.say({op:'update',seq,inputs,stamp:5,...more})}
    })
    server.greet(ws,{op:'auth',token:player.token,page,stamp:now})
    return ws
  }
  let users=0
  const seat=fighter=>({user:{id:++users,name:'n'+users,wins:0,losses:0},fighter})
  const open=(a=3,b=3)=>duel.open([seat(a),seat(b)])
  // Two sockets in a running first round.
  function fight(...fighters){
    const room=open(...fighters),wires=room.players.map(p=>wire(p))
    pass(2300)
    assert.equal(room.state.phase,'fight')
    return [room,...wires,...room.players]
  }
  const rule=check=>{
    duel.stop()
    recorded.length=0
    check()
  }

  // The introduction takes its time, and both have to be there.
  rule(()=>{
    const room=open(),[p,q]=room.players,a=wire(p)
    assert.deepEqual(a.last,{seat:0,stamp:1000,away:0,ack:0,ahead:[],status:'ready',state:null,revision:0,
      masks:[0,0],rematch:[false,false],result:null})
    pass(3000)
    assert.equal(room.status,'ready')
    const b=wire(q)
    pass(8)
    assert.equal(room.status,'playing')
    assert.deepEqual([a.last.status,b.last.seat,b.last.state.fighters.map(f=>f.id)],['playing',1,[3,3]])
    const early=open(),wires=early.players.map(p=>wire(p))
    pass(2199)
    assert.equal(early.status,'ready')
    pass(1)
    assert.equal(early.status,'playing')
    assert.equal(wires[0].got.length,2)
  })

  // A change takes effect on its tick. The opponent hears of it on the next
  // pass, whoever made it learns when it has been applied.
  rule(()=>{
    const [room,a,b,p]=fight(),log=record(room,0),at=room.state.tick+12
    const heard=b.got.length
    a.update(100,[[at,bits.left],[at+3,0]])
    assert.equal(b.got.length,heard)
    pass(8)
    assert.equal(b.got.length,heard+1)
    assert.deepEqual([b.last.ahead,b.last.masks],[[[at,bits.left],[at+3,0]],[0,0]])
    assert.deepEqual([a.last.ack,a.last.ahead],[0,[]])
    pass(300)
    assert.deepEqual(changes(log),[[at,bits.left],[at+3,0]])
    assert.ok(a.got.every(({ack,state})=>ack===(!state||state.tick<at?0:state.tick<at+3?100:101)))
    assert.ok(b.got.every(({ahead,state})=>!state||ahead.every(([tick])=>tick>state.tick)))
    // Repeated, partly repeated, overtaken and empty messages change nothing.
    const base=log.length
    a.update(102,[[0,bits.jab]])
    a.update(100,[[at,bits.left],[at+3,0],[0,bits.jab],[0,0]])
    a.update(102,[[0,bits.jab],[0,0]])
    a.update(101,[[0,bits.up]])
    a.update(104,[])
    a.say({op:'update',stamp:1})
    pass(100)
    assert.deepEqual(changes(log.slice(base)).map(([,mask])=>mask),[bits.jab,0])
    assert.equal(p.ack,103)
    // Late changes come as soon as possible, those for later at most half a second.
    const tick=room.state.tick
    a.update(104,[[1e12,bits.right]])
    pass(700)
    assert.deepEqual(log.find(([t,mask])=>t>tick&&mask===bits.right)[0],tick+30)
    // The queue has an end. What did not fit is not confirmed and comes again.
    const many=Array.from({length:24},(_,i)=>[1e12,i%2?bits.right:0])
    a.update(105,many);a.update(129,many);a.update(153,many)
    assert.deepEqual([p.queue.length,p.seq],[48,152])
    pass(2000)
    a.update(153,many)
    assert.equal(p.queue.length,24)
    pass(2000)
    assert.deepEqual([p.ack,p.queue.length],[176,0])
  })

  // Whatever the eleven buttons can say together reaches the match as it was pressed.
  rule(()=>{
    const [room,a,,p]=fight(),{state}=room,log=record(room,0)
    for(let first=0;first<=everything;first+=24){
      a.update(first+1,Array.from({length:Math.min(24,everything+1-first)},(_,i)=>[state.tick+2+i,first+i]))
      pass(700)
      // The two of them are not to finish meanwhile.
      state.remaining=3600
      for(const f of state.fighters)f.hp=100
    }
    assert.deepEqual([a.code,p.ack,state.phase],[undefined,everything+1,'fight'])
    const heard=new Set(log.map(([,mask])=>mask))
    for(let mask=0;mask<=everything;mask++)assert.ok(heard.has(mask),'nobody heard of '+mask)
  })

  // Nonsense ends the line, and so does a flood. There are no more buttons than that.
  rule(()=>{
    for(const wrong of [{op:'start'},{stamp:'now'},{seq:0},{seq:1.5},{inputs:'all'},{inputs:[[-1,1]]},
      {inputs:[[.5,1]]},{inputs:[[0,1,2]]},{inputs:[7]},{inputs:Array(25).fill([0,1])},
      ...[everything+1,everything+1+bits.jab,2**32,-1,1.5,'32',null,[32],true].map(mask=>({inputs:[[0,mask]]}))]){
      const [,a,,p]=fight()
      a.update(1,[[0,1]],wrong)
      assert.deepEqual([a.code,p.seq],[1008,0],JSON.stringify(wrong))
      // The other end may take its time to hang up. Nobody listens any more.
      a.say({op:'leave'})
      assert.equal(p.quit,false)
    }
  })
  rule(()=>{
    const [,a]=fight()
    for(let n=0;n<180;n++)a.update(1,[])
    assert.equal(a.code,undefined)
    a.update(1,[])
    assert.equal(a.code,1008)
  })

  // Sixty ticks a second whatever happens, twenty pictures, and an answer to
  // every question. A stall is made up for, but not without end.
  rule(()=>{
    const [room,a]=fight(),tick=room.state.tick,count=a.got.length
    pass(1000)
    assert.ok(Math.abs(room.state.tick-tick-60)<=1)
    assert.ok(Math.abs(a.got.length-count-20)<=1)
    a.update(1,[],{ping:true,stamp:77})
    assert.equal(a.last.stamp,77)
    const before=room.state.tick
    now+=90;duel.update(now)
    const caught=room.state.tick-before
    assert.ok(caught===5||caught===6,'90 ms are five ticks and a half')
    now+=1000;duel.update(now)
    assert.equal(room.state.tick-before,caught+6)
    pass(100)
    assert.ok(room.state.tick-before<=caught+13)
    // A page that cannot keep up is spared pictures until it can.
    a.bufferedAmount=1e6
    const shown=a.got.length
    pass(500)
    assert.equal(a.got.length,shown)
    a.bufferedAmount=0
    pass(100)
    assert.ok(a.got.length>shown)
  })

  // The whole match is in every message. Two who press all the time and throw whatever
  // they have must not choke a thin line with it.
  rule(()=>{
    const sizes=[]
    let seconds=0
    for(const [a,b] of [[1,12],[2,11],[3,10],[4,9],[5,8],[6,7]]){
      const [room,...both]=fight(a,b),{state}=room,wires=both.slice(0,2),hands=[player(a),player(b)],held=[0,0]
      let seq=0,tick=state.tick
      const start=now
      while(room.status==='playing'&&!room.result&&now-start<40_000)pass(8,()=>{
        if(tick===state.tick||room.result)return
        tick=state.tick
        for(const f of state.fighters)if(state.tick%400===0)f.gauge=1000
        wires.forEach((ws,i)=>{
          const mask=hands[i](state,i)
          if(mask!==held[i])ws.update(++seq,[[0,held[i]=mask]])
        })
      })
      assert.deepEqual(wires.map(ws=>ws.code),[undefined,undefined])
      seconds+=(now-start)/1000
      sizes.push(...wires[0].sizes.slice(2))
    }
    sizes.sort((a,b)=>a-b)
    const mean=sizes.reduce((a,b)=>a+b)/sizes.length,most=sizes.at(-1),rate=sizes.length*mean/seconds
    weight=`${Math.round(mean)} bytes a message on average, ${most} at most, ${Math.round(rate/1000)} kB a second`
    assert.ok(mean<2500&&most<6000&&rate<100_000,weight)
  })

  // Nobody at the controls: the fighter stands still at once.
  rule(()=>{
    const [room,a,b,p,q]=fight()
    a.update(1,[[0,bits.left],[room.state.tick+20,bits.right]])
    pass(50)
    assert.deepEqual([p.mask,p.queue.length],[bits.left,1])
    a.drop()
    assert.deepEqual([p.mask,p.queue.length,room.status],[0,0,'playing'])
    pass(16)
    assert.deepEqual([b.last.masks,b.last.ahead],[[0,0],[]])
    // What was dropped never took effect, so it is taken when it comes again.
    const again=wire(p)
    again.update(2,[[0,bits.right]])
    pass(60)
    assert.deepEqual([p.mask,p.ack],[bits.right,2])
    again.update(3,[[0,bits.up]])
    pass(60)
    assert.deepEqual([p.mask,p.ack],[bits.up,3])
    // A newer socket replaces the older one, whose end no longer matters.
    const newer=wire(p)
    assert.equal(again.code,1000)
    again.update(4,[[0,bits.jab]])
    again.drop()
    pass(50)
    assert.deepEqual([p.mask,p.socket===newer],[bits.up,true])
  })

  // A goodbye lets go of everything as well. A message from before it that only
  // arrives now changes nothing, one from later means the page is still there.
  rule(()=>{
    const room=open(),q=room.players[1],b=wire(q,'page')
    wire(room.players[0])
    pass(2300)
    b.update(1,[[0,bits.right]],{stamp:100})
    pass(50)
    b.say({op:'bye',stamp:120})
    assert.deepEqual([q.mask,q.joined,q.patience],[0,false,6000])
    b.update(2,[[0,bits.right]],{stamp:110})
    pass(50)
    assert.deepEqual([q.mask,q.joined,q.patience],[0,false,6000])
    b.update(2,[[0,bits.right]],{stamp:130})
    pass(50)
    assert.deepEqual([q.mask,q.joined,q.patience],[bits.right,true,10_000])
    // A delayed HTTP goodbye from before the page woke up must not undo it.
    b.say({op:'bye',stamp:120})
    assert.deepEqual([q.mask,q.joined,q.patience],[bits.right,true,10_000])
    // A new page counts its time from the start.
    b.say({op:'bye',stamp:140})
    wire(q,'reloaded').update(1,[[0,bits.down]],{stamp:3})
    pass(50)
    assert.deepEqual([q.mask,q.joined,q.patience],[bits.down,true,10_000])
  })

  // The page that came last has the seat. The one before it, a reloaded page or
  // another tab, can neither steer nor end the match nor take it back.
  rule(()=>{
    const room=open(),p=room.players[0],a=wire(p,'first'),b=wire(room.players[1])
    pass(2300)
    a.update(500,[[0,bits.left]])
    pass(50)
    const c=wire(p,'second')
    assert.deepEqual([a.code,p.mask,p.seq],[1000,0,0])
    c.update(20,[[0,bits.right]])
    pass(50)
    a.update(501,[[0,bits.up]])
    a.say({op:'leave'})
    a.drop()
    assert.equal(wire(p,'first').code,1008)
    pass(50)
    assert.deepEqual([p.mask,p.ack,room.status,b.last.masks],[bits.right,20,'playing',[bits.right,0]])
  })

  // A browser that answers pings is there, however quiet its page. One that
  // does not is given up after ten seconds, visibly for the other side.
  rule(()=>{
    const [room,a,b,p,q]=fight(),asked=[a.pings,b.pings]
    pass(20_000,()=>b.update(1,[]))
    assert.deepEqual([room.status,room.result],['playing',null])
    assert.ok(a.pings-asked[0]>=18&&a.pings-asked[0]<=20&&b.pings===asked[1])
    assert.ok(b.got.every(m=>m.away===0))
    a.deaf=true
    const gone=p.last
    pass(2500-(now-gone),()=>b.update(1,[]))
    assert.equal(b.last.away,0)
    pass(100,()=>b.update(1,[]))
    assert.ok(b.last.away<=7500&&b.last.away>7300)
    pass(7300,()=>b.update(1,[]))
    assert.equal(room.status,'playing')
    pass(200,()=>b.readyState===1&&b.update(1,[]))
    assert.deepEqual(b.last.result,{winner:1,ending:'left',totals:[{wins:0,losses:1},{wins:1,losses:0}]})
    assert.deepEqual([b.last.status,b.code,b.last.away],['left',1000,0])
    assert.deepEqual(recorded.splice(0),[[q.user.name,0,p.user.name,0,'left',30]])
  })
  // A goodbye shortens the wait. A reload is back before it is over.
  rule(()=>{
    const [room,a,b,p]=fight()
    a.say({op:'bye'})
    a.drop()
    pass(5900,()=>b.update(1,[]))
    assert.equal(room.status,'playing')
    const c=wire(p)
    pass(9000,()=>b.update(1,[]))
    assert.equal(room.status,'playing')
    c.say({op:'bye'})
    c.drop()
    pass(6100,()=>b.readyState===1&&b.update(1,[]))
    assert.deepEqual([room.status,room.result.winner],['left',1])
    assert.equal(recorded.splice(0).length,1)
  })
  // Nobody wins against nobody.
  rule(()=>{
    const [room,a,b,p,q]=fight()
    a.deaf=b.deaf=true
    pass(10_100)
    assert.deepEqual([room.status,room.result],['left',{ending:'void'}])
    const [other,c,d,,s]=fight()
    c.deaf=true
    pass(3600,()=>d.update(1,[]))
    duel.leave(s,now)
    assert.deepEqual(other.result,{ending:'void'})
    // And a match that two pages keep open forever ends at last.
    const [endless]=fight()
    endless.began-=3_600_000
    pass(8)
    assert.deepEqual(endless.result,{ending:'void'})
    assert.deepEqual([recorded.length,p.user.losses,q.user.losses],[0,0,0])
    // So does a result that nobody closes. Both would be shown as playing.
    const [kept]=fight()
    kept.state.phase='over';kept.state.winner=0
    pass(8)
    kept.began-=3_600_000
    pass(8)
    assert.deepEqual([kept.status,kept.result.ending,recorded.length],['left','ko',1])
  })
  // A cached page can still answer pings in the browser after its goodbye.
  // That is neither a return nor a player present to claim a forfeit.
  rule(()=>{
    const [room,a,b]=fight()
    a.say({op:'bye'})
    pass(5900)
    assert.equal(room.status,'playing')
    pass(200)
    assert.deepEqual([room.status,b.last.result?.winner,recorded.length],['left',1,1])
    const [other,c,d]=fight()
    c.say({op:'bye'})
    d.say({op:'leave'})
    assert.deepEqual([other.result,recorded.length],[{ending:'void'},1])
  })

  // Nothing counts before the first round.
  rule(()=>{
    const room=open(),b=wire(room.players[1])
    pass(14_900)
    assert.equal(room.status,'ready')
    pass(100)
    assert.deepEqual([b.last.status,b.last.state,b.last.result],['left',null,{ending:'absent'}])
    assert.deepEqual(room.players.map(p=>[p.joined,p.quit]),[[false,false],[true,false]])
    const [left,right]=[open(),open()]
    for(const p of [...left.players,...right.players])wire(p)
    left.players[0].socket.say({op:'leave'})
    assert.deepEqual([left.result,left.players.map(p=>[p.joined,p.quit])],[{ending:'absent'},[[false,true],[true,false]]])
    // A reload during the introduction holds the start back.
    right.players[1].socket.say({op:'bye'})
    pass(5000)
    assert.equal(right.status,'ready')
    wire(right.players[1])
    pass(8)
    assert.equal(right.status,'playing')
    assert.equal(recorded.length,0)
  })

  // The last blow, its result in the same picture as the end, and once more in
  // the same room. Every match counts once.
  rule(()=>{
    const [room,a,b,p,q]=fight(1,2)
    a.update(1,[[0,bits.jab],[0,0]])
    pass(4000)
    assert.deepEqual(a.last.result,{winner:0,ending:'ko',totals:[{wins:1,losses:0},{wins:0,losses:1}]})
    assert.deepEqual(recorded.map(row=>row.slice(0,5)),[[p.user.name,2,q.user.name,0,'ko']])
    assert.ok(recorded[0][5]>=3&&recorded[0][5]<=5)
    // What is pressed now has no effect and is confirmed, or it would come forever.
    a.update(3,[[0,bits.hook]],{ping:true})
    assert.deepEqual([a.last.ack,a.last.masks],[3,[0,0]])
    a.update(4,[],{rematch:true})
    a.update(4,[],{rematch:true})
    pass(8)
    assert.deepEqual([b.last.rematch,b.last.state.phase,b.last.status],[[true,false],'over','playing'])
    b.update(1,[],{rematch:true})
    pass(8)
    assert.deepEqual([b.last.rematch,b.last.state.phase,b.last.result],[[false,false],'intro',null])
    pass(200)
    a.update(4,[[0,bits.jab]])
    pass(4000)
    assert.deepEqual([a.last.result.totals,recorded.length],[[{wins:2,losses:0},{wins:0,losses:2}],2])
    b.say({op:'leave'})
    assert.deepEqual([a.last.status,a.last.result.ending,a.code,recorded.length],['left','ko',1000,2])
    duel.leave(p,now)
    pass(29_000)
    assert.equal(a.readyState,2)
    pass(2000)
    assert.equal(a.readyState,3)
    for(const {state,result} of [...a.got,...b.got])assert.equal(state?.phase==='over',!!result)
    for(const ws of [a,b])ws.got.reduce((last,{revision})=>{assert.ok(revision>=last);return revision},0)
  })
  // Voting for another match and closing the page is no way to lose it. Without
  // a goodbye the match waits until both are really there.
  rule(()=>{
    const [room,a,b,p]=fight()
    const over=()=>{room.state.phase='over';room.state.winner=0;pass(8)}
    over()
    a.update(1,[],{rematch:true})
    a.say({op:'bye'})
    pass(8)
    assert.deepEqual([b.last.rematch,b.last.result.ending],[[false,false],'ko'])
    // Only that was news. Saying it again and again reaches nobody.
    const {length}=b.got
    for(let n=0;n<20;n++){a.say({op:'bye'});pass(8)}
    assert.equal(b.got.length,length)
    a.drop()
    b.update(1,[],{rematch:true})
    pass(3000)
    assert.ok(room.result)
    const again=wire(p)
    again.update(2,[],{rematch:true})
    pass(8)
    assert.equal(b.last.state.phase,'intro')
    over()
    again.update(2,[],{rematch:true})
    again.drop()
    pass(3000)
    b.update(1,[],{rematch:true})
    pass(3000)
    assert.deepEqual([b.last.rematch,b.last.state.phase],[[true,true],'over'])
    wire(p)
    pass(8)
    assert.deepEqual([b.last.state.phase,recorded.length],['intro',2])
  })
  // A different page taking over the seat has not asked for another match.
  rule(()=>{
    const [room,a,b,p]=fight()
    room.state.phase='over';room.state.winner=0
    pass(8)
    a.update(1,[],{rematch:true})
    pass(8)
    const next=wire(p,'another')
    b.update(1,[],{rematch:true})
    pass(8)
    assert.deepEqual([next.last.rematch,b.last.state.phase],[[false,true],'over'])
    next.update(1,[],{rematch:true})
    pass(8)
    assert.equal(b.last.state.phase,'intro')
  })
  // The last blow decides. Whoever leaves during the celebration, the winner on
  // the way out or the loser in anger, changes nothing about it.
  for(const quitter of [0,1])rule(()=>{
    const [room,a,b,p,q]=fight(1,2)
    a.update(1,[[0,bits.jab]])
    while(room.state.phase!=='round')pass(8)
    pass(500)
    room.players[quitter].socket.say({op:'leave'})
    const {last}=quitter?a:b
    assert.deepEqual([last.status,last.state.phase,last.result],
      ['left','over',{winner:0,ending:'ko',totals:[{wins:1,losses:0},{wins:0,losses:1}]}])
    assert.deepEqual(recorded.map(row=>row.slice(0,5)),[[p.user.name,2,q.user.name,0,'ko']])
  })
  // After any other round there is still something to win.
  rule(()=>{
    const [room,a,b,p,q]=fight(1,2)
    room.state.fighters[0].wins=0
    a.update(1,[[0,bits.jab]])
    while(room.state.phase!=='round')pass(8)
    a.say({op:'leave'})
    assert.deepEqual([b.last.state.phase,b.last.state.round,b.last.result.winner,b.last.result.ending],['round',1,1,'left'])
    assert.deepEqual(recorded.map(row=>row.slice(0,5)),[[q.user.name,0,p.user.name,1,'left']])
  })
  // Two rounds each: a result without a winner that nobody writes down. The
  // next match in the same room counts again.
  rule(()=>{
    const [room,a,b,p]=fight()
    p.user.wins=4
    for(const [n,f] of room.state.fighters.entries()){f.wins=1;f.hp=50;f.x=n?2:-2}
    room.state.remaining=2
    pass(6000)
    assert.deepEqual([a.last.status,a.last.state.phase,a.last.state.winner],['playing','over',-1])
    assert.deepEqual(b.last.result,{winner:-1,ending:'draw',totals:[{wins:4,losses:0},{wins:0,losses:0}]})
    assert.equal(recorded.length,0)
    a.update(1,[],{rematch:true});b.update(1,[],{rematch:true})
    pass(2300)
    assert.deepEqual([a.last.result,room.state.phase],[null,'fight'])
    a.say({op:'leave'})
    assert.deepEqual([b.last.result.winner,b.last.result.ending,recorded.length],[1,'left',1])
  })

  // Neither a store that fails nor rules that break may reach the other rooms,
  // and closed rooms make way for new ones.
  rule(()=>{
    const complain=console.error,said=[]
    let broken=false
    console.error=(...args)=>said.push(args)
    try {
      const weak=createDuelServer({clock:()=>now,onResult(){throw new Error('disk full')},begin(a,b){
        const s=begin(a,b)
        if(a===7)Object.defineProperty(s,'timer',{set(){},get(){if(broken)throw new Error('broken rules');return 9}})
        return s
      }})
      const [r,q]=[1,7].map(fighter=>weak.open([seat(fighter),seat(2)]))
      const [,ws]=[...r.players,...q.players].map(p=>wire(p,'x',weak)).filter((_,i)=>i%2)
      now+=2200
      weak.update(now)
      assert.deepEqual([r.status,q.status,ws.last.state.phase],['playing','playing','intro'])
      // That state cannot even be sent any more.
      broken=true
      weak.update(now+=20)
      assert.deepEqual([r.status,q.status,ws.last.state,ws.last.result],['playing','left',null,{ending:'void'}])
      weak.leave(r.players[1],now)
      assert.deepEqual(r.result,{winner:0,ending:'left',totals:[{wins:0,losses:0},{wins:0,losses:0}]})
      assert.equal(said.length,2)
      assert.equal(wire(r.players[0],'x',weak).last.result.ending,'left')
      for(let n=0;n<300;n++)weak.leave(weak.open([seat(3),seat(3)]).players[0],now)
      assert.equal(wire(r.players[0],'x',weak).code,1008)
    } finally {console.error=complain}
  })
}

// The server's clock counts passes of the event loop, not seconds. Whatever
// else this machine does, nobody here falls silent because of it.
async function host(options,speed=8){
  let time=0
  const game=createGameServer({database:':memory:',begin,clock:()=>time,...options})
  const flow=setInterval(()=>{time+=speed},8)
  const server=createServer((req,res)=>{if(!game.handle(req,res))res.writeHead(404).end()})
  game.attach(server)
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  return {game,url:'http://127.0.0.1:'+server.address().port+'/',stop(){
    clearInterval(flow)
    game.close()
    server.close()
    server.closeAllConnections()
  }}
}
async function until(test,label,timeout=25_000){
  const end=Date.now()+timeout
  for(;;){
    const value=test()
    if(value)return value
    assert.ok(Date.now()<end,'timeout waiting for '+label)
    await sleep(4)
  }
}
let users=0
function room({game},...fighters){
  return game.duel.open(fighters.map(fighter=>{
    const name='user'+ ++users
    return {user:game.store.addUser({name,key:name,password:'x'}),fighter}
  }))
}
// The match may well have begun before a page has heard anything about it.
const fighting=room=>until(()=>room.state?.phase==='fight'&&
  [...pages.values()].every(page=>page.now||!room.players.some(({token})=>token===page.token)),'the first round')
// The celebration after the last blow takes three seconds. Cut it short.
async function decided(room){
  await until(()=>room.state.phase==='round','the last blow')
  room.state.timer=2
  await until(()=>room.result,'the result')
}

const main=await host({timing:{show:80,join:4000,lost:2400,bye:1200,quiet:900,ping:300}})
const {store}=main.game
const history=({user})=>store.history(user.id)
const standing=({user:{id}})=>[store.user(id).wins,store.user(id).losses]
globalThis.location=new URL(main.url)

// The network between each page and the server. `dead` is a page that no longer
// exists or a line that carries nothing, `held` keeps polls waiting, `lossy`
// decides for each one whether it gets lost, its answer does, how long it takes,
// or when its answer may arrive.
const pages=new Map(),direct=globalThis.fetch,Socket=globalThis.WebSocket
globalThis.fetch=async(url,options)=>{
  const data=JSON.parse(options.body),page=pages.get(data.page)
  page.sent.push({...data,keepalive:options.keepalive})
  if(page.dead)return new Promise(()=>{})
  if(data.op==='update')await page.held
  const fate=page.lossy?.()
  if(fate==='request')throw new TypeError('lost on the way')
  if(fate>0)await sleep(fate)
  const response=await direct(url,options)
  if(fate==='answer')throw new TypeError('lost on the way back')
  if(typeof fate==='function')await fate(await response.clone().json())
  return response
}
globalThis.WebSocket=class extends Socket{
  send(text){
    if(!this.page){
      this.page=pages.get(JSON.parse(text).page)
      this.page.lines.push(this)
    }
    if(!this.dead&&!this.page.dead)super.send(text)
  }
  set onmessage(handler){super.onmessage=e=>{if(!this.dead&&!this.page.dead)handler(e)}}
}
function play({token},options){
  // connect() names its page with Math.random. Choose the name for it, so that
  // the network above can tell who is speaking.
  const random=Math.random,draw=(pages.size+1)/997,id=draw.toString(36).slice(2)
  const page={id,token,seen:[],errors:[],lines:[],sent:[],window:new EventTarget(),
    get now(){return page.seen.at(-1)},get tick(){return page.now.state.tick},
    count:op=>page.sent.filter(msg=>msg.op===op).length}
  pages.set(id,page)
  globalThis.window=page.window
  Math.random=()=>draw
  page.net=connect({token,...options,onUpdate:packet=>page.seen.push(packet),onError:text=>page.errors.push(text)})
  Math.random=random
  return page
}
// The browser is gone, with or without a goodbye.
function vanish(page,goodbye){
  if(goodbye)page.window.dispatchEvent(new Event('pagehide'))
  page.dead=true
  for(const line of page.lines)line.close()
}
const post=(msg,headers)=>direct(new URL('/api/duel',main.url),{
  method:'POST',headers:{'content-type':'application/json',origin:location.origin,...headers},
  body:typeof msg==='string'?msg:JSON.stringify(msg)
})
const ask=async msg=>(await post(msg)).json()
function line(url,auth,options){
  const ws=new RawSocket(url.replace('http','ws')+'duel',options)
  ws.on('error',()=>{})
  ws.on('open',()=>ws.send(JSON.stringify({op:'auth',stamp:1,...auth})))
  return ws
}

const scenarios={
  // Requests from anywhere but our own pages.
  async strangers(){
    const [p,q]=room(main,3,3).players,good={op:'update',token:p.token,seq:1,inputs:[[0,32]],stamp:1}
    assert.equal((await post(good,{origin:'http://elsewhere.invalid'})).status,403)
    assert.equal((await post(good,{'content-type':'text/plain'})).status,403)
    assert.equal((await direct(new URL('/api/duel',main.url))).status,403)
    assert.equal((await post('{"op":')).status,400)
    assert.equal((await post('[]')).status,400)
    assert.equal((await post({...good,note:'가'.repeat(400)})).status,413)
    assert.match((await ask({op:'reserve',room:'',id:1})).error,/새로고침/)
    assert.match((await ask({...good,token:'nobody'})).error,/끝난 대전/)
    assert.ok((await ask({...good,token:7})).error)
    assert.ok((await ask({...good,op:'start'})).error)
    assert.deepEqual(await ask({op:'leave',token:'nobody'}),{ok:true})
    assert.equal(p.joined,false)
    const reply=await ask({...good,stamp:12.5})
    assert.deepEqual(Object.keys(reply).sort(),
      ['ack','ahead','away','masks','rematch','result','revision','seat','stamp','state','status'])
    assert.deepEqual([reply.seat,reply.stamp,reply.ack],[0,12.5,1])
    const end=(path,origin,...messages)=>new Promise(done=>{
      const ws=new RawSocket(main.url.replace('http','ws')+path,{origin})
      ws.on('error',()=>{})
      ws.on('open',()=>{for(const text of messages)ws.send(text)})
      ws.on('close',done)
    })
    const auth=JSON.stringify({op:'auth',token:q.token,stamp:1})
    assert.deepEqual(await Promise.all([
      end('other',location.origin),end('duel','http://elsewhere.invalid'),
      end('duel',location.origin,'{"op":"auth","token":"nobody"}'),end('duel',location.origin,'{"op":"hello"}'),
      end('duel',location.origin,'nonsense'),end('duel',location.origin,auth,'nonsense')
    ]),[1006,1006,1008,1008,1008,1008])
  },
  // Far more frames than any page sends, each of them as small as they come. An
  // answer to a goodbye is not to be expected from somebody like that.
  async floods(){
    const frame=(kind,text='')=>Buffer.concat([Buffer.from([0x80|kind,0x80|text.length,0,0,0,0]),Buffer.from(text)])
    const [text,ping,pong]=[1,9,10],auth=({token})=>frame(text,JSON.stringify({op:'auth',token,stamp:1}))
    const open=async(...frames)=>{
      const socket=dial(location.port,'127.0.0.1').on('error',()=>{})
      socket.write(['GET /duel HTTP/1.1','Host: '+location.host,'Upgrade: websocket','Connection: upgrade','Sec-WebSocket-Version: 13',
        'Sec-WebSocket-Key: '+'A'.repeat(22)+'==','Origin: '+location.origin,'',''].join('\r\n'))
      const [answer]=await once(socket,'data')
      assert.match(String(answer),/^HTTP\/1\.1 101 /)
      socket.resume().write(Buffer.concat(frames))
      return socket
    }
    const many=kind=>Array(400).fill(frame(kind)),[p,q,r]=[...room(main,3,3).players,...room(main,3,3).players]
    // As much as a seat may say in a second.
    const busy=await open(auth(p),...Array(180).fill(frame(text,'{"op":"update","stamp":1}')))
    await until(()=>p.count===180,'a busy second')
    const lines=await Promise.all([open(...many(ping)),open(...many(pong)),open(auth(q),...many(pong)),open(auth(r),...many(text))])
    await until(()=>lines.every(({closed})=>closed),'the end of the floods')
    assert.equal(busy.closed,false)
    busy.destroy()
  },
  // Places are for those who use them.
  async places(){
    const small=await host({places:3,timing:{hello:60_000}})
    try {
      const seats=[...room(small,3,3).players,...room(small,3,3).players],used=seats.slice(0,3).map(({token})=>line(small.url,{token}))
      await until(()=>seats.slice(0,3).every(({joined})=>joined),'three lines in use')
      // The last one is being closed, but does not answer.
      used[2].pause()
      used[2].send('nonsense')
      await until(()=>seats[2].socket.readyState!==1,'the goodbye')
      const silent=new RawSocket(small.url.replace('http','ws')+'duel')
      await once(silent,'open')
      // Nobody has greeted on that one yet.
      const late=line(small.url,{token:seats[3].token})
      await until(()=>silent.readyState===3&&seats[3].joined,'a place for somebody who uses it')
      const [error]=await once(new RawSocket(small.url.replace('http','ws')+'duel'),'error')
      assert.match(error.message,/503/)
      assert.deepEqual([...used.slice(0,2),late].map(ws=>ws.readyState),[1,1,1])
      used[2].terminate()
    } finally {small.stop()}
  },

  // One page with a WebSocket and one that can only poll, from the first look at
  // each other to a second match in the same room.
  async match(){
    const r=room(main,1,2),[a,b]=[play(r.players[0]),play(r.players[1],{ws:false})]
    await fighting(r)
    for(const page of [a,b])assert.deepEqual([page.seen[0].status,page.seen[0].state],['ready',null])
    await until(()=>a.now.transport==='ws'&&b.now.state,'both transports')
    assert.deepEqual([a.now.seat,b.now.seat,b.now.transport,a.now.result,a.now.away],[0,1,'http',null,0])
    assert.ok(Number.isInteger(a.now.ping)&&a.now.ping>=0)
    a.net.input(bits.jab,a.tick+2)
    a.net.input(0,a.tick+5)
    await decided(r)
    await until(()=>a.now.result&&b.now.result,'the result on both sides')
    for(const page of [a,b]){
      assert.deepEqual(page.now.result,{winner:0,ending:'ko',totals:[{wins:1,losses:0},{wins:0,losses:1}]})
      for(const {state,result} of page.seen)assert.equal(state?.phase==='over',!!result)
    }
    assert.deepEqual(history(r.players[1]).map(m=>[m.won,m.ending,m.rounds.join(),m.fighter,m.opponent.fighter]),
      [[false,'ko','0,2',2,1]])
    a.net.rematch()
    await until(()=>b.now.rematch[0],'the first vote')
    assert.equal(b.now.state.phase,'over')
    b.net.rematch()
    await until(()=>a.now.state.phase!=='over'&&b.now.state.phase!=='over','the second match')
    assert.deepEqual([a.now.result,a.now.rematch],[null,[false,false]])
    await fighting(r)
    a.net.input(bits.jab,a.tick+2)
    await decided(r)
    await until(()=>a.now.result&&b.now.result,'the second result')
    b.net.close()
    b.net.close()
    await until(()=>a.now.status==='left','the other one left')
    assert.equal(a.now.result.ending,'ko')
    assert.deepEqual([standing(r.players[0]),standing(r.players[1]),history(r.players[0]).length],[[2,0],[0,2],2])
    assert.deepEqual([a.errors,b.errors,a.count('leave'),b.count('leave')],[[],[],0,1])
    // Both are done. Neither polls on.
    const quiet=[a.sent.length,b.sent.length]
    a.net.input(bits.jab,1);b.net.rematch()
    await sleep(400)
    assert.deepEqual([a.sent.length,b.sent.length],quiet)
  },

  // Requests and answers get lost, take their time and overtake each other.
  // Every change of buttons arrives once and in order.
  async lossy(){
    const r=room(main,3,3),p=r.players[0],a=play(p,{ws:false})
    play(r.players[1])
    await until(()=>a.now?.state?.phase==='fight','the first round')
    const taken=[]
    let seq=p.seq,n=0,number
    Object.defineProperty(p,'seq',{get:()=>seq,set(value){seq=value;taken.push(value)}})
    const log=record(r,0)
    a.lossy=()=>['request',0,60,'answer',25,0,'request','answer',90,0,0][n++%11]
    const first=a.net.input(bits.right,a.tick+4)
    for(let tap=1;tap<40;tap++){
      await sleep(20)
      number=a.net.input(tap%2?0:bits.right,a.tick+4)
    }
    number=a.net.input(bits.down,a.tick+4)
    await until(()=>a.now.ack===number,'the last change')
    assert.deepEqual(taken,Array.from({length:41},(_,i)=>first+i))
    assert.deepEqual([presses(log,bits.right),p.mask],[20,bits.down])
    await until(()=>a.sent.at(-1).inputs.length===0,'nothing left to confirm')
    // An answer that was overtaken on its way back shows nothing.
    let late,deliver
    a.lossy=()=>{
      a.lossy=null
      return msg=>{late=msg.state.tick;return new Promise(resolve=>{deliver=resolve})}
    }
    a.net.input(0,0)
    a.net.input(bits.right,0)
    await until(()=>a.tick>late,'a newer picture')
    const {length}=a.seen
    deliver()
    await until(()=>a.seen.length>length+5,'more of them')
    a.seen.reduce((tick,{state})=>{assert.ok(!state||state.tick>=tick,'back in time');return state?.tick??tick},0)
    assert.deepEqual(a.errors,[])
  },

  // Whatever happens to the line, the page finds its way back and the fighter
  // goes on with the buttons that are held.
  async lines(){
    const r=room(main,3,3),[a,b]=r.players.map(p=>play(p)),p=r.players[0]
    await fighting(r)
    await until(()=>a.now.transport==='ws','the socket')
    const number=a.net.input(bits.right,0)
    await until(()=>p.mask===bits.right&&a.now.ack===number,'guard, and the page knows that it arrived')
    // No page says more than its eleven buttons can.
    for(const wrong of [everything+1,-1,.5,'32',null,undefined,NaN])assert.equal(a.net.input(wrong,0),number)
    // Cut in the middle, as by a reloaded proxy. The very next message says what
    // is held.
    let before=a.seen.length
    const cut=p.socket,polls=a.sent.length
    cut.terminate()
    await until(()=>a.seen.slice(before).some(m=>m.transport==='http'),'polling meanwhile')
    assert.deepEqual(a.sent[polls].inputs,[[0,bits.right]])
    await until(()=>a.now.transport==='ws'&&p.socket&&p.socket!==cut,'another socket')
    await until(()=>p.mask===bits.right,'guard again')
    // Open, but nothing gets through any more. Only the silence gives it away.
    before=a.seen.length
    a.lines.at(-1).dead=true
    await until(()=>a.seen.slice(before).some(m=>m.transport==='http'),'the dead line noticed')
    await until(()=>a.now.transport==='ws','a new line')
    await until(()=>p.mask===bits.right,'guard after all')
    // A page that says goodbye and stays sees that the server let go.
    before=b.seen.length
    a.window.dispatchEvent(new Event('pagehide'))
    await until(()=>b.seen.slice(before).some(m=>m.masks[0]===0),'the server lets go')
    await until(()=>p.mask===bits.right,'guard once more')
    assert.deepEqual([r.status,a.errors,b.errors],['playing',[],[]])
  },
  // A page that went over to polling keeps its buttons when the old line is
  // found dead only later.
  async overlap(){
    const r=room(main,3,3),q=r.players[1],b=play(r.players[0])
    const ws=line(main.url,{token:q.token,page:'x'})
    await fighting(r)
    const state=await ask({op:'update',token:q.token,page:'x',seq:1,inputs:[[0,bits.down]],stamp:1})
    assert.equal(state.seat,1)
    await until(()=>q.mask===bits.down,'held over HTTP')
    ws.terminate()
    await until(()=>!q.socket,'the old line gone')
    assert.equal(q.mask,bits.down)
    await until(()=>b.now.masks[1]===bits.down,'the other side')
  },

  // A restored page announces itself immediately, even while it is waiting
  // for its next scheduled poll. It stops listening once the match ends.
  async restored(){
    const r=room(main,3,3),p=r.players[0],a=play(p,{ws:false})
    await until(()=>a.now,'the polling page')
    const show=()=>a.window.dispatchEvent(Object.assign(new Event('pageshow'),{persisted:true}))
    a.window.dispatchEvent(new Event('pagehide'))
    await until(()=>!p.joined,'the goodbye')
    const count=a.count('update')
    show()
    assert.equal(a.count('update'),count+1)
    await until(()=>p.joined,'the page returned')
    a.net.close()
    const done=a.count('update')
    show()
    assert.equal(a.count('update'),done)
  },

  // A reload, then the same match opened a second time next to the first page.
  async pages(){
    const r=room(main,3,3),[a,b]=r.players.map(p=>play(p)),p=r.players[0]
    await fighting(r)
    await until(()=>a.now.transport==='ws','the socket')
    a.net.input(bits.right,0)
    await until(()=>b.now.masks[0],'guard')
    vanish(a,true)
    await until(()=>p.patience===1200,'the goodbye')
    assert.ok(a.sent.find(({op,keepalive})=>op==='bye'&&keepalive))
    await until(()=>b.now.masks[0]===0,'nobody at the controls')
    const c=play(p)
    await until(()=>c.now?.state&&c.now.transport==='ws','the page after the reload')
    // A goodbye that comes late does not hurry the new page.
    await ask({op:'bye',token:p.token,page:a.id})
    assert.equal(p.patience,2400)
    const number=c.net.input(bits.down,0)
    await until(()=>c.now.ack===number,'the new page plays')
    const d=play(p)
    await until(()=>c.errors.length,'the first page is told')
    assert.match(c.errors[0],/다른 창/)
    d.net.input(bits.right,0)
    await until(()=>p.mask===bits.right&&c.count('leave'),'the second page plays')
    assert.deepEqual([r.status,c.errors.length,d.errors,b.errors],['playing',1,[],[]])
    d.net.close()
    await until(()=>b.now.status==='left','the end')
    assert.deepEqual([b.now.result.winner,standing(p),history(p).length],[1,[0,1],1])
  },

  // Silence ends a match, but not at once.
  async silence(){
    const r=room(main,3,3),[a,b]=r.players.map(p=>play(p))
    await fighting(r)
    vanish(a)
    await until(()=>b.now.status==='left','the forfeit')
    const countdown=b.seen.map(m=>m.away).filter(Boolean)
    assert.ok(countdown.length>5&&countdown[0]<=1500&&countdown.every((ms,i)=>!i||ms<=countdown[i-1]))
    assert.deepEqual(b.now.result,{winner:1,ending:'left',totals:[{wins:0,losses:1},{wins:1,losses:0}]})
    assert.deepEqual([b.errors,b.count('leave'),history(r.players[1])[0].ending],[[],0,'left'])
  },
  async absent(){
    const r=room(main,3,3),b=play(r.players[1])
    r.opened-=3000
    await until(()=>b.now?.status==='left','the missing opponent')
    assert.deepEqual([b.now.state,b.now.result,b.errors],[null,{ending:'absent'},[]])
    assert.deepEqual([standing(r.players[1]),history(r.players[1])],[[0,0],[]])
  },

  // The winner walks out right after the last blow, or between two polls of the
  // other page. That one still gets to see how the match ended.
  async hastyWinner(){
    const r=room(main,1,2),[a,b]=r.players.map(p=>play(p))
    await fighting(r)
    a.net.input(bits.jab,0)
    await until(()=>b.now?.state?.phase==='round','the last blow')
    a.net.close()
    await until(()=>b.now.status==='left','the news')
    assert.deepEqual(b.seen.filter(m=>m.result).map(m=>[m.status,m.result.winner,m.result.ending,m.state.phase]),
      [['playing',0,'ko','over'],['left',0,'ko','over']])
    assert.deepEqual([standing(r.players[0]),standing(r.players[1])],[[1,0],[0,1]])
  },
  async slowReader(){
    const r=room(main,1,2),[a,b]=[play(r.players[0]),play(r.players[1],{ws:false})]
    await until(()=>a.now?.state?.phase==='fight'&&b.now?.state?.phase==='fight','the round on both sides')
    let resume
    b.held=new Promise(done=>resume=done)
    a.net.input(bits.jab,0)
    await decided(r)
    a.net.close()
    await until(()=>r.status==='left','the winner left')
    b.held=null
    resume()
    await until(()=>b.now.status==='left','the news')
    assert.deepEqual(b.seen.filter(m=>m.result).map(m=>[m.status,m.result.ending,m.state.phase]),
      [['playing','ko','over'],['left','ko','over']])
    assert.deepEqual(standing(r.players[1]),[0,1])
  },

  // The real library answers pings by itself, as browsers do. Twelve quiet
  // seconds at ten times the speed.
  async hidden(){
    const quick=await host({},80)
    try {
      const r=room(quick,3,3),[p,q]=r.players
      const [ws]=[line(quick.url,{token:p.token}),line(quick.url,{token:q.token})]
      await until(()=>r.state,'the start')
      const start=r.began
      await until(()=>r.players.every(({last})=>last>start+12_000)||r.status==='left','twelve seconds')
      assert.equal(r.status,'playing')
      const deaf=line(quick.url,{token:p.token},{autoPong:false})
      await once(ws,'close')
      await until(()=>r.status==='left','the forfeit')
      assert.deepEqual([r.result.winner,r.result.ending],[1,'left'])
      deaf.terminate()
    } finally {quick.stop()}
  },
  async refused(){
    const a=play({token:'gone'})
    await until(()=>a.errors.length,'an unknown token')
    assert.match(a.errors[0],/끝난 대전/)
    await sleep(50)
    assert.deepEqual([a.errors.length,a.seen.length],[1,0])
  }
}

const started=performance.now(),only=process.argv[2]
try {
  rules()
  await Promise.all(Object.entries(scenarios).filter(([name])=>!only||only===name).map(async([name,run])=>{
    try {await run()}
    catch(error){error.message=name+': '+error.message;throw error}
  }))
  // The server is gone. After ten seconds, which its clock is told have passed,
  // a page gives up.
  const a=play(room(main,3,3).players[0]),clock=performance.now.bind(performance)
  await until(()=>a.now?.transport==='ws','a last page')
  main.stop()
  await sleep(300)
  assert.deepEqual(a.errors,[])
  performance.now=()=>clock()+10_000
  await until(()=>a.errors.length,'the page gives up')
  assert.match(a.errors[0],/연결이 끊겼습니다/)
  performance.now=clock
  console.log('A picture of the match weighs '+weight)
  console.log('Matches OK: exact rules and '+Object.keys(scenarios).length+' scenarios over WebSocket and HTTP in '+
    ((performance.now()-started)/1000).toFixed(1)+' s')
} finally {
  for(const page of pages.values())page.net.close()
  main.stop()
}
