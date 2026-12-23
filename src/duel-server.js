// Each seat is a server-side session. A WebSocket and HTTP updates can share
// that seat during a transport change without creating duplicate matches.
import { randomBytes } from 'node:crypto'
import { WebSocketServer, WebSocket } from 'ws'
import { createMatch, stepMatch } from './combat.js'
import { roster } from './roster.js'

const STEP=1000/60
const MAX_ROOMS=64
const TIMEOUT=12_000
const LIMIT=1024
const randomCode=n=>randomBytes(n).toString('base64url')
const validMask=x=>Number.isInteger(x)&&x>=0&&x<=2047
const expired='연결이 종료됐습니다. 방을 다시 만들어 주세요.'
const invalid='대전 요청을 확인할 수 없습니다.'

function allowed(req){
  // nginx normally replaces Host with the upstream address.
  const origin=req.headers.origin
  if(!origin)return true
  try {
    const u=new URL(origin)
    return ['http:','https:'].includes(u.protocol) &&
      (u.host===req.headers.host||u.host==='dmf.oscc.kr')
  } catch {return false}
}
function parse(body){
  try {
    const data=JSON.parse(body)
    if(data && typeof data==='object' && !Array.isArray(data))return data
  } catch {}
  return null
}

export function createDuelServer(){
  const rooms=new Map(), sessions=new Map()
  const sockets=new WebSocketServer({noServer:true,maxPayload:LIMIT,perMessageDeflate:false})

  function snapshot(player,stamp){
    const {room,seat}=player
    return {
      room:room.code, seat, status:room.status, state:room.state, revision:room.revision,
      masks:room.players.map(p=>p?.mask||0),
      rematch:room.players.map(p=>!!p?.rematch),
      stamp
    }
  }
  function push(p,stamp){
    const socket=p?.socket
    if(socket?.readyState===WebSocket.OPEN && socket.bufferedAmount<16_384){
      socket.send(JSON.stringify(snapshot(p,stamp)))
    }
  }
  function broadcast(room){
    for(const p of room.players)push(p)
  }
  function end(room){
    if(room.status==='left')return
    room.status='left'
    room.revision++
    room.closed=performance.now()
    broadcast(room)
  }
  function remove(room){
    rooms.delete(room.code)
    for(const p of room.players)if(p){
      sessions.delete(p.token)
      p.socket?.terminate()
    }
  }
  function leave(player){
    const {room}=player
    sessions.delete(player.token)
    player.socket?.close(1000)
    player.socket=null
    end(room)
    // Keep the final snapshot briefly so an HTTP peer sees the departure.
    if(!room.players.some(p=>p && sessions.has(p.token)))remove(room)
  }
  function start(room){
    for(const p of room.players){
      p.mask=p.taps=0
      p.rematch=false
    }
    room.state=createMatch(room.players[0].id,room.players[1].id)
    room.status='playing'
    room.revision++
    room.next=performance.now()+STEP
    broadcast(room)
  }

  function reserve({room:code,id},canUpgrade){
    if(!Number.isInteger(id)||id<1||id>roster.length||typeof code!=='string'||code.length>32)return {error:invalid}
    let room=rooms.get(code)
    if(code===''){
      if(rooms.size>=MAX_ROOMS)return {error:'대전 방이 가득 찼습니다. 잠시 후 다시 시도해 주세요.'}
      room={code:randomCode(12),players:[null,null],status:'waiting',state:null,revision:0,created:performance.now()}
      rooms.set(room.code,room)
    } else {
      if(!room||room.status==='left')return {error:'초대가 만료되었거나 존재하지 않는 방입니다.'}
      if(room.status!=='waiting')return {error:'이미 두 명이 참가한 방입니다.'}
    }
    const seat=code?1:0
    const p={
      id,room,seat,token:randomCode(24),mask:0,taps:0,seq:0,rematch:false,
      socket:null,last:performance.now(),since:performance.now(),count:0
    }
    room.players[seat]=p
    sessions.set(p.token,p)
    if(seat===1)start(room)
    return {...snapshot(p),token:p.token,canUpgrade}
  }

  function command(player,msg){
    if(!player)return expired
    if(msg.op!=='update'||!Number.isSafeInteger(msg.seq)||msg.seq<1||
       !validMask(msg.mask)||!validMask(msg.taps)||!Number.isFinite(msg.stamp))return invalid
    const now=performance.now()
    if(now-player.since>=1000){player.since=now;player.count=0}
    if(++player.count>180)return invalid
    const {room}=player
    if(msg.seq<=player.seq||room.status==='left')return
    player.last=now
    player.seq=msg.seq
    if(room.status!=='playing')return
    if(room.state.phase==='over'){
      if(msg.rematch===true&&!player.rematch){
        player.rematch=true
        room.revision++
        if(room.players.every(p=>p.rematch))start(room)
        else broadcast(room)
      }
      return
    }
    // Preserve a key-down and key-up that both arrive before the next tick.
    player.taps|=msg.taps|(msg.mask&~player.mask)
    player.mask=msg.mask
    room.revision++
  }

  let sweepAt=0
  const update=()=>{
    const now=performance.now()
    const sweep=now>=sweepAt
    if(sweep)sweepAt=now+500
    for(const room of rooms.values()){
      if(sweep){
        if(room.status==='left'){
          if(now-room.closed>TIMEOUT)remove(room)
          continue
        }
        const lifetime=room.status==='waiting'?600_000:3_600_000
        if(now-room.created>lifetime){end(room);continue}
        for(const p of room.players)if(p){
          if(now-p.last>TIMEOUT){leave(p);break}
          if(now-p.last>2500)p.mask=p.taps=0
        }
      }
      if(room.status!=='playing'||room.state.phase==='over'||now<room.next)continue
      // A steady 60 Hz simulation independent of send cadence and display FPS.
      // Cap recovery so a slow host cannot accumulate an endless catch-up loop.
      const oldPhase=room.state.phase
      let send=false, steps=0
      while(now>=room.next && steps++<6 && room.state.phase!=='over'){
        const masks=room.players.map(p=>p.mask|p.taps)
        for(const p of room.players)p.taps=0
        stepMatch(room.state,masks)
        room.next+=STEP
        room.revision++
        if(room.state.tick%3===0)send=true
      }
      if(now>=room.next)room.next=now+STEP
      if(send||room.state.phase!==oldPhase)broadcast(room)
    }
  }
  let timer=null
  const attached=new Set()
  function attach(server){
    if(attached.has(server))return
    attached.add(server)
    if(!timer)timer=setInterval(update,8).unref()
    server.on('upgrade',(req,socket,head)=>{
      // Vite also uses the HTTP server for its hot-reload WebSocket.
      if(req.url!=='/duel'&&server.listenerCount('upgrade')>1)return
      if(req.url!=='/duel'||!allowed(req)||sockets.clients.size>=MAX_ROOMS*2+16){
        socket.destroy()
        return
      }
      sockets.handleUpgrade(req,socket,head,ws=>{
        let player=null
        const authTimer=setTimeout(()=>ws.terminate(),3500)
        ws.on('error',()=>ws.terminate())
        ws.on('close',()=>{
          clearTimeout(authTimer)
          if(player?.socket===ws)player.socket=null
        })
        ws.on('message',(raw,binary)=>{
          const msg=!binary&&parse(raw)
          if(!msg)return ws.close(1008)
          if(!player){
            const p=msg.op==='auth'&&sessions.get(msg.token)
            if(!p||p.socket)return ws.close(1008)
            clearTimeout(authTimer)
            player=p
            p.socket=ws
            p.last=performance.now()
            push(p,msg.stamp)
            return
          }
          if(msg.op==='leave')return leave(player)
          const error=command(player,msg)
          if(error)return ws.close(1008)
          if(msg.ping)push(player,msg.stamp)
        })
      })
    })
    server.once('close',()=>{
      attached.delete(server)
      if(!attached.size){
        clearInterval(timer)
        timer=null
        for(const room of rooms.values())remove(room)
      }
    })
  }
  function handle(req,res){
    if(req.url!=='/api/duel')return false
    const respond=(data,status=200)=>{
      if(res.writableEnded||res.destroyed)return
      const text=JSON.stringify(data)
      res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Content-Length':Buffer.byteLength(text)})
      res.end(text)
    }
    if(req.method!=='POST'||!allowed(req)||req.headers['content-type']?.split(';')[0]!=='application/json'){
      respond({error:invalid},403)
      req.resume()
      return true
    }
    let body=''
    req.on('error',()=>res.destroy())
    req.on('data',chunk=>{
      if(res.writableEnded)return
      if(Buffer.byteLength(body)+chunk.length>LIMIT)return respond({error:invalid},413)
      body+=chunk
    })
    req.on('end',()=>{
      if(res.writableEnded||res.destroyed)return
      const msg=parse(body)
      if(!msg)return respond({error:invalid},400)
      if(msg.op==='reserve'){
        // nginx with its default HTTP/1.0 upstream cannot forward an Upgrade.
        return respond(reserve(msg,req.httpVersion!=='1.0'))
      }
      const p=sessions.get(msg.token)
      if(msg.op==='leave'){
        if(p)leave(p)
        return respond({ok:true})
      }
      const error=command(p,msg)
      respond(error?{error}:snapshot(p,msg.stamp))
    })
    return true
  }
  return {handle,attach}
}
