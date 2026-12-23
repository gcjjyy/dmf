// Accounts, lobby and matches behind one set of routes, one socket address and
// one clock. server.mjs and the development server both use this.
import { WebSocketServer } from 'ws'
import { createAccounts } from './accounts.js'
import { createDuelServer } from './duel-server.js'
import { allowed, parse, refuse } from './http.js'
import { createLobbyServer } from './lobby-server.js'
import { openStore } from './store.js'

// More frames than this in one second come from no page of ours.
const FRAMES=300

// timing overrides the defaults in lobby-server.js and duel-server.js, and here
// hello, the time for a first message, and sweep, the pause between two pings.
// With begin, clock and cost (the scrypt parameters) a test skips most of a
// match, of a wait and of a hash. version names the rules this server plays by,
// the lobby turns pages away that were built with others. places is how many
// sockets can be open. A full lobby and all its matches need fewer.
export function createGameServer({database,version,timing={},begin,cost,places=512,clock=()=>performance.now()}={}){
  const {hello=3500,sweep=15_000}=timing
  const store=openStore(database)
  const duel=createDuelServer({timing,begin,clock,onResult(match){
    const totals=store.record(match)
    lobby.score(totals)
    return totals
  }})
  const accounts=createAccounts(store,{cost,onLogout:(user,session)=>lobby.drop(user,session)})
  const lobby=createLobbyServer({store,duel,version,timing,clock,identify:accounts.identify})
  // Asked for a subprotocol, ws repeats its name in the answer. nginx takes a
  // server that sends it 4 kB of headers for a broken one.
  const sockets=new WebSocketServer({noServer:true,maxPayload:1024,perMessageDeflate:false,handleProtocols:()=>false})
  const attached=new Set(),unanswered=new WeakSet(),greeted=new WeakSet()
  let timer=null,sweepAt=0,closed=false

  function tick(){
    const now=clock()
    duel.update(now)
    lobby.update(now)
    if(now<sweepAt)return
    sweepAt=now+sweep
    for(const ws of sockets.clients){
      if(unanswered.has(ws)){ws.terminate();continue}
      unanswered.add(ws)
      if(ws.readyState===ws.OPEN)ws.ping()
    }
  }
  // Places are for those who use them. When all are taken, the oldest line that
  // has not said who it is or that is being closed makes room for the next one.
  function vacate(){
    if(sockets.clients.size<places)return true
    for(const ws of sockets.clients)if(ws.readyState!==ws.OPEN||!greeted.has(ws)){
      ws.terminate()
      return sockets.clients.delete(ws)
    }
    return false
  }
  function welcome(ws,req){
    const deadline=setTimeout(()=>ws.terminate(),hello)
    // Any frame takes time away from the matches, also an empty one, a ping, or
    // one on a line that is being closed.
    let since=0,frames=0
    for(const kind of ['message','ping','pong'])ws.on(kind,()=>{
      const now=clock()
      if(now-since>=1000){since=now;frames=0}
      if(++frames>FRAMES)ws.terminate()
    })
    ws.on('error',()=>ws.terminate())
    ws.on('close',()=>clearTimeout(deadline))
    ws.on('pong',()=>unanswered.delete(ws))
    ws.once('message',(raw,binary)=>{
      clearTimeout(deadline)
      greeted.add(ws)
      const msg=!binary&&parse(raw)
      try {
        if(msg?.op==='auth')duel.greet(ws,msg)
        else if(msg?.op==='lobby')lobby.greet(ws,msg,accounts.identify(req))
        else ws.close(1008)
      } catch(error) {
        console.error(error)
        ws.close(1011)
      }
    })
  }
  function attach(server){
    if(closed||attached.has(server))return
    attached.add(server)
    timer??=setInterval(tick,8).unref()
    server.on('upgrade',(req,socket,head)=>{
      // Vite also uses the HTTP server for its hot-reload WebSocket.
      if(req.url!=='/duel'&&server.listenerCount('upgrade')>1)return
      const {'content-length':length,'transfer-encoding':encoding}=req.headers
      const status=req.url!=='/duel'?404:!allowed(req)?403:Number(length)||encoding?400:closed||!vacate()?503:0
      if(status)refuse(socket,status)
      else sockets.handleUpgrade(req,socket,head,ws=>welcome(ws,req))
    })
    server.once('close',()=>{
      attached.delete(server)
      if(!attached.size)close()
    })
  }
  function handle(req,res){
    return accounts.handle(req,res)||lobby.handle(req,res)||duel.handle(req,res)
  }
  function close(){
    if(closed)return
    closed=true
    clearInterval(timer)
    duel.stop()
    for(const ws of sockets.clients)ws.terminate()
    store.close()
  }
  return {handle,attach,close,store,duel,lobby}
}
