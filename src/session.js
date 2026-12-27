// Accounts and the lobby channel. The channel speaks over a WebSocket and falls
// back to HTTP polling with the same messages. No DOM here, only window events.
const unreachable='서버에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.'

async function post(path,data){
  const controller=new AbortController()
  const timeout=setTimeout(()=>controller.abort(),8000)
  try{
    const response=await fetch(path,{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(data),cache:'no-store',signal:controller.signal
    })
    return await response.json()
  }finally{clearTimeout(timeout)}
}
// me, join, login, logout, profile, ranking. A dead line reads like any other refusal.
export async function account(op,data){
  try{return await post('/api/account',{op,...data})}
  catch{return {error:unreachable,offline:true}}
}
// How many people are connected, for a visitor without an account.
export async function countPeople(){
  try{return (await post('/api/lobby',{op:'count'})).count??null}
  catch{return null}
}

// Copying a tab copies its sessionStorage too, and two pages with one id would
// push each other out forever. The id is stored only while the page is away:
// a reload finds it again, a copy starts with its own.
let tab=''
function claimTab(){
  try{
    tab=sessionStorage.getItem('tab')||tab
    sessionStorage.removeItem('tab')
  }catch{}
  tab||=Array.from(crypto.getRandomValues(new Uint8Array(12)),n=>n.toString(16).padStart(2,'0')).join('')
}
claimTab()

// Set by the build, see tools/vite-game.mjs.
const v=typeof __DMF_VERSION__==='undefined'?undefined:__DMF_VERSION__

// hello() gives what the server needs to know about a page it has not met.
// onSnapshot(data,first) gets the complete picture, first is true when the line
// has just been (re)opened. onLink(reason) reports down, full, replaced, login
// and version, when the page is older than the server.
export function createChannel({hello,onSnapshot,onLink}){
  const address=new URL('/duel',location.href)
  address.protocol=address.protocol==='https:'?'wss:':'ws:'
  // off: not wanted. down: trying. ws and http: the transport that is working.
  let line='off',socket=null,tries=0,redial,guard=0,next
  // seated: had the seat since it was opened. asked: time of the last request.
  let since=0,seen=0,seated=false,blocked=false,asked=0,turn=Promise.resolve(),generation=0
  const live=()=>line==='ws'||line==='http'
  // The server drops a page that is silent for 12 seconds. Whoever slept that
  // long has to start again. Date goes on while a device sleeps, other clocks
  // may not.
  const stale=()=>line==='http'&&Date.now()-asked>10000
  const relax=()=>{clearTimeout(guard);guard=0}

  // An in-flight reply belongs to the old connection. Commands queued behind
  // it must never be sent after another account signs in.
  function resetPolls(){
    generation++
    turn=Promise.resolve()
  }
  function hangUp(){
    clearTimeout(redial);clearTimeout(next);relax()
    resetPolls()
    const old=socket
    socket=null
    old?.close()
  }
  function again(ms=Math.min(8000,400*2**tries++)){
    clearTimeout(redial)
    redial=setTimeout(call,ms*(.75+Math.random()*.5))
  }
  // A line that held for a while deserves a quick new try. One that keeps
  // breaking right after its first answer backs off like a dead server.
  function lost(){
    hangUp()
    if(performance.now()-since>5000)tries=0
    line='down'
    onLink('down')
    again()
  }
  function refused(code){
    hangUp()
    if(['replaced','login','version'].includes(code)){
      line='off'
      return onLink(code)
    }
    line='down'
    onLink(code==='full'?'full':'down')
    again(code==='full'?5000:undefined)
  }
  function receive(data,via){
    if(data.error)return refused(data.code)
    const first=!live()
    line=via
    seated=true
    seen=performance.now()
    if(first)since=seen
    onSnapshot(data,first)
  }
  // Whoever dials takes the seat, even from another page of the same member.
  // That is right for the page somebody has just opened. One that comes back by
  // itself is not the one in use and asks first: a poll never takes a seat.
  function call(){
    if(!stale()&&!(seated&&line==='down'))return dial()
    // A request that hangs on the dead line must not hold this one up.
    resetPolls()
    poll('sync')
  }
  // While polling works, a new socket is tried next to it and takes over with
  // its first answer. Nothing is dropped if it cannot connect.
  function dial(){
    clearTimeout(redial);relax()
    const old=socket
    socket=null
    old?.close()
    let ws=null
    const fail=()=>{
      if(ws!==socket)return
      relax()
      socket=null
      ws?.close()
      if(line==='ws')return lost()
      blocked=true
      if(line==='http')again(60000)
      else poll('lobby')
    }
    try {socket=ws=new WebSocket(address)} catch {return fail()}
    guard=setTimeout(fail,4000)
    ws.onopen=()=>{if(ws===socket)ws.send(JSON.stringify({op:'lobby',tab,v,...hello()}))}
    ws.onclose=ws.onerror=fail
    ws.onmessage=e=>{
      if(ws!==socket)return
      let data
      try{data=JSON.parse(e.data)}catch{return fail()}
      clearTimeout(next);clearTimeout(redial);relax()
      blocked=false
      receive(data,'ws')
    }
  }
  // One request at a time. Parallel ones overtake each other, and then a
  // command arrives before the one it follows.
  async function poll(op,msg){
    clearTimeout(next)
    if(stale()){
      hangUp()
      line='down'
      onLink('down')
      // A browser may let a page in the background ask once a minute. That is
      // too rare to meet anybody. It comes back when somebody looks at it.
      if(document.hidden)return
    }
    let data,sent
    const current=generation
    const answer=turn.then(()=>{
      if(current!==generation||line==='off')throw new Error('closed')
      sent=asked=Date.now()
      return post('/api/lobby',{op,tab,v,...hello(),...msg})
    })
    turn=answer.catch(()=>{})
    try{
      data=await answer
      // It waited out a nap and tells how things were before.
      if(Date.now()-sent>10000)throw new Error('outdated')
    }catch{
      if(current!==generation)return
      if(line==='down'){
        onLink('down')
        again()
      }
      else if(line==='http')lost()
      return
    }
    if(current!==generation||line==='off'||line==='ws')return
    const first=line!=='http'
    receive(data,'http')
    if(line!=='http')return
    clearTimeout(next)
    next=setTimeout(poll,1000,'sync')
    // The seat is still there, or a socket has failed just now.
    if(first)op==='sync'?dial():again(30000)
  }
  // The server answers every message with a new picture. When none comes the
  // line is dead, although nobody may have told this page. The oldest message
  // without an answer counts, later ones must not extend the wait.
  function send(op,msg){
    if(line==='ws'){
      socket.send(JSON.stringify({op,...msg}))
      guard||=setTimeout(lost,4000)
    }
    else if(line==='http')poll(op,msg)
    return live()
  }
  const ask=()=>{if(line==='ws')send('sync')}
  setInterval(()=>{if(performance.now()-seen>10000)ask()},4000)
  function retry(){
    if(line==='off')return
    if(line==='ws'){
      // What came in before a phone fell asleep is still waiting here and
      // passes for the answer. So ask twice.
      ask()
      return setTimeout(ask,1000)
    }
    tries=0
    call()
  }
  const wake=()=>{if(!document.hidden)retry()}
  window.addEventListener('online',wake)
  window.addEventListener('visibilitychange',wake)
  window.addEventListener('pageshow',e=>{
    if(!e.persisted)return
    claimTab()
    seated=false
    wake()
  })
  window.addEventListener('pagehide',()=>{
    try{sessionStorage.setItem('tab',tab)}catch{}
    if(line==='off')return
    hangUp()
    line='down'
  })
  return {send,retry,
    open(){
      if(line!=='off')return
      line='down'
      tries=0
      seated=false
      dial()
    },
    close(){hangUp();line='off'},
    get live(){return live()},
    // Whether a socket is worth a try. False where the last one did not open.
    get ws(){return !blocked}}
}
