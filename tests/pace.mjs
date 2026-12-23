import assert from 'node:assert/strict'
import {pacer,snapshot,tween} from '../src/pace.js'
import {bits,createMatch,stepMatch} from '../src/combat.js'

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
console.log('Pace OK: 50 to 240 Hz without still or backward pictures, one tick per refresh at 60 Hz')
