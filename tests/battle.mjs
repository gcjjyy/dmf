// Start the local Vite server before running. Pass a base URL to test a build.
// CHROME_PATH selects a locally installed browser. These checks deliberately
// use the software renderer so CI does not need a GPU or a display.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {roster} from '../src/roster.js'
import {techniques} from '../src/techniques.js'

const url=new URL('/battle.html',process.argv[2]||'http://127.0.0.1:5219/')
const browser=await chromium.launch({
  executablePath:process.env.CHROME_PATH,
  args:['--disable-webgl','--disable-gpu','--disable-dev-shm-usage']
})
const errors=[]
async function open(href,mobile=false){
  // Independent browser contexts ensure invitations work without sharing any
  // local state, cookies, persistent storage, session credentials or focus.
  const page=await browser.newPage({
    viewport:mobile?{width:390,height:844}:{width:1280,height:800},
    hasTouch:mobile,isMobile:mobile
  })
  page.setDefaultTimeout(10000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
  page.on('response',res=>{if(res.status()>=400)errors.push(res.status()+' '+res.url())})
  const response=await page.goto(href)
  assert.equal(response.status(),200)
  await page.waitForSelector('#choices button')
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
const observed=(p,query,value)=>p.waitForFunction(([q,text])=>document.querySelector(q)?.textContent===text,[query,value])
const hp=(p,i)=>p.locator('#fighter'+i+' .hp').getAttribute('aria-label')
const damaged=(p,i)=>p.waitForFunction(i=>{
  const val=document.querySelector('#fighter'+i+' .hp').style.getPropertyValue('--health')
  return parseFloat(val)<100
},i)
async function fight(p){
  await p.waitForSelector('#hud')
  await p.waitForFunction(()=>document.querySelector('#overlay').hidden&&
    document.querySelector('#callout').hidden&&Number(document.querySelector('#seconds').textContent)<60)
}
async function fits(p){
  const overflow=await p.evaluate(()=>{
    const wide=[]
    if(document.documentElement.scrollWidth>innerWidth+1)wide.push('document')
    for(const el of document.querySelectorAll('button, #hud, #arena, #overlay section')){
      const r=el.getBoundingClientRect()
      if(r.width&&(r.left< -1||r.right>innerWidth+1))wide.push(el.id||el.className)
    }
    return wide
  })
  assert.deepEqual(overflow,[],'Horizontal overflow at '+JSON.stringify(p.viewportSize())+' '+overflow)
}
async function cpu(){
  const page=await open(url.href+'?fighter=8')
  assert.equal(await page.textContent('#name0'),roster[7].name)
  await fits(page)
  for(const {id,name} of roster){
    const b=page.locator('#choices button').nth(id-1)
    await b.click()
    assert.equal(await page.textContent('#name0'),name)
    assert.equal(await page.textContent('#skill'),techniques[id-1].name)
    assert.equal(await page.textContent('#guardName'),techniques[id-1].guard)
  }
  await page.locator('#choices button').nth(7).click()
  await page.click('#p2')
  await page.locator('#choices button').nth(3).click()
  assert.equal(await page.textContent('#name1'),roster[3].name)
  await page.click('#difficulty button:first-child')
  assert.equal(await pressed(page,'#difficulty button:first-child'),'true')
  await page.click('#sound')
  assert.equal(await page.getAttribute('#sound','aria-label'),'소리 켜기')
  await page.click('#start')
  await page.waitForSelector('#hud')
  await page.keyboard.down('Space')
  await page.waitForSelector('#key-special.empty')
  await page.keyboard.up('Space')
  assert.equal(await page.textContent('#fighter1 .names b'),roster[3].name)
  assert.equal(await page.textContent('#fighter1 .names em'),'CPU')
  await damaged(page,1)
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
  const time=await page.textContent('#seconds')
  await page.waitForTimeout(1120)
  assert.equal(await page.textContent('#seconds'),time)
  await page.click('#confirm')
  await page.waitForFunction(t=>document.querySelector('#seconds').textContent!==t,time)
  await page.click('#exit')
  await page.click('#back')
  await page.waitForSelector('#picker')
  assert.ok(!await page.isVisible('#hud'))
  await page.close()
  console.log('All twelve choices, CPU difficulty, attack, keyboard, pause/resume, sound and exit OK')
}

// Two simultaneous real touch pointers, not mouse events forwarded to mobile.
async function touch(page,keys){
  const session=await page.context().newCDPSession(page)
  const points=[]
  for(const key of keys){
    const r=await page.locator('#key-'+key).boundingBox()
    assert.ok(r&&r.y>=0&&r.y+r.height<=page.viewportSize().height+1,'Control outside viewport: '+key)
    points.push({x:r.x+r.width/2,y:r.y+r.height/2,id:points.length+1})
  }
  const held=n=>page.waitForFunction(n=>document.querySelectorAll('#pad button.held').length===n,n)
  await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points})
  await held(keys.length)
  return {async lift(){
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    await held(0)
    await session.detach()
  }}
}
const touchGuard=async page=>(await touch(page,['down','guard'])).lift()

async function online(){
  const host=await open(url.href+'?fighter=8')
  await host.click('#online')
  await host.click('#start')
  await host.waitForSelector('#address')
  const invite=new URL(await host.inputValue('#address'))
  assert.equal(invite.origin,url.origin)
  assert.deepEqual([...invite.searchParams.keys()],['room'])
  assert.ok(invite.searchParams.get('room'))
  await host.click('#copy')
  await host.waitForFunction(()=>document.querySelector('#copy').textContent!=='복사')

  const guest=await open(invite.href,true)
  assert.equal(await pressed(guest,'#online'),'true')
  await fits(guest)
  await guest.locator('#choices button').nth(7).tap()
  await guest.tap('#start')
  await Promise.all([fight(host),fight(guest)])
  await fits(guest)
  for(const [seat,p] of [host,guest].entries()){
    assert.ok(!await p.isVisible('#pause'))
    assert.match(await p.textContent('#fighter'+seat+' .names em'),/나/)
    assert.match(await p.textContent('#linkState'),/^(WS|HTTP) .*ms$/)
  }
  const mode=(await host.textContent('#linkState')).split(' ')[0]
  if(process.env.DUEL_TRANSPORT)assert.equal(mode,process.env.DUEL_TRANSPORT)
  await touchGuard(guest)

  // Both characters have the long-range special, so the test can keep the
  // starting distance. It takes a held button, a tap gives the short palm.
  // Each client's HUD must show the server-confirmed hits.
  await host.keyboard.down('Space')
  await Promise.all([damaged(host,1),damaged(guest,1)])
  await host.keyboard.up('Space')
  assert.equal(await hp(host,1),await hp(guest,1))
  await guest.waitForTimeout(1500)
  const thumb=await touch(guest,['special'])
  await Promise.all([damaged(host,0),damaged(guest,0)])
  await thumb.lift()
  assert.equal(await hp(host,0),await hp(guest,0))

  await guest.setViewportSize({width:844,height:390})
  await fits(guest)
  await touchGuard(guest)
  await guest.tap('#exit')
  await guest.waitForSelector('#picker')
  await observed(host,'#message','대전 종료')
  assert.match(await host.textContent('#detail'),/나갔/)
  await host.click('#back')
  await host.waitForSelector('#picker')
  await host.click('#start')
  await host.waitForSelector('#address')
  assert.notEqual(await host.inputValue('#address'),invite.href)
  await host.click('#back')
  await host.waitForSelector('#picker')
  await Promise.all([host.close(),guest.close()])
  console.log('Two-player '+mode+' invite, shared health, portrait/landscape multi-touch and disconnect OK')
}
try{
  // A second argument, cpu or online, runs that half alone.
  const only=process.argv[3]
  if(only!=='online')await cpu()
  if(only!=='cpu')await online()
  assert.deepEqual(errors,[])
}finally{
  await browser.close()
}
