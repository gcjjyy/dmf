import assert from 'node:assert/strict'
import { Scene, Euler, Line3, Quaternion, Vector3 } from 'three'
import { fighter } from '../src/fighter.js'
import { moves, pose } from '../src/motion.js'

const scene = new Scene()
const apply = fighter(scene)
const view = { hit:true, bones:true, hurt:true }
let frames = 0, attacks = 0
const orientation = angles => new Quaternion().setFromEuler(
  new Euler(...angles,'YZX'))
for (const move of moves) {
  const samples = []
  for (let f = 1; f <= move.frames; f++) {
    const p = pose(move.id, f)
    for (const [sign,side] of [[1,'right'],[-1,'left']]){
      const hip = new Vector3(...p.hip)
      const leg = new Vector3(0,0,.11*sign).applyQuaternion(orientation([p.hipTilt ?? 0,p.hipYaw,0])).add(hip)
      const arm = new Vector3(0,.56,.245*sign).applyQuaternion(orientation(p.body)).add(hip)
      const id = move.id+' '+f+' '+side
      assert.ok(arm.distanceTo(new Vector3(...p[side+'Hand']))<=.62001,id+' hand beyond reach')
      assert.ok(leg.distanceTo(new Vector3(...p[side+'Foot']))<=.91501,id+' foot beyond reach')
    }
    const active = !!(move.active && f>=move.active[0] && f<=move.active[1])
    const box = apply(p, active ? move.limb : null, view)
    assert.equal(!!box,active)
    if (active) {
      assert.ok(box.x > .5 && box.y > 1 && box.x < 1.6 && box.y < 2)
      attacks++
    }
    scene.updateMatrixWorld()
    scene.traverseVisible(node=>assert.ok(node.matrixWorld.elements.every(Number.isFinite)))
    samples.push({p, box})
    frames++
  }
  for (let f = move.frames; f>=1; f--) {
    const {p,box} = samples[f-1]
    assert.deepEqual(pose(move.id,f),p)
    assert.deepEqual(apply(p,box ? move.limb : null,view),box)
  }
}
console.log(moves.length,'moves,',frames,'frames,',attacks,'active frames. Reach, transforms and reverse seek OK')

// The shin and foot may point at different angles but their lateral axes
// must stay aligned. Sample between frames to catch sudden joint flips.
const thigh = scene.getObjectByName('rightThigh')
const shin = scene.getObjectByName('rightCalf')
const foot = scene.getObjectByName('rightFoot')
const forearm = scene.getObjectByName('rightForearm')
const upperLeg = new Line3(thigh.position,shin.position)
let previousForearm
const support = scene.getObjectByName('leftFoot')
const lateral = bone => new Vector3(0,0,1).applyQuaternion(bone.quaternion)
const degrees = angle => angle * 180 / Math.PI
let pivot, previous, maxTwist = 0
for(let f=1;f<=moves.find(m=>m.id==='high').frames;f+=.25){
  const p = pose('high',f)
  apply(p,null,view)
  // The counter-swing must not fold the glove behind the elbow or
  // drive it through the kicking leg, even at slow-motion samples.
  const fist = new Vector3(0,-.39,0).applyQuaternion(forearm.quaternion).add(forearm.position)
  assert.ok(fist.x > forearm.position.x, 'right glove behind elbow at '+f)
  if (f>=21 && f<=25) assert.ok(fist.y < forearm.position.y, 'glove turned up at '+f)
  const nearest = upperLeg.closestPointToPoint(fist,true,new Vector3())
  assert.ok(fist.distanceTo(nearest)>.24, 'right glove too close to thigh at '+f)
  if(previousForearm){
    assert.ok(degrees(forearm.quaternion.angleTo(previousForearm))<5,'forearm snapped at '+f)
  }
  previousForearm=forearm.quaternion.clone()
  const anchor = new Vector3(.16,-.095,0).applyQuaternion(support.quaternion).add(support.position)
  pivot ??= anchor
  assert.ok(anchor.distanceTo(pivot)<.001, 'support foot slid at '+f)
  const twist = degrees(lateral(shin).angleTo(lateral(foot)))
  assert.ok(twist<30, 'ankle twisted at '+f)
  if(f>=13 && f<=34){
    maxTwist = Math.max(maxTwist,twist)
    assert.ok(twist<.01, 'ankle and shin separated at '+f)
  }
  if(previous){
    assert.ok(degrees(thigh.quaternion.angleTo(previous))<5,'thigh snapped at '+f)
  }
  previous=thigh.quaternion.clone()
  const points = foot.geometry.attributes.position
  const vertex = new Vector3()
  for(let j=0;j<points.count;j++){
    vertex.fromBufferAttribute(points,j).applyQuaternion(foot.quaternion).add(foot.position)
    assert.ok(vertex.y>=-.0011,'right foot sank below floor at '+f)
  }
}
console.log('High kick arm, pivot, swing, landing OK. Peak lateral twist during swing:',maxTwist.toFixed(3),'deg')
