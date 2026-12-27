// src/session.js between a page and the server: who has the seat in the lobby
// when lines break, when pages fall asleep and when there are two of them. The
// server is the real one. Every page runs the module in a small browser of its
// own, whose network, timers and clock this test holds in its hands.
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { setTimeout as sleep } from 'node:timers/promises'
import { WebSocket as RawSocket } from 'ws'
import { createGameServer } from '../src/game-server.js'

const source=readFileSync(new URL('../src/session.js',import.meta.url),'utf8').replace(/^export /gm,'')
// Time that passes for the server and for a sleeping page, but not for the test.
let skipped=0
// The WS and polling clients test seat ownership concurrently. Keep them
// queued even if a slow runner gives the matchmaker time to pair them.
const game=createGameServer({database:':memory:',timing:{gather:Infinity},
  cost:{N:1024,r:8,p:1},clock:()=>performance.now()+skipped})
const server=createServer((req,res)=>game.handle(req,res)||res.writeHead(404).end())
game.attach(server)
server.listen(0,'127.0.0.1')
await once(server,'listening')
const base='http://127.0.0.1:'+server.address().port

async function until(check,what,ms=9000){
  for(const end=performance.now()+ms;!check();await sleep(5))assert.ok(performance.now()<end,'Timed out: '+what)
}
let members=0
async function join(){
  const response=await fetch(base+'/api/account',{method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({op:'join',name:'member'+ ++members,password:'long-enough'})})
  return response.headers.get('set-cookie').split(';',1)[0]
}

function open(cookie,{sockets=true}={}){
  const events=new EventTarget(),document={hidden:false},cleared=new Set(),wires=new Set()
  let plugged=true,hangs=false,held=null,delay=null
  // While the page sleeps nothing reaches it. All of it is there when it wakes.
  const arrive=news=>held?held.push(news):news()
  const later=start=>(work,ms,...args)=>{
    const id=start(()=>arrive(()=>{if(!cleared.has(id))work(...args)}),ms).unref()
    return id
  }
  class Socket{
    constructor(address){
      if(sockets==='blocked')throw new Error('WebSockets blocked by browser')
      this.raw=new RawSocket(plugged&&sockets?address:'ws://127.0.0.1:1',{headers:{cookie}})
      this.raw.on('error',()=>{})
      for(const type of ['open','message','close'])
        this.raw.on(type,data=>arrive(()=>this['on'+type]?.({data:String(data)})))
      wires.add(this.raw)
    }
    send(text){this.raw.send(text)}
    close(){this.raw.close()}
  }
  const page={links:[],shots:[],asked:[],
    get last(){return page.shots.at(-1)},
    get link(){return page.links.at(-1)},
    get wired(){return [...wires].some(raw=>raw.readyState===1)},
    live:()=>until(()=>page.last,'first picture'),
    holdAnswer(){return new Promise(resolve=>{delay=resolve})},
    // Most dead lines refuse at once. Some swallow a request without a word.
    unplug(silent=false){
      plugged=false
      hangs=silent
      for(const raw of wires)raw.terminate()
    },
    plug(){
      plugged=true
      page.tell('online')
    },
    tell(type,more){events.dispatchEvent(Object.assign(new Event(type),more))},
    show(on){
      document.hidden=!on
      page.tell('visibilitychange')
    },
    // As a phone does it with a page that is not on the screen, or a laptop
    // with its lid closed. Some clocks stand still meanwhile, Date does not.
    async nap(ms){
      held=[]
      await sleep(60)
      skipped+=ms
      await sleep(60)
      const news=held
      held=null
      for(const work of news)work()
    }
  }
  const request=async(path,options)=>{
    page.asked.push(JSON.parse(options.body).op)
    if(!plugged&&hangs)await new Promise((_,fail)=>options.signal.addEventListener('abort',fail))
    if(!plugged)throw new TypeError('no network')
    const response=await fetch(base+path,{...options,headers:{...options.headers,cookie}}),text=await response.text()
    if(delay){
      const pause=delay
      delay=null
      await new Promise(pause)
    }
    await new Promise(arrive)
    return {json:async()=>JSON.parse(text)}
  }
  const start=skipped
  const {createChannel}=new Function('window','document','location','sessionStorage','fetch','WebSocket',
    'Date','setTimeout','clearTimeout','setInterval',source+';return {createChannel}')(
    {addEventListener:(type,work)=>events.addEventListener(type,work)},document,{href:base+'/'},undefined,request,Socket,
    {now:()=>Date.now()+skipped-start},later(setTimeout),id=>{cleared.add(id);clearTimeout(id)},later(setInterval))
  page.channel=createChannel({hello:()=>({fighter:1}),
    onSnapshot:(data,first)=>page.shots.push({...data,first}),onLink:reason=>page.links.push(reason)})
  page.channel.open()
  return page
}

// Two pages of one member. The one whose line comes back by itself is not the
// one in use, wherever that is, and has to ask before it takes the seat.
async function seat(options){
  const cookie=await join(),old=open(cookie,options)
  await old.live()
  old.unplug()
  await until(()=>old.link==='down','the old page notices')
  const used=open(cookie,options)
  await used.live()
  used.channel.send('start')
  await until(()=>used.last.state==='waiting','the search starts')
  old.plug()
  await until(()=>old.link!=='down','the old page hears from the server')
  assert.equal(old.link,'replaced')
  await sleep(1200)
  assert.deepEqual([used.links,used.last.state,old.channel.live],[[],'waiting',false])
  // Asked for, it takes over, and the search with it.
  const {length}=old.shots
  old.channel.open()
  await until(()=>old.shots.length>length,'the old page is back')
  await until(()=>used.link==='replaced','the other page goes')
  assert.equal(old.last.state,'waiting')
  // So does a page that comes back with the button of the browser.
  old.tell('pagehide')
  used.channel.open()
  await until(()=>used.channel.live,'the other page is back')
  old.tell('pageshow',{persisted:true})
  await until(()=>used.links.length===2,'the page in front has the seat')
  assert.deepEqual([used.link,old.links],['replaced',['down','replaced']])
  for(const page of [old,used])page.channel.close()
}

// A line that breaks for a moment. Afterwards the socket does the work again,
// with nobody polling next to it. A match that begins with the first news must
// not be told to do without.
async function comeback(){
  const page=open(await join())
  await page.live()
  page.unplug(true)
  const {length:before}=page.asked
  await until(()=>page.asked.length>before,'the page tries again')
  page.plug()
  // Not only when the request that hangs has given up.
  await until(()=>page.channel.live,'the page is back',4000)
  assert.ok(page.channel.ws)
  await until(()=>page.wired,'the socket is back')
  await sleep(200)
  const {length}=page.asked
  await sleep(1300)
  assert.equal(page.asked.length,length)
  assert.deepEqual([page.links,page.shots.filter(shot=>shot.first).length],[['down'],2])
  page.channel.close()
}

// Without sockets the server forgets whoever was silent for 12 seconds, and the
// next request finds a new and idle entry. The page has to be told.
async function asleep(){
  const page=open(await join(),{sockets:false})
  await page.live()
  assert.ok(!page.channel.ws)
  const wait=async()=>{
    page.channel.send('start')
    await until(()=>page.last.state==='waiting','the search starts')
  }
  await wait()
  const fresh=()=>page.shots.filter(shot=>shot.first)
  await page.nap(13_500)
  await until(()=>page.last.state==='idle','the new entry')
  assert.deepEqual([page.links,fresh().map(shot=>shot.state)],[['down'],['idle','idle']])
  // An answer from before the nap is still in the air and says nothing about now.
  await wait()
  const {length}=page.asked
  await until(()=>page.asked.length>length,'the next request')
  await page.nap(13_500)
  page.tell('online')
  await until(()=>page.last.state==='idle','the new entry')
  assert.deepEqual(fresh().map(shot=>shot.state),['idle','idle','idle'])
  // Nobody has to know about a short one.
  await wait()
  const before=page.links.length
  await page.nap(5000)
  await sleep(1200)
  assert.deepEqual([page.last.state,page.links.length],['waiting',before])
  page.channel.close()
}

// In the background a browser may let a page ask once a minute. Each time it
// would come in, look for an opponent and be gone when one is found.
async function hidden(){
  const page=open(await join(),{sockets:false})
  await page.live()
  page.show(false)
  await sleep(1200)
  assert.deepEqual(page.links,[])
  await page.nap(60_000)
  const {length}=page.asked
  await sleep(1200)
  assert.deepEqual([page.asked.length,page.link,game.lobby.size],[length,'down',0])
  page.show(true)
  await until(()=>page.last.first&&page.channel.live,'the page is back')
  assert.equal(game.lobby.size,1)
  page.channel.close()
}

// Asked to connect without a network, the page must not wait in silence.
async function offline(){
  const page=open(await join())
  await page.live()
  page.channel.close()
  page.unplug()
  page.channel.open()
  await until(()=>page.link==='down','the page learns that there is no line')
  page.channel.close()
}

// Some browsers throw before there is a socket to report the error.
async function blocked(){
  const page=open(await join(),{sockets:'blocked'})
  await page.live()
  assert.deepEqual([page.channel.ws,page.asked],[false,['lobby']])
  page.channel.send('start')
  await until(()=>page.last.state==='waiting','polling after a blocked socket')
  page.channel.close()
}

// A delayed poll cannot cross a sign-out and a new sign-in. A command still
// waiting behind it must not run with the new cookie either.
async function staleAnswer(){
  const page=open(await join(),{sockets:false})
  await page.live()
  const next=page.holdAnswer()
  page.channel.send('start')
  page.channel.send('stop')
  const resume=await next
  page.channel.close()
  page.channel.open()
  await until(()=>page.channel.live,'a new channel without the old answer',2000)
  const count=page.shots.length
  resume()
  await sleep(100)
  assert.deepEqual([page.shots.length,page.asked.includes('stop')],[count,false])
  page.channel.close()
}

try{
  await Promise.all([blocked(),staleAnswer()])
  await Promise.all([seat(),seat({sockets:false}),comeback(),offline()])
  // These move the clock of everybody.
  await asleep()
  await hidden()
  console.log('Lobby channel: one seat for two pages, broken lines, naps and background pages OK')
}finally{
  server.close()
  server.closeAllConnections()
  game.close()
}
