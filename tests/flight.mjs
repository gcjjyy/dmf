// Exercise all six routes at known animation times, independently of saves,
// round outcomes. The test page drives only the flight clock.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {host} from './host.mjs'
import {leg,tour} from '../src/world.js'
import {chapters} from '../src/story-script.js'
import {roster} from '../src/roster.js'

const app=await host()
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--disable-gpu','--disable-webgl']})
try{
  const page=await browser.newPage({deviceScaleFactor:2})
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  await page.route('**/flight-test.html',route=>route.fulfill({contentType:'text/html',body:
    '<!doctype html><body class="reading"><header></header><main></main>'}))
  await page.goto(app.url+'flight-test.html')
  const route=chapters(8)
  await page.evaluate(async route=>{
    await import('/src/battle.css')
    const {flight}=await import('/src/flight.js')
    const frames=new Map()
    let sequence=0
    window.requestAnimationFrame=fn=>{frames.set(++sequence,fn);return sequence}
    window.cancelAnimationFrame=id=>frames.delete(id)
    const events=[]
    const trip=flight({cue:name=>events.push(name),arrive:()=>events.push('arrive')})
    const canvas=document.querySelector('#flight canvas')
    const root=document.querySelector('#flight')
    window.openTrip=index=>{
      events.length=0
      trip.open({index,hero:8,rival:route[index].rival,count:6,script:route[index]})
    }
    window.closeTrip=trip.close
    window.atTime=ms=>{
      for(const [id,fn] of [...frames]){
        frames.delete(id)
        fn(ms)
      }
      return {
        events,active:trip.active,frames:frames.size,
        origin:root.querySelector('.flightRoute b').textContent,
        city:document.querySelector('#destination').textContent,
        round:document.querySelector('.flightNumber strong').textContent,
        venue:root.querySelector('.rival span').textContent,
        rival:root.querySelector('.rival b').textContent,
        task:root.querySelector('.flightGoal b').textContent,
        star:!!root.querySelector('.flightGoal svg'),
        hasIntro:!!root.querySelector('img,.flightTag span'),
        km:document.querySelector('#flight .distance b').textContent,
        fits:root.clientWidth===root.scrollWidth&&root.clientHeight===root.scrollHeight&&
          canvas.clientHeight>=125&&canvas.width===canvas.clientWidth*2&&document.activeElement.id==='land'
      }
    }
    window.snapshot=()=>{
      const thumbnail=document.createElement('canvas')
      const c=thumbnail.getContext('2d')
      c.drawImage(canvas,0,0,thumbnail.width,thumbnail.height)
      return thumbnail.toDataURL()
    }
  },route)
  const step=time=>page.evaluate(ms=>window.atTime(ms),time)
  const open=index=>page.evaluate(i=>window.openTrip(i),index)
  const snapshot=()=>page.evaluate(()=>window.snapshot())
  for(const [width,height] of [[1280,780],[768,1024],[320,568],[390,844],[480,320],[568,320],[844,390]]){
    await page.setViewportSize({width,height})
    for(const [i,city] of tour.entries()){
      await open(i)
      const start=await step(0)
      assert.equal(start.origin,leg(i).from.name)
      assert.equal(start.city,city.name)
      assert.equal(start.round,route[i].round)
      assert.equal(start.venue,city.country+' · '+city.venue)
      assert.equal(start.rival,roster[route[i].rival-1].name)
      assert.equal(start.task,city.task)
      assert.ok(start.star)
      assert.ok(!start.hasIntro)
      assert.equal(start.km,'0 km')
      const midway=await step(1555)
      assert.ok(midway.fits,city.id+' at '+width+'×'+height)
      assert.equal(midway.km,Math.round(leg(i).km/2).toLocaleString('ko-KR')+' km')
      if(width===1280){
        const before=await snapshot()
        const landed=await step(2600)
        assert.equal(landed.km,leg(i).km.toLocaleString('ko-KR')+' km')
        assert.deepEqual(landed.events,['confirm'])
        assert.ok(before!==await snapshot())
        const end=await step(3420)
        assert.deepEqual(end.events,['confirm','arrive'])
        assert.equal(end.frames,0)
        assert.ok(!end.active)
      }
    }
  }
  await page.setViewportSize({width:375,height:812})
  assert.ok((await step(1700)).fits)
  await page.evaluate(()=>window.closeTrip())
  const closed=await step(4000)
  assert.equal(closed.frames,0)
  assert.deepEqual(closed.events,[])
  for(const selector of ['#land','#flight canvas']){
    await open(0)
    await step(0)
    await page.click(selector)
    const skipped=await step(4000)
    assert.deepEqual(skipped.events,['arrive'])
    assert.equal(skipped.frames,0)
  }
  await page.emulateMedia({reducedMotion:'reduce'})
  await open(5)
  const first=await step(0)
  assert.equal(first.km,leg(5).km.toLocaleString('ko-KR')+' km')
  const still=await snapshot()
  await step(650)
  assert.ok(still===await snapshot())
  assert.deepEqual((await step(1150)).events,['confirm','arrive'])
  assert.deepEqual(errors,[])
  console.log('Six flights, high-DPI layouts, rotation, arrival, skip, cancellation and reduced motion OK')
}finally{
  await browser.close()
  await app.close()
}
