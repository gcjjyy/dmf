// Everything Mahoraga does is done by a serpent of jade: one length of its hide is
// painted once and laid along whatever way it takes, a slice at a time, with a head in
// front of it. The rest comes from the temple he guards: incense, lanterns, a drum.
import {flash} from '../arsenal.js'
import {arc,blend,clamp,fade,glow,ink,noise,out,pale,picture,polygon,puffs,smooth,tau} from '../arena-brushes.js'
import {combatPose} from '../contact.js'
import {physique} from '../physique.js'
import {cues,glass} from '../sound-effects.js'
import {pitch} from '../sound-voice.js'
import {beats,stroke} from './11-mahoraga.js'

const {abs,atan2,ceil,cos,floor,hypot,max,min,sin,PI}=Math
const night='#0a3b38', moss='#0f5a50', jade='#238b7a', mint='#4fbb98', foam='#a5ecc9'
const gold='#ffc64f', brass='#c98a32', belly='#dbe7ae', fold='#8fb07c', garnet='#d8402f', ivory='#fff3d2'

// ------------------------------------------------------------------- materials
const once=paint=>{let image;return ()=>image||=paint()}
const shape=(c,color,points)=>{c.fillStyle=color;c.beginPath();for(const [x,y] of points)c.lineTo(x,y);c.closePath();c.fill()}

// How light a colour is, to carve the same thing out of bronze.
const bronze=color=>blend('#24120f','#dba860',([1,3,5].reduce((sum,i,k)=>sum+[.3,.59,.11][k]*parseInt(color.slice(i,i+2),16),0)/255)**1.1)
// The hide, back up and head to the right. It repeats after half its width. 0 is lit, 1 is
// for whatever lies behind somebody, 2 has light breaking through between the scales, 3 is
// carved and 4 the far side of the carving.
const hideOf=(high,kind)=>picture(high*8,high,c=>{
  const tone=(color,k=.62)=>kind===1?blend('#07141f',color,k):kind===2?blend('#061a1e',color,.34):kind===3?bronze(color):kind===4?blend('#1a0d12',bronze(color),.5):color,w=high/3.2,gap=kind===2?'#ffe9a0':night,s0=kind===2?.88:1
  c.fillStyle=kind===2?'#ffd15c':ink;c.fillRect(0,0,high*8,high)
  c.fillStyle=kind===2?'#fff3bd':tone(moss);c.fillRect(0,high*.05,high*8,high*.90)
  // Three rows of scales, each over the one below and behind it.
  for(const [row,y,lit,mid] of [[2,.60,mint,'#37a489'],[1,.41,'#3fae90',jade],[0,.22,jade,'#17705f']])
    for(let i=26;i>=-1;i--){
      const x=(i+(row%2)*.5)*w,h=high*.25,top=high*y-h/2
      const scale=(dx,dy,s,color)=>{
        c.fillStyle=color;c.beginPath();c.moveTo(x+w*.62*s+dx,high*y-h/2*s+dy)
        c.quadraticCurveTo(x-w*.12*s+dx,high*y-h*.5*s+dy,x-w*.52*s+dx,high*y+h*.10*s+dy)
        c.quadraticCurveTo(x-w*.05*s+dx,high*y+h*.62*s+dy,x+w*.62*s+dx,high*y+h/2*s+dy);c.fill()
      }
      scale(0,0,1.12,tone(gap));if(kind===2)scale(0,0,1.10,gap)
      scale(0,0,s0,tone(mid));scale(w*.06,-h*.07,.74*s0,tone(lit))
      if(row===1&&i%3===0){
        shape(c,tone('#6d3f1e'),[[x-w*.42,top+h*.55],[x+w*.08,top-h*.10],[x+w*.58,top+h*.55],[x+w*.08,top+h*1.20]])
        shape(c,kind===2?gold:tone(brass),[[x-w*.30,top+h*.55],[x+w*.08,top+h*.05],[x+w*.46,top+h*.55],[x+w*.08,top+h*1.05]])
        shape(c,kind===2?pale:tone(gold),[[x-w*.30,top+h*.55],[x+w*.08,top+h*.05],[x+w*.46,top+h*.55]])
        shape(c,tone(garnet),[[x-w*.06,top+h*.55],[x+w*.08,top+h*.34],[x+w*.22,top+h*.55],[x+w*.08,top+h*.76]])
      }
    }
  // The light runs along the back, the belly is laid in plates.
  c.fillStyle=tone(foam,.5);c.fillRect(0,high*.075,high*8,high*.030)
  c.fillStyle=tone(moss);c.fillRect(0,high*.70,high*8,high*.04)
  c.fillStyle=tone(belly);c.fillRect(0,high*.73,high*8,high*.205)
  c.fillStyle=tone(fold);c.fillRect(0,high*.86,high*8,high*.075)
  for(let i=0;i<27;i++)shape(c,kind===2?'#fff3bd':tone('#5f8a5e'),[[i*w,high*.73],[i*w+w*.14,high*.73],[i*w-w*.06,high*.94],[i*w-w*.20,high*.94]])
})
const hide=once(()=>hideOf(80,0)), shade=once(()=>hideOf(80,1))
// The one in the temple is larger than the picture.
const great=once(()=>hideOf(160,1)), ember=once(()=>hideOf(160,2)), near=once(()=>hideOf(160,0)), carved=once(()=>hideOf(160,3)), relief=once(()=>hideOf(80,4))

// Lays a hide along `way`, points from the tail to the head. `wide` is how thick it is at
// a share of the way, `run` moves the pattern, `up` is -1 where y points down.
function serpent(c,skin,way,wide,{run=0,up=1,lay}={}){
  const image=skin(),h=image.height,round=image.width/2,n=way.length-1,thick=typeof wide==='function'?wide:()=>wide
  // A temple full of coils is hundreds of slices: each of them sets where it lies and
  // none of them puts anything back.
  const m=c.getTransform()
  let gone=run
  c.save()
  for(let i=0;i<n;i++){
    const [ax,ay]=way[i],[bx,by]=way[i+1],long=hypot(bx-ax,by-ay),w=thick((i+.5)/n)
    if(long<1e-4||w<=.004)continue
    const u=(bx-ax)/long,v=(by-ay)/long,k=h/w,part=lay?long+w*.03:long*1.36+w*.10,[p,q]=lay||[up*v,-up*u],x=(ax+bx)/2,y=(ay+by)/2
    c.setTransform(m.a*u+m.c*v,m.b*u+m.d*v,m.a*p+m.c*q,m.b*p+m.d*q,m.a*x+m.c*y+m.e,m.b*x+m.d*y+m.f)
    // Where it is very thin the pattern stretches, it is not long enough for that.
    c.drawImage(image,(((gone*k)%round)+round)%round,0,min(part*k,round),h,-part/2,-w/2,part,w)
    gone+=long
  }
  c.restore()
}
// Where a loop turns from the near side to the far one, it is seen from the end.
const ends=new Map()
const bulge=skin=>{
  if(!ends.has(skin))ends.set(skin,once(()=>{
    const image=skin(),h=image.height
    return picture(h*.6,h,c=>{
      c.fillStyle=ink;c.beginPath();c.ellipse(h*.3,h/2,h*.3,h/2,0,0,tau);c.fill()
      c.beginPath();c.ellipse(h*.3,h/2,h*.255,h*.455,0,0,tau);c.clip();c.drawImage(image,0,0,h*2,h,0,0,h*.6,h)
    })
  }))
  return ends.get(skin)()
}

// Its head from the side, the jaws on two pictures that turn around one hinge.
const hinge=[74,104]
const skull=once(()=>picture(300,200,c=>{
  const crest=[[40,96],[2,66],[34,66],[10,30],[52,46],[44,8],[84,34],[96,60],[78,110]]
  shape(c,ink,crest.map(([x,y])=>[x+(x-60)*.07,y+(y-66)*.09]))
  shape(c,brass,crest);shape(c,gold,[[40,96],[10,30],[52,46],[64,90]]);shape(c,gold,[[60,80],[44,8],[84,34],[86,70]])
  const outline=[[48,128],[42,84],[62,46],[104,24],[150,22],[196,42],[254,74],[270,98],[262,112],[180,118],[110,126]]
  c.lineJoin='round';c.lineWidth=13;c.strokeStyle=ink;c.beginPath();for(const [x,y] of outline)c.lineTo(x,y);c.closePath();c.stroke()
  shape(c,jade,outline)
  shape(c,mint,[[62,46],[104,24],[150,22],[196,42],[254,74],[186,72],[128,58]])
  shape(c,foam,[[104,24],[150,22],[196,42],[150,38]])
  shape(c,'#17705f',[[48,128],[42,84],[62,46],[96,82],[110,126]])
  shape(c,moss,[[96,82],[128,58],[186,72],[150,92]])
  shape(c,belly,[[110,126],[180,118],[262,112],[270,98],[190,102],[116,110]])
  // The brow hangs over the eye, which is why it looks stern and not hungry.
  shape(c,ink,[[104,80],[150,68],[172,80],[140,98],[114,96]])
  shape(c,'#ffd839',[[112,82],[148,76],[162,82],[138,93],[118,91]])
  shape(c,ink,[[134,76],[142,75],[140,93],[133,93]])
  shape(c,brass,[[92,72],[152,52],[180,72],[150,68],[104,80]])
  shape(c,gold,[[92,72],[152,52],[160,58],[104,76]])
  shape(c,ink,[[232,80],[246,80],[240,88]])
  for(const [x,y,l,w] of [[238,110,52,17],[196,114,28,11]]){
    shape(c,ink,[[x-w*.5-4,y-4],[x+w*.5+4,y-4],[x+w*.1,y+l+8]])
    shape(c,ivory,[[x-w*.5,y-2],[x+w*.5,y-2],[x+w*.05,y+l]])
    shape(c,'#d9b98a',[[x-w*.5,y-2],[x-w*.1,y-2],[x+w*.05,y+l]])
  }
}))
const chin=once(()=>picture(300,200,c=>{
  const outline=[[46,96],[74,92],[150,104],[238,100],[256,108],[232,128],[150,146],[84,142],[50,126]]
  shape(c,'#8f2230',[[84,98],[170,92],[250,72],[286,58],[262,82],[292,84],[250,94],[180,106]])
  c.lineJoin='round';c.lineWidth=13;c.strokeStyle=ink;c.beginPath();for(const [x,y] of outline)c.lineTo(x,y);c.closePath();c.stroke()
  shape(c,belly,outline);shape(c,fold,[[50,126],[84,142],[150,146],[232,128],[150,132],[80,124]])
  shape(c,jade,[[46,96],[74,92],[150,104],[238,100],[150,114],[60,112]])
  for(const [x,y,l,w] of [[226,102,34,13],[190,104,20,10]]){
    shape(c,ink,[[x-w*.5-4,y+3],[x+w*.5+4,y+3],[x+w*.2,y-l-8]]);shape(c,ivory,[[x-w*.5,y+2],[x+w*.5,y+2],[x+w*.2,y-l]])
  }
}))
// The hinge at x, y, looking along `turn`. `wide` is the thickness of the body behind it,
// `gape` how far the jaws stand open, in radians. With `part` only the upper (1) or the
// lower one (-1): whoever has been bitten is painted between them.
function maw(c,x,y,turn,wide,gape,{up=1,part=0}={}){
  const k=wide/86,[hx,hy]=hinge
  c.save()
  c.transform(k*cos(turn),k*sin(turn),up*k*sin(turn),-up*k*cos(turn),x,y)
  if(gape>.12&&!part)shape(c,'#5c1424',[[0,6],[150*cos(gape*.62),-150*sin(gape*.62)+8],[120,4],[140*cos(gape*.38),140*sin(gape*.38)+2]])
  if(part<=0){c.save();c.rotate(gape*.38);c.drawImage(chin(),-hx,-hy);c.restore()}
  if(part>=0){c.save();c.rotate(-gape*.62);c.drawImage(skull(),-hx,-hy);c.restore()}
  c.restore()
}

// Single scales that come loose and whirl away, `u` from 0 to 1 over their life.
const scale=once(()=>[[mint,jade],[jade,moss],[gold,brass]].map(([lit,dark])=>picture(40,40,c=>{
  const leaf=(s,color)=>{c.fillStyle=color;c.beginPath();c.moveTo(20,20-18*s);c.quadraticCurveTo(20+17*s,20-6*s,20+13*s,20+8*s);c.quadraticCurveTo(20,20+20*s,20-13*s,20+8*s);c.quadraticCurveTo(20-17*s,20-6*s,20,20-18*s);c.fill()}
  leaf(1,ink);leaf(.80,dark);c.save();c.beginPath();c.rect(0,0,20,40);c.clip();leaf(.80,lit);c.restore()
})))
function flakes(c,x,y,u,{count=10,size=.7,big=.11,seed=0,from=0,to=tau,fall=.5}={}){
  if(u<0||u>=1)return
  c.globalAlpha=min(1,(1-u)*2.2)
  for(let i=0;i<count;i++){
    const a=from+(to-from)*(i+.7*noise(seed+i))/count,r=size*(.4+.6*noise(seed+i*3))*out(u),s=big*(.7+.6*noise(seed+i*5))*(1-.35*u)
    const turn=noise(seed+i*7)*tau+u*(5*noise(seed+i*9)-2.5)
    c.save();c.translate(x+cos(a)*r,y+sin(a)*r-fall*u*u);c.rotate(turn)
    // They tumble, so sometimes only the edge is to be seen.
    c.scale(1,max(.25,abs(cos(u*7+i))));c.drawImage(scale()[i%4===3?2:i%2],-s/2,-s/2,s,s);c.restore()
  }
}
// A thread of incense that curls up from x, y.
function incense(c,x,y,u,{tall=.9,wide=.10,seed=0,alpha=.55,lean=0}={}){
  if(u<=0||u>=1)return
  for(const [color,w,a] of [['#7fb8a6',.055,.5],['#e9fff2',.022,1]]){
    c.globalAlpha=alpha*a*min(1,(1-u)*2,u*5);c.strokeStyle=color;c.lineWidth=w*(1+u);c.lineCap='round'
    c.beginPath()
    for(let i=0;i<=12;i++){
      const s=i/12,h=tall*out(u*1.3)*s
      c.lineTo(x+lean*s*u+sin(s*7+seed-u*5)*wide*s*(1+u),y+h+.25*u*s)
    }
    c.stroke()
  }
}
// The wind of a sweep around x, y: a blade, thick near its front end and nothing at its tail.
function gust(c,color,x,y,rx,ry,tail,front,wide){
  const n=18
  c.fillStyle=color;c.beginPath()
  for(let i=0;i<=2*n;i++){
    const s=(i<=n?i:2*n-i)/n,a=tail+(front-tail)*s,q=i<=n?1:1-wide*s*(1-max(0,(s-.78)/.22)**2)
    c.lineTo(x+cos(a)*rx*q,y+sin(a)*ry*q)
  }
  c.closePath();c.fill()
}
// Points between two shares of a curve, and a curve through some points.
const along=(n,point)=>Array.from({length:n+1},(_,i)=>point(i/n))
const bend=points=>s=>{
  const n=points.length-1,i=min(n-1,s*n|0),u=s*n-i,at=j=>points[clamp(j,0,n)],[a,b,c,d]=[at(i-1),at(i),at(i+1),at(i+2)]
  return [0,1].map(k=>.5*(2*b[k]+(c[k]-a[k])*u+(2*a[k]-5*b[k]+4*c[k]-d[k])*u*u+(3*b[k]-a[k]-3*c[k]+d[k])*u**3))
}
// Ticks since the blow of frame `at` has landed. They run on while it holds the two still.
function since(d,at){
  if(d.t<at)return -1
  const e=d.state.fx?.findLast(e=>e.skill===d.skill.id&&d.state.fighters[e.attacker]===d.f&&/hit|ko|block|just/.test(e.type))
  return e?d.tick-e.tick:d.f.touch||d.skill.part?99:d.t-at
}

// ------------------------------------------------------------------- the serpent
// Where the other one is, seen from him, and where his skin begins.
const other=({f,foe})=>[(foe.x-f.x)*f.face,(foe.lift||0)-(f.lift||0)]
const reachOf=d=>other(d)[0]-.17*physique(d.foe.id).depth

// The serpent from his sleeve: nothing at first, then all of it at once, and what it has
// bitten it does not let go before he stands in front of him.
function lunge(d){
  const {c,t,behind,at,skill,f,force,calm}=d,hit=skill.hits[0],[,far,low,high]=hit.box,came=hit.at
  if(behind||t<came-9||t>came+15)return
  let [hx,hy]=at('rightHand')
  if(t<came-3.5){
    // Its head lifts from the fist.
    const k=fade(t,came-9,came-5,came-1)
    c.globalAlpha=.8*k;maw(c,hx-.05,hy+.05,.25,.10,.25+.35*k)
    return
  }
  const floor=force===2,held=f.touch>0&&f.clean,home=smooth((t-came-(held?8:4))/9),forth=smooth((t-came+4)/4)
  const close=reachOf(d),stop=f.touch>0||t<came&&other(d)[1]<.3?clamp(close+.12,.45,far):far
  // The jaws close around him, so the hinge stays that much behind. The high one goes for
  // the head, wherever that is on him.
  const q=physique(d.foe.id),goal=[stop-.30,force?(low+high)/2+(floor?-.02:.04):clamp(.88*q.leg+.66*q.spine+.05,1.25,1.60)]
  hx=min(hx,goal[0]-.22)
  const out=forth*(1-home),long=max(.02,(goal[0]-hx)*out),ty=hy+(goal[1]-hy)*(held?1-home*.6:out)
  if(out<.04)return
  const slack=1-smooth((t-came+2)/3)+home*1.2,wave=calm?0:t*.9,fall=clamp(.55/long,.42,.96)
  const way=along(ceil(clamp(long/.075,6,28)),s=>{
    // Along the floor it first drops down and then runs flat.
    const y=floor?ty+(hy-ty)*(1-smooth(s/fall)):hy+(ty-hy)*smooth(s)+.05*sin(s*PI)
    return [hx+long*s,y+sin(s*9-wave)*(.02+.10*slack)*sin(s*PI)]
  })
  serpent(c,hide,way,s=>.115+.055*smooth(s*1.6),{run:-long})
  const [px,py]=way.at(-3),[qx,qy]=way.at(-1)
  maw(c,qx,qy,atan2(qy-py,qx-px)*.6,.165,t<came?.95*smooth((t-came+4)/3):t<came+2?.40:held?.22:.14)
  if(t>=came)flakes(c,qx+.24,qy,(since(d,came)+2)/22,{count:held?9:5,size:.6,seed:came,from:-1.2,to:1.6})
}

// The body wound around whoever stands at x, `p` turns of it from `from` on. What passes
// behind him belongs to the first of the two calls. `rx` is how wide a turn is, `climb` how
// far each one rises or, as a function, how high the serpent has come after so many. Half a
// turn is `cut` into slices, `far` is that number for the half behind.
function coils(c,behind,{x,y,rx,ry=.17,climb=.30,wide=.16,p,from=0,run=0,gape=-1,taper=.55,skins=[hide,shade],cut=8,far=cut}){
  const r=typeof rx==='function'?rx:()=>rx,high=typeof climb==='function'?climb:T=>climb*T
  const at=T=>{const q=PI+T*tau;return [x+r(T)*cos(q),y+high(T)+ry*r(T)*sin(q)]}
  const w=T=>!taper?wide:wide*(.12+.88*smooth((T-from)/taper))*(gape<0?.12+.88*smooth((p-T)/taper):1)
  const head=()=>{
    const [ax,ay]=at(p-.05),[bx,by]=at(p),left=bx<ax
    maw(c,bx,by,atan2(by-ay,bx-ax),wide*.95,gape,{up:left?-1:1})
  }
  for(let i=max(0,ceil(from*2-1));i<p*2;i++){
    const a=max(i/2,from),b=min((i+1)/2,p),back=i%2===1
    if(back!==behind||b<=a)continue
    const skin=skins[back?1:0]
    // The near half covers where the far one turns.
    if(!back)for(const T of [i/2,(i+1)/2])if(T>=from&&T<=p){const [bx,by]=at(T),size=w(T);c.save();c.translate(bx,by);c.scale(1,-1);c.drawImage(bulge(skin),-size*.3,-size/2,size*.6,size);c.restore()}
    // The slices stay upright, so the edges of the body are one line.
    const thin=taper&&wide>.25&&(a-from<taper||gape<0&&p-b<taper),n=back?far:cut,way=along(ceil((b-a)*2*(thin?max(n,wide*36):n)),s=>at(a+(b-a)*s))
    serpent(c,skin,way,s=>w(a+(b-a)*s),{run:run+(a-from)*2.4*r(a),lay:[0,-1]})
    // Where it grows thicker they make stairs, and a line along both edges hides them.
    if(thin)for(const side of [-1,1]){
      const edge=k=>([x,y],i)=>[x,y+side*k*w(a+(b-a)*i/(way.length-1))]
      shape(c,skin===ember?'#ffd15c':ink,[...way.map(edge(.52)),...way.map(edge(.43)).reverse()])
    }
  }
  if(gape>=0&&(ceil(p*2)%2===0)===behind&&p>from)head()
}

// A tail that stands for his legs, from the hip along the floor. `turn` is where it points,
// 0 to the front, PI to the back; between them it lies on the far side or, below 0, near.
// `lift` is how much of it still stands up behind him.
function sweep(d,long,turn,lag,k,{skin=hide,curl=.05,lift=0}={}){
  const {c,at,floor,t,calm}=d,[hx,hy]=at('hip')
  if(k<=0||long<=.1)return
  c.globalAlpha=min(1,k*1.6)
  serpent(c,skin,along(18,s=>{
    const u=1-s,a=turn+lag*u*u,r=long*u
    const x=hx*(1-u)+r*cos(a),y=floor+.13+(hy-floor-.08)*(1-smooth(u*2.3))+.19*r*sin(a)+curl*sin(u*8.5+(calm?0:t*.42))*smooth(u*3)
    if(!lift)return [x,y]
    return [x+(hx-.05-.70*sin(u*2.7)*long/1.6-.12*u-x)*lift,y+(hy-.10+(1.25*u*u-.60*sin(u*PI)*(1-u))*long/1.6-y)*lift]
  }),s=>(.045+.26*smooth(s*1.25)*(1-.20*s))*min(1,.35+long*.6),{run:t*.03,up:cos(turn)<0?1:-1})
}
// The way his leg points is the way the tail does.
const heading=d=>{const {hip,rightFoot}=combatPose(d.f,d.foe);return -atan2(rightFoot[2]-hip[2],rightFoot[0]-hip[0])}

// ------------------------------------------------------------------ what he sheds
// An empty skin on its feet: his own shape and colours, dry and pale, split along the
// side, nobody behind the eyes. 304 to a metre, the floor at 635, his place at 136.
const husk=once(()=>{
  const leaf='#c3d9b4',leafDark='#9dbb9a',gilt='#ecdfa9',giltDark='#cbb57c',cloth='#e0b8a2',clothDark='#c4937f',hideLit='#cdb798',hideDark='#ab9072',deep='#8faf9c'
  const pieces=[
    [hideLit,[[275,145],[300,155],[305,195],[280,222]]],
    [leafDark,[[210,360],[265,410],[288,440],[250,462],[210,455],[180,430]]],[hideLit,[[215,455],[288,440],[280,500],[272,570],[230,570],[218,500]]],[gilt,[[268,405],[290,438],[284,500],[272,470]]],
    [leaf,[[230,570],[275,570],[330,600],[330,615],[270,620],[228,615]]],
    [deep,[[96,395],[182,395],[186,450],[160,492],[108,464]]],[hideDark,[[105,465],[175,490],[150,535],[80,615],[42,600],[72,530]]],[gilt,[[104,462],[178,484],[168,512],[150,500],[92,498]]],[gilt,[[150,525],[162,530],[92,612],[78,612]]],
    [leaf,[[38,600],[78,608],[105,645],[100,662],[45,662],[24,650],[26,618]]],
    [cloth,[[78,352],[210,350],[238,362],[236,402],[190,442],[180,400],[150,390],[104,398],[80,450],[70,400]]],[clothDark,[[84,372],[150,362],[208,376],[206,388],[150,376],[82,388]]],[gilt,[[76,392],[104,384],[150,378],[186,388],[184,400],[150,390],[104,398],[80,450],[70,410]]],
    [hideLit,[[88,228],[205,240],[200,318],[95,318]]],[hideDark,[[90,250],[204,258],[203,268],[91,262]]],[hideDark,[[92,284],[202,290],[201,300],[93,296]]],
    [cloth,[[78,318],[210,314],[210,350],[78,352]]],[gilt,[[76,312],[212,308],[212,320],[76,324]]],
    [gilt,[[90,150],[110,115],[150,118],[202,135],[192,242],[140,236],[95,200]]],[giltDark,[[176,126],[196,133],[186,242],[166,240]]],[gilt,[[98,122],[104,98],[120,116],[126,100],[138,120]]],
    [leaf,[[192,140],[250,168],[282,200],[276,236],[246,244],[196,236]]],[gilt,[[206,146],[224,154],[216,240],[202,238]]],
    [leafDark,[[95,90],[98,50],[115,28],[140,18],[155,32],[160,70],[152,112],[110,114]]],[gilt,[[126,22],[138,18],[134,112],[122,112]]],[leaf,[[94,48],[104,44],[108,90],[96,92]]],
    [leaf,[[150,50],[205,62],[222,90],[240,96],[232,118],[210,136],[170,126],[152,112]]],
    [gilt,[[153,60],[158,34],[176,40],[172,26],[196,40],[185,6],[206,34],[222,52],[214,70],[186,62]]],
    [leaf,[[230,110],[265,100],[285,130],[280,160],[240,166],[222,140]]],[leafDark,[[232,146],[278,140],[280,160],[240,166]]],
  ]
  const paper=picture(360,680,c=>{
    for(const [color,points] of pieces)shape(c,color,points)
    // The old scales show through everything.
    c.globalCompositeOperation='source-atop';c.lineWidth=2.4;c.strokeStyle='#6f8f7a66'
    for(let j=0;j<37;j++)for(let i=0;i<14;i++){
      const x=i*28+(j%2)*14-8,y=j*18
      c.beginPath();c.moveTo(x-13,y-8);c.quadraticCurveTo(x-12,y+7,x,y+11);c.quadraticCurveTo(x+12,y+7,x+13,y-8);c.stroke()
      if(noise(i*7+j*3)>.80){c.fillStyle='#fbffe855';c.fill()}
    }
    c.fillStyle='#5c7f7a30';c.fillRect(0,0,112,680)
  })
  return picture(360,680,c=>{
    c.lineJoin='round';c.lineWidth=11;c.strokeStyle=ink
    for(const [,points] of pieces){c.beginPath();for(const [x,y] of points)c.lineTo(x,y);c.closePath();c.stroke()}
    c.drawImage(paper,0,0)
    shape(c,ink,[[196,80],[218,84],[216,98],[198,98]]);shape(c,ink,[[194,112],[232,106],[228,118],[206,126]])
    // Where he has gone out.
    shape(c,ink,[[128,128],[146,176],[134,214],[150,262],[132,330],[110,268],[122,218],[108,178]])
    shape(c,'#33514c',[[128,150],[136,178],[126,214],[139,262],[130,306],[119,266],[130,216],[118,178]])
  })
})
const metre=304,ground=635,middle=136
// Standing at x, `sag` from 0 to 1 is how far it has folded up. The legs give first, what is
// above sinks onto them. Returns how high it still is.
function stand(c,x,floor,sag,{alpha=1,sway=0}={}){
  if(alpha<=0)return floor
  const image=husk(),n=22,h=image.height/n,tall=h/metre
  let y=floor-(image.height-ground)/metre*(1-smooth(sag*2))
  c.globalAlpha=alpha
  for(let j=n-1;j>=0;j--){
    const u=1-j/n,fold=smooth((sag*1.5-u*.5)*1.1),high=tall*(1-.94*fold),k=(1+.30*fold)/metre
    c.save();c.translate(x+sway*u*u+.05*fold*sin(u*17),y+high);c.scale(1,-1);c.drawImage(image,0,j*h,image.width,h,-middle*k,0,image.width*k,high*1.06+.004);c.restore()
    y+=high
  }
  return y
}
const height=sag=>along(22,u=>1-.94*smooth((sag*1.5-u*.5)*1.1)).reduce((a,b)=>a+b)/23
const folded=age=>smooth((age-16)/46)
// Torn in two when he rises out of it.
const halves=once(()=>[-1,1].map(side=>picture(360,680,c=>{
  c.beginPath();c.moveTo(side<0?0:360,0)
  for(let i=0;i<=17;i++)c.lineTo(128+(i%2?13:-13)*(1+.5*noise(i)),i*40)
  c.lineTo(side<0?0:360,680);c.closePath();c.clip();c.drawImage(husk(),0,0)
})))
function tear(c,x,floor,u){
  if(u<0||u>=1)return
  for(const [i,side] of [-1,1].entries()){
    c.save();c.globalAlpha=min(1,(1-u)*1.8)
    c.translate(x+side*(.04+.60*out(u)),floor+.22*sin(min(1,u*1.6)*PI));c.rotate(-side*1.30*smooth(u*1.15));c.scale(1/metre,-1/metre)
    c.drawImage(halves()[i],-middle,-ground);c.restore()
  }
}
const dusty=['#7b8790','#d5dbce']

// ----------------------------------------------------------------------- fangs
const tusk=once(()=>picture(90,240,c=>{
  const all=[[16,24],[74,24],[78,96],[66,168],[40,232],[44,164],[30,96]]
  c.lineJoin='round';c.lineWidth=12;c.strokeStyle=ink;c.beginPath();for(const [x,y] of all)c.lineTo(x,y);c.closePath();c.stroke()
  shape(c,ivory,all);shape(c,'#d3b184',[[16,24],[40,24],[52,96],[54,166],[40,232],[44,164],[30,96]]);shape(c,'#ffffff',[[60,34],[72,34],[74,94],[66,140]])
  shape(c,ink,[[4,6],[86,6],[86,42],[4,42]]);shape(c,brass,[[9,11],[81,11],[81,37],[9,37]]);shape(c,gold,[[9,11],[81,11],[81,23],[9,23]])
  shape(c,garnet,[[45,14],[56,24],[45,34],[34,24]])
}))
// One fang with its root at x, y and its point along `turn`.
function fang(c,x,y,turn,long,alpha=1){
  if(alpha<=0)return
  const image=tusk(),w=long*image.width/image.height
  c.save();c.globalAlpha=alpha;c.translate(x,y);c.rotate(turn+PI/2);c.scale(1,-1);c.drawImage(image,-w/2,-long*.08,w,long);c.restore()
}
// Somebody hits the boards at x: dust, scales and a ring that runs out over the floor.
function crash(d,x,ticks,power=1){
  const {c,floor,behind}=d,u=(ticks+3)/34
  if(ticks<0||u>=1)return
  if(behind){
    for(const [r,color,w] of [[1.25,gold,.07],[.95,foam,.05]]){const s=r*power*(.3+.7*out(u*1.2));c.globalAlpha=1-u;arc(c,color,x,floor+.03,s,s*.17,w*(1-u))}
    for(const side of [-1,1])puffs(c,dusty,x+side*(.25+.75*power*out(u)),floor+.07,u*.9,{count:5,size:.17*power,spread:.30,seed:4+side,rise:.22})
    return
  }
  flakes(c,x,floor+.10,u,{count:14,size:1.15*power,big:.13,seed:21,from:.25,to:PI-.25,fall:.9})
}

// ----------------------------------------------------------------------- moves
const moves={
  coil(d){
    // Two ends of the serpent run out of his sleeves and meet where he can take hold.
    const {c,t,behind,skill}=d,{from,to,reach}=skill.grab,k=smooth((t-from+4)/4)*(1-smooth((t-to-1)/6))
    if(k<=0)return
    const far=.80+reach,x=.18+far*.44,rx=far*.44*(t<from?.75+.25*k:1)
    c.globalAlpha=min(1,k*1.5)*(t<from?.75:1)
    const way=s=>{const a=behind?PI-PI*s:PI+PI*s;return [x+rx*cos(a),1.22+.10*rx*2*sin(a)+.04*sin(s*PI)]}
    serpent(c,behind?shade:hide,along(14,s=>way(s*k)),s=>.07+.09*sin(PI*min(1,s*1.1)),{run:t*.05})
    if(!behind&&k>.3){const [ax,ay]=way(k-.06),[bx,by]=way(k);maw(c,bx,by,atan2(by-ay,bx-ax),.13,t<to?.8*(1-smooth((t-from)/3))+.1:.1)}
  },
  coil2(d){
    const {c,t,behind,skill,force,foe}=d,hits=skill.hits,slam=hits.at(-1).at,squeezes=hits.slice(0,-1).map(hit=>hit.at),[x,y]=other(d)
    crash(d,x,since(d,slam),[.85,1,1.2][force])
    heft(d,slam)
    const open=slam-13,loose=smooth((t-open)/7)
    if(loose>=1)return
    // One more turn with every squeeze, and every squeeze closer than the last.
    let p=.45+1.10*smooth(t/7),tight=1
    for(const at of squeezes){p+=[0,.95,.68][force]*smooth((t-at+4)/5);tight-=.10*smooth((t-at+1)/2)-.04*smooth((t-at-3)/4)}
    // Up to the shoulders of whoever stands in it and no further.
    const q=physique(foe.id),top=.94*(.87*q.leg+.62*q.spine)-.12,rx=.68*tight+.35*loose,mid=x*.52,all=[1.55,2.5,3.6][force]
    c.globalAlpha=1-loose
    coils(c,behind,{x:mid,y:.36+y*.4,rx:T=>rx*(1-.05*T),climb:(top-.36)/all,wide:.165,p,from:p*.9*loose,run:t*.04,gape:.25+.5*max(0,...squeezes.map(at=>fade(t,at-3,at,at+4)))})
    if(!behind){
      for(const [i,at] of squeezes.entries())flakes(c,mid,.80+.10*i,(t-at+2)/18,{count:8,size:.95,seed:i*13,fall:.35})
      flakes(c,mid,.95,(t-open)/18,{count:12,size:1.1,seed:77,fall:.6})
    }
  },
  reach:lunge,
  shed(d){
    const {c,t,behind,skill,state,f,floor,force}=d,[from,to]=skill.vanish
    if(force===1){
      // He stays inside until it bursts.
      if(behind){if(t>=from-1&&t<to)stand(c,0,floor,0,{sway:.05*sin(t*1.1)*smooth((t-from)/10)});tear(c,0,floor,(t-to)/20);return}
      flakes(c,0,1.1,(t-to+1)/24,{count:16,size:1.3,seed:5,fall:.8})
      for(let i=0;i<3;i++)incense(c,-.3+.3*i,floor+.1,(t-to+2-i*2)/26,{seed:i*2,tall:1.1})
      return
    }
    // Where he gets up again scales fly and a little smoke stays.
    if(t>=to-1){
      if(behind)for(let i=0;i<2;i++)incense(c,-.22+.44*i,floor+.08,(t-to+1-i*2)/22,{seed:i*3,tall:.9,wide:.14})
      else flakes(c,0,floor+.35,(t-to+1)/20,{count:10,size:.95,seed:15+force,from:-.3,to:PI+.3,fall:.7})
    }
    // The serpent glides out of the feet of the skin, low, the way he is going, and rears
    // up where he will stand.
    const left=state.shots.find(e=>state.fighters[e.seat]===f&&e.skill==='shed'),k=fade(t,from,from+3,to+2)
    if(behind||!left||k<=0)return
    // Once past the other one he has turned around, the serpent has not.
    const gone=(left.x-f.x)*f.face,way=-Math.sign(gone)||1,long=min(1.35,abs(gone)),rear=.42*smooth((t-to+5)/6)
    if(long<.12)return
    c.globalAlpha=min(1,k*1.5)
    serpent(c,hide,along(ceil(6+long*9),s=>[way*(.10-long*(1-s)),floor+.11+.055*sin(s*8-t*.8)*(1-s*.6)+rear*smooth((s-.55)/.45)]),s=>.03+.15*smooth(s*1.5),{run:-t*.08,up:way})
    maw(c,way*.10,floor+.115+rear,way>0?.8*rear:PI-.8*rear,.15,.12,{up:way})
  },
  crawl(d){
    const {c,t,behind,skill,floor}=d,[from,to]=skill.travel[0],k=fade(t,2,8,to+7)
    if(behind)return
    sweep(d,1.95*min(1,k*1.5)*(1-smooth((t-to)/6)),PI,0,k)
    // Dust off the boards where he slides.
    for(let i=0;i<4;i++){
      const u=(t-from-3-i*8)/18
      if(t-u*18<to)puffs(c,dusty,-.75-.30*u,floor+.05,u,{count:4,size:.10,spread:.22,seed:i*9})
    }
  },
  crawl2(d){
    const {c,t,behind,at,skill,f}=d,{at:came}=skill.hits[0]
    if(behind){sweep(d,1.9*(1-smooth(t/9)),PI,0,1-smooth((t-2)/7));return}
    // His arm is its neck, his fist its head.
    const k=smooth((t-came+6)/4)*(1-smooth((t-came-7)/7))
    if(k<=0)return
    const [hx,hy]=at('rightHand'),[sx,sy]=at('chest'),turn=.42
    c.globalAlpha=min(1,k*1.5)*(t<came-1?.8:1)
    const x=hx-.20,y=hy-.04
    serpent(c,hide,along(9,s=>[sx+.05+(x-sx-.05)*s,sy-.10+(y-sy+.10)*s-.14*sin(s*PI)*(1-.3*s)]),s=>.12+.13*smooth(s*1.4))
    maw(c,x,y,turn,.235,t<came?.95:t<came+2?.42:.24)
    if(t>=came)flakes(c,x+.35,y+.12,(since(d,came)+2)/24,{count:f.touch?12:6,size:.75,seed:3,from:-.7,to:2.2})
  },
  crawl3(d){whirl(d,1.45,{long:1.8})},
  // It rises behind him and draws back, like his arm does, before it comes around.
  tailwhip(d){const {t}=d;whirl(d,1.95,{long:1.6*smooth((t-1)/9),lift:1-smooth((t-12)/7)})},
  skybite(d){
    const {c,t,behind,at,skill,force,floor}=d,{from,to}=skill.grab,k=smooth((t-from+5)/4)*(1-smooth((t-to-1)/6))
    if(k<=0)return
    const [rx,ry]=at('rightHand'),[lx,ly]=at('leftHand'),big=.30+.04*force,turn=[.38,.80,.85][force]
    // The picture ends three metres above the floor.
    const x=(rx+lx)/2-.14,y=min((ry+ly)/2-.10,floor+2.12),gape=t<from+1?1.15*smooth((t-from+5)/4):.95*(1-smooth((t-from-1)/2))+.20
    c.globalAlpha=min(1,k*1.4)*(t<from?.8:1)
    if(behind){
      // Up from the floor behind him and over his shoulder.
      const way=bend([[-1.25,floor+.07],[-.75,floor+.10],[-.46,floor+.55],[-.34,floor+1.15],[(x-.34)/2,(y+floor+1.15)/2+.10],[x,y]])
      serpent(c,shade,along(20,s=>way(s*(.55+.45*k))),s=>big*smooth(s*1.7+.08),{run:-t*.05})
      return
    }
    maw(c,x,y,turn,big,gape)
    flakes(c,x+cos(turn)*big*2,y+sin(turn)*big*2,(t-from-2)/12,{count:8,size:.7,seed:force*5})
  },
  skybite2(d){
    const {c,t,behind,skill,force,floor}=d,slam=skill.hits.at(-1).at,[x,y]=other(d),k=1-smooth((t-slam-3)/7)
    crash(d,x,since(d,slam),[.9,1,1.2][force])
    if(k<=0)return
    // It has him across the middle, one jaw on either side, and goes down with him.
    const big=.30+.04*force,q=physique(d.foe.id),[cx,cy]=d.at('chest'),down=smooth((t-9)/6)
    const bx=x-.05,by=y+(.92-.50*down)*q.leg,turn=.72-1.30*down,hx=bx-cos(turn)*big*1.55,hy=by-sin(turn)*big*1.55
    c.globalAlpha=k
    if(behind){
      const way=bend([[-1.25,floor+.07],[-.75,floor+.10],[-.48,floor+.55],[-.36,floor+1.15],[min(cx,.05)-.10,max(hy,cy)+.12],[hx,hy]])
      serpent(c,shade,along(20,way),s=>big*smooth(s*1.7+.08),{run:t*.03})
      maw(c,hx,hy,turn,big,.62,{part:-1})
    }else{
      maw(c,hx,hy,turn,big,.62,{part:1})
      flakes(c,bx,by,(t-1)/14,{count:8,size:.8,seed:31})
    }
  },
  fang(d){
    const {c,t,behind,at,skill}=d,{at:came,to}=skill.hits[0]
    const k=t<came?.75*smooth((t-came+8)/5):1-smooth((t-to-3)/6)
    if(k<=0)return
    const [x,y]=at(behind?'leftHand':'rightHand'),turn=t<came-1?-.55-.5*smooth((t-came+8)/7):-1.05-.30*smooth((t-came)/4)
    // The way they came down.
    if(t>=came-1&&t<to+5){
      const s=1-smooth((t-to)/5)
      c.globalAlpha=.8*s
      for(const [color,r,w] of [[behind?jade:mint,1,.30],[ivory,.94,.09]])gust(c,color,x-.62,y-.36,.80*r,1.0*r,1.75,.36,w*s)
    }
    if(behind)return
    fang(c,x-.17,y+.12,turn+.06,.44,k);fang(c,x+.05,y+.04,turn,.52,k)
    if(t>=came)flakes(c,x+.1,y-.25,(since(d,came)+2)/20,{count:7,size:.6,seed:9,from:-.8,to:1.2})
  },
  thousand(d){
    for(const paint of hall.slice(0,d.state.flash?(flash-d.state.flash[1])/2:hall.length))paint()
    // Both sleeves at once.
    const {c,t,behind,at}=d,k=smooth((t-1)/3)*(1-smooth((t-12)/8))
    if(k<=0)return
    const [hx,hy]=at(behind?'leftHand':'rightHand'),long=.56*k,lift=behind?.05:-.03
    c.globalAlpha=min(1,k*1.5)
    const way=along(9,s=>[hx-.25+(long+.25)*s-.30,hy+lift+.05*sin(s*7-t*.7)*(1-s)])
    serpent(c,behind?shade:hide,way,s=>.10+.07*s,{run:-long});maw(c,...way.at(-1),0,.165,t<9?.8:.2)
  },
  thousand2(d){
    // One stroke of the drum, one more loop of the serpent, and none of them as wide as the last.
    const {c,t,behind,skill}=d,strokes=skill.hits.slice(0,-1).map(hit=>hit.at),last=skill.hits.at(-1).at,[x,y]=other(d),gone=t<last?0:since(d,last)
    if(t>=last){
      if(behind)crash(d,x,t-156,1)
      else{flakes(c,x,y+.9,(gone+1)/46,{count:22,size:2.3,big:.18,seed:8,fall:.8});flakes(c,x,y+.9,(gone-3)/50,{count:12,size:1.5,big:.13,seed:88,fall:.5})}
      if(gone>5)return
    }
    let p=1.2*smooth((t-3)/12),tight=1
    for(const at of strokes){p+=.42*smooth((t-at+4)/5);tight-=.03*smooth((t-at+1)/2)}
    const all=smooth((t-last+5)/5),pulse=max(0,...strokes.map(at=>fade(t,at-2,at,at+7))),q=physique(d.foe.id),top=.92*(.87*q.leg+.62*q.spine)
    // Two turns lie on the floor and lift him, the others hold him up to the shoulders.
    const low=.17+.21*y,held=(y+top-.10-2*low)/3
    c.globalAlpha=smooth((t-4)/4)*(1-clamp((gone-1)/4))
    coils(c,behind,{x,y:.10,rx:T=>(T<2?.80-.10*T:.60-.03*(T-2))*(tight-.06*pulse)*(1-.30*all),ry:.20,climb:T=>T<2?low*T:2*low+held*(T-2),wide:.21+.02*all,p,run:t*.02,taper:.8,cut:6})
    if(!behind)for(const [i,at] of strokes.entries())if(t>=at&&t<at+12)flakes(c,x,y+.5+.1*(i%5),(t-at+1)/13,{count:5,size:.8,seed:i*17,fall:.3})
  },
}
// The wind of a body that goes over his shoulder, `slam` is when it lands. He turns on the
// way, so the sweep follows the place where the other one is.
function heft(d,slam){
  const {c,t,behind}=d,k=fade(t,slam-9,slam-5,slam+4)
  if(!behind||k<=0)return
  const [x,y]=other(d),a=atan2(y+.75-1.15,x),turned=t>=slam-4,back=.25+.85*smooth((t-slam+9)/6)
  c.globalAlpha=.85*k
  for(const [color,r,w] of [[jade,1.32,.24],[mint,1.32,.12],[ivory,1.20,.05]])gust(c,color,0,1.15,r*.92,r,turned?a+back:a-back,a,w*k)
}
// He turns on his hands or on one leg, and the tail comes around with him: behind him on
// its way there, in front of him on its way back. Before that it is `long`, and a guard
// stops it.
function whirl(d,whole,{long=whole,lift=0}={}){
  const {c,t,f,behind,skill,floor}=d,{at:came,to}=skill.hits[0],there=t<came,far=f.touch>0&&!f.clean?clamp(reachOf(d)+.14,.6,whole):whole
  if(t>to+12)return
  if(there===behind){
    // It lies behind him until his leg has gone past, and is gone before he is up again.
    const way=heading(d),k=1-smooth((t-to-8)/4),size=there?long+(far-long)*smooth((t-came+7)/7):far*(1-.85*smooth((t-to-2)/10))
    sweep(d,size,there&&way<0?PI:way,t<=to?.55*(1-smooth((t-came+2)/3)):.30,k,{curl:.02,lift,skin:there?shade:hide})
  }
  // The wind it leaves on the boards.
  if(behind&&t>=came-4&&t<to+8){
    const s=1-smooth((t-to)/8)
    c.globalAlpha=.75*s
    for(const [color,r,w] of [[mint,1.02,.16],[foam,.97,.05]])gust(c,color,0,floor+.10,far*r,far*r*.20,PI*.9*smooth((t-came+4)/4),0,w*s)
  }
  if(!behind&&t>=came)flakes(c,min(far*.8,max(.5,reachOf(d)+.1)),floor+.10,(since(d,came)+2)/22,{count:8,size:.7,seed:12,from:.1,to:2.4})
}
const shots={
  // The skin he leaves behind stands for a moment, folds up and is gone.
  shed({c,age,floor,behind,calm}){
    if(!behind)return
    const sag=folded(age),alpha=.94*(1-smooth((age-78)/18))
    const top=stand(c,0,floor,sag,{alpha,sway:calm?0:.05*sin(age*.16)*(1-sag)})
    for(let i=0;i<4;i++)flakes(c,(noise(i*5)-.5)*.5,max(floor+.15,(top??0)-.1),(age-14-i*11)/30,{count:5,size:.55,big:.10,seed:i*31,fall:.9})
  },
}

// Kicked at the feet it goes to pieces, dry and light: legs, hips, body and head, each
// with its own turn, away from whoever did it. One that was left alone has faded before.
const scraps=[[0,400,190,280,.6,.3],[190,400,170,280,1.1,.5],[60,300,190,115,1.4,.9],[80,118,210,196,1.9,1.3],[88,0,150,136,2.7,1.7]]
const gone={
  shed({c,e,foe,t,broken,behind,floor}){
    const u=t/28
    if(!broken||!behind||u>=1)return
    const left=height(folded(e.age)),away=(Math.sign(e.x-foe.x)||1)*e.dir,s=t/60
    for(const [i,[x,y,w,h,go,up]] of scraps.entries()){
      c.save();c.globalAlpha=.94*(1-smooth((u-.45)/.55))
      c.translate((x+w/2-middle)/metre+away*go*s*1.4,max(floor+.07,floor+(ground-y-h/2)/metre*left+up*s-6*s*s))
      c.rotate(-away*(1.2+.9*noise(i*13))*go*s*2.2);c.scale(1,-1)
      c.drawImage(husk(),x,y,w,h,-w/2/metre,-h/2/metre*left,w/metre,h/metre*left);c.restore()
    }
    c.globalAlpha=1
    for(const [i,high] of [.5,1.0,1.5].entries())flakes(c,away*.1*i,floor+high*left,(t+1)/(24+i*3),{count:7,size:.9,big:.12,seed:e.n*7+i*19,fall:.8})
  },
}

// ----------------------------------------------------------------------- scene
// A hall that opens to the night: gates one behind the other, hundreds of lanterns, a drum
// as big as a house. What looks like carving on the pillars begins to move with the first
// stroke. Depth `s` is 1 where the two stand and 0 at the horizon.
const lamp='#ffb13d'

// The sky goes on for 110 above the picture, which moves down for somebody high up.
const heaven=once(()=>picture(1500,448,c=>{
  c.translate(0,88)
  const g=c.createLinearGradient(0,0,0,300)
  g.addColorStop(0,'#070a20');g.addColorStop(.5,'#13244a');g.addColorStop(.85,'#3a4a63');g.addColorStop(1,'#8a5a45')
  c.fillStyle=g;c.fillRect(0,-88,1500,448)
  c.fillStyle='#dfe8ff'
  for(let i=0;i<130;i++){const r=.8+1.6*noise(i*5);c.globalAlpha=.3+.6*noise(i*7);c.fillRect(noise(i)*1500,i<90?noise(i*3)*190:-88*noise(i*3),r,r)}
  c.globalAlpha=1
  glow(c,1090,86,150,'#ffe9b066');c.fillStyle='#f6e7bd';polygon(c,28,1090,86,46,46);c.fill();c.fillStyle='#e2cd97';polygon(c,14,1078,76,15,13);c.fill();polygon(c,14,1106,102,10,9);c.fill()
  // Clouds as on a painted screen: lumps with a bright rim, laid in rows.
  const cloud=(x,y,k,body,rim)=>{for(const [color,grow] of [[rim,5],[body,0]]){c.fillStyle=color;for(const [dx,dy,r] of [[-92,8,22],[-58,-6,30],[-14,-16,38],[34,-8,32],[74,4,24],[0,14,30]]){c.beginPath();c.ellipse(x+dx*k,y+dy*k,(r+grow)*k*1.15,(r+grow)*k*.72,0,0,tau);c.fill()}c.fillRect(x-128*k,y+14*k-grow*.3,250*k,14*k+grow*.6)}}
  for(const [x,y,k] of [[150,120,1],[480,74,.7],[760,150,.9],[1010,150,1.1],[1330,112,.95]])cloud(x,y,k,'#22365c','#4f6b92')
  for(const [base,rise,color,seed] of [[262,86,'#1c3350',3],[284,62,'#13273f',17],[304,40,'#0c1a2d',29]]){
    c.fillStyle=color;c.beginPath();c.moveTo(0,360)
    for(let x=0;x<=1500;x+=30)c.lineTo(x,base-rise*(.45*noise(seed+(x/210|0))+.35*abs(sin(x*.006+seed))+.2*noise(seed+x)))
    c.lineTo(1500,360);c.fill()
  }
  // A pagoda on the ridge.
  c.fillStyle='#0c1a2d'
  for(let i=0;i<4;i++){const w=74-14*i,y=238-26*i;shape(c,'#0c1a2d',[[330-w/2,y],[330+w/2,y],[330+w*.36,y-9],[330-w*.36,y-9]]);c.fillRect(330-w*.24,y-26,w*.48,20)}
  c.fillRect(328,112,4,34)
}))
// The floor, seen from where the camera is: boards that run to the horizon, and a lotus in
// the middle of it for the two to stand on.
const boards=once(()=>picture(1500,360,c=>{
  const g=c.createLinearGradient(0,0,0,353);g.addColorStop(0,'#2a1119');g.addColorStop(.35,'#4a1e1c');g.addColorStop(1,'#7a3a24')
  c.fillStyle=g;c.fillRect(0,0,1500,360)
  for(let i=-24;i<24;i++){
    c.fillStyle=noise(i*3)>.5?'#ffb56a':'#120509';c.globalAlpha=.05+.09*noise(i*7)
    c.beginPath();c.moveTo(750+i*4,0);c.lineTo(750+(i+1)*4,0);c.lineTo(750+(i+1)*88,360);c.lineTo(750+i*88,360);c.fill()
    c.globalAlpha=.55;c.strokeStyle='#1d0a10';c.lineWidth=2;c.beginPath();c.moveTo(750+i*4,0);c.lineTo(750+i*88,360);c.stroke()
  }
  c.globalAlpha=1
}))
const lotus=once(()=>picture(760,760,c=>{
  c.translate(380,380)
  const petal=(r,w,a,color)=>{c.save();c.rotate(a);c.fillStyle=color;c.beginPath();c.moveTo(0,-r*.42);c.quadraticCurveTo(w,-r*.72,0,-r);c.quadraticCurveTo(-w,-r*.72,0,-r*.42);c.fill();c.restore()}
  const ring=(r,color,w)=>{c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.arc(0,0,r,0,tau);c.stroke()}
  c.globalAlpha=.9;ring(364,'#c98a32',9);ring(346,'#1f6b5c',14);ring(330,'#c98a32',4)
  for(let i=0;i<16;i++){petal(322,84,i*tau/16,'#7e2a28');petal(306,58,i*tau/16,'#b4483a');petal(280,26,i*tau/16,'#e08a5a')}
  for(let i=0;i<8;i++){petal(214,86,(i+.5)*tau/8,'#17564c');petal(196,56,(i+.5)*tau/8,'#2f8a74')}
  c.fillStyle='#c98a32';c.beginPath();c.arc(0,0,74,0,tau);c.fill();c.fillStyle='#6d2a22';c.beginPath();c.arc(0,0,62,0,tau);c.fill()
  for(let i=0;i<8;i++){c.fillStyle=gold;c.beginPath();c.arc(cos(i*tau/8)*38,sin(i*tau/8)*38,8,0,tau);c.fill()}
}))
const post=once(()=>picture(120,760,c=>{
  for(const [i,color] of ['#4d1419','#7d2723','#a63b2c','#8a2d26','#561820'].entries()){c.fillStyle=color;c.fillRect(8+i*20.8,0,21.4,760)}
  c.fillStyle=ink;c.fillRect(4,0,5,760);c.fillRect(111,0,5,760)
  // Painted bands at the head and a stone at the foot.
  const band=(y,h,color)=>{c.fillStyle=color;c.fillRect(8,y,104,h)}
  band(0,150,'#1a5b4f');band(18,8,gold);band(30,26,'#28508a');band(60,6,ivory);band(70,34,'#b3402f');band(108,6,gold);band(118,22,'#2f8a74');band(144,8,ink)
  for(let i=0;i<5;i++){c.fillStyle=ivory;polygon(c,8,22+i*19,43,6,6);c.fill();c.fillStyle=gold;polygon(c,4,22+i*19,87,8,12);c.fill()}
  c.fillStyle='#00000040';c.fillRect(8,0,22,760);c.fillRect(92,0,20,760)
  shape(c,ink,[[0,722],[120,722],[120,760],[0,760]]);shape(c,'#6c6672',[[5,727],[115,727],[118,758],[2,758]]);shape(c,'#8d8796',[[5,727],[115,727],[115,738],[5,738]])
}))
const beam=once(()=>picture(1200,110,c=>{
  c.fillStyle=ink;c.fillRect(0,0,1200,110);c.fillStyle='#1f6b5c';c.fillRect(0,6,1200,98)
  c.fillStyle='#134a40';c.fillRect(0,78,1200,26);c.fillStyle=gold;c.fillRect(0,16,1200,5);c.fillRect(0,72,1200,5)
  for(let i=0;i<10;i++){
    const x=60+i*120
    for(const [r,color] of [[34,'#b3402f'],[26,'#e08a5a'],[18,ivory],[10,'#28508a']]){c.fillStyle=color;c.beginPath();c.ellipse(x,47,r,r*.72,0,0,tau);c.fill()}
    for(const dx of [-60,60])shape(c,'#28508a',[[x+dx-20,47],[x+dx,30],[x+dx+20,47],[x+dx,64]])
  }
}))
// The skin of the drum carries a coil, what else.
const drum=once(()=>picture(520,560,c=>{
  const disc=(r,color,sides=44)=>{c.fillStyle=color;polygon(c,sides,260,262,r,r);c.fill()}
  shape(c,ink,[[70,560],[118,330],[176,330],[150,560]]);shape(c,ink,[[450,560],[402,330],[344,330],[370,560]])
  shape(c,'#6d2a22',[[80,560],[124,336],[168,336],[142,560]]);shape(c,'#6d2a22',[[440,560],[396,336],[352,336],[378,560]])
  c.fillStyle=ink;c.fillRect(60,500,400,34);c.fillStyle='#1a5b4f';c.fillRect(66,506,388,22)
  disc(258,ink);disc(250,'#7d2723');disc(238,'#a63b2c');disc(214,ink);disc(208,'#8d5a3a');disc(196,'#a87347')
  for(let i=0;i<28;i++){const a=i*tau/28;c.fillStyle=ink;polygon(c,10,260+cos(a)*226,262+sin(a)*226,11,11);c.fill();c.fillStyle=gold;polygon(c,10,260+cos(a)*226,262+sin(a)*226,8,8);c.fill();c.fillStyle=pale;polygon(c,6,258+cos(a)*226,259+sin(a)*226,3,3);c.fill()}
  c.strokeStyle='#8d5a3a';c.lineWidth=7;c.beginPath();c.arc(260,262,176,0,tau);c.stroke()
  // The coil: three turns that end in a head.
  const turn=T=>{const r=146-34*T;return [260+cos(T*tau-.6)*r,262+sin(T*tau-.6)*r]}
  for(const [w,color] of [[34,'#3c1d20'],[24,'#1c5a50']]){c.lineCap='round';c.lineWidth=w;c.strokeStyle=color;c.beginPath();for(let i=0;i<=110;i++)c.lineTo(...turn(i/110*3.1));c.stroke()}
  c.fillStyle='#c98a32';for(let i=0;i<34;i++){const [x,y]=turn(.1+i/34*2.8);polygon(c,4,x,y,6,6);c.fill()}
  const [hx,hy]=turn(3.1);c.fillStyle='#3c1d20';polygon(c,5,hx,hy,34,27,.4);c.fill();c.fillStyle='#1c5a50';polygon(c,5,hx,hy,26,20,.4);c.fill();c.fillStyle=gold;polygon(c,4,hx+4,hy-2,7,5);c.fill()
}))
// A string of lanterns, 26 of them, 62 apart. They hang from the upper edge.
const garland=once(()=>picture(1612*1.3,130*1.3,c=>{
  c.scale(1.3,1.3)
  c.strokeStyle='#2a141b';c.lineWidth=3;c.beginPath();c.moveTo(0,3);c.lineTo(1612,3);c.stroke()
  const kinds=[['#ffb13d','#ffe08a','#e07a2c'],['#f2643c','#ffb27a','#b93a2a'],['#ffc65c','#fff0b0','#e59a34'],['#58c49c','#c6f5d2','#2f8a74'],['#ffb13d','#ffe08a','#e07a2c']]
  for(let i=0;i<26;i++){
    const x=31+i*62,y=52+(i%2?12:0)+5*noise(i),[body,light,deep]=kinds[i*7%5]
    glow(c,x,y,54,body+'77')
    c.strokeStyle='#2a141b';c.lineWidth=2;c.beginPath();c.moveTo(x,3);c.lineTo(x,y-26);c.stroke()
    // Petals of paper around the light.
    c.fillStyle=ink;polygon(c,10,x,y,24,22,.3);c.fill();c.fillStyle=deep;polygon(c,10,x,y,21.5,19.5,.3);c.fill()
    for(const dx of [-12,0,12]){c.fillStyle=dx?body:light;c.beginPath();c.moveTo(x+dx*.5,y-19);c.quadraticCurveTo(x+dx*1.25-8,y,x+dx*.5,y+19);c.quadraticCurveTo(x+dx*1.25+8,y,x+dx*.5,y-19);c.fill()}
    c.fillStyle='#fffbe6';c.beginPath();c.ellipse(x,y+1,4,9,0,0,tau);c.fill()
    c.fillStyle=ink;c.fillRect(x-9,y-27,18,7);c.fillStyle=gold;c.fillRect(x-7,y-25.5,14,4)
    c.fillStyle=garnet;c.fillRect(x-1.6,y+21,3.2,20);c.fillStyle=gold;c.fillRect(x-3,y+21,6,4)
  }
}))
const leaf=once(()=>picture(500,620,c=>{
  c.fillStyle=ink;c.fillRect(0,0,500,620)
  for(let i=0;i<5;i++){c.fillStyle=['#5b1c20','#6d2622','#64211f','#742a24','#5b1c20'][i];c.fillRect(8+i*97,8,95,604)}
  c.fillStyle='#1a5b4f';c.fillRect(8,8,484,96);c.fillRect(8,520,484,92);c.fillStyle='#134a40';c.fillRect(8,92,484,12);c.fillRect(8,520,484,10)
  for(let i=0;i<5;i++)for(const y of [56,568]){for(const [r,color] of [[36,'#b3402f'],[26,'#e08a5a'],[15,ivory]]){c.fillStyle=color;c.beginPath();c.ellipse(56+i*97,y,r,r*.8,0,0,tau);c.fill()}}
  for(let j=0;j<6;j++)for(let i=0;i<5;i++){const x=56+i*97,y=150+j*66;c.fillStyle=ink;polygon(c,12,x,y+3,17,17);c.fill();c.fillStyle=brass;polygon(c,12,x,y,15,15);c.fill();c.fillStyle=gold;polygon(c,8,x-3,y-4,8,8);c.fill()}
}))
// It looks down at the two of them: hood, brow, golden eyes. Right half and left half are
// the same picture. The second one is what is left of it in the dark.
const visage=[false,true].map(lit=>once(()=>picture(600,900,c=>{
  c.translate(300,0)
  const tone=color=>lit?blend('#04141a',color,.30):color,line=lit?'#ffd678':ink
  const both=(color,points)=>{for(const side of [-1,1])shape(c,color,points.map(([x,y])=>[x*side,y]))}
  const hood=[[0,12],[74,18],[150,52],[214,116],[250,200],[246,292],[208,384],[160,452],[122,520],[104,620],[104,900],[0,900]]
  const inset=(points,k,dy)=>points.map(([x,y])=>[x*k,(y-300)*k+300+dy])
  both(line,hood.map(([x,y])=>[x*1.035,y>800?y:(y-300)*1.03+300]))
  both(tone('#0f4f49'),hood);both(lit?gold:'#c98a32',inset(hood.slice(0,9),.95,0).concat([[0,520]]));both(tone('#0f4f49'),inset(hood.slice(0,9),.915,0).concat([[0,520]]))
  // Scales in rows that spread from the head.
  for(let r=8;r>=1;r--)for(let i=0;i<=r*2+2;i++)for(const side of [-1,1]){
    const a=-1.52+i*(2.55/(r*2+2)),R=70+r*19,x=cos(a)*R*.98,y=236+sin(a)*R*1.12
    if(x<0||y>520)continue
    c.save();c.translate(x*side,y);c.rotate(side*(a+PI/2));c.fillStyle=lit?'#ffe08a':'#0a3b38';c.beginPath();c.ellipse(0,0,17,15,0,0,tau);c.fill()
    c.fillStyle=tone((i+r)%4===0?'#c98a32':r%2?'#1f7d6b':'#17705f');c.beginPath();c.ellipse(0,-1,14,12,0,0,tau);c.fill();c.fillStyle=tone((i+r)%4===0?gold:'#3fa088');c.beginPath();c.ellipse(-2,-4,8,5,0,0,tau);c.fill();c.restore()
  }
  // The throat in plates.
  for(let i=0;i<17;i++){const y=404+i*30,w=i<5?64+i*7:92;both(line,[[0,y-3],[w+4,y-7],[w+2,y+28],[0,y+34]]);both(tone(i%2?'#cfd79c':'#dfe8b4'),[[0,y],[w,y-4],[w-3,y+24],[0,y+30]]);both(tone('#93ad79'),[[0,y+22],[w-3,y+16],[w-3,y+24],[0,y+30]])}
  // The head.
  both(line,[[0,150],[62,154],[116,186],[140,240],[126,292],[92,330],[66,392],[44,440],[0,452]])
  both(tone('#1b7565'),[[0,158],[58,162],[108,192],[131,240],[118,288],[85,324],[60,386],[40,431],[0,443]])
  both(tone('#125a50'),[[131,240],[118,288],[85,324],[60,386],[40,431],[34,392],[62,310],[104,262]])
  both(tone('#2f9a82'),[[0,158],[58,162],[108,192],[64,214],[30,250],[0,250]])
  both(tone('#5cc7a2'),[[0,158],[30,160],[22,236],[0,250]])
  both(tone('#2f9a82'),[[0,250],[30,250],[40,318],[32,392],[0,404]]);both(tone('#5cc7a2'),[[0,262],[16,264],[20,330],[12,388],[0,392]])
  both(ink,[[14,404],[26,396],[24,412]])
  both(ink,[[0,430],[30,422],[56,380],[60,386],[36,434],[0,443]])
  for(const [x,y,l] of [[34,420,40],[18,428,22]])both(ivory,[[x-6,y],[x+5,y-5],[x-1,y+l]])
  // Under the brow.
  both(ink,[[32,276],[60,256],[118,226],[116,262],[86,284],[52,292]])
  both('#8a5a1c',[[26,262],[56,240],[124,206],[132,226],[62,262],[34,282]]);both(gold,[[26,262],[56,240],[124,206],[126,212],[60,248],[30,270]])
  // A lotus bud between the eyes.
  both(ink,[[0,176],[20,206],[14,238],[0,250]]);both(brass,[[0,184],[14,207],[9,232],[0,240]]);both(garnet,[[0,196],[8,210],[5,226],[0,232]])
})))
// Painted one after the other while he calls for the place. All of it at once would hold
// up the moment in which the doors open.
const hall=[heaven,boards,lotus,garland,beam,post,drum,leaf,carved,()=>bulge(carved),relief,great,near,...visage,ember]
// Doors, lanterns and all are pictures; what changes is painted here.
const homeOf=({f,part,frame})=>f.x+f.face*(.78+(part==='thousand'?.42*(1-clamp((frame-1)/5)):0))
// How far the serpent has gone: a little by itself, a lot with every stroke.
const gait=(frame,on)=>!on?0:beats.reduce((sum,at,i)=>sum+(.55+.16*i)*smooth((frame-at)/9),0)+.012*max(0,frame-beats[0])+2.6*smooth((frame-stroke+1)/5)
// Ticks since the last stroke of the drum. The frames wait while it holds the two.
function silence({part,frame,state,tick,f}){
  if(part!=='thousand2'||frame<stroke)return -1
  if(frame>stroke)return 22+frame-stroke
  const e=state.fx?.findLast(e=>e.skill==='thousand2'&&state.fighters[e.attacker]===f&&e.power===2&&/hit|ko/.test(e.type))
  return e?min(22,tick-e.tick):0
}
// Metres and y up again, at depth s.
function raise(c,x,y,k,draw){c.save();c.translate(x,y);c.scale(k,-k);draw();c.restore()}

function scene(d){
  const {c,width:w,t,horizon,ground,part,frame,calm,mid,unit}=d,half=w/2+24,home=homeOf(d),on=part==='thousand2',after=silence(d)
  const place=(X,s)=>(home+X-mid)*unit*s,foot=s=>horizon+(ground-horizon)*s,sway=calm?0:t
  const run=-gait(frame,on),pulse=on?max(0,...beats.map(at=>fade(frame,at-1,at,at+9))):0
  // The light between the scales runs from the head to the pillars and on to the sides. What
  // shines covers what does not, so only one of the two is painted.
  const shine=from=>after<0?0:smooth((after-from)/4)*(1-smooth((after-48)/18)),glare=shine(0),flare=shine(3),lit=shine(6)
  const awake=on?smooth((frame-beats[0]+1)/6):0,dark=after<0?0:smooth((after-3)/24)
  c.drawImage(heaven(),place(0,.05)-750,-110)
  // Its body across the sky, behind everything.
  const come=on?smooth((frame-beats[1]+4)/22):0
  if(come>0){
    const line=along(ceil(w/60)+4,u=>{const x=-half-60+(w+168)*u;return [x,112+170*(1-come)+46*sin(x/150+1.1)-20*sin(x/67)]})
    if(lit<1){c.globalAlpha=.92;serpent(c,great,line,92,{run:run*150,lay:[0,1]})}
    if(lit){c.globalAlpha=lit;serpent(c,ember,line,92,{run:run*150,lay:[0,1]})}
    c.globalAlpha=1
  }
  c.drawImage(boards(),place(0,.5)-750,horizon-2,1500,560-horizon)
  // The lotus lies on the floor where the two are.
  c.save();c.translate(place(0,1),ground+4);c.scale(unit*2.5/380,unit*2.5/380*.19);c.globalAlpha=.68;c.drawImage(lotus(),-380,-380);c.restore();c.globalAlpha=1
  const gate=s=>{
    const y=foot(s),tall=4.3*unit*s,k=.46*unit*s
    for(const X of [-2.4,2.4])c.drawImage(post(),place(X,s)-k/2,y-tall,k,tall+4*s)
    c.drawImage(beam(),place(0,s)-3.2*unit*s,y-tall-.05*unit*s,6.4*unit*s,.40*unit*s)
  }
  // Lanterns go on one string after the other from the far end, and out from the middle.
  // The nearest strings are drawn up where the head comes, like a curtain.
  const lift=on?smooth((frame-84)/28):0,face=place(.28*d.f.face,.74)
  const string=(s,y,n)=>{
    const k=unit*s*.0086,high=130*k,wide=1612*k,cell=62*k,x=place(0,s)-wide/2,top=y+(calm?0:2*s*sin(t*.05+n))-5*s*pulse,parted=s>.6&&lift>0
    const glowing=clamp((t-10-n*2)/7),image=garland(),q=image.width/wide
    const drawn=X=>200*s*lift*(1-smooth((abs(X-face)-min(90,w*.16))/min(260,w*.42)))
    const strip=(from,to,alpha)=>{
      if(to-from<1||alpha<=0)return
      c.globalAlpha=alpha
      if(!parted){c.drawImage(image,(from-x)*q,0,(to-from)*q,image.height,from,top,to-from,high);return}
      for(let i=floor((from-x)/cell);x+i*cell<to;i++){
        const a=max(from,x+i*cell),b=min(to,x+(i+1)*cell)
        if(b>a)c.drawImage(image,(a-x)*q,6.5,(b-a)*q,image.height-6.5,a,top+5*k-drawn(x+(i+.5)*cell),b-a,high-5*k)
      }
    }
    const from=max(x,-half),to=min(x+wide,half),full=min(1,.62+.38*s)
    if(parted){
      c.globalAlpha=full;c.strokeStyle='#2a141b';c.lineWidth=3*k;c.beginPath()
      for(let X=from;X<=to;X+=cell/2)c.lineTo(X,top+3*k-drawn(X))
      c.stroke()
    }
    if(after<0){strip(from,to,full*(.20+.80*glowing));c.globalAlpha=1;return}
    const r=after*(5+3*s)+after*after*.18,middle=place(0,s)
    strip(from,min(to,middle-r),full);strip(max(from,middle+r),to,full)
    if(dark<1)strip(max(from,middle-r),min(to,middle+r),.16)
    c.globalAlpha=1
  }
  string(.30,108,0);gate(.34);string(.36,90,1);string(.42,72,2)
  // The drum shakes with its own stroke, and every stroke runs out of it as a ring.
  const s0=.44,size=2.15*unit*s0*(1+.035*pulse),dx=place(0,s0),dy=foot(s0)-2.45*unit*s0
  glow(c,dx,dy,size*1.7,lamp+'44')
  c.drawImage(drum(),dx-size*260/250,dy-size*262/250,size*520/250,size*560/250)
  if(pulse&&!calm)for(const r of [.35,.62]){c.globalAlpha=.55*pulse;arc(c,pale,dx,dy,size*(r+.25*(1-pulse)),size*(r+.25*(1-pulse)),3)}
  for(const at of beats){
    const u=on?(frame-at)/15:-1
    if(u<0||u>=1)continue
    const r=size*(1+1.4*out(u));c.globalAlpha=(1-u)*.42;arc(c,lamp,dx,dy,r,r*.94,9*(1-u));arc(c,pale,dx,dy,r*.96,r*.90,2.5*(1-u))
  }
  c.globalAlpha=1
  gate(.47);string(.50,44,3);mallet(d,dx,dy,size,place(.22*d.f.face,.56),foot(.56),run)
  // The coils on the pillars in front: carved, until the first stroke wakes them.
  const g=.66,k=unit*g
  c.drawImage(beam(),place(0,g)-3.2*k,foot(g)-4.35*k,6.4*k,.40*k)
  const pillars=[-2.4,2.4].filter(X=>abs(place(X,g))<half+k)
  const wound=(X,behind,skin)=>raise(c,place(X,g),foot(g),k,()=>coils(c,behind,{x:0,y:.12,rx:.40*(after<0?1:1-.16*smooth(after/3)),ry:.24,climb:.72,wide:.40,p:4.9,
    run:run*(X<0?-1:1)*.9,taper:0,cut:4,far:2,skins:[skin,skin]}))
  for(const X of pillars){
    wound(X,true,awake>.5?great:relief)
    c.drawImage(post(),place(X,g)-.23*k,foot(g)-4.3*k,.46*k,4.33*k)
    if(awake<1)wound(X,false,carved)
    if(awake&&flare<1){c.globalAlpha=awake;wound(X,false,great);c.globalAlpha=1}
  }
  string(.62,12,4);string(.80,-24,5)
  if(glare<1)rear(d,{place,foot,run,lit:0,after})
  // Incense on both sides.
  for(const [i,X] of [-1.7,1.7].entries())raise(c,place(X,.80),foot(.80),unit*.80,()=>{
    c.globalAlpha=1;shape(c,ink,[[-.17,.0],[.17,.0],[.22,.28],[-.22,.28]]);shape(c,'#8a6231',[[-.14,.02],[.14,.02],[.19,.26],[-.19,.26]]);shape(c,brass,[[-.19,.20],[.19,.20],[.19,.26],[-.19,.26]])
    if(dark<1)for(let j=0;j<3;j++)incense(c,-.06+.06*j,.28,((sway*.011+j/3+i*.17)%1),{seed:j*2+i,tall:1.5,wide:.12,alpha:.5*(1-dark)})
  })
  // At the sides it passes so near that only a piece of it is to be seen.
  const by=on?smooth((frame-beats[3]+5)/16):0,thick=min(150,w*.17)
  const beside=skin=>{for(const side of [-1,1]){
    const edge=side*(half+(1-by)*thick*1.4-(after<0?0:20*smooth(after/4)))
    serpent(c,skin,along(9,u=>[edge-side*(.34*thick*sin(u*PI)+.02*thick),side>0?580-700*u:-120+700*u]),thick,{run:run*170,lay:[-side,0]})
  }}
  c.globalAlpha=1
  if(by>0&&lit<1)beside(near)
  string(1.02,-56,6)
  // The lights are out: what is left comes from between the scales.
  if(dark){c.globalAlpha=.84*dark;c.fillStyle='#04060f';c.fillRect(-half,-110,half*2,690)}
  if(after>=0){
    const u=after/28
    if(u<1){const r=size*(1+5*out(u));c.globalAlpha=(1-u)*.8;arc(c,gold,dx,dy,r,r,26*(1-u));arc(c,pale,dx,dy,r*.96,r*.95,7*(1-u))}
    if(flare){c.globalAlpha=flare;for(const X of pillars)wound(X,false,ember)}
    if(lit&&by>0){c.globalAlpha=lit;beside(ember)}
    if(glare)rear(d,{place,foot,run,lit:glare,after})
  }
  c.globalAlpha=1
  // Its last loops go around the two of them, this half behind, the other half in front.
  loops(d,true)
  portal(d)
}
// Nobody else is there who could beat a drum like this: its tail stands up between the two,
// wound around a mallet, draws back and is there on every stroke. Where it sinks into the
// floor again, the head comes up.
function mallet(d,x,y,size,X,Y,run){
  const {c,part,frame,f,calm,t}=d,up=smooth((frame-6)/10)*(1-smooth((frame-91)/9))
  if(part!=='thousand2'||up<=0)return
  const next=beats.findIndex(at=>at>=frame),at=next<0?beats.at(-1)+14:beats[next],last=next<0?beats.at(-1):next?beats[next-1]:4,u=clamp((frame-last)/(at-last))
  // Back in the first half, still for a moment, and there in no time. What draws back from
  // the drum comes nearer, so it grows and sinks.
  const back=min(1.1,(at-last)/12)*smooth(u/.45)*(1-max(0,(u-.62)/.38)**2.2),tx=x+f.face*size*.30*back,ty=Y+(y+size*(.02+.20*back)-Y)*up,r=size*(.13+.07*back)*up
  const sway=calm?0:.05*sin(t*.11),way=bend([[tx,ty],[tx+f.face*size*.16,ty+(Y-ty)*.16],[X-f.face*size*(.30-.36*back+sway),ty+(Y-ty)*.50],[X+f.face*size*(.20+sway),ty+(Y-ty)*.80],[X,Y+10]])
  // It comes out of a basin in the floor, round like the drum.
  const rim=(color,k)=>{c.fillStyle=color;polygon(c,22,X,Y+3,size*k,size*k*.17);c.fill()}
  c.globalAlpha=min(1,up*2);rim(ink,.52);rim(brass,.49);rim(gold,.46);rim('#0c2a33',.42);rim('#1c5a63',.36);c.globalAlpha=1
  serpent(c,great,along(16,way),s=>size*(.09+.26*smooth(s*1.2))*(.4+.6*up),{run:run*40,lay:[f.face,0]})
  c.save();c.beginPath();c.rect(X-size,Y+4,size*2,size);c.clip();c.globalAlpha=min(1,up*2);rim(brass,.49);rim(gold,.46);rim('#1c5a63',.42);c.globalAlpha=.7;rim('#7fd0c4',.24);rim('#1c5a63',.20);c.restore();c.globalAlpha=1
  c.fillStyle=ink;polygon(c,14,tx,ty,r*1.18,r*1.18);c.fill();c.fillStyle='#a63b2c';polygon(c,14,tx,ty,r,r);c.fill()
  c.fillStyle='#d8604a';polygon(c,10,tx-r*.25,ty-r*.3,r*.55,r*.45);c.fill();c.strokeStyle=gold;c.lineWidth=r*.24;c.beginPath();c.arc(tx,ty,r*.80,-.5,2.4);c.stroke()
}
// Out of its own coil it rises between the two and looks down. With `lit` only what shines
// in the dark is painted.
function rear(d,{place,foot,run,lit,after}){
  const {c,frame,part,unit,t,calm,width:w}=d,on=part==='thousand2',pile=on?smooth((frame-beats[5]+4)/20):0,up=on?smooth((frame-86)/32):0
  if(!pile)return
  const s=.74,x=place(.28*d.f.face,s),y=foot(s),k=unit*s,skin=lit?ember:great,ring={x:0,y:.16,rx:1.02,ry:.20,climb:.36,wide:.40,p:1.95*pile,run:run*1.1,taper:.3,skins:[skin,skin],cut:7}
  c.globalAlpha=lit||1
  if(!lit)raise(c,x,y,k,()=>coils(c,true,ring))
  if(up>0){
    const wide=min(370,w*1.25)*unit/152*.92,high=wide*1.5,top=max(-44,y-high*1.02)+(1-up)*high*.86+(after<0?0:10*smooth(after/3))+(calm?0:3*sin(t*.045)*up),e=wide/600
    c.save();c.beginPath();c.rect(-w,-60,w*2,y-.30*k+60);c.clip()
    if(!lit)glow(c,x,top+wide*.45,wide*.8,'#23f6bc33')
    c.globalAlpha=lit||1;c.drawImage(visage[lit?1:0](),x-wide/2,top,wide,high)
    // The eyes open last, and the light in them stays when all others are gone.
    const open=smooth((frame-102)/12)
    if(open>0)for(const side of [-1,1]){
      const at=(px,py)=>[x+side*px*e,top+(272+(py-272)*open)*e]
      c.globalAlpha=lit||1;shape(c,lit?'#fff6c8':'#ffd839',[[44,282],[66,262],[110,236],[106,262],[82,278],[56,287]].map(p=>at(...p)))
      c.globalAlpha=.8*open*(lit||1);glow(c,...at(78,264),(lit?96:52)*e,'#ffd839aa')
      c.globalAlpha=lit||1;shape(c,ink,[[76,252],[84,248],[83,276],[77,279]].map(p=>at(...p)))
    }
    c.restore()
  }
  c.globalAlpha=lit||1
  raise(c,x,y,k,()=>coils(c,false,ring))
  c.globalAlpha=1
}
// The loops around the two, far half and near half.
function loops(d,behind){
  const {c,part,frame,f,foe,unit,ground}=d,after=silence(d)
  if(part!=='thousand2'||frame<beats[4]-4)return
  let p=0
  for(const at of beats.slice(4))p+=.42*smooth((frame-at+4)/7)
  const gone=after<0?0:smooth((after-3)/9),lit=after<0?0:smooth(after/3),run=-gait(frame,true)
  if(gone>=1||p<=0)return
  const x=d.x((f.x+foe.x)/2),ring={x:0,y:.02,rx:1.62-.20*smooth((frame-stroke+2)/2),ry:.155,climb:.30,wide:.36,p,run:run*1.3,taper:.5,cut:10}
  raise(c,x,ground+6,unit,()=>{
    if(lit<1){c.globalAlpha=1-gone;coils(c,behind,{...ring,skins:[near,great]})}
    if(lit){c.globalAlpha=lit*(1-gone);coils(c,behind,{...ring,skins:[ember,ember]})}
  })
  c.globalAlpha=1
}
// The doors of the hall: closed at first, then they swing away. Each is cut into strips,
// upper and lower half apart, so that both edges run in one line.
function portal({c,t,width:w,horizon}){
  const u=smooth((t-6)/14)
  if(u>=1)return
  const image=leaf(),n=9,half=w/2+24,turn=u*1.42,middle=horizon+80,strip=500/n
  for(const side of [-1,1]){
    const at=v=>[side*(half-half*v*cos(turn)),350/(1+.75*v*sin(turn))]
    c.globalAlpha=1
    for(let i=0;i<n;i++){
      const [a,p]=at(i/n),[b,q]=at((i+1)/n),sx=(b-a)/strip,sy=(p+q)/2/310
      for(const down of [-1,1]){
        c.save();c.transform(sx,down*(q-p)/strip,0,sy,a,middle+down*p)
        c.drawImage(image,i*strip,down<0?0:304,strip,316,0,down<0?0:-316,strip+1.2,316);c.restore()
      }
    }
    const edge=along(n,at)
    c.globalAlpha=.55*u;shape(c,'#05060f',[...edge.map(([x,p])=>[x,middle-p]),...edge.reverse().map(([x,p])=>[x,middle+p])])
  }
  c.globalAlpha=1
}
const front=d=>loops(d,false)

// ---------------------------------------------------------------------- sounds
// Wood, hide and bronze. The wooden fish of the temple knocks under his blows and its
// great drum under everything heavy, and scales grate on scales whenever the serpent moves.
const swing=(power,frames,kind='punch')=>v=>cues.swing(v,{power,kind,lead:frames/60})
const tok=(v,hz,at=0,level=.3)=>{
  v.tone(hz,{to:hz*.92,type:'triangle',at,length:.10,level});v.tone(hz*1.9,{at,length:.05,level:level*.4})
  v.air(hz*2.8,{q:1.8,at,length:.02,level:level*1.5,attack:.001})
}
const dong=(v,hz,at=0,level=.4,length=.5)=>{
  const skin=v.crush(2.2,.34,150)
  v.tone(hz*2,{to:hz*1.2,over:.1,type:'triangle',at,length:length*.55,level:level*1.4},skin)
  v.air(820,{to:300,q:.8,at,length:.14,level:level*1.9,attack:.001},skin)
  v.tone(hz*1.25,{to:hz*.72,over:.12,at,length,level:level*.7})
}
const hiss=(v,at,swell,length,level,hz=5600)=>v.air(hz,{q:1.6,at,swell,hold:.03,length,level})
const grate=(v,count,over,{at=0,hz=6100,level=.3,rush=.5}={})=>{
  for(let i=0;i<count;i++)v.air(hz*(1-.25*(i%2)),{at:at+over*(i/count)**rush,q:2.6,length:.028,level:level*(.55+.45*i/count),attack:.002})
}
// Two jaws that shut.
const clack=(v,at=0,level=.4)=>{
  v.air(2500,{q:1.2,at,length:.026,level:level*1.6,attack:.001});v.tone(1250,{to:860,type:'triangle',at,length:.05,level})
  v.tone(430,{to:260,type:'triangle',at:at+.012,length:.07,level:level*.9})
}
// A loop that draws tight, hide on hide.
const creak=(v,at,level=.5)=>{
  v.tone(88,{to:128,over:.15,type:'sawtooth',at,swell:.11,length:.06,level,wobble:[29,160]},v.sweep('bandpass',820,{to:1500,over:.16,at,q:2}))
  grate(v,5,.10,{at,level:level*.6})
}
// Somebody is heaved up and goes over.
const lift=(v,at)=>{
  v.tone(98,{to:233,over:.16,type:'sawtooth',at,swell:.14,length:.08,level:.36},v.sweep('lowpass',900,{to:2400,over:.2,at}))
  v.air(480,{via:1500,to:420,q:1,at,swell:.15,length:.12,level:.6})
}
const bell=[[1,.9,1.2],[1.004,.6,1.2],[2.02,.6,.8],[2.76,.4,.5],[3.81,.25,.4],[5.2,.15,.25]]
// The guardians hum with closed lips, one note and the fifth above it.
const hum=(v,root,at,swell,length,level)=>{
  const lips=v.mouth([[330,3,1],[720,5,.55],[2300,7,.10]])
  for(const [step,share] of [[0,1],[.07,.8],[7,.6],[12,.5]])v.tone(pitch(root+step),{type:'sawtooth',at,swell,hold:.06,length,level:level*share},lips)
}
const as=force=>f=>f.force===force
// It draws back with a rattle, and is there.
const dart=power=>v=>{grate(v,8,.15,{level:.34,rush:.7});hiss(v,.02,.12,.10,.5);cues.swing(v,{power,lead:.17})}
// Three strokes of the drum, `beat` seconds after the first, and hide on hide with each.
const three=(beat,low,level)=>v=>{for(const [i,at] of [0,...beat].entries()){dong(v,low+5*i,at,level*(1+.08*i),.36);tok(v,560+50*i,at,.14);grate(v,6,.12,{at:at+.01,level:.22})}}

export const show={
  moves,shots,gone,scene,front,
  face:{frame:9,turn:.62,rise:.02,near:1.02},
  view:{thousand:[[1,1,.1],[12,1.06,.1],[60,1,0]],thousand2:[[1,1.10,.1],[17,1.0,.1],...beats.flatMap((at,i)=>[[at-1,1+.009*i,.1],[at+3,1.009+.009*i,.1]]),[121,1.10,0],[126,1.0,0],[172,1,.1]]},
  mark:v=>tok(v,760,.02,.13),
  sounds:{
    coil:[[1,.7,v=>{dong(v,108,0,.40,.45);hiss(v,.07,.14,.20,.5)}],[4,1,swing(2,5)]],
    coil2:[[1,.6,v=>{grate(v,10,.22);v.air(640,{via:1400,to:800,q:.9,swell:.2,length:.12,level:.7})}],
      [8,.7,v=>lift(v,.02),as(0)],[6,.7,v=>{creak(v,0);lift(v,.29)},as(1)],[6,.7,v=>{for(const at of [0,.22,.43])creak(v,at,.5);lift(v,.68)},as(2),1.4]],
    reach:[[4,.6,dart(1),as(0)],[6,.6,dart(1),as(1)],[10,.65,dart(2),as(2)],
      [22,.6,v=>{v.air(900,{via:620,to:380,q:1,swell:.10,length:.18,level:.7});grate(v,7,.24,{hz:4800,rush:1.3});tok(v,470,.10,.16)},f=>f.touch>0&&f.clean]],
    // Dry skin, and the wind bell under the eaves when nobody is in it any more.
    shed:[[1,.55,v=>{v.crumbs(18,{over:.22,low:2400,high:6800,q:1.8,length:.034,level:.8,early:.8});v.air(1300,{via:3400,to:900,q:1,swell:.10,length:.16,level:.6})
        for(const [hz,at,level] of [[2637,.20,.13],[3520,.29,.08]])v.ring(hz,glass,{at,attack:.003,length:.8,level})},,1.6],
      [21,.55,v=>{v.air(2600,{to:700,q:.8,length:.16,level:.8,attack:.002});v.crumbs(16,{over:.26,low:1800,high:6000,q:2,length:.03,level:.8});tok(v,520,0,.24)},as(1)],
      [23,.5,v=>{hiss(v,0,.12,.14,.5);grate(v,9,.22,{hz:5000,rush:1.2})},as(2)]],
    crawl:[[1,.6,v=>{v.tone(170,{to:76,length:.13,level:.4});v.air(700,{to:300,q:.8,length:.12,level:.7,attack:.002})
      v.air(380,{via:760,to:300,q:.9,at:.06,swell:.22,length:.34,level:.8});grate(v,14,.56,{at:.08,hz:4300,level:.32,rush:1})}]],
    crawl2:[[1,.5,v=>{hiss(v,0,.13,.06,.6,4600);v.tone(120,{to:300,over:.13,type:'sawtooth',swell:.12,length:.05,level:.3},v.sweep('lowpass',800,{to:2200,over:.14}))}],[3,1,swing(1,7)],[9,.6,v=>clack(v,.01,.42)]],
    crawl3:[[1,.5,v=>{grate(v,13,.20,{hz:5200,level:.36,rush:.6});v.air(300,{via:620,to:240,q:.9,swell:.16,length:.14,level:.8})}],[4,1,swing(2,8,'kick')]],
    skybite:[[1,.55,v=>{v.air(1500,{via:5200,to:4200,q:1.3,swell:.13,length:.08,level:.6});v.tone(160,{to:430,over:.14,type:'sawtooth',swell:.13,length:.05,level:.34},v.sweep('lowpass',900,{to:2600,over:.14}));grate(v,6,.12)}],
      ...[7,9,13].map((at,force)=>[at,.6,v=>clack(v,0,.42),as(force)])],
    skybite2:[[1,.75,v=>{clack(v,0,.5);v.crumbs(6,{at:.02,over:.10,low:900,high:2600,length:.03,level:.7})}],[7,1,swing(2,8,'kick')],[15,.45,v=>dong(v,84,0,.44,.5)]],
    fang:[[5,.5,v=>{for(const [hz,at] of [[1568,0],[2093,.075]]){v.ring(hz,glass,{at,attack:.002,length:.26,level:.16});v.air(hz*2,{q:4,at,length:.02,level:.5,attack:.001})}hiss(v,.02,.18,.06,.3)}],[12,1,swing(1,8)]],
    // It rattles before it comes around.
    tailwhip:[[2,.55,v=>{for(let i=0;i<13;i++)v.air(i%2?3300:4100,{at:i*.024,q:3,length:.02,level:.16+.036*i,attack:.002});v.tone(74,{to:120,over:.3,type:'triangle',swell:.26,length:.08,level:.4})}],[14,1,swing(2,8,'kick')]],
    thousand:[[1,.8,(v,{root=40})=>{
      hum(v,root,.12,.44,.5,.5)
      // The bolt, the doors, the bell of the hall.
      tok(v,300,.58,.34);v.tone(56,{to:71,over:.34,type:'sawtooth',at:.62,swell:.10,hold:.14,length:.14,level:.34,wobble:[23,140]},v.sweep('bandpass',640,{to:1100,over:.36,at:.62,q:1.6}))
      v.ring(pitch(root+12),bell,{at:.66,attack:.004,length:1.9,level:.20});v.air(3200,{at:.66,q:.8,length:.03,level:.4,attack:.001})},,3.2],[3,1,swing(2,5)]],
    thousand2:[[beats[0],.75,three([.25,.483],74,.42),,1.2],[beats[3],.8,three([.2,.383],80,.44),,1.1],[beats[6],.85,three([.15,.283],86,.46),,1],
      [92,.75,(v,{root=40})=>{hum(v,root,0,.50,.05,.7);hum(v,root+12,.10,.40,.05,.4);v.air(420,{via:1300,to:1300,q:1,swell:.5,length:.05,level:.5})}],
      // One stroke. The bell answers it, and the lanterns go out one after the other.
      [stroke,.6,(v,{root=40})=>{
        dong(v,58,0,.62,.95);v.tone(94,{to:31,over:.5,length:1.1,level:.40});v.air(1900,{to:240,q:.5,length:.5,level:.9,attack:.002})
        v.ring(pitch(root+12),bell,{at:.01,attack:.003,length:2.1,level:.17})
        for(let i=0;i<16;i++)v.air(1100-30*i,{to:360,at:.10+.032*i,q:1.3,length:.05,level:.34*(1-.03*i),attack:.004})},,3.4]],
  },
}
