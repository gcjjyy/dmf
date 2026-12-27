// Each stage goes straight from the flight to the match. The schedule stays
// available separately for reviewing stamps and replaying completed stages.
import {chromium} from 'playwright'
import {host} from './host.mjs'
import assert from 'node:assert/strict'
const own=await host()
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--disable-webgl','--disable-gpu']})
const page=await browser.newPage({hasTouch:true,reducedMotion:'reduce'})
try{
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/circuit-check',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body class="reading playing"><header></header><main></main>'}))
  await page.goto(own.url+'circuit-check')
  await page.evaluate(async()=>{
    await import('/src/battle.css')
    const {storyBook}=await import('/src/story-panel.js')
    const {chapters}=await import('/src/story-script.js')
    const {tour}=await import('/src/world.js')
    const {roster}=await import('/src/roster.js')
    let arrivals=0
    const book=storyBook({arrive:()=>arrivals++,cue:()=>{}})
    const sheet=document.getElementById('storyJournal'),trail=sheet.querySelector('.trail')
    const flight=document.getElementById('flight')
    window.testView=()=>{
      let seen=0
      const bad=[]
      for(const {id} of roster){
        const route=chapters(id)
        for(let index=0;index<=route.length;index++){
          const done=index===route.length
          localStorage.setItem('dmf.story.3.'+id+'.1',JSON.stringify({index,cleared:done,stamps:21}))
          const chapter=book.read(id,1)
          const before=arrivals
          book.show(chapter)
          if(book.flying===done||book.open!==done)throw Error('unexpected flight or results')
          if(!done){
            const rival=roster[route[index].rival-1].name
            if(!flight.querySelector('.rival').textContent.includes(rival)||
              !flight.textContent.includes(tour[index].task))throw Error('wrong flight details')
            book.land()
            book.land()
            if(arrivals!==before+1||book.flying||book.open)throw Error('expected one match on arrival')
            book.itinerary(chapter)
          }else if(arrivals!==before)throw Error('unexpected extra fight')
          if(document.querySelector('#storyPanel,#flight img,#storyJournal :is(canvas,img,.cast,.pairing,.summary)'))
            throw Error('unexpected portrait or match card')
          if(!sheet.open||trail.querySelectorAll('button').length!==index||
            sheet.classList.contains('champion')!==done)throw Error('incorrect schedule')
          if(trail.scrollWidth>trail.clientWidth+1)throw Error('schedule too wide')
          for(const el of sheet.querySelectorAll('h2,.score,button')){
            if(!el.offsetWidth)continue
            if(trail.contains(el))el.scrollIntoView({block:'nearest'})
            const {left,right,top,bottom}=el.getBoundingClientRect()
            const middle=document.elementFromPoint((left+right)/2,(top+bottom)/2)
            if(left<-.5||top<0||bottom>innerHeight+.5||right>innerWidth+.5||!el.contains(middle)||el.scrollWidth>el.clientWidth+1)
              bad.push([id,index,el.id||el.textContent,Math.round(top),Math.round(bottom),middle?.id||middle?.className])
          }
          seen++
          book.hide()
        }
      }
      return {seen,bad}
    }
    await document.fonts.ready
  })
  let total=0,problems=0
  for(const [width,height] of [[320,568],[390,844],[568,320],[780,280],[844,390],[768,1024],[1280,800]]){
    await page.setViewportSize({width,height})
    const {seen,bad}=await page.evaluate(()=>window.testView())
    total+=seen;problems+=bad.length
    console.log(width,height,bad.length,'issues',bad.slice(0,3))
  }
  console.log(total,'screens checked')
  assert.deepEqual(errors,[])
  assert.equal(problems,0)
}finally{await browser.close();await own.close()}
