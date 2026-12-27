// Who is here, who meets whom, and what becomes of it. Everything but the last
// part runs on a clock that this test moves, with sockets and requests that exist
// only in memory. So each rule can be checked at the very moment it applies.
import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import { EventEmitter, once } from 'node:events'
import { createServer } from 'node:http'
import { Readable } from 'node:stream'
import { setTimeout as sleep } from 'node:timers/promises'
import { WebSocket } from 'ws'
import { createMatch, warm } from '../src/combat.js'
import { createGameServer } from '../src/game-server.js'

const names=['가람','Bob','다온','Dora','Emil','Fred','Gina','하늘','Igor','Jana','Karl','Lena']
const idle={ask:null,invite:null,notice:null,match:null}

function world(options){
  let now=1000,tabs=0
  const game=createGameServer({database:':memory:',cost:{N:1024,r:8,p:1},clock:()=>now,...options})
  const {store,duel,lobby}=game,rooms=[],results=[]
  const {open}=duel,{record}=store
  duel.open=pair=>{const room=open(pair);rooms.push(room);return room}
  store.record=match=>{results.push(match);return record(match)}

  function tick(ms){
    now+=ms
    duel.update(now)
    lobby.update(now)
  }
  function pass(ms,step=8){
    for(;ms>0;ms-=step)tick(Math.min(ms,step))
  }
  function socket(){
    const ws=Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,got:[],
      send(text){assert.equal(ws.readyState,1);ws.last=JSON.parse(text);ws.got.push(ws.last)},
      say(op,msg){ws.emit('message',Buffer.from(JSON.stringify({op,...msg})),false)},
      ping(){ws.emit('pong')},
      // Closed by the server. The answer of the other end comes a little later.
      close(){if(ws.readyState===1)ws.readyState=2},
      drop(){ws.readyState=3;ws.emit('close')},
      terminate(){ws.drop()}})
    return ws
  }
  function post(path,msg,cookie=''){
    const req=Object.assign(Readable.from([Buffer.from(JSON.stringify(msg))]),
      {method:'POST',url:path,headers:{'content-type':'application/json',cookie}})
    return new Promise(done=>{
      const res={writableEnded:false,destroyed:false,writeHead(){},end(text){res.writableEnded=true;done(JSON.parse(text))}}
      assert.equal(game.handle(req,res),true)
    })
  }
  // A device on which somebody signed in.
  function device(user){
    const token=randomBytes(32).toString('base64url'),session=createHash('sha256').update(token).digest('base64url')
    store.addSession(session,user.id,Date.now()+1e9)
    return {user,session,cookie:'dmf='+token}
  }
  const member=name=>device(store.addUser({name,key:name.toLowerCase(),password:'x'}))
  // A page of that device. `ws` is its line to the lobby, `duel` the one to its match.
  function page(who,fighter=1,id='tab'+ ++tabs){
    const p={who,id,fighter,ws:null,duel:null,
      open(){
        p.ws=socket()
        const {session}=p.who,found=store.session(session)
        lobby.greet(p.ws,{op:'lobby',tab:id,fighter:p.fighter},found&&{user:found.user,session})
        return p
      },
      reload(){p.ws.drop();return p.open()},
      say(op,msg){p.ws.say(op,msg);return p},
      http:(op,msg)=>post('/api/lobby',{op,tab:id,fighter:p.fighter,...msg},p.who.cookie),
      get now(){return p.ws.last},
      get state(){return p.ws.last.state},
      get notice(){return p.ws.last.notice?.text},
      join(token=p.now.match.token){
        p.duel=socket()
        duel.greet(p.duel,{op:'auth',token,page:id,stamp:now})
        return p
      },
      leave(){p.duel.say('leave');return p}}
    return p
  }
  const arrive=(...fighters)=>fighters.map((fighter,i)=>page(member(names[i]),fighter).open())
  // The two are in a match and see each other.
  function meet(a,b){
    a.say('ask',{to:b.who.user.id})
    b.say('answer',{from:a.who.user.id,yes:true})
    a.join();b.join()
    pass(2300)
    const room=rooms.at(-1)
    assert.equal(room.status,'playing')
    return room
  }
  function knockOut(room,winner){
    room.state.phase='over'
    room.state.winner=winner
    pass(8)
  }
  return {game,store,duel,lobby,rooms,results,tick,pass,socket,post,device,member,page,arrive,meet,knockOut,
    get now(){return now},active:()=>rooms.filter(room=>room.status!=='left'),
    standing:({user:{id}})=>[store.user(id).wins,store.user(id).losses],
    waiting:(...pages)=>pages.forEach(p=>p.say('start'))}
}

const groups={
  async entering(w){
    assert.deepEqual(await w.post('/api/lobby',{op:'count'}),{count:0})
    const [a]=w.arrive(3),{user}=a.who
    const {people,...rest}=a.now
    assert.deepEqual(rest,{me:user,state:'idle',waited:0,fighter:3,...idle})
    assert.deepEqual(people,[{...user,fighter:3,state:'idle'}])
    assert.deepEqual(await w.post('/api/lobby',{op:'count'}),{count:1})
    // Nobody gets in without a sign-in, a tab and a fighter.
    const stranger=w.page({user:null,session:'nothing',cookie:''},1).open()
    assert.deepEqual([stranger.now.code,stranger.ws.readyState,(await stranger.http('lobby')).code],['login',2,'login'])
    const b=w.member('Bob')
    for(const [tab,fighter] of [['',1],['x'.repeat(65),1],[7,1],['x',0],['x',13],['x','1'],['x',undefined]]){
      const ws=w.socket()
      w.lobby.greet(ws,{op:'lobby',tab,fighter},b)
      assert.deepEqual([ws.last.code,ws.readyState],['invalid',2])
      assert.equal((await w.post('/api/lobby',{op:'sync',tab,fighter},b.cookie)).code,'invalid')
    }
    assert.equal(w.lobby.size,1)
    const {error,code}=await w.page(b,1).http('dance')
    assert.deepEqual([error,code],['요청을 확인할 수 없습니다.','invalid'])
  },

  // A page that was left open over an update plays by other rules.
  async version(){
    const w=world({version:'new'}),{user,session,cookie}=w.member('Ann')
    try {
      for(const v of [undefined,'old']){
        const ws=w.socket()
        w.lobby.greet(ws,{op:'lobby',tab:'x',fighter:1,v},{user,session})
        assert.deepEqual([ws.last.code,ws.readyState],['version',2])
        assert.equal((await w.post('/api/lobby',{op:'lobby',tab:'x',fighter:1,v},cookie)).code,'version')
      }
      assert.equal(w.lobby.size,0)
      assert.equal((await w.post('/api/lobby',{op:'lobby',tab:'x',fighter:1,v:'new'},cookie)).state,'idle')
      assert.equal((await w.post('/api/lobby',{op:'sync',tab:'x',v:'old'},cookie)).code,'version')
    } finally {w.game.close()}
  },

  async states(w){
    const [a,b]=w.arrive(3,8),of=p=>b.now.people.find(({id})=>id===p.who.user.id)
    w.pass(300)
    assert.deepEqual(b.now.people.map(p=>[p.name,p.fighter,p.state]),[['가람',3,'idle'],['Bob',8,'idle']])
    // waiting wins over solo, and solo comes back after the search.
    for(const [op,msg,state] of [['solo',{on:true},'solo'],['start',{},'waiting'],['start',{},'waiting'],['solo',{on:true},'waiting'],
      ['stop',{},'solo'],['stop',{},'solo'],['solo',{on:false},'idle']]){
      assert.equal(a.say(op,msg).state,state,op)
      w.pass(300)
      assert.equal(of(a).state,state)
    }
    a.say('start')
    w.pass(4000)
    assert.equal(a.say('sync').now.waited,4000)
    a.say('pick',{fighter:12})
    assert.equal(a.now.fighter,12)
    w.pass(300)
    assert.equal(of(a).fighter,12)
    // Nonsense is answered, then the line is closed. The entry stays a moment,
    // with its place in the queue.
    for(const [op,msg] of [['pick',{fighter:13}],['pick',{}],['solo',{on:1}],['ask',{to:'1'}],['ask',{to:a.who.user.id}],
      ['answer',{from:1}],['answer',{yes:true}],['dance',{}],['toString',{}],[7,{}],[['sync'],{}],[{toString:1,valueOf:1},{}]]){
      a.open().say(op,msg)
      assert.deepEqual([a.now.code,a.ws.readyState],['invalid',2],op)
    }
    a.open().ws.emit('message',Buffer.from('nonsense'),false)
    assert.equal(a.now.code,'invalid')
    w.pass(4900)
    assert.equal(a.open().state,'waiting')
  },

  // Personal changes at once, the crowd four times a second, and nobody can make
  // the server send more than that.
  async rates(w){
    const [a,b]=w.arrive(1,2)
    w.pass(300)
    const before=b.ws.got.length
    for(let n=0;n<20;n++){a.say('pick',{fighter:1+n%12});w.pass(16)}
    assert.ok(b.ws.got.length-before<=3)
    w.pass(1000)
    assert.equal(b.now.people[0].fighter,8)
    const quiet=b.ws.got.length
    w.pass(5000)
    assert.equal(b.ws.got.length,quiet)
    for(let n=0;n<30;n++)a.say('sync')
    assert.equal(a.ws.readyState,1)
    a.say('sync')
    assert.deepEqual([a.now.code,a.ws.readyState],['invalid',2])
    // A page that reads slowly is not sent more, but the newest once it has caught up.
    w.pass(1000)
    b.ws.bufferedAmount=1e6
    a.open().say('pick',{fighter:5})
    w.pass(600)
    assert.equal(b.ws.got.length,quiet)
    b.ws.bufferedAmount=0
    w.pass(8)
    assert.deepEqual([b.ws.got.length,b.now.people[0].fighter],[quiet+1,5])
  },

  async fullHouse(w){
    const pages=Array.from({length:200},(_,i)=>w.page(w.member('user'+i),1).open())
    const late=w.page(w.member('late'),1).open()
    assert.deepEqual([late.now.code,(await late.http('lobby')).code,w.lobby.size],['full','full',200])
    assert.equal(pages[7].reload().state,'idle')
    pages[7].ws.drop()
    w.pass(5100,100)
    assert.equal(late.open().state,'idle')
  },

  // The second in the queue waits a moment, so that more can turn up.
  async pairing(w){
    const [a,b,c]=w.arrive(3,8,5)
    a.say('start')
    w.pass(5000)
    b.say('start')
    w.pass(1490)
    assert.deepEqual([a.state,b.state],['waiting','waiting'])
    w.pass(270)
    assert.deepEqual([a.state,b.state],['playing','playing'])
    const {token,seat,players}=a.now.match,other=b.now.match
    assert.deepEqual([other.players,other.seat,players[seat],players[1-seat]],
      [players,1-seat,{...a.who.user,fighter:3},{...b.who.user,fighter:8}])
    assert.ok(token.length===32&&token!==other.token)
    // The page says so when a match that never began leads back into the queue.
    assert.deepEqual([a.now.match.queued,other.queued],[true,true])
    assert.deepEqual([a.now.waited,w.rooms.length],[0,1])
    // A fighter chosen now is for the next match.
    a.say('pick',{fighter:9})
    assert.deepEqual(a.now.match.players,players)
    w.pass(300)
    assert.deepEqual(c.now.people.map(p=>p.state),['playing','playing','idle'])
    w.waiting(c)
    w.pass(20_000,16)
    assert.equal(c.state,'waiting')
  },
  // Not the same two again while somebody else is there. Seats are drawn.
  async repeats(w){
    const [a,b,c,d]=w.arrive(1,2,3,4),seats=new Set()
    const round=(...pages)=>{
      const before=w.rooms.length
      w.waiting(...pages)
      w.pass(1800,50)
      const pairs=w.rooms.slice(before).map(({players})=>{
        seats.add(players[0].user.name)
        for(const {token,user} of players)pages.find(p=>p.who.user.id===user.id).join(token)
        return players.map(p=>p.user.name).sort().join('+')
      })
      for(const p of pages)if(p.now.match)p.leave()
      w.pass(8)
      for(const p of pages)assert.equal(p.say('stop').state,'idle')
      return pairs.sort()
    }
    assert.deepEqual([round(a,b),round(a,b)],[['Bob+가람'],['Bob+가람']])
    let last=['Bob+가람']
    for(let n=0;n<40;n++){
      const pairs=n%2?round(a,b,c):round(a,b,c,d)
      assert.equal(pairs.length,n%2?1:2)
      assert.ok(pairs.every(pair=>!last.includes(pair)),last+' then '+pairs)
      last=pairs
    }
    assert.equal(seats.size,4)
  },
  // Only somebody who is there can be paired. A reload loses nothing.
  async presence(w){
    const [a,b,c]=w.arrive(1,2,3)
    w.waiting(a,b)
    w.pass(1000)
    a.ws.drop()
    w.pass(3000)
    assert.deepEqual([b.state,w.rooms.length],['waiting',0])
    a.open()
    assert.deepEqual([a.state,a.now.waited],['waiting',4000])
    w.pass(250)
    assert.deepEqual([a.state,b.state],['playing','playing'])
    // Five seconds after its last line an entry is gone.
    c.ws.drop()
    w.pass(4990)
    assert.equal(w.lobby.size,3)
    w.pass(300)
    assert.deepEqual([w.lobby.size,a.now.people.length],[2,2])
    assert.equal(c.open().state,'idle')
    // Without a socket the polls count.
    const d=w.page(w.member('Poll'),4)
    assert.equal((await d.http('start')).state,'waiting')
    c.ws.drop()
    w.pass(6100)
    const e=w.page(w.member('Paul'),5).open().say('start')
    w.pass(3000)
    assert.equal(e.state,'waiting')
    assert.equal((await d.http('sync')).state,'waiting')
    w.pass(300)
    assert.equal(e.state,'playing')
    const {match}=await d.http('sync')
    assert.deepEqual(match.players,e.now.match.players)
    const f=w.page(w.member('Pia'),6)
    await f.http('lobby')
    w.pass(11_900)
    assert.ok(a.now.people.some(p=>p.name==='Pia'))
    w.pass(400)
    assert.ok(a.now.people.every(p=>p.name!=='Pia'))
    // Whoever is in a match stays on the list without any line.
    assert.ok(a.now.people.some(p=>p.name==='Poll'))
  },

  async challenges(w){
    const [a,b,c,d]=w.arrive(3,8,5,6),id=p=>p.who.user.id,brief=p=>({...p.who.user,fighter:p.fighter})
    a.say('ask',{to:id(b)})
    assert.deepEqual([a.now.ask,b.now.invite],[{to:{id:id(b),name:'Bob'},left:20_000},{from:brief(a),left:20_000}])
    // The second challenge waits behind the first.
    w.pass(1000)
    c.say('ask',{to:id(b)})
    assert.deepEqual([c.now.ask.left,b.now.invite.from.name],[20_000,'가람'])
    b.say('answer',{from:id(a),yes:false})
    assert.deepEqual([a.now.ask,a.notice,b.now.invite.from.name],[null,'Bob님이 대전 신청을 거절했습니다.','다온'])
    a.say('ask',{to:id(b)})
    assert.deepEqual([a.now.ask,a.notice],[null,'Bob님에게는 15초 뒤에 다시 신청할 수 있습니다.'])
    // The other direction is free, and so is everybody else.
    b.say('ask',{to:id(a)})
    assert.equal(a.now.invite.from.name,'Bob')
    b.say('unask')
    assert.deepEqual([a.now.invite,b.now.ask,a.notice],[null,null,'Bob님에게는 15초 뒤에 다시 신청할 수 있습니다.'])
    w.pass(5100)
    assert.equal(a.now.notice,null)
    a.say('ask',{to:id(d)})
    assert.equal(d.now.invite.from.name,'가람')
    // Asking somebody else takes the question back.
    a.say('ask',{to:id(c)})
    assert.deepEqual([d.now.invite,c.now.invite.from.name,a.now.ask.to.name],[null,'가람','다온'])
    const {left}=a.now.ask
    w.pass(100)
    a.say('ask',{to:id(c)})
    assert.equal(a.now.ask.left,left-100)
    w.pass(10_000)
    a.say('ask',{to:id(b)})
    assert.equal(a.now.ask.to.name,'Bob')
    // Nobody answers.
    w.pass(20_000)
    assert.deepEqual([a.now.ask,a.notice,b.now.invite],[null,'Bob님이 응답하지 않았습니다.',null])
    b.say('answer',{from:id(a),yes:true})
    assert.deepEqual([b.notice,w.rooms.length],['이미 끝난 신청입니다.',0])
    // Somebody who is not there, and somebody who goes.
    a.say('ask',{to:999})
    assert.equal(a.notice,'접속해 있지 않은 상대입니다.')
    a.say('ask',{to:id(b)})
    a.ws.drop()
    w.pass(5100)
    assert.deepEqual([b.now.invite,b.notice],[null,'가람님이 접속을 끊었습니다.'])
    c.say('ask',{to:id(b)})
    b.ws.drop()
    w.pass(5100)
    assert.deepEqual([c.now.ask,c.notice],[null,'Bob님이 접속을 끊었습니다.'])
  },
  // A challenge rings on the other side. Whatever becomes of it, the next one to
  // the same person comes no sooner than if it had been left alone.
  async ringing(w){
    const [a,b,c]=w.arrive(3,8,5),id=p=>p.who.user.id
    const ways={
      unask(){a.say('unask')},
      another(){a.say('ask',{to:id(c)})},
      away(){a.ws.drop();w.pass(5100);a.open()},
      async signOut(){
        await w.post('/api/account',{op:'logout'},a.who.cookie)
        a.who=w.device(a.who.user)
        a.open()
      },
      match(){
        c.say('ask',{to:id(a)})
        a.say('answer',{from:id(c),yes:true})
        a.join().leave()
        w.pass(8)
      }
    }
    for(const [way,end] of Object.entries(ways)){
      const asked=w.now
      a.say('ask',{to:id(b)})
      assert.equal(b.now.invite?.from.name,'가람',way)
      await end()
      const left=Math.ceil((asked+20_000-w.now)/1000)
      a.say('ask',{to:id(b)})
      assert.deepEqual([b.now.invite,a.notice],[null,'Bob님에게는 '+left+'초 뒤에 다시 신청할 수 있습니다.'],way)
      w.pass(asked+20_000-w.now,100)
    }
    // Whoever has met is even.
    for(let n=0;n<3;n++){
      a.say('ask',{to:id(b)})
      b.say('answer',{from:id(a),yes:true})
      assert.equal(b.state,'playing')
      a.join().leave()
      w.pass(8)
    }
  },
  // Accepting starts the match and ends everything else that was open.
  async accepting(w){
    const [a,b,c,d,e]=w.arrive(3,8,5,6,7),id=p=>p.who.user.id
    a.say('solo',{on:true}).say('start')
    b.say('ask',{to:id(a)})
    c.say('ask',{to:id(a)})
    d.say('ask',{to:id(b)})
    a.say('ask',{to:id(e)})
    a.say('answer',{from:id(b),yes:true})
    assert.deepEqual([a.state,b.state,w.rooms.length],['playing','playing',1])
    for(const p of [a,b])assert.deepEqual([p.now.ask,p.now.invite,p.now.notice],[null,null,null])
    assert.deepEqual([c.notice,d.notice,e.notice],['가람님이 다른 대전을 시작했습니다.','Bob님이 다른 대전을 시작했습니다.','가람님이 다른 대전을 시작했습니다.'])
    assert.deepEqual([c.now.ask,d.now.ask,e.now.invite],[null,null,null])
    // Answers and questions that come too late open nothing.
    a.say('answer',{from:id(c),yes:true})
    e.say('answer',{from:id(a),yes:true})
    c.say('ask',{to:id(a)})
    assert.equal(c.notice,'가람님은 대전 중입니다.')
    a.say('ask',{to:id(c)})
    assert.equal(a.notice,'대전이 끝난 뒤에 신청할 수 있습니다.')
    a.say('start').say('solo',{on:true})
    assert.deepEqual([a.state,w.rooms.length],['playing',1])
    // Both ask each other.
    c.say('ask',{to:id(d)})
    d.say('ask',{to:id(c)})
    assert.deepEqual([c.state,d.state,w.rooms.length],['playing','playing',2])
    w.pass(300)
    assert.deepEqual(e.now.people.map(p=>p.state),['playing','playing','playing','playing','idle'])
  },
  // Whoever asks does not always stand on the same side.
  async seats(w){
    const [a,b]=w.arrive(1,2),seen=new Set()
    for(let n=0;n<40;n++){
      a.say('ask',{to:b.who.user.id})
      b.say('answer',{from:a.who.user.id,yes:true})
      seen.add(a.now.match.seat)
      a.join().leave()
      w.pass(1000,100)
    }
    assert.equal(seen.size,2)
  },
  // The queue goes on while a challenge is open. Whatever comes first counts.
  async overtaken(w){
    const [a,b,c]=w.arrive(1,2,3),id=p=>p.who.user.id
    a.say('start').say('ask',{to:id(c)})
    b.say('start')
    assert.equal(a.state,'waiting')
    w.pass(1800)
    assert.deepEqual([a.state,b.state,a.now.ask,c.now.invite],['playing','playing',null,null])
    c.say('answer',{from:id(a),yes:true})
    assert.deepEqual([c.state,c.notice,w.rooms.length],['idle','가람님이 다른 대전을 시작했습니다.',1])
  },

  async records(w){
    const [a,b,c]=w.arrive(3,8,1),room=w.meet(a,b),seat=a.now.match.seat
    w.knockOut(room,seat)
    assert.deepEqual([a.now.me.wins,b.now.me.losses,a.state,b.state],[1,1,'playing','playing'])
    w.pass(300)
    assert.deepEqual(c.now.people.map(p=>[p.wins,p.losses]),[[1,0],[0,1],[0,0]])
    a.duel.say('update',{stamp:w.now,rematch:true});b.duel.say('update',{stamp:w.now,rematch:true})
    w.pass(100)
    w.knockOut(room,1-seat)
    a.leave()
    assert.deepEqual([b.duel.last.status,b.duel.last.result.ending],['left','ko'])
    w.pass(300)
    assert.deepEqual([a.state,b.state,a.now.match,w.results.length],['idle','idle',null,2])
    assert.deepEqual([w.standing(a.who),w.standing(b.who),b.now.me.wins],[[1,1],[1,1],1])
    // Walking out loses. The other side is told and free again.
    const next=w.meet(b,a)
    b.leave()
    assert.deepEqual([next.result.ending,next.players[next.result.winner].user.name],['left','가람'])
    w.pass(8)
    assert.deepEqual([a.state,b.state,w.standing(a.who),w.results.length],['idle','idle',[2,1],3])
  },

  // Between the pairing and the first round.
  async introduction(w){
    const [a,b,c]=w.arrive(1,2,3),id=p=>p.who.user.id
    w.waiting(a,b)
    w.pass(1800)
    const {token}=a.now.match
    a.join();b.join()
    // The page is reloaded. It finds its match again.
    a.duel.say('bye');a.duel.drop();a.ws.drop()
    w.pass(3000)
    assert.equal(w.rooms[0].status,'ready')
    a.open()
    assert.equal(a.now.match.token,token)
    a.join()
    w.pass(8)
    assert.equal(w.rooms[0].status,'playing')
    a.leave()
    w.pass(300)
    // One tab closes in the moment the match opens. The other one waits for it,
    // then goes back to the queue. No result.
    const before=w.results.length
    w.waiting(a,b)
    w.pass(1800)
    a.ws.drop();b.join()
    w.pass(14_000)
    assert.equal(b.state,'playing')
    w.pass(1100)
    assert.deepEqual([b.state,b.now.notice,w.results.length],['waiting',null,before])
    w.pass(5000)
    assert.equal(w.lobby.size,2)
    b.say('stop')
    // Both were there and one thought better of it. The other one waits on.
    w.waiting(c,b)
    w.pass(1800)
    b.join();c.join()
    c.leave()
    w.pass(8)
    assert.deepEqual([b.state,c.state,w.results.length],['waiting','idle',before])
    b.say('stop')
    // A challenge that comes to nothing leads back to where both came from.
    c.say('ask',{to:id(b)})
    b.say('answer',{from:id(c),yes:true})
    assert.equal(b.now.match.queued,false)
    b.join()
    w.pass(15_100)
    assert.deepEqual([b.state,b.now.notice,c.state,c.notice,w.active().length],
      ['idle',null,'idle','대전에 참가하지 않아 취소됐습니다.',0])
  },
  // The new search travels on another line than the goodbye and may be faster.
  async hurry(w){
    const [a,b]=w.arrive(1,2),room=w.meet(a,b)
    b.say('start')
    assert.equal(b.state,'playing')
    w.pass(500)
    b.leave()
    w.pass(8)
    assert.deepEqual([b.state,a.state,room.result.ending],['waiting','idle','left'])
    b.say('stop')
    w.meet(a,b)
    b.say('start').say('stop').leave()
    w.pass(8)
    assert.equal(b.state,'idle')
    w.meet(a,b)
    b.say('start')
    w.pass(4000)
    b.leave()
    w.pass(8)
    assert.equal(b.state,'idle')
  },

  // One entry per user, however many pages. The match stays with the page that
  // was paired, as long as that one plays.
  async tabs(w){
    const [a,b]=w.arrive(3,8),second=w.page(a.who,4)
    a.say('solo',{on:true})
    second.open()
    assert.deepEqual([a.now.error,a.now.code,a.ws.readyState,second.state,w.lobby.size],['다른 창에서 접속했습니다.','replaced',2,'idle',2])
    assert.equal((await a.http('sync')).code,'replaced')
    a.say('start')
    assert.equal(second.state,'idle')
    const line=second.ws
    second.reload()
    assert.ok(line.got.every(m=>!m.error))
    // The search goes on in the page that took over.
    second.say('start')
    const third=w.page(a.who,5).open()
    assert.deepEqual([third.state,third.now.fighter,second.now.code],['waiting',5,'replaced'])
    third.say('stop')
    const room=w.meet(third,b),{token}=third.now.match,fourth=w.page(a.who,6).open()
    assert.deepEqual([fourth.state,fourth.now.match,third.now.code],['playing',null,'replaced'])
    w.pass(10_000)
    assert.equal(fourth.now.match,null)
    // That page is closed. After three seconds of silence the other one may.
    third.duel.say('bye');third.duel.drop()
    w.pass(2900)
    assert.equal(fourth.now.match,null)
    w.pass(200)
    assert.equal(fourth.now.match.token,token)
    fourth.join()
    w.pass(10_000)
    assert.equal(room.status,'playing')
    // And over HTTP, from another device.
    const phone=w.page(w.device(a.who.user),7)
    fourth.duel.drop()
    assert.deepEqual([(await phone.http('lobby')).match,fourth.now.code],[null,'replaced'])
    w.pass(3100)
    assert.equal((await phone.http('sync')).match.token,token)
  },

  // Signing out in the middle of things.
  async signingOut(w){
    const [a,b,c]=w.arrive(3,8,5),id=p=>p.who.user.id,out=who=>w.post('/api/account',{op:'logout'},who.cookie)
    c.say('ask',{to:id(a)})
    a.say('start')
    await out(a.who)
    assert.deepEqual([a.now.code,a.ws.readyState,c.notice,w.lobby.size],['login',2,'가람님이 접속을 끊었습니다.',2])
    assert.equal(a.open().now.code,'login')
    // During a match that loses it, once, whatever else arrives afterwards.
    a.who=w.device(a.who.user)
    a.open()
    let room=w.meet(a,b)
    await out(a.who)
    assert.deepEqual([room.status,room.result.ending,w.standing(a.who),w.standing(b.who),w.results.length],['left','left',[0,1],[1,0],1])
    assert.deepEqual([a.now.code,b.duel.last.result.ending],['login','left'])
    w.pass(300)
    assert.deepEqual([b.state,w.lobby.size,w.results.length],['idle',2,1])
    // A match that runs on one device does not care about another one.
    a.who=w.device(a.who.user)
    a.open()
    const laptop=w.device(a.who.user)
    room=w.meet(a,b)
    await out(laptop)
    assert.deepEqual([room.status,a.ws.readyState],['playing',1])
    // The other device was looking on. It is signed out, the match goes on.
    const view=w.page(w.device(a.who.user),4).open()
    await out(view.who)
    assert.deepEqual([view.now.code,room.status,w.lobby.size],['login','playing',3])
    w.pass(5000)
    assert.equal(w.lobby.size,3)
    assert.equal(a.open().now.match.token,room.players[a.now.match.seat].token)
    // The password tool ends sign-ins behind the server's back.
    w.store.setPassword(id(b),'y')
    w.pass(30_100)
    assert.deepEqual([b.now.code,room.result.ending,w.standing(b.who)],['login','left',[1,1]])
  },

  // A second device can hold the lobby while the first one keeps playing.
  // Resetting the password ends both sessions, including the match.
  async resetDuringMatch(w){
    const [a,b]=w.arrive(3,8),room=w.meet(a,b)
    const view=w.page(w.device(a.who.user),4).open()
    assert.equal(view.now.match,null)
    w.store.setPassword(a.who.user.id,'new')
    w.pass(30_100)
    assert.deepEqual([view.now.code,room.status,room.result?.ending,w.standing(a.who),w.standing(b.who)],
      ['login','left','left',[0,1],[1,0]])
  },

  // A match that ends while one page can only poll.
  async polling(w){
    const [a]=w.arrive(3),b=w.page(w.member('Poll'),8),{id}=a.who.user
    await b.http('lobby')
    a.say('ask',{to:b.who.user.id})
    assert.equal((await b.http('sync')).invite.from.name,'가람')
    const {match}=await b.http('answer',{from:id,yes:true})
    a.join()
    const duel=msg=>w.post('/api/duel',{op:'update',token:match.token,page:'b',stamp:w.now,...msg})
    for(let n=0;n<12;n++){await duel();w.pass(200)}
    const [room]=w.rooms
    assert.equal(room.status,'playing')
    w.knockOut(room,match.seat)
    assert.equal((await duel()).result.ending,'ko')
    a.leave()
    const [last,after]=[await duel(),await b.http('start')]
    assert.deepEqual([last.status,last.result.ending,after.state,after.me.wins,after.match],['left','ko','waiting',1,null])
    // The room is long gone, yet the answer is an answer.
    w.pass(31_000,50)
    assert.match((await duel()).error,/끝난 대전/)
  }
}

// Anything can happen at any time. Two thousand random steps by nine people, and
// after each one nobody sits in two rooms, every page shows the truth and every
// result is stored once.
async function chaos(seed){
  const w=world(),random=()=>{
    seed=seed+0x6d2b79f5|0
    let t=Math.imul(seed^seed>>>15,1|seed)
    t=t+Math.imul(t^t>>>7,61|t)^t
    return ((t^t>>>14)>>>0)/2**32
  }
  const pick=list=>list[Math.floor(random()*list.length)],{random:real}=Math
  Math.random=random
  const people=names.slice(0,9).map(name=>({user:w.member(name).user,pages:[]}))
  // Every decision is an object of its own, also when the same two play again.
  const decisions=new Set()
  let said=''
  const count=({result})=>{if(result?.winner>=0)decisions.add(result)}
  const steps={
    arrive(p){if(p.pages.length<3)p.pages.push(w.page(w.device(p.user),1+Math.floor(random()*12)).open())},
    another(p){const {who}=pick(p.pages);if(p.pages.length<3)p.pages.push(w.page(who,2).open())},
    reload:p=>pick(p.pages).open(),
    drop:p=>pick(p.pages).ws?.drop(),
    async close(p){
      const [page]=p.pages.splice(Math.floor(random()*p.pages.length),1)
      if(random()<.5)page.duel?.say('bye',{stamp:w.now})
      page.duel?.drop();page.ws?.drop()
    },
    async poll(p){await pick(p.pages).http(pick(['sync','start','stop','lobby']))},
    async logout(p){const page=pick(p.pages);await w.post('/api/account',{op:'logout'},page.who.cookie);p.pages=p.pages.filter(({who})=>who!==page.who)},
    start:p=>line(p)?.say('start'),
    stop:p=>line(p)?.say('stop'),
    solo:p=>line(p)?.say('solo',{on:random()<.5}),
    pick:p=>line(p)?.say('pick',{fighter:1+Math.floor(random()*12)}),
    ask(p){const {id}=pick(people).user;if(id!==p.user.id)line(p)?.say('ask',{to:id})},
    unask:p=>line(p)?.say('unask'),
    answer(p){const page=line(p);page?.say('answer',{from:page.now.invite?.from.id??pick(people).user.id,yes:random()<.7})},
    join(p){for(const page of p.pages)if(page.ws?.last.match)page.join(page.ws.last.match.token)},
    leave:p=>pick(p.pages).duel?.say('leave'),
    end(){const room=pick(w.active().filter(({state,result})=>state&&!result));if(room){room.state.phase='over';room.state.winner=pick([0,1,0,1,-1])}},
    again(p){for(const page of p.pages)page.duel?.say('update',{stamp:w.now,rematch:true})}
  }
  const line=p=>p.pages.find(({ws})=>ws?.readyState===1)
  // How often each of them comes up. Mostly people play, some of them badly.
  const often={arrive:14,another:2,reload:3,drop:2,close:2,poll:4,logout:1,start:14,stop:1,solo:2,pick:2,
    ask:9,unask:1,answer:12,join:22,leave:4,end:10,again:6}
  const bag=Object.entries(steps).flatMap(([name,step])=>Array(often[name]).fill([name,step]))
  function check(){
    const busy=new Map(),active=w.active()
    for(const room of active)for(const [seat,{user,token}] of room.players.entries()){
      assert.ok(!busy.has(user.id),user.name+' sits in two rooms')
      busy.set(user.id,{room,seat,token})
    }
    for(const {user,pages} of people){
      const mine=pages.filter(({ws})=>ws?.readyState===1)
      assert.ok(mine.length<=1,'two pages of '+user.name+' are served')
      for(const {ws:{last}} of mine){
        const place=busy.get(user.id)
        assert.equal(last.state==='playing',!!place,user.name+' shows '+last.state)
        if(place){
          assert.deepEqual([last.ask,last.invite],[null,null])
          if(last.match)assert.deepEqual([last.match.token,last.match.seat],[place.token,place.seat])
        }else assert.equal(last.match,null)
        if(last.ask)assert.ok(!busy.has(last.ask.to.id),'asks somebody who plays')
        if(last.invite)assert.ok(!busy.has(last.invite.from.id),'invited by somebody who plays')
      }
    }
  }
  try {
    for(let n=0;n<2000;n++){
      const p=pick(people),[name,step]=pick(bag)
      if(!p.pages.length&&name!=='arrive')continue
      said=name+' '+p.user.name+' at step '+n
      await step(p)
      w.tick(8)
      w.rooms.forEach(count)
      check()
      if(random()<.4)w.pass(pick([50,400,1600,2500]),25)
      w.rooms.forEach(count)
      check()
    }
    for(const p of people)while(p.pages.length)await steps.close(p)
    w.pass(40_000,50)
    w.rooms.forEach(count)
    const totals=people.map(({user})=>w.standing({user})),sum=i=>totals.reduce((n,t)=>n+t[i],0)
    assert.deepEqual([w.lobby.size,w.active().length],[0,0])
    assert.deepEqual([w.results.length,sum(0),sum(1)],Array(3).fill(decisions.size))
    return [w.rooms.length,decisions.size]
  } catch(error){
    error.message+=' ('+said+')'
    throw error
  } finally {
    Math.random=real
    w.game.close()
  }
}

// The same over real sockets, with the cookie of a real sign-in. The clock counts
// passes of the event loop, or a line would seem dead when this machine is busy.
async function wire(){
  let time=0
  const flow=setInterval(()=>{time+=8},8),timing={gather:100,show:100,hello:1500,sweep:150}
  const game=createGameServer({database:':memory:',cost:{N:1024,r:8,p:1},clock:()=>time,timing,begin(a,b){
    const s=createMatch(a,b)
    s.timer=2
    s.fighters[0].wins=1
    s.fighters[0].x=-.4;s.fighters[1].x=.4
    s.fighters[1].hp=1
    return s
  }})
  let room
  const {open}=game.duel
  game.duel.open=pair=>room=open(pair)
  const server=createServer((req,res)=>{if(!game.handle(req,res))res.writeHead(404).end()})
  game.attach(server)
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const base='http://127.0.0.1:'+server.address().port,site='http://dmf.oscc.kr'
  async function until(test,label){
    const end=Date.now()+25_000
    for(;;){
      const value=await test()
      if(value)return value
      assert.ok(Date.now()<end,'timeout waiting for '+label)
      await sleep(5)
    }
  }
  async function post(path,data,cookie=''){
    const response=await fetch(base+path,{method:'POST',headers:{'content-type':'application/json',origin:site,cookie},body:JSON.stringify(data)})
    return {...await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0]}
  }
  function line(first,{cookie='',origin=site,path='/duel',...options}={}){
    const ws=new WebSocket(base.replace('http','ws')+path,{origin,headers:{cookie},...options}),got=[]
    ws.on('error',()=>{})
    ws.on('open',()=>first&&ws.send(JSON.stringify(first)))
    ws.on('message',raw=>got.push(JSON.parse(raw)))
    return Object.assign(ws,{got,closed:new Promise(done=>ws.on('close',done)),say:(op,msg)=>ws.send(JSON.stringify({op,...msg}))})
  }
  const lobby={op:'lobby',tab:'one',fighter:1}
  try {
    const [a,b]=await Promise.all(['하늘','Bob'].map(name=>post('/api/account',{op:'join',name,password:'secret-'+name})))
    const x=line(lobby,a),y=msg=>post('/api/lobby',{op:'sync',tab:'two',fighter:2,...msg},b.cookie)
    await until(()=>x.got.length,'the first picture')
    assert.deepEqual(x.got[0].me,a.user)
    // Nobody else gets a line, and one that says nothing or is dead is closed.
    const nobody=line(lobby)
    assert.deepEqual([await nobody.closed,nobody.got.map(m=>m.code)],[1000,['login']])
    assert.deepEqual(await Promise.all([line(lobby,{...a,origin:'http://elsewhere.invalid'}).closed,line(lobby,{...a,path:'/other'}).closed]),[1006,1006])
    const silent=line(null,a),dead=line({...lobby,tab:'dead'},{...b,autoPong:false})
    assert.deepEqual(await Promise.all([silent.closed,dead.closed]),[1006,1006])
    assert.equal(x.readyState,WebSocket.OPEN)
    x.say('start')
    await y({op:'lobby'})
    assert.equal((await y({op:'start'})).state,'waiting')
    const mine=await until(()=>x.got.at(-1).match,'the match'),{match}=await y()
    assert.deepEqual([mine.players,mine.seat],[match.players,1-match.seat])
    // One plays over the socket, the other over HTTP.
    const ring=line({op:'auth',token:mine.token,stamp:1}),beat=setInterval(()=>ring.readyState===WebSocket.OPEN&&ring.say('update',{stamp:1}),50)
    const play=msg=>post('/api/duel',{op:'update',token:match.token,stamp:1,...msg})
    const tick=await until(async()=>{const {state}=await play();return state?.phase==='fight'&&state.tick},'the first round')
    if(mine.seat)await play({seq:1,inputs:[[tick,32]]})
    else ring.say('update',{seq:1,inputs:[[tick,32]],stamp:1})
    // The celebration takes three seconds. Cut it short.
    await until(()=>room.state.phase==='round','the last blow')
    room.state.timer=2
    const {result}=await until(async()=>{const now=await play();return now.result&&now},'the result')
    assert.deepEqual([result.winner,result.ending,result.totals],[0,'ko',[{wins:1,losses:0},{wins:0,losses:1}]])
    clearInterval(beat)
    ring.say('leave')
    await until(async()=>(await y()).state==='idle','the way back')
    const won=match.seat===0
    assert.equal((await y()).me.wins,+won)
    const {recent}=await post('/api/account',{op:'profile',id:a.user.id},b.cookie)
    assert.deepEqual(recent.map(m=>[m.won,m.ending,m.opponent.name]),[[!won,'ko','Bob']])
    await post('/api/account',{op:'logout'},a.cookie)
    assert.deepEqual([await x.closed,x.got.at(-1).code],[1000,'login'])
  } finally {
    clearInterval(flow)
    server.close()
    server.closeAllConnections()
    game.close()
  }
}

warm(Array.from({length:12},(_,i)=>i+1))
const started=performance.now(),only=process.argv[2]
for(const [name,check] of Object.entries(groups))if(!only||only===name){
  const w=world()
  try {await check(w)}
  catch(error){error.message=name+': '+error.message;throw error}
  finally {w.game.close()}
}
let matches=0,results=0
const seeds=only==='chaos'&&process.argv[3]?[Number(process.argv[3])]:[1,2,3]
if(!only||only==='chaos')for(const seed of seeds){
  const [n,decided]=await chaos(seed)
  matches+=n;results+=decided
}
if(!only||only==='wire')await wire()
console.log('Lobby OK: '+Object.keys(groups).length+' groups of rules, '+matches+' random matches with '+results+
  ' results, real sockets, in '+((performance.now()-started)/1000).toFixed(1)+' s')
