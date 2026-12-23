// Where the letters of a K.O. stand, against real ends of rounds. The stage's own
// poses and camera say where the winner's head is, tick by tick.
//   node tests/knockout.mjs [matches=30] [--verbose]
import assert from 'node:assert/strict'
import * as T from 'three'
import {animator} from '../src/arena-motion.js'
import {center,framing,lookUp,pushIn} from '../src/arena-camera.js'
import {groundY} from '../src/arena-roof.js'
import {bits,createMatch,stepMatch} from '../src/combat.js'
import {cpuInput} from '../src/cpu.js'
import {fighter} from '../src/fighter.js'
import {knockout} from '../src/knockout.js'

// The shape of the stage at every size the game is checked at, and what word and
// combo take away there in heights of the stage: reach, lower edge of either.
const shapes={'320x568':[.968,.223,.322,.508],'390x844':[.698,.132,.195,.305],'768x1024':[1.143,.224,.276,.439],
  '844x390':[2.398,.286,.269,.434],'640x360':[1.988,.502,.294,.386],'1280x720':[2.073,.226,.214,.358],
  '1440x900':[1.845,.223,.212,.355],'1920x1080':[2.028,.215,.204,.342]}

const random=seed=>()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}
// Hits whatever comes to hand, so rounds end all over the roof and with any move.
function masher(rand){
  const keys=[bits.jab,bits.cross,bits.hook,bits.front,bits.high,bits.special,bits.special,bits.guard|bits.jab]
  let mask=0,left=0
  return (f,foe)=>{
    if(left-->0)return mask
    left=2+Math.floor(rand()*9)
    const roll=rand(),toward=foe.x>f.x?bits.right:bits.left
    if(Math.abs(foe.x-f.x)>1.1&&roll<.62)return mask=toward
    if(roll<.12){left+=8;return mask=bits.guard}
    if(roll<.24)return mask=rand()<.6?bits.up|toward:toward^3
    return mask=keys[Math.floor(rand()*keys.length)]|(rand()<.35?bits.down:0)
  }
}
function* ends(matches){
  for(let k=0;k<matches;k++){
    const rand=random(k*7+1),pick=()=>1+Math.floor(rand()*12),s=createMatch(pick(),pick()),mash=[masher(rand),masher(rand)]
    let was=''
    while(s.phase!=='over'&&s.tick<20000){
      stepMatch(s,s.fighters.map((f,i)=>k%6?mash[i](f,s.fighters[1-i]):cpuInput(s,2,i,{seed:k+i*99})))
      if(s.phase==='round'&&was==='fight'&&s.fighters.some(f=>!f.hp))yield structuredClone(s)
      was=s.phase
    }
  }
}

const scene=new T.Group(),rig=fighter(scene,1),box=new T.Box3()
const span=part=>(scene.updateMatrixWorld(true),box.makeEmpty(),scene.traverseVisible(o=>{if(o.geometry?.attributes.color&&(!part||o.name===part))box.expandByObject(o)}),box.clone())
// Everything the camera and the letters depend on, once for all shapes.
function film(state,until){
  const s=structuredClone(state),poses=[animator(),animator()],shots=[]
  while(s.phase==='round'&&s.timer>until){
    const heads=[]
    let top=0
    s.fighters.forEach((f,i)=>{
      const p=poses[i](f,s.fighters[1-i],s.tick,s),[dx,dy]=p.root||[0,0],up=(f.lift||0)+dy
      rig(p,null,{character:f.id})
      top=Math.max(top,span().max.y+up)
      if(!f.hp)return
      const {min,max}=span('head'),[a,b]=[min.x,max.x].map(x=>f.x+f.face*(dx+x)).sort((p,q)=>p-q)
      heads.push([a,max.y+up,b,min.y+up])
    })
    shots.push({s:structuredClone(s),heads,top})
    stepMatch(s,[0,0])
  }
  return shots
}
const ease=t=>{let a=0,b=1;for(let i=0;i<20;i++){const m=(a+b)/2;3*(1-m)**2*m*.2+3*(1-m)*m*m*.3+m**3<t?a=m:b=m}const m=(a+b)/2;return 3*(1-m)**2*m*.6+3*(1-m)*m*m+m**3}
const cut=([a,b,c,d],[e,f,g,h])=>Math.max(0,Math.min(c,g)-Math.max(a,e))*Math.max(0,Math.min(d,h)-Math.max(b,f))
const area=([a,b,c,d])=>(c-a)*(d-b)

// The corner of the box around a head and its hair is mostly air.
const graze=.06
let rounds=0,seen=0,touched=0,worst=0
const sizes=Object.fromEntries(Object.keys(shapes).map(name=>[name,[]]))
for(const state of ends(parseInt(process.argv[2])||30)){
  const down=state.fighters.filter(f=>!f.hp).length,until=down>1?150:118,shots=film(state,until)
  rounds++
  for(const [name,[aspect,wide,word,chain]] of Object.entries(shapes))for(const still of [false,true]){
    // The winner's last word or combo stands on his side of the HUD.
    const taken=state.fighters.map((f,i)=>state.winner===i?[wide,state.fighters[1-i].combo>1?chain:word]:[0,0])
    const plan=knockout(state,aspect,until,{taken,still}),at=name+' '+JSON.stringify([rounds,still,plan,state.fighters.map(f=>[f.id,f.x])])
    let height=framing(state,aspect),eye=center(state,aspect,height),most=0
    shots.forEach(({s,heads,top},tick)=>{
      // The camera follows with the springs it has in arena.js.
      const want=framing(s,aspect);height+=(want-height)*(1-Math.exp(-(want>height?16:7)/60))
      const near=height*(still?1:pushIn(s,aspect));eye+=(center(s,aspect,near)-eye)*(1-Math.exp(-11/60))
      const pan=lookUp(top,540/near),y=m=>(groundY+pan)/540-m/near
      // The letters slide for .75 s after .36 s, hud.css.
      const share=ease(Math.min(1,Math.max(0,(tick/60-.36)/.75))),size=plan.size*(1+(plan.shrink-1)*share)
      const inner=plan.from.map((x,i)=>x+(plan.to[i]-x)*share),edge=[plan.top+size*.06,plan.top+size*.78]
      const letters=[[inner[0]-size*.7,edge[0],inner[0],edge[1]],[inner[1],edge[0],inner[1]+size*.7,edge[1]]]
      for(const l of letters){
        assert.ok(l[0]>=-aspect/2-.01&&l[2]<=aspect/2+.01&&l[3]<1,'off the stage: '+at)
        taken.forEach(([w,low],i)=>assert.ok(!low||cut(l,i?[aspect/2-w,.15,aspect/2,low]:[-aspect/2,.15,w-aspect/2,low])<1e-3,'on the combo: '+at))
        for(const [a,crown,b,chin] of heads){
          const head=[(a-eye)/near,y(crown),(b-eye)/near,y(chin)]
          most=Math.max(most,cut(l,head)/area(head))
        }
      }
    })
    sizes[name].push(plan.size*plan.shrink)
    seen++;touched+=most>graze;worst=Math.max(worst,most)
    if(process.argv.includes('--verbose')&&most>graze)console.log(most.toFixed(2),at)
  }
}
assert.ok(rounds>40,'only '+rounds+' knock-outs')
// Where two fighters stand in the corner of an upright phone a letter may still
// touch the hair.
assert.ok(touched<=seen*.005&&worst<=.15,'on the winner\'s head: '+touched+' of '+seen+', at worst '+worst.toFixed(2))
const middle=list=>list.sort((a,b)=>a-b)[list.length>>1].toFixed(2)
console.log('knockout OK',JSON.stringify({rounds,seen,touched,worst:+worst.toFixed(2)}),Object.entries(sizes).map(([name,list])=>name+' '+middle(list)).join(', '))
