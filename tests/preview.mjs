import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { roster } from '../src/roster.js'
import { moves } from '../src/motion.js'
import { finisher, movesOf } from '../src/kits.js'
import { showcase } from '../src/showcase.js'
import { host } from './host.mjs'

// What is his own: the super move, his special moves and his other blows.
const listOf=id=>showcase(id).filter(({own})=>own!==undefined)

const own=process.argv[2]?null:await host()
const url=new URL('/roster.html',process.argv[2]||own.url).href
const executablePath=process.env.CHROME_PATH
const cpu=process.env.NO_WEBGL==='1'
const args=cpu?['--disable-webgl','--disable-gpu']:executablePath?
  ['--use-gl=angle','--use-angle=gl','--ignore-gpu-blocklist','--disable-gpu-sandbox','--disable-dev-shm-usage']:['--enable-unsafe-swiftshader']
const browser=await chromium.launch({executablePath,headless:cpu||!executablePath,args})
const errors=[]
async function open(width,height,mobile=false){
  const p=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile})
  p.on('pageerror',e=>errors.push(e.message))
  p.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  assert.equal((await p.goto(url)).status(),200)
  await p.waitForSelector('#fighters img')
  await p.waitForFunction(()=>[...document.images].every(img=>img.complete&&img.naturalWidth>0))
  await p.waitForSelector(cpu?'canvas.software':'#scene')
  assert.equal(await p.locator('#fighters button').count(),12)
  assert.equal(await p.locator('#actions button').count(),showcase(1).length)
  assert.equal(await p.isVisible('canvas.software'),cpu)
  assert.ok(!await p.isVisible('#error'))
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  return p
}
try{
  const p=await open(1280,800)
  const pressed=selector=>p.getAttribute(selector,'aria-pressed')
  await p.click('#play')
  assert.equal(await p.getAttribute('#play','aria-label'),'재생')
  const pictures=new Set()
  for(const {id,name} of roster){
    await p.locator('#fighters button').nth(id-1).click()
    assert.equal(await p.textContent('#name'),name)
    assert.equal(await p.getAttribute('#fighters [aria-pressed=true]','aria-label'),name)
    assert.equal(Number(new URL(p.url()).searchParams.get('fighter')),id)
    assert.equal(await p.getAttribute('#battle','href'),'/?fighter='+id)
    pictures.add((await p.locator(cpu?'canvas.software':'#scene').screenshot()).toString('base64'))
  }
  assert.equal(pictures.size,12)
  await p.keyboard.press('ArrowRight')
  assert.equal(await p.textContent('#name'),roster[0].name)
  await p.keyboard.press('ArrowLeft')
  assert.equal(await p.textContent('#name'),roster.at(-1).name)
  await p.click('#closeup')
  assert.equal(await pressed('#closeup'),'true')
  await p.click('#spin')
  assert.equal(await pressed('#spin'),'true')
  const stage=p.locator(cpu?'canvas.software':'#scene')
  const b=await stage.screenshot()
  await p.waitForTimeout(260)
  assert.ok(!b.equals(await stage.screenshot()),'camera should move even during pause')
  await p.click('#reset')
  assert.equal(await pressed('#closeup'),'false')
  assert.equal(await pressed('#spin'),'false')
  await p.click('#expand')
  assert.ok(!await p.isVisible('aside'))
  await p.keyboard.press('Escape')
  assert.ok(await p.isVisible('aside'))
  await p.click('#compare')
  assert.ok(!await p.isVisible('aside'))
  assert.equal(await p.locator('#lineup button:visible').count(),12)
  assert.equal(new URL(p.url()).searchParams.get('compare'),'1')
  await p.reload()
  await p.waitForSelector('#lineup button')
  await p.waitForFunction(()=>document.querySelector('#lineup').style.getPropertyValue('--columns')!=='')
  const first=await stage.screenshot()
  await p.waitForTimeout(250)
  assert.ok(!first.equals(await stage.screenshot()))
  const last=roster.length
  assert.deepEqual(listOf(last).map(({name})=>name).toSorted(),movesOf(last).map(({name})=>name).toSorted())
  for(const [i,m] of showcase(last).entries()){
    await p.locator('#actions button').nth(i).click()
    assert.equal(await p.textContent('#actions [aria-pressed=true] span'),m.name)
    // Side by side everybody shows what stands at the same place of his own list.
    if(m.own!==undefined)assert.deepEqual(await p.locator('#lineup small').allTextContents(),
      roster.map(({id})=>{const list=listOf(id);return list[m.own%list.length].name}))
  }
  await p.keyboard.press('6')
  await p.locator('#lineup button').last().click()
  assert.ok(await p.isVisible('aside'))
  assert.equal(await p.textContent('#name'),roster.at(-1).name)
  assert.equal(await p.textContent('#actions [aria-pressed=true] span'),moves[5].name)
  // The wheel of a mouse gets to the end of the list.
  await p.locator('#actions').hover()
  const pushed=()=>p.evaluate(()=>document.querySelector('#actions').scrollLeft),start=await pushed()
  await p.mouse.wheel(0,500)
  await p.waitForFunction(old=>document.querySelector('#actions').scrollLeft>old+50,start)
  await p.click('#lab')
  await p.waitForSelector('#motions button')
  assert.equal(await p.textContent('#title'),moves[5].name)
  assert.equal(await p.textContent('#roster'),roster.at(-1).name)
  assert.equal(await p.getAttribute('#battle','href'),'/?fighter=12')
  await p.click('#active')
  assert.equal(await p.textContent('#current'),'21')
  // Zero walks through his own moves, the super move first.
  for(const m of listOf(12).slice(0,3)){
    await p.keyboard.press('0')
    assert.equal(await p.textContent('#title'),m.name)
    assert.equal(await p.getAttribute('#scrub','max'),String(m.frames))
    assert.equal(await p.isVisible('#active'),!!m.active)
  }
  // The address keeps the move for whoever loads the page again.
  await p.reload()
  await p.waitForSelector('#motions button')
  assert.equal(await p.textContent('#title'),listOf(12)[2].name)
  await p.keyboard.press('1')
  assert.equal(await p.getAttribute('#scrub','max'),'192')
  // In the narrow list of the lab a name stays whole beside the longest motion.
  const {width,height}=p.viewportSize(),lab=p.url(),lines=()=>p.evaluate(()=>[...document.querySelectorAll('.special')].filter(row=>{
    const [name,way]=[...row.querySelectorAll('span,small')].map(el=>el.getBoundingClientRect())
    return name.height>24||name.right>way.left||way.right>row.getBoundingClientRect().right-4
  }).map(row=>row.title))
  for(const {id} of roster.filter(({id})=>finisher(id).command.length>8))for(const size of [[1366,768],[1010,700],[844,390],[781,768]]){
    await p.setViewportSize({width:size[0],height:size[1]})
    await p.goto(new URL('/lab.html?fighter='+id,lab).href)
    await p.waitForSelector('.special')
    await p.evaluate(()=>document.fonts.ready)
    assert.deepEqual(await lines(),[],'at '+size)
  }
  await p.setViewportSize({width,height})
  await p.goto(lab)
  await p.waitForSelector('#motions button')
  await p.click('#roster')
  await p.waitForSelector('#fighters img')
  assert.equal(await p.textContent('#name'),roster.at(-1).name)
  await p.keyboard.press('0')
  assert.equal(await p.textContent('#actionName'),finisher(12).name)
  assert.equal(await p.textContent('#technique'),listOf(12)[0].command)
  // The next fighter shows the same place of his own list, and how it is done.
  await p.keyboard.press('ArrowRight')
  assert.equal(await p.textContent('#actionName'),finisher(1).name)
  assert.equal(await p.textContent('#technique'),listOf(1)[0].command)
  await p.keyboard.press('0')
  assert.equal(await p.textContent('#actionName'),listOf(1)[1].name)
  await p.reload()
  await p.waitForSelector('#fighters img')
  assert.deepEqual([await p.textContent('#name'),await p.textContent('#actionName')],[roster[0].name,listOf(1)[1].name])
  await p.close()
  console.log('Roster selection, camera orbit, pause, fullscreen, motion controls, lab handoff and return OK')
  const m=await open(390,844,true)
  await m.tap('#compare')
  await m.waitForFunction(()=>document.querySelector('#lineup').style.getPropertyValue('--columns')==='3')
  await m.locator('#lineup button').nth(10).tap()
  assert.equal(await m.textContent('#name'),'Mahoraga')
  await m.locator('#actions button').last().tap()
  assert.equal(await m.textContent('#actionName'),listOf(11).at(-1).name)
  assert.equal(await m.getAttribute('#battle','href'),'/?fighter=11')
  await m.tap('#closeup')
  await m.locator('#actions button').nth(5).tap()
  assert.equal(await m.textContent('#actionName'),moves[5].name)
  assert.equal(await m.getAttribute('#closeup','aria-pressed'),'false')
  await m.tap('#expand')
  assert.ok(!await m.isVisible('aside'))
  await m.tap('#expand')
  for(const [width,height] of [[320,568],[360,740],[844,390],[820,1180],[1440,900]]){
    await m.setViewportSize({width,height})
    await m.waitForTimeout(150)
    // Only the list of moves goes on to the side. The one that plays is in sight.
    assert.deepEqual(await m.evaluate(()=>{
      const high=el=>el.scrollHeight>el.clientHeight+1,wide=el=>el.scrollWidth>el.clientWidth+1,[all,side,list]=[document.documentElement,document.querySelector('aside'),document.querySelector('#actions')]
      const a=list.getBoundingClientRect(),b=list.querySelector('[aria-pressed=true]').getBoundingClientRect()
      return [wide(all),high(all),wide(side),high(side),high(list),b.left<a.left-1||b.right>a.right+1]
    }),Array(6).fill(false),width+'x'+height)
  }
  assert.deepEqual(errors,[])
  console.log('Mobile selection, layout checks, images and browser errors OK')
}finally{
  await browser.close()
  await own?.close()
}
