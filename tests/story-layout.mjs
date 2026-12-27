// Four modes share the character picker, even on a phone with the browser
// bars still showing. Each visible button should be readable and reachable.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {host,patience} from './host.mjs'

const own=await host()
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--disable-webgl','--disable-gpu']})
const errors=[]
try{
  for(const [touch,sizes] of [
    [false,[[1280,720],[1024,541],[800,600],[821,1100]]],
    [true,[[768,1024],[390,844],[360,745],[320,568],[844,390],[667,375],[640,304],[568,320],[780,280]]]
  ]){
    const page=await browser.newPage({isMobile:touch,hasTouch:touch})
    page.setDefaultTimeout(20000*patience)
    page.on('pageerror',error=>errors.push(error.message))
    await page.goto(own.url)
    await page.waitForSelector('#entry .go')
    await page.evaluate(()=>document.fonts.ready)
    assert.deepEqual(await page.locator('.modes button').evaluateAll(list=>list.map(el=>el.id)),['online','cpu','training','story'])
    for(const [width,height] of sizes){
      await page.setViewportSize({width,height})
      for(const mode of ['online','training','cpu','story']){
        const problems=await page.evaluate(mode=>{
          const tab=document.getElementById(mode)
          tab.click()
          const bad=[]
          if(tab.getAttribute('aria-pressed')!=='true')bad.push('wrong tab')
          if(document.querySelector('#itinerary').hidden!==(mode!=='story'))bad.push('wrong itinerary visibility')
          if(mode==='story'){
            if(document.querySelector('.picker-title h1').textContent!=='주인공 선택')bad.push('missing title')
            if(document.querySelector('#choices .p2')||!document.querySelector('#sides').hidden)bad.push('second player')
            if(document.querySelector('#difficulty').hidden||document.querySelector('#start').hidden)bad.push('missing controls')
            const box=query=>document.querySelector(query).getBoundingClientRect()
            if(box('#label1').left<box('#versus strong').right||box('#label1').right>box('#versus').right)bad.push('chapter label clipped')
          }
          const buttons=document.querySelectorAll('.modes button,#choices button,#sides button,#difficulty button,#start,#itinerary,#entry .go')
          for(const el of buttons){
            if(!el.checkVisibility())continue
            const {left,top,right,bottom}=el.getBoundingClientRect(),name=el.id||el.textContent
            if(left<-.5||top<-.5||right>innerWidth+.5||bottom>innerHeight+.5)bad.push(name+' outside the screen')
            if(!el.contains(document.elementFromPoint((left+right)/2,(top+bottom)/2)))bad.push(name+' covered')
            const label=el.querySelector('span')||el
            if(el.scrollWidth>el.clientWidth+1||label.scrollWidth>label.clientWidth+1)bad.push(name+' clipped')
          }
          return bad
        },mode)
        assert.deepEqual(problems,[],mode+' at '+width+'x'+height+' '+problems)
      }
    }
    // The player list takes more space than the form on some short screens.
    await page.click('#online')
    await page.fill('#entryName',touch?'휴대폰':'데스크톱')
    await page.fill('#entrySecret','long-enough')
    await page.click('#entry .go')
    await page.waitForSelector('#people li')
    for(const [width,height] of sizes){
      await page.setViewportSize({width,height})
      const button=await page.locator('#start').boundingBox()
      assert.ok(button.y+button.height<=height,'Online start at '+width+'x'+height)
    }
    await page.close()
  }
  assert.deepEqual(errors,[])
  console.log('All four modes fit desktop, tablet and mobile screens')
}finally{
  await browser.close()
  await own.close()
}
