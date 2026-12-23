// npm run test:battle            starts its own server with an empty database
// npm run test:battle -- <url>   tests a running one. It creates accounts there.
// DUEL_TRANSPORT=HTTP plays without WebSockets, WS insists on them.
// CHROME_PATH selects a locally installed browser. These checks deliberately
// use the software renderer so CI does not need a GPU or a display.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {createMatch,stepMatch} from '../src/combat.js'
import {roster} from '../src/roster.js'
import {techniques} from '../src/techniques.js'
import {nameOf} from '../src/guide.js'
import {host} from './host.mjs'

// Matches start in the last round, where fighter 4 falls at the first blow and
// fighter 8 survives one, so a whole match takes seconds.
const own=process.argv[2]?null:await host({begin(...ids){
  const s=createMatch(...ids)
  while(s.phase!=='fight')stepMatch(s,[0,0])
  for(const f of s.fighters){f.wins=1;f.hp=f.id===4?15:30}
  return s
}})
const url=new URL('/',process.argv[2]||own.url)
const browser=await chromium.launch({
  executablePath:process.env.CHROME_PATH,
  args:['--disable-webgl','--disable-gpu','--disable-dev-shm-usage']
})
const errors=[]

// Every page is a browser of its own: nothing is shared but the server.
async function open(href=url.href,{mobile=false,strict=true,novice=false}={}){
  const page=await browser.newPage({
    viewport:mobile?{width:390,height:844}:{width:1280,height:800},
    hasTouch:mobile,isMobile:mobile
  })
  page.setDefaultTimeout(15000)
  // The first visit waits for Vite to compile everything, long on a busy machine.
  page.setDefaultNavigationTimeout(60000)
  // The card with the keys is for people who have never seen it.
  if(!novice)await page.addInitScript(()=>localStorage.setItem('dmf.primer','1'))
  // As behind a proxy that does not pass the upgrade on.
  if(process.env.DUEL_TRANSPORT==='HTTP')await page.addInitScript(()=>{
    window.WebSocket=class{
      constructor(){setTimeout(()=>this.onclose?.(),50)}
      send(){}
      close(){}
    }
  })
  page.on('pageerror',e=>errors.push(e.message))
  if(strict){
    page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
    page.on('response',res=>{if(res.status()>=400)errors.push(res.status()+' '+res.url())})
  }
  const response=await page.goto(href)
  assert.equal(response.status(),200)
  await page.waitForSelector('#choices button',{state:'attached'})
  await page.evaluate(()=>document.fonts.ready)
  assert.equal(await page.locator('#choices button').count(),12)
  await page.waitForFunction(()=>Array.from(document.querySelectorAll('#choices img')).every(img=>img.naturalWidth))
  await page.waitForFunction(()=>{
    const surface=document.getElementById('arena')
    if(surface.clientHeight<100)return false
    const pixels=surface.getContext('2d').getImageData(surface.width>>1,0,1,surface.height).data
    return new Set(pixels).size>40
  })
  return page
}
const pressed=(p,sel)=>p.getAttribute(sel,'aria-pressed')
const reads=(p,query,pattern)=>p.waitForFunction(([q,source])=>
  new RegExp(source).test(document.querySelector(q)?.textContent||''),[query,pattern.source])
const hp=(p,i)=>p.locator('#fighter'+i+' .hp').getAttribute('aria-label')
const damaged=(p,i,below=100)=>p.waitForFunction(([i,below])=>
  parseFloat(document.querySelector('#fighter'+i+' .hp').style.getPropertyValue('--health'))<below,[i,below])
const fight=p=>p.waitForFunction(()=>!document.querySelector('#hud').hidden&&
  document.querySelector('#overlay').hidden&&document.querySelector('#callout').hidden)
async function fits(p){
  const overflow=await p.evaluate(()=>{
    const wide=[]
    if(document.documentElement.scrollWidth>innerWidth+1)wide.push('document')
    for(const el of document.querySelectorAll('button,input,#hud,#arena,#overlay section,#profile section,#invite')){
      const r=el.getBoundingClientRect()
      if(r.width&&(r.left< -1||r.right>innerWidth+1))wide.push(el.id||el.className||el.textContent)
    }
    return wide
  })
  assert.deepEqual(overflow,[],'Horizontal overflow at '+JSON.stringify(p.viewportSize())+' '+overflow)
}

const run=Date.now().toString(36).slice(-5)
async function join(page,name,secret='long-enough-'+run){
  await page.click('#entry [data-op=join]')
  await page.fill('#entryName',name)
  await page.fill('#entrySecret',secret)
  await page.click('#entry form .accent')
  await page.waitForSelector('#account:not([hidden])')
  await page.waitForSelector('#people li')
  return page
}
const row=(page,name)=>page.locator('#people li button',{hasText:name})
const state=(page,name,value)=>row(page,name).locator('[data-state="'+value+'"]').waitFor()

async function front(){
  const page=await open()
  assert.equal(await pressed(page,'#online'),'true')
  assert.ok(await page.isVisible('#entry'))
  assert.ok(!await page.isVisible('#start'),'There is nobody to fight before signing in')
  await fits(page)
  // Mistakes stay on screen with what was typed.
  await page.click('#entry [data-op=join]')
  await page.fill('#entryName','a')
  await page.fill('#entrySecret','longenough')
  await page.keyboard.press('Enter')
  await reads(page,'#entry [role=alert]',/2~12자/)
  await page.fill('#entryName','front'+run)
  await page.fill('#entrySecret','short')
  await page.keyboard.press('Enter')
  await reads(page,'#entry [role=alert]',/8자/)
  assert.equal(await page.inputValue('#entryName'),'front'+run)
  // Letters and Space are text here, not blows.
  assert.equal(await page.locator('#pad button.held').count(),0)
  await join(page,'front'+run)
  assert.ok(await page.isVisible('#start'))
  await reads(page,'#account',/0승 0패/)
  await page.reload()
  await page.waitForSelector('#account:not([hidden])')
  await page.click('#account')
  await page.click('#profile .exit')
  await page.waitForSelector('#entryName')
  assert.ok(!await page.isVisible('#account'))
  await page.click('#entry [data-op=login]')
  await page.fill('#entryName','FRONT'+run)
  await page.fill('#entrySecret','not the password')
  await page.keyboard.press('Enter')
  await reads(page,'#entry [role=alert]',/맞지 않습니다/)
  await page.fill('#entrySecret','long-enough-'+run)
  await page.keyboard.press('Enter')
  // While it is hidden the button still carries the text of the last visit.
  await page.waitForSelector('#account:not([hidden])')
  await reads(page,'#account',new RegExp('front'+run))
  // The server turns away a page that is older than itself.
  const outdated={error:'outdated',code:'version'}
  if(process.env.DUEL_TRANSPORT==='HTTP')await page.route('**/api/lobby',route=>route.fulfill({json:outdated}))
  else await page.routeWebSocket('**/duel',ws=>ws.onMessage(()=>ws.send(JSON.stringify(outdated))))
  await page.reload()
  await reads(page,'#people .note',/새 버전/)
  assert.equal(await page.textContent('#people .note button'),'새로고침')
  await page.close()
  // Addresses from before the game moved to the root still work.
  const old=await open(new URL('/battle.html?fighter=8',url).href)
  assert.equal(await old.textContent('#name0'),roster[7].name)
  await old.close()
  console.log('Sign-up, mistakes, reload, logout, login, an outdated page and old addresses OK')
}

async function choose(){
  const page=await open(url.href+'?fighter=8')
  assert.equal(await page.textContent('#name0'),roster[7].name)
  await page.click('#cpu')
  assert.equal(await page.locator('#start').evaluate(el=>getComputedStyle(el).opacity),'1','No server is needed here')
  await fits(page)
  for(const {id,name} of roster){
    await page.locator('#choices button').nth(id-1).click()
    assert.equal(await page.textContent('#name0'),name)
    assert.equal(await page.textContent('#skill'),techniques[id-1].name)
    assert.equal(await page.textContent('#guardName'),techniques[id-1].guard)
    assert.ok(await page.textContent('#guardDesc'))
  }
  // The same without a mouse.
  await page.locator('#choices button').nth(0).click()
  for(const key of ['ArrowRight','ArrowDown','ArrowDown','ArrowLeft'])await page.keyboard.press(key)
  assert.equal(await page.textContent('#name0'),roster[6].name)
  await page.locator('#choices button').nth(7).click()
  await page.keyboard.press('Enter')
  assert.equal(await pressed(page,'#p2'),'true')
  await page.locator('#choices button').nth(3).click()
  assert.equal(await page.textContent('#name1'),roster[3].name)
  await page.click('#difficulty button:first-child')
  await page.click('#sound')
  await page.locator('#mixer input').nth(1).fill('25')
  await page.click('#mixer [role=switch]')
  assert.ok(await page.isVisible('#sound.off'))
  await page.reload()
  await page.click('#cpu')
  assert.equal(await page.textContent('#name1'),roster[3].name)
  assert.equal(await pressed(page,'#difficulty button:first-child'),'true')
  assert.ok(await page.isVisible('#sound.off'))
  assert.equal(await page.locator('#mixer input').nth(1).inputValue(),'25')
  await page.locator('#choices button').nth(7).press('Enter')
  assert.equal(await pressed(page,'#p2'),'true')
  await page.keyboard.press('Enter')
  await page.waitForSelector('#hud')
  assert.equal(await page.textContent('#fighter1 .names b'),roster[3].name)
  await reads(page,'#fighter1',/CPU/)
  await page.close()
  console.log('All twelve choices, keyboard only and kept settings OK')
}

async function solo(){
  const page=await open(url.href+'?fighter=8',{novice:true})
  await page.click('#cpu')
  await page.click('#difficulty button:first-child')
  await page.click('#start')
  // The match waits until a newcomer has seen the keys, once and never again.
  await page.waitForSelector('.primer')
  await page.waitForTimeout(400)
  assert.ok(!await page.isVisible('#hud'))
  await page.keyboard.press('Space')
  await fight(page)
  assert.equal(await page.locator('.primer').count(),0)
  await page.click('#exit')
  await page.click('#back')
  await page.click('#start')
  await fight(page)
  await page.keyboard.down('Space')
  await page.waitForSelector('#key-special.empty')
  await page.keyboard.up('Space')
  // The CPU guards and dodges as it likes. Go after it until a blow gets through.
  await page.keyboard.down('ArrowRight')
  const hit=damaged(page,1).then(()=>true)
  for(let i=0;!await Promise.race([hit,page.waitForTimeout(90)]);i++)await page.keyboard.press('zas'[i%3])
  await page.keyboard.up('ArrowRight')
  const commands={ArrowRight:'right',ArrowDown:'down',ArrowUp:'up',ArrowLeft:'left',
    a:'jab',s:'cross',d:'hook',z:'front',x:'high',c:'guard'}
  for(const [key,move] of Object.entries(commands)){
    await page.keyboard.down(key)
    assert.ok(await page.isVisible('#key-'+move+'.held'),move+' key down')
    await page.keyboard.up(key)
    assert.ok(!await page.isVisible('#key-'+move+'.held'),move+' key up')
  }
  await page.keyboard.down('ArrowLeft')
  await page.keyboard.press('Escape')
  await page.waitForSelector('#overlay')
  assert.equal(await page.textContent('#message'),'일시 정지')
  assert.equal(await page.locator('#pad button.held').count(),0)
  await page.keyboard.up('ArrowLeft')
  // A hand still hammering the signature key must not answer the dialog.
  for(let i=0;i<4;i++)await page.keyboard.press('Space')
  const time=await page.textContent('#seconds')
  await page.waitForTimeout(1120)
  assert.ok(await page.isVisible('#overlay'))
  assert.equal(await page.textContent('#seconds'),time)
  await page.keyboard.press('Enter')
  await page.waitForFunction(t=>document.querySelector('#seconds').textContent!==t,time)
  await page.click('#exit')
  await page.click('#back')
  await page.waitForSelector('#picker')
  assert.ok(!await page.isVisible('#hud'))
  await page.close()
  console.log('CPU match, every key, pause and exit OK')
}

// Real touch pointers, not mouse events forwarded to mobile.
async function touch(page){
  const session=await page.context().newCDPSession(page)
  const center=async key=>{
    const r=await page.locator('#key-'+key).boundingBox()
    assert.ok(r&&r.y>=0&&r.y+r.height<=page.viewportSize().height+1,'Control outside viewport: '+key)
    return {x:r.x+r.width/2,y:r.y+r.height/2}
  }
  return {
    async hold(...keys){
      const points=[]
      for(const key of keys)points.push({...await center(key),id:points.length+1})
      await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points})
      await page.waitForFunction(n=>document.querySelectorAll('#pad button.held').length>=n,keys.length)
    },
    async lift(){
      await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      await page.waitForFunction(()=>document.querySelectorAll('#pad button.held').length===0)
    }
  }
}

async function online(){
  const names=['host'+run,'손님'+run]
  const [a,b]=await Promise.all([
    open(url.href+'?fighter=8').then(p=>join(p,names[0])),
    open(url.href+'?fighter=4',{mobile:true}).then(p=>join(p,names[1])),
  ])
  await Promise.all([state(a,names[1],'idle'),state(b,names[0],'idle')])
  await Promise.all([fits(a),fits(b)])
  // One alone waits, and may cancel. Two find each other.
  await a.click('#start')
  await reads(a,'#start',/찾는 중/)
  await state(b,names[0],'waiting')
  await a.click('#start')
  await reads(a,'#start',/대전 시작/)
  // Somebody who plays the computer meanwhile is fetched from there.
  await b.tap('#start')
  await state(a,names[1],'waiting')
  await b.tap('#cpu')
  await b.tap('#start')
  await reads(b,'#fighter1',/CPU/)
  await a.click('#start')
  await Promise.all([a,b].map(p=>reads(p,'#versus',new RegExp(names.join('[^]*')+'|'+names.toReversed().join('[^]*')))))
  await Promise.all([fight(a),fight(b)])
  const label=(p,i)=>p.textContent('#fighter'+i+' .names em')
  const seat=await label(a,0)===names[0]?0:1
  for(const [i,p] of [a,b].entries()){
    assert.ok(!await p.isVisible('#pause'))
    assert.equal(await label(p,i?1-seat:seat),names[i])
    assert.match(await p.textContent('#linkState'),/^(WS|HTTP) .*ms$/)
    await fits(p)
  }
  const mode=(await a.textContent('#linkState')).split(' ')[0]
  if(process.env.DUEL_TRANSPORT)assert.equal(mode,process.env.DUEL_TRANSPORT)
  const fingers=await touch(b)
  await fingers.hold('down','guard')
  await fingers.lift()

  // The start is just out of reach, so the phone walks up first. Each screen
  // must show what the server decided.
  const full=parseFloat(await a.locator('#fighter'+seat+' .hp').evaluate(el=>el.style.getPropertyValue('--health')))
  await fingers.hold(seat?'right':'left')
  await b.waitForTimeout(400)
  await fingers.lift()
  await fingers.hold('special')
  await Promise.all([a,b].map(p=>damaged(p,seat,full)))
  await fingers.lift()
  // It knocks down. A key pressed on the ground does nothing.
  await b.waitForTimeout(1500)
  assert.equal(await hp(a,seat),await hp(b,seat))
  if(own){
    // The next one ends the match. Both agree on it, and it is written down.
    await a.keyboard.down('Space')
    await Promise.all([reads(a,'#message',/승리/),reads(b,'#message',/패배/)])
    await a.keyboard.up('Space')
    await reads(a,'#detail',/1승 0패/)
    await reads(b,'#detail',/0승 1패/)
    await fits(b)
    await a.click('#confirm')
    await reads(b,'#tagline',/재대결/)
    await b.tap('#confirm')
    await Promise.all([fight(a),fight(b)])
  }
  await b.setViewportSize({width:844,height:390})
  await fits(b)
  await fingers.hold('down','guard')
  await fingers.lift()

  // A reload is no way out of a match, it goes on where it was.
  await b.reload()
  await fight(b)
  await reads(b,'#linkState',/ms$/)
  // Leaving is, after a question.
  await a.click('#exit')
  await reads(a,'#message',/포기/)
  await a.click('#confirm')
  assert.ok(await a.isVisible('#hud'))
  await a.click('#exit')
  await a.click('#back')
  await a.waitForSelector('#picker')
  await reads(b,'#message',/승리/)
  await reads(b,'#detail',/떠났/)
  await b.tap('#back')
  await b.waitForSelector('#picker')
  const [mine,theirs]=own?[/1승 1패/,/1승 1패/]:[/0승 1패/,/1승 0패/]
  await Promise.all([reads(a,'#account',mine),reads(b,'#account',theirs)])
  await a.click('#online')
  await row(a,names[1]).click()
  await reads(a,'#profile',/기권/)
  assert.equal(await a.locator('#profile ol li').count(),own?2:1)
  await fits(a)
  await a.keyboard.press('Escape')
  assert.ok(!await a.isVisible('#profile'))
  await Promise.all([a.close(),b.close()])
  console.log('Random opponent over '+mode+', shared health, result, rematch, reload, giving up and record OK')
}

async function challenge(){
  const names=['자영'+run,'kim-'+run]
  const [a,b]=await Promise.all(names.map((name,i)=>open(url.href+'?fighter='+(i+3)).then(p=>join(p,name))))
  const ask=async(from,to)=>{
    await row(from,to).click()
    await from.click('#profile .act .accent')
    await reads(from,'#start',/응답을 기다리는 중/)
  }
  await state(a,names[1],'idle')
  await ask(a,names[1])
  await b.waitForSelector('#invite .answers')
  await reads(b,'#invite',new RegExp(names[0]))
  await b.click('#invite .answers button:first-child')
  await reads(a,'#invite',/거절/)
  await reads(a,'#start',/대전 시작/)
  // Whoever practises with a fighter from the guide goes on to play that one.
  await a.click('#study')
  await a.keyboard.press('ArrowLeft')
  await reads(a,'#guide h2',new RegExp(roster[1].name))
  await a.click('#guide .practice')
  await fight(a)
  await a.click('#exit')
  await a.click('#back')
  // The banner also reaches somebody in the middle of a CPU match, and a hand
  // on the keys must not answer it.
  await a.click('#cpu')
  await a.click('#start')
  await fight(a)
  await state(b,names[0],'solo')
  await ask(b,names[0])
  await a.waitForSelector('#invite .answers')
  for(const key of ['Space','Enter','a'])await a.keyboard.press(key)
  assert.ok(await a.isVisible('#invite .answers'))
  await a.click('#invite .answers .accent')
  await Promise.all([fight(a),fight(b)])
  await Promise.all([a,b].map(p=>reads(p,'#linkState',/ms$/)))
  for(const p of [a,b])assert.deepEqual((await p.locator('#hud .names b').allTextContents()).sort(),[roster[1].name,roster[3].name].sort())
  // Closing the window for good loses the match after a moment of patience.
  await a.close()
  await reads(b,'#linkState',/끊김/)
  await reads(b,'#message',/승리/)
  await reads(b,'#detail',/1승 0패/)
  await b.click('#back')
  await b.waitForSelector('#picker')
  await b.close()
  console.log('Challenge by name, refusal, acceptance during a CPU match, lost connection OK')
}

// An opponent waits neither for a reader of the card with the keys nor for a
// page that nobody looks at.
async function late(){
  const names=['새내기'+run,'고수'+run]
  const [a,b]=await Promise.all(names.map((name,i)=>open(url.href+'?fighter='+(i+5),{novice:!i}).then(p=>join(p,name))))
  const ask=async(from,to)=>{
    await row(from,to).click()
    await from.click('#profile .act .accent')
  }
  await a.click('#training')
  await a.click('#start')
  await a.waitForSelector('.primer')
  await ask(b,names[0])
  await a.click('#invite .answers .accent')
  await Promise.all([fight(a),fight(b)])
  assert.equal(await a.locator('.primer').count(),0)
  // What the card asked for, a key, belongs to the match now.
  await a.keyboard.press('z')
  await reads(a,'#linkState',/ms$/)
  await a.click('#exit')
  await a.click('#back')
  await reads(b,'#message',/승리/)
  await b.click('#back')

  // Nobody has read the card, so it is there again. A challenge lies above it.
  await a.click('#cpu')
  await a.click('#start')
  await a.waitForSelector('.primer')
  await ask(b,names[0])
  const yes=await a.waitForSelector('#invite .answers .accent')
  await a.waitForFunction(el=>{
    const r=el.getBoundingClientRect()
    return el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))
  },yes)
  await a.click('#invite .answers button:first-child')
  await reads(b,'#start',/대전 시작/)
  await a.waitForTimeout(400)
  await a.keyboard.press('Space')
  await fight(a)
  await a.click('#exit')
  await a.click('#back')

  // The one who was missing hears it differently from the one who waited.
  await a.evaluate(()=>Object.defineProperty(document,'hidden',{configurable:true,get:()=>true}))
  for(const p of [a,b]){
    await p.click('#online')
    await p.click('#start')
  }
  await b.waitForSelector('#overlay',{timeout:25000})
  await reads(b,'#detail',/상대가 들어오지 않아[^]*이어서 다른 상대를 찾고 있습니다/)
  await a.evaluate(()=>{
    delete document.hidden
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await reads(a,'#detail',/제때 들어오지 않아/)
  await Promise.all([a,b].map(p=>p.close()))
  console.log('The card gives way to an opponent, a challenge lies above it, a missed match is explained OK')
}

// The guide teaches by showing. Whatever is chosen plays on the stage, and the
// numbers beside it are measured by playing the moves, a little after the page
// has opened.
async function study(){
  const page=await open(url.href+'?fighter=8')
  const chapter=id=>page.waitForFunction(([name,id])=>document.querySelector('#guide h2')?.textContent===name&&
    new URL(location.href).searchParams.get('guide')===String(id),[roster[id-1].name,id])
  await page.click('#study')
  await chapter(8)
  assert.ok(!await page.isVisible('#picker')&&!await page.isVisible('#pad'))
  await page.waitForFunction(()=>{
    const all=query=>[...document.querySelectorAll('#guide '+query)]
    return all('.stats dd').length>3&&all('.stats dd,.combos small span').every(el=>/[1-9]/.test(el.textContent))&&
      all('.way').length>2&&all('.way').every(el=>el.matches('.yes,.no'))
  })
  await fits(page)
  // A row plays, and the caption lights up its keys at that moment.
  const combo=page.locator('#guide .combos button').first()
  await combo.click()
  assert.equal(await combo.getAttribute('aria-pressed'),'true')
  assert.equal(await page.textContent('#demoCaption strong'),await combo.locator('b').last().textContent())
  // A press lasts a few frames, so look at each of them.
  await page.waitForFunction(()=>document.querySelector('#demoCaption .press.now'))
  await page.waitForFunction(()=>document.querySelector('#demoCaption .press.done:not(.now)'))
  await page.keyboard.press('ArrowRight')
  await chapter(9)
  await page.locator('#guide .faces button').nth(3).click()
  await chapter(4)
  await page.keyboard.press('Escape')
  await page.waitForSelector('#picker')
  assert.ok(!page.url().includes('guide='))
  await page.close()

  // A chapter has an address, and leads on to practice with its fighter.
  const phone=await open(url.href+'?guide=4',{mobile:true})
  await phone.waitForSelector('#guide h2')
  assert.equal(await phone.textContent('#guide h2'),roster[3].name)
  await fits(phone)
  await phone.tap('#guide .practice')
  await phone.waitForSelector('#hud')
  assert.equal(await phone.textContent('#fighter0 .names b'),roster[3].name)
  await fits(phone)
  await phone.close()
  console.log('Guide: measured numbers, demonstrations, chapters, address and the way to practice OK')
}

async function practice(){
  const page=await open(url.href+'?fighter=8'),skill=techniques[7].name
  await page.click('#training')
  await reads(page,'#start',/연습 시작/)
  await page.click('#p2')
  await page.locator('#choices button').nth(3).click()
  await page.click('#start')
  await fight(page)
  const says=pattern=>reads(page,'#drill .last',pattern)
  const partner=async name=>{
    const button=page.locator('#drill .choice button',{hasText:name})
    await button.click()
    assert.equal(await button.getAttribute('aria-pressed'),'true')
  }
  assert.equal(await page.textContent('#fighter1 .names b'),roster[3].name)
  // A blow that lands is measured, listed and counted, and leaves no mark. The
  // signature move of this fighter reaches across only while the key is held.
  const blast=async result=>{
    await page.keyboard.down('Space')
    await says(new RegExp(skill+result))
    await page.keyboard.up('Space')
  }
  await blast('맞힘')
  await reads(page,'#drill .goals .count',/^1 \//)
  assert.match(await page.textContent('#inputs li'),/전용기/)
  await page.waitForFunction(()=>parseFloat(document.querySelector('#fighter1 .hp').style.getPropertyValue('--health'))===100)
  await fits(page)
  // The same against a partner who guards, from the starting places again.
  await partner('서서 막기')
  await page.keyboard.press('r')
  await page.waitForTimeout(300)
  await blast('막힘')
  // One who attacks. Nobody ever loses here.
  await partner('전용기')
  await says(new RegExp('상대의 '+techniques[3].name))
  await page.keyboard.press('Escape')
  await reads(page,'#message',/일시 정지/)
  await page.waitForTimeout(450)
  await page.keyboard.press('Enter')
  await page.waitForSelector('#overlay',{state:'hidden'})
  await page.click('#exit')
  await page.click('#back')
  await page.waitForSelector('#picker')
  assert.ok(!await page.isVisible('#drill')&&!await page.isVisible('#inputs'))
  await page.close()

  // On a phone the settings are a sheet over the stage, clear of the buttons.
  const phone=await open(url.href+'?fighter=8',{mobile:true})
  await phone.tap('#training')
  await phone.tap('#start')
  await fight(phone)
  const fingers=await touch(phone)
  await phone.tap('#drillToggle')
  await phone.waitForSelector('#drill.open')
  await fits(phone)
  await phone.locator('#drill .choice button',{hasText:'앉아 막기'}).tap()
  await phone.tap('#drillToggle')
  await phone.waitForSelector('#drill:not(.open)',{state:'attached'})
  await fingers.hold('special')
  await reads(phone,'#drill .last',new RegExp(skill))
  await fingers.lift()
  // The line under the clock lets see who jumps up there.
  await fingers.hold('up')
  await phone.waitForSelector('.outcome.faint')
  await fingers.lift()
  await phone.waitForSelector('.outcome:not(.faint)')
  // The result stays above the list when that moves up, and a dialog gets the
  // room of the sheet, also on the smallest phone.
  for(const size of [{width:390,height:844},{width:360,height:640},{width:844,height:390}]){
    await phone.setViewportSize(size)
    await phone.tap('#drillToggle')
    await phone.waitForSelector('#drill.open')
    const gap=await phone.evaluate(()=>{
      const sheet=document.querySelector('#drill')
      sheet.scrollTop=sheet.scrollHeight
      return sheet.querySelector('.last').getBoundingClientRect().top-sheet.getBoundingClientRect().top
    })
    assert.ok(Math.abs(gap)<2,'The result is '+gap+' px off at '+size.width)
    await phone.tap('#pause')
    await phone.waitForSelector('#overlay:not([hidden])')
    await phone.waitForTimeout(450)
    assert.ok(await phone.evaluate(()=>[...document.querySelectorAll('#overlay button')].filter(el=>el.checkVisibility()).every(el=>{
      const {left,top,width,height}=el.getBoundingClientRect()
      return el.contains(document.elementFromPoint(left+width/2,top+height/2))
    })),'A button of the dialog is out of sight at '+size.width)
    await phone.locator('#overlay button',{hasText:'계속하기'}).tap()
    await phone.waitForSelector('#overlay',{state:'hidden'})
    await phone.tap('#drillToggle')
    await phone.waitForSelector('#drill:not(.open)',{state:'attached'})
  }
  await phone.close()
  console.log('Practice: results, list of moves, partners, restart, pause and phone OK')
}

// A jump and a crouch are worth nothing without the attacks out of them. The
// practice panel tells what came out and whether it landed.
async function moves(){
  const lands=(p,move)=>reads(p,'#drill .last',new RegExp('^'+nameOf(move)+'맞힘'))
  const page=await open(url.href+'?fighter=1'),{keyboard}=page
  await page.click('#training')
  await page.click('#start')
  await fight(page)
  const again=async()=>{await keyboard.press('r');await page.waitForTimeout(200)}
  // The button follows the jump at once, or on the way down.
  for(const [key,wait,move] of [['s',60,'airpunch'],['z',60,'airkick'],['a',330,'airpunch'],['x',330,'airkick']]){
    await again()
    await keyboard.down('ArrowRight')
    await keyboard.down('ArrowUp')
    await page.waitForTimeout(wait)
    await keyboard.press(key)
    await keyboard.up('ArrowUp')
    await lands(page,move)
    await keyboard.up('ArrowRight')
  }
  for(const [key,move] of [['a','body'],['s','body'],['d','upper'],['z','lowkick'],['x','sweep']]){
    await again()
    // Until they touch, also on a machine that is too busy for every frame.
    await keyboard.down('ArrowRight')
    await page.waitForTimeout(1000)
    await keyboard.up('ArrowRight')
    await keyboard.down('ArrowDown')
    await keyboard.press(key)
    await lands(page,move)
    await keyboard.up('ArrowDown')
  }
  await page.close()

  // One thumb on the directions, the other on the buttons.
  const phone=await open(url.href+'?fighter=1',{mobile:true})
  await phone.tap('#training')
  await phone.tap('#start')
  await fight(phone)
  const session=await phone.context().newCDPSession(phone)
  const box=await phone.locator('.pad-wheel').boundingBox(),far=box.width*.36
  const thumb=angle=>({id:1,x:box.x+box.width/2+Math.cos(angle*Math.PI/180)*far,y:box.y+box.height/2-Math.sin(angle*Math.PI/180)*far})
  const button=async key=>{const r=await phone.locator('#key-'+key).boundingBox();return {id:2,x:r.x+r.width/2,y:r.y+r.height/2}}
  const touches=(type,...touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints})
  const [cross,high]=[await button('cross'),await button('high')]
  await touches('touchStart',thumb(45))
  await phone.waitForTimeout(90)
  await touches('touchStart',thumb(45),cross)
  await lands(phone,'airpunch')
  await touches('touchEnd')
  await phone.waitForTimeout(700)
  await touches('touchStart',thumb(0))
  await phone.waitForTimeout(1000)
  await touches('touchMove',thumb(270))
  await touches('touchStart',thumb(270),high)
  await lands(phone,'sweep')
  await touches('touchEnd')
  await phone.close()
  console.log('Attacks from a jump and a crouch with keys and thumbs OK')
}

// From the first screen into a match and back without anything but a gamepad.
async function gamepad(){
  const page=await browser.newPage({viewport:{width:1280,height:800}})
  page.setDefaultTimeout(15000)
  // The first visit waits for Vite to compile everything, long on a busy machine.
  page.setDefaultNavigationTimeout(60000)
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{
    const pad={connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))}
    navigator.getGamepads=()=>[pad]
    window.hold=(i,on)=>{pad.buttons[i].pressed=on}
  })
  const [accept,cancel,signature,start,down,right]=[0,1,7,9,13,15]
  // The page asks for its buttons once per frame.
  const frames=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(done)))))
  const hold=(i,on)=>page.evaluate(([i,on])=>hold(i,on),[i,on])
  const press=async i=>{await hold(i,true);await frames();await hold(i,false);await frames()}
  await page.goto(url.href+'?fighter=1')
  await page.waitForSelector('#choices button')
  await page.click('#cpu')
  await press(right);await press(down)
  assert.equal(await page.textContent('#name0'),roster[4].name)
  await press(accept)
  assert.equal(await pressed(page,'#p2'),'true')
  await press(accept)
  await page.waitForSelector('.primer')
  await page.waitForTimeout(400)
  await press(accept)
  await fight(page)
  await hold(signature,true)
  await page.waitForSelector('#key-special.empty')
  await hold(signature,false)
  // A player still hitting buttons has not answered the dialog.
  for(const answer of [accept,cancel]){
    await press(start)
    await page.waitForSelector('#overlay')
    await page.waitForTimeout(450)
    await press(answer)
    assert.ok(!await page.isVisible('#overlay'))
  }
  await page.click('#exit')
  await page.click('#back')
  await page.click('#study')
  await page.waitForSelector('#guide h2')
  const chapter=()=>Number(new URL(page.url()).searchParams.get('guide')),from=chapter()
  await press(right)
  assert.equal(chapter(),from%12+1)
  await press(cancel)
  await page.waitForSelector('#picker')
  await page.close()
  console.log('Choice, card, match, pause and guide with a gamepad OK')
}

const flows={front,choose,solo,moves,gamepad,study,practice,online,challenge,late}
try{
  const chosen=process.argv.slice(3)
  const jobs=(chosen.length?chosen:Object.keys(flows)).map(name=>flows[name])
  // Two at a time: every page renders in software.
  await Promise.all([0,1].map(async()=>{while(jobs.length)await jobs.shift()()}))
  assert.deepEqual(errors,[])
}finally{
  await browser.close()
  await own?.close()
}
