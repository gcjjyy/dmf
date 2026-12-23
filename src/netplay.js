// The invite is public, the player's seat token stays in this closure. Starting
// with HTTP lets both transports use one seat even if Upgrade fails mid-session.
export function connect({id,room='',onUpdate,onError}){
  const WS=globalThis.WebSocket
  const endpoint=new URL('/api/duel',location.href)
  const wsURL=new URL('/duel',location.href)
  wsURL.protocol=endpoint.protocol==='https:'?'wss:':'ws:'
  let token, socket, live=false, closed=false, timer, authTimer
  let pending=0, sendingInput=false
  let mask=0,taps=0,seq=0,rematch=false,dirty=false
  let ping=0,revision=-1,running=false,seen=performance.now(),lastWS=0,lastProbe=0

  async function post(data,keepalive=false){
    const controller=new AbortController()
    const timeout=setTimeout(()=>controller.abort(),4000)
    try {
      const response=await fetch(endpoint,{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify(data),cache:'no-store',keepalive,signal:controller.signal
      })
      return await response.json()
    } finally {clearTimeout(timeout)}
  }
  function release(){
    if(token)post({op:'leave',token},true).catch(()=>{})
  }
  function close(){
    if(closed)return
    closed=true
    clearTimeout(timer)
    clearTimeout(authTimer)
    window.removeEventListener('pagehide',close)
    release()
    socket?.close()
  }
  function fail(message){
    if(closed)return
    close()
    onError(message)
  }
  function schedule(ms){
    clearTimeout(timer)
    if(!closed&&token)timer=setTimeout(send,ms)
  }
  function receive(msg){
    if(closed)return
    if(msg.error)return fail(msg.error)
    if(!Number.isFinite(msg.revision)||!Array.isArray(msg.masks))return fail('서버 응답을 확인할 수 없습니다.')
    if(msg.revision<revision)return
    revision=msg.revision
    seen=performance.now()
    if(typeof msg.stamp==='number'){
      const delay=Math.max(0,seen-msg.stamp)
      ping=ping ? .75*ping+.25*delay : delay
    }
    running=msg.status==='playing'&&msg.state?.phase!=='over'
    if(running)rematch=false
    if(msg.status==='left')close()
    onUpdate({
      room:msg.room,seat:msg.seat,status:msg.status,state:msg.state,masks:msg.masks,
      rematch:msg.rematch,transport:live?'ws':'http',ping:Math.round(ping)
    })
  }
  function command(){
    const msg={op:'update',mask,taps,seq:++seq,stamp:performance.now(),rematch}
    taps=0
    dirty=false
    return msg
  }
  async function poll(){
    // A button edge can overtake a read-only poll, without waiting for a
    // previous round-trip. Never allow two input changes to race each other.
    if(sendingInput||(pending&&!dirty))return
    const priority=dirty
    if(priority)sendingInput=true
    pending++
    const msg=command()
    let data
    try {
      data=await post({...msg,token})
    } catch {
      if(!live&&!closed){
        taps|=msg.taps
        if(performance.now()-seen>8000)fail('서버와 연결이 끊겼습니다. 다시 접속해 주세요.')
        else schedule(180)
      }
      return
    } finally {
      pending--
      if(priority)sendingInput=false
    }
    if(live||closed)return
    receive(data)
    // The next update carries the latest held mask and all taps accumulated
    // during this trip, including press and release within a single frame.
    schedule(dirty?0:Math.max(0,(running?48:350)-(performance.now()-msg.stamp)))
  }
  function fallback(){
    if(closed)return
    clearTimeout(authTimer)
    live=false
    const previous=socket
    socket=null
    previous?.close()
    schedule(0)
  }
  function send(){
    if(closed||!token)return
    if(!live){poll();return}
    if(socket.readyState!==WS.OPEN||performance.now()-lastWS>3500||socket.bufferedAmount>8192){
      fallback()
      return
    }
    const heartbeat=!dirty||performance.now()-lastProbe>=1000
    if(heartbeat)lastProbe=performance.now()
    const msg=command()
    msg.ping=heartbeat
    socket.send(JSON.stringify(msg))
    schedule(1000)
  }
  function upgrade(){
    let ws
    try {ws=new WS(wsURL)} catch {return}
    socket=ws
    authTimer=setTimeout(fallback,3000)
    ws.onopen=()=>{
      if(socket===ws&&!closed)ws.send(JSON.stringify({op:'auth',token,stamp:performance.now()}))
    }
    ws.onmessage=e=>{
      if(closed||ws!==socket)return
      let msg
      try {msg=JSON.parse(e.data)} catch {fallback();return}
      lastWS=performance.now()
      if(!live){
        live=true
        clearTimeout(authTimer)
        send()
      }
      receive(msg)
    }
    ws.onerror=ws.onclose=()=>{if(ws===socket)fallback()}
  }
  async function reserve(){
    const start=performance.now()
    let msg
    try {msg=await post({op:'reserve',room,id})}
    catch {fail('대전 서버에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.');return}
    token=msg.token
    if(closed){release();return}
    if(!token)return fail(msg.error||'방에 참가할 수 없습니다.')
    receive({...msg,stamp:start})
    if(closed)return
    schedule(0)
    if(msg.canUpgrade)upgrade()
  }
  window.addEventListener('pagehide',close)
  reserve()
  return {
    input(next){
      if(closed||!Number.isInteger(next)||next<0||next>2047||mask===next)return
      taps|=next&~mask
      mask=next
      dirty=true
      send()
    },
    rematch(){
      if(closed||running)return
      rematch=dirty=true
      send()
    },
    close
  }
}
