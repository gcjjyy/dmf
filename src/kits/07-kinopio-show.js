// 키노피오 smells of the forest floor. His hat is the cracked cap of a 표고, what
// throws him off is a mushroom that pops up under his soles, and the rest is
// straw, moss and spores.
import {arc,bow,clamp,fade,fill,glow,noise,out,picture,polygon,ripple,shard,tau,wind} from '../arena-brushes.js'
import {cues} from '../sound-effects.js'
import {pitch} from '../sound-voice.js'
import {growth,lean} from './07-kinopio.js'

const {abs,cos,floor,max,min,sin,PI}=Math
// Up from a to b, down from c to d.
const hold=(t,a,b,c,d)=>clamp((t-a)/(b-a))*clamp((d-t)/(d-c))
const soil='#2c1a10', bark='#7b4e2b', tan='#b98650', cream='#f8e9c8', gill='#d3ae7c', moss='#7f9d42', leaf='#b7cf68', pine='#42592c',
  straw='#e9c96f', twine='#a27a34', jade='#64b4b5'

// ---------------------------------------------------------------------- things
// Painted once, 0 0 in the middle of the picture, y down.
const things=new Map()
const thing=(name,w,h,paint)=>()=>{
  if(!things.has(name))things.set(name,picture(w,h,c=>{c.translate(w/2,h/2);c.lineJoin=c.lineCap='round';paint(c)}))
  return things.get(name)
}
const shape=(c,color,draw)=>{c.fillStyle=color;c.beginPath();draw();c.closePath();c.fill()}
// A wide cap with a rolled edge, `r` half as wide and `h` high above its edge at y.
const dome=(c,r,h,y=0)=>{c.moveTo(-r,y);c.bezierCurveTo(-r*1.05,y-h*.70,-r*.56,y-h,0,y-h);c.bezierCurveTo(r*.56,y-h,r*1.05,y-h*.70,r,y);c.quadraticCurveTo(r*.99,y+h*.22,r*.84,y+h*.20);c.quadraticCurveTo(0,y+h*.40,-r*.84,y+h*.20);c.quadraticCurveTo(-r*.99,y+h*.22,-r,y)}
// Brown skin with the star that is cut into a 표고 before it goes into the pot.
function skin(c,r,h,y){
  c.save()
  shape(c,'#8b5b33',()=>dome(c,r,h,y));c.clip()
  shape(c,'#a87342',()=>c.ellipse(-r*.12,y-h*.62,r*.80,h*.56,0,0,tau))
  shape(c,'#c18d57',()=>c.ellipse(-r*.30,y-h*.80,r*.40,h*.22,-.10,0,tau))
  shape(c,'#64401f',()=>{c.moveTo(-r*1.1,y-h*.06);c.quadraticCurveTo(0,y+h*.22,r*1.1,y-h*.06);c.lineTo(r*1.1,y+h);c.lineTo(-r*1.1,y+h)})
  // Fine cracks along the edge.
  c.strokeStyle='#e8cf9f';c.lineWidth=r*.022
  for(const [x,long,way] of [[-.86,.22,.10],[-.62,.30,-.06],[.40,.26,.08],[.66,.32,-.08],[.88,.20,-.04]]){c.beginPath();c.moveTo(r*x,y+h*.10);c.lineTo(r*(x+way*.5),y-h*long*.6);c.lineTo(r*(x+way*.2),y-h*long);c.stroke()}
  const cx=r*.04,cy=y-h*.60,arm=(a,long,wide,color)=>shape(c,color,()=>{
    const ux=cos(a)*r*long,uy=sin(a)*h*long*1.05,vx=-sin(a)*r*wide,vy=cos(a)*h*wide*1.3
    c.moveTo(cx-ux,cy-uy);c.quadraticCurveTo(cx+vx,cy+vy,cx+ux,cy+uy);c.quadraticCurveTo(cx-vx,cy-vy,cx-ux,cy-uy)})
  for(const [grow,color] of [[1.10,'#5d3a1d'],[1,'#fbeed2']])for(const a of [.10,1.16,2.18])arm(a,.42*grow,.082*grow,color)
  shape(c,'#e5c898',()=>c.ellipse(cx,cy+h*.02,r*.050,h*.055,0,0,tau))
  c.restore()
}
const hat=thing('hat',420,220,c=>{
  // Below the edge one sees the gills.
  shape(c,soil,()=>dome(c,206,150,38));shape(c,soil,()=>c.ellipse(0,62,176,38,0,0,tau))
  shape(c,'#e7cb9a',()=>c.ellipse(0,60,166,30,0,0,tau))
  c.strokeStyle='#b88d58';c.lineWidth=4
  for(let i=-11;i<=11;i++){c.beginPath();c.moveTo(i*6,60);c.lineTo(i*14.6,60+29*Math.sqrt(1-(i/11.6)**2));c.stroke()}
  skin(c,196,138,32)
})
// The same hat from below: a wheel with cream spokes.
const wheel=thing('wheel',400,400,c=>{
  shape(c,soil,()=>c.arc(0,0,196,0,tau));shape(c,'#8b5b33',()=>c.arc(0,0,185,0,tau))
  for(let i=0;i<8;i++){const a=i*tau/8;shape(c,i%2?'#a87342':'#64401f',()=>{c.arc(0,0,181,a,a+.46);c.arc(0,0,160,a+.44,a+.02,true)})}
  shape(c,soil,()=>c.arc(0,0,156,0,tau));shape(c,'#efd8ab',()=>c.arc(0,0,149,0,tau))
  c.strokeStyle='#b88d58'
  for(let i=0;i<32;i++){const a=i*tau/32;c.lineWidth=i%2?5:9;c.beginPath();c.moveTo(cos(a)*(i%2?92:46),sin(a)*(i%2?92:46));c.lineTo(cos(a)*146,sin(a)*146);c.stroke()}
  shape(c,soil,()=>c.arc(0,0,44,0,tau));shape(c,'#d3ae7c',()=>c.arc(0,0,36,0,tau));shape(c,cream,()=>c.arc(-7,-8,22,0,tau))
})
// One that grows: a stem, a cap, and moss at the foot.
const sprout=thing('sprout',220,260,c=>{
  const stem=(k,m=0)=>{c.moveTo(-28*k,-10);c.bezierCurveTo(-14*k,40,-30*k,80,-36*k,118+m);c.lineTo(36*k,118+m);c.bezierCurveTo(30*k,80,14*k,40,28*k,-10)}
  shape(c,soil,()=>stem(1.32,4));shape(c,cream,()=>stem(1));shape(c,'#d9bd8a',()=>{c.moveTo(4,-10);c.bezierCurveTo(4,40,10,80,14,118);c.lineTo(36,118);c.bezierCurveTo(30,80,14,40,28,-10)})
  shape(c,soil,()=>dome(c,106,92,-14));shape(c,'#e7cb9a',()=>c.ellipse(0,0,84,16,0,0,tau));skin(c,98,84,-18)
  for(const [x,y,r] of [[-34,114,17],[0,118,20],[34,114,16]]){shape(c,soil,()=>c.arc(x,y,r+4,0,tau));shape(c,pine,()=>c.arc(x,y,r,0,tau));shape(c,moss,()=>c.arc(x-3,y-5,r*.68,0,tau))}
})
// Its edge alone, for what lies in front of him.
const rim=thing('rim',400,400,c=>{
  const ring=(color,r,width)=>{c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.arc(0,0,r,0,tau);c.stroke()}
  ring(soil,170,56);ring('#8b5b33',170,42)
  for(let i=0;i<8;i++){const a=i*tau/8;c.strokeStyle=i%2?'#b07b45':'#64401f';c.lineWidth=24;c.beginPath();c.arc(0,0,170,a,a+.44);c.stroke()}
  for(let i=0;i<4;i++){const a=i*tau/4+.62;c.strokeStyle='#fbeed2';c.lineWidth=9;for(const b of [-.09,.09]){c.beginPath();c.moveTo(cos(a+b)*154,sin(a+b)*154);c.lineTo(cos(a-b)*186,sin(a-b)*186);c.stroke()}}
})
// A puffball: a round belly on a short foot, with a hole where the smoke comes out.
const ball=thing('ball',220,240,c=>{
  const belly=(r,m=0)=>{c.moveTo(-34-m,104+m);c.bezierCurveTo(-40-m,70,-r,50,-r,-16);c.bezierCurveTo(-r,-84,-r*.55,-r*1.02,0,-r*1.02);c.bezierCurveTo(r*.55,-r*1.02,r,-84,r,-16);c.bezierCurveTo(r,50,40+m,70,34+m,104+m)}
  shape(c,soil,()=>belly(104,9));shape(c,'#d8bb8a',()=>belly(94))
  c.save();c.beginPath();belly(94);c.clip();shape(c,'#f4e4c0',()=>c.ellipse(-18,-22,80,74,0,0,tau));c.restore()
  // Little scales, thicker towards the top.
  c.strokeStyle='#b28a56';c.lineWidth=6
  for(const [x,y] of [[-44,-46],[-8,-30],[34,-44],[-58,-6],[-22,10],[20,4],[56,-8],[-34,42],[6,44],[40,34]]){c.beginPath();c.moveTo(x-8,y+5);c.lineTo(x,y-6);c.lineTo(x+8,y+5);c.stroke()}
  shape(c,soil,()=>c.ellipse(0,-90,22,10,0,0,tau))
})
// Puts one of them into the world: its middle at x, y, so and so wide and high.
function put(c,image,x,y,w,h,turn=0,alpha=1){
  if(alpha<=0||w<=0||h<=0)return
  c.save();c.globalAlpha=alpha;c.translate(x,y);c.rotate(turn);c.scale(1,-1)
  c.drawImage(image(),-w/2,-h/2,w,h);c.restore()
}
// The hat, its edge at x, y. `squash` flattens and widens it.
const cap=(c,x,y,w,{squash=0,turn=0,alpha=1,tall=1}={})=>{
  const wide=w*(1+.30*squash)*1.05,h=w*.55*tall*(1-.52*squash)
  put(c,hat,x-sin(turn)*h*.17,y+cos(turn)*h*.17,wide,h,turn,alpha)
}
// A mushroom that pops out of the floor and sinks back, `u` from 0 to 1.
function grows(c,x,y,size,u,turn=0){
  if(u<=0||u>=1)return
  const up=out(min(1,u*4)),down=clamp((u-.55)/.45),k=up*(1-down*down),wob=1+.22*sin(min(1,u*2.2)*PI*2)*(1-u)
  c.save();c.beginPath();c.rect(x-size,y-.02,size*2,size*2.4);c.clip()
  put(c,sprout,x,y+size*(.62*k-.60)+size*.02,size*.80/wob,size*1.24*wob,turn);c.restore()
}
const crumbs=(c,x,y,u,{count=9,size=.6,seed=0,colors=[moss,pine,tan],from=.5,to=PI-.5}={})=>{
  if(u<0||u>=1)return
  colors.forEach((color,j)=>fill(c,color,()=>{for(let i=j;i<count;i+=colors.length){
    const a=from+(to-from)*(i+.5*noise(seed+i))/count,r=size*(.5+.5*noise(seed+i*3))*out(u),s=.045*(1-u*.8)*(.6+.8*noise(seed+i*5))
    polygon(c,5,x+cos(a)*r,y+sin(a)*r-size*.95*u*u,s,s*.8,a+u*7);c.fill()
  }}))
}
// Spores: small round dots that never fly straight.
const spores=(c,x,y,u,{count=12,size=.6,seed=0,from=0,to=tau,color=cream,dot=.022,fall=0}={})=>{
  if(u<0||u>=1)return
  c.globalAlpha=1-u*u
  fill(c,color,()=>{for(let i=0;i<count;i++){
    const a=from+(to-from)*(i+.7*noise(seed+i))/count,r=size*(.25+.75*noise(seed+i*3))*out(u),s=dot*(.6+.9*noise(seed+i*7))
    polygon(c,6,x+cos(a)*r+.05*sin(u*7+i),y+sin(a)*r-fall*u*u,s,s,0);c.fill()
  }})
}
// A ring as gills run round a stem: short spokes, seen from the side.
function gills(c,x,y,r,flat,u,color=cream,width=.034){
  if(u<0||u>=1)return
  const R=r*(.30+.70*out(u))
  c.globalAlpha=1-u*u
  fill(c,color,()=>{for(let i=0;i<20;i++){
    const a=(i+.5)*tau/20,long=.24*(1-u*.6)*(i%2?.62:1),x0=x+cos(a)*R,y0=y+sin(a)*R*flat
    shard(c,x0,y0,Math.atan2(sin(a)*flat,cos(a))+PI,r*long*Math.hypot(cos(a),sin(a)*flat),width*(1-u*.5))
  }})
}
// Straw rope laid round him, `from` and `to` of the turn.
function rope(c,x,y,rx,ry,from,to,width,alpha=1){
  if(alpha<=0)return
  c.globalAlpha=alpha
  arc(c,soil,x,y,rx,ry,width*1.5,from-.05,to+.05);arc(c,straw,x,y,rx,ry,width,from,to)
  c.strokeStyle=twine;c.lineWidth=width*.24;c.beginPath()
  const n=max(2,Math.round((to-from)*rx/.075))
  for(let i=0;i<n;i++){const a=from+(to-from)*(i+.5)/n,px=x+cos(a)*rx,py=y+sin(a)*ry;c.moveTo(px-width*.42,py-width*.42);c.lineTo(px+width*.42,py+width*.42)}
  c.stroke()
}
const say=(d,word,x,y,size,u,turn=0,color='#fff4d4')=>{
  if(u<0||u>=1)return
  d.text(word,x,y+.10*out(u),size*(1.25-.25*out(min(1,u*5))),{color,edge:soil,width:22,alpha:min(1,(1-u)*2.6),turn})
}

// ---------------------------------------------------------------------- places
const soles=d=>{const [a,b]=d.at('leftFoot'),[x,y]=d.at('rightFoot');return [(a+x)/2+.05,min(b,y)-.085]}
// How far he has come since frame `at`, for what stays on the floor behind him.
const come=(d,at)=>{
  let x=0
  for(let t=at;t<d.t;t++)x+=d.skill.leap.findLast(([from])=>from<=t)?.[2]||0
  return x
}
// Where he last struck somebody, seen from him.
const struck=d=>{
  const e=d.state.fx?.findLast(e=>e.attacker===d.state.fighters.indexOf(d.f)&&(e.type==='hit'||e.type==='ko'||e.type==='block'||e.type==='just'))
  return e&&{by:e.skill,age:d.tick-e.tick,x:(e.x-d.f.x)*d.f.face,y:e.y-(d.f.lift||0),kept:e.type==='block'||e.type==='just'}
}
const above=({at},k,size,sway)=>{
  const [hx,hy]=at('head'),held=(at('leftHand')[1]+at('rightHand')[1])/2
  return {hx,y:max(hy+(size<1?.10:.17),min(held+.02,hy+.30)),w:(.60+.42*k)*size,turn:.06+sway*.10}
}
// He hangs high up, and whoever looks up sees the pale underside. His dark face
// would be lost against the night without it.
function lining(d,k,size=1,sway=0){
  if(k<=0)return
  const {hx,y,w,turn}=above(d,k,size,sway)
  put(d.c,wheel,hx,y-.13,w*.94,w*(.20+.17*clamp(d.f.lift/1.3)),turn,min(1,k*2))
}
// The hat opens over him like a parachute, `k` from 0 to 1. A proper 갓 has a string
// of beads, and that is what he holds on to.
function brolly(d,k,size=1,sway=0){
  if(k<=0)return
  const {c,at}=d,{hx,y,w,turn}=above(d,k,size,sway)
  for(const [hand,side] of [['leftHand',.42],['rightHand',-.42]]){
    const [px,py]=at(hand),x0=hx+side*w,y0=y+side*w*turn,n=6
    c.globalAlpha=k
    for(const [color,r] of [[soil,.028],[straw,.019]])fill(c,color,()=>{for(let i=0;i<n;i++){
      const u=(i+.6)/n,x=x0+(px-x0)*u,by=y0+(py-.06-y0)*u-.10*sin(u*PI)
      polygon(c,7,x,by,r*(i%2?1:.8),r*(i%2?1:.8),0);c.fill()}})
  }
  cap(c,hx,y,w,{turn,squash:.20*k-.30*(1-k),alpha:min(1,k*2)})
}
// He leaves the floor: a mushroom has shot up under him, bits of moss fly.
function takeoff(d,at,size=.62,more=0){
  const {c,t,floor:y}=d
  // Over before the frames begin to repeat in the air.
  const x=-come(d,at),u=(t-at+3)/min(25,(d.skill.hang?.[0]||99)-at+2)
  if(u<=0||u>=1)return
  grows(c,x+.02,y,size,u)
  for(let i=0;i<more;i++)grows(c,x+(i%2?-.34:.36)*(1+.4*floor(i/2)),y,size*.62,(u-.06-.04*i)*1.1,i%2?.22:-.22)
  crumbs(c,x,y+.05,(t-at)/16,{count:9+more*3,size:.55+.14*more,seed:at})
}
// Coming down with both feet: the cushion is under his soles while it hurts.
function tread(d,big=1){
  const {c,t,skill,k,at}=d,p=skill.hits[0].at,on=k(0)
  if(t<p-4)return
  const come=clamp((t-p+4)/4),[x,y]=soles(d)
  if(!on&&t>=p)return
  const alpha=t<p?.75*come:on
  if(d.behind){
    // Air torn along from above.
    c.globalAlpha=alpha*.8
    const [hx,hy]=at('head')
    for(const [color,seed] of [[jade,3],[cream,11]])fill(c,color,()=>{for(let i=0;i<4;i++)shard(c,hx+(noise(seed+i)-.5)*.9,hy+.1-.7*noise(seed+i*3),PI/2,.45+.5*noise(seed+i*5),.020)})
    return
  }
  cap(c,x,y-.17*big,(.32+.18*come)*big,{squash:t<p?-.2:.22,alpha})
  if(!on)return
  c.globalAlpha=on;arc(c,cream,x,y+.02,.44*big,.34*big,.030,PI*1.16,PI*1.84);arc(c,jade,x,y,.54*big,.42*big,.040,PI*1.22,PI*1.78)
}
// He has touched somebody and is thrown off: the cushion under his soles is pressed
// flat, springs back and stays behind.
function thrown(d,word,size,strength){
  const {c,behind,t}=d,e=struck(d)
  if(!e||e.age>26)return
  const u=e.age/24,x=e.x,y=e.y
  if(behind){gills(c,x,y-.05,.62+.16*strength,.30,u*1.15,cream,.040);return}
  const [sx,sy]=soles(d),left=t>=2?clamp((t-2)/7):0
  if(left<1){
    // From the second frame on he is on his way up, and it is not.
    const gone=t>=2?-.066*(t-2)+.0044*(t-2)**2:0,press=clamp(1-e.age/8)
    cap(c,sx,sy-.09+gone,.46+.08*strength,{squash:press*1.15-.35*sin(clamp((e.age-7)/8)*PI),alpha:1-left})
  }
  spores(c,x,y,(e.age-4)/20,{count:10+3*strength,size:.62+.14*strength,seed:strength*9,from:.1,to:PI-.1,fall:.25})
  crumbs(c,x,y,(e.age-6)/18,{count:6+2*strength,size:.5+.1*strength,seed:strength*5,colors:[bark,tan]})
  // Down at the feet he himself is where the word would stand.
  const low=y+(d.f.lift||0)<.8
  say(d,word,x+(low?.55:-.62),y+(low?.25:.46),size,u,.16)
}
// Whoever kicks off at once leaves the cushion where it was.
function left(d,size){
  const {c,t,skill}=d
  if(t>8)return
  let x=.11,y=-.11
  for(let i=2;i<t;i++){const [from,up,ahead,fall]=skill.leap.findLast(([from])=>from<=i);x-=ahead;y-=up-fall*(i-from)}
  cap(c,x,y,size,{squash:-.12*sin(clamp(t/6)*PI),alpha:1-(t-1)/8})
}

const moves={
  hop(d){
    const p=d.skill.hits[0].at
    if(d.behind){takeoff(d,d.skill.leap[0][0],.58+.10*d.force,d.force);tread(d,1);return}
    tread(d,1)
    kept(d,'통',.30)
    brolly(d,hold(d.t,p+4,p+7,p+12,p+17),.86,d.calm?0:sin(d.tick*.25))
  },
  spring(d){thrown(d,'통!',.34,1)},
  hop2(d){
    const {c,t,behind,skill}=d,p=skill.hits[0].at
    if(!behind)left(d,.54)
    tread(d,1.12)
    // Wound round like a top, and the cord flies off.
    const on=hold(t,3,5,12,17),a=t*.75
    if(on)for(const [i,[y,r]] of [[.92,.50],[.62,.42],[.34,.30]].entries()){
      const b=a+i*1.3
      if(behind)rope(c,0,y,r,r*.24,b%tau+.2,b%tau+2.4,.058,on*(sin(b+1.3)>0?1:0))
      else rope(c,0,y,r,r*.24,b%tau+.2,b%tau+2.4,.062,on*(sin(b+1.3)>0?0:1))
    }
    if(behind)return
    kept(d,'통통',.32)
    brolly(d,hold(t,p+4,p+7,p+12,p+17),.86,d.calm?0:sin(d.tick*.25))
  },
  spring2(d){thrown(d,'통통!',.40,2)},
  hop3(d){
    const {c,t,behind,skill}=d,p=skill.hits[0].at
    if(!behind)left(d,.62)
    tread(d,1.28)
    // The edge of the hat draws the somersault.
    const u=clamp((t-3)/13),turn=-u*u*(3-2*u)*tau,on=hold(t,4,7,13,18)
    if(on&&behind){
      c.globalAlpha=on
      arc(c,bark,.0,.62,.86,.86,.13,PI/2+turn+.10,PI/2+turn+1.9);arc(c,cream,.0,.62,.80,.80,.05,PI/2+turn+.14,PI/2+turn+1.5)
    }
    if(behind)return
    spores(c,0,.62,(t-5)/14,{count:12,size:1.1,seed:4})
    kept(d,'통통통',.34)
    brolly(d,hold(t,p+4,p+7,p+12,p+17),.86,d.calm?0:sin(d.tick*.25))
  },
  // The feet of the open hat only tap, the somersault comes down with everything.
  spring3(d){
    if(['glide','sail'].includes(struck(d)?.by))thrown(d,'톡',.28,1);else thrown(d,'쿵!',.52,3)
  },
  cap(d){
    const {c,t,behind,skill,force,at,k}=d,from=skill.leap[0][0],on=max(k(0),skill.hits[1]?k(1):0)
    if(behind){
      takeoff(d,from,.62,1+force)
      const up=fade(t,from,from+3,from+18)
      if(up){
        c.globalAlpha=up*.85
        for(const [color,seed] of [[jade,1],[cream,8]])fill(c,color,()=>{for(let i=0;i<5;i++)shard(c,-.34+.17*i+.06*noise(seed+i),.30-.35*noise(seed+i*3),-PI/2,.45+.55*noise(seed+i*5),.022)})
      }
      if(force===2)drill(d,true)
      return
    }
    // The hat is twice his size as long as it hurts. It leans the way he does.
    const grown=hold(t,2,from,skill.hits.at(-1).to,min(skill.hits.at(-1).to+8,23))
    if(grown){
      const a=lean(t,force===2),[px,py]=at('hip'),[hx,hy]=at('head'),dx=hx-px,dy=hy-py+.16,x=px+dx*cos(a)-dy*sin(a),y=py+dx*sin(a)+dy*cos(a),w=.56+(.30+.03*force)*grown
      cap(c,x,y,w,{turn:a+(t<from?-.3:0),squash:t<from?.5:on?-.10:0,alpha:min(1,grown*2.4)})
      if(on){
        c.globalAlpha=on
        const front=.60*w,m=PI/2+a
        arc(c,jade,x,y+.04,front+.05,front*.86+.10,.055,m-.22,m+1.15);arc(c,cream,x,y+.02,front,front*.86+.02,.030,m-.12,m+.95)
        fill(c,cream,()=>{for(let i=0;i<4;i++){const b=m-.05+.34*i;shard(c,x+cos(b)*(front+.16),y+.04+sin(b)*(front*.86+.20),b+PI,.17,.024)}})
      }
    }
    if(force===2)drill(d,false)
    kept(d,'쾅',.34)
  },
  spore(d){
    const {c,t,behind,force,at}=d,[x,y]=at('head')
    if(force<2){
      // Every shake throws some of it off the brim, left and right.
      ;[8,11,14,17].forEach((from,i)=>{
        const side=i%2?1:-1
        if(behind===(side<0))spores(c,x+side*.30,y+.10,(t-from)/20,{count:7,size:.40,seed:i*13,from:side<0?PI*.72:-.55,to:side<0?PI*1.18:.7,fall:.55,dot:.028,color:i%2?cream:gill})
      })
      if(!behind)cap(c,x+.10*sin((t-8)*PI/3)*fade(t,7,9,21),y+.10,.62+.20*hold(t,5,9,20,30),{turn:-.55*hold(t,6,9,20,28)+.24*sin((t-8)*PI/3)*fade(t,7,9,21),alpha:hold(t,4,7,22,31)})
      return
    }
    // The far one is thrown over the shoulder in one long arc.
    const on=hold(t,13,15,19,25),u=clamp((t-13)/5)
    if(behind&&on){
      c.globalAlpha=on
      arc(c,gill,.05,.78,.86,.80,.10,PI*.86-u*PI*.62,PI*.86);arc(c,cream,.05,.78,.86,.80,.04,PI*.86-u*PI*.62,PI*.80)
    }
    if(!behind){
      const back=hold(t,4,8,13,18),down=hold(t,13,18,22,30)
      cap(c,x-.06*back+.04*down,y+.10,.70+.10*down,{turn:.50*back-.62*down,alpha:hold(t,4,7,24,32)})
      const ripe=clamp((t-5)/5)
      if(t<18)put(c,ball,x-.34*back,y+.42,.30*ripe,.32*ripe,t*.1,back)
      spores(c,x+.35,y+.05,(t-17)/14,{count:9,size:.5,from:-.8,to:.9,seed:3})
    }
  },
  roll(d){
    const {c,t,behind,skill,k,edge,floor:down,calm,force}=d,[from,to,far]=skill.travel[0],on=hold(t,from-1,from+2,to+1,to+4)
    if(!on)return
    const turns=force+1,u=clamp((t-from+1)/(to-from+1)),a=-tau*turns*u,y=.50
    if(behind){
      put(c,wheel,0,y,1.20*on,1.20*on,a,on)
      // What he tears out of the ground.
      for(let i=0;i<4;i++){const v=((t*.075+i/4)%1),start=t-v/.075;if(start>from-1&&start<to)crumbs(c,-.42-.55*v,down+.05,v,{count:4,size:.34,seed:floor(start)*5+i,from:PI*.55,to:PI*.95})}
      c.globalAlpha=on*.8;fill(c,jade,()=>{for(let i=0;i<5;i++)shard(c,-.55-.2*noise(i),.10+.17*i,PI,.40+.55*noise(i*3),.016)})
      return
    }
    // The brown edge runs round in front of him and keeps everything together.
    put(c,rim,0,y,1.24*on,1.24*on,a,on)
    if(k(0)){
      const x=min(edge(0),.62)
      bow(c,jade,x,y,.34,.13,k(0));wind(c,cream,x-.08,y,.30,.30,floor(t/2),k(0))
    }
    // One word for every turn, and it stays where it was said.
    for(let i=0;i<turns;i++){const age=t-from-2-i*9;say(d,'데굴',-.70-far/(to-from+1)*max(0,age),1.02+.12*(i%2),.22,age/14,.18*(i%2?-1:1))}
  },
  bounce(d){
    const e=struck(d)
    if(!e||e.age>24)return
    const {c,behind,t}=d,u=e.age/22,left=t<2?1:clamp((6-t)/4),press=clamp(1-e.age/9),wide=1.22*(1-.24*press+.10*sin(clamp((e.age-9)/6)*PI)),high=1.22*(1+.12*press)
    if(behind){gills(c,e.x-.10,e.y,.60,.92,u*1.2,cream,.036);put(c,wheel,0,.44*high/1.22,wide,high,.5,left);return}
    put(c,rim,0,.44*high/1.22,wide,high,.5,left)
    crumbs(c,e.x-.10,e.y,(e.age-5)/18,{count:12,size:.75,colors:[moss,tan,cream],from:0,to:PI,seed:7})
    say(d,'퉁!',e.x-.55,e.y+.62,.38,u,.14)
  },
  glide(d){
    const {c,t,behind,k,calm,tick,f}=d,on=hold(t,3,9,43,47),sway=calm?0:sin(tick*.14)
    if(behind){
      // The air goes up past him.
      lining(d,on,1.16,sway)
      if(on)fill(c,jade,()=>{c.globalAlpha=on*.7;for(let i=0;i<6;i++){const v=((calm?.4:tick*.035)+noise(i))%1;shard(c,(i-2.5)*.27,-.25+1.5*v,-PI/2,.30*sin(v*PI)+.05,.014)}})
      return
    }
    brolly(d,on,1.16,sway)
    if(on&&f.lift>.2)for(let i=0;i<3;i++){const v=((calm?.4:tick*.016)+i/3)%1;spores(c,(i-1)*.42,1.32-.6*v,v,{count:4,size:.22,seed:i*9,fall:.3})}
    // Each foot pushes a crescent before it, to the front and to the back.
    if(k(0))for(const [side,late] of [['left',0],['right',PI]]){
      const [x,y]=d.at(side+'Foot'),way=cos((t-16)*tau/14-late),to=way<0?-1:1
      bow(c,jade,x+to*.12,y-.02,.17,to*.11,k(0)*(.35+.65*abs(way)))
    }
  },
  fold(d){
    const {c,t,behind,at}=d,shut=clamp(t/5)
    tread(d,1.05)
    if(behind)return
    // The hat snaps shut like an umbrella, down over his ears.
    const [x,y]=at('head')
    if(t<20)cap(c,x+.06*shut,y+.10,1.10-.36*out(shut),{squash:.22-.42*shut,tall:1+.30*shut,turn:-.16*shut,alpha:t<14?1:clamp((20-t)/6)})
    kept(d,'통',.30)
  },
  skip(d){
    const {c,t,behind,k,at,floor:y}=d
    if(behind){takeoff(d,d.skill.leap[0][0],.40);return}
    if(!k(0))return
    const [x,h]=at('rightFoot')
    bow(c,jade,x+.12,h,.22,.11,k(0));wind(c,cream,x+.05,h,.16,.24,5,k(0))
    crumbs(c,x+.05,h,(t-13)/9,{count:6,size:.42,colors:[leaf,moss],from:-.8,to:1.2})
  },
  king(d){
    const {c,t,behind,skill,state}=d
    if(behind){
      if(state.flash)stock[state.flash[1]%stock.length]()
      takeoff(d,skill.leap[0][0],.86,4)
      const on=fade(t,1,5,16)
      if(on){c.globalAlpha=on*.8;glow(c,0,.2,.9,leaf+'88',.5)}
    }
    tread(d,1.3)
    if(!behind)kept(d,'통',.40)
  },
  king2(d){
    const {c,t,behind,skill,foe,f,state}=d,x=(foe.x-f.x)*f.face,[root,size]=growth(t)
    skill.hits.forEach((hit,i)=>{
      const last=hit.power===2,u=(t-hit.at)/(last?26:16)
      if(u<0||u>=1)return
      if(behind){
        ripple(c,last?cream:leaf,x,u,{size:last?3.2:1.0+.25*i,width:last?.16:.07})
        gills(c,x,.10,last?2.5:.8+.2*i,.22,u*1.1,cream,last?.09:.045)
        return
      }
      crumbs(c,x,.18,u,{count:last?27:9+3*i,size:last?2.4:.7+.18*i,seed:i*31,colors:[moss,leaf,pine]})
      spores(c,x,.25,u,{count:last?26:9+2*i,size:last?2.6:.8+.16*i,seed:i*17,from:.05,to:PI-.05,dot:last?.05:.028})
      if(last)gills(c,x,.10,1.7,.20,clamp(u*1.5-.2),straw,.07)
      if(!last)say(d,['통','통','통통','통통','쿵'][i],x+(i%2?.72:-.78),.92+.10*i,.30+.05*i,u*.9,i%2?-.14:.14)
    })
    // Between his soles and the other one lies the cushion, larger every time.
    const next=skill.hits.find(hit=>t<hit.at+3)
    if(!behind&&next){
      const near=t-next.at,w=.46*size
      if(near>-6)cap(c,.06*size,root-.02-.10*size*.6,w*(1+.10*clamp((near+6)/6)),{squash:near<0?-.15:.55,alpha:clamp((near+6)/4)})
    }
  },
}
// A word where the guard has thrown him off.
function kept(d,word,size){
  const e=struck(d)
  if(!e?.kept||!d.f.touch||e.age>20)return
  const {c}=d,u=e.age/20
  gills(c,e.x,e.y,.42,.8,u*1.2,'#d7f2ee',.028)
  say(d,word,e.x-.58,e.y+.40,size,u,.14,'#d7f2ee')
}
// The rope of the strong cap butt winds round him as he turns.
function drill(d,behind){
  const {c,t}=d,on=hold(t,8,10,19,23)
  if(!on)return
  for(const [i,[y,r]] of [[.95,.34],[.66,.42],[.36,.46]].entries()){
    const b=t*.7+i*1.5
    rope(c,.04,y,r,r*.26,b%tau,b%tau+2.5,.062,on*((sin(b+1.25)>0)===behind?1:0))
  }
}

const dust=['#6f6636','#b9ab6a','#e4d9a0','#fbf5d3']
// A cloud of spores, made of lobes that swell and shrink one after the other.
function cloud(c,x,y,w,h,alpha,beat,spread=0,n=8){
  if(alpha<=0)return
  const lobes=[[-.33,-.10,.25],[.33,-.12,.26],[-.20,.20,.27],[.17,.24,.29],[.02,-.20,.28],[-.02,.04,.30],[-.44,.13,.15],[.46,.14,.16]].slice(0,n)
    .map(([px,py,r],i)=>[x+px*w*(1+spread),y+py*h*(1+spread),r*(1+.07*sin(beat*.11+i*1.9))])
  c.globalAlpha=alpha
  for(const [color,grow,dx,dy] of [[soil,1.17,0,0],[dust[1],1,0,0],[dust[2],.80,-.05,.06],[dust[3],.44,-.11,.13]])
    fill(c,color,()=>{for(const [px,py,r] of lobes){polygon(c,10,px+dx*r*w,py+dy*r*h*1.6,r*grow*w,r*grow*h,.3);c.fill()}})
}
// Beaten apart it thins out in no time. One that was left alone has faded before.
const gone={
  spore({c,shot,t,broken,behind,calm}){
    const [w,h]=shot.size,u=(t+1)/20
    if(!broken||u>=1)return
    if(behind)cloud(c,0,0,w*.75*(1+.5*out(u)),h*.72*(1+.4*out(u)),.85*(1-u)**.8,calm?0:t,.45*u)
    else{spores(c,0,0,u,{count:18,size:1.0,dot:.036,color:dust[3]});spores(c,0,0,u*.9,{count:10,size:.66,dot:.030,color:dust[1],seed:40})}
  },
}
const shots={
  // It gathers, hangs there, and whoever touches it has it all over him. The body
  // of the cloud lies behind the two, so that nobody disappears in it.
  spore({c,e,shot,age,on,floor:down,behind,calm,state,force,text}){
    const [w,h]=shot.size,beat=calm?0:age
    const hit=e.hits<shot.hits&&state.fx?.findLast(o=>o.skill==='spore'&&o.attacker===e.seat),u=hit?(state.tick-hit.tick)/20:1
    if(u<1){
      const grown=out(min(1,u*1.6))
      if(behind){
        cloud(c,0,0,w*(1+.40*grown),h*(1+.36*grown),(1-u)**.7,beat,.30*u)
        gills(c,0,0,1.15,.90,u*1.1,cream,.055)
        return
      }
      for(const [i,[px,py]] of [[-.5,-.34],[.52,-.26],[-.42,.40]].entries())cloud(c,px*w*(1+u),py*h*(1+u),.34*(1-.5*u),.30*(1-.5*u),.95*(1-u),i*3,0,5)
      spores(c,0,0,u,{count:22,size:1.15,dot:.040,color:dust[3]});spores(c,0,0,u*.9,{count:12,size:.75,dot:.034,color:dust[1],seed:40})
      text('퐁!',.10,.62+.16*out(u),.42*(1.25-.25*out(min(1,u*5))),{color:'#fff4d4',edge:soil,width:22,alpha:min(1,(1-u)*3)})
      return
    }
    const flying=force===2&&!on&&e.y>shot.size[1]/2+.001,old=clamp((shot.life-age)/22),ripe=on?1:force===2?clamp((age-shot.wait+16)/16):clamp(age/shot.wait)
    if(flying){
      if(behind)spores(c,-.20,.06,(beat*.06)%1,{count:7,size:.36,from:PI*.7,to:PI*1.3,seed:floor(beat/16)*7,color:dust[2]})
      else put(c,ball,0,0,.34,.37,-age*.16)
      return
    }
    // Dim and small as long as it only waits.
    const big=(on?1:.46+.30*ripe)*(.55+.45*old)*(e.hits<shot.hits?.7:1)
    if(behind){
      cloud(c,0,0,w*1.08*big,h*1.02*big,(on?.96:.48)*old,beat)
      return
    }
    if(force===2&&!on)put(c,ball,0,down+.18,.34*(1+.10*sin(ripe*9)),.37,0,1-ripe)
    c.globalAlpha=(on?1:.5)*old
    // What drifts round it, and a few of them always on the way down.
    for(const [color,n,seed] of [[dust[3],12,0],[dust[0],7,50]])fill(c,color,()=>{for(let i=0;i<n;i++){
      const a=i*2.4+seed+beat*.02*(i%2?1:-1),r=(.34+.24*noise(seed+i*3))*big,s=(on?.024:.016)*(.6+.8*noise(seed+i*7))
      polygon(c,6,cos(a)*r*w*1.15,sin(a)*r*h+.04*sin(beat*.07+i),s,s,0);c.fill()
    }})
  },
}

// ----------------------------------------------------------------------- scene
// Behind the throne of a Korean king stands a painted screen: moon and sun, five
// peaks, red pines at the sides and waves below. This one grows. Every stomp raises
// a peak, the peaks are mushrooms and the waves are moss. When the king comes down
// the lights go out, and then everything that has a cap begins to glow.
const deep='#030909', haze='#4c8273', lime='#cfe884'
const far=1300, wide=2300, meter=167, drop=267
const beats=[7,27,50,76,104], last=146
// Which peak a stomp raises, [place, size]: from the outside in, the highest last.
const peaks=[[-2,.46],[2,.48],[-1,.60],[1,.62],[0,.78]]
// The rings of mushrooms that spring up around him: [metres, how many].
const rings=[[.80,6],[1.25,8],[1.75,9],[2.35,10],[3.1,12]]
const depth=k=>187+drop*k
const mix=(a,b,k)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-k)+parseInt(b.slice(i,i+2),16)*k).toString(16).padStart(2,'0')).join('')
const shade=(c,x0,y0,x1,y1,stops)=>{const g=c.createLinearGradient(x0,y0,x1,y1);stops.forEach(([at,color])=>g.addColorStop(at,color));return g}
const sheet=(name,w,h,paint)=>thing(name,w,h,c=>{c.translate(-w/2,-h/2);paint(c)})
// The same picture after dark.
const dimmed=image=>{let copy;return ()=>copy||=picture(image().width,image().height,c=>{const {width:w,height:h}=image();c.drawImage(image(),0,0);c.globalCompositeOperation='source-atop';c.globalAlpha=.88;c.fillStyle=deep;c.fillRect(0,0,w,h)})}
// A trunk from the upper edge down to its foot. None of them is straight.
const winding=(y,bend,turns)=>bend*sin(y*turns+.5)
function trunk(c,x,w,foot,bend,turns,more=0){
  const half=y=>w/2*(.72+.28*y/foot)+more+w*.34*clamp((y-foot*.87)/(foot*.13))**2,edge=side=>{for(let i=0;i<=16;i++){const y=foot*(side>0?16-i:i)/16;c.lineTo(x+winding(y,bend,turns)+side*half(y),y)}}
  edge(-1);edge(1)
}
// What lies far away: rows of pines, each nearer and darker than the one before, and
// the mist about their feet. Below that one sees the moss. It repeats itself.
const woods=sheet('woods',far,300,c=>{
  c.fillStyle=shade(c,0,0,0,266,[[0,'#030809'],[.40,'#081c1c'],[.70,'#27514a'],[.80,'#3c6e62'],[1,'#3c6e6200']]);c.fillRect(0,0,far,300)
  ;[[31,8,'#2b5549',228,60],[20,15,'#1c4037',246,84],[11,27,'#0f2924',272,118]].forEach(([n,w,color,foot,twigs],row)=>{
    for(let i=0;i<n;i++){
      const x=(i+.75*noise(row*50+i))*far/n,bend=(noise(row*70+i)-.5)*w*1.7,turns=.014+.012*noise(row*80+i),wd=w*(.75+.5*noise(row*30+i))
      for(const o of [-far,0,far]){
        shape(c,color,()=>trunk(c,x+o,wd,foot,bend,turns))
        // A bough or two where it is still dark.
        for(let j=0;j<2;j++){const y=twigs*(.35+.55*noise(row*90+i*2+j)),side=noise(i*7+j)>.5?1:-1,long=w*(1.6+1.4*noise(i*5+j));shape(c,color,()=>{const bx=x+o+winding(y,bend,turns);c.moveTo(bx,y+w*.22);c.quadraticCurveTo(bx+side*long*.5,y,bx+side*long,y-long*.34);c.quadraticCurveTo(bx+side*long*.5,y-w*.2,bx,y-w*.16)})}
      }
    }
    c.fillStyle=shade(c,0,foot-90,0,foot+22,[[0,haze+'00'],[.75,haze+['88','70','58'][row]],[1,haze+'00']]);c.fillRect(0,foot-90,far,112)
  })
})
// Moss in rows of hummocks, drawn the way the old painters drew waves. Each is one
// metre wide, so the floor can be moved on by whole metres and nobody sees it.
const moor=sheet('moor',wide,376,c=>{
  c.fillStyle='#3c6e62';c.fillRect(0,0,wide,376)
  for(let k=.08,row=0;k<1.5;k*=1.155,row++){
    const y=drop*k,rx=.55*meter*k,ry=60*k,near=clamp((k-.10)/.75),n=Math.ceil(wide/2/(meter*k))+1
    for(let i=-n;i<=n;i++){
      const x=wide/2+(i+row%2*.5)*meter*k,dark=noise(row*40+i)
      shape(c,mix('#2c584d','#0f1f0d',near),()=>c.ellipse(x,y+2,rx,ry*1.05,0,PI,tau))
      shape(c,mix(dark>.5?'#417465':'#3a6b5d',dark>.6?'#3a5827':dark>.3?'#334f24':'#2d4720',near),()=>c.ellipse(x,y+3*k,rx-3*k,ry*.95,0,PI,tau))
      c.strokeStyle=mix('#568a78','#668540',near);c.lineWidth=.8+3*k;c.beginPath();c.ellipse(x,y+3*k,rx*.80,ry*.74,0,PI*1.08,PI*1.92);c.stroke()
      c.strokeStyle=mix('#4a7d6c','#45642a',near);c.lineWidth=.6+2.2*k;c.beginPath();c.ellipse(x,y+3*k,rx*.52,ry*.46,0,PI*1.1,PI*1.9);c.stroke()
    }
  }
  c.fillStyle=shade(c,0,0,0,376,[[0,haze+'aa'],[.22,haze+'22'],[.5,'#04100c00'],[.74,'#04100c30'],[1,'#04100ccc']]);c.fillRect(0,0,wide,376)
})
// A red pine with its plates of bark. The top is lost in the dark.
const pineBend=[30,.0105]
const redPine=thing('redPine',300,520,c=>{
  c.translate(0,-260)
  shape(c,'#0b0b0a',()=>trunk(c,0,118,508,...pineBend,8));shape(c,'#5b3325',()=>trunk(c,0,118,508,...pineBend))
  c.save();c.beginPath();trunk(c,0,118,508,...pineBend);c.clip()
  for(let y=-10,row=0;y<520;y+=25,row++)for(let i=-5;i<=5;i++){
    const n=noise(row*9+i),x=i*28+row%2*14+winding(y,...pineBend),h=27+15*n
    shape(c,['#7a4331','#8f543b','#693a2b'][floor(n*3)],()=>{c.moveTo(x-11,y+3);c.lineTo(x+8,y-2+5*n);c.lineTo(x+12,y+h*.5);c.lineTo(x+4,y+h);c.lineTo(x-10,y+h-6)})
  }
  c.fillStyle=shade(c,-88,0,100,0,[[0,'#ffb27a30'],[.35,'#00000000'],[.62,'#04080a60'],[1,'#04080ad8']]);c.fillRect(-150,0,300,520)
  c.fillStyle=shade(c,0,0,0,520,[[0,'#04090aff'],[.16,'#04090ad8'],[.5,'#04090a38'],[1,'#04090a00']]);c.fillRect(-150,-10,300,540)
  c.restore()
  for(const [x,y,r] of [[-84,503,16],[-58,498,20],[-24,506,17],[36,506,16],[64,499,21],[92,505,14]]){shape(c,'#0b0b0a',()=>c.arc(x,y,r+4,0,tau));shape(c,pine,()=>c.arc(x,y,r,0,tau));shape(c,moss,()=>c.arc(x-4,y-6,r*.62,0,tau))}
})
const redPineDark=dimmed(redPine), sproutDark=dimmed(sprout)
// A cap no larger than a thumb, with its light around it.
function bulb(c,x,y,r){
  const g=c.createRadialGradient(x,y,0,x,y,r*2.1);g.addColorStop(0,'#e9f59ab0');g.addColorStop(.45,'#a9d86a40');g.addColorStop(1,'#a9d86a00')
  c.fillStyle=g;c.fillRect(x-r*2.1,y-r*2.1,r*4.2,r*4.2)
  shape(c,'#f7f3c0',()=>{c.moveTo(x-r*.16,y);c.lineTo(x-r*.2,y+r*.72);c.lineTo(x+r*.2,y+r*.72);c.lineTo(x+r*.16,y)})
  c.save();c.translate(x,y);shape(c,'#d5ea7c',()=>dome(c,r*.72,r*.62));c.restore();shape(c,'#fffbe0',()=>c.ellipse(x-r*.16,y-r*.36,r*.36,r*.16,-.2,0,tau))
}
// A thousand of them: on the floor, among the far trees and all the way up the pines.
const lamps=sheet('lamps',wide,376,c=>{for(let i=0;i<700;i++){const k=.10+1.25*((i+noise(i))/700)**1.7;bulb(c,noise(i*3+1)*wide,drop*k-3-9*k,3+12*k)}})
const glimmer=sheet('glimmer',far,300,c=>{for(let i=0;i<240;i++)bulb(c,20+noise(i*5+3)*(far-40),60+190*noise(i*11+1)**.7,2.4+2.6*noise(i*7))})
const redPineLit=thing('redPineLit',300,520,c=>{
  c.drawImage(redPineDark(),-150,-260);c.translate(0,-260)
  for(let i=0;i<34;i++){const y=40+452*((i+noise(i))/34);bulb(c,(noise(i*3)-.5)*92+winding(y,...pineBend),y,8+8*noise(i*7))}
})
// A peak of the screen, in moonlight and in its own.
const peak=(name,[ink,stem,back,cap,light,top,line,star])=>thing(name,340,380,c=>{
  const foot=m=>{c.moveTo(-40-m,-30);c.bezierCurveTo(-30-m,50,-50-m,120,-66-m,186);c.lineTo(66+m,186);c.bezierCurveTo(50+m,120,30+m,50,40+m,-30)}
  shape(c,ink,()=>foot(8));shape(c,stem,()=>foot(0));shape(c,back,()=>{c.moveTo(8,-30);c.bezierCurveTo(6,50,16,120,22,186);c.lineTo(66,186);c.bezierCurveTo(50,120,30,50,40,-30)})
  for(const x of [-62,-30,4,36,66]){shape(c,ink,()=>c.arc(x,184,23,0,tau));shape(c,pine,()=>c.arc(x,186,19,0,tau));shape(c,moss,()=>c.arc(x-4,180,10,0,tau))}
  shape(c,ink,()=>dome(c,164,140,-30));shape(c,ink,()=>c.ellipse(0,-6,140,30,0,0,tau));shape(c,back,()=>c.ellipse(0,-8,131,23,0,0,tau))
  c.strokeStyle=stem;c.lineWidth=4;for(let i=-10;i<=10;i++){c.beginPath();c.moveTo(i*5,-10);c.lineTo(i*12.4,-8+21*Math.sqrt(1-(i/10.6)**2));c.stroke()}
  c.save();c.beginPath();dome(c,155,130,-34);c.clip();c.fillStyle=cap;c.fillRect(-170,-190,340,200)
  shape(c,light,()=>c.ellipse(-22,-112,126,66,0,0,tau));shape(c,top,()=>c.ellipse(-48,-134,62,26,-.12,0,tau))
  // Contours, one inside the other, as on the painted mountains.
  c.strokeStyle=line;c.lineWidth=4;for(const k of [.86,.68]){c.beginPath();c.moveTo(-155*k,-34);c.bezierCurveTo(-163*k,-34-91*k,-87*k,-34-130*k,0,-34-130*k);c.bezierCurveTo(87*k,-34-130*k,163*k,-34-91*k,155*k,-34);c.stroke()}
  for(const [grow,color] of [[1.14,cap],[1,star]])for(const a of [.10,1.16,2.18])shape(c,color,()=>{const ux=cos(a)*56*grow,uy=sin(a)*44*grow,vx=-sin(a)*12*grow,vy=cos(a)*12*grow;c.moveTo(6-ux,-104-uy);c.quadraticCurveTo(6+vx,-104+vy,6+ux,-104+uy);c.quadraticCurveTo(6-vx,-104-vy,6-ux,-104-uy)})
  c.restore()
})
const dusky=peak('dusky',['#071614','#86a294','#567468','#17433f','#22605a','#34837a','#3f8f84','#b5d6c4'])
const shining=peak('shining',['#0c3f39','#f4ffe9','#a8dcc4','#2fa292','#62d2bb','#cdfbe6','#c4fbe8','#ffffff'])
const shiner=thing('shiner',220,260,c=>{
  shape(c,'#fffbe0',()=>{c.moveTo(-28,-10);c.bezierCurveTo(-14,40,-30,80,-36,118);c.lineTo(36,118);c.bezierCurveTo(30,80,14,40,28,-10)})
  shape(c,'#c4e06a',()=>dome(c,98,84,-18));shape(c,'#f2fbb4',()=>c.ellipse(-14,-66,66,36,0,0,tau));shape(c,'#ffffff',()=>c.ellipse(-26,-78,30,12,-.1,0,tau))
})
const bough=sheet('bough',420,190,c=>{
  // Needles in fans along three hanging twigs.
  for(const [x0,y0,x1,y1] of [[0,0,250,70],[0,30,330,34],[0,-20,150,130]])for(let i=0;i<9;i++){
    const u=(i+1)/9,x=x0+(x1-x0)*u,y=y0+(y1-y0)*u+26*sin(u*PI)
    c.strokeStyle=i%2?'#0d2620':'#081a17';c.lineWidth=3.4
    for(let j=0;j<11;j++){const a=-.5+j*.42;c.beginPath();c.moveTo(x,y);c.lineTo(x+cos(a)*44*(1-.3*u),y+sin(a)*34*(1-.3*u)+6);c.stroke()}
  }
})
// A fern in the corner, nothing but a shape against the light.
const fern=sheet('fern',200,220,c=>{
  c.translate(8,176);c.fillStyle='#030a08'
  for(let i=0;i<4;i++){
    const a=-.35-.36*i,long=150-16*i
    for(let j=1;j<9;j++){const u=j/9,x=cos(a)*long*u,y=sin(a)*long*u+30*u*u,r=30*(1-u*.8);shard(c,x,y,a-1.15,r,4.5);shard(c,x,y,a+1.15,r,4.5)}
  }
})
// All of it is painted while the match stands still, one picture a tick, long before
// the place opens.
const stock=[woods,moor,redPine,dusky,bough,fern,sprout,hat,redPineDark,sproutDark,shining,shiner,glimmer,redPineLit,lamps]
let shaft
const beam=c=>shaft||=shade(c,0,-30,0,330,[[0,'#cfeee034'],[.7,'#cfeee01e'],[1,'#cfeee000']])

// How long ago he came down last, and how everything on the floor jumps then.
const since=(part,frame)=>{const at=part==='king2'?[...beats,last].findLast(at=>frame>=at):null;return at==null?99:frame-at}
const jolt=(n,calm)=>calm||n>26?0:Math.exp(-n/7)*cos(n*.8)
// How far the lights have come back after the last stomp.
const dawn=(d,wait=0)=>d.part==='king2'?clamp((d.frame-last-3-wait)/18):0
function ring(d,ahead){
  const {c,part,frame,calm,x,unit,f,width}=d,caps=[],over=frame>=last,jump=jolt(since(part,frame),calm)
  if(part!=='king2')return
  rings.forEach(([r,count],i)=>{for(let j=0;j<count;j++){
    const a=(j+.5*noise(i*20+j)+(i%2)*.5)*tau/count,z=r*sin(a),X=r*cos(a),k=1/(1+z/11),u=clamp((frame-beats[i]-1-6*noise(i*30+j))/9),px=(x(f.x)+X*unit)*k
    // In front of the two they stay so low that nobody is hidden.
    if(z<0===ahead&&!(ahead&&(abs(X)<1||z>-1.7))&&u>0&&abs(px)<width/2+60)caps.push([k,px,(.30+.20*noise(i*50+j))*(ahead?.75:.9+.1*i),u,i+j,r])
  }})
  for(const [k,px,size,u,i,r] of caps.sort((a,b)=>a[0]-b[0])){
    const up=u<1?1-(1-u)**3*cos(u*9):1,s=size*unit*k,tall=s*1.24*up*(1+.16*jump*(i%2?1:-1)),wd=s*.80*(2-up),y=depth(k)+4,on=over?dawn(d,r*2):0
    c.globalAlpha=1;if(on<1)c.drawImage((over?sproutDark:sprout)(),px-wd/2,y-tall,wd,tall)
    if(on){c.globalAlpha=on;c.drawImage(shiner(),px-wd/2,y-tall,wd,tall)}
  }
  c.globalAlpha=1
}
function scene(d){
  const {c,width:w,t,part,frame,calm,mid,unit,x,f}=d,half=w/2+24,narrow=w<560,king=part==='king2',jump=jolt(since(part,frame),calm)
  const s=unit/meter,soft=1+(s-1)*.35,slide=-clamp(mid,-4,4)*unit,over=king&&frame>=last,fall=king?clamp((frame-112)/20):0
  const share=clamp(w/960,.36,1.2),big=narrow?.66:1,glowing=dawn(d),o=((slide*.10)%far+far)%far-far*1.5
  const softly=run=>{c.save();c.translate(0,187);c.scale(soft,soft);c.translate(0,-187);run();c.restore();c.globalAlpha=1}
  const along=image=>{for(let px=o;px<half/soft;px+=far)if(px+far>-half/soft)c.drawImage(image(),px,-62,far+1,340)}
  const onFloor=run=>{const m=mid%1;c.save();c.transform(s,0,-m*unit/drop,1,m*unit*187/drop,0);run();c.restore();c.globalAlpha=1}
  // They are pushed up from below and give a little under every stomp.
  const row=(image,alpha,halo)=>[2,3,1,0,4].forEach(i=>{
    const [place,size]=peaks[i],age=king?frame-beats[i]:-1,on=alpha(place)
    if(age<0||on<=0)return
    const u=clamp(age/16),up=u<1?1-(1-u)**3*cos(u*7):1,h=300*size*big*(1+.05*jump),wd=268*size*big*(1-.03*jump)*(1.12-.12*up),foot=286-11*abs(place),px=place*(108+6*abs(place))*share+slide*.05
    c.save();c.beginPath();c.rect(px-wd,-80,wd*2,foot+80);c.clip()
    if(halo){c.globalAlpha=on*.8;glow(c,px,foot-h*.62,wd*.80,'#7fe6cf66',h*.60)}
    c.globalAlpha=on;c.drawImage(image(),px-wd/2,foot-h*up,wd,h*max(1.02,up));c.restore()
  })

  onFloor(()=>c.drawImage(moor(),-wide/2,187))
  softly(()=>{
    c.fillStyle=deep;c.fillRect(-half,-110,half*2,50)
    along(woods)
    // The moon nobody sees: its light falls through the crowns until he covers it.
    for(const [px,lean,across] of [[-150,60,120],[40,40,170],[230,10,90]]){
      c.globalAlpha=(1-.8*fall)*(over?0:1)*(.8+.2*(calm?1:sin(t*.03+px)));c.fillStyle=beam(c)
      c.beginPath();c.moveTo(px*share,-30);c.lineTo((px+across*.5)*share,-30);c.lineTo((px-lean*2+across)*share,330);c.lineTo((px-lean*2-across*.4)*share,330);c.fill()
    }
    row(dusky,()=>1)
  })
  if(!over){
    c.globalAlpha=.6-.4*fall;glow(c,x((f.x+d.foe.x)/2),462,330*s,'#d6f0a488',62)
    // His shadow is there before he is.
    if(frame>112&&king){const u=clamp((frame-112)/34);c.globalAlpha=.7*u;glow(c,x(f.x),464,(120+280*u)*s,'#010403',20+44*u)}
    c.globalAlpha=1
  }
  const dark=over?.94-.42*glowing:.38*fall
  if(dark){c.globalAlpha=dark;c.fillStyle=deep;c.fillRect(-half,-100,half*2,660);c.globalAlpha=1}
  if(glowing){
    // The light runs out from under his feet to the horizon, and up into the trees.
    const u=out(glowing)
    onFloor(()=>{
      if(u<1){c.beginPath();c.ellipse(x(f.x)/s,454,60+1150*u,20+330*u,0,0,tau);c.clip()}
      c.globalAlpha=calm?.95:.88+.12*sin(t*.06);c.drawImage(lamps(),-wide/2,187)
    })
    softly(()=>{
      c.globalAlpha=dawn(d,8)*.95;along(glimmer)
      for(const [side,color,line,halo] of [[-1,'#fbf6df','#cfd9b8','#f4f7d4'],[1,'#d94a30','#f29a62','#ff8a5a']]){
        const u=out(dawn(d,10)),px=side*(narrow?288*share:min(236*share,w/2-245)),y=124-26*u,r=narrow?18:30
        c.globalAlpha=u*.8;glow(c,px,y,r*2.7,halo+'77');c.globalAlpha=u
        shape(c,color,()=>c.arc(px,y,r,0,tau));c.strokeStyle=line;c.lineWidth=3;c.beginPath();c.arc(px,y,r*.82,0,tau);c.stroke()
      }
      row(shining,place=>dawn(d,3+4*abs(place)),true)
    })
  }
  // Red pines at both sides, like the wings of a stage. They shake.
  ;(narrow?[[-.49,.52,1],[.50,.49,-1]]:[[-.395,.38,1],[.40,.41,-1],[-.505,.66,-1],[.51,.62,1]]).forEach(([place,k,way],i)=>{
    const h=depth(k)+32,wd=h*300/520,px=place*w+slide*k*.10
    c.save();c.translate(px,depth(k)+8);c.rotate(.02*jump*(i%2?1:-1));c.scale(way,1)
    const on=dawn(d,4+3*(i>1))
    if(on<1)c.drawImage((over?redPineDark:redPine)(),-wd/2,-h,wd,h)
    if(on){c.globalAlpha=on;c.drawImage(redPineLit(),-wd/2,-h,wd,h)}
    c.restore()
  })
  ring(d,false)
  // Fireflies. They have to be somewhere else when the ground shakes.
  if(!over)for(let i=0;i<14;i++){
    const run=calm?0:t,px=(noise(i*3)-.5)*w*1.05+26*sin(run*.021+i*2),y=150+270*noise(i*7)+18*sin(run*.033+i)-22*max(0,jump)*noise(i),on=(.35+.65*(.5+.5*sin(run*.055+i*1.7)))*(1-.7*fall)
    c.globalAlpha=on*.8;glow(c,px,y,13,'#dfff7acc');c.globalAlpha=on;c.fillStyle='#fbffd6';polygon(c,6,px,y,2.4,2.4);c.fill()
  }
  // The crowns above the picture.
  if(!narrow)for(const side of [-1,1]){
    c.save();c.translate(side*(w/2+16),-14);c.scale(-side*.62,.62);c.rotate((calm?0:.02*sin(t*.03+side))+.05*jump);c.globalAlpha=1;c.drawImage(bough(),0,0);c.restore()
  }
  c.globalAlpha=1
}
// In front of everything: what stands before the two, needles that the stomps shake
// down, ferns at the edge, and the last word.
function front(d){
  const {c,width:w,part,frame,calm,t,f}=d,n=since(part,frame),over=part==='king2'&&frame>=last,narrow=w<560,size=narrow?.55:1
  ring(d,true)
  if(n<26){
    c.fillStyle=over?lime:'#8a6a3c'
    for(let i=0;i<14;i++){
      const u=clamp((n+6*noise(i))/30),px=(noise(i*3+floor(frame/20))-.5)*w*.96,y=-20+560*u*(.5+.5*noise(i*5))
      c.globalAlpha=.9*(1-u);shard(c,px+14*sin(u*6+i),y,PI/2+.6*sin(u*7+i),16,1.6)
    }
  }
  c.globalAlpha=1
  for(const side of [-1,1]){
    c.save();c.translate(side*(w/2+8),556);c.scale(-side*size,size);c.rotate(calm?0:.02*sin(t*.04+side));c.drawImage(fern(),-8,-176);c.restore()
  }
  if(!over)return
  const u=(d.tick-(d.state.fx?.findLast(e=>e.skill==='king2'&&e.power===2)?.tick??0))/46
  if(u<1)d.text('쿠웅!',narrow?0:-f.face*w*.27,narrow?496:168,(narrow?84:138)*(1.3-.3*out(min(1,u*6))),{color:'#fff4d4',edge:soil,width:20,turn:-.10*f.face,alpha:min(1,(1-u)*3),room:w*.9})
}

// ---------------------------------------------------------------------- sounds
// Rubber, hollow wood, dry spores and straw. The king has the music of a court: one
// clap of the 박 opens it, drum and gong follow, and three claps end it.
const swing=(power,frames,kind='punch')=>v=>cues.swing(v,{power,kind,lead:frames/60})
const only=force=>f=>f.force===force
// The same sound at another frame for each strength.
const from=(...frames)=>f=>f.frame>=frames[f.force]
const rubber=[[1,1],[2.02,.5],[3.1,.26]], hollow=[[1],[2.71,.34,.5],[4.4,.16,.3]], glassy=[[1],[2.003,.4,.6],[3.01,.2,.4]],
  brass=[[1,1,1.2],[1.007,.8,1.1],[1.49,.35,.8],[2.02,.5,.7],[2.76,.3,.5],[3.62,.2,.35]]
// Off the floor from `hz` up to `to`, and it goes on trembling.
function boing(v,hz,to,over,{at=0,level=.30,tail=2.4}={}){
  for(const [ratio,share] of rubber)v.tone(hz*ratio,{to:to*ratio,at,over,attack:.004,length:over*tail,level:level*share,wobble:[31,140]})
  v.air(to*2,{via:to*3,to:to*2,at,q:1.1,swell:.04,length:over,level})
}
const squash=(v,k=1)=>{v.tone(420*k,{to:230*k,type:'triangle',attack:.004,length:.12,level:.30});v.air(1100*k,{to:600*k,q:1.4,length:.08,level:.45})}
const knock=(v,hz,at=0,level=.34)=>{v.air(hz*2.6,{at,q:1.6,length:.012,level:level*1.3,attack:.001});v.ring(hz,hollow,{at,to:hz*.93,attack:.0015,length:.10,level})}
const rustle=(v,n,{at=0,over=.04,level=.5,low=3400,high=7600}={})=>v.crumbs(n,{at,over,low,high,q:3,length:.02,level,early:1})
const puff=(v,level=.6,length=.22)=>{v.air(700,{to:240,type:'lowpass',length,level,attack:.012});v.air(2600,{to:1200,q:.7,length:length*.6,level:level*.35,attack:.01});v.tone(170,{to:88,length:.12,level:level*.4})}
// The hat opens with a jerk.
const flap=(v,k=1)=>{v.air(560*k,{via:1300*k,to:480*k,q:.9,swell:.03,length:.09,level:.8});v.air(2500*k,{at:.026,q:.8,length:.045,level:.4,attack:.002});v.tone(170*k,{to:104*k,at:.02,length:.08,level:.24})}
// Down on somebody with both feet, `frames` before they arrive.
const dive=frames=>v=>{swing(1,frames,'kick')(v);v.tone(1240,{to:470,over:frames/60,attack:.02,length:frames/60+.05,level:.07})}
// One note higher with every stomp.
const thrownOff=(step,k)=>(v,{root})=>{const hz=pitch(root+step);v.tone(hz*2.4,{to:hz*.8,over:.05,type:'triangle',attack:.002,length:.10,level:.26});boing(v,hz*.5,hz,.10,{at:.03,level:.30*k})}
// Six slats of wood, folded together like a fan.
const clap=(v,at=0,level=.7)=>{for(let i=0;i<6;i++)v.air(2100+260*i,{at:at+i*.0035,q:2.4,length:.03,level:level*(.6+.08*i),attack:.001});v.ring(1180,hollow,{at:at+.016,attack:.001,length:.07,level:level*.3})}
const drum=(v,hz,level=.5)=>{
  v.tone(hz*1.9,{to:hz,over:.07,attack:.002,length:.55,level});v.tone(hz*3.2,{to:hz*1.7,over:.05,type:'triangle',length:.16,level:level*.5})
  v.air(420,{to:150,type:'lowpass',length:.12,level:level*1.3,attack:.001});v.air(1900,{q:1,length:.018,level:level*.7,attack:.001})
}
const gong=(v,hz,level=.12,length=1.4)=>v.ring(hz,brass,{to:hz*1.018,over:.5,attack:.012,length,level})
const stamp=(i,step)=>(v,{root})=>{
  drum(v,[104,92,82,72,60][i],.34+.05*i)
  boing(v,[240,214,190,166,140][i],pitch(root+step),.10+.015*i,{at:.05,level:.15})
  // What shoots up around him.
  for(let j=0;j<2+i;j++)knock(v,620-60*i+90*(j%3),.10+j*.034,.10+.01*i)
}
// The hat opens with a clap of cloth, then the air sings under it.
const opening=[[2,.65,v=>{flap(v,.8);v.air(700,{via:2100,to:900,at:.05,q:1.1,swell:.04,length:.12,level:.5});for(let i=0;i<4;i++)knock(v,1150+120*(i%2),.04+i*.028,.06)},,.5],
  [12,.32,v=>{v.air(560,{via:820,to:520,q:3.4,swell:.22,hold:.12,length:.30,level:.55});v.air(1500,{via:2100,to:1400,q:2.2,swell:.26,length:.34,level:.18})},,.9]]
moves.sail=moves.glide

export const show={
  moves,shots,gone,scene,front,words:'통쿵쾅퉁퐁톡쿠웅데굴!',
  face:{frame:22,turn:.46,rise:-.02,near:.94},
  view:{king:[[1,1,.1],[18,1.06,.3],[60,1,0]],
    king2:[[1,1.04,0],[27,1,0],[38,.95,0],[50,.95,0],[63,.87,0],[76,.88,0],[90,.79,0],[104,.82,0],[108,.82,0],[119,.61,0],[142,.61,0],[147,.95,0],[150,.95,0],[160,.86,0],[173,.86,0],[188,1,0]]},
  // Whatever he does begins with a sound that nothing else has: rubber pressed flat,
  // a hat pulled down, dry shaking, a ball that starts to roll, cloth that opens.
  mark:v=>{v.tone(780,{to:260,over:.06,type:'triangle',at:.012,attack:.002,length:.13,level:.12});rustle(v,3,{at:.03,over:.06,level:.15})},
  sounds:{
    hop:[[1,.8,v=>squash(v),,.4],[6,.7,v=>boing(v,310,840,.10),only(0),.5],[6,.65,v=>boing(v,240,690,.13),only(1),.6],[6,.6,v=>boing(v,165,600,.19),only(2),.7],
      [13,1,dive(7),from(13,16,21),.5],[25,.5,v=>flap(v),from(25,28,33),.4]],
    spring:[[1,.8,thrownOff(24,.9),,.6]],
    hop2:[[1,.5,v=>squash(v,1.3),,.4],[4,.8,v=>{for(let i=0;i<3;i++)v.air(700+160*i,{via:2000+350*i,to:800+160*i,at:i*.062,q:1.8,swell:.03,length:.05,level:.5});rustle(v,6,{over:.18,level:.2,low:2200,high:4800})},,.5],[11,1,dive(7),,.5],[23,.5,v=>flap(v),,.4]],
    spring2:[[1,.8,thrownOff(31,1),,.6]],
    hop3:[[1,.5,v=>squash(v,1.6),,.4],[3,.6,v=>{v.tone(470,{via:1180,to:640,type:'triangle',swell:.12,length:.10,level:.20});v.air(900,{via:2600,to:1100,q:1.4,swell:.11,length:.09,level:.5})},,.5],[11,1,dive(7),,.5],[23,.5,v=>flap(v),,.4]],
    spring3:[[1,.8,thrownOff(36,1.1),,.7]],
    cap:[[1,.9,v=>{v.tone(230,{to:118,type:'triangle',length:.07,level:.40});v.air(900,{to:420,q:1,length:.05,level:.7,attack:.001});rustle(v,5,{at:.012,over:.05,level:.35,low:1500,high:3300})},,.4],
      [3,1,v=>{swing(2,4)(v);v.tone(190,{to:760,over:.14,type:'triangle',swell:.05,length:.14,level:.20});knock(v,410,.05,.30)},f=>f.force<2,.6],
      [4,.8,v=>{swing(2,4)(v);v.tone(150,{to:900,over:.24,type:'triangle',swell:.06,length:.22,level:.20});for(let i=0;i<4;i++){knock(v,330+70*i,.05+i*.055,.24);v.air(1100+350*i,{via:2300+350*i,to:1000,at:.03+i*.055,q:1.6,swell:.025,length:.04,level:.4})}},only(2),.8],
      [24,.5,v=>flap(v,.9),,.4]],
    spore:[[5,.8,v=>{for(let i=0;i<4;i++){rustle(v,7,{at:.04+i*.05,over:.032,level:i%2?.55:.8});v.air(2300+500*(i%2),{at:.04+i*.05,q:1.5,length:.03,level:.35,attack:.004})}},f=>f.force<2,.5],
      [17,.9,v=>puff(v),f=>f.force<2,.5],
      [4,.8,v=>{v.tone(150,{to:232,over:.16,type:'triangle',swell:.12,length:.08,level:.24});rustle(v,9,{over:.18,level:.35,low:1500,high:3600})},only(2),.5],
      [14,.9,v=>{swing(1,4)(v);v.tone(260,{to:620,over:.12,at:.05,type:'triangle',attack:.006,length:.16,level:.30});puff(v,.35,.14)},only(2),.6]],
    roll:[[1,.8,v=>{v.tone(330,{to:140,type:'triangle',attack:.004,length:.10,level:.36});v.air(1300,{to:500,q:1,length:.07,level:.5});rustle(v,4,{at:.03,over:.05,level:.25,low:1500,high:3300})},,.4],
      ...[[5,.24],[7,.31],[12,.52]].map(([n,over],force)=>[6,.42,v=>{
        // Every time he comes round he knocks on the floor, faster and faster.
        for(let i=0;i<n;i++){const u=i/n,at=over*(1.35*u-.35*u*u);knock(v,[190,236,172][i%3],at,.30+.10*u);v.air(700,{at,to:320,q:.8,length:.05,level:.45})}
        v.air(190,{type:'lowpass',swell:over*.5,hold:over*.4,length:.12,level:.30});v.crumbs(8+4*n,{over,low:900,high:2600,q:2,length:.02,level:.22,early:1})
      },only(force),.5+over])],
    bounce:[[1,.65,v=>{knock(v,250,0,.36);boing(v,112,380,.15,{at:.015,level:.32})},,.6]],
    glide:opening,sail:opening,
    fold:[[1,.8,v=>{v.air(2200,{to:900,q:1,length:.05,level:.6,attack:.002});knock(v,520,.03,.30);rustle(v,4,{at:.02,over:.04,level:.3,low:1800,high:3600})},,.4],[2,1,dive(5),,.5]],
    skip:[[1,.6,v=>{squash(v,1.5);boing(v,430,900,.07,{at:.06,level:.22})},,.5],[7,1,swing(1,6,'kick'),,.5]],
    king:[[1,.8,v=>{
        clap(v);gong(v,98,.13,1.5)
        // It is night, and the crickets do not mind.
        for(let i=0;i<14;i++)v.tone(i%2?4350:4180,{at:.34+floor(i/7)*.36+i%7*.028,attack:.004,length:.018,level:.028})
      },,1.9],[5,.6,v=>boing(v,120,560,.26,{level:.32}),,.9],[12,1,v=>{swing(2,6,'kick')(v);v.tone(1100,{to:360,over:.12,attack:.02,length:.16,level:.08})},,.6]],
    king2:[...beats.map((frame,i)=>[frame,.7,stamp(i,[24,26,29,31,36][i]),,.8]),
      // He hangs there and nothing happens. Somewhere a 소쩍새 calls.
      [115,.7,v=>{for(const [at,hz,to,length] of [[.02,980,1010,.07],[.15,1240,1110,.13]])v.tone(hz,{to,at,attack:.018,hold:length*.4,length,level:.13})},,.6],
      [136,.7,v=>{swing(2,10,'kick')(v);v.tone(1500,{to:210,over:.17,attack:.03,length:.20,level:.13});v.air(420,{via:1500,to:300,q:.8,swell:.16,length:.12,level:.7})},,.6],
      [146,.56,v=>{
        const hot=v.crush(3.4,.30,170)
        drum(v,43,.50);v.tone(74,{to:29,over:.6,length:1.1,level:.30});gong(v,82,.10,1.5)
        v.tone(250,{to:62,type:'triangle',length:.46,level:.55},hot);v.air(1500,{to:260,q:.6,length:.40,level:.9,attack:.001},hot)
        v.crumbs(22,{at:.03,over:.6,low:700,high:3400,q:2.6,length:.035,level:.9,early:1.5},hot)
      },,1.9],
      // The lights, one after the other, in the five notes of the court.
      [150,.8,(v,{root})=>{[0,2,5,7,9,12,14,17,19,21,24].forEach((step,i)=>v.ring(pitch(root+36+step),glassy,{at:i*.034+.012*noise(i),attack:.004,length:.34+.03*i,level:.085}));v.crumbs(16,{at:.1,over:.8,low:5200,high:9200,q:16,length:.08,level:.3,early:1})},,1.3],
      [174,.9,v=>{v.tone(300,{to:980,over:.10,type:'triangle',swell:.07,length:.05,level:.26});v.tone(1300,{to:300,at:.12,over:.05,type:'triangle',attack:.002,length:.11,level:.34});v.air(1200,{to:500,at:.12,q:1,length:.06,level:.8,attack:.001});for(const [i,at] of [.34,.56,.78].entries())clap(v,at,.55+.08*i)},,1]],
  },
}
