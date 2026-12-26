// Listens with numbers: renders every cue and song in a browser and checks how
// loud, how clean and how different they are, then uses the page like a player.
//   node tests/sound-browser.mjs [address] [fighter …]
// It starts a development server unless it is given the address of one. A build
// does not serve the sources. With numbers it only listens to those fighters.
// CHROME_PATH selects a locally installed browser.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {roster} from '../src/roster.js'
import {finisher,movesOf} from '../src/kits.js'
import {shows} from '../src/kits/shows.js'
import {mix} from '../src/sound-play.js'
import {host,patience} from './host.mjs'

const own=process.argv[2]?null:await host()
const base=process.argv[2]||own.url,rate=48000
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--disable-webgl','--disable-gpu','--disable-dev-shm-usage']})
const errors=[]
async function open(context,href){
  const page=await context.newPage()
  page.setDefaultTimeout(15000*patience)
  // The first visit waits for Vite to compile everything, long on a busy machine.
  page.setDefaultNavigationTimeout(60000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'&&!/WebSocket|\[vite\]/.test(m.text()))errors.push(m.text())})
  await page.goto(new URL(href,base).href)
  return page
}

const db=x=>20*Math.log10(Math.max(x,1e-9))
const peak=a=>a.reduce((m,x)=>Math.max(m,Math.abs(x)),0)
const rms=(a,from=0,to=a.length)=>{let e=0;for(let i=from;i<to;i++)e+=a[i]*a[i];return Math.sqrt(e/(to-from))}
// The loudest tenth of a second.
function loudest(a,n=rate/10){
  let e=0,best=0
  for(let i=0;i<a.length;i++){e+=a[i]*a[i]-(i<n?0:a[i-n]*a[i-n]);best=Math.max(best,e)}
  return db(Math.sqrt(best/n))
}
// Share of the energy between two frequencies.
function share(a,low,high){
  const n=32768,re=new Float64Array(n),im=new Float64Array(n)
  for(let i=0;i<Math.min(n,a.length);i++)re[i]=a[i]
  for(let i=1,j=0;i<n;i++){
    let bit=n>>1
    for(;j&bit;bit>>=1)j^=bit
    j^=bit
    if(i<j)[re[i],re[j]]=[re[j],re[i]]
  }
  for(let size=2;size<=n;size*=2)for(let k=0;k<size/2;k++){
    const c=Math.cos(2*Math.PI*k/size),s=-Math.sin(2*Math.PI*k/size)
    for(let i=k;i<n;i+=size){
      const j=i+size/2,x=re[j]*c-im[j]*s,y=re[j]*s+im[j]*c
      re[j]=re[i]-x;im[j]=im[i]-y;re[i]+=x;im[i]+=y
    }
  }
  let part=0,all=0
  for(let i=1;i<n/2;i++){const hz=i*rate/n,e=re[i]**2+im[i]**2;all+=e;if(hz>=low&&hz<high)part+=e}
  return part/all
}

try{
  const context=await browser.newContext()
  await context.route('**/quiet.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>.</title>'}))
  const page=await open(context,'/quiet.html')
  // Runs in the page and returns the left ear of what the desk puts out.
  const render=async(seconds,run,options={})=>new Float32Array(new Uint8Array(Buffer.from(await page.evaluate(async([seconds,run,options,rate])=>{
    const ctx=new OfflineAudioContext(2,seconds*rate,rate),load=(...names)=>Promise.all(names.map(name=>import('/src/'+name+'.js'))).then(list=>Object.assign({},...list))
    const kit=await load('sound-desk','sound-play','music','sound-bank')
    const at=(t,go)=>ctx.suspend(t).then(()=>{go();ctx.resume()})
    await new Function('return '+run)()({...kit,ctx,at,seconds,desk:kit.desk(ctx),fresh:kit.desk},options)
    const data=(await ctx.startRendering()).getChannelData(0),bytes=new Uint8Array(data.buffer)
    let text=''
    for(let i=0;i<bytes.length;i+=32768)text+=String.fromCharCode.apply(null,bytes.subarray(i,i+32768))
    return btoa(text)
  },[seconds,run.toString(),options,rate]),'base64')).buffer)
  const cue=(name,options,seconds=2.8)=>render(['ko','victory','defeat'].includes(name)?4.5:seconds,({desk,play},{name,options})=>{play(desk,name,{at:.05,...options})},{name,options})

  // No cue clicks at its start or end, none is lost and none hurts.
  const levels={},wrong=[],fine=(yes,what)=>{if(!yes)wrong.push(what)}
  const check=async(label,name,options,seconds)=>{
    const a=await cue(name,options,seconds),end=a.findLastIndex(x=>Math.abs(x)>1e-6)
    fine(a.every(Number.isFinite),label+' is no sound')
    fine(peak(a.subarray(0,.05*rate))<1e-4,label+' starts early')
    fine(end<a.length-10&&Math.abs(a[end])<2e-4,label+' breaks off')
    levels[label]=loudest(a)
    fine(db(peak(a))<-1&&levels[label]>-37&&levels[label]<-11,label+' at '+levels[label].toFixed(1)+' with a peak of '+db(peak(a)).toFixed(1))
    return a
  }
  for(const [kind,strengths] of [['punch',[0,1,2]],['kick',[0,1,2]],['slam',[2]]])for(const power of strengths){
    const a=await check('hit '+kind+' '+power,'hit',{kind,power}),middle=share(a,500,4000)
    assert.ok(middle>.2,'a small speaker keeps '+middle.toFixed(2)+' of a '+kind)
  }
  for(const kind of ['punch','kick']){
    const [light,medium,heavy]=[0,1,2].map(power=>levels['hit '+kind+' '+power])
    assert.ok(light<medium-1.5&&medium<heavy-1.5,'three weights of a '+kind)
    for(const power of [0,1,2]){
      await check('swing '+kind+' '+power,'swing',{kind,power,lead:[.08,.12,.15][power]})
      assert.ok(levels['swing '+kind+' '+power]>-32&&levels['swing '+kind+' '+power]<-24)
    }
  }
  for(const power of [0,1,2])await check('block '+power,'block',{power})
  const rest=Object.keys(mix).filter(name=>!['hit','block','swing','mark','signature'].includes(name))
  assert.ok(rest.length>30)
  for(const name of rest)await check(name,name,{power:1})
  // What the fighters bring along. Each move is heard, none like another one.
  const only=process.argv.slice(3).map(Number),heard=only.length?roster.filter(({id})=>only.includes(id)):roster,alike=[]
  for(const {id} of heard){
    if(shows[id].mark)await check('mark of '+id,'mark',{id})
    const first=new Map()
    for(const {id:skill,name} of movesOf(id))fine(shows[id].sounds?.[skill]?.length,id+' has no sound for '+name)
    for(const [skill,steps] of Object.entries(shows[id].sounds||{}))for(const [step,[,,,,seconds=1.2]] of steps.entries()){
      const label=id+' '+skill+'.'+step,a=await check(label,'signature',{id,skill,step},seconds+1.8)
      if(!step)first.set(skill,a)
    }
    // How two moves begin tells them apart before the blow.
    const list=[...first]
    for(const [i,[one,a]] of list.entries())for(const [two,b] of list.slice(i+1))if(!one.startsWith(two)&&!two.startsWith(one)){
      let ab=0,aa=0,bb=0
      for(let k=0;k<Math.min(a.length,b.length);k++){ab+=a[k]*b[k];aa+=a[k]*a[k];bb+=b[k]*b[k]}
      if(Math.abs(ab)/Math.sqrt(aa*bb)>.97)alike.push(id+': '+one+' and '+two)
    }
  }
  // A recording is as long as its list says. Whatever sounds longer breaks off there.
  for(const {id} of heard)for(const [key,seconds,lasting] of await page.evaluate(async([id,first,rate])=>{
    const {always,matchday}=await import('/src/sound-play.js'),{bench}=await import('/src/sound-desk.js'),list=[]
    for(const job of [...id===first?always():[],...matchday([id],40,2)]){
      const ctx=new OfflineAudioContext(job.channels||1,Math.ceil((job.seconds+.8)*rate),rate)
      job.draw(bench(ctx),0)
      const a=(await ctx.startRendering()).getChannelData(0)
      list.push([job.key,job.seconds,a.findLastIndex(x=>Math.abs(x)>.002)/rate])
    }
    return list
  },[id,heard[0].id,rate]))fine(lasting<=seconds,key+' lasts '+lasting.toFixed(2)+' and not '+seconds+' seconds')
  assert.deepEqual([...wrong,...alike.map(text=>'the same beginning for '+text)],[])
  console.log('Sound: '+Object.keys(levels).length+' cues between '+Math.min(...Object.values(levels)).toFixed(0)+' and '+Math.max(...Object.values(levels)).toFixed(0)+' dBFS, none clicks')

  // Every song keeps its level without a hole, played live or from memory.
  const song=(name,info,level,memory)=>render(9,async({desk,player,bank,fresh,at,seconds},{name,info,level,memory})=>{
    const start=desk=>{const p=player(desk);p.show(name,info);if(level!==1)p.mood(level);return p}
    if(memory){
      desk.bank=bank(48000)
      const other=fresh(new OfflineAudioContext(2,48000,48000))
      other.bank=desk.bank
      start(other)
      while(desk.bank.waiting)await new Promise(done=>setTimeout(done,20))
    }
    const p=start(desk)
    for(let t=.1;t<seconds-.2;t+=.1)at(t,()=>p.pump())
  },{name,info,level,memory})
  const quietest=(a,from)=>{let low=0;for(let i=from*rate;i<a.length-rate/4;i+=rate/20)low=Math.min(low,db(rms(a,i,i+rate/4)));return low}
  for(const [label,...args] of [['lobby','lobby',{},1],['rooftop','fight',{ids:[1,2]},1],['alley','fight',{ids:[1,3]},1],['boulevard','fight',{ids:[2,3]},1],
    ['rooftop, last seconds','fight',{ids:[1,2]},2],['victory','result',{won:true},1],['defeat','result',{won:false},1]]){
    const a=await song(...args,false),level=db(rms(a,rate/2,8*rate))
    // The endings begin calmly, below their own fanfare.
    assert.ok(level>(args[0]==='result'?-35:-32)&&level<-25,label+' at '+level.toFixed(1))
    assert.ok(db(peak(a))<-5,label)
    if(args[0]==='result')continue
    assert.ok(quietest(a.subarray(0,8*rate),.5)>-48,label+' has a hole')
    const kept=db(rms(await song(...args,true),rate/2,8*rate))
    assert.ok(Math.abs(kept-level)<.6,label+' from memory at '+kept.toFixed(1)+' instead of '+level.toFixed(1))
  }
  // Both fighters strike in one frame, one falls, in the last seconds, at full
  // volume: still no clipping.
  const crash=await render(5,({desk,play,player,at},{last})=>{
    const p=player(desk)
    desk.level({effects:1,music:1})
    p.show('fight',{ids:[1,2]});p.mood(2)
    for(let t=.1;t<4.5;t+=.1)at(t,()=>p.pump())
    at(2.25,()=>{
      play(desk,'ko',{kind:'kick',power:2,id:1,skill:'finish2',counter:1,pan:.1})
      play(desk,'signature',{id:1,skill:'finish2',step:2});play(desk,'signature',{id:2,skill:last,step:0});play(desk,'super',{})
      for(const name of ['hit','thud','block','swing'])play(desk,name,{power:2,kind:'kick',pan:-.1})
      for(const name of ['land','parry','armor','tick','hurry','fight'])play(desk,name,{power:1})
    })
  },{last:finisher(2).id})
  assert.ok(db(peak(crash))<-1,'pile-up at '+db(peak(crash)).toFixed(2))
  console.log('Sound: seven songs in place, a pile-up peaks at '+db(peak(crash)).toFixed(1)+' dBFS')
  await context.close()

  // The page: silent until somebody clicks, then the lobby plays.
  const visitor=await browser.newContext({viewport:{width:1280,height:800}})
  await visitor.addInitScript(()=>{
    // The card with the keys has a test of its own.
    localStorage.setItem('dmf.primer.2','1')
    const Real=window.AudioContext,{connect}=AudioNode.prototype
    window.heard={made:0}
    window.AudioContext=class extends Real{constructor(o){super(o);heard.ctx=this;heard.made++;heard.ear=this.createAnalyser();heard.ear.fftSize=32768}}
    AudioNode.prototype.connect=function(to,...rest){
      if(to===heard.ctx?.destination)connect.call(this,heard.ear)
      return connect.call(this,to,...rest)
    }
    heard.level=()=>{const a=new Float32Array(32768);heard.ear.getFloatTimeDomainData(a);return 10*Math.log10(a.reduce((s,x)=>s+x*x,1e-12)/a.length)}
  })
  const battle=await open(visitor,'/'),state=()=>battle.evaluate(()=>[heard.made,heard.ctx?.state]),saved=()=>battle.evaluate(()=>JSON.parse(localStorage.getItem('dmf.sound')))
  await battle.waitForSelector('#choices button')
  await battle.waitForTimeout(500)
  assert.deepEqual(await state(),[0,undefined],'nothing before the first click')
  await battle.locator('#choices button').nth(3).click()
  await battle.waitForFunction(()=>heard.ctx?.state==='running'&&heard.level()>-40)
  const hide=yes=>battle.evaluate(yes=>{
    Object.defineProperty(document,'hidden',{configurable:true,get:()=>yes})
    document.dispatchEvent(new Event('visibilitychange'))
  },yes)
  await hide(true)
  await battle.waitForFunction(()=>heard.ctx.state==='suspended')
  await hide(false)
  await battle.waitForFunction(()=>heard.ctx.state==='running'&&heard.level()>-40)
  // The volume window works from the keyboard, also while a match is paused, and
  // is remembered.
  await battle.click('#cpu')
  await battle.click('#start')
  await battle.waitForSelector('#hud')
  await battle.keyboard.press('Escape')
  await battle.click('#sound')
  const sliders=battle.locator('#mixer .sound-panel input'),all=battle.locator('#mixer .sound-panel [role=switch]')
  await sliders.first().focus()
  await battle.keyboard.press('End')
  await sliders.last().focus()
  await battle.keyboard.press('ArrowLeft')
  assert.deepEqual(await saved(),{on:true,effects:1,music:.65})
  await all.focus()
  await battle.keyboard.press('Space')
  assert.equal(await all.getAttribute('aria-checked'),'false')
  await battle.waitForFunction(()=>heard.ctx.state==='suspended')
  await battle.reload()
  await battle.waitForSelector('#choices button')
  await battle.click('#cpu')
  await battle.click('#start')
  await battle.waitForSelector('#hud')
  await battle.waitForTimeout(300)
  assert.deepEqual(await state(),[0,undefined],'whoever turned it off is not disturbed')
  assert.deepEqual(await saved(),{on:false,effects:1,music:.65})
  await battle.click('#sound')
  await all.click()
  await battle.waitForFunction(()=>heard.ctx?.state==='running'&&heard.level()>-45)
  assert.deepEqual(errors,[])
  console.log('Sound: starts with the first click, sleeps with the page, remembers its settings')
}finally{
  await browser.close()
  await own?.close()
}
