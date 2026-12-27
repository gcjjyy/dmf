// The roof they fight on. Its floor is a plane seen by the same camera as the
// fighters: a point `x` metres from the middle and `k` times as large as in
// the plane of the fight is drawn at (x-mid)*unit*k, 187+267*k.
//
// Lines across the floor keep their height on the screen whatever the camera
// does. Moving and zooming only shears and stretches the picture sideways, so
// it is painted once and drawn as a whole.
import {floor,fence} from './story-floor.js'
import { stage } from './arsenal.js'
import { glow, picture } from './arena-paint.js'
import { gradient, line, rect } from './arena-sky.js'

export const horizonY=187, groundY=454
const drop=groundY-horizonY
const back=377, front=572
// The wall stands where the back of a broad fighter in the corner would touch it.
export const limit=stage.wall+.5
const thick=.17, base=167, far=(back-horizonY)/drop, near=(front-horizonY)/drop
// Where the far edge of the floor begins and ends on the screen. In between the
// city ends at `back`, further out it goes on below.
export const brink=(mid,unit)=>[-1,1].map(side=>(side*limit-mid)*unit*far)

function paintDeck(c,p,city){
  const X=(x,y)=>x*base*(y-horizonY)/drop
  const w=X(limit+thick,front)
  c.beginPath()
  c.moveTo(X(-limit-thick,back),back);c.lineTo(X(limit+thick,back),back)
  c.lineTo(w,front);c.lineTo(-w,front);c.closePath()
  c.save();c.clip()
  if(city){floor(c,city,w,X);c.restore();return}
  rect(c,gradient(c,back,165,p.deck),-w,back,w*2,front-back)
  const light=c.createLinearGradient(-X(limit,groundY),0,X(limit,groundY),0)
  for(const [t,s] of p.sheen)light.addColorStop(t,s)
  rect(c,light,-w,back,w*2,front-back)
  const [seam,shine,groove,ridge,bolt,gleam]=p.joint
  for(const y of [387,411,440,478,527]){
    rect(c,groove,-w,y,w*2,1)
    rect(c,ridge,-w,y+1,w*2,1)
  }
  const step=.71,seams=Math.floor(limit/step)
  for(let j=-seams;j<seams;j++){
    const x=(j+.5)*step
    line(c,seam,1.45,X(x,back),back,X(x,front),front)
    line(c,shine,1,X(x,back)+1,back,X(x,front)+1,front)
    for(const y of [411,440,478,527]){
      rect(c,bolt,X(x,y)-2,y-1,5,2)
      rect(c,gleam,X(x,y)-2,y+1,5,1)
    }
  }
  const [stripe,tick,mark,ring]=p.paint
  for(const y of [395,400,498,505])rect(c,stripe,-w,y,w*2,y===400||y===498?1.5:3)
  const marks=Math.floor((limit+thick)/.1207)
  for(let j=-marks;j<=marks;j++){
    const x=j*.1207
    line(c,tick,1,X(x,509),509,X(x-.04,516),516)
    if(j%5===0)line(c,mark,3,X(x,508),508,X(x-.04,521),521)
  }
  for(const [meters,stroke,alpha] of [[1.55,2,.5],[1.48,5,.44],[1.36,1,.58],[.51,2,.4]]){
    c.strokeStyle=ring;c.globalAlpha=alpha;c.lineWidth=stroke
    c.beginPath()
    c.ellipse(0,groundY,meters*base,meters*base*.176,0,0,Math.PI*2);c.stroke()
  }
  c.globalAlpha=1
  for(let i=-1;i<=1;i++)line(c,ring+'80',base*.076,X(i*.124-.09,463),463,X(i*.124+.09,445),445)
  // Faint warm reflections on the outer lanes.
  for(const x of [-4.3,-2.1,2.1,4.3])for(let i=0;i<9;i++){
    const len=i*4+32
    rect(c,p.puddle,x*base-len*.5+Math.sin(3*i+x)*15,380+i*2,len,1)
  }
  // The walls keep the low sun off the floor next to them.
  for(const s of [-1,1])for(const [inner,alpha] of [[.62,.10],[.34,.14],[.14,.20]]){
    c.fillStyle='#12123a';c.globalAlpha=alpha
    c.beginPath()
    c.moveTo(X(s*limit,back),back);c.lineTo(X(s*(limit-inner),back),back)
    c.lineTo(X(s*(limit-inner),front),front);c.lineTo(X(s*limit,front),front)
    c.fill()
  }
  c.globalAlpha=1
  c.restore()
}

// The barrier along the far edge, painted at the scale of that edge.
const railTop=40
function paintRail(c,p){
  const [wire,shine,post,lit,edge,warm,kerb,cold]=p.rail
  const w=limit*base*far
  rect(c,edge,-w,-8,w*2,23)
  rect(c,warm,-w,-8,w*2,1)
  for(let y=-46;y<-8;y+=18){
    rect(c,wire,-w,y,w*2,4)
    rect(c,shine,-w,y,w*2,1)
  }
  const count=Math.round(limit/.35),step=w*2/count
  for(let i=1;i<count;i++){
    const x=Math.round(i*step-w)
    rect(c,post,x-3,-48,7,48)
    rect(c,lit,x-3,-48,2,48)
    rect(c,'#201d39',x-5,-49,10,5)
    const hue=(i+3)%4===0?'#ff694e':'#93c9ff'
    glow(c,x,-52,14,hue+'ae')
    rect(c,hue,x-3,-53,6,3)
    rect(c,'#ffe7cd',x-2,-53,4,1)
  }
  for(let i=0;i<count;i++){
    const x=i*step-w
    rect(c,kerb,x+4,-6,step-8,5)
    rect(c,cold,x+10,-4,step-20,2)
    for(let j=-1;j<=1;j++)rect(c,'#393047',x+step*.5+j*4,-5,2,3)
  }
}

const block=(c,color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
// Even steps in depth are not even steps on the screen: the scales of the posts
// along the walls, and of the four corners of every hazard stripe.
const depth=z=>1/(1/far-Math.min(1,z)*(1/far-1/near))
const posts=[0,1,2,3,4,5,6,7,8].map(i=>depth(i/8*.995))
// Room for the glow around a lamp, and the length of a post, in pixels at `base`.
const lampX=32, lampY=32, postage=(1.12-.40)*base
const stripes=Array.from({length:26},(_,i)=>[i,i+.5,i+.85,i+.35].map(z=>depth(z/26)))

// `fine` is the resolution of the pictures, 1 for a view 540 pixels high.
export function* rooftop(p,fine,city){
  const half=(limit+thick)*base*near
  const deck=picture(half*2*fine,(front-back)*fine,c=>{
    c.scale(fine,fine);c.translate(half,-back)
    paintDeck(c,p,city)
  })
  yield
  const span=limit*base*far+20
  const rail=picture(span*2*fine,(railTop+30+18)*fine,c=>{
    c.scale(fine,fine);c.translate(span,railTop+30)
    if(city)fence(c,city,limit*base*far)
    else paintRail(c,p)
  })
  const [inner,high,top,warm]=p.wall
  yield
  // A post of the side walls with its lamp, the sun on the side that faces the
  // middle of the roof. Red and blue ones take turns.
  const sharp=1.2*fine
  const lamps=['#ff694e','#93c9ff'].map(hue=>[-1,1].map(side=>picture(lampX*2*sharp,(lampY+postage)*sharp,c=>{
    c.scale(sharp,sharp);c.translate(lampX,lampY)
    block(c,'#231f3f',-7,0,14,postage)
    block(c,warm,side>0?-7:2.8,0,4.2,postage)
    glow(c,0,0,31,hue+'ae')
    block(c,hue,-7,-4.9,14,6.3)
    block(c,'#ffe7cd',-4.2,-4.9,8.4,2.8)
  })))

  // One side of the roof. A corner is given by its scale, which stands for the
  // depth, and by its height and its distance outwards, both in metres.
  function wall(c,side,mid,unit){
    const x=(k,o=0)=>(side*(limit+o)-mid)*unit*k, y=(k,h=0)=>horizonY+k*(drop-h*unit)
    const face=(color,low,high)=>{
      c.fillStyle=color;c.beginPath()
      c.moveTo(x(far),y(far,low));c.lineTo(x(near),y(near,low))
      c.lineTo(x(near),y(near,high));c.lineTo(x(far),y(far,high))
      c.fill()
    }
    const h=.40
    face(inner,0,h)
    face(high,h*.52,h)
    c.fillStyle='#ff9b57'
    for(const [a,b,d,e] of stripes){
      c.beginPath()
      c.moveTo(x(a),y(a,h*.56));c.lineTo(x(b),y(b,h*.56))
      c.lineTo(x(d),y(d,h*.94));c.lineTo(x(e),y(e,h*.94))
      c.fill()
    }
    // The top, and the end that very wide windows show.
    c.fillStyle=top;c.beginPath()
    c.moveTo(x(far),y(far,h));c.lineTo(x(near),y(near,h))
    c.lineTo(x(near,thick),y(near,h));c.lineTo(x(far,thick),y(far,h))
    c.fill()
    c.fillStyle=inner
    c.fillRect(Math.min(x(near),x(near,thick)),y(near,h),thick*unit*near,h*unit*near)
    // Rails and posts, far ones first.
    for(const bar of [.72,1.04]){
      face('#231f3f',bar-.022,bar+.022)
      face(warm,bar+.009,bar+.023)
    }
    for(const [i,k] of posts.entries()){
      const scale=unit*k/base
      c.drawImage(lamps[i%2][side<0?0:1],x(k)-lampX*scale,y(k,1.12)-lampY*scale,lampX*2*scale,(lampY+postage)*scale)
    }
  }

  return (c,width,mid,unit)=>{
    const s=unit/base
    c.save()
    c.translate(-mid*unit*far,back);c.scale(s,s)
    c.drawImage(rail,-span,-railTop-30,span*2,railTop+48)
    c.restore()
    c.save()
    c.transform(s,0,-mid*unit/drop,1,mid*unit*horizonY/drop,0)
    c.drawImage(deck,-half,back,half*2,front-back)
    c.restore()
    for(const side of [-1,1])if((side*limit-mid)*unit*far*side<width/2+30)wall(c,side,mid,unit)
  }
}
