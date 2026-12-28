// Play the circuit with real match rules and a short clock. Only the test page
// sees this fixture. The production build has no shortcut.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {host,patience} from './host.mjs'
import {roster} from '../src/roster.js'
import {chapters} from '../src/story-script.js'
import {tour} from '../src/world.js'
import {bout} from '../src/story-lines.js'

const own=await host()
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--disable-webgl','--disable-gpu']})
const errors=[]
async function journal(page,completed){
  const sheet=page.locator('#storyJournal[open]')
  await sheet.waitFor()
  assert.equal(await sheet.locator('img,canvas,.cast,.pairing,.speaker,.words,.summary,.answers').count(),0)
  assert.doesNotMatch(await sheet.textContent(),/[“”]/)
  assert.equal(await sheet.locator('.trail button').count(),completed)
  assert.deepEqual(await sheet.locator('.trail .goal').allTextContents(),tour.map(city=>city.task))
  assert.equal(await sheet.locator('#storyGo').isVisible(),completed===tour.length)
  assert.equal(await page.locator('#storyPanel,#storyLog,#storyAuto,#storySkip,#flightReplay,#resumeStory').count(),0)
  assert.ok(!await page.isVisible('#flight'))
}
// Either read every line of a scene or leave it at once.
async function hear(page,lines,read){
  const scene=page.locator('#storyScene.talking')
  await scene.waitFor()
  if(!read){
    // On its way out it may already be gone.
    await page.locator('#skipScene').dispatchEvent('click')
    return
  }
  for(const {text,seat} of lines){
    await page.waitForFunction(text=>document.querySelector('#storyScene .speech p')?.textContent===text,text)
    assert.equal(await scene.getAttribute('data-seat'),String(seat))
    assert.equal(await scene.locator('.bust img:visible').count(),2)
    assert.ok(await scene.locator('.bust img').evaluateAll(all=>all.every(img=>img.complete&&img.naturalWidth)))
    if(!await page.locator('#storyScene.ready').count())await page.keyboard.press('Enter')
    await page.waitForSelector('#storyScene.ready')
    await page.waitForTimeout(220)
    await page.keyboard.press('Enter')
  }
}
async function fly(page,hero,index,{skip='click',first=false,read=false}={}){
  const city=tour[index],{rival}=chapters(hero)[index],name=roster[rival-1].name
  const map=page.locator('#flight')
  await map.waitFor()
  assert.equal(await map.locator('#destination').textContent(),city.name)
  const info=await map.locator('.rival').textContent()
  assert.ok(info.includes(city.venue)&&info.includes(name),info)
  assert.ok((await map.textContent()).includes(city.task))
  assert.doesNotMatch(await map.textContent(),/[“”]/)
  assert.equal(await map.locator('img,.cast,.pairing,.speaker,.words,.summary,.answers').count(),0)
  assert.equal(await page.locator('#storyJournal[open],#hud:visible,#itinerary:visible,#storyGo:visible').count(),0)
  if(skip==='enter')await page.keyboard.press('Enter')
  else if(skip==='tap')await page.tap('#land')
  else if(skip==='click')await page.click('#land')
  if(first){
    await page.waitForSelector('.primer')
    assert.ok(!await map.isVisible())
    await page.waitForTimeout(500)
    if(skip==='tap')await page.tap('.primer button')
    else await page.keyboard.press('Space')
  }
  await page.waitForSelector('#storyScene.opening')
  assert.ok((await page.textContent('#storyScene .grudge')).includes(bout(hero,index).grudge))
  assert.ok(!await page.isVisible('#hud'))
  await hear(page,bout(hero,index).talk,read)
  await page.waitForSelector('#hud')
  assert.equal(await page.locator('#storyScene:visible,#storyPanel,#flight:visible,.primer,#storyJournal[open]').count(),0)
  // The match updates names on the first rendered frame after revealing HUD.
  await page.waitForFunction(rival=>document.querySelector('#fighter1 .names b')?.textContent===rival,name)
  return name
}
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
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('dmf.story.3.8.1')))
  const stops=page.locator('#storyJournal .trail button')
  const champion=async()=>{
    await page.waitForSelector('#storyJournal.champion[open]')
    await journal(page,tour.length)
    assert.equal(await text('storyGo'),'처음부터 다시')
    assert.equal(await text('storyBack'),'캐릭터 선택')
    assert.equal((await saved()).index,6)
    for(const [i,city] of tour.entries())assert.ok((await stops.nth(i).textContent()).includes(city.name))
  }
  const result=async(winner,index=0,read=false)=>{
    await page.waitForSelector('#hud')
    await page.evaluate(w=>window.lastSecond(w),winner)
    // Nobody has the last word after a draw.
    if(winner>=0)await hear(page,bout(8,index)[winner?'lost':'won'],read)
    await page.waitForSelector('#overlay')
    assert.ok(!await page.isVisible('#storyScene'))
    assert.equal(await text('message'),['무승부','승리','패배'][1+winner])
    assert.doesNotMatch(await text('detail'),/[“”]/)
  }
  await page.goto(own.url+'?fighter=8')
  await click('story')
  assert.equal(await page.getAttribute('#story','aria-pressed'),'true')
  assert.ok(!await page.isVisible('#sides'))
  assert.ok(await page.isVisible('#difficulty'))
  assert.equal(await text('start'),'스토리 시작')
  assert.equal(await text('name0'),roster[7].name)
  const rival=await text('name1')
  assert.notEqual(rival,roster[7].name)
  await click('itinerary')
  await journal(page,0)
  await page.keyboard.press('Escape')
  await page.waitForSelector('#storyJournal',{state:'hidden'})
  await page.locator('#choices button').nth(7).press('Enter')
  assert.equal(await fly(page,8,0,{skip:'auto',first:true,read:true}),rival)
  await page.waitForFunction(()=>document.querySelector('#callout').hidden&&document.querySelector('#seconds').textContent!=='60')
  await page.keyboard.press('Escape')
  assert.equal(await text('message'),'일시 정지')
  await click('back')
  await click('start')
  await fly(page,8,0,{skip:'enter'})
  for(const outcome of [1,-1]){
    await result(outcome,0,true)
    assert.equal(await text('confirm'),'다시 도전')
    assert.equal((await saved())?.index??0,0)
    await click('confirm')
  }
  await result(0,0,true)
  assert.equal(await text('confirm'),'다음 도시')
  assert.equal((await saved()).index,1)
  await click('back')
  assert.equal(await text('start'),'32강 이어하기')
  await page.reload()
  await page.waitForSelector('#picker[data-way=story]')
  assert.equal(await text('start'),'32강 이어하기')
  await page.click('#difficulty button:first-child')
  assert.equal(await text('start'),'스토리 시작')
  await page.click('#difficulty button:nth-child(2)')
  await page.click('#choices button:first-child')
  assert.equal(await text('start'),'스토리 시작')
  await page.locator('#choices button').nth(7).click()
  assert.equal(await text('start'),'32강 이어하기')

  // A lobby visit to a cleared city returns to the ongoing circuit.
  await click('itinerary')
  await journal(page,1)
  await stops.first().click()
  await fly(page,8,0)
  await result(0)
  assert.equal(await text('confirm'),'여정 복귀')
  assert.equal((await saved()).index,1)
  await click('confirm')
  const opponents=new Set([rival])
  for(let i=1;i<tour.length;i++){
    opponents.add(await fly(page,8,i))
    await result(0,i)
    assert.equal(await text('confirm'),i===5?'우승 기록':'다음 도시')
    assert.equal((await saved()).index,i+1)
    if(i===3){
      await click('back')
      assert.equal(await text('start'),'준결승 이어하기')
      await click('start')
    }else await click('confirm')
  }
  assert.equal(opponents.size,6)
  await champion()
  const record=await saved()
  assert.equal(record.cleared,true)
  assert.ok(record.stamps&(1<<3))
  for(const key of ['line','after','choices'])assert.ok(!(key in record))
  assert.ok(await stops.nth(3).locator('.goal.earned').isVisible())
  await click('closeItinerary')
  await page.waitForSelector('#picker[data-way=story]')
  assert.equal(await text('start'),'우승 기록')
  await click('start')
  await champion()
  await stops.nth(3).click()
  await fly(page,8,3)
  await result(0)
  assert.equal(await text('confirm'),'여정 복귀')
  await click('confirm')
  await champion()
  assert.deepEqual(await saved(),record)
  await click('storyBack')
  assert.equal(await text('start'),'우승 기록')
  await click('start')
  await champion()
  await click('storyGo')
  await fly(page,8,0)
  assert.deepEqual(await saved(),{...record,index:0})
  await page.keyboard.press('Escape')
  await click('back')
  await click('cpu')
  assert.ok(!await page.isVisible('#itinerary'))
  await click('start')
  await page.waitForSelector('#hud')
  assert.equal(await page.locator('#storyPanel,#flight:visible,#storyJournal[open]').count(),0)
  await page.close()

  // Storage failure belongs in the itinerary. It must never block the map
  // from handing control to the player on a small phone.
  const mobile=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:320,height:568}})
  mobile.on('pageerror',e=>errors.push(e.message))
  await mobile.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}}))
  await mobile.goto(own.url+'?story=6')
  await mobile.tap('#itinerary')
  await journal(mobile,0)
  await mobile.evaluate(()=>document.fonts.ready)
  assert.match(await mobile.textContent('#storyJournal'),/저장이 차단/)
  for(const [width,height] of [[320,568],[390,844],[568,320],[667,331],[780,280],[844,390]]){
    await mobile.setViewportSize({width,height})
    const fits=await mobile.evaluate(()=>{
      const el=document.getElementById('closeItinerary')
      const {top,bottom,left,right,width,height}=el.getBoundingClientRect()
      return width>0&&height>0&&top>=0&&left>=0&&bottom<=innerHeight+.5&&right<=innerWidth+.5&&
        el.contains(document.elementFromPoint(left+width/2,top+height/2))
    })
    assert.ok(fits,'Itinerary at '+width+' × '+height)
  }
  await mobile.tap('#closeItinerary')
  await mobile.tap('#start')
  await fly(mobile,6,0,{skip:'tap',first:true})
  await mobile.tap('#pause')
  await mobile.tap('#back')
  await mobile.waitForSelector('#picker[data-way=story]')
  await mobile.close()

  // A legacy checkpoint always points at the next opponent. Obsolete
  // choices and post-match bookmarks must not move it back one city.
  for(const old of [{},{line:4,choices:'101'},{after:true,line:2,choices:'101'}]){
    const returning=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'})
    returning.on('pageerror',e=>errors.push(e.message))
    await returning.addInitScript(data=>localStorage.setItem('dmf.story.3.1.1',
      JSON.stringify({index:5,cleared:false,stamps:7,...data})),old)
    await returning.goto(own.url+'?story=1')
    await returning.waitForSelector('#picker[data-way=story]')
    assert.equal(await returning.textContent('#start'),'결승 이어하기')
    await returning.click('#itinerary')
    await journal(returning,5)
    assert.equal(await returning.locator('.trail .goal.earned').count(),3)
    await returning.click('#closeItinerary')
    await returning.click('#start')
    await fly(returning,1,5,{skip:'auto',first:true})
    const state=await returning.evaluate(()=>JSON.parse(localStorage.getItem('dmf.story.3.1.1')))
    assert.equal(state.stamps,7)
    assert.equal(state.index,5)
    await returning.close()
  }
  assert.deepEqual(errors,[])
  console.log('Story flights, scenes before and after the matches, retries, six wins, lobby visits, legacy saves and restart OK')
}finally{
  await browser.close()
  await own.close()
}
