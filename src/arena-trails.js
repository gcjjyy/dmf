// A limb covers up to 40 centimetres between two images. A trail joins them.
//
// It follows the path the limb really took: the pose at earlier frames, on the
// ground the fighter covered since. Nothing is remembered from the images that
// were shown, so a rewind cannot tear it.
import { Group, Vector3 } from 'three'
import { clips, hop, skills, soar, strikes, traits } from './arsenal.js'
import { combatPose } from './combat.js'
import { fighter } from './fighter.js'
import { physique } from './physique.js'
import { clamp, smooth } from './arena-paint.js'
import { tones } from './arena-impacts.js'

const before=3, after=2
// Frames of tail, half the width in metres and opacity, by weight.
const weights=[[3,.014,.85],[3.5,.024,.85],[4.5,.042,.90]]

// The rules let a limb begin at the hand or the sole. So does the trail.
const joint=limb=>limb.replace('Hand','Forearm').replace('Foot','Calf')
function measure(root,id,limb,tip,bend){
  const q=physique(id),hand=limb.endsWith('Hand')
  const part=root.getObjectByName(hand?joint(limb):limb)
  if(hand)tip.set(0,-.39*q.arm,0)
  else tip.set(.154*q.foot,-.044*q.foot,0)
  tip.applyQuaternion(part.quaternion).add(part.position)
  bend.copy(root.getObjectByName(joint(limb)).position)
}

// Which limbs strike when: [limb, first frame, last frame, weight, colour].
function blows(f){
  const strike=strikes[f.move]
  if(strike){
    const {limb,active:[first,last]}=clips[f.move]
    return [[limb,first,last,[0,0,1,1,2][strike.tier]??1,'#ffffff']]
  }
  if(f.move!=='special')return []
  const {pulses,lasts=4}=skills[f.id],tone=tones[f.id]
  if(f.id===8)return f.quick?['leftHand','rightHand'].map(limb=>[limb,pulses[0][0],pulses[0][0]+3,1,tone]):[]
  return pulses.filter(row=>typeof row[3]==='string').flatMap(([first,,,limb],i,all)=>
    (f.id===12?['leftHand','rightHand']:[limb]).map(l=>[l,first,first+lasts-1,i<all.length-1?1:2,tone]))
}

const ghost=new Group(), paths=new Map()
let rig
function past(id,foe,move,limb,frame){
  frame=Math.round(frame*8)/8
  const key=[id,foe,move,limb,frame].join()
  if(!paths.has(key)){
    rig||=fighter(ghost,id)
    rig(combatPose({id,move,frame},{id:foe}),null,{character:id})
    const tip=new Vector3(),bend=new Vector3()
    measure(ghost,id,limb,tip,bend)
    if(paths.size>6000)paths.clear()
    paths.set(key,{tip,bend})
  }
  return paths.get(key)
}

// On its way back a limb would draw its streak ahead of itself.
function returning(f,foe,limb,first){
  const step=(a,b)=>past(f.id,foe.id,f.move,limb,b).tip.clone().sub(past(f.id,foe.id,f.move,limb,a).tip)
  const now=step(f.frame-1,f.frame),blow=step(first-1,first)
  return now.length()>.03&&now.dot(blow)<.25*now.length()*blow.length()
}

// Where the fighter stood `ago` frames before, relative to now.
function root(f,ago){
  const q=traits[f.id]
  if(f.leap)return [f.leap<=hop.last?-f.dir*f.speed/60*ago:0,(soar(f.leap-ago)-soar(f.leap))*hop.height*q.leap]
  const rows=f.move==='special'?skills[f.id].travel:[[1,clips[f.move].active[0],strikes[f.move].step*q.step]]
  let x=0
  for(const [start,end,dx] of rows)x-=f.face*dx*(smooth((f.frame-start)/(end-start))-smooth((f.frame-ago-start)/(end-start)))
  return [x,0]
}

const tip=new Vector3(), bend=new Vector3(), point=new Vector3()
// Two curves through five points, there on one side and back on the other.
function band(c,there,back){
  const curve=([a,b,d])=>c.quadraticCurveTo(2*b[0]-(a[0]+d[0])/2,2*b[1]-(a[1]+d[1])/2,d[0],d[1])
  c.beginPath()
  c.moveTo(there[0][0],there[0][1])
  curve(there);curve(there.slice(2))
  c.lineTo(back[4][0],back[4][1])
  curve([back[4],back[3],back[2]]);curve([back[2],back[1],back[0]])
  c.closePath();c.fill()
}
function ribbon(c,path,width){
  const edge=s=>path.map(([x,y],i)=>{
    const a=path[Math.max(0,i-1)],b=path[Math.min(4,i+1)]
    const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1,w=s*width*(1-i/4)
    return [x-dy/l*w,y+dx/l*w]
  })
  band(c,edge(1),edge(-1))
}

// `project` turns a point of the scene into one of the picture. Behind the
// fighters goes a wake as broad as the fist or foot, which shows on both sides
// of a straight arm. In front only a thin line.
export function trails(c,state,actors,project,unit,behind){
  state.fighters.forEach((f,i)=>{
    const foe=state.fighters[1-i],figure=actors[i].root
    for(const [limb,first,last,weight,color] of blows(f)){
      const t=f.frame
      if(t<first-before||t>last+after)continue
      let [length,width,alpha]=weights[weight]
      // Once the blow has landed the tail runs into the fist.
      if(f.touch>=first&&f.touch<=last){
        const hit=state.fx?.findLast(e=>e.attacker===i&&e.tick<=state.tick)
        length*=1-clamp((hit?state.tick-hit.tick:9)/5)
      }
      length=Math.min(length,t-1)
      const strength=Math.min(1,(t-first+before+1)/before,(last+after+1-t)/after)
      if(length<.5||strength<=0||t>first&&returning(f,foe,limb,first))continue
      measure(figure,f.id,limb,tip,bend)
      const now=past(f.id,foe.id,f.move,limb,t)
      // While a move is still blending in, or when a body stops the limb, the
      // figure differs from the clip. Shift the whole path onto the figure.
      const shift=tip.clone().sub(now.tip),outer=[],inner=[]
      for(let j=0;j<5;j++){
        const ago=length*j/4,pose=j?past(f.id,foe.id,f.move,limb,t-ago):now
        const [dx,dy]=j?root(f,ago):[0,0]
        const place=v=>{
          figure.localToWorld(point.copy(v).add(shift))
          point.x+=dx;point.y+=dy
          return project(point)
        }
        outer.push(place(pose.tip))
        inner.push(place(pose.tip.clone().lerp(pose.bend,.42*(1-j/4))))
      }
      let run=0
      for(let j=1;j<5;j++)run+=Math.hypot(outer[j][0]-outer[j-1][0],outer[j][1]-outer[j-1][1])
      if(run<unit*.10)continue
      c.save()
      c.fillStyle=color
      if(behind){
        c.globalAlpha=alpha*strength*.42
        ribbon(c,outer,(limb.endsWith('Hand')?.098:.105)*unit)
      }else{
        // The blade between hand and forearm, or foot and shin.
        c.globalAlpha=alpha*strength*(weight?.34:.22)
        band(c,outer,inner)
        if(weight)ribbon(c,outer,width*2.1*unit)
        c.globalAlpha=alpha*strength
        ribbon(c,outer,width*unit)
        if(color!=='#ffffff'){c.fillStyle='#ffffff';ribbon(c,outer,width*.42*unit)}
      }
      c.restore()
    }
  })
}
