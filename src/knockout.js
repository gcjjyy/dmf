// Where the letters of a K.O. stand: beside the two fighters, giving way to the
// body that is thrown, never on the winner's face or on the last combo.
import {combatPose,stepMatch} from './combat.js'
import {center,framing,pushIn} from './arena-camera.js'
import {groundY} from './arena-roof.js'
import {physique} from './physique.js'

// In metres, from the middle of a fighter: how far the head of the winner leans
// back and forward at least, half the width of a head with its hair, and what else a
// body takes on its feet and in the air. Then the lowest chin, usually and in a
// sweep, the tallest fighter, how far a flying body reaches up, how far behind the
// middle its head may be, and how far below the line of the feet once it lies there.
const back=.65, front=.75, wide=.42, standing=.3, flying=.35, chin=.74, dive=.5, tall=2.25, flat=.9, supine=1.2, sunk=.3
// In sizes of the letters: the width of one, of both, the space between them and
// the height.
const one=.74, both=1.5, space=.03, rise=.8
// In heights of the stage: the largest letters and their usual place, the lower
// edge of the HUD, the floor, and where the letters have to end.
const largest=.42, usual=.36, roof=.2, floor=groundY/540, bottom=.97
// How small they may get while they give way, and in the tightest corner.
const least=.62, smallest=.12
const struck=new Set(['air','down','rise'])

// Moves of somebody's own take the head further than any blow of everybody's, and some of
// them head over heels: how far it reaches back and forward in this one, on this tick, and
// how low.
const up=([x,y,z])=>[Math.sin(x)*Math.sin(y)-Math.cos(x)*Math.sin(z)*Math.cos(y),Math.cos(x)*Math.cos(z)]
function leans(f,foe){
  if(f.move!=='special')return [back,front,f.move==='sweep'?dive:chin]
  const p=combatPose(f,foe),q=physique(f.id),size=p.size??1,body=up(p.body),head=up(p.head)
  const [x,y]=[0,1].map(k=>(p.root?.[k]||0)+size*(p.hip[k]+.66*q.spine*body[k]+.2*q.head*head[k]))
  return [Math.max(back,wide*size-x),Math.max(front,wide*size+x),Math.min(chin,f.lift+y-.3*size)]
}

// Nobody can act any more, so the match itself tells what comes next, and the
// rules of the camera where it will be seen: tick by tick the highest point of
// both fighters and what they take, left and right, at head height and below.
function ahead(s,aspect,until,still,cover){
  const run=structuredClone(s),film=[]
  while(!film.length||run.phase==='round'&&run.timer>until){
    const height=framing(run,aspect)*(still?1:pushIn(run,aspect)),eye=center(run,aspect,height,cover)
    film.push(run.fighters.map((f,i)=>{
      // Whoever wins a trade may be sent to the floor as well, head up at first,
      // and get up again before the call is over. His shot may also strike while he
      // has been flying for a while.
      const first=run.stop||!film.length,up=f.hp?!struck.has(f.move)||first&&f.frame<4:first
      const body=up?standing:flying,[behind,before,low]=up?leans(f,run.fighters[1-i]):[supine,flying]
      const [a,b]=!f.hp?[body,body]:f.face>0?[behind,before]:[before,behind]
      const span=(a,b)=>[f.x-a,f.x+b].map(x=>(x-eye)/height)
      const reach=up||f.hp&&f.move==='air'?tall:f.lift||f.move==='rise'?flat:0
      return {head:span(a,b),legs:span(body,body),top:floor-(f.lift+reach)/height,
        chin:up?floor-low/height:f.hp?floor+sunk/height:0}
    }))
    stepMatch(run,[0,0])
  }
  return film
}

// Everything is measured from the middle of the stage, in heights of the stage.
// `until` is the timer that ends the call, `taken` what else stands at the left and
// at the right edge: how far it reaches in, and down. `still` says that the camera
// does not move in, `cover` what the camera knows of the pad. The answer has the size of the letters, their upper edge and
// the inner edges of K. and O., at first and after they have given way.
export function knockout(s,aspect,until,{taken=[[0,0],[0,0]],still=false,cover}={}){
  const film=ahead(s,aspect,until,still,cover),all=film.flat()
  const free=y=>taken.map(([wide,low],i)=>(low>y?aspect/2-wide:aspect/2)*(i?1:-1))
  function plan(y,part='head'){
    const [a,b]=free(y),[p,q]=film[0].map(f=>f[part]).sort((f,g)=>f[0]-g[0]),from=[p[0],Math.max(p[1],q[1])]
    const high=Math.min(largest,(bottom-y)/rise),size=Math.max(smallest,Math.min(high,(from[0]-a)/one,(b-from[1])/one))
    // Whoever has come down lies below the letters.
    const near=all.filter(f=>f.top<y+size*rise).map(f=>f[part])
    const left=Math.min(from[0],...near.map(f=>f[0])),right=Math.max(from[1],...near.map(f=>f[1]))
    const room=Math.min(size,(left-a)/one,(b-right)/one),end=Math.max(smallest,size*least,room)
    // Together on one side, between the two or above them.
    const block=(a,b,top=y,most=high)=>({size:Math.min(most,(b-a)/both),top,at:(a+b)/2})
    const over=Math.min(...all.map(f=>f.top))-roof
    const {at,...best}=[block(a,left),block(right,b),block(p[1],q[0]),block(...free(roof),roof,over/rise)]
      .reduce((x,y)=>y.size>x.size?y:x)
    const inner=[at-best.size*space,at+best.size*space]
    // To frame the two is worth more than size.
    return best.size>smallest&&best.size>room*1.4?{...best,room:best.size,shrink:1,from:inner,to:inner}:
      {size,room:end>room?room*.7:room,top:y,shrink:end/size,from,to:[Math.max(left,a+end*one),Math.min(right,b-end*one)]}
  }
  // Beside the heads, below the last combo, or where no head comes down to.
  const low=Math.max(...all.map(f=>f.chin)),feed=Math.max(usual,...taken.map(([,low])=>low))
  return [plan(usual),plan(feed),plan(Math.max(low,feed),'legs')].reduce((x,y)=>y.room>x.room*1.3?y:x)
}
