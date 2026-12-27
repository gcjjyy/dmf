import {everything} from './commands.js'

// One seat in a match, the token comes from the lobby. Everything works over
// HTTP. A WebSocket takes over as soon as one gets through, and comes back by
// itself after it was lost.
export function connect({token,ws=true,onUpdate,onError}){
  const WS=globalThis.WebSocket
  const host=window
  const endpoint=new URL('/api/duel',location.href)
  const address=new URL('/duel',location.href)
  address.protocol=endpoint.protocol==='https:'?'wss:':'ws:'
  // A reload or a second tab holds the same token. The server follows the page
  // that came last, so the two never fight over the seat.
  const page=Math.random().toString(36).slice(2)
  let closed=false,timer,revision=-1,running=false,decided=false,seen=performance.now()
  // Changes of buttons are numbered, and every message repeats those the server
  // has not confirmed. It does not matter which message is lost or overtaken.
  // Counting from the date keeps a reloaded page ahead of the one before it.
  let last=Date.now(),mask=0,rematch=false,pending=[]
  let trips=[]
  let socket=null,live=false,since=0,guard=0,redial=0,wait=250
  let polls=0,turn=0

  async function post(data,keepalive=false){
    const controller=new AbortController()
    const timeout=setTimeout(()=>controller.abort(),4000)
    try {
      const response=await fetch(endpoint,{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({...data,token,page}),cache:'no-store',keepalive,signal:controller.signal
      })
      if(!response.ok)throw new Error('HTTP '+response.status)
      return await response.json()
    } finally {clearTimeout(timeout)}
  }
  function stop(){
    closed=true
    for(const id of [timer,guard,redial])clearTimeout(id)
    host.removeEventListener('pagehide',goodbye)
    host.removeEventListener('pageshow',resume)
    socket?.close()
  }
  function close(){
    if(closed)return
    stop()
    post({op:'leave'},true).catch(()=>{})
  }
  // The page goes away, but perhaps only to come back after a reload.
  function goodbye(){
    post({op:'bye',stamp:performance.now()},true).catch(()=>{})
  }
  function resume(event){
    if(event.persisted&&!closed)send()
  }
  function fail(message){
    if(closed)return
    close()
    onError(message)
  }

  function change(next,tick=0){
    mask=next
    pending=[...pending.slice(-23),[++last,tick,next]]
    return last
  }
  function update(){
    return {op:'update',seq:pending.length?pending[0][0]:last+1,inputs:pending.map(([,tick,mask])=>[tick,mask]),
      stamp:performance.now(),rematch}
  }
  function receive(msg){
    if(closed)return
    if(msg.error)return fail(msg.error)
    if(!Number.isFinite(msg.revision)||!Array.isArray(msg.masks))return fail('서버 응답을 확인할 수 없습니다.')
    seen=performance.now()
    if(typeof msg.stamp==='number')trips=[...trips.slice(-11),Math.max(0,seen-msg.stamp)]
    // Polls can overtake each other. An older picture must not undo a newer one.
    if(msg.revision<revision)return
    revision=msg.revision
    running=msg.status==='playing'&&msg.state?.phase!=='over'
    if(running)rematch=false
    pending=pending.filter(([number])=>number>msg.ack)
    // The server lets go of all buttons when a line breaks. It may have done so
    // after this page moved on to the next one.
    if(running&&!pending.length&&msg.masks[msg.seat]!==mask){
      change(mask)
      send()
    }
    const packet={
      seat:msg.seat,status:msg.status,state:msg.state,masks:msg.masks,rematch:msg.rematch,ack:msg.ack,ahead:msg.ahead,
      away:msg.away,result:msg.result,transport:live?'ws':'http',ping:trips.length?Math.round(Math.min(...trips)):0
    }
    // The opponent can walk out between two polls, right after the last blow.
    // Show how the match ended before showing that nobody is there any more.
    const over=msg.state?.phase==='over',missed=msg.status==='left'&&over&&!decided
    decided=over
    if(missed)onUpdate({...packet,status:'playing'})
    if(closed)return
    onUpdate(packet)
    if(msg.status==='left'&&!closed)stop()
  }

  function schedule(ms){
    clearTimeout(timer)
    if(!closed)timer=setTimeout(live?beat:poll,ms)
  }
  async function poll(){
    // A few may overlap, so that a press does not wait for the answer before.
    if(polls>3)return schedule(100)
    const mine=++turn,msg=update()
    polls++
    schedule(running?700:2000)
    let data
    try {data=await post(msg)} catch {}
    polls--
    if(closed||live)return
    if(data)receive(data)
    // The server keeps the seat for ten seconds. Try as long as that.
    else if(performance.now()-seen>10_000)return fail('서버와 연결이 끊겼습니다. 다시 접속해 주세요.')
    if(mine===turn&&!live)schedule(data?Math.max(0,(running?48:350)-(performance.now()-msg.stamp)):180)
  }

  function speak(ping){
    if(socket.readyState!==WS.OPEN||socket.bufferedAmount>8192)return fallback()
    socket.send(JSON.stringify({...update(),ping}))
    // In a match something arrives all the time. A second without any message
    // is a dead line, and waiting for TCP to notice would cost the round.
    if(ping&&!guard)guard=setTimeout(fallback,running?800:2500)
  }
  // The first measurements come quickly, the picture is timed by them.
  function beat(){
    speak(true)
    if(live)schedule(performance.now()-since<2000?130:running?400:1000)
  }
  function send(){
    if(closed)return
    if(live)speak(false)
    else poll()
  }
  // Another line. What was pressed is still pressed, so say it again.
  function moved(){
    if(mask||pending.length)change(mask)
  }
  function hangUp(){
    clearTimeout(guard)
    guard=0
    const old=socket
    socket=null
    old?.close()
  }
  function again(){
    clearTimeout(redial)
    if(!closed)redial=setTimeout(dial,wait)
    wait=Math.min(8000,wait*2)
  }
  function fallback(){
    if(closed)return
    hangUp()
    if(live){
      live=false
      if(performance.now()-since>5000)wait=250
      moved()
      poll()
    }
    again()
  }
  function dial(){
    let next
    try {next=new WS(address)} catch {return}
    hangUp()
    socket=next
    guard=setTimeout(fallback,3000)
    next.onopen=()=>{
      if(socket===next)next.send(JSON.stringify({op:'auth',token,page,stamp:performance.now()}))
    }
    next.onmessage=e=>{
      if(closed||socket!==next)return
      let msg
      try {msg=JSON.parse(e.data)} catch {return fallback()}
      clearTimeout(guard)
      guard=0
      if(!live){
        live=true
        since=performance.now()
        moved()
        beat()
      }
      receive(msg)
    }
    next.onerror=next.onclose=()=>{if(socket===next)fallback()}
  }

  host.addEventListener('pagehide',goodbye)
  host.addEventListener('pageshow',resume)
  schedule(0)
  if(ws&&WS)dial()
  return {
    // From simulation tick `tick` on these buttons are held. Returns the number
    // that a later `ack` refers to.
    input(next,tick){
      if(!Number.isInteger(next)||next<0||next>everything||next===mask)return last
      const number=change(next,Number.isSafeInteger(tick)&&tick>0?tick:0)
      send()
      return number
    },
    rematch(){
      if(closed||running)return
      rematch=true
      send()
    },
    close
  }
}
