// JSON in and out. In production nginx forwards requests as HTTP/1.0 without
// keep-alive and with its own Host, so nothing here relies on either. A handler
// that fails costs one request or one socket, never the running matches.
import { STATUS_CODES } from 'node:http'
import { WebSocket } from 'ws'

const LIMIT=1024
const invalid='요청을 확인할 수 없습니다.'
const failed='서버에 문제가 생겼습니다. 잠시 뒤에 다시 시도해 주세요.'

export function allowed(req){
  // nginx normally replaces Host with the upstream address.
  const origin=req.headers.origin
  if(!origin)return true
  try {
    const u=new URL(origin)
    return ['http:','https:'].includes(u.protocol) &&
      (u.host===req.headers.host||u.host==='dmf.oscc.kr')
  } catch {return false}
}
// Every message is an object that names its operation.
export function parse(body){
  try {
    const data=JSON.parse(body)
    if(typeof data?.op==='string')return data
  } catch {}
  return null
}

// A string is taken as JSON that somebody has already serialised.
export function respond(res,data,status=200,headers={}){
  if(res.writableEnded||res.destroyed)return
  const text=typeof data==='string'?data:JSON.stringify(data)
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',
    'Content-Length':Buffer.byteLength(text),...headers})
  res.end(text)
}
// When a line ends without an answer, or while nginx is still sending, nginx
// takes the server for dead and turns everybody away for ten seconds. So a large
// request is refused when all of it is here, and a bare connection gets its no
// at once, but is read until the other side hangs up.
export function oversized(req,res){
  if(!(Number(req.headers['content-length'])>LIMIT))return false
  req.resume().on('end',()=>respond(res,{error:invalid},413))
  return true
}
export function refuse(socket,status){
  socket.setTimeout(5000,()=>socket.destroy())
  socket.on('error',()=>{}).resume()
  socket.end('HTTP/1.1 '+status+' '+STATUS_CODES[status]+'\r\nConnection: close\r\nContent-Length: 0\r\n\r\n')
}

export function receive(req,res,callback){
  if(req.method!=='POST'||!allowed(req)||req.headers['content-type']?.split(';')[0].trim()!=='application/json'){
    respond(res,{error:invalid},403)
    req.resume()
    return
  }
  // Decode once at the end. A Korean letter may be split between two chunks.
  const chunks=[]
  let size=0
  req.on('error',()=>res.destroy())
  req.on('data',chunk=>{
    if(res.writableEnded)return
    size+=chunk.length
    if(size>LIMIT){
      chunks.length=0
      return respond(res,{error:invalid},413)
    }
    chunks.push(chunk)
  })
  req.on('end',async()=>{
    if(res.writableEnded||res.destroyed)return
    const msg=parse(Buffer.concat(chunks))
    if(!msg)return respond(res,{error:invalid},400)
    try {await callback(msg)}
    catch(error){
      console.error(error)
      respond(res,{error:failed},500)
    }
  })
}
// The callback gets null for anything that is not a message. Closing a line can
// take a while, and what still arrives then is not for anybody.
export function listen(ws,callback){
  ws.on('message',(raw,binary)=>{
    if(ws.readyState!==WebSocket.OPEN)return
    try {callback(binary?null:parse(raw))}
    catch(error){
      console.error(error)
      ws.close(1011)
    }
  })
}
