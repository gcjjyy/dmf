import assert from 'node:assert/strict'
import {test} from 'node:test'
import {roster} from '../src/roster.js'
import {chapters} from '../src/story-script.js'
import {bout} from '../src/story-lines.js'
import {face,moods} from '../src/story-faces.js'
import {standoff} from '../src/story-clash.js'

test('all 72 bouts have a grudge, six lines and words for either end',()=>{
  const said=new Set()
  for(const {id,name} of roster)for(let i=0;i<6;i++){
    const {grudge,premise,talk,won,lost}=bout(id,i),at=name+' '+(i+1)
    assert.equal(!!premise,i===0,at)
    assert.equal(talk.length,6,at)
    assert.deepEqual(talk.map(l=>l.seat),[1,0,1,0,1,0],at)
    assert.deepEqual(won.map(l=>l.seat),[1,0],at)
    assert.deepEqual(lost.map(l=>l.seat),[1],at)
    for(const text of [grudge,...[...talk,...won,...lost].map(l=>l.text)]){
      assert.ok(text.trim()===text&&text.length>1&&text.length<60,at+': '+text)
      assert.match(text,/[.!?…]$/,at+': '+text)
      assert.ok(!said.has(text),'said twice: '+text)
      said.add(text)
    }
    for(const line of [...talk,...won,...lost])assert.ok(line.moods.every(m=>moods.includes(m)),at)
  }
  assert.throws(()=>bout(13,0),RangeError)
  assert.throws(()=>bout(1,6),RangeError)
})

test('the grudge names somebody who is in the bout',()=>{
  for(const {id,name} of roster)chapters(id).forEach(({rival},i)=>{
    const {grudge}=bout(id,i),other=roster[rival-1].name
    // Two finals and one bout speak of them without a name.
    if(/[가-힣A-Za-z]/.test(grudge)&&![name,other].some(n=>grudge.includes(n)))
      assert.ok(['11.5','12.0','12.4','7.0'].includes(id+'.'+i),name+' '+(i+1)+': '+grudge)
  })
})

test('every portrait can be drawn in every mood, with shapes of its own',()=>{
  for(const {id} of roster){
    const drawn=moods.map(mood=>face(id,mood))
    assert.equal(new Set(drawn).size,3)
    for(const svg of drawn){
      assert.doesNotMatch(svg,/NaN|undefined|Infinity|<image|href/)
      const ids=[...svg.matchAll(/<clipPath id="(\w+)"/g)].map(m=>m[1])
      assert.equal(new Set(ids).size,ids.length)
      for(const [,id] of svg.matchAll(/url\(#(\w+)\)/g))assert.ok(ids.includes(id))
    }
  }
  assert.throws(()=>face(13),RangeError)
})

test('before each bout the first blow is blocked and the rush ends in a hit',()=>{
  for(const {id,name} of roster)for(const {rival} of chapters(id)){
    const act=standoff(id,rival),at=name+' against '+roster[rival-1].name
    let n=0
    while(!act.ready&&n++<300)act.step()
    assert.equal(act.blocked>0,true,at)
    // Long talks change nothing. Both wait.
    for(let i=0;i<600;i++)act.step()
    assert.equal(act.phase,'hold',at)
    assert.deepEqual(act.match.fighters.map(f=>f.hp),[100,100],at)
    act.rush()
    for(n=0;act.phase!=='met'&&n<301;n++)act.step()
    assert.ok(n<90,at+' took '+n)
    assert.ok(act.match.fx.some(e=>e.type==='hit'),at)
    // Skipping at once works as well.
    const hasty=standoff(id,rival)
    for(let i=0;i<40;i++)hasty.step()
    hasty.rush()
    for(n=0;hasty.phase!=='met'&&n<301;n++)hasty.step()
    assert.ok(n<220,at+' hasty '+n)
  }
})
