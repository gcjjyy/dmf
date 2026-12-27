import test from 'node:test'
import assert from 'node:assert/strict'
import {tour,leg,track,challenge} from '../src/world.js'
test('six flights leave Seoul and circle back with no jumps at the date line',()=>{
  assert.deepEqual(tour.map(c=>c.id),['tokyo','hongkong','cairo','rio','newyork','seoul'])
  for(const [i,city] of tour.entries()){
    const {from,to,path,km}=leg(i)
    assert.equal(from,tour.at(i-1))
    assert.equal(to,city)
    assert.equal(path[0][0],from.lon)
    assert.ok(Math.abs(path.at(-1)[0]-to.lon)%360<.01)
    assert.ok(Math.abs(path.at(-1)[1]-to.lat)<.01)
    assert.ok(km>1000&&km<14000)
    for(let j=1;j<path.length;j++)assert.ok(Math.abs(path[j][0]-path[j-1][0])<6)
  }
})
test('challenges count the player on the left only, and carry across rounds',()=>{
  const match={fighters:[{best:1,hp:60,peak:10},{wins:1}],fx:[],tick:42}
  assert.deepEqual(tour.map((_,i)=>challenge(i,match)),[false,false,false,true,false,false])
  match.fx=[{type:'grab',attacker:1,tick:42}]
  track(match)
  assert.equal(challenge(1,match),false)
  match.fx=[{type:'grab',attacker:0,tick:42},{type:'super',attacker:0,tick:42}]
  track(match)
  match.fx=[]
  Object.assign(match.fighters[0],{best:3,peak:25})
  match.fighters[1].wins=0
  assert.ok(tour.every((_,i)=>challenge(i,match)))
})
