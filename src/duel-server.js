// The lobby opens a room for two signed-in users. Each seat is a server-side
// session: a WebSocket and HTTP updates can share it during a change of
// transport, and a page that was reloaded comes back to it with the same token.
import { randomBytes } from 'node:crypto'
import { WebSocket } from 'ws'
import { createMatch, stepMatch } from './combat.js'
import { everything } from './commands.js'
import { listen, receive, respond } from './http.js'
import { feed, horizon } from './inputs.js'

const STEP=1000/60
const MAX_ROOMS=128
const MAX_CHANGES=24
const MAX_QUEUE=48
const LONGEST=3_600_000
const expired='이미 끝난 대전입니다.'
const moved='다른 창에서 이 대전을 이어 하고 있습니다.'
const invalid='대전 요청을 확인할 수 없습니다.'
const outdated='새 버전이 나왔습니다. 페이지를 새로고침해 주세요.'

// show    how long both see each other before the first round
// join    how long a page may take to turn up, one in the background too
// lost    how long a silent player keeps the seat in a running match
// bye     the same after the page said it was closed or reloaded
// quiet   silence after which a player counts as away
// ping    silence after which a socket is asked whether it is still there
// linger  how long the last picture of a closed room can still be fetched
const defaults={show:2200,join:15_000,lost:10_000,bye:6000,quiet:2500,ping:1000,linger:30_000}

const isMask=x=>Number.isInteger(x)&&x>=0&&x<=everything
const isChange=x=>Array.isArray(x)&&x.length===2&&Number.isSafeInteger(x[0])&&x[0]>=0&&isMask(x[1])
const isUpdate=({op,seq,inputs,stamp})=>op==='update'&&Number.isFinite(stamp)&&(inputs===undefined||
  Array.isArray(inputs)&&inputs.length<=MAX_CHANGES&&inputs.every(isChange)&&
  (!inputs.length||Number.isSafeInteger(seq)&&seq>0))
const pageOf=({page})=>typeof page==='string'?page.slice(0,40):undefined

// onResult gets {winner,loser,ending,seconds}, the first two as
// {user,fighter,rounds}, and returns their new totals as {winner,loser}.
export function createDuelServer({onResult,timing,begin=createMatch,clock=()=>performance.now()}={}){
  const t={...defaults,...timing}
  const rooms=new Set(),seats=new Map()

  // The match itself is the bulk of every message. Both seats and all polls
  // between two ticks share one serialisation of it.
  function snapshot(p,stamp,now){
    const {room,seat}=p,rival=room.players[1-seat]
    if(room.printed!==room.revision){
      room.printed=room.revision
      room.text=JSON.stringify({
        status:room.status,state:room.state,revision:room.revision,
        masks:room.players.map(p=>p.mask),rematch:room.players.map(p=>p.rematch),result:room.result
      }).slice(1)
    }
    return JSON.stringify({
      seat,stamp:Number.isFinite(stamp)?stamp:undefined,away:away(p,now),
      ack:p.ack,ahead:rival.queue.map(({tick,mask})=>[tick,mask])
    }).slice(0,-1)+','+room.text
  }
  // Milliseconds until the opponent forfeits, once silence has gone on for a while.
  function away({room,seat},now){
    const rival=room.players[1-seat],silence=now-rival.last
    if(room.status!=='playing'||room.result||silence<=t.quiet)return 0
    return Math.max(1,Math.ceil(rival.patience-silence))
  }
  const here=(p,now)=>p.joined&&now-p.last<=t.quiet
  function push(p,stamp,now){
    const {socket,room}=p
    if(socket?.readyState===WebSocket.OPEN&&(socket.bufferedAmount<16_384||room.status==='left')){
      socket.send(snapshot(p,stamp,now))
    }
  }
  function broadcast(room,now){
    for(const p of room.players)push(p,undefined,now)
  }

  function open(pair){
    // Closed rooms wait for a last poll. The oldest gives way when it gets tight.
    if(rooms.size>=MAX_ROOMS)for(const room of rooms)if(room.status==='left'){remove(room);break}
    const now=clock()
    const room={status:'ready',state:null,result:null,revision:0,fresh:false,
      opened:now,began:0,next:0,closed:0,printed:-1,text:''}
    room.players=pair.map(({user,fighter},seat)=>({
      room,seat,user,fighter,token:randomBytes(24).toString('base64url'),
      page:undefined,former:[],socket:null,via:null,joined:false,quit:false,
      last:now,asked:now,patience:t.lost,parted:0,stamp:0,since:now,count:0,
      mask:0,queue:[],seq:0,ack:0,rematch:false
    }))
    for(const p of room.players)seats.set(p.token,p)
    rooms.add(room)
    return room
  }
  function start(room,now){
    for(const p of room.players){
      p.mask=0
      p.queue=[]
      p.ack=p.seq
      p.rematch=false
    }
    room.state=begin(...room.players.map(p=>p.fighter))
    room.status='playing'
    room.result=null
    room.revision++
    room.began=now
    room.next=now+STEP
    broadcast(room,now)
  }
  // Every finished match passes through here once, before its result is shown.
  // With two rounds each, winner is -1 and there is nothing to record.
  function settle(room,now,winner=room.state.winner,ending=winner<0?'draw':'ko'){
    const {players,state}=room,users=players.map(p=>p.user)
    if(winner>=0){
      const [won,lost]=[winner,1-winner].map(seat=>
        ({user:users[seat],fighter:players[seat].fighter,rounds:state.fighters[seat].wins}))
      const match={winner:won,loser:lost,ending,seconds:Math.round((now-room.began)/1000)}
      try {
        const totals=onResult?.(match)
        if(totals){users[winner]=totals.winner;users[1-winner]=totals.loser}
      } catch(error){console.error('Result not stored',JSON.stringify(match),error)}
    }
    room.result={winner,ending,totals:users.map(({wins,losses})=>({wins,losses}))}
    room.revision++
  }
  function close(room,now,result){
    room.status='left'
    room.result??=result
    room.revision++
    room.closed=now
    broadcast(room,now)
    // The last picture is on its way. Whoever polls can fetch it for a while.
    for(const p of room.players)p.socket?.close(1000)
  }
  // The celebration goes on for seconds after the last blow. Nothing in it can
  // change who won, so somebody who does not wait for the end loses nothing.
  function decided({state}){
    if(state.phase!=='round')return null
    const end=structuredClone(state)
    for(let n=0;end.phase==='round'&&n<600;n++)stepMatch(end,[0,0])
    return end.phase==='over'?end:null
  }
  // Walking out and staying silent for too long end a match the same way. If
  // the other side is silent as well, nobody was there to win it.
  function leave(p,now=clock()){
    const {room}=p,rival=room.players[1-p.seat]
    if(room.status==='left')return
    p.joined=false
    p.quit=true
    if(room.status==='ready')return close(room,now,{ending:'absent'})
    if(!room.result){
      const end=decided(room)
      if(end){
        room.state=end
        settle(room,now)
      }else if(here(rival,now))settle(room,now,rival.seat,'left')
    }
    close(room,now,{ending:'void'})
  }
  function remove(room){
    rooms.delete(room)
    for(const p of room.players){
      seats.delete(p.token)
      p.socket?.terminate()
    }
  }

  function hear(p,now){
    p.last=now
    p.joined=true
    p.patience=t.lost
  }
  // Nobody is at the controls, so the fighter must not walk on. Changes that
  // never took effect are forgotten completely: if the page still is there it
  // sends them again.
  function still(p){
    if(!p.mask&&!p.queue.length)return
    p.mask=0
    p.queue=[]
    p.seq=p.ack
    p.room.revision++
    p.room.fresh=true
  }
  // A vote belongs to the page that cast it. A brief change of transport
  // keeps it, a goodbye or a different page in this seat takes it back.
  function withdraw(p){
    if(!p.rematch)return
    p.rematch=false
    p.room.revision++
    p.room.fresh=true
  }
  // A reload, another tab or another device takes the seat over. What the page
  // before it still sends must not steer the match, end it or take it back.
  function board(p,page){
    if(page===p.page)return true
    if(p.former.includes(page))return false
    p.former=[...p.former.slice(-7),p.page]
    p.page=page
    still(p)
    withdraw(p)
    p.seq=p.ack=p.parted=p.stamp=0
    const old=p.socket
    p.socket=null
    old?.close(1000)
    return true
  }

  // `via` is the socket a message came through, or null for HTTP.
  function command(p,msg,via,now){
    if(!isUpdate(msg))return invalid
    if(!p)return expired
    if(!board(p,pageOf(msg)))return moved
    if(now-p.since>=1000){p.since=now;p.count=0}
    if(++p.count>180)return invalid
    const {room}=p
    if(room.status==='left'||msg.stamp<p.parted)return
    p.stamp=Math.max(p.stamp,msg.stamp)
    hear(p,now)
    p.via=via
    const running=room.status==='playing'&&!room.result
    for(const [i,[tick,mask]] of (msg.inputs||[]).entries()){
      const seq=msg.seq+i
      if(seq<=p.seq)continue
      // Not taken in means not confirmed, so the page sends it again.
      if(p.queue.length>=MAX_QUEUE)break
      p.seq=seq
      if(running)p.queue.push({seq,tick:Math.min(tick,room.state.tick+horizon),mask})
      else p.ack=seq
      room.revision++
      room.fresh=true
    }
    if(!room.result||msg.rematch!==true||p.rematch)return
    p.rematch=true
    room.revision++
    room.fresh=true
  }
  // Goodbyes. A page that is only being reloaded gets a moment to come back,
  // and before the first round the match waits for it. What it sent before can
  // still arrive on another line, and must not make it look present again.
  function part(p,msg,now){
    const page=pageOf(msg)
    if(!p||page!==undefined&&page!==p.page)return
    if(msg.op==='leave')return leave(p,now)
    // The page may already have returned from the browser cache by the time
    // its goodbye arrives over HTTP. Only compare times from the same page.
    const dated=page!==undefined&&Number.isFinite(msg.stamp)
    if(dated&&msg.stamp<Math.max(p.stamp,p.parted))return
    still(p)
    p.last=now
    p.joined=false
    p.patience=t.bye
    p.parted=dated?msg.stamp:0
    withdraw(p)
  }

  function step(room,now){
    // A steady 60 Hz simulation independent of send cadence and display FPS.
    // Cap recovery so a slow host cannot accumulate an endless catch-up loop.
    const {players,state}=room,oldPhase=state.phase
    // Button changes go out at once, the other side has to draw them in time.
    let send=room.fresh,steps=0
    room.fresh=false
    while(now>=room.next&&steps++<6&&state.phase!=='over'){
      stepMatch(state,players.map((p,seat)=>feed(p,state.tick+1,state.fighters[seat].last)))
      room.next+=STEP
      room.revision++
      if(state.tick%3===0)send=true
    }
    if(now>=room.next)room.next=now+STEP
    if(state.phase==='over')settle(room,now)
    if(send||state.phase!==oldPhase)broadcast(room,now)
  }
  function advance(room,now){
    const {players}=room
    if(room.status==='left'){
      if(now-room.closed>t.linger)remove(room)
      return
    }
    // A browser slows the timers of a hidden tab down but still answers pings,
    // so a player who looks away for a moment is not taken for gone.
    for(const p of players)if(p.joined&&p.socket?.readyState===WebSocket.OPEN&&now-Math.max(p.last,p.asked)>t.ping){
      p.asked=now
      p.socket.ping()
    }
    if(room.status==='ready'){
      if(now-room.opened>=t.show&&players.every(p=>here(p,now)))start(room,now)
      else if(now-room.opened>=t.join){
        for(const p of players)p.joined=here(p,now)
        close(room,now,{ending:'absent'})
      }
      return
    }
    const gone=players.find(p=>now-p.last>p.patience)
    if(gone)leave(gone,now)
    else if(now-room.began>LONGEST)close(room,now,{ending:'void'})
    else if(room.result){
      // Nobody is thrown into another match while the page is gone.
      if(players.every(p=>p.rematch&&here(p,now)))start(room,now)
      else if(room.fresh){
        room.fresh=false
        broadcast(room,now)
      }
    }else{
      for(const p of players)if(now-p.last>t.quiet)still(p)
      step(room,now)
    }
  }
  function update(now){
    for(const room of rooms){
      // One broken match must not take all the others down. What broke it may
      // be impossible to send as well, so its state goes with it.
      try {advance(room,now)}
      catch(error){
        console.error(error)
        room.state=null
        if(room.status!=='left')close(room,now,{ending:'void'})
      }
    }
  }

  // A socket whose first message was {op:'auth',token,page,stamp}. When it is
  // turned away, the page asks over HTTP and gets the reason there.
  function greet(ws,msg){
    const p=typeof msg.token==='string'?seats.get(msg.token):undefined,now=clock()
    if(!p||!board(p,pageOf(msg))||Number.isFinite(msg.stamp)&&msg.stamp<p.parted)return ws.close(1008)
    const old=p.socket
    p.socket=p.via=ws
    old?.close(1000)
    ws.on('close',()=>{
      if(p.socket!==ws)return
      p.socket=null
      // Unless the page went over to HTTP before this line was found dead.
      if(p.via===ws)still(p)
    })
    ws.on('pong',()=>{if(p.joined&&p.socket===ws&&p.via===ws)p.last=clock()})
    listen(ws,msg=>{
      if(p.socket!==ws)return
      const now=clock()
      if(!msg)return ws.close(1008)
      if(msg.op==='leave'||msg.op==='bye')return part(p,{...msg,page:p.page},now)
      if(command(p,{...msg,page:p.page},ws,now))return ws.close(1008)
      if(msg.ping)push(p,msg.stamp,now)
    })
    if(p.room.status!=='left')hear(p,now)
    push(p,msg.stamp,now)
    if(p.room.status==='left')ws.close(1000)
  }
  function handle(req,res){
    if(req.url!=='/api/duel')return false
    receive(req,res,msg=>{
      // Pages from before the lobby are still open somewhere.
      if(msg.op==='reserve')return respond(res,{error:outdated})
      const p=typeof msg.token==='string'?seats.get(msg.token):undefined,now=clock()
      if(msg.op==='leave'||msg.op==='bye'){
        part(p,msg,now)
        return respond(res,{ok:true})
      }
      const error=command(p,msg,null,now)
      respond(res,error?{error}:snapshot(p,msg.stamp,now))
    })
    return true
  }
  function stop(){
    for(const room of rooms)remove(room)
  }
  return {open,leave,handle,greet,update,stop}
}
