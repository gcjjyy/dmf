// Every flight must lead straight to the matchup. Test the portraits,
// one-line match background and controls on phones and desktop.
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
    const {chapters,ending}=await import('/src/story-script.js')
    const book=storyBook({portrait:id=>'/src/portraits/'+id+'.webp',cue:()=>{}})
    const panel=document.getElementById('storyPanel')
    const check=document.createElement('canvas')
    check.width=check.height=32
    const c=check.getContext('2d',{willReadFrequently:true})
    const distinct=new Set()
    function face(selector){
      const canvas=panel.querySelector(selector+' canvas')
      c.clearRect(0,0,32,32)
      c.drawImage(canvas,0,0,32,32)
      if(c.getImageData(16,10,1,1).data[3]<150)throw Error('missing face '+selector)
    }
    window.testView=()=>{
      let seen=0
      const bad=[]
      for(let id=1;id<=12;id++){
        const route=chapters(id)
        for(let index=0;index<=route.length;index++){
          const done=index===route.length
          localStorage.setItem('dmf.story.3.'+id+'.1',JSON.stringify({index,cleared:done,line:5,choices:'000'}))
          book.show(book.read(id,1))
          if(book.flying===done)throw Error('unexpected flight state')
          book.land()
          if(panel.hidden||!panel.classList.contains(done?'champion':'faceoff'))throw Error('missing match card')
          const script=done?ending(id):route[index]
          if(panel.querySelector('#storyHeading').textContent!==script.title||
            panel.querySelector('.summary').textContent!==(done?script.summary:script.stakes))throw Error('wrong matchup')
          if(panel.querySelector('.answers,.speaker,.dialogue,#storyLog,#storySkip'))throw Error('dialogue left in the circuit')
          if(panel.querySelectorAll('canvas').length!==(done?1:2))throw Error('wrong number of fighters')
          face('.lead')
          if(!index)distinct.add(check.toDataURL())
          if(!done)face('.guest')
          const all=panel.querySelectorAll('.summary,.mission,.rules,button,.pairing strong,#storyHeading,#storyScene')
          for(const el of all){
            if(!el.offsetWidth)continue
            const {left,right,top,bottom}=el.getBoundingClientRect()
            const middle=document.elementFromPoint((left+right)/2,(top+bottom)/2)
            if(left<-.5||top<0||bottom>innerHeight+.5||right>innerWidth+.5||!el.contains(middle)||el.scrollWidth>el.clientWidth+1)
              bad.push([id,index,el.id||el.textContent,Math.round(top),Math.round(bottom),middle?.id||middle?.className])
          }
          seen++
          book.hide()
        }
      }
      if(distinct.size!==12)throw Error('repeated character model')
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
