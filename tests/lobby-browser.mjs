// The online tab in a real browser: what a player sees, presses and hears when
// challenges cross, lines break and pages fall asleep.
// node tests/lobby-browser.mjs <flow…>   runs only these. It always brings its
// own server, because the clocks of both sides have to move together.
// CHROME_PATH selects a locally installed browser.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {WebSocket} from 'ws'
import {roster} from '../src/roster.js'
import {version} from '../tools/version.mjs'
import {host,patience} from './host.mjs'

let skipped=0
const own=await host({cost:{N:1024,r:8,p:1},clock:()=>performance.now()+skipped,
  // A challenge stays open long enough to look at it in every window size. The
  // flows share this server, and nobody shall be paired with another flow.
  timing:{invite:120_000,gather:600_000}})
const browser=await chromium.launch({
  executablePath:process.env.CHROME_PATH,
  args:['--disable-webgl','--disable-gpu','--disable-dev-shm-usage']
})
const v=version(),errors=[]

async function until(check,what,ms=15_000){
  for(const end=performance.now()+ms;!await check();await new Promise(next=>setTimeout(next,20)))
    assert.ok(performance.now()<end,'Timed out: '+what)
}
const account=(data,cookie='')=>fetch(new URL('/api/account',own.url),{method:'POST',
  headers:{'content-type':'application/json',cookie},body:JSON.stringify(data)})
// A member without a browser. `line` connects to the lobby like a page.
async function member(name){
  const response=await account({op:'join',name,password:'long-enough'})
  const {user}=await response.json(),cookie=response.headers.get('set-cookie').split(';',1)[0]
  const m={...user,cookie,last:null,
    async line(fighter=2){
      const ws=new WebSocket(new URL('/duel',own.url).href.replace('http','ws'),{headers:{cookie}})
      m.say=(op,more)=>ws.send(JSON.stringify({op,...more}))
      m.leave=()=>ws.close()
      ws.on('message',data=>{m.last=JSON.parse(data)})
      await once(ws,'open')
      m.say('lobby',{tab:'line-'+name,v,fighter})
      await until(()=>m.last,name+' connects')
      return m
    },
    sees:other=>m.last.people.find(({id})=>id===other.id)?.state
  }
  return m
}
// The page of a member, or of a visitor. While `net.cut` is set nothing reaches
// the server, `net.stub` has answers that are given in its place, and the next
// request in `net.doomed` fails as soon as that promise is kept.
async function open(who,{size='1280x720',touch=false,sockets=true,clock=false,novice=false,stub={}}={}){
  const [width,height]=size.split('x').map(Number)
  const context=await browser.newContext({viewport:{width,height},isMobile:touch,hasTouch:touch})
  if(who)await context.addCookies([{name:'dmf',value:who.cookie.slice(4),url:own.url}])
  const page=await context.newPage(),wires=new Set(),net=page.net={cut:false,sockets,stub,asked:[],doomed:{}}
  page.setDefaultTimeout(15000*patience)
  // The first visit waits for Vite to compile everything, long on a busy machine.
  page.setDefaultNavigationTimeout(60000)
  page.on('pageerror',e=>errors.push(e.message))
  if(clock)await page.clock.install()
  await page.addInitScript(novice=>{
    if(!novice)localStorage.setItem('dmf.primer.2','1')
    // The stage is not the subject here, and software draws it slowly.
    window.requestAnimationFrame=draw=>setTimeout(()=>draw(performance.now()),150)
  },novice)
  await page.route('**/api/**',async route=>{
    const {op}=route.request().postDataJSON()
    net.asked.push(op)
    if(net.doomed[op]){
      await net.doomed[op]
      delete net.doomed[op]
      return route.abort()
    }
    if(net.cut)return route.abort()
    if(net.stub[op])return route.fulfill({json:net.stub[op]})
    return route.continue()
  })
  await page.routeWebSocket('**/duel',ws=>{
    if(net.cut||!net.sockets)return ws.close()
    ws.connectToServer()
    wires.add(ws)
    net.wired=true
  })
  page.unplug=async()=>{
    net.cut=true
    for(const ws of wires)await ws.close()
    wires.clear()
  }
  page.plug=()=>{
    net.cut=false
    return page.evaluate(()=>{dispatchEvent(new Event('online'))})
  }
  await page.goto(own.url)
  await page.waitForSelector(who?'#people li':'#entry form')
  await page.evaluate(()=>document.fonts.ready)
  return page
}
const text=(page,query)=>page.evaluate(query=>document.querySelector(query)?.textContent,query)
const reads=(page,query,pattern)=>until(async()=>pattern.test(await text(page,query)),query+' reads '+pattern)
  .catch(async e=>{throw new Error(e.message+' but '+JSON.stringify(await text(page,query)))})
const names=(prefix,...rest)=>Promise.all(rest.map(name=>member(prefix+name)))
// Enter as a keyboard repeats it while it is held down.
async function hold(page,times=12){
  for(let i=0;i<times;i++)await page.keyboard.down('Enter')
  await page.keyboard.up('Enter')
}

// Two people challenge at once. The first may still change the fighter, and the
// second half of a double click on 거절 belongs to nobody.
async function answers(){
  const [me,first,second]=await names('답','나','하나','둘'),page=await open(me)
  await Promise.all([first.line(1),second.line(3)])
  first.say('ask',{to:me.id})
  await reads(page,'#invite b',/답하나/)
  await reads(page,'#invite small',new RegExp('^'+roster[0].name))
  const portrait=()=>page.getAttribute('#invite .face img','src'),before=await portrait()
  first.say('pick',{fighter:11})
  await reads(page,'#invite small',new RegExp('^'+roster[10].name+' · 0승 0패'))
  assert.notEqual(await portrait(),before)
  second.say('ask',{to:me.id})
  await until(()=>first.last.people.length&&second.last.ask,'the second challenge is on its way')
  // Two clicks with the pause of a double click, however slow this machine is.
  const refuse=time=>page.evaluate(time=>{
    const click=new MouseEvent('click',{bubbles:true,cancelable:true})
    if(time)Object.defineProperty(click,'timeStamp',{value:time})
    document.querySelector('#invite .answers button').dispatchEvent(click)
    return click.timeStamp
  },time)
  const time=await refuse()
  await until(()=>/거절/.test(first.last.notice?.text),'the first one hears the answer')
  await reads(page,'#invite b',/답둘/)
  await refuse(time+260)
  await page.waitForTimeout(400)
  assert.ok(await page.isVisible('#invite .challenge'),'The second challenge was answered by half a double click')
  assert.ok(second.last.ask)
  await refuse(time+2000)
  await until(()=>/거절/.test(second.last.notice?.text),'the second one hears the answer')
  // One Enter is one press, however long it is held.
  await page.evaluate(()=>{
    window.presses=0
    document.querySelector('#start').addEventListener('click',()=>presses++,true)
  })
  await page.focus('#start')
  await hold(page)
  await reads(page,'#start',/상대 찾는 중/)
  assert.equal(await page.evaluate(()=>presses),1)
  await page.focus('#people li button')
  await hold(page)
  assert.ok(await page.isVisible('#profile'),'The card must not flicker')
  await page.keyboard.press('Escape')
  await page.context().close()
  first.leave();second.leave()
  console.log('Crossing challenges, a changed fighter, double clicks and held keys OK')
}

// The form blames what is wrong, and only that. After a logout it does not show
// what was true before the login.
async function form(){
  const page=await open(null,{stub:{count:{count:3}}})
  await member('폼나')
  const state=()=>page.evaluate(()=>({focus:document.activeElement.id,error:document.querySelector('#entryError').textContent,
    wrong:[...document.querySelectorAll('#entry [aria-invalid=true]')].map(node=>node.id)}))
  await page.click('#entry [data-op=join]')
  const submit=async(name,secret)=>{
    await page.fill('#entryName',name)
    await page.fill('#entrySecret',secret)
    await page.press('#entrySecret','Enter')
    await page.waitForFunction(()=>document.querySelector('#entryError').textContent&&!document.querySelector('#entry [aria-busy]'))
    return state()
  }
  assert.deepEqual(await submit('폼 나','long-enough'),
    {focus:'entryName',error:'아이디는 한글, 영문, 숫자, 밑줄(_), 붙임표(-)로 2~12자를 입력해 주세요.',wrong:['entryName']})
  assert.deepEqual(await submit('폼여덟','x'.repeat(101)),
    {focus:'entrySecret',error:'비밀번호는 100자까지 쓸 수 있습니다.',wrong:['entrySecret']})
  assert.ok(!page.net.asked.includes('join'))
  assert.deepEqual(await submit('폼나','long-enough'),
    {focus:'entryName',error:'이미 쓰고 있는 아이디입니다.',wrong:['entryName']})
  const crowded='가입이 몰리고 있습니다. 잠시 뒤에 다시 시도해 주세요.'
  page.net.stub.join={error:crowded}
  assert.deepEqual(await submit('폼여덟','long-enough'),{focus:'entrySecret',error:crowded,wrong:[]})
  // A held Enter is one attempt. Five wrong ones would lock the name.
  await page.click('#entry [data-op=login]')
  page.net.stub.login={error:'아이디나 비밀번호가 맞지 않습니다.'}
  assert.deepEqual((await submit('폼나','something-else')).wrong,['entrySecret'])
  page.net.asked.length=0
  await hold(page,40)
  await page.waitForTimeout(300)
  assert.equal(page.net.asked.filter(op=>op==='login').length,1)
  delete page.net.stub.login

  // Meanwhile there are more people than the page counted before the login.
  await reads(page,'#entry .count',/^지금 3명이/)
  page.net.stub.count={count:41}
  await page.fill('#entrySecret','long-enough')
  await page.click('#entry form .accent')
  await page.waitForSelector('#people li')
  await page.evaluate(()=>{
    const count=document.querySelector('#entry .count'),look=()=>{if(count.checkVisibility())shown.push(count.textContent)}
    window.shown=[]
    new MutationObserver(look).observe(document.querySelector('#picker'),{subtree:true,childList:true,attributes:true,characterData:true})
  })
  await page.click('#account')
  await page.click('#profile .exit')
  await reads(page,'#entry .count',/^지금 41명이/)
  assert.ok(await page.evaluate(()=>shown.length&&shown.every(text=>/41명/.test(text))),'An old number was on screen')
  // Signed out in another tab.
  await page.fill('#entrySecret','long-enough')
  await page.click('#entry form .accent')
  await page.waitForSelector('#people li')
  const {value}=(await page.context().cookies()).find(({name})=>name==='dmf')
  await account({op:'logout'},'dmf='+value)
  await reads(page,'#entryError',/^로그아웃되었습니다\. 다시 로그인해 주세요\.$/)
  await page.context().close()
  console.log('Refusals at the right field, one login for a held key, count and words after a logout OK')
}

async function entryWait(){
  const page=await open(null,{stub:{count:{count:0}}})
  await reads(page,'#entry .count',/없습니다/)
  for(const [width,height] of [[568,320],[667,331],[844,390],[320,568],[390,844]]){
    await page.setViewportSize({width,height})
    const go=await page.locator('#entry .go').boundingBox()
    assert.ok(go.y+go.height<=height,'The sign-up button fits '+width+'x'+height)
  }
  await page.fill('#entryName','대기중')
  await page.fill('#entrySecret','long-enough')
  let fail
  page.net.doomed.join=new Promise(done=>{fail=done})
  await page.press('#entrySecret','Enter')
  await until(()=>page.net.asked.includes('join'),'a slow sign-up')
  assert.ok(await page.isDisabled('#entry [data-op=login]'))
  assert.ok(!await page.isEditable('#entryName'))
  await page.click('#cpu')
  fail()
  await reads(page,'#entryError',/서버에 연결할 수 없습니다/)
  assert.ok(await page.isVisible('#start'))
  await page.click('#online')
  assert.ok(await page.isEditable('#entryName'))
  assert.ok(!await page.isDisabled('#entry [data-op=login]'))
  assert.equal(await page.inputValue('#entryName'),'대기중')
  assert.match(await text(page,'#entry .why'),/로그인 없이/)
  await page.context().close()
}

async function guideKeys(){
  const page=await open(null)
  await page.click('#study')
  await page.click('#guide .faces button:nth-child(8)')
  const rows=page.locator('#guide .row')
  await page.keyboard.press('ArrowDown')
  assert.equal(await rows.nth(1).getAttribute('aria-pressed'),'true')
  await page.keyboard.press('ArrowUp')
  assert.equal(await rows.first().getAttribute('aria-pressed'),'true')
  for(let i=0;i<2;i++){
    await page.click('#guide .controls')
    await reads(page,'.primer',/뇌운 대방전/)
    await page.waitForTimeout(550)
    await page.keyboard.press('Escape')
    assert.ok(await page.isHidden('.primer'))
    assert.ok(await page.isVisible('#guide'))
    assert.equal(await rows.first().getAttribute('aria-pressed'),'true')
  }
  await page.context().close()
}

// The line is gone and the page must not pretend otherwise. What the button
// says is what the next press takes back, and a promise is kept or withdrawn.
async function outage(){
  const [me,other]=await names('끊','나','너'),page=await open(me,{clock:true})
  await other.line()
  await until(()=>other.sees(me)==='idle','the page is in the lobby')
  // A logout that cannot reach the server.
  page.net.cut=true
  await page.click('#account')
  await page.click('#profile .exit')
  await reads(page,'#invite .notice',/서버에 연결할 수 없습니다/)
  assert.equal(await page.getAttribute('#people','data-link'),'down')
  await page.keyboard.press('Escape')
  await reads(page,'#people .note p',/^연결이 끊겼습니다\. 다시 접속하는 중입니다\.$/)
  await page.click('#start')
  await reads(page,'#start',/상대 찾는 중/)
  await reads(page,'#people .note p',/접속하면 이어서 상대를 찾습니다\.$/)
  await page.click('#start')
  await reads(page,'#start',/대전 시작/)
  await reads(page,'#people .note p',/접속하는 중입니다\.$/)
  await page.click('#start')
  await reads(page,'#start',/상대 찾는 중/)
  await page.plug()
  await until(()=>other.sees(me)==='waiting','the search starts with the line')
  await reads(page,'#start',/상대 찾는 중/)
  // A short break is bridged, one of more than a minute ends the search.
  await page.unplug()
  await page.waitForSelector('#people[data-link=down]')
  await reads(page,'#start',/상대 찾는 중/)
  await page.plug()
  await until(()=>other.sees(me)==='waiting','the search goes on')
  await page.waitForSelector('#people[data-link=live]')
  await page.unplug()
  await page.waitForSelector('#people[data-link=down]')
  await page.clock.fastForward(61_000)
  await reads(page,'#start',/대전 시작/)
  await reads(page,'#people .note p',/접속하는 중입니다\.$/)
  await reads(page,'#invite .notice',/상대 찾기를 멈췄습니다/)
  await until(()=>!other.sees(me),'the server forgets the page')
  await page.plug()
  await until(()=>other.sees(me)==='idle','the page is back')
  await page.waitForTimeout(300)
  assert.equal(other.sees(me),'idle')
  // What arrives while nobody looks is still there for whoever comes back.
  const show=on=>page.evaluate(on=>{
    Object.defineProperty(document,'hidden',{value:!on,configurable:true})
    document.dispatchEvent(new Event('visibilitychange',{bubbles:true}))
  },on)
  await page.locator('#people li button',{hasText:other.name}).click()
  await page.click('#profile .act .accent')
  await until(()=>other.last.invite,'the challenge arrives')
  await show(false)
  other.say('answer',{from:me.id,yes:false})
  await reads(page,'#invite .notice',/거절/)
  await page.clock.runFor(8000)
  assert.ok(await page.isVisible('#invite .notice'))
  await show(true)
  await page.clock.runFor(6000)
  assert.ok(!await page.isVisible('#invite .notice'))
  // A new version ends it as well: nothing survives loading the page again.
  await page.click('#start')
  await until(()=>other.sees(me)==='waiting','the search starts')
  for(const op of ['lobby','sync'])page.net.stub[op]={error:'-',code:'version'}
  await page.unplug()
  page.net.cut=false
  await page.waitForSelector('#people .note button')
  assert.equal(await text(page,'#people .note p'),'새 버전이 나왔습니다. 새로고침하면 바로 접속합니다.')
  await reads(page,'#start',/대전 시작/)
  await page.context().close()
  other.leave()
  console.log('Failed logout, broken lines, promises and a new version OK')
}

// A phone in a network without WebSockets goes to sleep during a search. The
// server drops it, and the search has to go on when it wakes.
async function nap(){
  const [me,other]=await names('잠','나','너'),page=await open(me,{size:'390x844',touch:true,sockets:false,clock:true})
  await other.line()
  // Another fighter, chosen while the line was down.
  await page.unplug()
  await page.waitForSelector('#people[data-link=down]')
  await page.click('#choices button:nth-child(7)')
  await page.plug()
  await until(()=>other.last.people.find(({id})=>id===me.id)?.fighter===7,'the server knows the fighter')
  await page.click('#start')
  await until(()=>other.sees(me)==='waiting','the search starts')
  await page.evaluate(()=>{
    const start=document.querySelector('#start')
    window.labels=[]
    new MutationObserver(()=>labels.push(start.textContent)).observe(start,{subtree:true,childList:true,characterData:true})
  })
  skipped+=13_500
  await until(()=>!other.sees(me),'the server forgets the page')
  await page.clock.fastForward(13_500)
  await until(()=>other.sees(me)==='waiting','the search goes on')
  await reads(page,'#start',/상대 찾는 중/)
  assert.ok(await page.evaluate(()=>labels.length&&labels.every(label=>/상대 찾는 중/.test(label))),'The button flickers')
  assert.ok(!await page.isVisible('#invite'))
  // A night does not. Whoever opens the lid finds the button as it was before.
  skipped+=100_000
  await until(()=>!other.sees(me),'the server forgets the page again')
  await page.clock.fastForward(100_000)
  await reads(page,'#invite .notice',/상대 찾기를 멈췄습니다/)
  await reads(page,'#start',/대전 시작/)
  await until(()=>other.sees(me)==='idle','the page is back')
  await page.waitForTimeout(1500)
  assert.equal(other.sees(me),'idle')
  // A press after that counts, although its request is lost: it fails when a
  // socket has already taken over.
  let fail
  page.net.doomed.start=new Promise(done=>{fail=done})
  await page.click('#start')
  await until(()=>page.net.asked.includes('start'),'the search is asked for')
  page.net.sockets=true
  await page.evaluate(()=>{dispatchEvent(new Event('online'))})
  await until(()=>page.net.wired,'a socket takes over')
  fail()
  await until(()=>other.sees(me)==='waiting','the server hears of the search')
  await reads(page,'#start',/상대 찾는 중/)
  // Neither does a line that breaks again right after the nap end this search.
  await page.evaluate(()=>{labels.length=0;document.querySelector('#invite .notice')?.remove()})
  await page.unplug()
  await page.waitForSelector('#people[data-link=down]')
  await page.plug()
  await page.waitForSelector('#people[data-link=live]')
  await page.waitForTimeout(600)
  assert.equal(other.sees(me),'waiting')
  await reads(page,'#start',/상대 찾는 중/)
  assert.ok(await page.evaluate(()=>labels.every(label=>/상대 찾는 중/.test(label))&&!document.querySelector('#invite .notice')),'A new search ended with the old one')
  await page.context().close()
  other.leave()
  console.log('Without WebSockets a fighter reaches the server late, a search survives a nap but no night, and a lost request OK')
}

// What a screen reader is told about the line and the search.
async function voice(){
  const [me,other]=await names('말','나','너'),page=await open(me)
  await other.line()
  await page.evaluate(()=>{
    window.spoken=[]
    new MutationObserver(changes=>{
      for(const {target} of changes){
        const region=(target.closest?target:target.parentElement)?.closest('[role=status],[role=alert],[aria-live]')
        if(region?.textContent)spoken.push(region.textContent)
      }
    }).observe(document.body,{subtree:true,childList:true,characterData:true})
  })
  const hears=async(...lines)=>{
    await until(()=>page.evaluate(count=>spoken.length>=count,lines.length),lines.join(' '))
    assert.deepEqual(await page.evaluate(()=>spoken.splice(0)),lines)
  }
  await page.click('#start')
  await hears('상대를 찾는 중입니다.')
  await page.unplug()
  await hears('연결이 끊겼습니다. 다시 접속하는 중입니다. 접속하면 이어서 상대를 찾습니다.')
  await page.plug()
  await hears('상대를 찾는 중입니다.')
  await page.click('#start')
  await hears('상대 찾기를 멈췄습니다.')
  await page.unplug()
  await hears('연결이 끊겼습니다. 다시 접속하는 중입니다.')
  await page.plug()
  await hears('다시 접속했습니다.')
  other.say('ask',{to:me.id})
  await hears('말너님이 대전을 신청했습니다. '+roster[1].name+' · 0승 0패')
  await me.line()
  await hears('다른 창에서 접속해 이 창의 연결을 끊었습니다.')
  await page.context().close()
  me.leave();other.leave()
  console.log('Spoken words for the line, the search, a challenge and a second window OK')
}

// The banner over a match that goes on: everything a player reads stays in
// sight. Words on the orange are dark enough to read.
async function sight(){
  const crossing=roomy=>{
    // The longest combo there is, whether or not somebody has just hit.
    for(const feed of document.querySelectorAll('.hud-feed'))
      for(const [query,text] of Object.entries({'.hud-word':'저스트 가드','.hud-combo b':'12','.hud-combo span':'피해 100'}))
        feed.querySelector(query).textContent=text
    const box=query=>document.querySelector(query).getBoundingClientRect(),banner=box('#invite .challenge')
    const meets=r=>r.width&&Math.min(r.right,banner.right)-Math.max(r.left,banner.left)>1&&Math.min(r.bottom,banner.bottom)-Math.max(r.top,banner.top)>1
    const paused=!document.querySelector('#overlay').hidden
    const kept=paused?['#overlay section h1','#overlay .choices']:['.hp','.charge','.names','#seconds','#round','#pad .pad-key','header button',
      ...roomy?['.hud-word','.hud-combo']:[]]
    return [...kept.flatMap(query=>[...document.querySelectorAll(query)].filter(node=>meets(node.getBoundingClientRect())).map(()=>query)),
      ...banner.left<0||banner.right>innerWidth?['edge']:[],
      ...[...document.querySelectorAll('#invite button')].filter(node=>node.offsetHeight<34||node.scrollWidth>node.clientWidth).map(()=>'small button')]
  }
  const screens=[['맑','cpu',false,['1440x900','1280x720','1024x768']],
    ['밝','training',true,['390x844','360x640','320x568','844x390','844x320','740x300','667x375','640x280','768x1024']]]
  // Here either the combos or the heads of the fighters would lie below it.
  const tight=['360x640','320x568','768x1024']
  await Promise.all(screens.map(async([prefix,way,touch,sizes])=>{
    const [me,other]=await names(prefix,'은나','은이름이아주긴사람'),page=await open(me,{size:sizes[0],touch})
    await other.line(10)
    await page.click('#'+way)
    await page.click('#start')
    await page.waitForFunction(()=>!document.querySelector('#hud').hidden&&document.querySelector('#callout').hidden)
    other.say('ask',{to:me.id})
    await page.waitForSelector('#invite .challenge')
    for(const paused of [false,true]){
      if(paused)await page.click('#pause')
      for(const size of sizes){
        const [width,height]=size.split('x').map(Number)
        await page.setViewportSize({width,height})
        await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
        assert.deepEqual(await page.evaluate(crossing,!tight.includes(size)),[],'The banner at '+size+' in '+way+(paused?', paused':''))
      }
    }
    if(!touch)assert.deepEqual(await page.evaluate(()=>{
      const list=document.createElement('ol'),light=color=>{
        const [r,g,b]=color.match(/[\d.]+/g).map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4)
        return .2126*r+.7152*g+.0722*b
      }
      list.innerHTML='<li><em class="won">승</em></li>'
      document.querySelector('#profile').append(list)
      for(const query of ['#online','#p1'])document.querySelector(query).setAttribute('aria-pressed','true')
      document.querySelector('#start').classList.add('busy')
      // The colours themselves, not the way there.
      for(const query of ['#online','#p1','#start'])document.querySelector(query).style.transition='none'
      return ['#people .tag','#profile em.won','#invite .accent','#profile .act .accent','#online','#p1','#confirm','#start.busy'].filter(query=>{
        const {color,backgroundColor}=getComputedStyle(document.querySelector(query))
        const [a,b]=[light(color),light(backgroundColor)].sort((a,b)=>b-a)
        return (a+.05)/(b+.05)<4.5
      })
    }),[],'Words that are too faint')
    await page.context().close()
    other.leave()
  }))
  console.log('Banner clear of health, clock, combos and dialogs in twelve sizes, contrast OK')
}

// On a phone, while the search goes on next to everything else.
async function aside(){
  const [me,other]=await names('곁','뷁뷁뷁뷁뷁뷁뷁뷁뷁뷁뷁','나'),page=await open(me,{size:'390x844',touch:true,novice:true})
  await other.line()
  // Whoever has never played learns the keys before the first challenge goes out.
  await page.locator('#people li button',{hasText:other.name}).click()
  await page.click('#profile .act .accent')
  await page.waitForSelector('.primer')
  await page.waitForTimeout(700)
  assert.equal(other.last.invite,null)
  await page.touchscreen.tap(195,300)
  await until(()=>other.last.invite,'the challenge arrives')
  await reads(page,'#start',/응답을 기다리는 중/)
  // Not a double tap on the button that sent it.
  await page.waitForTimeout(700)
  await page.click('#start')
  await until(()=>!other.last.invite,'the challenge is taken back')
  assert.equal(await page.locator('.primer').count(),0)

  // The header says for how long it has searched, next to the longest name.
  const cut=()=>{
    const node=document.querySelector('#linkState'),text=node.getBoundingClientRect(),head=document.querySelector('header').getBoundingClientRect()
    return [/^상대 찾는 중 \d+:\d\d$/.test(node.textContent)?'':'says '+node.textContent,
      text.top<head.top||text.bottom>head.bottom?'higher than the header':'',node.scrollWidth>node.clientWidth+1?'wider than its place':'',
      ...[...document.querySelectorAll('header :is(.brand,button,a)')].map(other=>{
        const r=other.getBoundingClientRect()
        return r.width&&(r.right>innerWidth+1||r.left<text.right-1&&r.right>text.left+1)?'meets '+(other.id||other.className):''
      })].filter(Boolean)
  }
  const whole=async where=>{
    await reads(page,'#linkState',/상대 찾는 중/)
    for(const size of ['390x844','360x640','320x568','768x1024','844x390','667x375']){
      const [width,height]=size.split('x').map(Number)
      await page.setViewportSize({width,height})
      await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
      assert.deepEqual(await page.evaluate(cut),[],'The search clock in '+where+' at '+size)
    }
    await page.setViewportSize({width:390,height:844})
  }
  await page.click('#start')
  await until(()=>other.sees(me)==='waiting','the search starts')
  await page.click('#cpu')
  await whole('the CPU tab')
  await page.click('#study')
  await page.waitForSelector('#guide')
  await whole('the guide')
  await page.click('#exit')
  await page.click('#training')
  await page.click('#start')
  await page.waitForFunction(()=>!document.querySelector('#hud').hidden&&document.querySelector('#callout').hidden)
  await whole('practice')

  // One thumb stays on the pad, another finger presses something else.
  const cdp=await page.context().newCDPSession(page)
  const touch=(type,...points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y,id])=>({x,y,id}))})
  const middle=async(query,id)=>{
    const {x,y,width,height}=await page.locator(query).boundingBox()
    return [x+width/2,y+height/2,id]
  }
  const thumb=await middle('#pad .pad-wheel',1)
  const second=async query=>{
    const finger=await middle(query,2)
    await touch('touchStart',thumb,finger)
    await touch('touchEnd',finger)
  }
  await touch('touchStart',thumb)
  other.say('ask',{to:me.id})
  await page.waitForSelector('#invite .answers button')
  await second('#invite .answers button:first-child')
  await until(()=>/거절/.test(other.last.notice?.text),'the second finger refuses')
  await page.evaluate(()=>{
    window.presses=0
    document.querySelector('#pause').addEventListener('click',()=>presses++,true)
  })
  await second('#pause')
  await page.waitForSelector('#overlay:not([hidden])')
  await touch('touchEnd')
  await page.waitForTimeout(300)
  assert.deepEqual([await page.evaluate(()=>presses),await page.isVisible('#overlay')],[1,true])
  await page.context().close()
  other.leave()
  console.log('The keys before the first challenge, the search clock in every header, a second finger OK')
}

// The public ranking: empty or broken, then with records, for a visitor and a member.
async function board(){
  const [mia,longest]=await names('표','미아','가나다라마바사아자차카')
  const page=await open(null)
  await page.click('#ranks')
  await page.waitForURL('**/ranking.html')
  await reads(page,'#note',/아직 온라인 대전 기록이 없습니다/)
  const person=(place,user,wins,losses,fighter)=>({place,id:user.id,name:user.name,wins,losses,fighter})
  const ranking=[person(1,longest,1234,567,9),person(2,mia,3,1,10),...Array.from({length:30},(_,i)=>person(3+i,{id:9000+i,name:'player'+i},1,2+i,1+i%12))]
  page.net.stub.ranking={players:140,ranking,mine:null}
  await page.reload()
  await reads(page,'#note',/모두 140명 가운데 32명까지/)
  assert.ok(await page.locator('#mine').isHidden())
  assert.equal(await text(page,'#board tbody tr'),'1'+longest.name+'최강맥둥이123456769%')
  // Returning to the tab refreshes the records. A slower earlier request
  // must not hide a later success behind an error.
  let fail
  page.net.doomed.ranking=new Promise(done=>{fail=done})
  const refresh=()=>page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')))
  const before=page.net.asked.length
  await refresh()
  await until(()=>page.net.asked.length>before,'a ranking update')
  page.net.stub.ranking={players:140,ranking,mine:ranking[1]}
  delete page.net.doomed.ranking
  await refresh()
  await reads(page,'#mine',/미아 · 2위 · 3승 1패 · 승률 75%/)
  const failed=page.waitForEvent('requestfailed')
  fail()
  await failed
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(resolve)))
  assert.match(await text(page,'#note'),/모두 140명/)
  page.net.stub.ranking.players=141
  await page.click('#retry')
  await reads(page,'#note',/모두 141명/)
  page.net.stub.ranking.players=140
  assert.equal(await page.locator('#board .own').count(),1)
  for(const [width,height] of [[1280,720],[768,1024],[390,844],[320,568],[667,331]]){
    await page.setViewportSize({width,height})
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'The ranking fits '+width)
    assert.deepEqual(await page.$$eval('#board .who *',all=>all.filter(x=>x.scrollWidth>x.clientWidth+1||x.getBoundingClientRect().right>x.closest('td').getBoundingClientRect().right).map(x=>x.textContent)),[],'Names stay in their column at '+width)
    if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/ranking-'+width+'.png'})
  }
  page.net.cut=true
  await page.reload()
  await reads(page,'#note',/서버에 연결할 수 없습니다/)
  page.net.cut=false
  await page.click('#retry')
  await reads(page,'#note',/모두 140명/)
  // The link in the header of the game leaves room for everything else.
  const member=await open(longest)
  for(const [width,height] of [[1280,720],[1024,768],[821,1100],[768,1024],[844,390],[667,331],[568,320],[390,844],[360,640],[320,568]]){
    await member.setViewportSize({width,height})
    const boxes=await member.evaluate(()=>[...document.querySelectorAll('header .brand,nav>*')].filter(x=>x.offsetWidth).map(x=>{
      const {left,right}=x.getBoundingClientRect();return {id:x.id||'brand',left,right}}).sort((a,b)=>a.left-b.left))
    if(process.env.SHOTS)await member.screenshot({path:process.env.SHOTS+'/lobby-'+width+'.png'})
    boxes.forEach((b,i)=>assert.ok(b.left>=-.5&&b.right<=width+.5&&(!i||b.left>=boxes[i-1].right-.5),width+': '+JSON.stringify(boxes)))
  }
  console.log('The ranking empty, filled, broken and in five sizes, its link in ten headers OK')
}

const flows={answers,form,outage,voice,sight,aside,nap,board,entryWait,guideKeys}
try{
  const chosen=process.argv.slice(2),wanted=chosen.length?chosen:Object.keys(flows)
  for(const name of wanted)assert.ok(flows[name],'No such flow: '+name)
  const jobs=wanted.filter(name=>name!=='nap')
  // Two at a time: every page renders in software.
  await Promise.all([0,1].map(async()=>{while(jobs.length)await flows[jobs.shift()]()}))
  // Alone, because it moves the clock of everybody.
  if(wanted.includes('nap'))await nap()
  assert.deepEqual(errors,[])
}finally{
  await browser.close()
  await own.close()
}
