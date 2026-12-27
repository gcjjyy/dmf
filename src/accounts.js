// Sign-up, login and records behind POST /api/account. The cookie holds a
// random token, the database only its hash.
import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { receive, respond } from './http.js'

const derive=promisify(scrypt)
const standard={N:2**15,r:8,p:3}
const DAY=86_400_000
const LIFETIME=30*DAY
const NAMES=1000
const text={
  name:'아이디는 한글, 영문, 숫자, 밑줄(_), 붙임표(-)로 2~12자를 입력해 주세요.',
  reserved:'쓸 수 없는 아이디입니다.',
  taken:'이미 쓰고 있는 아이디입니다.',
  short:'비밀번호는 8자 이상으로 정해 주세요.',
  long:'비밀번호는 100자까지 쓸 수 있습니다.',
  same:'비밀번호를 아이디와 다르게 정해 주세요.',
  wrong:'아이디나 비밀번호가 맞지 않습니다.',
  crowded:'가입이 몰리고 있습니다. 잠시 뒤에 다시 시도해 주세요.',
  busy:'요청이 몰리고 있습니다. 잠시 뒤에 다시 시도해 주세요.',
  signIn:'로그인이 필요합니다.',
  unknown:'찾을 수 없는 아이디입니다.',
  invalid:'요청을 확인할 수 없습니다.'
}
const reserved=new Set(['cpu','dmf','admin','administrator','system','server','관리자','운영자','운영진'])

// Phones and Macs may send Hangul as separate letters. Compare and store one form.
const clean=x=>typeof x==='string'?x.normalize('NFC').trim():''
const validName=name=>/^[가-힣A-Za-z0-9_-]{2,12}$/.test(name)
export const nameKey=name=>clean(name).toLowerCase()
const plain=password=>password.normalize('NFC')

const run=(password,salt,length,{N,r,p})=>derive(plain(password),salt,length,{N,r,p,maxmem:256*N*r})
// The parameters travel with every hash, so they can be raised later without
// locking anybody out.
export async function seal(password,cost=standard){
  const salt=randomBytes(16),key=await run(password,salt,32,cost)
  return ['scrypt',cost.N,cost.r,cost.p,salt.toString('base64url'),key.toString('base64url')].join(':')
}
export async function opens(password,sealed){
  const [,N,r,p,salt,key]=sealed.split(':'),expected=Buffer.from(key,'base64url')
  const actual=await run(password,Buffer.from(salt,'base64url'),expected.length,{N:Number(N),r:Number(r),p:Number(p)})
  return timingSafeEqual(actual,expected)
}

// A hash keeps one core busy for a good while and this process also runs the
// matches. Two at a time and a short line behind them. Ask full() first. The line
// is two places shorter for every hash that the same account had lately, or a few
// accounts that sign in without end would keep everybody else out.
function gate(width,length){
  const line=[]
  let active=0
  return {
    full:(had=0)=>active>=width&&line.length>=length-2*had,
    async pass(work){
      if(active<width)active++
      else await new Promise(next=>line.push(next))
      try {return await work()}
      finally {
        if(line.length)line.shift()()
        else active--
      }
    }
  }
}

const digest=token=>createHash('sha256').update(token).digest('base64url')
const read=(req,name)=>new RegExp('(?:^|;\\s*)'+name+'=([\\w-]{43})(?:;|$)').exec(req.headers.cookie||'')?.[1]
const cookie=(req,name,value,age)=>name+'='+value+'; HttpOnly; SameSite=Lax; Path=/; Max-Age='+age/1000+
  (req.headers.origin?.startsWith('https:')?'; Secure':'')

// Names are public, so a stranger can use up the tries of one. A browser that
// signed in with it before proves that with a mark and has tries of its own. All
// of this hangs on the stored password: only this server can make the mark, and a
// new password starts afresh.
const mark=sealed=>createHmac('sha256',sealed).update('dmf').digest('base64url')
// The marks of whoever used this browser last, newest first.
const marks=req=>(/(?:^|;\s*)dmf_known=([\w.-]+)/.exec(req.headers.cookie||'')?.[1]||'').split('.').filter(x=>x.length===43).slice(0,5)
function counter(req,sealed){
  const own=Buffer.from(mark(sealed))
  return marks(req).some(shown=>timingSafeEqual(Buffer.from(shown),own))?sealed+' known':sealed
}

function remember(map,key,value){
  map.delete(key)
  map.set(key,value)
  if(map.size>NAMES)map.delete(map.keys().next().value)
}

export function createAccounts(store,{onLogout=()=>{},cost=standard,clock=Date.now}={}){
  const hashing=gate(2,8),tries=new Map(),hashes=new Map()
  let opened=0,joined=0

  function identify(req){
    const token=read(req,'dmf')
    if(!token)return null
    const session=digest(token),found=store.session(session,clock())
    return found?{user:found.user,session,expires:found.expires}:null
  }
  function end({user,session}){
    store.dropSession(session)
    onLogout(user.id,session)
  }
  function signIn(req,user,sealed){
    // Whoever used this browser before is signed out by it. The same user may
    // still have a match open in another tab, which goes on.
    const before=identify(req)
    const token=randomBytes(32).toString('base64url'),now=clock()
    if(!store.addSession(digest(token),user.id,now+LIFETIME,now,sealed))return [{error:text.wrong}]
    if(before&&before.user.id!==user.id)end(before)
    const known=[...new Set([mark(sealed),...marks(req)])].slice(0,5).join('.')
    return [{user},{'Set-Cookie':[cookie(req,'dmf',token,LIFETIME),cookie(req,'dmf_known',known,365*DAY)]}]
  }

  // Five tries, then a pause that doubles up to a quarter of an hour.
  // A try counts before its slow hash starts, or a burst of parallel requests
  // would get as many guesses as it likes. Returns the seconds left to wait.
  function hold(who){
    const now=clock(),old=tries.get(who)
    if(now<old?.until)return Math.ceil((old.until-now)/1000)
    const count=now<old?.forget?old.count+1:1
    const until=count<5?0:now+Math.min(900_000,30_000*2**(count-5))
    remember(tries,who,{count,until,forget:Math.max(now,until)+900_000})
    return 0
  }
  // The server never sees who is asking, nginx hides the address. So the limit
  // on new accounts can only be one for everybody.
  function admit(){
    const now=clock()
    if(now-opened>=600_000||now<opened){opened=now;joined=0}
    return joined++<60
  }

  const operations={
    me(req){
      const found=identify(req)
      if(!found)return [{user:null}]
      if(found.expires-clock()>LIFETIME-DAY)return [{user:found.user}]
      store.renew(found.session,clock()+LIFETIME)
      return [{user:found.user},{'Set-Cookie':cookie(req,'dmf',read(req,'dmf'),LIFETIME)}]
    },
    async join(req,msg,res){
      const name=clean(msg.name),key=nameKey(name),{password}=msg
      const refuse=error=>[{error:text[error]}]
      if(!validName(name))return refuse('name')
      if(reserved.has(key))return refuse('reserved')
      if(typeof password!=='string'||[...plain(password)].length<8)return refuse('short')
      if([...plain(password)].length>100)return refuse('long')
      if(nameKey(password)===key)return refuse('same')
      if(store.account(key))return refuse('taken')
      if(hashing.full())return refuse('busy')
      if(!admit())return refuse('crowded')
      const sealed=await hashing.pass(()=>seal(password,cost))
      // Nobody is left to receive the cookie. A retry must not find the name taken.
      if(res.destroyed)return []
      const user=store.addUser({name,key,password:sealed})
      return user?signIn(req,user,sealed):refuse('taken')
    },
    async login(req,msg){
      const name=clean(msg.name),{password}=msg
      const found=validName(name)&&store.account(nameKey(name))
      if(!found||typeof password!=='string'||!password)return [{error:text.wrong}]
      const who=counter(req,found.password),now=clock()
      const lately=(hashes.get(who)||[]).filter(at=>now-at<600_000)
      if(hashing.full(lately.length))return [{error:text.busy}]
      const wait=hold(who)
      if(wait)return [{error:'로그인 시도가 많습니다. '+wait+'초 뒤에 다시 시도해 주세요.'}]
      remember(hashes,who,[...lately.slice(-4),now])
      if(!await hashing.pass(()=>opens(password,found.password)))return [{error:text.wrong}]
      tries.delete(who)
      // Results may have been recorded while the hash was running.
      return signIn(req,store.user(found.user.id),found.password)
    },
    logout(req){
      const found=identify(req)
      if(found)end(found)
      return [{user:null},{'Set-Cookie':cookie(req,'dmf','',0)}]
    },
    // The only operation that shows records to everybody.
    ranking(req){
      const user=identify(req)?.user
      return [{...store.ranking(),mine:user?{...user,place:store.place(user)}:null}]
    },
    profile(req,{id}){
      if(!identify(req))return [{error:text.signIn}]
      const user=Number.isSafeInteger(id)&&store.user(id)
      return [user?{user,recent:store.history(id)}:{error:text.unknown}]
    }
  }
  function handle(req,res){
    if(req.url!=='/api/account')return false
    receive(req,res,async msg=>{
      if(!Object.hasOwn(operations,msg.op))return respond(res,{error:text.invalid},400)
      const [data,headers]=await operations[msg.op](req,msg,res)
      if(data)respond(res,data,200,headers)
    })
    return true
  }
  return {handle,identify}
}
