// Who is here, who looks for an opponent and who challenged whom. One entry per
// signed-in user, reached over a WebSocket or, where an upgrade cannot pass, by
// polling. Both get the complete picture every time, so a message that was lost
// or came late never leaves a page out of step.
import { WebSocket } from 'ws'
import { listen, receive, respond } from './http.js'
import { roster } from './roster.js'

const MAX_USERS=200
const RATE=30
const SLOW=65_536

// gather    the second in the queue waits this long, so that more can turn up
// invite    a challenge stays open, and nobody asks the same person twice within
//           that time. refuse  the same after a refusal
// grace     an entry outlives its socket, silent  or its last poll
// handover  another tab may take the match when its page was silent that long
// wish      a start that overtakes the goodbye to the last match still counts
const defaults={gather:1500,invite:20_000,refuse:15_000,grace:5000,silent:12_000,
  round:250,crowd:250,notice:5000,handover:3000,wish:3000,audit:30_000}
const errors={
  login:'로그인이 필요합니다.',
  replaced:'다른 창에서 접속했습니다.',
  version:'새 버전이 나왔습니다. 새로고침해 주세요.',
  full:'접속자가 많습니다. 잠시 뒤에 다시 시도해 주세요.',
  invalid:'요청을 확인할 수 없습니다.'
}
const failure=code=>JSON.stringify({error:errors[code],code})
const isFighter=id=>Number.isInteger(id)&&id>=1&&id<=roster.length
const isTab=x=>typeof x==='string'&&x.length>0&&x.length<=64

export function createLobbyServer({store,duel,identify,version,timing,clock=()=>performance.now()}){
  const t={...defaults,...timing}
  const entries=new Map(),pauses=new Map(),touched=new Set()
  // Open challenges, oldest first. All live equally long, so the first one is
  // always the next to expire.
  let asks=[]
  let crowd='',news=false,crowdAt=0,roundAt=0,notices=0

  const state=e=>e.room?'playing':e.since?'waiting':e.solo?'solo':'idle'
  const brief=({user,fighter})=>({...user,fighter})
  const touch=e=>touched.add(e)
  function changed(){
    crowd=''
    news=true
  }
  const people=()=>crowd||=JSON.stringify([...entries.values()].map(e=>({...brief(e),state:state(e)})))

  function view(e,now){
    const mine=asks.find(a=>a.from===e),theirs=asks.find(a=>a.to===e)
    const left=a=>Math.max(1,Math.ceil(a.until-now)),{room,seat}=e
    return JSON.stringify({
      me:e.user,state:state(e),waited:e.since&&!room?Math.round(now-e.since):0,fighter:e.fighter,
      ask:mine?{to:{id:mine.to.user.id,name:mine.to.user.name},left:left(mine)}:null,
      invite:theirs?{from:brief(theirs.from),left:left(theirs)}:null,
      notice:e.notice?{id:e.notice.id,text:e.notice.text}:null,
      match:room&&e.home===e.tab?{token:room.players[seat].token,seat,queued:e.queued,players:room.players.map(brief)}:null
    }).slice(0,-1)+',"people":'+people()+'}'
  }
  function note(e,text,now){
    e.notice={id:++notices,text,until:now+t.notice}
    touch(e)
  }
  // Send what changed once everything is settled. A slow reader stays on the
  // list and gets the newest picture as soon as it has caught up.
  function flush(now){
    for(const e of touched){
      const open=e.socket?.readyState===WebSocket.OPEN
      if(open&&e.socket.bufferedAmount>SLOW)continue
      touched.delete(e)
      if(open)e.socket.send(view(e,now))
    }
  }

  // The line ends here. The entry waits a moment for whoever comes back.
  function dismiss(e,code,now){
    const {socket}=e
    e.socket=null
    e.until=Math.max(e.until,now+t.grace)
    if(socket?.readyState===WebSocket.OPEN)socket.send(failure(code))
    socket?.close(1000)
  }
  function cancel(gone,who,text,now){
    asks=asks.filter(a=>{
      if(!gone(a))return true
      touch(a.from);touch(a.to)
      for(const [e,other] of [[a.from,a.to],[a.to,a.from]]){
        if(who.includes(other)&&!who.includes(e))note(e,other.user.name+text,now)
      }
      return false
    })
  }
  function remove(e,now){
    entries.delete(e.user.id)
    cancel(a=>a.from===e||a.to===e,[e],'님이 접속을 끊었습니다.',now)
    touched.delete(e)
    changed()
  }

  // Every challenge rings on the other side. So the pause before the next one to
  // the same person starts with the question, however that ends. Otherwise taking
  // it back, signing out or a match with a friend would do to ring all the time.
  const direction=(from,to)=>from.user.id+'>'+to.user.id
  function pause(from,to,until){
    const key=direction(from,to)
    pauses.delete(key)
    pauses.set(key,until)
  }

  // The one place where a match begins. Neither of the two has a room.
  function meet(a,b,now){
    const pair=Math.random()<.5?[a,b]:[b,a]
    pauses.delete(direction(a,b));pauses.delete(direction(b,a))
    const room=duel.open(pair)
    for(const [seat,e] of pair.entries()){
      Object.assign(e,{room,seat,queued:!!e.since,since:0,solo:false,wish:-Infinity,
        rival:pair[1-seat].user.id,home:e.tab,host:e.session})
      touch(e)
    }
    cancel(ask=>pair.includes(ask.from)||pair.includes(ask.to),pair,'님이 다른 대전을 시작했습니다.',now)
    changed()
  }
  // A closed room frees its players. Whoever was taken from the queue and came
  // for a match that never began returns to the queue.
  function release(e,now){
    const {room,seat}=e
    if(room?.status!=='left')return
    const absent=room.result.ending==='absent',{joined,quit}=room.players[seat]
    if(absent&&!joined&&!quit)note(e,'대전에 참가하지 않아 취소됐습니다.',now)
    e.room=null
    e.since=absent&&joined&&e.queued||now-e.wish<t.wish?now:0
    e.until=Math.max(e.until,now+t.grace)
    touch(e)
    changed()
  }
  // The match belongs to the page that was paired. Another page of the same
  // user may have it once that one has gone quiet.
  function handOver(e,now){
    if(!e.room||e.home===e.tab||now-e.room.players[e.seat].last<=t.handover)return
    e.home=e.tab
    e.host=e.session
    touch(e)
  }

  const here=(e,now)=>e.socket?e.socket.readyState===WebSocket.OPEN:now-e.polled<t.silent/2
  const again=([a,b])=>a.rival===b.user.id&&b.rival===a.user.id
  function gather(now){
    const line=[...entries.values()].filter(e=>e.since&&here(e,now)).sort((a,b)=>a.since-b.since)
    if(line.length<2||now-line[1].since<t.gather)return
    for(let i=line.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [line[i],line[j]]=[line[j],line[i]]
    }
    const pairs=[]
    while(line.length>1)pairs.push([line.pop(),line.pop()])
    // The same two again only if nobody else is there. Trading one of them
    // against any other pair, or the one left over, cannot make a new repeat.
    for(const [i,pair] of pairs.entries())if(again(pair)){
      const other=pairs.length>1?pairs[(i+1)%pairs.length]:line
      if(other.length)[pair[0],other[0]]=[other[0],pair[0]]
    }
    for(const [a,b] of pairs)meet(a,b,now)
  }

  function ask(e,id,now){
    const other=entries.get(id)
    if(!Number.isSafeInteger(id)||other===e)return false
    if(!other){note(e,'접속해 있지 않은 상대입니다.',now);return true}
    release(other,now)
    if(e.room){note(e,'대전이 끝난 뒤에 신청할 수 있습니다.',now);return true}
    if(other.room){note(e,other.user.name+'님은 대전 중입니다.',now);return true}
    // Both want the same thing.
    if(asks.some(a=>a.from===other&&a.to===e)){meet(other,e,now);return true}
    const mine=asks.find(a=>a.from===e)
    if(mine?.to===other)return true
    const wait=pauses.get(direction(e,other))-now
    if(wait>0){
      note(e,other.user.name+'님에게는 '+Math.ceil(wait/1000)+'초 뒤에 다시 신청할 수 있습니다.',now)
      return true
    }
    if(mine)unask(e)
    asks.push({from:e,to:other,until:now+t.invite})
    pause(e,other,now+t.invite)
    touch(other)
    return true
  }
  function unask(e){
    asks=asks.filter(a=>{
      if(a.from!==e)return true
      touch(a.to)
      return false
    })
  }
  function answer(e,{from,yes},now){
    if(!Number.isSafeInteger(from)||typeof yes!=='boolean')return false
    const open=asks.find(a=>a.from.user.id===from&&a.to===e)
    if(!open){
      // Usually a notice already says why.
      if(!e.notice&&yes)note(e,'이미 끝난 신청입니다.',now)
      return true
    }
    if(yes){meet(open.from,e,now);return true}
    asks=asks.filter(a=>a!==open)
    pause(open.from,e,now+t.refuse)
    note(open.from,e.user.name+'님이 대전 신청을 거절했습니다.',now)
    return true
  }
  function pick(e,id){
    if(!isFighter(id))return false
    if(e.fighter!==id){e.fighter=id;changed()}
    return true
  }
  // Each returns false for a message that no page of ours sends.
  const commands={
    lobby:(e,{fighter})=>fighter===undefined||pick(e,fighter),
    sync:()=>true,
    pick:(e,{fighter})=>pick(e,fighter),
    solo(e,{on}){
      if(typeof on!=='boolean')return false
      if(e.solo!==on){e.solo=on;changed()}
      return true
    },
    start(e,msg,now){
      // The goodbye to the last match travels on another line and may be later.
      if(e.room)e.wish=now
      else if(!e.since){e.since=now;changed()}
      return true
    },
    stop(e){
      e.wish=-Infinity
      if(e.since){e.since=0;changed()}
      return true
    },
    ask:(e,{to},now)=>ask(e,to,now),
    unask(e){unask(e);return true},
    answer
  }
  function command(e,msg,now){
    if(now-e.second>=1000){e.second=now;e.count=0}
    if(++e.count>RATE||!Object.hasOwn(commands,msg.op))return false
    release(e,now)
    touch(e)
    return commands[msg.op](e,msg,now)
  }

  // A newer page takes the entry over, with the search and everything open.
  // The same tab coming back after a reload does so without a word.
  function enter({user,session},{tab,fighter},now){
    let e=entries.get(user.id)
    if(!e){
      if(entries.size>=MAX_USERS)return null
      e={user,tab,session,fighter,socket:null,polled:-Infinity,until:0,solo:false,since:0,wish:-Infinity,
        room:null,seat:0,queued:false,rival:0,home:'',host:'',notice:null,second:now,count:0,audit:now+t.audit}
      entries.set(user.id,e)
      changed()
    }else if(e.tab!==tab){
      dismiss(e,'replaced',now)
      e.tab=tab
      e.solo=false
      changed()
    }
    e.session=session
    if(e.home===tab)e.host=session
    if(fighter!==undefined)pick(e,fighter)
    return e
  }

  // The browser runs the same simulation ahead of the server. A page that was
  // left open over an update would show blows that never happened.
  const outdated=msg=>!!version&&msg.v!==version

  function greet(ws,msg,identity){
    const now=clock()
    const refuse=code=>{
      ws.send(failure(code))
      ws.close(1000)
    }
    if(!isTab(msg.tab)||!isFighter(msg.fighter))return refuse('invalid')
    if(outdated(msg))return refuse('version')
    if(!identity)return refuse('login')
    const e=enter(identity,msg,now)
    if(!e)return refuse('full')
    e.socket?.close(1000)
    e.socket=ws
    ws.on('close',()=>{
      if(e.socket!==ws)return
      e.socket=null
      e.until=Math.max(e.until,clock()+t.grace)
    })
    listen(ws,msg=>{
      if(e.socket!==ws)return
      const now=clock()
      if(!msg||!command(e,msg,now))dismiss(e,'invalid',now)
      flush(now)
    })
    touch(e)
    flush(now)
  }
  function handle(req,res){
    if(req.url!=='/api/lobby')return false
    receive(req,res,msg=>{
      if(msg.op==='count')return respond(res,{count:entries.size})
      const identity=identify(req),now=clock()
      if(!isTab(msg.tab))return respond(res,failure('invalid'))
      if(outdated(msg))return respond(res,failure('version'))
      if(!identity)return respond(res,failure('login'))
      let e=entries.get(identity.user.id)
      if(!e||msg.op==='lobby'){
        // After a long silence or a restart nobody knows the fighter any more.
        if(!isFighter(msg.fighter))return respond(res,failure('invalid'))
        e=enter(identity,msg,now)
        if(!e)return respond(res,failure('full'))
      }
      if(e.tab!==msg.tab)return respond(res,failure('replaced'))
      e.session=identity.session
      if(e.home===e.tab)e.host=e.session
      e.polled=now
      e.until=now+t.silent
      const fine=command(e,msg,now)
      handOver(e,now)
      respond(res,fine?view(e,now):failure('invalid'))
      flush(now)
    })
    return true
  }

  // Signing out walks out of a match that this sign-in was playing. A match
  // that runs on another device goes on, and its entry with it.
  function drop(id,session){
    const e=entries.get(id),now=clock()
    if(!e)return
    if(e.room&&e.host===session)duel.leave(e.room.players[e.seat],now)
    release(e,now)
    if(e.session===session){
      dismiss(e,'login',now)
      if(!e.room)remove(e,now)
    }
    flush(now)
  }
  // New totals after a result.
  function score({winner,loser}){
    for(const user of [winner,loser]){
      const e=entries.get(user.id)
      if(!e)continue
      Object.assign(e.user,user)
      touch(e)
    }
    changed()
  }
  // The password tool ends sign-ins from another process. One entry per call,
  // so that this never adds up to a noticeable pause.
  function audit(now){
    for(const e of entries.values())if(now>=e.audit){
      e.audit=now+t.audit
      try {
        // A second device may be watching the lobby while the original
        // sign-in still controls the match. Check both after a password reset.
        if(e.room&&e.host!==e.session&&!store.session(e.host))drop(e.user.id,e.host)
        if(!store.session(e.session))drop(e.user.id,e.session)
      }
      catch(error){console.error(error)}
      return
    }
  }

  function update(now){
    for(const e of entries.values()){
      release(e,now)
      handOver(e,now)
      if(e.notice&&now>=e.notice.until){e.notice=null;touch(e)}
      if(!e.socket&&!e.room&&now>=e.until)remove(e,now)
    }
    while(asks.length&&now>=asks[0].until){
      const {from,to}=asks.shift()
      note(from,to.user.name+'님이 응답하지 않았습니다.',now)
      touch(to)
    }
    for(const [key,until] of pauses){
      if(until>now)break
      pauses.delete(key)
    }
    if(now>=roundAt){
      roundAt=now+t.round
      gather(now)
    }
    audit(now)
    if(news&&now>=crowdAt){
      news=false
      crowdAt=now+t.crowd
      for(const e of entries.values())touch(e)
    }
    flush(now)
  }
  return {handle,greet,update,drop,score,get size(){return entries.size}}
}
