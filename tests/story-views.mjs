// Character poses, readable lines and usable choices on a wide or narrow stage.
import {chromium} from 'playwright'
import {host} from './host.mjs'
import assert from 'node:assert/strict'
const own=await host()
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--disable-webgl','--disable-gpu']})
const page=await browser.newPage({hasTouch:true,reducedMotion:'reduce'})
try{
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/novel-check',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body class="reading playing"><header></header><main></main>'}))
 await page.goto(own.url+'novel-check')
 await page.evaluate(async()=>{
  await import('/src/battle.css')
  const {storyBook}=await import('/src/story-panel.js')
  const {novelFor}=await import('/src/story-script.js')
  const {castCamera}=await import('/src/story-cast.js')
  const draw=castCamera()
  const check=document.createElement('canvas')
  check.width=check.height=32
  const c=check.getContext('2d',{willReadFrequently:true})
  const distinct=new Set()
  for(let i=1;i<=12;i++){
    for(const mood of ['neutral','ready','angry','shock','sad','think','smile']){
      const image=draw(i,mood,'lead')
      c.clearRect(0,0,32,32)
      c.drawImage(image,0,0,32,32)
      if(c.getImageData(16,10,1,1).data[3]<150)throw Error('missing face '+i+' '+mood)
      if(mood==='neutral')distinct.add(check.toDataURL())
    }
  }
  if(distinct.size!==12)throw Error('repeated character model')
  const book=storyBook({portrait:id=>'/src/portraits/'+id+'.webp',cue:()=>{}})
  // The episode header passes clicks through to the scene. Include its
  // title in hit testing here so a panel covering it would be detected.
  document.getElementById('storyHeading').style.pointerEvents='auto'
  // Use saved checkpoints to test the actual dialogue and every question
  // without waiting for hundreds of flights and matches.
  window.testView=()=>{
    let seen=0
    const bad=[]
    function check(id,index,what){
      seen++
      const all=document.querySelectorAll('#storyPanel .words p,#storyPanel button:enabled,.pairing strong,#storyHeading')
      if(what==='last'&&(!document.querySelector('#storyPanel.faceoff')||
        document.querySelector('.words p').textContent!==novelFor(id).bouts[index].stakes))throw Error('missing stakes')
      for(const el of all){
        if(!el.offsetWidth)continue
        const {left,right,top,bottom}=el.getBoundingClientRect()
        const middle=document.elementFromPoint((left+right)/2,(top+bottom)/2)
        if(left<-.5||top<0||bottom>innerHeight+.5||right>innerWidth+.5||!el.contains(middle)||el.scrollWidth>el.clientWidth+1)
          bad.push([id,index,what,el.id||el.textContent,Math.round(top),Math.round(bottom),middle?.id||middle?.className])
      }
    }
    for(let i=1;i<=12;i++){
      for(const stage of [0,1,2,3,4,5]){
        localStorage.setItem('dmf.story.3.'+i+'.1',JSON.stringify({index:stage,cleared:false,choices:'0'.repeat(Math.ceil(stage/2))}))
        book.show(book.read(i,1));book.land()
        check(i,stage,'pre')
        document.querySelector('#storySkip').click()
        if(stage%2===0){
          check(i,stage,'choice')
          document.querySelector('#storyPanel .answers button:last-child').click()
          check(i,stage,'reply')
          document.querySelector('#storySkip').click()
        }
        check(i,stage,'last')
        book.hide()
      }
      for(const choices of ['000','111']){
        localStorage.setItem('dmf.story.3.'+i+'.1',JSON.stringify({index:6,cleared:true,choices}))
        book.show(book.read(i,1))
        if(document.getElementById('storyHeading').textContent!==novelFor(i).titles[+choices[0]])throw Error('wrong ending '+i)
        check(i,6,choices)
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
