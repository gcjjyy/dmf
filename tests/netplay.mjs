// Integration test against an ephemeral loopback server. Node 22 supplies
// the browser-compatible WebSocket, URL, fetch and EventTarget interfaces.
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { setTimeout as sleep } from 'node:timers/promises'
import { createDuelServer } from '../src/duel-server.js'
import { connect } from '../src/netplay.js'
import { bits } from '../src/combat.js'

const duel=createDuelServer()
const server=createServer((req,res)=>{if(!duel.handle(req,res))res.writeHead(404).end()})
duel.attach(server)
server.listen(0,'127.0.0.1')
await once(server,'listening')
globalThis.location=new URL('http://127.0.0.1:'+server.address().port+'/')
globalThis.window=new EventTarget()
const Socket=globalThis.WebSocket
let activeSocket
const errors=[]
const clients=[]
function open(id,room=''){
  const player={history:[]}
  player.controls=connect({
    id,room,
    onUpdate(data){player.current=data;player.history.push(data)},
    onError(message){errors.push(message)}
  })
  clients.push(player)
  return player
}
async function waitFor(fn,label,timeout=4000){
  const until=Date.now()+timeout
  while(!fn()){
    assert.deepEqual(errors,[])
    assert.ok(Date.now()<until,'timeout waiting for '+label)
    await sleep(15)
  }
}
const post=(msg,origin=location.origin)=>fetch(new URL('/api/duel',location),{
  method:'POST',headers:{'content-type':'application/json',origin},body:JSON.stringify(msg)
})
try {
  const reserve={op:'reserve',room:'',id:1}
  assert.equal((await post(reserve,'http://not-an-invite.invalid')).status,403)
  assert.ok((await (await post({...reserve,id:13})).json()).error)
  assert.ok((await (await post({...reserve,room:'expired'})).json()).error)
  assert.ok((await (await post({op:'update',token:'bad'})).json()).error)
  assert.equal((await post({msg:'x'.repeat(2048)})).status,413)
  globalThis.WebSocket=class extends Socket {
    constructor(...args){super(...args);activeSocket=this}
  }
  const a=open(4)
  await waitFor(()=>a.current?.transport==='ws','WebSocket upgrade')
  const code=a.current.room
  assert.match(code,/^[0-9A-Za-z_-]{16}$/)
  assert.equal(a.current.seat,0)
  assert.equal(a.current.status,'waiting')
  globalThis.WebSocket=undefined
  const b=open(10,code)
  await waitFor(()=>a.current?.state&&b.current?.state,'room start')
  assert.equal(b.current.seat,1)
  assert.equal(b.current.transport,'http')
  assert.deepEqual(a.current.state.fighters.map(f=>f.id),[4,10])
  assert.ok((await (await post({...reserve,room:code})).json()).error)
  a.controls.input(1024)
  b.controls.input(2047)
  await waitFor(()=>a.current.masks[1]===2047&&b.current.masks[0]===1024,'shared input masks')
  a.controls.input(0)
  b.controls.input(0)
  await waitFor(()=>b.current.state.phase==='fight','intro')
  a.controls.input(bits.jab)
  a.controls.input(0)
  b.controls.input(bits.front)
  b.controls.input(0)
  await waitFor(()=>a.history.some(m=>m.state?.fighters[0].move==='jab')&&
    b.history.some(m=>m.state?.fighters[1].move==='front'),'short taps')
  const tick=a.current.state.tick
  activeSocket.close()
  await waitFor(()=>a.current.transport==='http'&&a.current.state.tick>tick,'transport recovery')
  assert.equal(a.current.room,code)
  assert.equal(a.current.seat,0)
  console.log('Mixed WS + HTTP match, both seats, short taps, 11-bit input masks and reconnect OK')

  if(process.argv.includes('--full')){
    await waitFor(()=>{
      const state=a.current.state
      const [x,y]=state.fighters
      a.controls.input(state.phase!=='fight'?0:y.x-x.x>1.03?bits.right:bits.cross)
      return state.phase==='over'&&b.current.state.phase==='over'
    },'match ended',60000)
    assert.equal(a.current.state.winner,0)
    a.controls.rematch()
    await waitFor(()=>b.current.rematch[0],'first vote')
    assert.equal(b.current.state.phase,'over')
    b.controls.rematch()
    await waitFor(()=>a.current.state.phase==='intro'&&b.current.state.phase==='intro','rematch')
    assert.deepEqual(a.current.rematch,[false,false])
    assert.equal(a.current.state.round,1)
    console.log('Full match, winner and two-party rematch OK')
  }
  b.controls.close()
  await waitFor(()=>a.current.status==='left','opponent left')
  assert.ok((await (await post({...reserve,room:code})).json()).error)
  assert.deepEqual(errors,[])
  console.log('Leave and cleanup OK')
} finally {
  for(const player of clients)player.controls.close()
  globalThis.WebSocket=Socket
  await sleep(30)
  server.close()
}
