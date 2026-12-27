// The fight HUD, the pad and the control card in a real browser. The states are
// made up here with the game's own modules, so it needs a development server.
// It starts one unless it is given an address: node tests/hud.mjs [URL] [part…]
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {host,patience} from './host.mjs'

const own=process.argv[2]?null:await host()
const base=process.argv[2]||own.url
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--disable-webgl','--disable-gpu','--disable-dev-shm-usage']})
const phone={hasTouch:true,isMobile:true}
const screens={'320x568':phone,'390x844':phone,'844x390':phone,'768x1024':phone,'1280x720':{},'1440x900':{},'1920x1080':{}}
const errors=[]
async function open(size,options={}){
  const [width,height]=size.split('x').map(Number)
  const context=await browser.newContext({viewport:{width,height},...screens[size],...options}),page=await context.newPage()
  page.setDefaultTimeout(10000*patience)
  // The first visit waits for Vite to compile everything, long on a busy machine.
  page.setDefaultNavigationTimeout(60000)
  page.on('pageerror',e=>errors.push(size+' '+e.message))
  page.on('console',m=>{if(['error','warning'].includes(m.type()))errors.push(size+' '+m.text())})
  await page.goto(new URL('/',base).href)
  await page.waitForSelector('#choices button',{state:'attached'})
  await page.evaluate(()=>document.fonts.ready)
  return page
}
// The fight screen without a fight: a HUD of our own that shows any state.
const stand=page=>page.evaluate(async()=>{
  const [{hud},{createMatch,stepMatch},{movesOf}]=await Promise.all(['/src/hud.js','/src/combat.js','/src/kits.js'].map(path=>import(path)))
  const $=id=>document.getElementById(id)
  document.body.className='playing'
  for(const id of ['picker','movesInfo','versus','gallery'])$(id).hidden=true
  for(const id of ['hud','pad'])$(id).hidden=false
  const view=hud($('hud')),state=createMatch(9,10)
  while(state.phase!=='fight')stepMatch(state,[0,0])
  // Everything of one kind that has a name, the longest first.
  const long=kind=>Array.from({length:12},(_,i)=>movesOf(i+1)).flat().filter(m=>m.kind===kind).sort((a,b)=>b.name.length-a.name.length)
  Object.assign(window,{view,state,stepMatch,createMatch,long,labels:['가나다라마바사아자차카타','뷁뷁뷁뷁뷁뷁뷁뷁뷁뷁뷁뷁'],
    show(change){change?.(state,...state.fighters);return view.update(state,{seat:0,labels})}})
})

// Everything a player reads. None of it may touch another or leave the screen.
const texts=['.names em','.names b','.wins','.hp','.super i','.super b','.super span','.super kbd','#seconds','#round','.hud-word.on','.hud-combo.on','#skillCue .on','.call-shout b','.call-rules span','.call-verdict strong','.call-verdict p','#pad .pad-key','#pad .pad-wheel']
const crowd=page=>page.evaluate(texts=>{
  const problems=[],boxes=[]
  for(const query of texts)for(const el of document.querySelectorAll(query)){
    const r=el.getBoundingClientRect()
    if(!r.width||!el.checkVisibility({opacityProperty:true,visibilityProperty:true}))continue
    // Sideways the pad fades once the round is over, and calls stand in front of it.
    if(el.closest('.pad')&&getComputedStyle(el.closest('.pad>*')).opacity<.3)continue
    // Slanted corners reach over the edge of a box but never over its neighbour.
    const slack=Math.min(5,r.height*.12),name=query+' '+(el.textContent||el.dataset.key||'')
    boxes.push({name,el,l:r.left+slack,r:r.right-slack,t:r.top+1,b:r.bottom-1})
    if(r.left<-1||r.right>innerWidth+1||r.top<-1||r.bottom>innerHeight+1)problems.push(name+' leaves the screen')
    if(el.scrollWidth>el.clientWidth+4&&getComputedStyle(el).textOverflow!=='ellipsis'&&!el.matches('.hp,.super i'))problems.push(name+' is cut off')
  }
  boxes.forEach((a,i)=>boxes.slice(i+1).forEach(b=>{
    if([a,b].some(({el},k)=>el.contains([b,a][k].el)||el.matches('.pad-wheel')&&[b,a][k].el.closest('.pad-ways')))return
    if(Math.min(a.r,b.r)>Math.max(a.l,b.l)&&Math.min(a.b,b.b)>Math.max(a.t,b.t))problems.push(a.name+' over '+b.name)
  }))
  return problems
},texts)

// The last blow of a long combo by either seat, in the middle and near a wall.
// knockout.mjs checks where the letters should stand, this is about where they do:
// `from` the first moment on, and after they have made way.
async function knocked(page,size,seat,x){
  const what=size+' K.O. of seat '+seat+' at '+x
  await page.evaluate(async([seat,x])=>{
    const [camera,{groundY},{bits},{knockout},{covered}]=await Promise.all(['arena-camera','arena-roof','combat','knockout','hud'].map(name=>import('/src/'+name+'.js')))
    const s=createMatch(9,9),a=s.fighters[seat],b=s.fighters[1-seat],dir=x>0?-1:1
    while(s.phase!=='fight')stepMatch(s,[0,0])
    Object.assign(a,{x:x-.45*dir,face:dir});Object.assign(b,{x:x+.45*dir,face:-dir,hp:3})
    view.reset()
    view.update(s,{seat:0,labels})
    for(let i=0;i<30&&s.phase==='fight';i++)stepMatch(s,[0,1].map(k=>k===seat&&!i?bits.cross:0))
    Object.assign(b,{combo:12,loss:48})
    document.querySelector('#pad').classList.add('rest')
    view.update(s,{seat:0,labels})
    const stage=document.querySelector('.scene').getBoundingClientRect(),aspect=stage.width/stage.height,mid=stage.left+stage.width/2
    const taken=[0,0].map((_,i)=>{
      const list=[...document.querySelectorAll('#fighter'+i+' .hud-feed .on')].map(el=>el.getBoundingClientRect()),box=document.querySelector('#fighter'+i+' .hud-feed').getBoundingClientRect()
      return list.length?[(i?stage.right-box.left:box.right-stage.left)/stage.height,(Math.max(...list.map(r=>r.bottom))-stage.top)/stage.height]:[0,0]
    }),cover=covered(document.querySelector('.scene')),plan=knockout(s,aspect,118,{taken,cover})
    // Around the skull of 최강맥둥이, who neither ducks nor jumps here.
    window.face=()=>{
      const height=camera.framing(s,aspect)*camera.pushIn(s,aspect),eye=camera.center(s,aspect,height,cover),unit=stage.height/height
      const floor=stage.top+stage.height*groundY/540
      return {l:mid+(a.x-eye-.3)*unit,r:mid+(a.x-eye+.3)*unit,t:floor-1.5*unit,b:floor-unit}
    }
    window.later=()=>{while(s.timer>119)stepMatch(s,[0,0])}
    window.letters=late=>{
      const f=face(),list=[...document.querySelectorAll('.call-shout b')].map(el=>el.getBoundingClientRect()),[k,o]=list
      const inner=late?plan.to:plan.from,low=plan.top+.78*plan.size*(late?plan.shrink:1)
      const off=[k.right-mid,o.left-mid,k.top-stage.top,o.bottom-stage.top].map((v,i)=>Math.abs(v-[...inner,plan.top,low][i]*stage.height)>2)
      return {off:off.filter(Boolean).length,out:list.filter(r=>r.left<stage.left-1||r.right>stage.right+1||r.top<stage.top||r.bottom>stage.bottom).length,
        face:list.filter(r=>r.left<f.r&&r.right>f.l&&r.top<f.b&&r.bottom>f.t).length,small:list.filter(r=>r.height<stage.height*.09).length,count:list.length}
    }
  },[seat,x])
  const fine={off:0,out:0,face:0,small:0,count:2}
  const apart=()=>page.evaluate(()=>Promise.all(document.getAnimations().filter(a=>a.animationName!=='call-apart'&&a.effect.getTiming().iterations===1).map(a=>a.finished)))
  await page.evaluate(()=>{for(const a of document.getAnimations())if(a.animationName==='call-apart'){a.pause();a.currentTime=0}})
  await apart()
  assert.deepEqual([await page.evaluate(()=>letters()),await crowd(page)],[fine,[]],what)
  await page.evaluate(()=>{for(const a of document.getAnimations())if(a.animationName==='call-apart')a.finish();later()})
  assert.deepEqual([await page.evaluate(()=>letters(true)),await crowd(page)],[fine,[]],what+', later')
}

async function layout(size){
  const page=await open(size)
  await stand(page)
  const check=async(what,change)=>{
    await page.evaluate(code=>{show(eval(code))},'('+change+')')
    // Everything has arrived where it is going to stand.
    await page.evaluate(()=>Promise.all(document.getAnimations().filter(a=>a.effect.getTiming().iterations===1).map(a=>a.finished)))
    assert.deepEqual(await crowd(page),[],size+' '+what)
  }
  await check('long combos',(s,a,b)=>{
    s.time=8
    Object.assign(a,{hp:21,loss:34,combo:12,wins:1,gauge:1000});Object.assign(b,{hp:64,loss:28,combo:11,wins:1,gauge:1000})
    s.fx=[{type:'hit',tick:s.tick,attacker:0,skill:0,move:'cross',combo:11,counter:true},{type:'just',tick:s.tick,attacker:0,skill:0,move:'cross'}]
  })
  // The longest names of special moves that can meet, and the longest super moves
  // under the health, with everybody's own way to make it.
  await check('names of two special moves',(s,...both)=>{
    s.tick+=4
    long('special').slice(0,2).forEach((m,i)=>Object.assign(both[i],{id:m.fighter,move:'special',skill:m.id,force:1,frame:5,serial:both[i].serial+3}))
  })
  const gauges=async(what='')=>{for(let id=1;id<=12;id+=2){
    await check('gauges of '+[id,id+1]+what,`(s,...both)=>{s.tick+=100;both.forEach((f,i)=>Object.assign(f,{id:${id}+i,move:'idle',combo:0,loss:0,serial:f.serial+3,frame:5,gauge:1000}))}`)
    // The words beside it must not squeeze the gauge to nothing, they have room there all the time.
    const bars=await page.$$eval('.super i',list=>list.map(el=>Math.round(el.getBoundingClientRect().width/el.closest('.super').getBoundingClientRect().width*100)))
    assert.ok(Math.min(...bars)>=12,size+what+' gauges of '+[id,id+1]+' are '+bars+' percent of their row')
  }}
  await gauges()
  // Small phones and the tablets between them.
  const [width,height]=size.split('x').map(Number)
  for(const [w,h] of {'844x390':[[740,360],[667,331],[568,320]],'768x1024':[[601,900],[900,1100]]}[size]||[]){
    await page.setViewportSize({width:w,height:h})
    await gauges(' at '+w+'x'+h)
  }
  await page.setViewportSize({width,height})
  for(const [round,wins] of [[1,0],[3,1]])await check('round call '+round,`(s,a,b)=>{Object.assign(s,{tick:s.tick+400,phase:'intro',timer:90,round:${round},fx:[]});for(const f of [a,b])Object.assign(f,{id:f===a?9:10,wins:${wins},hp:100,move:'idle',gauge:0,combo:0,loss:0})}`)
  await check('winner',(s,a,b)=>{Object.assign(s,{tick:s.tick+400,phase:'round',timer:100,winner:0});b.hp=0;b.move='ko';a.wins=2})
  assert.match(await page.textContent('.call-verdict'),/PERFECT.*최강맥둥이 승리/)
  for(const [seat,x] of [[0,0],[1,1.9],[0,5],[1,-5]])await knocked(page,size,seat,x)
  await page.evaluate(()=>document.querySelector('#pad').classList.remove('rest'))

  if(screens[size].hasTouch){
    const small=await page.$$eval('#pad button',list=>list.map(el=>[el.id,el.getBoundingClientRect()]).filter(([,r])=>r.width<48||r.height<48).map(([id,r])=>id+' '+r.width+'x'+r.height))
    assert.deepEqual(small,[],size+' targets')
    assert.equal(await page.$$eval('#pad kbd',list=>list.filter(el=>/[A-Z]/.test(el.textContent)&&el.checkVisibility()).length),0,'keyboard letters on a phone')
  }
  await page.context().close()
}

// What a screen reader gets, and what a name made of markup does not do.
async function speech(){
  const page=await open('1280x720')
  await stand(page)
  const meter=page.locator('#fighter1 .hp')
  await page.evaluate(()=>{labels[1]='<img src=x>';show((s,a,b)=>{b.hp=42})})
  assert.deepEqual(await meter.evaluate(el=>[el.role||el.getAttribute('role'),el.ariaValueNow,el.ariaValueMin,el.ariaValueMax,el.ariaLabel]),['meter','42','0','100','다윈의불독 체력 42'])
  assert.equal(await page.textContent('#fighter1 .names em'),'<img src=x>')
  const said=()=>page.evaluate(()=>[...document.querySelectorAll('[role=status]')].map(el=>el.textContent).join(''))
  await page.evaluate(()=>show((s,a,b)=>{b.hp=0;b.move='ko';s.tick++;s.phase='round';s.timer=190;s.winner=0}))
  assert.equal(await said(),'K.O.')
  assert.equal(await page.getAttribute('#callout','hidden'),null)
  await page.evaluate(()=>show(s=>{s.tick+=100;s.timer=90}))
  assert.equal(await said(),'최강맥둥이 승리')
  // The next match, before anybody is hit: the name is that of the new fighter.
  await page.evaluate(()=>{view.reset();view.update(createMatch(1,2),{seat:0,labels})})
  assert.deepEqual(await page.$$eval('.hp',list=>list.map(el=>el.ariaLabel)),['피시키드 체력 100','하늘소 체력 100'])
  // In a drill the clock stands still.
  await page.evaluate(()=>{window.drill=createMatch(3,4,{drill:true});view.update(drill,{seat:0,labels:['1P','CPU']})})
  assert.deepEqual([await page.textContent('#seconds'),await page.isVisible('#callout')],['∞',false])
  await page.context().close()
}

// The same ticks again and again, as online play shows them. Every word stands
// once, and a frame that brings no news leaves the page alone.
async function replay(){
  const page=await open('1280x720')
  await stand(page)
  const result=await page.evaluate(async()=>{
    const copy=()=>structuredClone(state),log=[]
    show()
    // The stage fits its canvas to the room when it likes to, that is not ours.
    const seen=new MutationObserver(list=>{for(const {target:el,type,attributeName} of list)
      if(el.id!=='arena')log.push([el.id||el.className||el.tagName,type,attributeName].join(' '))})
    seen.observe(document.querySelector('.scene'),{subtree:true,childList:true,attributes:true,characterData:true})
    for(let i=0;i<60;i++)show()
    await new Promise(done=>setTimeout(done))
    const same=log.splice(0)
    // One blow long ago. Then a counter hit arrives, is taken back, arrives a
    // tick later and turns out to be the last blow.
    const blow={type:'hit',attacker:0,skill:0,move:'cross',combo:1},early=copy()
    Object.assign(early.fighters[1],{hp:90,combo:1,loss:10,move:'hurt'})
    early.fx=[{...blow,tick:early.tick}]
    const before=structuredClone(early)
    before.tick+=90;before.fx=[];Object.assign(before.fighters[1],{combo:0,loss:0,move:'idle'})
    const hit=structuredClone(before)
    hit.tick+=3;Object.assign(hit.fighters[1],{hp:4,combo:1,loss:86,move:'hurt'})
    hit.fx=[{...blow,tick:hit.tick,counter:true}]
    // Every announcement writes the word anew, also if it is the same one.
    const words=[],calls=[],on=(query,list)=>new MutationObserver(l=>{for(const m of l)for(const n of m.addedNodes)list.push(n.textContent)}).observe(document.querySelector(query),{childList:true})
    on('#fighter0 .hud-word',words);on('#callout',calls)
    const send=s=>view.update(s,{seat:0,labels})
    const later=structuredClone(hit);later.tick++;later.fx[0].tick++
    const last=structuredClone(later);Object.assign(last,{phase:'round',timer:200,stop:22,slow:54,winner:0});last.fx[0].type='ko';Object.assign(last.fighters[1],{hp:0,move:'ko'})
    const meter=document.querySelector('#fighter1 .hp'),health=[]
    const online=(s,confirmed)=>{view.update(s,{seat:0,labels,confirmed});health.push(+meter.ariaValueNow)}
    // The same hit, predicted and not yet seen by the server, then confirmed.
    send(early);online(before,before);online(hit,before);online(before,before);online(hit,before);online(later,hit)
    for(const s of [before,hit,later,later,last,last])send(s)
    await new Promise(done=>setTimeout(done))
    return {same,words,calls,health}
  })
  assert.deepEqual(result.same,[],'writes without news')
  assert.deepEqual([result.words,result.calls],[['선제 공격','카운터'],['K.O.']])
  assert.deepEqual(result.health,[90,90,90,90,4],'health waits for the server')
  await page.context().close()
}

// One thumb rolls all the way round, slides over the buttons and turns at once.
async function thumbs(size){
  const page=await open(size),cdp=await page.context().newCDPSession(page)
  await page.evaluate(()=>localStorage.setItem('dmf.primer.2','1'))
  await page.tap('#cpu')
  await page.tap('#start')
  await page.waitForFunction(()=>document.querySelector('#callout').hidden&&document.querySelector('#hud').checkVisibility())
  const touch=(type,...points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y,id=1])=>({x,y,id}))})
  const held=()=>page.$$eval('#pad .held',list=>list.map(el=>el.id.slice(4)).sort().join('+'))
  const middle=async query=>{const r=await page.locator(query).boundingBox();return [r.x+r.width/2,r.y+r.height/2,r.width]}
  const [x,y,wide]=await middle('.pad-wheel'),at=(angle,far=.36)=>[x+Math.cos(angle*Math.PI/180)*wide*far,y-Math.sin(angle*Math.PI/180)*wide*far]
  const round=[]
  await touch('touchStart',at(0));round.push(await held())
  for(const angle of [45,90,135,180,225,270,315]){await touch('touchMove',at(angle));round.push(await held())}
  assert.deepEqual(round,['right','right+up','up','left+up','left','down+left','down','down+right'],size+' round the pad')
  await touch('touchMove',at(180));await touch('touchMove',at(0));assert.equal(await held(),'right',size+' straight across')
  // A thumb turns on an arc and must neither jump nor crouch on its way.
  for(const bend of [-14,14]){
    const way=[]
    for(let i=0;i<=12;i++){await touch('touchMove',[x+wide*.36*(i/6-1)*(bend>0?1:-1),y+bend*Math.sin(i/12*Math.PI)]);way.push(await held())}
    assert.deepEqual(way.filter(k=>/up|down/.test(k)),[],size+' turning on an arc of '+bend)
  }
  await touch('touchMove',at(0))
  // A thumb that has slid far off still turns within the width of the pad.
  await touch('touchMove',at(180,.95));assert.equal(await held(),'left')
  await touch('touchMove',at(180,.1));assert.equal(await held(),'right',size+' back from outside')
  await touch('touchEnd');assert.equal(await held(),'')
  const keys={};for(const key of ['jab','cross','hook','throw','shin','front','high'])keys[key]=await middle('#key-'+key)
  const slide=[]
  await touch('touchStart',keys.jab);slide.push(await held())
  for(const key of ['cross','hook'])await touch('touchMove',keys[key]),slide.push(await held())
  assert.deepEqual(slide,['jab','cross','hook'],size+' slide')
  await touch('touchEnd')
  const down=[]
  await touch('touchStart',keys.shin);down.push(await held())
  for(const key of ['front','high'])await touch('touchMove',keys[key]),down.push(await held())
  assert.deepEqual(down,['shin','front','high'],size+' slide over the kicks')
  await touch('touchEnd')
  await touch('touchStart',at(270),[...keys.high.slice(0,2),2]);assert.equal(await held(),'down+high',size+' two thumbs')
  await touch('touchEnd')
  await touch('touchStart',keys.throw);assert.match(await held(),/throw/);await touch('touchEnd')
  // Two fingers moving apart on the stage neither zoom nor scroll the page.
  const [cx,cy]=await middle('.scene')
  await touch('touchStart',[cx-20,cy],[cx+20,cy,2])
  for(let i=1;i<9;i++)await touch('touchMove',[cx-20-i*12,cy],[cx+20+i*12,cy,2])
  await touch('touchEnd')
  assert.deepEqual(await page.evaluate(()=>[visualViewport.scale,visualViewport.pageTop,scrollY]),[1,0,0],size+' pinch')
  // A thumb rolls from below to the front, the other one strikes: a special move. The
  // opponent may stand on either side by then, or strike first.
  const name=await page.evaluate(async()=>(await import('/src/kits.js')).movesOf(1).find(m=>m.command==='236'&&m.buttons==='punch').name)
  let done=false
  for(let i=0;i<40&&!done;i++){
    const right=i%2===0,[p,q]=keys.jab
    await touch('touchStart',at(270))
    for(const angle of [285,300,315,330,345,360])await touch('touchMove',at(right?angle:540-angle))
    await touch('touchStart',at(right?0:180),[p,q,2]);await page.waitForTimeout(40)
    done=await page.waitForFunction(name=>[...document.querySelectorAll('#skillCue .side0.on')].some(el=>el.textContent===name),name,{timeout:350,polling:'raf'}).then(()=>true,()=>false)
    await touch('touchEnd');await page.waitForTimeout(120)
  }
  assert.ok(done,size+': no special move from rolling thumbs')
  // A key turns the pad into a legend, the next finger brings it back. That
  // finger aimed at something that has moved, so it presses nothing.
  const cap=page.locator('#key-jab kbd')
  assert.equal(await cap.isVisible(),false)
  await page.keyboard.press('ArrowDown');assert.equal(await cap.isVisible(),true,size+' legend')
  const [lx,ly]=await middle('#key-front')
  await touch('touchStart',[lx,ly]);assert.deepEqual([await cap.isVisible(),await held()],[false,''],size+' back to thumbs')
  await touch('touchEnd')
  // Pausing lets go of everything.
  await touch('touchStart',keys.front);await page.evaluate(()=>document.querySelector('#pause').click())
  assert.equal(await held(),'');await touch('touchEnd')
  await page.context().close()
}

// The card stands in front of the first match only, and the key or the finger
// that closes it does nothing else.
async function card(size,touch){
  const page=await open(size)
  await page.evaluate(async()=>{
    const {primer}=await import('/src/primer.js')
    window.done=0;window.leaked=[]
    window.start=()=>primer(document.body,()=>done++)
    addEventListener('keydown',e=>leaked.push(e.code))
    // Started twice, and the click that did it reaches the card as well.
    start();start();document.querySelector('.primer').click()
  })
  const state=()=>page.evaluate(()=>[document.querySelectorAll('.primer').length,done])
  const close=()=>touch?page.touchscreen.tap(30,30):page.keyboard.press('Space')
  assert.deepEqual(await state(),[1,0])
  await page.waitForTimeout(700)
  assert.equal(await page.isVisible('.primer kbd >> text="A"'),!touch)
  // A clipped box would swallow the ring that shows the focus.
  assert.deepEqual(await page.evaluate(()=>{
    const el=document.activeElement,s=getComputedStyle(el)
    return [el.matches('.primer button'),s.clipPath,s.outlineStyle,parseFloat(s.outlineWidth)>=2]
  }),[true,'none','solid',true],'focus on the card')
  await close();assert.deepEqual(await state(),[0,1])
  assert.deepEqual(await page.evaluate(()=>leaked),[])
  await page.evaluate(()=>start());assert.deepEqual(await state(),[0,2])
  assert.deepEqual(await page.evaluate(()=>[!document.querySelector('#picker').hidden,document.querySelector('#overlay').hidden]),[true,true],'the press went through the card')
  await page.reload();await page.waitForSelector('#choices button',{state:'attached'})
  assert.equal(await page.evaluate(async()=>{let n=0;(await import('/src/primer.js')).primer(document.body,()=>n++);return n}),1,'remembered')
  await page.context().close()
  // Both thumbs at once, or one that tries the pad on the card, make no click.
  if(touch)for(const path of [[[[80,700,1],[300,700,2]]],[[[40,720,1]],[[70,720,1]],[[110,720,1]]]]){
    const other=await open(size),cdp=await other.context().newCDPSession(other)
    await other.evaluate(async()=>{window.done=0;(await import('/src/primer.js')).primer(document.body,()=>done++)})
    await other.waitForTimeout(700)
    for(const [i,points] of path.entries())
      await cdp.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:points.map(([x,y,id])=>({x,y,id}))})
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    assert.deepEqual(await other.evaluate(()=>[document.querySelectorAll('.primer').length,done]),[0,1],'closed by '+path[0].length+' fingers')
    await other.context().close()
  }
  // Without storage it still works.
  const locked=await open(size)
  assert.deepEqual(await locked.evaluate(async()=>{
    Object.defineProperty(window,'localStorage',{get(){throw new DOMException('denied')}})
    const {primer}=await import('/src/primer.js');let n=0
    primer(document.body,()=>n++);await new Promise(r=>setTimeout(r,700));document.querySelector('.primer').click()
    primer(document.body,()=>n++);return [n,document.querySelectorAll('.primer').length]
  }),[2,0])
  await locked.context().close()
}

// The bars of a browser take a sixth from the height of a phone. Every line of the card
// has to stay on the screen and off the pad all the same, whoever was picked.
async function brief(size){
  const page=await open(size,phone)
  assert.deepEqual(await page.evaluate(async()=>{
    const {primer,showControls,dismiss}=await import('/src/primer.js'),bad=[]
    const boxes=query=>[...document.querySelectorAll(query)].filter(el=>el.checkVisibility()).map(el=>[el,el.getBoundingClientRect()])
    for(const review of [false,true])for(let id=1;id<=12;id++){
      if(review)showControls(document.body,id)
      else primer(document.body,()=>{},id)
      const keys=boxes('.primer .pad-key')
      for(const [el,r] of boxes('.brief>*')){
        // Slanted corners reach over the edge of a box.
        const slack=Math.min(8,r.width*.03)
        if(r.top<0||r.left<-slack||r.right>innerWidth+slack||r.bottom>innerHeight)bad.push(id+' off the screen: '+el.textContent)
        if(keys.some(([,k])=>Math.min(r.right-slack,k.right)>Math.max(r.left+slack,k.left)&&Math.min(r.bottom,k.bottom)>Math.max(r.top,k.top)))bad.push(id+' over the pad: '+el.textContent)
      }
      dismiss()
    }
    return bad
  }),[],size)
  await page.context().close()
}

// A made-up gamepad: menu moves once per press, and no kick from the button
// that closed the menu.
async function gamepad(){
  const page=await open('1280x720')
  const log=await page.evaluate(async()=>{
    const {controls}=await import('/src/controls.js'),{bits}=await import('/src/combat.js')
    const gamepad={connected:true,axes:[0,0],buttons:Array.from({length:16},()=>({pressed:false}))}
    Object.defineProperty(navigator,'getGamepads',{value:()=>[null,gamepad],configurable:true})
    let shut=false,pauses=0;const said=[],pad=controls({blocked:()=>shut,pause:()=>pauses++,menu:way=>said.push(way)})
    const press=(i,on)=>{gamepad.buttons[i].pressed=on;pad.poll();pad.poll()},tap=i=>{press(i,true);press(i,false)}
    const out={}
    press(0,true);out.kick=pad.mask===bits.shin
    shut=true;pad.poll();pad.poll();out.heldIntoMenu=[...said,pad.mask]
    press(0,false);tap(0);out.tooEarly=[...said]
    await new Promise(r=>setTimeout(r,420))
    for(const i of [12,13,14,15,0,1,9])tap(i)
    gamepad.axes=[.8,0];pad.poll();gamepad.axes=[.42,0];pad.poll();gamepad.axes=[.6,0];pad.poll();gamepad.axes=[0,0];pad.poll();gamepad.axes=[0,-.9];pad.poll();gamepad.axes=[0,0];pad.poll()
    out.menu=said.splice(0);out.quiet=pad.mask
    press(0,true);shut=false;pad.poll();out.muted=pad.mask;press(0,false);press(0,true);out.again=pad.mask===bits.shin;press(0,false)
    // The card closes itself, so the menu is gone before the button is read.
    shut=true;pad.poll();shut=false;press(0,true);out.card=pad.mask;press(0,false);press(0,true);out.next=pad.mask===bits.shin;press(0,false)
    tap(9);out.pauses=pauses
    // Inside a page that forbids gamepads the keyboard still has to work.
    Object.defineProperty(navigator,'getGamepads',{value(){throw new DOMException('denied','SecurityError')}})
    pad.poll();dispatchEvent(new KeyboardEvent('keydown',{code:'KeyA'}));out.forbidden=pad.mask===bits.jab
    return out
  })
  assert.deepEqual(log,{kick:true,heldIntoMenu:[0],tooEarly:[],menu:['up','down','left','right','confirm','cancel','confirm','right','up'],quiet:0,muted:0,again:true,card:0,next:true,pauses:1,forbidden:true})
  await page.context().close()
}

// A page that was busy for a while hands on what happened in the meantime in the
// order and at the distance in which it happened, so that a motion stays one.
async function busy(){
  const page=await open('1280x720')
  const {rolls,old,after}=await page.evaluate(async()=>{
    const {controls}=await import('/src/controls.js'),{numpad}=await import('/src/commands.js')
    const pad=controls({blocked:()=>false,pause(){}}),key=(type,code)=>dispatchEvent(new KeyboardEvent(type,{code}))
    const wait=ms=>{const end=performance.now()+ms;while(performance.now()<end);}
    const takes=n=>Array.from({length:n},(_,i)=>pad.take(n-i)).map(mask=>numpad(mask)+(mask>31?'!':''))
    const rolls=[20,1].map(ms=>{
      key('keydown','ArrowDown');wait(ms);key('keydown','ArrowRight');wait(ms);key('keyup','ArrowDown');wait(ms);key('keydown','KeyA');wait(ms)
      const list=takes(5);wait(70);list.push(...takes(4));key('keyup','ArrowRight');key('keyup','KeyA');takes(4)
      return list.filter((v,i)=>v!==list[i-1])
    })
    key('keydown','KeyA');key('keyup','KeyA');wait(300)
    const old=takes(3)
    key('keydown','ArrowLeft');pad.release()
    return {rolls,old,after:takes(2)}
  })
  // The button may go down on the tick of the last direction.
  for(const roll of rolls)assert.match(roll.filter(v=>v!=='5').join(' '),/^2 3 (6 )?6!$/)
  assert.deepEqual([old,after],[['5','5','5'],['5','5']],'what is long over does nothing')
  await page.context().close()
}

// Whoever jumps behind the bars shows through them, and only through those he is
// behind.
async function veil(size){
  const page=await open(size)
  await stand(page)
  const seen=await page.evaluate(async()=>{
    // The places are measured before the next picture.
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
    const all=document.getElementById('arena').getBoundingClientRect(),clock=document.querySelector('.timer')
    const at=el=>{const r=el.getBoundingClientRect();return {x:(r.left+r.width/2-all.left)/all.width,half:.004,bottom:(r.bottom-all.top)/all.height}}
    const parts=[document.getElementById('fighter0'),clock,document.getElementById('fighter1')],places=parts.map(at)
    const look=(...jumpers)=>{view.veil(jumpers);return parts.map(el=>+el.classList.contains('sheer')).join('')+(document.getElementById('hud').classList.contains('airy')?' airy':'')}
    const over=({x,half,bottom})=>({x,half,top:bottom-.02}),under=({x,half,bottom})=>({x,half,top:bottom+.01})
    return {each:places.map(p=>look(over(p))),low:places.map(p=>look(under(p))),both:look(over(places[0]),over(places[2])),
      wide:look({x:.5,half:.5,top:0}),none:look()}
  })
  assert.deepEqual(seen,{each:['100 airy','010 airy','001 airy'],low:['000','000','000'],both:'101 airy',wide:'111 airy',none:'000'},size)
  await page.context().close()
}
// The same in a real match, from the key to the bars and back.
async function jump(){
  const page=await open('1280x720')
  await page.click('#cpu');await page.click('#choices button:nth-child(4)');await page.click('#start')
  await page.waitForTimeout(700);await page.keyboard.press('KeyC')
  await page.waitForFunction(()=>document.body.classList.contains('playing')&&document.querySelector('#seconds').textContent==='59')
  assert.equal(await page.locator('.sheer').count(),0,'nobody is in the air')
  await page.keyboard.down('ArrowUp')
  await page.waitForSelector('#fighter0.sheer',{timeout:3000*patience});await page.keyboard.up('ArrowUp')
  await page.waitForFunction(()=>!document.querySelector('#fighter0.sheer'),{timeout:3000*patience})
  await page.context().close()
}

// Further arguments run only the parts they name, `layout` also at one size.
const only=process.argv.slice(3),sizes=Object.keys(screens).filter(size=>!only.some(a=>a in screens)||only.includes(size))
const parts={
  layout:async()=>{for(const size of sizes)await layout(size)},
  speech,replay,
  veil:async()=>{for(const size of sizes)await veil(size);if(sizes.includes('1280x720'))await jump()},
  thumbs:async()=>{for(const size of sizes)if(screens[size].hasTouch)await thumbs(size)},
  card:async()=>{
    await card('390x844',true);await card('1280x720',false)
    for(const size of ['320x568','375x547','360x610','390x664','430x690','844x340','667x331','640x304','780x280'])await brief(size)
  },gamepad,busy
}
try{
  for(const [name,run] of Object.entries(parts))if(!only.length||only.includes(name)){await run();console.log(name,'OK')}
  assert.deepEqual(errors,[])
}finally{
  await browser.close()
  await own?.close()
}
