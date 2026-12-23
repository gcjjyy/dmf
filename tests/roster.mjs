import assert from 'node:assert/strict'
import {Scene, Vector3} from 'three'
import {fighter} from '../src/fighter.js'
import {movesFor, pose} from '../src/motion.js'
import {physique} from '../src/physique.js'
import {fighterId,roster} from '../src/roster.js'
import {statSync} from 'node:fs'

const scene=new Scene()
const rig=fighter(scene)
const body=scene.children.filter(o=>o.geometry?.attributes?.color)
assert.equal(body.length,13)
assert.equal(roster.length,12)
const heads=new Set(), stances=new Set()
const heights=[],vertex=new Vector3()
const tip=(mesh,x,y,z)=>new Vector3(x,y,z).applyQuaternion(mesh.quaternion).add(mesh.position)
let frames=0
for(const {id,name} of roster){
  assert.equal(fighterId('http://localhost/?fighter='+id),id)
  assert.ok(statSync('src/portraits/'+id+'.webp').size>1000)
  const view={character:id,hit:true,hurt:true,bones:true}
  const q=physique(id)
  heights.push(.915*q.leg+.66*q.spine+.3*q.head)
  rig(pose('idle',1,id),null,view)
  const head=scene.getObjectByName('head').geometry
  heads.add(head.attributes.position.array.join(","))
  stances.add(JSON.stringify(pose('idle',1,id).rightHand))
  for(const mesh of body){
    const {position,color,normal}=mesh.geometry.attributes
    assert.ok(position.count>0 && position.count%3===0)
    assert.equal(position.count,color.count)
    assert.equal(normal.count,color.count)
    for(const attr of [position,color,normal])assert.ok(attr.array.every(Number.isFinite),name+' '+mesh.name)
  }
  for(const move of [...movesFor(id),{id:'special',frames:60}]){
    let pivot,previous
    if(move.id==='idle'){
      rig(pose('idle',move.frames,id),null,view)
      previous=body.map(m=>m.quaternion.clone())
    }
    for(let f=1;f<=move.frames;f++){
      const p=pose(move.id,f,id)
      const active=move.active&&move.active[0]<=f&&f<=move.active[1]
      const strike=rig(p,active?move.limb:null,view)
      assert.equal(!!strike,!!active)
      for(const obj of body){
        assert.ok(obj.position.toArray().every(Number.isFinite))
        assert.ok(Math.abs(obj.quaternion.length()-1)<1e-5)
      }
      const label=name+' '+move.id+' '+f
      if(previous){
        for(const [i,m] of body.entries()){
          assert.ok(m.quaternion.angleTo(previous[i])<.26,label+' sudden turn '+m.name)
          previous[i].copy(m.quaternion)
        }
      }
      for(const side of ['left','right']){
        const foot=scene.getObjectByName(side+'Foot')
        const arm=scene.getObjectByName(side+'Forearm')
        assert.ok(foot.position.distanceTo(new Vector3(...p[side+'Foot']))<.0001,label+' foot drift')
        assert.ok(tip(arm,0,-.295*q.arm,0).distanceTo(new Vector3(...p[side+'Hand']))<.0001,label+' wrist drift')
        const points=foot.geometry.attributes.position
        for(let j=0;j<points.count;j++){
          vertex.fromBufferAttribute(points,j).applyQuaternion(foot.quaternion).add(foot.position)
          assert.ok(vertex.y>=-.0011,label+' foot sank below ground')
        }
      }
      if(move.id==='high'){
        const support=scene.getObjectByName('leftFoot')
        const contact=tip(support,.16*q.foot,-q.sole*q.foot,0)
        pivot??=contact
        assert.ok(pivot.distanceTo(contact)<.0001,label+' sliding pivot')
        const fore=scene.getObjectByName('rightForearm')
        assert.ok(tip(fore,0,-.39*q.arm,0).x>fore.position.x,label+' wrist bent back')
        if(f>=13&&f<=34){
          const lateral=k=>new Vector3(0,0,1).applyQuaternion(scene.getObjectByName('right'+k).quaternion)
          assert.ok(lateral('Calf').angleTo(lateral('Foot'))<.0001,label+' ankle twist')
        }
      }
      frames++
    }
  }
}
assert.equal(heads.size,12)
assert.equal(stances.size,12)
assert.ok(Math.max(...heights)-Math.min(...heights)>.55)
for(const id of [0,13,-1,Infinity,1.2,'hello'])assert.equal(fighterId('http://localhost/?fighter='+id),0)
console.log('All '+roster.length+' models, idle stances and portraits verified. '+frames+' motion frames OK')
