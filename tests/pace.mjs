import assert from 'node:assert/strict'
import {pacer,snapshot,tween} from '../src/pace.js'
import {bits,createMatch,stepMatch} from '../src/combat.js'
import {advance,duel,events,perform,place,taught,until} from './ring.mjs'

// Walk across the stage on screens of every kind and look at the picture the
// way an eye does: refresh by refresh.
function walk(hertz,{jitter=0,seconds=4}={}){
  const clock=pacer(),s=createMatch(1,2)
  while(s.phase!=='fight')stepMatch(s,[0,0])
  s.fighters[0].x=-2.6;s.fighters[1].x=2.3
  let old=null,seed=3,ticks=0,still=0,worst=0,last=null,back=0
  const steps=[]
  for(let n=1;n<=hertz*seconds;n++){
    seed=seed*48271%2147483647
    const dt=1/hertz*(1+jitter*(seed/2147483647-.5))
    const due=clock.ticks(dt)
    for(let k=0;k<due;k++){
      old=snapshot(s)
      stepMatch(s,[ticks%180<90?bits.right:bits.left,0])
      ticks++
    }
    steps.push(due)
    const seen=tween(old,s,clock.share)
    if(last){
      if(seen.tick<last.tick)back++
      // After the first second, away from the turn of direction.
      if(n>hertz&&(ticks%90>6)){
        const moved=Math.abs(seen.fighters[0].x-last.x),even=2*dt
        if(moved<even*.25)still++
        worst=Math.max(worst,Math.abs(seen.tick-last.tick-dt*60))
      }
    }
    last={tick:seen.tick,x:seen.fighters[0].x}
  }
  return {ticks,still,worst,back,steps,seconds}
}
for(const hertz of [50,59.94,60,75,90,100,120,144,165,240])for(const jitter of [0,.05]){
  const r=walk(hertz,{jitter}),label=hertz+' Hz, jitter '+jitter
  assert.equal(r.back,0,label+' runs backwards')
  assert.equal(r.still,0,label+' shows '+r.still+' still pictures')
  assert.ok(r.worst<.12,label+' strays by '+r.worst+' ticks')
  assert.ok(Math.abs(r.ticks/r.seconds/60-1)<.012,label+' plays '+r.ticks+' ticks')
}
// A 60 Hz screen gets one tick per refresh and no added delay.
{
  const clock=pacer()
  for(let i=0;i<300;i++){
    assert.equal(clock.ticks(1/60+(i%2?.0004:-.0004)),1)
    if(i>60)assert.equal(clock.share,1)
  }
  // A hiccup is caught up with, a long pause is not.
  assert.equal(clock.ticks(3/60),3)
  assert.ok(clock.ticks(9)<=12)
}

// Nothing is blended across a freeze, a new round or a throw that swaps sides.
{
  const s=createMatch(1,2)
  while(s.phase!=='fight')stepMatch(s,[0,0])
  const old=snapshot(s)
  stepMatch(s,[bits.jab,0])
  const before=JSON.stringify(s)
  const mid=tween(old,s,.5)
  assert.equal(mid.tick,s.tick-.5)
  assert.equal(mid.fighters[0].move,'jab')
  assert.equal(mid.fighters[0].frame,1,'a new move starts at its first frame')
  for(const still of ['stop','slow'])assert.equal(tween(old,{...s,[still]:3},.5).tick,s.tick)
  assert.equal(tween(old,{...s,round:2},.5).tick,s.tick)
  assert.equal(tween(null,s,.5),s)
  const far=structuredClone(s)
  far.fighters[0].x+=1
  assert.equal(tween(old,far,.5).fighters[0].x,far.fighters[0].x)
  const high=structuredClone(s)
  high.fighters[0].lift+=1
  assert.equal(tween(old,high,.5).fighters[0].lift,1,'whoever appears in the air is not seen on his way there')
  assert.equal(JSON.stringify(s),before,'the match itself is never touched')
}
// A jump and a hurried walk run through their clips faster than the match does.
// In between two ticks they are drawn in between, never a step back.
for(const mask of [bits.up,bits.right]){
  const s=createMatch(3,2)
  while(s.phase!=='fight')stepMatch(s,[0,0])
  let old=null,blended=0
  for(let i=0;i<60;i++){
    old=snapshot(s)
    stepMatch(s,[mask,0])
    const [was]=old.fighters,[now]=s.fighters
    if(was.move!==now.move||now.frame<was.frame)continue
    const {frame}=tween(old,s,.5).fighters[0]
    assert.ok(Math.abs(frame-(was.frame+now.frame)/2)<1e-9,now.move+' '+was.frame+' '+frame+' '+now.frame)
    blended++
  }
  assert.ok(blended>35)
}

// What flies is on its way between two ticks like everybody else, on every screen, and
// also while something else begins or ends in the list before it.
const bolt={at:4,x:.5,y:1,size:[.2,.2],damage:4,vx:.05,life:60}
const throws=(id,command,...shots)=>({id,command,buttons:'punch',frames:16,shots})
taught([throws('ball','214',{...bolt,limit:3}),throws('lob','22',{...bolt,vx:.03,vy:.12,ay:-.003,life:85,limit:3}),
  throws('snake','236',{...bolt,vx:.045,wave:[.3,40],life:200,limit:3})],()=>{
  for(const hertz of [50,59.94,60,90,144,240]){
    const s=duel(1,1,2),clock=pacer(),seen=[]
    place(s,6.6)
    for(const id of ['ball','lob','snake']){perform(s,0,id);advance(s,9)}
    let old=null,row=null,met=0,gone=0
    for(let n=0;n<hertz*1.6;n++){
      for(let due=clock.ticks(1/hertz);due>0;due--){
        old=snapshot(s)
        row=new Map(s.shots.map(e=>[e.n,{...e}]))
        stepMatch(s,[0,0])
        if(s.shots.length<row.size)gone++
      }
      const drawn=tween(old,s,clock.share),part=drawn.tick-(s.tick-1)
      for(const e of drawn.shots){
        const now=s.shots.find(o=>o.n===e.n),was=row.get(e.n)
        assert.ok(was,'nothing new is launched here')
        for(const key of ['x','y','age'])assert.ok(Math.abs(e[key]-(was[key]+(now[key]-was[key])*part))<1e-9,`${e.skill} at ${hertz} Hz: ${key} ${e[key]}`)
        met++
      }
      assert.equal(drawn.shots.length,s.shots.length)
      seen.push(drawn.shots.find(e=>e.skill==='snake').x)
    }
    // The first of them ends on the way, and those behind it do not take its place.
    assert.ok(gone===2&&met>hertz,`${gone} gone, ${met} seen at ${hertz} Hz`)
    const steps=seen.slice(1).map((x,i)=>x-seen[i]).slice(Math.round(hertz/2))
    if(hertz!==50)assert.ok(Math.min(...steps)>.045*60/hertz*.8&&Math.max(...steps)<.045*60/hertz*1.2,`uneven at ${hertz} Hz: ${Math.min(...steps)} to ${Math.max(...steps)}`)
  }
  // Something that has just left the hands begins there. It is not the one that had
  // been first in the list, nor one that a prediction had given the same number.
  const s=duel(1,1,2)
  place(s,6)
  perform(s,0,'ball')
  let old=snapshot(s)
  while(!events(s,'shot').length){old=snapshot(s);stepMatch(s,[0,0])}
  const [e]=s.shots
  assert.deepEqual(tween(old,s,.5).shots,[e])
  for(const other of [{skill:'lob'},{id:2},{n:e.n+1}])
    assert.deepEqual(tween({...old,shots:[{n:e.n,id:e.id,skill:e.skill,x:e.x-.1,y:e.y,age:0,...other}]},s,.5).shots,[e])
  assert.ok(Math.abs(tween({...old,shots:[{...e,x:e.x-.1}]},s,.5).shots[0].x-(e.x-.05))<1e-9)
  // Nor is it seen on the way when it turns up somewhere else at once.
  assert.deepEqual(tween({...old,shots:[{...e,x:e.x-1}]},s,.5).shots,[e])
  assert.deepEqual(tween({...old,shots:[{...e,y:e.y+1}]},s,.5).shots,[e])
})
// A shot that is sent back turns where it is, and it does not grow young on screen.
taught([throws('ball','214',{...bolt,life:90}),{id:'mirror',command:'22',buttons:'kick',frames:60,reflect:{from:2,to:58,box:[0,1,0,2]}}],()=>{
  const s=duel(1,1,3)
  perform(s,0,'ball',{other:0})
  until(s,()=>s.shots.length)
  perform(s,1,'mirror')
  let old=null
  until(s,()=>{
    if(events(s,'reflect').length)return true
    old=snapshot(s)
    return false
  })
  const [e]=s.shots,[o]=old.shots
  assert.ok(e.seat===1&&e.age<o.age)
  const [mid]=tween(old,{...s,stop:0},.5).shots
  assert.ok(Math.abs(mid.x-(o.x+e.x)/2)<1e-9&&mid.age===e.age)
})
console.log('Pace OK: 50 to 240 Hz without still or backward pictures, one tick per refresh at 60 Hz')
