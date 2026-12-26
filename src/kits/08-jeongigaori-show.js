// What runs through 전기가오리 takes the shape of the fish he is named after: fins
// between his paws and his feet, a tail with a sting, the lines of a field around him.
// It is wound up like a coil, and a battery tells everybody how much of it there is.
// What he brings along otherwise comes from the same sea: sand, and the weather above.
import {arc,blend,bolt,burst,clamp,fade,fill,glow,ink,noise,out,picture,polygon,shard,smooth,tau} from '../arena-brushes.js'
import {cues,glass} from '../sound-effects.js'
import {pitch} from '../sound-voice.js'

const {abs,ceil,cos,floor,hypot,max,min,sin,PI}=Math
const night='#0b1f47', deep='#143f80', sea='#2272bd', sky='#75bdeb', foam='#dff5ff', spark='#fff4a8', hot='#ffd83d'
const sand='#f3dca4', dune='#d3aa66', clay='#94703f'

// Painted once in a measure of its own, `box` [left, right, low, high], then stamped.
const album=new Map()
function still(name,box,paint,fine=170){
  let page=album.get(name)
  if(!page){
    const [l,r,b,t]=box
    page={box,image:picture((r-l)*fine,(t-b)*fine,c=>{c.scale(fine,-fine);c.translate(-l,-t);c.lineJoin='round';paint(c)})}
    album.set(name,page)
  }
  return page
}
function stamp(c,{image,box:[l,r,b,t]},x,y,{wide=1,high=wide,turn=0,alpha=1}={}){
  if(alpha<=.01||!wide||!high)return
  c.save()
  c.globalAlpha=min(1,alpha);c.translate(x,y);c.rotate(turn);c.scale(wide,-high)
  c.drawImage(image,l,-t,r-l,t-b)
  c.restore()
}
// Between rows [frame, numbers...], eased.
function along(t,rows){
  const i=rows.findIndex(row=>t<=row[0])
  if(i<1)return i?rows.at(-1).slice(1):rows[0].slice(1)
  const [a,b]=[rows[i-1],rows[i]],u=smooth((t-a[0])/(b[0]-a[0]))
  return a.slice(1).map((x,j)=>x+(b[j+1]-x)*u)
}
const face=(c,color,points)=>{c.fillStyle=color;c.beginPath();for(const [x,y] of points)c.lineTo(x,y);c.closePath();c.fill()}
const line=(c,color,width,points)=>{c.strokeStyle=color;c.lineWidth=width;c.beginPath();for(const [x,y] of points)c.lineTo(x,y);c.stroke()}
// Round things with one dark edge around all of them: [x, y, rx, ry].
const blobs=(c,color,list,grow=0)=>fill(c,color,()=>{for(const [x,y,rx,ry=rx] of list){c.beginPath();c.ellipse(x,y,rx+grow,ry+grow,0,0,tau);c.fill()}})
// Lightning as it is cut out of paper: a line that jumps from side to side.
const zigzag=(c,points,width)=>{
  c.lineJoin='miter';c.miterLimit=6;c.lineCap='butt'
  for(const [color,w] of [[ink,1],[sky,.72],[spark,.46],['#ffffff',.18]])line(c,color,width*w,points)
}

// ---------------------------------------------------------------------- objects
// Wire around water, and a flash that is caught in it. Round about 0, one wide.
const spool=()=>still('spool',[-1.12,1.12,-1.12,1.12],c=>{
  blobs(c,ink,[[0,0,1.08]]);blobs(c,sea,[[0,0,.95]])
  c.save();c.beginPath();c.arc(0,0,.95,0,tau);c.clip()
  blobs(c,'#4f9fdc',[[0,.16,.80,.74]])
  for(const y of [-.86,-.43,0,.43,.86]){
    const r=Math.sqrt(max(.05,1-y*y))*.99,q=r*.30+.03
    arc(c,deep,0,y+.02,r,q,.22,PI,tau);arc(c,foam,0,y+.05,r,q,.12,PI,tau)
  }
  c.restore()
  const flash=g=>[[.22+g,1.02],[-.38-g,-.12-g],[-.03,-.12-g*.4],[-.24-g,-1.02],[.40+g,.16+g],[.05,.16+g*.4]]
  face(c,ink,flash(.10));face(c,hot,flash(0));face(c,'#fffbe0',flash(-.07))
},130)
function ball(c,x,y,r,turn,alpha=1){
  stamp(c,spool(),x,y,{wide:r,turn,alpha})
  // The light stays where it is while the ball rolls.
  c.globalAlpha=alpha*.85;arc(c,'#ffffff',x,y,r*.72,r*.72,r*.13,1.0,2.1)
  c.globalAlpha=alpha*.45;arc(c,night,x,y,r*.84,r*.84,r*.20,PI*1.12,PI*1.88)
}

// A strip along points, `width` of the share of the way.
function strip(c,color,points,width,grow=0){
  const sides=[[],[]],last=points.length-1
  points.forEach(([x,y],i)=>{
    const [ax,ay]=points[max(0,i-1)],[bx,by]=points[min(last,i+1)],m=hypot(bx-ax,by-ay)||1,w=width(i/last)/2+grow
    sides[0].push([x-(by-ay)/m*w,y+(bx-ax)/m*w]);sides[1].push([x+(by-ay)/m*w,y-(bx-ax)/m*w])
  })
  face(c,color,[...sides[0],...sides[1].reverse()])
}
const curve=([a,b,p,q],n=14)=>Array.from({length:n+1},(_,i)=>{const u=i/n,v=1-u;return [0,1].map(k=>v*v*v*a[k]+3*v*v*u*b[k]+3*v*u*u*p[k]+u*u*u*q[k])})
// The tail of a ray, with the sting at its end. `lit` is how much of the current is in it.
function tail(c,ends,{size=1,alpha=1,lit=0}={}){
  if(alpha<=0)return
  const path=curve(ends),width=u=>size*(.17*(1-u)**.8+.045),[x,y]=path.at(-1),[px,py]=path.at(-3),a=Math.atan2(y-py,x-px)
  c.globalAlpha=alpha
  // A needle as long as a hand, with teeth that point back.
  const barb=(grow,color)=>{
    const at=([u,v])=>[x+(u*cos(a)-v*sin(a))*size,y+(u*sin(a)+v*cos(a))*size],half=[[-.10,.030],[.06,.072],[.07,.044],[.19,.066],[.20,.036],[.31,.050]]
    face(c,color,[...half.map(([u,v])=>[u-grow*.5,v+grow]),[.60+grow*2.4,0],...half.map(([u,v])=>[u-grow*.5,-v-grow]).reverse()].map(at))
  }
  strip(c,ink,path,width,.028*size);barb(.03,ink)
  strip(c,deep,path,width)
  strip(c,sky,path.map(([u,v],i)=>[u,v+.030*size*(1-i/14)]),u=>width(u)*.42)
  if(lit>0){c.globalAlpha=alpha*lit;strip(c,spark,path,u=>width(u)*.26)}
  c.globalAlpha=alpha;barb(0,blend(foam,hot,.3+.7*lit))
}

// What is spread between a paw, the hip and a foot. It hangs through a little behind.
function fin(c,[ax,ay],[hx,hy],[fx,fy],{alpha=1,lit=0}){
  const between=(u,k)=>[hx+(fx-hx)*u+(ax-(hx+fx)/2)*k,hy+(fy-hy)*u+(ay-(hy+fy)/2)*k]
  const [bx,by]=between(.5,.62),[ex,ey]=[(ax+hx)/2+(hx-fx)*.10,(ay+hy)/2+(hy-fy)*.10]
  const skin=()=>{c.beginPath();c.moveTo(ax,ay);c.quadraticCurveTo(ex,ey,hx,hy);c.quadraticCurveTo(bx,by,fx,fy);c.closePath()}
  c.lineJoin='round'
  c.globalAlpha=alpha;skin();c.strokeStyle=ink;c.lineWidth=.075;c.stroke();c.fillStyle=blend(sea,sky,.45+.55*lit);c.fill()
  // Three rays that hold it.
  for(const u of [.22,.5,.78]){const [x,y]=between(u,u===.5?.40:.30);c.globalAlpha=alpha*.8;line(c,blend(sky,foam,.6),.028,[[ax+(x-ax)*.18,ay+(y-ay)*.18],[x,y]])}
  c.globalAlpha=alpha;c.beginPath();c.moveTo(hx,hy);c.quadraticCurveTo(bx,by,fx,fy);c.strokeStyle=lit>.4?spark:foam;c.lineWidth=.026+.024*lit;c.stroke()
}

// The way an edge has just gone, thick where the edge is now.
function blade(c,x,y,r,from,to,alpha){
  if(alpha<=0||abs(to-from)<.05)return
  for(const [color,w,g] of [[ink,.27,.028],[sky,.27,0],[spark,.14,0]]){
    const outer=[],inner=[]
    for(let i=0;i<=12;i++){const u=i/12,a=from+(to-from)*u,q=r-w*u**.7-g;outer.push([x+cos(a)*(r+g),y+sin(a)*(r+g)]);inner.push([x+cos(a)*q,y+sin(a)*q])}
    c.globalAlpha=alpha;face(c,color,[...outer,...inner.reverse()])
  }
}

// Current that runs over him, from paw to paw and down to the feet.
const ways=[['leftHand','chest'],['chest','rightFoot'],['rightHand','head'],['head','hip'],['hip','leftFoot'],['chest','rightHand']]
function creep({c,at,calm,tick},k,n=2){
  if(k<=0)return
  const beat=calm?0:floor(tick/7)
  c.globalAlpha=min(1,k)
  for(let i=0;i<n;i++){const [a,b]=ways[(beat*2+i*5)%6];bolt(c,beat+i,at(a),at(b),{color:hot,edge:deep,size:.8})}
}
// The lines of the field around a fish that carries a charge: they leave at the head
// and come back at the tail. `shape` as in the discharge itself.
function lines({c,tick,calm},x,y,wide,high,shape,share,alpha){
  if(alpha<=0)return
  const run=calm?0:tick*.03
  for(let i=0;i<3;i++){
    const u=((i+run)/3)%1,rx=wide*(.30+.70*u)*.5*share,ry=high*(.42+.58*u)*.5*share
    c.globalAlpha=alpha*sin(PI*u)
    if(shape===2)arc(c,i%2?foam:sky,x,.10,rx*2,ry*1.5,.034,.06*PI,.94*PI)
    else for(const s of [-1,1])arc(c,i%2?foam:sky,x+s*rx,y,rx,ry,.034,s>0?-.62*PI:.38*PI,s>0?.62*PI:1.62*PI)
  }
}

// How much there is in him, in bars.
const shell=()=>still('battery',[-.32,.38,-.20,.20],c=>{
  const r=(x,y,w,h,q,color)=>{c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,q);c.fill()}
  r(-.30,-.18,.60,.36,.07,ink);r(.26,-.09,.11,.18,.03,ink);r(.27,-.06,.07,.12,.02,foam);r(-.27,-.15,.54,.30,.05,foam);r(-.235,-.115,.47,.23,.03,night)
})
function battery(d,bars,alpha){
  const {c,at,calm,tick}=d
  if(alpha<=0)return
  const [hx,hy]=at('head'),full=bars>=3,x=hx-.02,y=hy+.50+(full&&!calm?.012*sin(tick*1.1):0)
  stamp(c,shell(),x,y,{alpha})
  c.globalAlpha=alpha
  for(let i=0;i<3;i++){
    const k=clamp(bars-i)
    if(k>0){c.fillStyle=full?hot:[sky,foam,spark][i];c.fillRect(x-.215+i*.148,y-.095,.130*(k<1?.25+.75*k:1),.19)}
  }
}

// A ring of current that has broken up into teeth. `where` tells how far it goes in the
// direction of an angle. Everything inside stays clear, the two are standing there.
const teeth=(where,grow,cut,count,seed)=>Array.from({length:count*2},(_,i)=>{
  const a=(i+.35*(noise(seed+i)-.5))*PI/count,r=(i%2?1-cut*(.75+.5*noise(seed+i*3)):1)+grow
  return where(a,r)
})
const shocks=[
  // Round.
  [30,(a,r)=>[cos(a)*r,sin(a)*r]],
  // A flame that has nowhere to go but up.
  [28,(a,r)=>[cos(a)*r*(1-.34*max(0,sin(a))**2),sin(a)*r]],
  // Along the floor, much wider than high.
  [44,(a,r)=>[cos(a)*(1.5+r),max(-.02,sin(a)*r)]],
]
const shock=shape=>still('shock'+shape,shape===2?[-2.62,2.62,-.10,1.12]:[-1.12,1.12,-1.12,1.12],c=>{
  const [count,where]=shocks[shape],ring=(grow,cut)=>teeth(where,grow,cut,count/2,shape*9+2)
  face(c,ink,ring(.07,.20));face(c,hot,ring(.0,.20));face(c,'#ffffff',ring(-.075,.17))
  face(c,sky,ring(-.115,.16));face(c,sea,ring(-.165,.14))
  c.globalCompositeOperation='destination-out';face(c,'#000',ring(-.205,.12));c.globalCompositeOperation='source-over'
  c.globalAlpha=.20;face(c,sky,ring(-.205,.12));c.globalAlpha=1
},150)
// A ray from above, flat on the floor. One wide to either side, its nose at x 1.
const shape=()=>still('ray',[-1.25,1.05,-1.05,1.05],c=>{
  const body=g=>{
    c.beginPath();c.moveTo(.62+g,0);c.quadraticCurveTo(.50,.32+g,.20,.60+g);c.quadraticCurveTo(-.05,.86+g,-.18,1.0+g)
    c.quadraticCurveTo(-.24-g,.60,-.40-g,.34);c.quadraticCurveTo(-.55-g,.14+g,-.66,.04+g);c.lineTo(-1.22-g,0);c.lineTo(-.66,-.04-g)
    c.quadraticCurveTo(-.55-g,-.14-g,-.40-g,-.34);c.quadraticCurveTo(-.24-g,-.60,-.18,-1.0-g);c.quadraticCurveTo(-.05,-.86-g,.20,-.60-g);c.quadraticCurveTo(.50,-.32-g,.62+g,0);c.closePath();c.fill()
  }
  c.fillStyle=ink;body(.03);c.fillStyle=sea;body(0)
  c.fillStyle=sky;c.beginPath();c.ellipse(.08,0,.40,.34,0,0,tau);c.fill()
  for(const s of [-1,1])for(const [x,y,r] of [[.32,.13,.05],[-.02,.62,.07],[-.10,.40,.06],[.10,.44,.04]]){c.fillStyle=foam;c.beginPath();c.arc(x,s*y,r,0,tau);c.fill()}
},140)

// A small thunderhead, flat below and boiling above. One wide to either side.
const cloud=()=>still('cloud',[-1.12,1.12,-.42,.92],c=>{
  const lumps=[[-.74,.02,.30,.22],[-.42,.26,.34,.32],[.02,.42,.42,.42],[.46,.24,.36,.33],[.78,.0,.28,.21],[-.20,-.02,.50,.24],[.30,-.04,.50,.24]]
  blobs(c,ink,lumps,.055)
  blobs(c,'#24366e',lumps)
  // Lit from above, and the light does not reach its belly.
  c.save();c.beginPath();for(const [x,y,rx,ry] of lumps){c.moveTo(x+rx,y);c.ellipse(x,y,rx,ry,0,0,tau)}c.clip()
  blobs(c,'#4a6db4',lumps.slice(0,5).map(([x,y,rx,ry])=>[x-.03,y+.10,rx*.92,ry*.86]))
  blobs(c,'#8db9e6',lumps.slice(0,5).map(([x,y,rx,ry])=>[x-.06,y+.19,rx*.74,ry*.66]))
  blobs(c,foam,lumps.slice(1,4).map(([x,y,rx,ry])=>[x-.09,y+.27,rx*.46,ry*.38]))
  blobs(c,night,[[-.62,-.22,.34,.12],[-.10,-.24,.42,.13],[.48,-.23,.40,.12]])
  c.restore()
},150)
// Lightning from the cloud to the floor, 1 high. Thin, forked, and as thick as a tree.
const fork=n=>still('fork'+n,[-.34,.34,-.03,1.02],c=>{
  const w=[.045,.062,.096][n]
  const main=[[.03,1.02],[-.07-.02*n,.80],[.05+.01*n,.72],[-.05,.50],[.07+.02*n,.43],[-.04,.22],[.04,.17],[0,-.02]]
  const arms=[[[.05,.72],[.17,.60],[.14,.54],[.25,.41]],[[-.05,.50],[-.17,.38],[-.13,.33],[-.24,.20]],[[.07,.43],[.19,.33],[.16,.28],[.27,.16]]]
  for(const [color,k] of [[ink,1.0],[sky,.70],[spark,.45],['#ffffff',.18]]){
    c.lineJoin='miter';c.miterLimit=8
    for(const arm of arms.slice(0,n+(n>1?1:0)))line(c,color,w*.55*k+(k===1?.012:0),arm)
    line(c,color,w*k*1.5+(k===1?.016:0),main)
  }
},420)

// ------------------------------------------------------------------------- moves
const loads=[0,26,58]
// Which of the three sizes of the discharge this is, how much he has kept, and how many
// bars that fills: the first one is there from the start, a full one means a size more.
const loaded=({skill,f,t})=>{
  const n=['field','field2','field3'].indexOf(skill.id),wait=max(f.wait,loads[n])
  return {n,share:n===2?1:clamp(wait/58),bars:n>1?3:n+1+clamp((wait-loads[n])/(loads[n+1]-loads[n])),kept:f.wait>3&&skill.hold&&t<=skill.hold.at}
}
function field(d){
  const {c,t,force,behind,k,skill,calm,tick,at}=d,{n,share,bars,kept}=loaded(d),hit=skill.hits[0],[near,far,low,high]=hit.box
  const x=(near+far)/2,y=(low+high)/2,before=hit.at-1,on=k(0)
  if(t<=before+.5){
    const come=n?1:clamp(t/7)
    if(behind){
      c.globalAlpha=come*(.35+.45*share);glow(c,.05,.55,.55+.45*share,sky+'cc')
      // The shape it is going to have shows while he waits.
      lines(d,.05,.85,(far-near)*.60,min(2.4,high)*.72,force,.55+.45*share,come*(.45+.5*share))
      return
    }
    creep(d,come*(.6+.4*share),1+floor(share*3.4))
    if(kept||n)battery(d,bars,clamp(d.f.wait/6))
    return
  }
  if(on<=0){
    if(!behind&&t<hit.to+14)crumble(d,x,y,(t-hit.to)/14)
    return
  }
  // As wide as it strikes, for as long as it does.
  const grow=.86+.14*out((t-hit.at+1)/2.5)
  if(force===2){
    if(behind){
      // The fish itself lies on the floor for a moment, its fins as wide as it goes.
      stamp(c,shape(),x,.02,{wide:.26*grow*(1+.2*n),high:(far-near)/2*grow,turn:-PI/2,alpha:on*.9})
      c.globalAlpha=on*.8;glow(c,x,.2,(far-near)*.55,sky+'99',.7)
      stamp(c,shock(2),x,0,{wide:(far-near)/5*grow,high:high*grow,alpha:on})
    }
  }else if(behind){
    c.globalAlpha=on*.8;glow(c,x,y,(far-near)*.62,sky+'88',(high-low)*.60)
    stamp(c,shock(force),x,y,{wide:(far-near)/2*grow,high:(high-low)/2*grow,alpha:on})
  }
  if(!behind){
    const [cx,cy]=at('chest'),reach=force===2?[[.52,.10],[-.52,.10]]:force?[[.35,.92],[-.35,.92],[.0,1.0],[.8,.2],[-.8,.2]]:[[.86,.5],[-.86,.5],[.94,-.28],[-.94,-.28],[.0,1.0]]
    c.globalAlpha=on
    reach.forEach(([u,v],i)=>bolt(c,i+n+(calm?0:floor(tick/9)),[cx,cy],[x+u*(far-near)/2*grow,force===2?v:y+v*(high-low)/2*grow],{color:spark,edge:sea,size:.8+.25*n}))
  }
}
// What is left of it falls to pieces.
function crumble({c,floor:ground},x,y,u){
  if(u<=0||u>=1)return
  c.globalAlpha=1-u*u
  for(let i=0;i<7;i++){
    const a=i*tau/7+noise(i),r=.55+.5*out(u)*(.6+.4*noise(i*3)),px=x+cos(a)*r,py=max(ground+.05,y*.8+sin(a)*r-.5*u*u),s=.05*(1-u)
    face(c,ink,[[px-s*1.6,py],[px,py+s*2.2],[px+s*1.6,py],[px,py-s*2.2]]);face(c,i%2?spark:sky,[[px-s,py],[px,py+s*1.5],[px+s,py],[px,py-s*1.5]])
  }
}

const moves={
  bolt(d){
    const {c,t,behind,at,skill,force,calm,tick}=d,[{at:from,x,y}]=skill.shots,[lx,ly]=at('leftHand'),[rx,ry]=at('rightHand'),up=from-4
    if(t<from){
      // Wound up between the paws, laid on the front one, dropped, and hit.
      const k=clamp((t-2)/(up-3)),r=.05+.17*k,lie=smooth((t-up+2.5)/2.5),fall=clamp((t-up)/4)
      const bx=(max((lx+rx)/2,lx-.25)*(1-lie)+.62*lie)*(1-fall)+x*fall,by=((ly+ry)/2*(1-lie)+1.44*lie)*(1-fall*fall)+y*fall*fall
      if(behind){c.globalAlpha=.6*k;glow(c,bx,by,.55,sky+'bb');return}
      // The wire comes off his paws and goes round and round.
      c.globalAlpha=.75*k*(1-lie)
      for(let i=0;i<4;i++){const u=1-((t*.085+i/4)%1),a=i*tau/4-t*.12;arc(c,i%2?foam:sky,bx,by,r+.30*u,r+.30*u,.030*(1-u)+.008,a,a+1.1)}
      ball(c,bx,by,r,-(calm?0:tick*.16)*(1-lie)-2*lie,.55+.4*k)
      return
    }
    if(behind)return
    // The air behind his paw, a push, and a spark that does not want to let go of him.
    const u=(t-from)/11,gone=skill.shots[0].vx*(t-from)
    if(u>=1)return
    for(let i=0;i<1+force;i++){const r=.66+.09*(i-force/2);c.globalAlpha=(1-u)*.8;arc(c,i%2?sky:foam,.27,1.0,r,r*.94,.034*(1-u),-.35,-.35+(1.1+.35*force)*(1-u))}
    c.globalAlpha=1-u;arc(c,sky,x-.16,y,(.20+.22*out(u))*.55,(.20+.22*out(u))*1.25,.045*(1-u),-1.25,1.25)
    burst(c,spark,x-.12,y,u,{count:6+2*force,size:.42,width:.028,from:-1.1,to:1.1,seed:force*5})
    if(u<.7){c.globalAlpha=1-u;bolt(c,calm?1:floor(t/3),[rx+.06,ry],[x+gone-.22,y],{color:spark,edge:sea,size:.5})}
  },
  field,field2:field,field3:field,

  flip(d){
    const {c,t,f,behind,at,k,skill,calm}=d,air=clamp((t-3)/3)*(t<43?1:clamp((46-t)/3)),on=k(0)
    if(air<=0)return
    const hang=skill.hang[0],lit=on,turn=-tau*smooth((t-4)/(hang-10)),hip=at('hip')
    if(behind){
      if(t>4&&t<18)splash(d,(t-4)/14)
      const [lh,rh,lf,rf]=['leftHand','rightHand','leftFoot','rightFoot'].map(at)
      // The tail goes on where the line from his paw through the body ends, and comes a
      // little late.
      const a=turn-PI/2-.62*(1-smooth((t-7)/8))+.55*(t<hang-5?1:0)*sin(PI*clamp((t-6)/(hang-11))),sway=calm?0:.10*sin(t*.4),way=(b,r)=>[hip[0]+cos(b)*r,hip[1]+sin(b)*r]
      tail(c,[hip,way(a+.10,.42),way(a+.10+sway,.74),way(a-.30+sway,1.0)].map(([x,y])=>[x,max(d.floor+.10,y)]),{size:.62,alpha:air,lit})
      fin(c,lh,at('chest'),lf,{alpha:air,lit});fin(c,rh,at('chest'),rf,{alpha:air,lit})
      return
    }
    // The first fin has just cut upwards, the other one is where his paw is and leaves its
    // way behind it. Not before the blow has landed: the first piece of it would stand
    // still beside him for as long as the hit stops everything.
    if(on<=0)return
    const x=hip[0],y=hip[1]+.10,[px,py]=at('rightHand'),lead=Math.atan2(py-y,px-x)
    blade(c,x,y,1.04,-PI*.42,-PI*.42+PI*.74*clamp((t-4)/2),on*clamp((12-t)/3))
    blade(c,x,y,1.02,lead+1.9*clamp((t-8)/5),lead,on*clamp(t-9))
  },

  thunder(d){
    const {c,t,behind,at,skill,force}=d,from=skill.shots[0].at
    if(behind)return
    const [x,y]=at('rightHand'),[sx,sy]=at('chest'),up=fade(t,5,from-2,from+9)
    if(up<=0)return
    // It climbs the arm and calls out to the sky.
    c.globalAlpha=up
    bolt(c,floor(t/5),[sx,sy],[x,y],{color:sky,edge:sea,size:.6})
    for(let i=0;i<3;i++){const u=((t*.055+i/3)%1),r=.16+.42*u;c.globalAlpha=up*(1-u);arc(c,i%2?spark:foam,x,y+.12+.30*u,r,r*.62,.040,.18*PI,.82*PI)}
    c.globalAlpha=up;zigzag(c,[[x-.02,y+.08],[x+.07,y+.22],[x-.03,y+.27],[x+.05,y+.44*clamp((t-6)/6)+.12]],.085)
  },

  burrow(d){
    const {c,t,behind,k,skill,force,calm}=d,[[from,to,far]]=skill.travel,at=skill.hits[0].at
    const way=u=>far*smooth((u-from)/(to-from)),now=way(t),on=fade(t,3,7,at+2)
    if(behind){
      // Two furrows where the fins were, and the sand that he has thrown up on the way.
      const open=clamp((t-4)/3)*clamp((skill.frames-6-t)/14)
      if(open>0)for(const s of [-1,1]){
        const long=min(now+.4,3.4),y=.035+s*.075
        c.globalAlpha=open*.9;fill(c,clay,()=>{c.beginPath();c.ellipse(-.45-long/2,y,long/2+.12,.034,0,0,tau);c.fill()})
        fill(c,sand,()=>{c.beginPath();c.ellipse(-.45-long/2,y+.022,long/2+.08,.014,0,0,tau);c.fill()})
      }
      plume(d,now,from,to,far)
      return
    }
    // A wave of sand runs ahead of him.
    if(on>0){
      const h=.10+.17*on*fade(t,from-1,from+4,to+4),wob=calm?0:.02*sin(t*1.1)
      const list=[[.62,.02,.20,h+wob],[.84,.0,.15,h*.72-wob],[.44,.0,.16,h*.6],[1.0,-.01,.09,h*.42]]
      c.save();c.beginPath();c.rect(-3,0,6,3);c.clip()
      c.globalAlpha=1;blobs(c,ink,list,.028);blobs(c,dune,list);blobs(c,sand,list.map(([x,y,rx,ry])=>[x+.02,y+ry*.30,rx*.66,ry*.56]))
      c.restore()
    }
    breach(d,(t-at+4)/20,k(0))
  },

  sting(d){
    const {c,t,behind,k,skill,at,calm}=d,[hx,hy]=at('hip'),on=k(0),hit=skill.hits[0].at,end=skill.frames,far=d.edge(0)
    const whole=out((t-1)/6)*clamp((end-3-t)/6)
    if(whole<=0)return
    // Curled up behind him, round on the far side, stretched, and dragged back.
    const [ax,ay,bx,by,ex,ey]=along(t,[[1,-.2,-.05,-.4,.0,-.5,.2],[7,-.60,-.02,-1.10,.25,-.80,.95],[hit-5,-.62,-.22,-1.15,-.35,-1.62,.10],[hit-2,-.10,-.28,.05,-.38,.52,-.36],
      [hit,.36,-.36,.92,-.52,far-hx-.50,-.10],[hit+4,.38,-.30,.96,-.44,far-hx-.48,.02],[hit+10,.34,-.30,.82,-.46,1.26,-.44],[end-16,.14,-.24,.34,-.45,.62,-.46],[end-8,-.36,-.20,-.62,-.34,-.86,-.10],[end-3,-.34,-.14,-.56,-.20,-.70,.06]])
    const ends=[[hx-.04,hy+.02],[hx+ax*whole,hy+ay*whole],[hx+bx*whole,hy+by*whole],[hx+ex*whole,max(d.floor+.10,hy+ey*whole)]]
    const low=t>hit-2.5&&t<end-14
    if(behind){
      // The round it has made, flat above the floor.
      if(on>0){
        const round=Array.from({length:19},(_,i)=>{const a=PI*(.86-.84*i/18);return [.06+cos(a)*(far-.22),.34+sin(a)*.34]})
        c.globalAlpha=on
        for(const [color,w,g] of [[ink,.24,.02],[sea,.24,0],[sky,.15,0],[spark,.06,0]])strip(c,color,round,u=>w*u**1.4,g)
      }
      if(!low)tail(c,ends,{alpha:clamp(t/4),lit:clamp((t-5)/8)*.6})
      return
    }
    if(!low)return
    tail(c,ends,{lit:on>0?1:.35*fade(t,0,1,hit+14)})
    if(on>0){
      const [x,y]=ends[3]
      c.globalAlpha=on
      for(const [color,g] of [[ink,1.35],[hot,1],['#ffffff',.5]])for(let i=0;i<6;i++){c.fillStyle=color;const a=i*tau/6+.3;shard(c,x+.30,y+.05,a,(.20+.09*(i%2))*g,.045*g)}
      if(!calm)bolt(c,floor(t/3),curve(ends)[5],[x+.1,y],{color:spark,edge:sea,size:.45})
    }
  },

  storm(d){
    const {c,t,f,behind,skill,state,calm}=d,{at:hit,to,box}=skill.hits[0],load=clamp((t-2)/(hit-4)),on=clamp((t-hit+1.5)/1.5)*(1-smooth((t-to-1)/6))
    const tip=hose(d,{held:t<hit?smooth((t-hit+6)/5):1-smooth((t-to-8)/10),pump:t<hit?load:on,alpha:clamp(t/4)*clamp((skill.frames-2-t)/12)})
    if(t<hit){
      // Wound up in the middle of a coil: its rings hum around him.
      const come=clamp(t/4)
      for(let i=0;i<4;i++){
        const u=((i+(calm?0:t*.055))/4)%1,y=.12+1.55*u,rx=(.78-.30*load)*(.75+.35*sin(PI*u)),k=come*sin(PI*u)*(.45+.55*load)*clamp((hit-t)/4),from=behind?0:PI
        c.globalAlpha=k;arc(c,ink,.05,y,rx,rx*.24,.085,from,from+PI);arc(c,i%2?spark:sky,.05,y,rx,rx*.24,.048,from,from+PI)
      }
      if(behind){c.globalAlpha=come;glow(c,.05,.95,.8+.7*load,sky+'cc');return}
      creep(d,.6+.4*load,2+floor(load*2.9))
      if(!state.flash)battery(d,3*load,come)
      return
    }
    // Whoever holds back stops it, and it goes past him on both sides.
    const far=f.touch?d.edge(0):box[1]+.1
    beam(d,tip,far,on)
    if(f.touch&&behind)parted(d,far,on)
  },
  storm2(d){
    const {c,t,f,foe,behind,at,skill,state,calm,tick}=d,blows=skill.hits,last=blows.at(-1).at,off=blows.at(-2).at+2
    const tip=hose(d,{held:1-smooth((t-off-2)/6),up:smooth((t-off-6)/13)*(1-smooth((t-last+5)/6)),pump:1-smooth((t-off+1)/4),alpha:clamp((skill.frames-3-t)/14)})
    beam(d,tip,blows[0].box[1]+.1,1-smooth((t-off)/3))
    const x=(foe.x-f.x)*f.face
    if(t>last-19&&t<last){
      // He holds up both paws and the sting, and what is above them answers.
      if(!behind)return
      const k=clamp((t-last+19)/6)
      c.globalAlpha=k
      for(const [i,[hx,hy]] of [at('leftHand'),tip].entries())bolt(c,(calm?0:floor(tick/7))+i,[hx,hy+.05],[x*.72+(i?-.35:.35),belly],{color:spark,edge:sea,size:.9})
      return
    }
    const n=since(t,last,20,state)
    if(n<0||n>36)return
    const k=1-smooth((n-24)/12),wide=3.3*(1+.10*sin(n*.5)*(calm?0:1))
    if(behind){
      c.globalAlpha=k;glow(c,x,belly,1.2,'#fffbe0ff',.7);glow(c,x,.2,2.3,sky+'dd',.8)
      stamp(c,fork(2),x,d.floor,{wide,high:belly-.10-d.floor,alpha:k})
      c.globalAlpha=k;for(const [color,g] of [[ink,1.22],[spark,1],['#ffffff',.66]]){c.fillStyle=color;polygon(c,14,x+.10,belly-.08,.28*g,.15*g);c.fill()}
      c.globalAlpha=k;for(const [color,g] of [[ink,1.15],[spark,1],['#ffffff',.62]]){c.fillStyle=color;polygon(c,12,x,d.floor+.06,.95*g,.20*g);c.fill()}
      return
    }
    // What splits off runs into the floor on both sides of him.
    c.globalAlpha=k*.9
    if(n<16)for(const s of [-1,1])bolt(c,s+1+(calm?0:floor(n/8)),[x+s*.34,belly-.7],[x+s*.80,d.floor+.06],{color:spark,edge:sea,size:.8})
    for(const [color,g] of [[ink,1.3],[hot,1],['#ffffff',.5]])for(let i=0;i<8;i++){
      const s=i&1?1:-1,a=.10+.17*(i>>1);c.fillStyle=color;c.globalAlpha=k;shard(c,x+s*.42,d.floor+.05,s>0?a:PI-a,(.62-.09*(i>>1))*g,.075*g)
    }
  },
}
// His own tail, held like a hose: out behind him, back under the arm, through both paws.
// What he has gathered runs through it in lumps. `held` 0 is the way it hangs from him, 1
// in his paws, `up` how far it stands up once it has got away from them. Says where the
// sting is, because that is where everything comes out.
function hose(d,{held=0,up=0,pump=0,alpha=1}){
  const {c,t,at,behind,calm,tick,floor:ground}=d,[hx,hy]=at('hip'),[lx,ly]=at('leftHand'),[rx,ry]=at('rightHand')
  const long=hypot(lx-rx,ly-ry)||1,run=calm?0:tick,tip=[lx+(lx-rx)/long*.30,ly+(ly-ry)/long*.30]
  const sway=i=>calm?0:sin(run*.42+i*1.3)*(.035+.05*(1-held)*(up>0?1:.4))*min(1,i/2)
  const inPaws=[[hx-.10,hy],[hx-.50,hy-.20],[hx-.86,hy+.06],[hx-.78,hy+.44],[hx-.38,hy+.42],[rx,ry],[lx,ly],tip]
  const loose=i=>{const u=i/7;return [hx-.10-(1.05-.62*up)*sin(PI*.5*u)-.18*up*sin(PI*u),max(ground+.10,hy-.50*sin(PI*.72*u)*(1-up)+(.18+1.35*up)*u**1.4)]}
  const points=inPaws.map(([x,y],i)=>{const [p,q]=loose(i),s=sway(i);return [p+(x-p)*held+s*.4*(1-held),q+(y-q)*held+(i>4&&held>.9?0:s)]})
  const path=points.slice(1).flatMap((b,i)=>{
    const a=points[i],o=points[max(0,i-1)],q=points[min(7,i+2)]
    return Array.from({length:6},(_,j)=>{const u=j/6;return [0,1].map(k=>.5*(2*a[k]+(b[k]-o[k])*u+(2*o[k]-5*a[k]+4*b[k]-q[k])*u*u+(3*a[k]-o[k]-3*b[k]+q[k])*u**3))})
  }).concat([points[7]]),end=path.at(-1)
  if(alpha<=0)return end
  // Three lumps on their way to the end.
  const width=u=>{let k=0;for(let i=0;i<3;i++){const p=((i+run*.05)/3)%1;k=max(k,1-abs(u-p)*13)}return (.165-.065*u)*(1+.75*pump*smooth(k))}
  const part=(from,to)=>{
    const some=path.slice(from,to+1),wide=grow=>u=>width((from+(to-from)*u)/42)*grow
    c.globalAlpha=alpha;strip(c,ink,some,wide(1),.028);strip(c,deep,some,wide(1));strip(c,sky,some.map(([x,y])=>[x,y+.022]),wide(.42))
    if(pump>.05){c.globalAlpha=alpha*min(1,pump);strip(c,spark,some,wide(.26))}
  }
  const hangs=held<.5
  if(behind)part(0,hangs?42:31)
  // In front of him it is only seen between his paws, they are what holds it.
  else if(!hangs){part(31,35);part(37,42)}
  if(behind===hangs){
    const [px,py]=path.at(-3),a=Math.atan2(end[1]-py,end[0]-px)
    for(const [color,g] of [[ink,.03],[blend(foam,hot,.3+.7*pump),0]]){
      const half=[[-.10,.040],[.02,.080],[.04,.050],[.14,.066],[.15,.036]],spot=([u,v])=>[end[0]+u*cos(a)-v*sin(a),end[1]+u*sin(a)+v*cos(a)]
      c.globalAlpha=alpha;face(c,color,[...half.map(([u,v])=>[u-g*.5,v+g]),[.30+g*2.4,0],...half.map(([u,v])=>[u-g*.5,-v-g]).reverse()].map(spot))
    }
  }
  return [end[0]+.12,end[1]+.03]
}
// How far above the floor the great one hangs in the end, in metres.
const belly=2.20
// Ticks since a frame, also while the blow of that frame holds both of them still.
const since=(t,at,stop,state)=>t<at?-1:t<at+1?stop-state.stop:stop+t-at
// Water and current in one stream, with a wire wound around it. Whoever is inside sees
// one half of every winding pass in front of him.
function beam({c,behind,calm,tick},[x0,y0],far,k){
  if(k<=.02)return
  const run=calm?0:tick,long=far-x0,mid=x=>y0+(1.10-y0)*smooth((x-x0)/1.5)+.03*sin(x*2.1-run*.35)
  const half=x=>(.12+.40*smooth((x-x0)/1.4))*k*(1+.08*sin(x*4.2-run*.5))
  if(behind){
    c.globalAlpha=k;glow(c,x0+2.5,1.08,3.0,sky+'cc',.95)
    const band=(color,share,grow=0)=>{
      const up=[],low=[]
      for(let i=0;i<=24;i++){const x=x0+long*(i/24)**1.2,h=half(x)*share+grow,w=.030*sin(x*8.5-run*.8)*share;up.push([x,mid(x)+h+w]);low.push([x,mid(x)-h+w])}
      face(c,color,[[x0-.10-grow,y0],...up,...low.reverse()])
    }
    c.globalAlpha=1;band(ink,1,.055);band(sea,1);band(sky,.86);band(foam,.62);band(spark,.46);band('#ffffff',.24)
  }
  const start=behind?PI/2:-PI/2,rings=max(2,Math.round(long*1.15))
  for(let i=0;i<rings;i++){
    const u=((i+run*.075)/rings)%1,x=x0+.30+u*(long-.30),h=half(x)*1.24+.03,a=min(1,u*8)*k
    c.globalAlpha=a;arc(c,ink,x,mid(x),.13,h,.100,start,start+PI);arc(c,behind?sea:hot,x,mid(x),.13,h,.052,start,start+PI)
  }
  if(behind)return
  // Where it leaves him.
  for(const [color,g] of [[ink,1.3],['#ffffff',1]])for(let i=0;i<8;i++){c.globalAlpha=k;c.fillStyle=color;const a=i*tau/8+(calm?0:floor(run/4)*.4);shard(c,x0-.02,y0,a,(.24+.10*(i%2))*g,.050*g)}
}
// What a guard turns aside: two broad arms of it and two thin ones, over his head and
// past his feet.
function parted({c,calm,tick},x,k){
  if(k<=.02)return
  const run=calm?0:tick
  for(const [s,rise,long,w] of [[-1,.72,2.3,.30],[1,1.12,2.7,.34],[-1,.42,1.1,.12],[1,.58,1.5,.14]]){
    const y=1.10,wave=.05*sin(run*.45+rise*9),path=curve([[x-.34,y+.05*s],[x-.02,y+rise*s*.72],[x+.42,y+s*(rise*1.12+wave)],[x+long,y+s*(rise*.86-wave)]])
    c.globalAlpha=k
    for(const [color,share,grow] of [[ink,1,.034],[sea,1,0],[sky,.78,0],[foam,.46,0],['#ffffff',.18,0]])strip(c,color,path,u=>w*share*min(1,.45+u*2)*(1-u)**.55,grow)
  }
}
// Sand that he throws up stays where he has been and comes down again: one long body
// that boils along its back. The heaps lie close together, however far he goes.
function plume({c,t},now,from,to,far){
  const back=[],step=.17
  for(let i=0;i*step<far;i++){
    // When he came past this place, he glides off and ends softly.
    const born=from-1+(to-from)*(.5-sin(Math.asin(1-2*clamp(i*step/far))/3)),age=clamp((t-born)/(15+(to-from)*.30))
    if(t>born&&age<1)back.push([i*step-now-.72-.30*age,.03+(1.9+1.5*noise(i*3))*age*(1-age)**1.6,(.12+.09*noise(i*7))*(1-age*.55)*min(1,age*5)])
  }
  if(back.length<2)return
  const [ax,ay]=back[0],[bx,by]=back.at(-1),body=(color,grow,low)=>{
    face(c,color,[[ax-.10-.6*ay-grow,0],...back.map(([x,y])=>[x,y*low+grow]),[bx+.10+.6*by+grow,0]])
    blobs(c,color,back.map(([x,y,r])=>[x,y*low,r*(.4+.6*low)]),grow)
  }
  c.globalAlpha=1;body(ink,.028,1);body(dune,0,1);body(clay,0,.40)
  blobs(c,sand,back.map(([x,y,r])=>[x-.02,y+r*.30,r*.72,r*.55]))
  // Grains that fly higher than the rest.
  for(const [k,w] of [[ink,.06],[sand,.034]]){c.fillStyle=k;back.forEach(([x,y],i)=>{if(i%2)c.fillRect(x-w/2,y*(1.5+.7*noise(i*11))+.08-w/2,w,w)})}
}
// A splash of sand, where somebody breaks through from below.
const crown=()=>still('crown',[-1.12,1.12,-.06,1.14],c=>{
  c.beginPath();c.rect(-2,-.04,4,3);c.clip()
  const jets=[[-.34,-1.0,.42,.20],[-.22,-.66,.78,.19],[-.07,-.24,1.0,.21],[.08,.22,.86,.20],[.20,.62,.72,.19],[.34,.98,.38,.19]].map(([x,to,h,w])=>[curve([[x,-.05],[x+(to-x)*.10,h*.66],[x+(to-x)*.52,h],[to,h*.84]]),w])
  const all=(color,grow,k,dx=0,dy=0)=>{
    for(const [path,w] of jets){const at=path.map(([x,y])=>[x+dx,y+dy]);strip(c,color,at,u=>w*(1-.72*u)*k,grow);blobs(c,color,[[...at.at(-1),w*.24*k]],grow)}
    blobs(c,color,[[dx,dy,.62*k,.30*k]],grow)
  }
  all(ink,.030,1);all(dune,0,1);all(sand,0,.52,-.02,.05)
  for(let i=0;i<14;i++){const x=(i/13*2-1)*.98,y=.25+.80*noise(i*5)*(1-.45*abs(x));c.fillStyle=ink;c.fillRect(x-.026,y-.026,.052,.052);c.fillStyle=sand;c.fillRect(x-.014,y-.014,.028,.028)}
},170)
// He comes out of it with a fin of water in front.
function breach({c,floor:ground},u,on){
  if(on>0){
    const wing=(g,color)=>{c.fillStyle=color;c.beginPath();c.moveTo(.02-g,ground-.01);c.quadraticCurveTo(.42,ground+.12-g*.5,.80,ground+.78+g*1.8);c.quadraticCurveTo(.80+g,ground+.34,1.06+g*1.6,ground-.01);c.closePath();c.fill()}
    c.globalAlpha=on;wing(.038,ink);wing(0,sea);c.save();c.translate(.10,0);c.scale(.84,.82);wing(0,sky);c.restore()
    c.globalAlpha=on;c.strokeStyle=spark;c.lineWidth=.04;c.beginPath();c.moveTo(.32,ground+.12);c.quadraticCurveTo(.56,ground+.32,.77,ground+.72);c.stroke()
  }
  if(u>0&&u<1)stamp(c,crown(),.52,ground,{wide:.42+.42*out(u),high:.92*(out(u*2.4)-.75*u*u),alpha:clamp((1-u)*2.6)})
}
// Water where he left the floor.
function splash({c,floor:ground},u){
  c.globalAlpha=1-u
  for(const [color,w,s] of [[ink,.10,1],[sky,.060,1],[foam,.02,.92]])arc(c,color,0,ground+.05,(.30+.62*out(u))*s,(.05+.07*out(u))*s,w*(1-u*.7))
  const list=[-1,-.6,-.2,.25,.65,1].map((s,i)=>[s*(.22+.50*u),ground+.05+(1.15+.5*noise(i))*u*(1-u)*2.2,.052*(1-.5*u)])
  blobs(c,ink,list,.02);blobs(c,sky,list);blobs(c,foam,list.map(([x,y,r])=>[x-.01,y+.015,r*.5]))
}

const shots={
  bolt({c,e,age,force,behind,calm,floor:ground}){
    const r=[.285,.268,.250][force],come=out(age/4),x=e.dir*e.x,turn=calm?-x/r*.35:-x/r,double=force>1&&e.hits>1
    if(behind){
      c.globalAlpha=.85;glow(c,0,0,.66,sky+'aa')
      // The water it rolls through closes behind it, and the floor below it answers.
      for(let i=0;i<3+force;i++){const s=clamp((age-2-i*2)/4),w=.27-.035*i;c.globalAlpha=s*(.80-.13*i);arc(c,i%2?foam:sky,-.12-(.13+.05*force)*(i+1),0,w*.62,w,.036-.004*i,PI*.62,PI*1.38)}
      for(let i=0;i<2;i++){const u=((calm?.3:age*.03)+i/2)%1;c.globalAlpha=(1-u)*.75*come;arc(c,sky,0,ground+.03,.16+.34*u,.030+.050*u,.022)}
      return
    }
    ball(c,0,0,r*(.8+.2*come),turn)
    if(double)for(let i=0;i<3;i++){const a=i*tau/3-turn*.6,g=.352;c.globalAlpha=1;c.lineCap='round';arc(c,ink,0,0,g,g,.085,a,a+1.35);arc(c,spark,0,0,g,g,.045,a,a+1.35);c.lineCap='butt'}
    // It licks at the floor.
    c.globalAlpha=.42;bolt(c,(calm?0:floor(age/8)),[0,-r],[-.10+.2*noise(floor(age/8)),ground+.04],{color:sky,edge:sea,size:.35})
  },
  thunder({c,age,on,shot,force,behind,floor:ground,calm}){
    const wait=shot.wait,k=clamp(age/wait),last=shot.life-wait,gone=on?clamp((age-wait-last+4)/4):0,size=[.50,.66,.88][force],top=ground+2.42,w=shot.size[0]/2
    const rise=out(age/(wait*.55))
    if(behind){
      // The place that has been picked. The ring closes when the time is up.
      if(!on){
        const r=w+.16+.55*(1-smooth(k))
        c.globalAlpha=.35+.5*k;arc(c,ink,0,ground+.03,r,r*.17,.070);arc(c,blend(sky,hot,k),0,ground+.03,r,r*.17,.040)
        for(let i=0;i<4;i++){const a=i*PI/2+.6+(calm?0:age*.05);c.fillStyle=hot;c.globalAlpha=.3+.6*k;const px=cos(a)*r,py=ground+.03+sin(a)*r*.17;c.fillRect(px-.035,py-.018,.07,.036)}
      }else{
        const u=(age-wait)/last,s=1.0+.10*sin(PI*u)
        c.globalAlpha=(1-gone)*.9;glow(c,0,ground+.25,.9+.3*force,sky+'cc',.5);glow(c,0,ground+1.3,.55+.25*force,sky+'88',1.6)
        stamp(c,fork(force),0,ground,{wide:s*[1.9,2.3,2.7][force]*(force&1?-1:1),high:2.42,alpha:1-gone})
        blobs(c,'#ffffff',[[0,ground+.03,w*1.25*s,.055]])
      }
      return
    }
    const swell=rise*(on?1-.35*gone:1),beat=calm||on?0:.03*sin(age*.35)
    stamp(c,cloud(),0,top+.06,{wide:size*swell*(1+beat),high:size*.80*swell*(1-beat),alpha:min(1,age/5)*(1-gone)})
    // It glows from below before it lets go.
    if(!on){c.globalAlpha=.75*k*k;glow(c,0,top-.10*size,size*.75,spark+'dd',.16+.10*k);if(k>.55){c.globalAlpha=(k-.55)*1.5;bolt(c,1+force,[0,top-.16*size],[.04,top-.28-.7*(k-.55)],{color:sky,edge:sea,size:.4})}}
    else{
      c.globalAlpha=1-gone
      for(const [color,g] of [[ink,1.35],[spark,1]])for(let i=0;i<7;i++){c.fillStyle=color;const a=PI*(i+.5)/7;shard(c,cos(a)*.10,ground+.04,a,(.30+.16*(i%2))*(1+.25*force)*g,.040*g)}
    }
  },
}

const gone={
  // It comes undone: the thread springs open in loose loops, and what was wound up in it
  // sprays. One that has met nobody just drops its thread, and of one that was swallowed
  // nothing is left.
  bolt({c,e,force,t,broken,eaten,behind,calm}){
    const u=(t+1)/20,r=[.285,.268,.250][force]
    if(behind||u>=1||eaten)return
    const free=out(u)*(broken?1:.45),turn=-e.dir*e.x/r+(calm?0:free*1.4),alpha=min(1,(1-u)*2.4)
    if(u<.25)ball(c,0,0,r*(1-u*3.4),turn,1-u*3)
    c.lineCap=c.lineJoin='round';c.globalAlpha=alpha
    for(const [color,w] of [[ink,.078],[sky,.046],[spark,.020]]){
      c.strokeStyle=color;c.lineWidth=w*(1-u*.4);c.beginPath()
      for(let i=0;i<=52;i++){
        const v=i/52,a=turn+v*tau*(3.1-.9*free),far=r*(.12+.88*v)*(1+(1.7+.9*sin(v*15+e.n))*free*v)
        c.lineTo(cos(a)*far+.16*free*sin(v*11+e.n),sin(a)*far*.80+.14*free*sin(v*7+2*e.n)-(broken?.55*v:.80)*u*u)
      }
      c.stroke()
    }
    c.lineCap='butt';c.fillStyle=hot
    if(broken)for(let i=0;i<9;i++){const a=i*tau/9+.3,q=r+.95*free*(.6+.6*noise(i*5));shard(c,cos(a)*q,sin(a)*q-.3*u*u,a,.20*(1-u),.046*(1-u))}
  },
  // The floor smokes where it struck. If he was hit before that, the cloud falls to pieces
  // and all that comes down are a few drops.
  thunder({c,e,shot,force,t,behind,floor:ground}){
    const u=(t+1)/28,size=[.50,.66,.88][force]
    if(u>=1||behind!==e.age>shot.wait)return
    if(behind){
      const w=shot.size[0]*.55
      c.globalAlpha=.55*(1-u);blobs(c,night,[[0,ground+.02,w,.045]])
      c.globalAlpha=(1-u)**2;c.lineCap='round'
      for(let i=0;i<5;i++){const a=i*tau/5+.4;line(c,blend(hot,sea,u),.022,[[cos(a)*w*.25,ground+.02+sin(a)*.012],[cos(a+.25)*w*.70,ground+.02+sin(a+.25)*.034],[cos(a)*w*1.25,ground+.02+sin(a)*.058]])}
      c.lineCap='butt';c.globalAlpha=.50*(1-u)*min(1,u*6)
      for(const [x,way,high] of [[-.10,-1,.62],[.09,1,.95]]){
        const up=high*out(u*1.4),low=ground+.04+.5*high*u*u
        strip(c,foam,curve([[x,low],[x+way*.16,low+up*.35],[x-way*.20,low+up*.70],[x+way*.08,low+up]]),v=>(.05+.09*v)*(1-.35*u)*(1-v**4))
      }
      return
    }
    const free=out(u),top=ground+2.48,tufts=[[-.74,.02,.34],[-.30,.34,.42],[.24,.36,.44],[.76,.04,.34]].flatMap(([x,y,r],i)=>{
      const px=size*x*(1+.8*free),py=top+size*(y*(1-.5*free)-(.10+.25*noise(i*3))*free),q=size*r*(1-.6*u)
      return [[px-.70*q,py-.10*q,.55*q,.46*q],[px,py+.16*q,.78*q,.66*q],[px+.72*q,py-.06*q,.50*q,.42*q]]
    })
    c.globalAlpha=min(1,(1-u)*2)
    blobs(c,ink,tufts,.028);blobs(c,'#4a6db4',tufts);blobs(c,'#8db9e6',tufts.map(([x,y,rx,ry])=>[x-.02,y+ry*.30,rx*.80,ry*.66]))
    c.fillStyle=sky
    for(let i=0;i<7;i++){const v=clamp(u*1.5-.25*noise(i*7));if(v>0)shard(c,size*(i/6*2-1)*.8,top-.15-2.2*v*v,PI/2,.16,.022)}
  },
}

// ----------------------------------------------------------- above the clouds
// A small island lies in the clouds, with a lighthouse on it. While he loads, its lights
// go out one by one. Then the first blows wake what has carried it: a ray as wide as the
// sky, whose fins beat with them. At the end its belly hangs over the two, and what is
// stored in there lights up from the middle outwards. All of it goes down in one strike,
// and under the clouds the lights of a whole coast come on again.
const rim='#0a1236', H=312
// The picture moves down for somebody who is high up, so the night begins this far above it.
const lid=-100
// Clouds, as they lie there and as they are when the light falls on them: the light lies
// along their upper edges, below that they get darker.
const tones=[['#93b9ec','#5d89d0','#38599f','#17265c'],['#ffffff','#cfe8fc','#86baf0','#3a6bbb']]
const mixed=(u,[a,b]=tones)=>a.map((color,i)=>blend(color,b[i],u))
// They are painted in five steps from night to lightning. As long as the light stays the
// same one picture is enough, on the way to the next step that one fades in on top.
function shades(name,box,paint,fine){
  let pages=album.get(name)
  if(!pages)album.set(name,pages=Array.from({length:5},(_,i)=>still(name+i,box,c=>paint(c,i/4),fine)))
  return pages
}
function shine(c,pages,x,y,lit,size){
  const k=clamp(lit)*4,n=floor(k+.02),rest=k-n
  stamp(c,pages[n],x,y,size)
  if(rest>.04)stamp(c,pages[n+1],x,y,{...size,alpha:rest})
}
// `base` is where the flat part below them starts. It has to lie above the points at which
// two of them part again, or the outline shows through there.
function heap(c,lumps,[top,light,body,deep],edge=rim,grow=.016,base){
  blobs(c,edge,lumps,grow)
  if(base!==undefined){c.fillStyle=edge;c.fillRect(-2,base-3,4,3)}
  c.save();c.beginPath()
  for(const [x,y,rx,ry] of lumps){c.moveTo(x+rx,y);c.ellipse(x,y,rx,ry,0,0,tau)}
  // The same way round as the ellipses, otherwise the two would cut holes into each other.
  if(base!==undefined){c.moveTo(-2,base);c.lineTo(-2,-2);c.lineTo(2,-2);c.lineTo(2,base);c.closePath()}
  c.clip()
  c.fillStyle=top;c.fillRect(-2,-2,4,5)
  for(const [color,down] of [[light,.26],[body,.62],[deep,1.30]])if(color!==deep||base===undefined)blobs(c,color,lumps.map(([x,y,rx,ry])=>[x+.012*down,y-ry*down,rx*(1.02+.10*down),ry*1.04]))
  if(base!==undefined){
    const fall=c.createLinearGradient(0,base,0,base-.34);fall.addColorStop(0,body);fall.addColorStop(1,deep)
    c.fillStyle=fall;c.fillRect(-2,base-3,4,3)
  }
  c.restore()
}
// A row of them that goes on without an end: what leaves on one side comes back on the other.
const around=lumps=>lumps.flatMap(([x,...rest])=>[-2,0,2].map(dx=>[x+dx,...rest])).filter(([x,,rx])=>abs(x)<1+rx+.03)
const bank=()=>shades('bank',[-1,1,-.30,.36],(c,u)=>{
  const colors=mixed(u),row=(n,shift,seed,y,h)=>around(Array.from({length:n},(_,i)=>[(i+shift)/n*2-1,y+.09*noise(i*3+seed),.150+.085*noise(i*7+seed),h+.075*noise(i*5+seed)]))
  heap(c,row(8,.5,2,.02,.12),colors)
  heap(c,row(7,.1,31,-.13,.10),colors,colors[3],.007,-.11)
},300)
// The one they stand on: flat, and lighter than what is around it.
const shelf=()=>shades('shelf',[-1,1,-.52,.16],(c,u)=>{
  const [top,light,body,deep]=mixed(u),lumps=around(Array.from({length:9},(_,i)=>[(i+.3)/9*2-1,.012+.030*noise(i*3+4),.15+.07*noise(i*7+5),.035+.030*noise(i*5+6)]))
  heap(c,lumps,[top,light,blend(light,body,.55),blend(body,light,.25)],rim,.012,.025)
  const fall=c.createLinearGradient(0,-.02,0,-.34);fall.addColorStop(0,blend(body,light,.25)+'00');fall.addColorStop(.10,blend(body,light,.25));fall.addColorStop(1,deep)
  c.fillStyle=fall;c.fillRect(-1,-.52,2,.50)
},300)
// Thunderheads, a tall one and one with an anvil. The light comes from inside.
const tower=n=>shades('tower'+n,[-1.2,1.2,.05,1.75],(c,u)=>{
  const groups=n?[[[.02,1.34,.33,.27],[-.24,1.10,.30,.25],[.27,1.12,.30,.25]],[[-.38,.80,.34,.27],[.0,.84,.40,.30],[.40,.78,.34,.27]],[[-.52,.46,.36,.27],[-.10,.50,.42,.30],[.34,.48,.38,.28],[.64,.38,.26,.21]],[[-.78,.12,.30,.22],[-.36,.18,.38,.26],[.12,.18,.42,.27],[.62,.12,.36,.24]]]
    :[[[-.66,1.45,.30,.11],[-.24,1.50,.42,.15],[.28,1.51,.46,.16],[.78,1.45,.32,.12]],[[-.10,1.12,.28,.27],[.18,1.02,.30,.26]],[[-.28,.70,.34,.28],[.12,.74,.38,.30],[.42,.58,.30,.24]],[[-.58,.30,.36,.26],[-.12,.36,.42,.28],[.36,.32,.40,.27],[.72,.16,.28,.20]],[[-.84,.04,.26,.18],[-.36,.06,.38,.22],[.14,.05,.42,.22],[.64,.02,.36,.20]]]
  const colors=mixed(u,[['#6d92d6','#4465ab','#2b4582','#18285e'],['#f2f9ff','#b4dafd','#74aff2','#3f7bd2']])
  groups.forEach((lumps,i)=>heap(c,lumps,colors,i?colors[3]:rim,i?.008:.018))
  c.globalAlpha=u;c.globalCompositeOperation='source-atop';glow(c,n?-.05:.05,n?.70:.62,.95,'#a6d3ffff',.80);c.globalCompositeOperation='source-over'
},200)
const glint=()=>still('glint',[-1,1,-1,1],c=>{for(const [color,g,w] of [[rim,1,.34],['#ffffff',.84,.20]]){c.fillStyle=color;for(let j=0;j<4;j++)shard(c,0,0,j*PI/2,g,w)}},40)
const starry=()=>still('starry',[-1.7,1.7,-1.9,0],c=>{
  for(let i=0;i<46;i++){const r=.009+.014*noise(i*7)**2;c.fillStyle=i%4?'#cfe6ff':'#fff6cf';c.globalAlpha=.4+.6*noise(i*11);c.fillRect((noise(i*3+1)-.5)*3.3,-.05-1.75*noise(i*5+2),r,r)}
},220)

// What it carries on its back, one wide. The windows are lit separately.
const windows=[[-.265,.105],[-.215,.105],[-.075,.150],[-.025,.150],[.075,.125]], lamp=[.290,.535]
const isle=()=>still('isle',[-.56,.56,-.10,.68],c=>{
  const hill=(g,color,k=1)=>{c.fillStyle=color;c.beginPath();c.moveTo(-.51-g,-.08-g);c.quadraticCurveTo(-.40,.05*k+g,-.24,.07*k+g);c.quadraticCurveTo(-.02,.17*k+g*1.3,.20,.08*k+g);c.quadraticCurveTo(.42,.06*k+g,.51+g,-.08-g);c.closePath();c.fill()}
  const pine=(x,y,h)=>{
    const tree=(g,color,dx=0)=>{for(let i=0;i<3;i++){const b=y+h*(.12+.25*i),w=h*(.30-.07*i);face(c,color,[[x-w-g+dx,b-g*.8],[x+dx*.5,b+h*.42+g*1.7],[x+w+g+dx*.2,b-g*.8]])}}
    tree(.014,ink);tree(0,'#17566b');c.save();c.beginPath();c.rect(x-1,y,1,1);c.clip();tree(-.012,'#2f8791');c.restore()
  }
  const house=(x,y,w,color)=>{
    face(c,ink,[[x-w/2-.014,y-.05],[x-w/2-.014,y+.085],[x-w/2-.040,y+.082],[x,y+.182],[x+w/2+.040,y+.082],[x+w/2+.014,y+.085],[x+w/2+.014,y-.05]])
    c.fillStyle='#b8cdf0';c.fillRect(x-w/2,y-.05,w,.14);face(c,color,[[x-w/2-.024,y+.088],[x,y+.162],[x+w/2+.024,y+.088]])
  }
  pine(-.36,-.005,.26);pine(.17,.055,.29);pine(-.155,.075,.32)
  hill(.018,ink);hill(0,'#8ea9d8',.80);hill(-.02,'#2b7183')
  house(-.24,.075,.125,'#c0624f');house(-.05,.120,.130,'#d8894a');house(.075,.095,.085,'#c0624f')
  pine(-.42,-.02,.19);pine(.40,-.01,.20)
  const [x,top]=lamp,mast=(g,color,from,to)=>{const w=y=>.056-.052*(y-.02);face(c,color,[[x-w(from)-g,from-g],[x-w(to)-g,to+g],[x+w(to)+g,to+g],[x+w(from)+g,from-g]])}
  mast(.015,ink,.02,.49);mast(0,'#f2f8ff',.02,.49);mast(0,sea,.12,.21);mast(0,sea,.31,.40)
  c.fillStyle=ink;c.fillRect(x-.062,.482,.124,.026);c.fillRect(x-.042,.50,.084,.075);c.fillStyle=night;c.fillRect(x-.030,top-.026,.060,.052)
  face(c,ink,[[x-.062,.570],[x,.650],[x+.062,.570]]);face(c,sea,[[x-.040,.580],[x,.630],[x+.040,.580]])
},420)
// Its head, seen from the front. One is half the span of the fins.
const brow=()=>still('brow',[-.32,.32,-.16,.24],c=>{
  const skull=(g,color)=>{c.beginPath();c.moveTo(-.29-g,-.02);c.quadraticCurveTo(-.23,.095+g,-.12,.125+g);c.quadraticCurveTo(0,.150+g,.12,.125+g);c.quadraticCurveTo(.23,.095+g,.29+g,-.02)
    c.quadraticCurveTo(.17,-.105-g,0,-.115-g);c.quadraticCurveTo(-.17,-.105-g,-.29-g,-.02);c.closePath();if(color){c.fillStyle=color;c.fill()}}
  skull(.013,rim);for(const s of [-1,1])blobs(c,rim,[[s*.150,.095,.054,.046]],.010)
  c.save();skull(0);c.clip()
  c.fillStyle='#1c5aa4';c.fillRect(-1,-1,2,2);c.fillStyle='#0f3069';c.fillRect(-1,-1,2,.998);blobs(c,'#3f8bd0',[[0,.135,.20,.050]])
  c.restore()
  for(const s of [-1,1]){blobs(c,'#2f76c0',[[s*.150,.095,.054,.046]]);blobs(c,foam,[[s*.052,.040,.011,.009],[s*.092,.010,.014,.010],[s*.215,.022,.012,.009]])}
  // A mouth that is wider than anybody expects.
  c.lineCap='round';line(c,rim,.012,[[-.155,-.040],[-.10,-.062],[0,-.070],[.10,-.062],[.155,-.040]])
},560)

// One fin, from the body to its tip. `beat` is the angle its stroke is at.
function pinion(c,X,Y,S,side,beat,wide,flash){
  const n=12,lead=[],back=[],under=[]
  for(let i=0;i<=n;i++){
    const u=i/n,a=beat-1.35*u,x=X+side*S*(.17+.83*u*wide),y=Y-S*.33*u**1.35*sin(a)+S*.02,k=1-u
    lead.push([x,y]);back.push([x-side*S*.05*k,y-S*(.185*k**.75+.004)*(1-.40*sin(a))]);under.push([x,y+S*(.050*k**.8+.007)])
  }
  const between=(i,v)=>[0,1].map(j=>lead[i][j]+(back[i][j]-lead[i][j])*v),strip2=(color,v0,v1,from=0,to=n)=>{const o=[],q=[];for(let i=from;i<=to;i++){o.push(between(i,v0));q.push(between(i,v1))}face(c,color,[...o,...q.reverse()])}
  c.lineJoin='round';c.fillStyle=c.strokeStyle=rim;c.lineWidth=S*.026
  c.beginPath();for(const p of back)c.lineTo(...p);for(const p of under.toReversed())c.lineTo(...p);c.closePath();c.stroke();c.fill()
  face(c,'#0f3069',[...lead,...under.toReversed()])
  strip2('#1c5aa4',0,1);strip2('#3f8bd0',0,.34);strip2('#8cc6f0',0,.09)
  // Spots, and every stroke sends a light through them, out to the tip.
  for(const [i,v,r] of [[1,.40,.013],[2,.66,.017],[3,.40,.013],[4,.62,.021],[5,.36,.012],[6,.66,.016],[7,.40,.014],[8,.62,.013],[10,.50,.011]]){
    const near=1-min(1,abs(flash-i/n)*5),[x,y]=between(i,v),q=S*r*(1+.75*near)
    blobs(c,near>.05?hot:foam,[[x,y,q,q*.62]])
  }
}
// `y` where it hangs, `up` how far it has come out of the clouds, `eyes` how wide awake.
function carrier(d,X,Y,S,{beat,wide,eyes,lights,wave,sway}){
  const {c,t,calm}=d,size=S*.44,[ix,iy]=[X,Y-S*.115]
  if(wide>0)for(const side of [-1,1])pinion(c,X,Y,S,side,beat,wide,wave)
  // The lighthouse turns until somebody takes its current away.
  if(lights>.2){
    const a=clamp((lights-.2)*4),turn=calm?.8:cos(t*.075),[lx,ly]=[ix+lamp[0]*size,iy-lamp[1]*size]
    c.globalAlpha=.42*a*abs(turn);c.fillStyle='#fff6c4'
    for(const s of [-1,1]){const l=s*S*1.5*turn;face(c,'#fff6c4',[[lx,ly-2],[lx+l,ly-abs(l)*.10],[lx+l,ly+abs(l)*.07],[lx,ly+2]])}
    c.globalAlpha=a;glow(c,lx,ly,S*.07,'#fff6c4ff')
  }
  c.globalAlpha=1
  stamp(c,isle(),ix,iy,{wide:size,high:-size,turn:sway})
  if(wide>0||eyes>0)stamp(c,brow(),X,Y,{wide:S,high:-S,turn:sway*.5})
  windows.forEach(([x,y],i)=>{if(lights>(i+1)*.13){c.fillStyle='#ffdc7a';c.fillRect(ix+x*size-size*.015,iy-y*size-size*.018,size*.030,size*.036)}})
  if(lights>.2){c.fillStyle='#fffbe0';c.fillRect(ix+(lamp[0]-.030)*size,iy-(lamp[1]+.026)*size,size*.060,size*.052)}
  if(eyes>0)for(const s of [-1,1]){
    const ex=X+s*S*.150,ey=Y-S*.092
    c.fillStyle=rim;c.beginPath();c.ellipse(ex,ey,S*.036,S*.031,0,0,tau);c.fill()
    c.fillStyle=spark;c.beginPath();c.ellipse(ex,ey,S*.029,S*.025*eyes,0,0,tau);c.fill()
    c.fillStyle=rim;c.beginPath();c.ellipse(ex,ey+S*.004,S*.015,S*.011*eyes,0,0,tau);c.fill()
  }
}

// Seen from below, its nose away from us: the friendly face that every ray has there, and
// on both sides of it the cells in which it keeps the current.
const cellsOf=(()=>{let list;return ()=>list||=(()=>{
  const all=[],p=.058
  for(let j=-4;j<=4;j++)for(let i=0;i<9;i++){
    const x=.075+i*p+(j&1?p/2:0),y=-.02+j*p*.80
    if(((x-.275)/.200)**2+((y+.02)/.165)**2<1&&(y>-.12||x<.30))all.push([x,y,min(5,floor((hypot(x-.06,(y+.02)*1.25)-.02)/.070))])
  }
  return all
})()})()
const comb=(c,color,r,ring)=>{c.fillStyle=color;for(const [x,y,k] of cellsOf())if(ring===undefined||k===ring)for(const s of [-1,1]){polygon(c,6,s*x,y,r,r*.86,PI/6);c.fill()}}
// Its tail hangs from the origin and curls to one side.
const whip=()=>still('whip',[-.10,.32,-.36,.06],c=>{
  const spine=[];let x=0,y=.05
  for(let i=0;i<=24;i++){const u=i/24,a=-.28+1.75*u**1.5;spine.push([x,y,cos(a),sin(a),.058*(1-u)**.8+.004]);x+=sin(a)*.019;y-=cos(a)*.019}
  const tail=(g,color,from=-1,to=1)=>{
    const edge=side=>spine.map(([x,y,p,q,w])=>[x+p*(w+g)*side,y+q*(w+g)*side]),[tx,ty,p,q]=spine.at(-1)
    face(c,color,[...edge(from),[tx+q*(.012+g),ty-p*(.012+g)],...edge(to).reverse()])
  }
  tail(.013,rim);tail(0,'#a9cdea');tail(0,'#6f9fd2',.1,1);tail(0,'#d9edfa',-.72,-.30)
},430)
const under=()=>still('under',[-1.04,1.04,-.32,.36],c=>{
  const disc=(g,color)=>{
    c.fillStyle=color;c.beginPath();c.moveTo(0,.29+g)
    for(const s of [1,-1]){
      const q=(a,b,x,y)=>c.quadraticCurveTo(s*(a),b,s*(x),y)
      if(s>0){q(.16,.29+g,.34,.225+g);q(.70,.13+g,1.0+g,-.055);q(.72,-.075-g,.50,-.135-g);q(.26,-.200-g,.120,-.275-g);q(.050,-.315-g,0,-.268-g)}
      else{q(.050,-.315-g,.120,-.275-g);q(.26,-.200-g,.50,-.135-g);q(.72,-.075-g,1.0+g,-.055);q(.70,.13+g,.34,.225+g);q(.16,.29+g,0,.29+g)}
    }
    c.closePath();c.fill()
  }
  disc(.013,rim);disc(0,'#a9cdea')
  c.globalCompositeOperation='source-atop'
  blobs(c,'#d9edfa',[[0,.02,.60,.215]]);blobs(c,'#f3fbff',[[0,.05,.32,.14]])
  c.globalCompositeOperation='source-over'
  comb(c,'#5f94cb',.033);comb(c,'#86b5e0',.025)
  // Two holes and a mouth.
  c.strokeStyle=rim;c.lineCap='round';c.lineWidth=.013
  for(const s of [-1,1]){blobs(c,rim,[[s*.038,.135,.0135,.019]]);for(let i=0;i<4;i++){c.beginPath();c.moveTo(s*(.030+.004*i),-.055-.030*i);c.lineTo(s*(.052+.004*i),-.047-.030*i);c.stroke()}}
  c.beginPath();c.moveTo(-.062,.088);c.quadraticCurveTo(0,.018,.062,.088);c.stroke()
},430)
const cells=ring=>still('cells'+ring,[-.52,.52,-.24,.20],c=>{comb(c,ink,.036,ring);comb(c,hot,.029,ring);comb(c,'#fffbe0',.017,ring)},430)
function above(d,n,strike){
  const {c,width:w,calm,t,x,f,foe,ground,unit}=d,come=smooth((n-95)/18),leave=smooth((strike-30)/40)
  if(come<=0||leave>=1)return
  const S=max(2.6*unit,min(3.5*unit,w*.60)),X=x(foe.x)+(1-come)*w*.10,Y=ground-belly*unit-(1-come)*S*.62-leave*S*.72+(calm?0:3*sin(t*.06))
  const flap=calm?0:.035*sin(t*.085)
  const full=clamp((n-100)/26)
  if(full>0&&strike<30){c.globalAlpha=.75*full;glow(c,X,Y,S*.80,'#fff2a0dd',S*.36);c.globalAlpha=1}
  const side=Math.sign(foe.x-f.x)||1
  stamp(c,whip(),X,Y+S*.262*(1+flap),{wide:S*.85*side,high:-S*.85,turn:calm?0:.10*sin(t*.055)})
  stamp(c,under(),X,Y,{wide:S,high:-S*(1+flap)})
  // From the middle outwards, and out again the same way.
  for(let ring=0;ring<6;ring++){
    const k=clamp((n-103-ring*3.8)/3)*(strike<0?1:1-clamp((strike-10-ring*2.5)/8))
    if(k>0)stamp(c,cells(ring),X,Y,{wide:S,high:-S*(1+flap),alpha:k})
  }
}

// Far below: a coast at night from above. One wide to either side, laid out flat.
const coast=()=>still('coast',[-1,1,-1,1],c=>{
  const shore=x=>.22+.17*sin(x*3.1+.6)+.06*sin(x*7.7),towns=[[-.46,.10,.30],[.10,-.12,.36],[.55,.02,.24],[-.12,-.62,.24],[.62,-.60,.22],[-.74,-.50,.20]]
  c.fillStyle='#071033';c.fillRect(-1,-1,2,2)
  face(c,'#13265a',[[-1,-1],...Array.from({length:41},(_,i)=>[i/20-1,shore(i/20-1)]),[1,-1]])
  line(c,'#3f6fbe',.012,Array.from({length:41},(_,i)=>[i/20-1,shore(i/20-1)]))
  for(const [x,y,r] of towns)glow(c,x,y,r*1.5,'#ffb84a99')
  const spots=[]
  // Streets that run out from the middle of every town, and the roads in between.
  towns.forEach(([x,y,r],n)=>{for(let i=0;i<46;i++){const way=floor(noise(i*3+n)*9)*tau/9+.3*n,u=noise(i*7+n*5)**1.3*r;spots.push([x+cos(way)*u,y+sin(way)*u,.030-.036*u,i%7?(i%3?'#ffd98a':'#fff6d6'):'#a9dcff'])}})
  for(const [a,b] of [[0,1],[1,2],[1,3],[2,4],[0,5],[3,5],[3,4]])for(let i=1;i<13;i++){const u=i/13,[x,y]=towns[a],[p,q]=towns[b];spots.push([x+(p-x)*u,y+(q-y)*u+.05*sin(u*PI),.017,'#ffcf6b'])}
  for(let i=0;i<34;i++){const x=i/17-1;spots.push([x,shore(x)-.035,.018,i%4?'#ffcf6b':'#fff6d6'])}
  for(const [x,y,r,color] of spots)if(y<shore(x)-.01){c.fillStyle=color;c.fillRect(x-r/2,y-r,r,r*2)}
},300)
const puff=lit=>still('puff'+lit,[-.62,.62,-.34,.52],c=>heap(c,[[-.32,.0,.24,.20],[.0,.14,.30,.28],[.33,.02,.23,.20],[.04,-.08,.44,.20]],mixed(lit)),220)
// The torn edge of the hole, seen as flat as the floor: small behind, large in front, and
// on the far side one sees how thick the clouds are.
const rift=()=>shades('rift',[-1.34,1.34,-.50,.40],(c,u)=>{
  const colors=mixed(u),[,light,body,deep]=colors,ring=(n,from,to,rx,ry)=>Array.from({length:n},(_,i)=>{const a=from+(to-from)*i/(n-1),k=1-.30*sin(a);return [cos(a)*1.02,.215*sin(a)+.02,(rx+.05*noise(i*7+n))*k,(ry+.035*noise(i*5+n))*k]})
  heap(c,ring(19,PI*.94,PI*.06,.080,.050),colors)
  // Its wall hides the lower half of them and ends in lumps of its own.
  for(const [color,g] of [[rim,.012],[blend(body,deep,.45),0]]){
    c.fillStyle=color;c.beginPath();c.ellipse(0,.030,1.05,.212,0,0,PI);c.ellipse(0,-.085-g,1.0,.205,0,PI,0,true);c.closePath();c.fill()
    for(let i=0;i<17;i++){const a=PI*(.05+.90*i/16);c.beginPath();c.ellipse(cos(a)*1.0,.208*sin(a)-.075,.052+g,.030+.022*noise(i*9)+g,0,0,tau);c.fill()}
  }
  c.fillStyle=blend(light,body,.5);for(let i=0;i<13;i++){const a=PI*(.08+.84*i/12);c.beginPath();c.ellipse(cos(a)*1.0,.212*sin(a)+.004,.060,.016+.012*noise(i*5),0,0,tau);c.fill()}
  heap(c,ring(17,PI*.99,PI*2.01,.10,.060),colors)
},330)

function scene(d){
  const {c,width:w,t,part,frame,calm,x,f,foe,mid,unit,ground,state}=d,half=w/2+24,slim=w<620,two=part==='storm2',n=two?frame:0,flow=calm?0:t
  const blow=n>=128?since(n,128,20,state):-1,load=two?1:clamp((frame-2)/15),side=Math.sign(foe.x-f.x)||1
  const beaming=two?1-smooth((n-82)/9):clamp((frame-19)/2)*(1-smooth((frame-34)/6)),full=clamp((n-100)/26)
  const lit=clamp(max(.75*beaming,.50*full*(blow<0?1:0),blow<0?0:1-smooth((blow-22)/34)))
  // Night, and one light far away that swells and goes, no faster than somebody breathes.
  const dusk=c.createLinearGradient(0,-20,0,H+20);dusk.addColorStop(0,'#050920');dusk.addColorStop(.6,'#142a66');dusk.addColorStop(1,'#3c6cb8')
  c.globalAlpha=1;c.fillStyle=dusk;c.fillRect(-half,lid,half*2,H+40-lid)
  for(let i=-1;i<=1;i++)if(abs(i*330)<half+330)stamp(c,starry(),i*330-mid*4,0,{wide:100,high:-100,alpha:.9-.5*lit})
  const swell=(phase,speed=.036)=>calm?.30:clamp(sin(t*speed+phase)*1.5-.45)**1.5
  const heads=slim?[[-.30,.86,0,.4],[.42,.70,1,2.6]]:[[-.40,1.16,1,.2],[-.13,.70,0,2.9],[.17,.80,1,4.6],[.43,1.20,0,1.6]]
  for(const [u,k,kind,phase] of heads){
    const size=k*(slim?96:128),X=u*w-mid*10,Y=H+26,on=max(.85*swell(phase),lit/3)*(1-.55*load*(1-beaming)*(two?0:1))
    if(on>.32){c.globalAlpha=(on-.32)*1.2;glow(c,X,Y-size*.8,size*1.45,'#8fc4ff99',size*1.3);c.globalAlpha=1}
    shine(c,tower(kind),X,Y,on,{wide:size,high:-size})
  }
  // The island, and what is under it.
  const S=slim?w*.66:min(.44*w,430),up=smooth((n-1)/24),off=clamp((n-84)/20)**2,beat=n/9*PI/2+.4,middle=slim?0:-side*w*.05-mid*14
  const Y=(H+S*.10)*(1-up)+(slim?186:188)*up-off*(S*.6+260)+(calm?0:up*S*.018*sin(beat+PI))
  if(off<1){
    // It tears up what it has been lying in.
    carrier(d,middle,Y,S,{beat:beat-off*2.2,wide:up,eyes:clamp((n-7)/8),lights:1-load,wave:((n/18)%1)*1.35-.12,sway:calm?0:.012*sin(t*.05)})
  }
  const row=(y,size,speed,near,which=bank)=>{
    const step=size*2,shift=(((-mid*unit*near-side*flow*speed+y*3.7)%step)+step)%step
    for(let X=shift-step*ceil((half+size)/step);X<half+size;X+=step){
      if(X<-half-size)continue
      shine(c,which(),X,y,lit,{wide:size*1.004,high:-size})
    }
  }
  const k=slim?.72:1
  row(H+18,120*k,.25,.12)
  if(off<1&&up>.02&&up<.98)for(const s of [-1,1])for(let i=0;i<2;i++)stamp(c,puff(0),middle+s*(S*.18+S*(.16+.30*i)*up),H+20-46*up*(1-up)*(1+i),{wide:S*.20,high:-S*.20,alpha:sin(PI*up)})
  row(H+48,185*k,.5,.30);row(H+78,270*k,.85,.50)
  // The floor they stand on is the top of a cloud, too.
  const tint=(a,b)=>lit>.03?blend(a,b,lit*.85):a,base=H+106
  row(base,440*k,1.2,.80,shelf)
  if(base+229*k<560){c.fillStyle=blend(tones[0][3],tones[1][3],lit);c.fillRect(-half,base+228*k,half*2,300)}
  for(let i=0;i<13;i++){
    const v=(i+.5)/13,y=base+10+(550-base)*v**1.25,l=(46+90*noise(i*7))*(.45+1.4*v)*k,X=((noise(i*3)*w*1.6-side*flow*(.9+1.7*v)-mid*unit*(.75+.4*v))%(w*1.6)+w*1.6)%(w*1.6)-w*.8
    c.globalAlpha=.55;c.fillStyle=tint(tones[0][i%3?1:3],tones[1][i%3?0:3]);c.beginPath();c.ellipse(X,y,l,1.6+3.6*v,0,0,tau);c.fill()
  }
  c.globalAlpha=1
  // The light of the beam lies on it.
  if(beaming>0){
    c.globalAlpha=.75*beaming;const from=x(f.x)+side*unit*.7,to=from+side*unit*6.6;glow(c,(from+to)/2,ground+10,unit*3.6,'#e8f8ffdd',unit*.34);c.globalAlpha=1
  }
  if(blow>=0)hole(d,blow,slim)
  // It gets darker while he takes all of it, and once more under the great one.
  const shade=two?.42*smooth((n-86)/14)*(blow<0?1-.5*full:0):.60*load*(1-beaming)
  if(shade>.01){c.globalAlpha=shade;c.fillStyle='#030617';c.fillRect(-half,lid,half*2,580-lid);c.globalAlpha=1}
  // Wherever there was a spark, it runs to him.
  if(!two&&frame<20)for(let i=0;i<14;i++){
    const u=(t-5-i*1.45)/15
    if(u<=0||u>=1)continue
    const from=[(noise(i*3+2)-.5)*w*1.05,40+noise(i*5+1)*300],to=[x(f.x)+side*unit*.2,ground-unit*.95],bend=[(from[0]+to[0])/2,min(from[1],to[1])-60-80*noise(i*7)]
    const spot=v=>{const m=1-v;return [m*m*from[0]+2*m*v*bend[0]+v*v*to[0],m*m*from[1]+2*m*v*bend[1]+v*v*to[1]]}
    const v=u*u*(1.6-.6*u),[a,b]=spot(v),[p,q]=spot(max(0,v-.16)),angle=Math.atan2(q-b,p-a),long=hypot(p-a,q-b)
    c.globalAlpha=1;c.fillStyle=rim;shard(c,a,b,angle,long+10,7);c.fillStyle=spark;shard(c,a,b,angle,long,3.4);stamp(c,glint(),a,b,{wide:11,turn:u*2})
  }
  // What they stand on answers under their feet.
  for(const [who,phase] of [[f,0],[foe,.5]])if((who.lift||0)<.25)for(let i=0;i<2;i++){
    const u=((calm?.35:t*.012)+i/2+phase)%1,r=(.26+.55*u)*unit
    c.globalAlpha=(1-u)*.55;arc(c,foam,x(who.x),ground+4,r,r*.19,2.2)
  }
  c.globalAlpha=1
  if(two)above(d,n,blow)
  c.globalAlpha=1
}
// Where it has struck, the clouds are blown apart, and below them the lights come on.
function hole(d,blow,slim){
  const {c,width:w,x,foe,ground,unit}=d,ex=x(foe.x),u=out((blow-3)/30),R=(slim?w*.60:min(w*.43,430))*u,r=R*.215,y=ground+14
  if(u<=.02)return
  c.save();c.beginPath();c.ellipse(ex,y,R*1.03,r*1.03,0,0,tau);c.clip()
  const size=slim?w*.64:min(w*.46,460)
  stamp(c,coast(),ex,y-size*.02,{wide:size,high:-size*.27})
  // They come on from the place where it went in.
  const on=out((blow-14)/40)
  if(on<1)for(const [k,a] of [[1,.30],[.7,.35],[.4,.40]]){c.globalAlpha=a*(1-on);c.fillStyle='#071033';c.fillRect(ex-R*1.1,y-r*1.1,R*2.2,r*2.2);if(on>k)break}
  c.restore()
  shine(c,rift(),ex,y,1-smooth((blow-16)/34)*.75,{wide:R,high:-R})
  // Some of it flies a long way.
  for(let i=0;i<7;i++){
    const v=(blow-3-i%3)/36,a=PI*(.04+.92*i/6)
    if(v<=0||v>=1)continue
    const k=(slim?26:44)*(.7+.6*noise(i*5))*(1-v*.5);stamp(c,puff(1),ex+cos(a)*(R*.9+unit*1.3*out(v)),y-sin(a)*unit*.9*out(v)+unit*.75*v*v,{wide:k*(i&1?1:-1),high:-k,alpha:1-v*v})
  }
}
// The nearest clouds pass below their feet.
function front(d){
  const {c,width:w,t,calm,mid,unit,f,foe}=d,half=w/2+24,size=w<620?150:300,step=size*2,side=Math.sign(foe.x-f.x)||1
  const shift=(((-mid*unit*1.3-side*(calm?0:t*2.6))%step)+step)%step
  for(let X=shift-step*ceil((half+size)/step);X<half+size;X+=step)stamp(c,bank()[0],X,w<620?545:560,{wide:size,high:-size*.55,alpha:.92})
}

// ---------------------------------------------------------------------- sounds
// A coil that is being charged: one hears how much there is in it, also without looking.
// Whatever he lets go is torn out of that hum, and the hum is in tune with the music.
const swing=(power,frames,kind='punch')=>v=>cues.swing(v,{power,kind,lead:frames/60})
const force=n=>f=>f.force===n
const hum=(v,from,to,long,{at=0,level=.5}={})=>{
  const body=v.sweep('bandpass',from*4,{at,to:to*6,over:long,q:.8},v.crush(2.4,.55,90))
  for(const [ratio,share,type] of [[1,1,'sawtooth'],[1.008,.8,'sawtooth'],[2.004,.35,'square']])v.tone(from*ratio,{to:to*ratio,over:long,type,at,swell:long,length:.05,level:level*share},body)
  v.tone(from,{to,over:long,at,swell:long,length:.06,level:level*.30})
}
const crackle=(v,count,over,{at=0,level=.6,early=.7,low=2200}={})=>v.crumbs(count,{at,over,low,high:7400,q:3.2,length:.015,level,early})
const zap=(v,hz,to,{at=0,length=.16,level=.5}={})=>{
  v.fm(hz,{to,over:length*.8,ratio:1.41,index:6,fade:length*.7,at,attack:.001,length,level:level*.55})
  v.air(hz*1.7,{to:to*2.4,at,q:.8,attack:.001,length:length*.6,level:level*1.1})
}
const boom=(v,{at=0,length=.4,level=.34}={})=>{v.tone(120,{to:36,at,length,level});v.tone(260,{to:72,type:'triangle',at,length:length*.45,level:level*1.3},v.crush(3,.32,150))}
// Paid out in one crack: the smaller two are only a part of the largest one.
const discharge=n=>(v,{root})=>{
  const hot=v.crush(3.2,.34,170)
  zap(v,[2100,1900,1700][n],[260,190,130][n],{length:[.16,.24,.34][n],level:[.50,.56,.62][n]})
  v.air(3000,{to:700,q:.5,attack:.001,length:[.12,.20,.34][n],level:[.6,.75,.9][n]},hot);boom(v,{length:[.22,.34,.52][n],level:[.22,.30,.36][n]})
  crackle(v,[7,12,20][n],[.16,.28,.46][n],{at:.03,early:1.6,level:.8})
  if(n)v.ring(pitch(root+[0,31,36][n]),glass,{at:.02,attack:.002,length:.3*n,level:.10})
}
// A voice call to the sky. Farther away, it takes longer to answer.
const call=v=>{for(const [i,hz] of [988,1319,1976].entries())v.tone(hz,{type:'triangle',at:i*.060,attack:.004,hold:.022,length:.05,level:.34});crackle(v,6,.22,{level:.4})}
const gather=(wait,n)=>v=>{
  const long=wait/60
  v.air(190,{via:420,to:240,type:'lowpass',swell:long,length:.12,level:.55+.1*n});v.tone(46,{to:62,over:long,swell:long,length:.10,level:.30})
  crackle(v,5+3*n,long*.5,{at:long*.5,level:.35})
}
// First the tear, then the weight, then what rolls away. A step of its own, so that no
// thunder follows when somebody has struck him and the cloud is gone.
const thunderclap=(n,late=0)=>v=>{
  const hot=v.crush(3.6,.36,140)
  v.air(6200,{to:1500,type:'highpass',at:late,attack:.001,length:.07+.03*n,level:.55});zap(v,2600,150,{at:late,length:.14+.06*n,level:.55})
  v.air(1500,{to:260,q:.5,at:late+.012,attack:.002,length:.24+.12*n,level:.8},hot);boom(v,{at:late+.01,length:.30+.14*n,level:.26+.05*n})
  v.air(260,{to:110,type:'lowpass',at:late+.10,attack:.03,length:.35+.25*n,level:.40})
}
const slide=long=>v=>{
  v.air(2600,{via:4200,to:3000,q:.7,swell:.05,hold:long,length:.10,level:.50});v.air(700,{to:900,q:1.2,attack:.02,hold:long*.8,length:.10,level:.40})
  v.crumbs(10+floor(long*30),{at:.03,over:long+.05,low:1800,high:5200,q:2.4,length:.016,level:.5,early:1})
}
// The way out of the sand.
const surface=v=>{swing(1,4)(v);v.air(1700,{to:900,q:.7,at:.045,attack:.004,length:.18,level:.8},v.crush(1.8,.6,160));v.tone(110,{to:210,over:.07,at:.02,type:'triangle',attack:.008,length:.10,level:.36});v.crumbs(12,{at:.07,over:.26,low:1500,high:4600,q:2.4,length:.018,level:.6,early:1.5})}
const flutter=(v,times,level=.7)=>times.forEach((at,i)=>{v.air(520,{via:1500-120*i,to:480,at,swell:.022,q:1.1,length:.045,level});v.tone(150,{to:96,at:at+.01,attack:.006,length:.05,level:level*.34})})
const ladder=[0,2,5,7,9,12,14,17]

export const show={
  moves,shots,gone,scene,front,
  face:{frame:15,turn:.45,rise:-.02,near:1.0},
  view:{storm:[[1,1,0],[15,1.03,.05]],storm2:[[1,1.03,0],[30,1,0],[84,1,0],[106,1.0,.3],[128,1.04,.35],[150,1.02,.3],[176,1,0]]},
  mark:v=>{v.crumbs(2,{at:.02,over:.03,low:4200,high:6800,q:5,length:.012,level:.56});v.fm(1480,{to:900,ratio:1.41,index:3,fade:.05,at:.02,attack:.001,length:.09,level:.09})},
  sounds:{
    bolt:[...[[13,0,12],[14,3,17],[16,7,24]].flatMap(([frames,low,high],i)=>[
        [1,[.52,.57,.49][i],(v,{root})=>{hum(v,pitch(root+low),pitch(root+high),frames/60,{level:.55});crackle(v,4+3*i,frames/60,{level:.4})},force(i)],
        [[11,12,14][i],[.95,.9,1][i],swing(i?2:1,3),force(i)],
        [[14,15,17][i],[.72,.73,.79][i],v=>{zap(v,[900,1250,1700][i],[150,170,210][i],{length:[.26,.20,.16][i],level:.50});boom(v,{length:.24,level:.24});v.air(600,{via:1500,to:700,swell:.05,q:.9,length:[.34,.22,.16][i],level:.55});if(i>1)zap(v,2100,320,{at:.066,length:.12,level:.42})},force(i)]])],
    // The thread springs off the ball. Of the cloud a sigh is left, and four drops.
    'bolt.broken':[[1,.55,(v,{root})=>{v.tone(pitch(root+31),{to:pitch(root+14),over:.20,type:'triangle',attack:.002,length:.18,level:.30,wobble:[34,140]});v.ring(pitch(root+43),glass,{at:.01,attack:.001,length:.16,level:.10});crackle(v,10,.22,{level:.5,early:1.4})},undefined,.6]],
    'thunder.broken':[[1,.60,v=>{v.air(700,{to:220,q:.7,attack:.01,length:.22,level:.8});for(let i=0;i<4;i++)v.tone(1500+260*noise(i*3),{to:700,over:.05,at:.10+.07*i,attack:.002,length:.05,level:.12})},undefined,.6]],
    field:[[2,.52,(v,{root})=>{hum(v,pitch(root),pitch(root+7),.42,{level:.55});crackle(v,6,.36,{level:.45})}],...[11,12,14].map((at,i)=>[at,.80,discharge(0),force(i)])],
    field2:[[1,.45,(v,{root})=>{hum(v,pitch(root+7),pitch(root+14),.46,{level:.62});crackle(v,11,.42,{level:.55})}],[6,.64,discharge(1)]],
    field3:[[1,.80,(v,{root})=>{for(const [i,n] of [48,55,60].entries())v.ring(pitch(root+n),glass,{at:i*.022,attack:.001,length:.16,level:.15})}],[4,.60,discharge(2),undefined,1.6]],
    flip:[[1,1,swing(2,5,'kick')],[4,.61,v=>{v.tone(240,{to:620,over:.06,attack:.004,length:.08,level:.42});flutter(v,[0,.075,.155,.245,.345]);v.fm(1900,{to:760,ratio:1.41,index:4,fade:.12,attack:.002,length:.18,level:.16})}]],
    thunder:[[7,.66,call],...[16,26,44].map((wait,n)=>[15,.36,gather(wait,n),force(n),1.1]),
      // The stronger ones fall when he is about to be free or already is.
      ...[[30,0],[40,0],[44,14]].map(([at,late],n)=>[at,.64,thunderclap(n,late/60),force(n),1.6])],
    burrow:[...[.17,.25,.32].map((long,i)=>[4,.48,slide(long),force(i)]),...[12,17,21].map((at,i)=>[at,.92,surface,force(i)])],
    sting:[[5,.60,(v,{root})=>hum(v,pitch(root+12),pitch(root+19),.18,{level:.42})],[9,1,swing(2,9,'kick')],[17,1,v=>{zap(v,3100,620,{length:.12,level:.46});v.air(5200,{q:1.4,attack:.001,length:.03,level:.7})}]],
    // The hum of the whole sky, and the lights that go out one after the other.
    storm:[[1,.67,(v,{root})=>{
        hum(v,pitch(root-5),pitch(root+7),.55,{at:.10,level:.34});hum(v,pitch(root+7),pitch(root+31),.62,{at:.56,level:.56});crackle(v,26,.80,{at:.35,level:.55,early:.5})
        for(let i=0;i<6;i++)v.tone(1180-120*i,{type:'square',at:.80+i*.055,attack:.001,hold:.006,length:.018,level:.10})
      },undefined,1.5],
      [14,.62,v=>{zap(v,2400,170,{at:.02,length:.40,level:.60});boom(v,{at:.02,length:.55,level:.34});v.air(900,{via:2600,to:1100,at:.01,swell:.05,q:.6,length:.50,level:.75},v.crush(2.4,.5,120))},undefined,1.2]],
    storm2:[[1,.37,(v,{root})=>{
        // The stream: a chord that is torn to pieces a hundred times a second.
        const body=v.sweep('bandpass',900,{to:2300,over:1.7,q:.55},v.crush(2.6,.5,110))
        for(const [n,share] of [[0,1],[7,.7],[12,.6],[19,.35]])v.tone(pitch(root+n),{type:'sawtooth',wobble:[23+n,60],attack:.05,hold:1.50,length:.28,level:.30*share},body)
        v.air(1300,{to:2100,q:.5,attack:.05,hold:1.45,length:.30,level:.40});v.tone(pitch(root-12),{attack:.04,hold:1.5,length:.25,level:.26});crackle(v,34,1.7,{level:.5,early:1})
      },undefined,2.1],
      ...[9,18,27,36,45,54,63,72].map((at,i)=>[at-1,.54+.03*i,(v,{root})=>{const hz=pitch(root+36+ladder[i]);v.ring(hz,glass,{attack:.002,length:.34,level:.20});v.fm(hz/2,{ratio:2.01,index:3,fade:.12,attack:.002,length:.22,level:.22});boom(v,{length:.14,level:.18})},undefined,.7]),
      // Something very large lifts off.
      [80,.49,v=>{v.air(240,{via:900,to:300,type:'lowpass',swell:.16,length:.60,level:.95});v.tone(52,{to:118,over:.22,swell:.14,length:.42,level:.42});zap(v,1500,210,{at:.03,length:.26,level:.46})},undefined,1.2],
      [102,.65,(v,{root})=>{
        for(let i=0;i<6;i++){const hz=pitch(root+31+[0,5,7,12,17,19][i]);v.ring(hz,glass,{at:.02+i*.064,attack:.002,length:.40-.04*i,level:.16});v.air(5200,{at:.02+i*.064,q:4,attack:.001,length:.018,level:.5})}
        hum(v,pitch(root-5),pitch(root+26),.40,{level:.50})
      },undefined,.8],
      [127,.60,v=>{
        const hot=v.crush(4,.42,110)
        v.air(7000,{to:900,type:'highpass',attack:.001,length:.16,level:.70});zap(v,3200,90,{length:.44,level:.70});zap(v,1500,70,{at:.09,length:.50,level:.50})
        v.air(1800,{to:200,q:.42,at:.012,attack:.002,length:.95,level:1.0},hot);v.tone(110,{to:27,at:.01,length:1.05,level:.40});v.tone(300,{to:52,type:'triangle',at:.01,length:.50,level:.55},hot)
        // It rolls away over the clouds.
        for(const [i,at] of [.34,.62,.98].entries())v.air(300-60*i,{to:95,type:'lowpass',at,attack:.06,length:.55+.15*i,level:.55-.12*i})
        crackle(v,26,.90,{at:.06,early:1.7,level:.9,low:1600})
      },undefined,2.3],
      // The lights of the coast, one district after the other.
      [148,1,(v,{root})=>{for(const [i,n] of [43,48,50,55,60,62,67,72].entries()){v.ring(pitch(root+n),glass,{at:i*.058,attack:.002,length:.40,level:.11});v.air(3400,{at:i*.058,q:6,attack:.001,length:.012,level:.35})}},undefined,1.3]],
  },
}
