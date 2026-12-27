// Names, passwords, sign-ins and records. The rules run against a database in
// memory with a cheap hash and a clock that can be moved. Then server.mjs itself
// runs twice on one database file, as before and after a restart.
import assert from 'node:assert/strict'
import { execFile, spawn } from 'node:child_process'
import { once } from 'node:events'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { connect } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { setTimeout as sleep } from 'node:timers/promises'
import { promisify } from 'node:util'
import { WebSocket } from 'ws'
import { createAccounts, opens, seal } from '../src/accounts.js'
import { openStore } from '../src/store.js'
import { version } from '../tools/version.mjs'

const cheap={N:1024,r:8,p:1},DAY=86_400_000,site='http://dmf.oscc.kr'
const cookieOf=header=>header?.split(';')[0]
async function post(base,path,msg,{cookie='',origin=site,type='application/json'}={}){
  const response=await fetch(new URL(path,base),{method:'POST',headers:{'content-type':type,origin,cookie},
    body:typeof msg==='string'?msg:JSON.stringify(msg)})
  // The sign-in, and the mark of a browser that has signed in before.
  const [set=null,known]=response.headers.getSetCookie()
  return {status:response.status,set,known,cookie:cookieOf(set),mark:cookieOf(known),...await response.json()}
}
async function until(test,label,timeout=25_000){
  const end=Date.now()+timeout
  for(;;){
    const value=await test()
    if(value)return value
    assert.ok(Date.now()<end,'timeout waiting for '+label)
    await sleep(10)
  }
}

// One service of its own per group of rules, so that none uses up what another
// one counts.
async function service(options){
  const store=openStore(':memory:'),ended=[],s={shift:0,received:0,ended,store}
  const accounts=createAccounts(store,{cost:cheap,clock:()=>Date.now()+s.shift,onLogout:(...args)=>ended.push(args),...options})
  const server=createServer((req,res)=>{
    if(!accounts.handle(req,res))return res.writeHead(404).end()
    req.on('end',()=>s.received++)
  })
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const {port}=server.address(),base='http://127.0.0.1:'+port
  return Object.assign(s,{port,
    call:(op,msg,options)=>post(base,'/api/account',{op,...msg},options),
    raw:(msg,options)=>post(base,'/api/account',msg,options),
    join:(name,password='secret-'+name,options)=>post(base,'/api/account',{op:'join',name,password},options),
    login:(name,password='secret-'+name,options)=>post(base,'/api/account',{op:'login',name,password},options),
    stop(){server.close();server.closeAllConnections();store.close()}
  })
}

const rules={
  async names(s){
    const wrong='아이디는 한글, 영문, 숫자, 밑줄(_), 붙임표(-)로 2~12자를 입력해 주세요.'
    for(const name of ['a','가','a'.repeat(13),'a b','<b>x</b>','ㅋㅋ','하늘\u200b','🙂🙂','',7,null,undefined,['하늘']]){
      assert.equal((await s.join(name,'long enough')).error,wrong,String(name))
    }
    for(const name of ['cpu','DMF','Admin','관리자','운영자'])assert.equal((await s.join(name)).error,'쓸 수 없는 아이디입니다.')
    const {user,cookie}=await s.join('Bob')
    assert.deepEqual(user,{id:user.id,name:'Bob',wins:0,losses:0})
    assert.ok(Number.isSafeInteger(user.id)&&cookie)
    assert.deepEqual((await s.join('  a_b-9  ')).user.name,'a_b-9')
    assert.equal((await s.join('a'.repeat(12))).user.name.length,12)
    // Phones may send the letters of a syllable one by one.
    assert.equal((await s.join('하늘'.normalize('NFD'))).user.name,'하늘')
    for(const name of ['BOB','bob ','하늘'])assert.equal((await s.join(name)).error,'이미 쓰고 있는 아이디입니다.')
    assert.equal((await s.login(' bOB'.normalize('NFD'),'secret-Bob')).user.id,user.id)
    const race=await Promise.all(Array.from({length:6},(_,i)=>s.join(i%2?'Race':'race','long enough')))
    assert.deepEqual(race.map(r=>r.user?'in':r.error).sort(),['in',...Array(5).fill('이미 쓰고 있는 아이디입니다.')].sort())
  },
  async passwords(s){
    assert.equal((await s.join('Anna','7 signs')).error,'비밀번호는 8자 이상으로 정해 주세요.')
    for(const password of [12345678,null,['long enough']])assert.match((await s.join('Anna',password)).error,/8자 이상/)
    assert.match((await s.call('join',{name:'Anna'})).error,/8자 이상/)
    assert.match((await s.join('Anna','x'.repeat(101))).error,/100자/)
    assert.match((await s.join('Anna1234','ANNA1234')).error,/아이디와 다르게/)
    const {user}=await s.join('Anna','여덟글자비밀번호')
    assert.equal((await s.login('Anna','여덟글자비밀번호'.normalize('NFD'))).user.id,user.id)
    for(const [name,password] of [['Anna','여덟글자비밀번회'],['Nobody','여덟글자비밀번호'],['Anna',''],['Anna',7],['<b>','12345678'],[null,null]]){
      assert.deepEqual((await s.login(name,password)).error,'아이디나 비밀번호가 맞지 않습니다.')
    }
    // What a stolen database would show.
    const sealed=await seal('여덟글자비밀번호')
    assert.match(sealed,/^scrypt:32768:8:3:[\w-]{22}:[\w-]{43}$/)
    assert.deepEqual([await opens('여덟글자비밀번호',sealed),await opens('여덟글자비밀번회',sealed)],[true,false])
    assert.notEqual(await seal('same',cheap),await seal('same',cheap))
  },
  async cookies(s){
    const first=await s.join('Cora')
    assert.match(first.set,/^dmf=[\w-]{43}; HttpOnly; SameSite=Lax; Path=\/; Max-Age=2592000$/)
    assert.match(first.known,/^dmf_known=[\w-]{43}; HttpOnly; SameSite=Lax; Path=\/; Max-Age=31536000$/)
    const second=await s.login('Cora',undefined,{origin:'https://dmf.oscc.kr'})
    assert.match(second.set,/; Max-Age=2592000; Secure$/)
    assert.match(second.known,/; Max-Age=31536000; Secure$/)
    assert.notEqual(first.cookie,second.cookie)
    const me=cookie=>s.call('me',{},{cookie})
    for(const {cookie} of [first,second])assert.deepEqual([(await me('a=1; '+cookie+'; b=2')).user.name,(await me(cookie)).set],['Cora',null])
    for(const cookie of ['','dmf=','dmf=x','dmf='+'a'.repeat(43),'xdmf='+first.cookie.slice(4),first.cookie+'x'])assert.equal((await me(cookie)).user,null)
    // A sign-in that is used lives on, one that is not ends after thirty days.
    s.shift+=1.5*DAY
    const renewed=await me(first.cookie)
    assert.deepEqual([renewed.cookie,(await me(first.cookie)).set],[first.cookie,null])
    s.shift+=29*DAY
    assert.deepEqual([(await me(first.cookie)).user?.name,(await me(second.cookie)).user],['Cora',null])
    s.shift+=31*DAY
    assert.equal((await me(first.cookie)).user,null)
  },
  // Browsers that are thrown away never sign out. What they leave behind goes
  // with the next sign-in, and one person keeps the newest twenty.
  async devices(s){
    const {user:{id}}=await s.join('Ella')
    s.store.addSession('old',id,1000,0)
    assert.equal(s.store.session('old',500).user.name,'Ella')
    s.store.addSession('new',id,5000,2000)
    assert.deepEqual([s.store.session('old',500),s.store.session('new',2000).expires],[null,5000])
    const {cookie}=await s.login('Ella')
    for(let i=0;i<20;i++){s.shift+=1000;await s.login('Ella')}
    assert.equal((await s.call('me',{},{cookie})).user,null)
  },
  async simultaneous(s){
    const {user:{id}}=await s.join('Eden')
    // A new session must survive even when its expiry ties an older one.
    for(let i=20;i>=0;i--)s.store.addSession('tie'+String(i).padStart(2,'0'),id,5000,0)
    assert.equal(s.store.session('tie00',1)?.user.id,id)
  },
  async resetDuringLogin(s){
    const first=await s.join('Rose'),other=await s.join('Iris')
    const changed=await seal('replacement',cheap)
    // The operator resets the password after the login reads it but before
    // its asynchronous verification finishes.
    const read=s.store.account
    s.store.account=key=>{
      s.store.account=read
      const found=read(key)
      queueMicrotask(()=>s.store.setPassword(first.user.id,changed))
      return found
    }
    const late=await s.login('Rose',undefined,other)
    assert.equal(late.set,null)
    assert.match(late.error,/맞지 않습니다/)
    assert.equal((await s.call('me',{},first)).user,null)
    assert.equal((await s.call('me',{},other)).user.id,other.user.id)
    assert.equal((await s.login('Rose','replacement')).user.id,first.user.id)
  },
  async signingOut(s){
    const [dora,emil]=await Promise.all([s.join('Dora'),s.join('Emil')]),other=await s.login('Dora')
    const out=await s.call('logout',{},dora)
    assert.deepEqual([out.user,out.set],[null,'dmf=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0'])
    assert.equal((await s.call('me',{},dora)).user,null)
    assert.equal((await s.call('me',{},other)).user.name,'Dora')
    const [[id,session]]=s.ended.splice(0)
    assert.equal(id,dora.user.id)
    // Only a hash of the token is ever stored or passed on.
    assert.ok(/^[\w-]{43}$/.test(session)&&!dora.cookie.includes(session))
    assert.equal((await s.call('logout',{},dora)).user,null)
    assert.equal(s.ended.length,0)
    // Signing in again on top keeps the sign-in before, perhaps a match depends
    // on it. A different name ends it.
    await s.login('Dora',undefined,other)
    assert.equal((await s.call('me',{},other)).user.name,'Dora')
    await s.login('Emil',undefined,other)
    assert.equal((await s.call('me',{},other)).user,null)
    assert.deepEqual(s.ended.splice(0).map(([id])=>id),[dora.user.id])
    await s.login('Dora','wrong password',emil)
    assert.equal((await s.call('me',{},emil)).user.name,'Emil')
  },
  async guessing(s){
    await Promise.all(['Fred','Gina'].map(name=>s.join(name)))
    const wait=async(name='Fred',password)=>Number(/^로그인 시도가 많습니다\. (\d+)초 뒤에 다시 시도해 주세요\.$/
      .exec((await s.login(name,password)).error)?.[1]??NaN)
    // At once or one by one, there are five guesses.
    const burst=await Promise.all(Array.from({length:8},(_,i)=>s.login('fred','guess number '+i)))
    const guesses=burst.filter(({error})=>/맞지 않습니다/.test(error)).length
    assert.ok(guesses<=5,guesses+' guesses at once')
    for(let n=guesses;n<5;n++)assert.match((await s.login('Fred','one more')).error,/맞지 않습니다/)
    // Then even the right password has to wait, for longer after every miss.
    for(const seconds of [30,60,120,240,480,900,900]){
      const left=await wait()
      assert.ok(left<=seconds&&left>seconds-5,'waits '+left+' instead of '+seconds)
      s.shift+=seconds*1000
      assert.match((await s.login('Fred','wrong again')).error,/맞지 않습니다/)
    }
    assert.equal((await s.login('Gina')).user.name,'Gina')
    s.shift+=900_000
    assert.equal((await s.login('Fred')).user.name,'Fred')
    // Success and a quarter of an hour both wipe the slate clean.
    for(let round=0;round<3;round++){
      for(let n=0;n<4;n++)assert.match((await s.login('Fred','wrong again')).error,/맞지 않습니다/)
      if(round)s.shift+=901_000
      else assert.equal((await s.login('Fred')).user.name,'Fred')
    }
  },
  // Names are public. A stranger who uses up the tries of one keeps its owner
  // out only where the owner has never been.
  async strangers(s){
    const [nora,otto]=await Promise.all([s.join('Nora'),s.join('Otto')]),paused=/^로그인 시도가 많습니다/
    const guess=async cookie=>{for(let n=0;n<5;n++)assert.match((await s.login('Nora','wrong guess',{cookie})).error,/맞지 않습니다/)}
    await guess()
    for(const cookie of ['',otto.mark,'dmf_known='+'a'.repeat(43)])assert.match((await s.login('Nora',undefined,{cookie})).error,paused)
    const mine='a=1; '+nora.mark+'; b=2',back=await s.login('Nora',undefined,{cookie:mine})
    assert.deepEqual([back.user.name,back.mark],['Nora',nora.mark])
    // Two people who share a browser are both known there.
    const both=await s.login('Otto',undefined,{cookie:back.cookie+'; '+nora.mark}),again=await s.login('Nora',undefined,{cookie:both.mark})
    assert.deepEqual([both.user.name,again.user.name,both.mark.split('.').length],['Otto','Nora',2])
    // There are five tries on that browser as well.
    await guess(mine)
    assert.match((await s.login('Nora',undefined,{cookie:mine})).error,paused)
    // A new password ends every pause, and the old mark is worth nothing.
    s.store.setPassword(nora.user.id,await seal('brand new',cheap))
    assert.equal((await s.login('Nora','brand new')).user.name,'Nora')
    await guess(mine)
    assert.match((await s.login('Nora','brand new')).error,paused)
  },
  // Hashes of strangers may cost the matches next to them only so much.
  async crowds(s){
    const joins=await Promise.all(Array.from({length:30},(_,i)=>s.join('many'+i)))
    const count=text=>joins.filter(({error})=>text.test(error||'')).length
    assert.ok(joins.filter(({user})=>user).length>=10)
    assert.equal(count(/몰리고/)+joins.filter(({user})=>user).length,30)
    let n=0
    for(;n<90;n++)if(/가입이 몰리고/.test((await s.join('more'+n)).error||''))break
    assert.equal(joins.filter(({user})=>user).length+n,60)
    s.shift+=600_000
    assert.equal((await s.join('later')).user.name,'later')
    // Names that do not exist are refused without a hash and without a trace.
    for(let i=0;i<8;i++)assert.match((await s.login('Nobody')).error,/맞지 않습니다/)
  },
  async profiles(s){
    const [a,b]=await Promise.all([s.join('Hana'),s.join('Igor')])
    for(let i=0;i<23;i++){
      const [winner,loser]=[{user:a.user,fighter:3,rounds:2},{user:b.user,fighter:8,rounds:i%2}]
      s.store.record(i<21?{winner,loser,ending:'ko',seconds:60+i}:{winner:{...loser,rounds:0},loser:{...winner,rounds:1},ending:'left',seconds:9})
    }
    assert.equal((await s.call('profile',{id:a.user.id})).error,'로그인이 필요합니다.')
    for(const id of [999,'1',null,1.5])assert.equal((await s.call('profile',{id},a)).error,'찾을 수 없는 아이디입니다.')
    const mine=await s.call('profile',{id:a.user.id},a),theirs=await s.call('profile',{id:b.user.id},a)
    assert.deepEqual([mine.user,theirs.user],[{id:a.user.id,name:'Hana',wins:21,losses:2},{id:b.user.id,name:'Igor',wins:2,losses:21}])
    assert.deepEqual([mine.recent.length,theirs.recent.length],[20,20])
    const [{ended,...last}]=mine.recent
    assert.ok(Math.abs(Date.now()-ended)<60_000)
    assert.deepEqual(last,{won:false,ending:'left',fighter:3,rounds:[1,0],opponent:{id:b.user.id,name:'Igor',fighter:8}})
    assert.deepEqual(theirs.recent.slice(0,4).map(m=>[m.won,m.ending,m.rounds.join(),m.opponent.name]),
      [[true,'left','0,1','Hana'],[true,'left','0,1','Hana'],[false,'ko','0,2','Hana'],[false,'ko','1,2','Hana']])
  },
  async ranking(s){
    assert.deepEqual(await s.call('ranking').then(({players,ranking,mine})=>({players,ranking,mine})),{players:0,ranking:[],mine:null})
    const [a,b,c,d]=[await s.join('Ann'),await s.join('Ben'),await s.join('Cleo'),await s.join('Dora')]
    const beats=(winner,loser,one=1,two=2)=>s.store.record({winner:{user:winner.user,fighter:one,rounds:2},loser:{user:loser.user,fighter:two,rounds:0},ending:'ko',seconds:50})
    beats(a,b,5,6);beats(c,b,7,6)
    const rows=({ranking})=>ranking.map(r=>[r.place,r.name,r.wins,r.losses,r.fighter])
    // No sign-in needed. Equal records share a place, who never played is missing.
    const open=await s.call('ranking')
    assert.deepEqual([rows(open),open.players,open.mine],[[[1,'Ann',1,0,5],[1,'Cleo',1,0,7],[3,'Ben',0,2,6]],3,null])
    assert.deepEqual(Object.keys(open.ranking[0]).sort(),['fighter','id','losses','name','place','wins'])
    assert.equal((await s.call('ranking',{},d)).mine.place,null)
    // The next result shows at once. Of two fighters played equally often the later one counts.
    beats(b,a,6,9);beats(b,c,8,7);beats(b,c,8,7);beats(b,c,8,7)
    const next=await s.call('ranking',{},c)
    assert.deepEqual(rows(next),[[1,'Ben',4,2,8],[2,'Ann',1,1,9],[3,'Cleo',1,3,7]])
    assert.deepEqual([next.mine.name,next.mine.place],['Cleo',3])
    // Who is not among the first hundred still learns the own place.
    for(let i=0;i<100;i++){
      const user=s.store.addUser({name:'p'+i,key:'p'+i,password:'x'})
      beats({user},b);beats({user},b)
    }
    const long=await s.call('ranking',{},c)
    assert.deepEqual([long.ranking.length,long.players,long.mine.place],[100,103,103])
  },
  // As nginx passes it on: HTTP/1.0, its own Host, one connection per request.
  async wire(s){
    const send=(...parts)=>new Promise((done,fail)=>{
      const socket=connect(s.port,'127.0.0.1'),got=[]
      socket.setNoDelay(true)
      socket.on('data',data=>got.push(data)).on('error',fail).on('close',()=>done(Buffer.concat(got).toString()))
      socket.on('connect',async()=>{for(const part of parts){socket.write(part);await sleep(20)}})
    })
    const body=Buffer.from(JSON.stringify({op:'join',name:'하늘소',password:'비밀번호 여덟 자'}))
    const head='POST /api/account HTTP/1.0\r\nHost: localhost:7253\r\nConnection: close\r\nOrigin: '+site+
      '\r\nContent-Type: application/json\r\nContent-Length: '+body.length+'\r\n\r\n'
    // Two packets with a break in the middle of the letter 하.
    const cut=body.indexOf('하늘소')+1
    const answer=await send(head,body.subarray(0,cut),body.subarray(cut))
    assert.match(answer,/^HTTP\/1\.1 200 OK\r\n/)
    assert.match(answer,/\r\nSet-Cookie: dmf=[\w-]{43}; /)
    assert.match(answer,/\r\nCache-Control: no-store\r\n/)
    assert.equal(JSON.parse(answer.split('\r\n\r\n')[1]).user.name,'하늘소')
    const me='{"op":"me"}'
    assert.equal((await s.raw(me,{origin:'http://elsewhere.invalid'})).status,403)
    assert.equal((await s.raw(me,{origin:'null'})).status,403)
    assert.equal((await s.raw(me,{type:'text/plain'})).status,403)
    assert.equal((await fetch('http://127.0.0.1:'+s.port+'/api/account')).status,403)
    assert.equal((await s.raw('{"op":"me"')).status,400)
    assert.equal((await s.raw('["me"]')).status,400)
    for(const op of ['nothing','constructor','__proto__',7,['me'],{toString:1,valueOf:1},undefined])assert.equal((await s.raw({op})).status,400)
    assert.equal((await s.raw({op:'me',more:'가'.repeat(340)})).status,413)
    assert.deepEqual([(await s.raw({op:'me',more:'가'.repeat(300)})).status,(await s.raw(me,{type:'application/json; charset=utf-8'})).user],[200,null])
  }
}
// With a hash that takes its time.
async function patience(){
  const s=await service({cost:{N:2**15,r:8,p:1}})
  try {
    // Somebody closes the page while the hash is still running. The next try must
    // not find the name taken by an account that nobody can sign in to.
    const leave=new AbortController(),body=JSON.stringify({op:'join',name:'Jana',password:'secret-Jana'})
    const gone=fetch('http://127.0.0.1:'+s.port+'/api/account',{method:'POST',headers:{'content-type':'application/json'},body,signal:leave.signal})
    await until(()=>s.received,'the request')
    leave.abort()
    await assert.rejects(gone)
    // Two more hashes later the first one is certainly done.
    await s.join('Karl')
    await s.join('Lena')
    assert.equal(s.store.account('jana'),null)
    assert.equal((await s.join('Jana')).user.name,'Jana')
    // Two at a time and eight in line. All others are told at once.
    const crowd=await Promise.all(Array.from({length:24},(_,i)=>s.join('many'+i)))
    const joined=crowd.filter(({user})=>user).length,busy=crowd.filter(({error})=>/^요청이 몰리고/.test(error||'')).length
    assert.ok(joined>=10&&busy>=8&&joined+busy===24,joined+' joined, '+busy+' were told to wait')
  } finally {s.stop()}
}
// A few people sign in without end, every other one with wrong passwords in
// between and never so many that a pause follows. Everybody else still gets in.
async function hogs(){
  const cost={N:2**14,r:8,p:1},s=await service({cost}),names=Array.from({length:12},(_,i)=>'hog'+i),had={}
  for(const name of names)s.store.addUser({name,key:name,password:await seal('secret-'+name,cost)})
  let on=true
  const all=Promise.all(names.map(async(name,i)=>{
    had[name]=0
    while(on){
      const {user,error}=await s.login(name,i%2&&had[name]%5<4?'wrong guess':undefined)
      if(user||/맞지 않습니다/.test(error))had[name]++
      else await sleep(2)
    }
  }))
  try {
    await until(()=>names.every(name=>had[name]>3),'four hashes for each of them')
    for(let i=0;i<4;i++){
      assert.equal((await s.join('guest'+i)).error,undefined)
      assert.equal((await s.login('guest'+i)).error,undefined)
    }
  } finally {
    on=false
    await all
    s.stop()
  }
}

// A database as the version before left it.
async function upgrade(){
  const folder=mkdtempSync(join(tmpdir(),'dmf-')),file=join(folder,'old.db')
  try {
    const direct=work=>{
      const db=new DatabaseSync(file)
      try {return work(db)} finally {db.close()}
    }
    const version=()=>direct(db=>db.prepare('PRAGMA user_version').get().user_version)
    const before=openStore(file),user=before.addUser({name:'Pia',key:'pia',password:'x'}),newest=version()
    before.addSession('token',user.id,5000,0)
    before.close()
    direct(db=>db.exec('DROP INDEX sessions_expires;PRAGMA user_version=1'))
    const after=openStore(file)
    assert.deepEqual([version(),after.session('token',0)],[newest,{user,expires:5000}])
    after.close()
    // Every sign-in looks for expired ones, which must not mean reading them all.
    const {detail}=direct(db=>db.prepare('EXPLAIN QUERY PLAN DELETE FROM sessions WHERE expires<=0').get())
    assert.match(detail,/^SEARCH .*sessions_expires/)
    direct(db=>db.exec('PRAGMA user_version='+(newest+1)))
    assert.throws(()=>openStore(file),/newer version/)
  } finally {rmSync(folder,{recursive:true,force:true})}
}

// What nginx sees of the server. A line that breaks while it is still sending or
// ends without an answer, and 4 kB of headers, are signs of a dead server to it.
// Then it turns everybody away for ten seconds. Returns the status.
const forward=(port,head,body)=>new Promise((done,fail)=>{
  const socket=connect({port,host:'127.0.0.1',allowHalfOpen:true})
  const give=why=>{fail(new Error(why+' after '+head.join('\n').slice(0,300)));socket.destroy()}
  let got='',sent=false
  const check=()=>{
    const length=got.indexOf('\r\n\r\n')
    if(!sent||length<0)return
    if(length>4000)give(length+' bytes of headers')
    // Not as polite as nginx. The server has to live with that too.
    socket.resetAndDestroy()
    done(Number(got.split(' ')[1]))
  }
  socket.setEncoding('latin1').on('data',text=>{got+=text;check()})
  socket.on('error',error=>give(error.code)).on('end',()=>got||give('no answer')).setTimeout(20_000,()=>give('silence'))
  socket.write(head.join('\r\n')+'\r\n\r\n','latin1')
  socket.write(body??'',error=>{if(!error){sent=true;check()}})
})
async function refusals(base){
  // More than the buffers between two processes can take.
  const body=Buffer.alloc(20_000_000,'x'),length='Content-Length: '+body.length,host='Host: localhost:7253'
  const request=(line,...more)=>[line+' HTTP/1.0',host,...more],long='x'.repeat(5000)
  const handshake=(path,origin,...more)=>['GET '+path+' HTTP/1.1',host,'Upgrade: websocket','Connection: upgrade',
    'Sec-WebSocket-Version: 13','Sec-WebSocket-Key: '+'A'.repeat(22)+'==','Origin: '+origin,...more]
  for(const [status,head,...rest] of [
    [403,handshake('/duel','http://elsewhere.invalid')],
    [404,handshake('/duel?x',site)],
    [101,handshake('/duel',site,'Sec-WebSocket-Protocol: '+long)],
    [405,request('CONNECT /duel')],
    [302,request('GET /battle.html?'+long)],
    [403,handshake('/duel','http://elsewhere.invalid',length),body],
    [400,handshake('/duel',site,length),body],
    [405,request('CONNECT /',length),body],
    [413,request('POST /api/account',length,'Content-Type: application/json'),body],
    [413,request('GET /',length),body],
    [400,request('BREW /',length),body],
    [400,request('POST /',length,'X-A: \x01'),body],
    [431,request('POST /',length,...Array.from({length:4},(_,i)=>'X-'+i+': '+long)),body]
  ])assert.equal(await forward(new URL(base).port,head,...rest),status,head.join('\n').slice(0,300))
}

// server.mjs as systemd starts it, in a folder of its own.
async function restart(){
  const folder=mkdtempSync(join(tmpdir(),'dmf-')),project=join(import.meta.dirname,'..')
  const database=join(folder,'data','test.db'),run=promisify(execFile),v=version()
  let child
  // Also when another group fails and takes this process down in the middle.
  const clear=()=>{
    child?.kill('SIGKILL')
    rmSync(folder,{recursive:true,force:true})
  }
  process.on('exit',clear)
  async function boot(){
    child=spawn(process.execPath,['--no-warnings','server.mjs'],
      {cwd:folder,env:{...process.env,PORT:'0',HOST:'127.0.0.1',DMF_DB:database},stdio:['ignore','pipe','inherit']})
    child.stdout.setEncoding('utf8')
    let said=''
    for await(const text of child.stdout){
      const port=/Serving DMF on \S+ (\d+)/.exec(said+=text)?.[1]
      if(port)return 'http://127.0.0.1:'+port+'/'
    }
    assert.fail('server.mjs ended early')
  }
  async function halt(){
    const exit=once(child,'exit')
    child.kill('SIGTERM')
    assert.deepEqual(await exit,[0,null])
  }
  try {
    copyFileSync(join(project,'server.mjs'),join(folder,'server.mjs'))
    for(const name of ['src','tools'])symlinkSync(join(project,name),join(folder,name))
    mkdirSync(join(folder,'dist'))
    for(const [name,text] of [['index.html','the game'],['lab.html','the lab'],['version.txt',v]])
      writeFileSync(join(folder,'dist',name),text)
    let base=await boot()
    const get=(path,options)=>fetch(new URL(path,base),{redirect:'manual',...options})
    assert.deepEqual([await (await get('/?fighter=3')).text(),await (await get('/lab.html')).text()],['the game','the lab'])
    const moved=await get('/battle.html?fighter=3')
    assert.deepEqual([moved.status,moved.headers.get('location')],[302,'/?fighter=3'])
    assert.deepEqual((await Promise.all([get('/data/test.db'),get('/server.mjs'),get('/%'),get('/',{method:'PUT'})])).map(r=>r.status),[404,404,400,405])
    await refusals(base)

    const account=(op,msg,who)=>post(base,'/api/account',{op,...msg},who)
    // The page shows the reason.
    const {status,error}=await account('login',{name:'Mina',password:'x'.repeat(2000)})
    assert.deepEqual([status,error],[413,'요청을 확인할 수 없습니다.'])
    const [a,b]=await Promise.all(['가람','Mina'].map(name=>account('join',{name,password:'secret-'+name})))
    assert.deepEqual([statSync(database).mode&0o777,statSync(join(folder,'data')).mode&0o777],[0o600,0o700])
    // One of them has a WebSocket, the other one polls. A challenge, a match, and
    // one walks out.
    const socket=who=>new WebSocket(base.replace('http','ws')+'duel',{origin:site,headers:{cookie:who.cookie}})
    const lobby=(op,msg)=>post(base,'/api/lobby',{op,tab:'b',v,fighter:2,...msg},b),line=socket(a),heard=[]
    line.on('message',raw=>heard.push(JSON.parse(raw)))
    line.on('open',()=>line.send(JSON.stringify({op:'lobby',tab:'a',v,fighter:5})))
    await until(()=>heard.length,'the lobby')
    assert.deepEqual((await lobby('lobby')).people.map(p=>[p.name,p.fighter,p.state]),[['가람',5,'idle'],['Mina',2,'idle']])
    line.send(JSON.stringify({op:'ask',to:b.user.id}))
    await until(async()=>(await lobby('sync')).invite,'the challenge')
    const {match}=await lobby('answer',{from:a.user.id,yes:true})
    await until(()=>heard.at(-1).match,'the match')
    const duel=(who,msg)=>post(base,'/api/duel',{token:who.token,seq:1,stamp:1,...msg}),mine=heard.at(-1).match
    await until(async()=>(await Promise.all([duel(mine,{op:'update'}),duel(match,{op:'update'})])).every(m=>m.status==='playing'),'the first round')
    await duel(match,{op:'leave'})
    const {result}=await duel(mine,{op:'update'})
    assert.deepEqual([result.winner,result.ending,result.totals[mine.seat]],[mine.seat,'left',{wins:1,losses:0}])
    line.close()
    await halt()

    base=await boot()
    assert.deepEqual((await account('me',{},a)).user,{...a.user,wins:1})
    const {recent:[only,...rest]}=await account('profile',{id:b.user.id},a)
    assert.deepEqual([only.won,only.ending,only.fighter,only.opponent,rest],[false,'left',2,{id:a.user.id,name:'가람',fighter:5},[]])
    // The owner's tool works next to the running server.
    const tool=join(project,'tools','reset-password.mjs'),env={...process.env,DMF_DB:database}
    const {stdout}=await run(process.execPath,['--no-warnings',tool,'MINA'],{env})
    const [,password]=/^Mina의 새 비밀번호: ([a-z2-9]{12})\n$/.exec(stdout)
    assert.deepEqual([(await account('me',{},b)).user,(await account('me',{},a)).user.name],[null,'가람'])
    const [old,fresh]=await Promise.all(['secret-Mina',password].map(password=>account('login',{name:'Mina',password})))
    assert.deepEqual([old.error,fresh.user],['아이디나 비밀번호가 맞지 않습니다.',{...b.user,losses:1}])
    await Promise.all([
      assert.rejects(run(process.execPath,['--no-warnings',tool,'nobody'],{env}),/찾을 수 없는 아이디/),
      assert.rejects(run(process.execPath,['--no-warnings',tool,'Mina'],{env:{...env,DMF_DB:join(folder,'typo.db')}}),/데이터베이스가 없습니다/),
      halt()
    ])
  } finally {
    process.off('exit',clear)
    clear()
  }
}

const started=performance.now(),only=process.argv[2]
const checks={...Object.fromEntries(Object.entries(rules).map(([name,rule])=>[name,async()=>{
  const s=await service()
  try {await rule(s)} finally {s.stop()}
}])),patience,hogs,upgrade,restart}
await Promise.all(Object.entries(checks).filter(([name])=>!only||only===name).map(async([name,check])=>{
  try {await check()}
  catch(error){error.message=name+': '+error.message;throw error}
}))
console.log('Accounts OK: '+Object.keys(checks).length+' groups, one of them server.mjs before and after a restart, in '+
  ((performance.now()-started)/1000).toFixed(1)+' s')
