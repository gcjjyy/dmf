import assert from 'node:assert/strict'
import {test} from 'node:test'
import {roster} from '../src/roster.js'
import * as circuit from '../src/story-script.js'

const {chapters,storyTitle}=circuit
const ids=roster.map(f=>f.id)
const rounds=['64강','32강','16강','8강','준결승','결승']

test('the circuit exposes only the tournament name and match schedule',()=>{
  assert.deepEqual(Object.keys(circuit).sort(),['chapters','storyTitle'])
  assert.equal(storyTitle,'월드 서킷')
})

test('every fighter has six distinct opponents and appears once in each round',()=>{
  assert.equal(ids.length,12)
  const byStage=rounds.map(()=>new Set())
  for(const {id,name} of roster){
    const route=chapters(id)
    assert.equal(route.length,rounds.length,name)
    assert.equal(new Set(route.map(c=>c.rival)).size,rounds.length,name)
    for(const [i,match] of route.entries()){
      assert.deepEqual(Object.keys(match).sort(),['rival','round'])
      assert.equal(match.round,rounds[i],name)
      assert.ok(ids.includes(match.rival)&&match.rival!==id,name)
      byStage[i].add(match.rival)
    }
  }
  for(const rivals of byStage)assert.equal(rivals.size,ids.length)
})

test('changing a returned schedule leaves the original matches intact',()=>{
  const route=chapters(1)
  route[0].rival=1
  route[0].round=''
  route.pop()
  const original=chapters(1)
  assert.equal(original.length,6)
  assert.deepEqual(original[0],{rival:3,round:'64강'})
})

test('invalid fighter IDs cannot select a route',()=>{
  for(const id of [undefined,null,0,-1,13,1.5,'1',NaN]){
    assert.throws(()=>chapters(id),RangeError)
  }
})
