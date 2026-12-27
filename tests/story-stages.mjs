import assert from 'node:assert/strict'
import test from 'node:test'
import {breadth} from '../src/arena-sky.js'
import {themes} from '../src/arena-themes.js'
import {cityHorizon} from '../src/story-stages.js'
import {tour} from '../src/world.js'
import {pen,withPaper} from './pen.mjs'

test('each stop has a distinct moving scene covering the camera through a jump',()=>withPaper(()=>{
  const signatures=new Set()
  for(const {id,hour} of tour){
    const work=cityHorizon(breadth(3.6),themes[hour],id)
    let step
    do{step=work.next()}while(!step.done)
    const draw=(tick,half=480,mid=0,pan=0)=>{
      const c=pen()
      step.value(c,mid,pan,tick,half,[-half,half])
      assert.equal(c.depth,0,id)
      assert.deepEqual(c.matrix,[1,0,0,1,0,0],id)
      return c.log
    }
    const first=draw(0)
    assert.notDeepEqual(draw(120),first,id+' moves')
    assert.deepEqual(draw(0),first,id+' rewinds')
    signatures.add(JSON.stringify(first))
    for(const half of [125,180,360,480,972])for(const mid of [-5.7,0,5.7])for(const pan of [0,84]){
      const [sky,land]=draw(74,half,mid,pan)
      for(const [kind,left,,right] of [sky,land]){
        assert.equal(kind,'image')
        assert.ok(left<=-half-10&&right>=half+10,id+' reaches both corners')
      }
      assert.ok(sky[2]<=-10&&sky[4]>=land[2]&&land[4]>=550,id+' covers the frame')
    }
  }
  assert.equal(signatures.size,tour.length)
}))
