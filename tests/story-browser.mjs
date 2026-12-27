// The browser plays through the book with real match rules and a short clock.
// Only the test page sees the fixture below. The production build has no shortcut.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {host,patience} from './host.mjs'
import {roster} from '../src/roster.js'
import {tour} from '../src/world.js'

const own=await host()
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--disable-webgl','--disable-gpu']})
const errors=[]
try{
  const page=await browser.newPage({viewport:{width:1280,height:800}})
  page.setDefaultTimeout(20000*patience)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
  await page.route('**/src/battle.js*',async route=>{
    const response=await route.fetch()
    await route.fulfill({response,body:await response.text()+`
      window.lastSecond=winner=>{
        if(mode!=='story')throw Error('expected a story match')
        match.phase='fight'
        match.fighters.forEach((f,i)=>{f.wins=1;f.hp=winner===1-i?40:100})
        match.remaining=1
        stepMatch(match,[0,0])
        match.timer=1
      }
    `})
  })
  const text=id=>page.textContent('#'+id)
  const click=id=>page.click('#'+id)
  const scene=async index=>{
    if(index<tour.length){
      await page.waitForSelector('#flight')
      assert.equal(await text('destination'),tour[index].name)
      if(index!==0)await click('land')
    }
    await page.waitForSelector('#storyPanel')
    assert.match(await text('storyScene'),new RegExp(tour[Math.min(index,5)].venue))
    if(index<tour.length)assert.match(await text('storyPanel'),new RegExp(tour[index].task))
    assert.equal(await page.getAttribute('#storyPanel','data-index'),String(index))
    assert.ok(!await page.isVisible('#hud'))
    assert.ok(!await page.isVisible('#pad'))
    assert.equal(await page.locator('#storyPanel .speech').count(),index===6?1:2)
    assert.equal(await text('storyGo'),index===6?'처음부터 다시':'대전 시작')
  }
  const result=async winner=>{
    await page.waitForSelector('#hud')
    await page.evaluate(w=>window.lastSecond(w),winner)
    await page.waitForSelector('#overlay')
    assert.equal(await text('message'),['무승부','승리','패배'][1+winner])
  }
  await page.goto(own.url+'?fighter=8')
  await click('story')
  assert.equal(await page.getAttribute('#story','aria-pressed'),'true')
  assert.ok(!await page.isVisible('#sides'))
  assert.ok(await page.isVisible('#difficulty'))
  assert.equal(await text('name0'),roster[7].name)
  const rival=await text('name1')
  assert.notEqual(rival,roster[7].name)
  await page.locator('#choices button').nth(7).press('Enter')
  await scene(0)
  await click('flightReplay')
  await page.waitForSelector('#flight')
  await page.keyboard.press('Enter')
  await page.waitForSelector('#storyPanel')
  await page.keyboard.press('Enter')
  await page.waitForSelector('.primer')
  await page.waitForTimeout(500)
  await page.keyboard.press('Space')
  await page.waitForSelector('#hud')
  await page.waitForFunction(()=>document.querySelector('#callout').hidden&&document.querySelector('#seconds').textContent!=='60')
  assert.equal(await page.textContent('#fighter1 .names b'),rival)
  await page.keyboard.press('Escape')
  assert.equal(await text('message'),'일시 정지')
  await click('back')
  await click('start')
  await scene(0)
  await click('storyGo')
  for(const outcome of [1,-1]){
    await result(outcome)
    assert.equal(await text('confirm'),'다시 도전')
    await click('confirm')
  }
  await result(0)
  await click('back')
  assert.match(await text('start'),/제2장 이어하기/)
  await page.reload()
  await page.waitForSelector('#picker[data-way=story]')
  assert.match(await text('start'),/제2장 이어하기/)
  await page.click('#difficulty button:first-child')
  assert.match(await text('start'),/스토리 시작/)
  await page.click('#difficulty button:nth-child(2)')
  await page.click('#choices button:first-child')
  assert.match(await text('start'),/스토리 시작/)
  await page.locator('#choices button').nth(7).click()
  await click('start')
  const opponents=new Set([rival])
  for(let i=1;i<6;i++){
    await scene(i)
    await click('storyGo')
    await result(0)
    opponents.add(await page.textContent('#fighter1 .names b'))
    assert.equal(await text('confirm'),i===5?'엔딩 보기':'다음 도시')
    await click('confirm')
  }
  assert.equal(opponents.size,6)
  await scene(6)
  assert.equal(await page.locator('#storyPanel .trail button').count(),6)
  await page.locator('#storyPanel .trail button').nth(3).click()
  await scene(3)
  await click('storyGo')
  await result(0)
  assert.equal(await text('confirm'),'여정 복귀')
  await click('confirm')
  await scene(6)
  assert.ok(await page.isVisible('#storyPanel .trail .stamped'))
  await click('storyBack')
  assert.match(await text('start'),/엔딩 다시 보기/)
  await click('start')
  await scene(6)
  await click('storyGo')
  await scene(0)
  await page.keyboard.press('Escape')
  await click('cpu')
  await click('start')
  await page.waitForSelector('#hud')
  assert.ok(!await page.isVisible('#storyPanel'))
  await page.close()

  // A short phone still shows the last line above both controls. Storage
  // blocked by the browser must not stop somebody from reaching the next act.
  const mobile=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:320,height:568}})
  mobile.on('pageerror',e=>errors.push(e.message))
  await mobile.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}}))
  await mobile.goto(own.url+'?story=6')
  await mobile.tap('#start')
  await mobile.tap('#land')
  await mobile.waitForSelector('#storyPanel')
  await mobile.evaluate(()=>document.fonts.ready)
  assert.match(await mobile.textContent('#storyPanel .save'),/저장이 차단/)
  for(const [width,height] of [[320,568],[390,844],[568,320],[667,331],[780,280],[844,390]]){
    await mobile.setViewportSize({width,height})
    const fits=await mobile.evaluate(()=>{
      const line=document.querySelector('#storyPanel .speech:last-child p').getBoundingClientRect()
      const go=document.getElementById('storyGo').getBoundingClientRect()
      return line.bottom<=go.top&&go.bottom<=innerHeight&&go.right<=innerWidth
    })
    assert.ok(fits,'Story page at '+width+' × '+height)
  }
  await mobile.tap('#storyGo')
  await mobile.waitForSelector('.primer')
  await mobile.waitForTimeout(500)
  await mobile.tap('.primer button')
  await mobile.waitForSelector('#hud')
  await mobile.tap('#pause')
  await mobile.tap('#back')
  await mobile.waitForSelector('#picker[data-way=story]')
  await mobile.close()
  assert.deepEqual(errors,[])
  console.log('Story: opening, controls, real CPU play, pause, loss, draw, six flights and wins, resume, ending and restart OK')
}finally{
  await browser.close()
  await own.close()
}
