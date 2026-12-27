// The stage camera calls these paintings just like the ordinary rooftop.
// Panoramas are made once. Only small moving details are drawn every frame.
import {horizon} from './arena-sky.js'
import {clamp,picture} from './arena-paint.js'
import {dice,landTop} from './story-brushes.js'
import {tokyo,seoul} from './story-east.js'
import {hongkong,newyork} from './story-harbours.js'
import {cairo,rio} from './story-sun.js'

const destinations={tokyo,seoul,hongkong,newyork,cairo,rio}

export function* cityHorizon(shape,theme,city){
  const scene=destinations[city]
  if(!scene)return yield* horizon(shape,theme)
  const w=Math.ceil(270*shape)+108
  const pane=(top,bottom,paint,seed)=>picture(2*w,bottom-top,c=>{
    c.translate(w,-top)
    paint(c,dice(seed),w)
  })
  const sky=pane(-180,450,scene.sky,134)
  yield
  const land=pane(landTop,720,scene.land,712)
  yield
  // An ornament is drawn from the edge of the picture inward on either side.
  const flanks=[]
  for(const sign of [-1,1]){
    flanks.push(picture(308,568,c=>scene.edge(c,dice(83+sign),sign)))
    yield
  }
  return (c,mid,pan,tick,half)=>{
    c.save()
    c.imageSmoothingEnabled=false
    // Keep landmarks in view on a tall phone. Scale about the horizon, so
    // roofs still meet the deck and the tower's spire clears the clock.
    const k=clamp(Math.sqrt(half/406),.70,1),span=half/k
    c.translate(0,238*(1-k));c.scale(k,k)
    c.drawImage(sky,-w-mid*2,-180+pan*.32)
    c.translate(-mid*7,pan*.56)
    c.drawImage(land,-w,landTop)
    scene.animate(c,tick,span+52)
    for(const [i,flank] of flanks.entries()){
      const sign=i?1:-1,scale=clamp(span/454,.48,1)
      c.save()
      c.translate(sign*(span+22)+mid*5,325*(1-scale)+pan*.18)
      c.scale(-sign*scale,scale)
      c.drawImage(flank,0,0)
      c.restore()
    }
    c.restore()
  }
}
