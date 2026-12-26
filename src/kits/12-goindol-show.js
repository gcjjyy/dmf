// 고인돌 fights with what lies around in a stone age: a club, an antler, boulders, a
// slab. Whatever moves leaves strokes of ochre behind, the paint of his cave.
import {own} from '../kits.js'
import {cues} from '../sound-effects.js'
import {pitch} from '../sound-voice.js'
import {pose} from '../motion.js'
import {armOf,beats,bites,crash,mounted} from './12-goindol.js'
import {arc,blend,clamp,fade,fill,glow,ink,noise,out,picture,polygon,rock,shard,smooth,tau} from '../arena-brushes.js'

const {abs,acos,atan2,cos,floor:whole,hypot,max,min,sin,sqrt,PI}=Math
const amber='#e7ac53', ochre='#c4522a', rust='#8e3420', coal='#2b1f1d', cream='#ffe9bd'
const wood={lit:'#d79a58',mid:'#a4683a',dark:'#6d4024'}, horn={lit:'#fff0cd',mid:'#e6c88e',dark:'#ab8250'}
const stone={lit:'#d8cbb9',mid:'#a59686',dark:'#6c6058'}, flint={lit:'#b9c0d6',mid:'#6d7390',dark:'#3b3f58'}, dirt=['#a5835f','#e2c79f'], clay={lit:'#e2c79f',mid:'#a5835f',dark:'#6f5540'}

// -------------------------------------------------------------------- brushes
const trace=(c,points)=>{c.beginPath();for(const [x,y] of points)c.lineTo(x,y);c.closePath()}
const face=(c,color,points)=>{c.fillStyle=color;trace(c,points);c.fill()}
// Flat faces with one dark outline around all of them.
function solid(c,faces,edge=.05){
  c.lineJoin='round';c.lineWidth=edge;c.strokeStyle=ink
  for(const [,points] of faces){trace(c,points);c.stroke()}
  for(const [color,points] of faces)face(c,color,points)
}
// Things he uses are painted once, in metres with y up. `box` is [left, right, bottom, top].
const things=new Map()
function thing(key,[left,right,bottom,top],paint,scale=300){
  if(!things.has(key))things.set(key,picture((right-left)*scale,(top-bottom)*scale,p=>{
    p.translate(-left*scale,top*scale);p.scale(scale,-scale);paint(p)
  }))
  return {image:things.get(key),left,right,bottom,top}
}
function stamp(c,{image,left,right,bottom,top}){
  c.save();c.scale(1,-1);c.drawImage(image,left,-top,right-left,top-bottom);c.restore()
}

// Where the hands and what they hold were at a frame. A clip never changes, so one
// look at each fiftieth of its frames is enough. Without the rounding a picture would
// depend on what was painted before it.
const seen=new Map()
function figure(d,t){
  t=Math.round(clamp(t,1,d.skill.frames)*50)/50
  const key=d.skill.tag+'/'+t
  if(!seen.has(key)){
    if(seen.size>4000)seen.clear()
    seen.set(key,pose('special',t,12,d.skill.pose))
  }
  return seen.get(key)
}
// The shaft in his fists: a place on it, its way as seen from the side, and whether it
// points towards the camera.
function shaft(d,t=d.t){
  const p=figure(d,t),{club}=p,[x,y]=t===d.t?d.at('rightHand'):p.rightHand
  return {x:x+club.off[0],y:y+club.off[1],z:club.z,dx:club.way[0],dy:club.way[1],dz:club.way[2],share:club.share}
}
const along=(h,r)=>[h.x+h.dx*r,h.y+h.dy*r]
// Paints something that lies along the shaft, `tilt` for what has an upper and a lower side.
function hang(c,h,paint,{tilt=true,grow=1}={}){
  const long=hypot(h.dx,h.dy)||1e-3,u=h.dx/long,v=h.dy/long,side=(tilt&&u<0?-1:1)*(1+.16*h.dz)*grow
  c.save();c.transform(h.dx*grow,h.dy*grow,-v*side,u*side,h.x,h.y);paint();c.restore()
}
// What moves fast leaves the stroke of a dry brush: bristles side by side, close
// together where the paint is fresh, every one of them running out on its own. A row is
// [place across the brush, width, colour, where it begins, where it ends]. `place(frame,
// q)` tells where bristle q, -1 to 1, was then, as [x, y, z]. A stroke dries by getting
// thinner. With `deep` the part of it behind him is painted in the first pass.
const bristles=[[0,.56,ochre,0,.86],[-.56,.34,rust,.02,.72],[.54,.33,amber,0,.95],[.18,.10,cream,.05,.66],[-.88,.13,ochre,.0,1.2],[.92,.10,rust,.06,1.3],[-.26,.09,amber,.10,1.1]]
function brush(d,place,half,{back=5,steps=6,life=1,deep=false}={}){
  if(life<=0)return
  const {c,t,behind}=d
  for(const [q,wide,color,from,to] of bristles){
    const points=Array.from({length:steps+1},(_,i)=>place(max(1,t-back*(from+(to-from)*i/steps)),q))
    const sides=points.map(([x,y],i)=>{
      const a=points[max(0,i-1)],b=points[min(steps,i+1)],far=hypot(a[0]-b[0],a[1]-b[1])||1,w=half*wide*life*(i?1-(i/steps)**1.7:.7)
      return [(b[1]-a[1])/far*w,(a[0]-b[0])/far*w,x,y]
    })
    c.fillStyle=color
    for(let i=0;i<steps;i++){
      const [nx,ny,x,y]=sides[i],[mx,my,u,v]=sides[i+1]
      if(hypot(x-u,y-v)<.003||deep&&(points[i][2]>0)===behind)continue
      // A little longer than it has to be, so that no seam shows.
      const ex=(u-x)*.05,ey=(v-y)*.05
      c.beginPath();c.moveTo(x+nx,y+ny);c.lineTo(u+mx+ex,v+my+ey);c.lineTo(u-mx+ex,v-my+ey);c.lineTo(x-nx,y-ny);c.fill()
    }
  }
}
// The brush across the way of a single point.
const across=(path,half)=>(when,q)=>{
  const [x,y]=path(when),[u,v]=path(when-.6),far=hypot(x-u,y-v)||1
  return [x-(y-v)/far*q*half,y+(x-u)/far*q*half]
}
// Where a fist or an elbow was, seen from where he is now. In the last frames it moves
// over to the place where the blow was stopped.
function limb(d,side,part){
  const now=figure(d,d.t),[x,y]=d.at(side+'Hand'),dx=x-now[side+'Hand'][0],dy=y-now[side+'Hand'][1]
  return when=>{const k=clamp(1-(d.t-when)/3),p=armOf(figure(d,when),side)[part];return [p[0]+dx*k,p[1]+dy*k]}
}
// The floor breaks: jagged rays, flat as everything that lies down there and painted
// once. `u` from 0 to 1: they run outwards at the beginning and close at the end.
const rift=(seed,count)=>thing('rift'+seed+'/'+count,[-.98,.86,-.18,.23],p=>{
  p.scale(1,.24)
  for(const [color,dy] of [['#a99bb4',-.05],['#160c18',0]])fill(p,color,()=>{for(let i=0;i<count;i++){
    const a=(i+.55*noise(seed+i))*tau/count
    if(sin(a)<-.9)continue
    const r=.45+.35*noise(seed+i*3),bend=a+(noise(seed+i*5)-.5)*.9,fork=a+(i%2?.8:-.8),px=cos(a)*r*.62,py=sin(a)*r*.62,slim=.35+.65*abs(cos(a))
    shard(p,px*.10,py*.10+dy,a,r*.72,.075*slim)
    shard(p,px,py+dy,bend,r*.66,.050*slim)
    shard(p,px*.8,py*.8+dy,fork,r*.34,.034*slim)
  }})
},220)
function cracks(c,x,floor,size,seed,u,count=8){
  if(u<0||u>=1)return
  const open=size*max(.02,out(u*7))
  c.save();c.translate(x,floor);c.scale(open,open*(1-clamp((u-.6)/.4)));stamp(c,rift(seed,count));c.restore()
}
// Plates of the floor stand up around the place where it was struck, `up` from 0 to 1.
// Those at the back belong behind the two, those in front before them.
function plates(d,x,size,up,seed,count=8){
  if(up<=0)return
  const {c,floor,behind}=d
  for(let i=0;i<count;i++){
    const a=(i+.5+.3*(noise(seed+i)-.5))*tau/count
    if(sin(a)>0!==behind)continue
    const px=x+cos(a)*size,py=floor+sin(a)*size*.24,w=size*(.20+.12*noise(seed+i*3)),h=size*(.34+.26*noise(seed+i*5))*up,lean=cos(a)*h*.75,cut=w*(.2+.5*noise(seed+i*7))
    const thick=cos(a)*.05-.02
    solid(c,[[stone.dark,[[px-w+thick,py],[px+w+thick,py],[px+w*.72+lean+thick,py+h*.90],[px-cut+lean+thick,py+h]]],
      [behind?stone.lit:stone.mid,[[px-w,py],[px+w,py],[px+w*.72+lean,py+h*.90],[px-cut+lean,py+h]]],
      [behind?stone.mid:stone.dark,[[px-w,py],[px+w,py],[px+w*.94+lean*.2,py+h*.25],[px-w*.85+lean*.2,py+h*.2]]]],.035)
  }
}
// Dust that hugs the floor: lumps of two tones that swell, drift apart and shrink. The
// small ones lie outside.
function dust(c,x,floor,u,{count=7,size=.16,spread=.5,seed=0,rise=.10,way=0,colors=dirt}={}){
  if(u<=0||u>=1)return
  const grown=u<.18?smooth(u/.18):1-((u-.18)/.82)**1.6
  for(const [color,k,dx,dy] of [[colors[0],1,0,0],[colors[1],.76,-.14,.22]]){
    c.fillStyle=color;c.beginPath()
    for(let i=0;i<count;i++){
      const side=count>1?(i+.8*noise(seed+i*3)-.4)/(count-1)*2-1:0,r=size*(1-.5*side*side)*(.62+.55*noise(seed+i*5))*grown
      const px=x+side*spread*(.35+.65*out(u*1.3))+way*out(u)*(.6+.8*noise(seed+i*7)),py=floor+r*.55+rise*u*(.3+noise(seed+i*9))
      c.moveTo(px+dx*r+r*k,py+dy*r);c.arc(px+dx*r,py+dy*r,r*k,0,tau)
    }
    c.fill()
  }
}
// Up, down, one hop, and it lies still: where something is `s` seconds after it broke off,
// and for how long it has turned by then.
function flight(x,y,ahead,up,floor,s,g=13,spring=.55){
  const fall=sqrt(max(0,up*up+2*g*(y-floor))),lands=(up+fall)/g,again=s-lands,hop=spring*fall/g
  return [x+ahead*(min(s,lands)+.5*clamp(again,0,hop)),again<0?y+up*s-g*s*s/2:again<hop?floor+again*(hop-again)*g/2:floor,min(s,lands+hop)]
}
// Splinters, `t` frames after they broke off. `half` 0 or 1 paints only every other one,
// so that a cloud of them can fly around the two instead of standing in front of them.
const splinters=[[[-1,-.25],[-.3,-.62],[.8,-.4],[1,.1],[.15,.6],[-.7,.38]],[[-.95,-.05],[.1,-.5],[1,-.08],[.25,.48]],[[-.7,-.5],[.55,-.55],[.85,.25],[-.05,.68],[-.85,.22]]]
function chips(c,x,y,floor,t,seed,{count=6,power=1,way=0,size=.07,colors=stone,life=40,half}={}){
  if(t<=0||t>=life)return
  const shrink=clamp((life-t)/9)
  c.lineJoin='round'
  for(let i=0;i<count;i++){
    if(half===1-i%2)continue
    // The small ones fly high, the big ones hardly leave the floor.
    const fine=noise(seed+i*7),vx=((noise(seed+i)-.5)*3.4+way)*power,vy=(1.2+1.5*noise(seed+i*3)+1.8*(1-fine))*power,r=size*(.50+.9*fine)*shrink
    const [px,py,still]=flight(x,y,vx,vy,floor,t/60)
    const shape=splinters[i%3],spin=seed+i*2+still*(noise(seed+i*5)-.5)*34
    c.save();c.translate(px,py+r*.5);c.rotate(spin);c.scale(r,r)
    c.lineWidth=.5;c.strokeStyle=ink;trace(c,shape);c.stroke()
    face(c,colors.mid,shape);face(c,colors.lit,[shape[0],shape.at(-1),shape.at(-2),[0,0]])
    c.restore()
  }
}
// Larger pieces of a stone fly apart, `half` as above. A row is [x, y, radius, ahead, up],
// the last two in metres per second.
function apart(c,pieces,t,floor,tone,{life=30,half,g=20}={}){
  const small=1-smooth((t-life+9)/9)
  if(small>0)for(const [i,[x,y,r,ahead,up]] of pieces.entries()){
    if(half===1-i%2)continue
    const [px,py,still]=flight(x,y,ahead,up,floor+r*.7,t/60,g,.25)
    rock(c,px,py,r*small,r*.86*small,i+still*(i%2?7:-7),{...tone,seed:i*3+2,sides:7})
  }
}
// A hand full of ochre, pressed on whatever stood in the way. One metre high.
const palm=[[-.20,-.30],[.16,-.32],[.27,-.10],[.25,.10],[-.23,.12],[-.27,-.06]]
const fingers=[[-.25,.02,2.30,.30,.075],[-.17,.10,1.80,.44,.070],[-.03,.12,1.60,.50,.072],[.11,.11,1.42,.46,.070],[.23,.02,.95,.36,.066]]
const hand=color=>thing('hand'+color,[-.62,.62,-.5,.75],p=>{
  p.fillStyle=color;trace(p,palm);p.fill()
  for(const [x,y,a,long,r] of fingers){
    p.beginPath();p.moveTo(x-sin(a)*r,y+cos(a)*r);p.lineTo(x+cos(a)*long-sin(a)*r*.8,y+sin(a)*long+cos(a)*r*.8)
    p.arc(x+cos(a)*long,y+sin(a)*long,r*.95,a+PI/2,a-PI/2,true);p.lineTo(x+sin(a)*r,y-cos(a)*r);p.fill()
  }
  for(let i=0;i<46;i++){const a=noise(i)*tau,r=.34+.24*noise(i*3);p.beginPath();p.arc(cos(a)*r,sin(a)*r+.06,.006+.016*noise(i*7),0,tau);p.fill()}
  // The paint does not take everywhere.
  p.globalCompositeOperation='destination-out'
  for(let i=0;i<150;i++){p.globalAlpha=.35+.65*noise(i*5);p.beginPath();p.arc((noise(i*11)-.5)*.9,(noise(i*13)-.35)*1.0,.004+.014*noise(i*17),0,tau);p.fill()}
})

// -------------------------------------------------------------------- weapons
// The club, 1.05 m from the upper fist to its end. Three painted rings light up while he
// draws back.
const clubs=lit=>thing('club'+lit,[-.36,1.12,-.24,.26],p=>{
  const flints=[[[.58,.11],[.70,.13],[.66,.225]],[[.78,.13],[.90,.12],[.87,.22]],[[.64,-.12],[.76,-.14],[.73,-.225]]]
  solid(p,[[wood.mid,[[-.30,-.036],[-.30,.036],[.36,.055],[.36,-.055]]],
    [wood.mid,[[.28,-.05],[.28,.05],[.52,.105],[.76,.145],[.96,.130],[1.05,.05],[1.05,-.06],[.95,-.135],[.74,-.15],[.52,-.105]]],
    [wood.dark,[[-.33,-.05],[-.33,.05],[-.27,.055],[-.27,-.055]]],...flints.map(points=>[stone.lit,points])],.045)
  face(p,wood.lit,[[.30,.02],[.52,.085],[.76,.125],[.95,.108],[.98,.065],[.74,.075],[.50,.045]])
  face(p,wood.dark,[[.30,-.03],[.52,-.09],[.76,-.132],[.95,-.115],[.99,-.06],[.76,-.082],[.50,-.052]])
  for(const [x,y,r] of [[.62,-.01,.030],[.90,.02,.036]]){fill(p,wood.dark,()=>{polygon(p,7,x,y,r*1.5,r);p.fill()});fill(p,coal,()=>{polygon(p,6,x,y,r*.8,r*.5);p.fill()})}
  for(const x of [.09,.16,.23])face(p,'#4a2d1e',[[x,-.052],[x+.012,.052],[x+.05,.054],[x+.038,-.052]])
  for(const [i,[x,r]] of [[.44,.088],[.70,.142],[.97,.125]].entries()){
    const w=.05;face(p,i<lit?'#ffcf5a':ochre,[[x-w/2,-r*.98],[x-w/2+.012,r*.98],[x+w/2+.012,r],[x+w/2,-r]])
    if(i<lit)face(p,'#fff6d2',[[x-w*.16,-r*.9],[x-w*.16+.012,r*.9],[x+w*.2+.012,r*.9],[x+w*.2,-r*.9]])
  }
})
function club(d,h,lit=0,grow=1){
  const {c}=d,tip=along(h,.98)
  hang(c,h,()=>stamp(c,clubs(lit)),{grow})
  // Pointing at the camera one sees the end of the trunk with its rings.
  const seen=clamp((h.dz-.35)/.4)
  if(!seen)return
  const r=.135*(1+.16*h.dz)*grow,flat=.35+.65*h.dz,a=atan2(h.dy,h.dx)
  c.globalAlpha*=seen
  for(const [color,k] of [[ink,1.18],[wood.mid,1],[wood.lit,.80],[wood.mid,.52],[wood.lit,.40],[wood.dark,.13]]){
    c.fillStyle=color;c.beginPath();c.ellipse(...tip,r*k*flat,r*k,a,0,tau);c.fill()
  }
}
// The shed antler of something very large: a brown beam that widens into a blade, and
// tines that bend forward and are worn white at their tips. They point the way it is
// swung. A tine is where it begins, where it bends, its tip and how thick it is. The
// long ones fork.
const tines=[[[.10,.03],[.08,.20],[.26,.36],.052],[[.52,.02],[.44,.22],[.56,.40],.056],[[.70,.07],[.66,.40],[.92,.70],.070],[[.70,.40],[.70,.52],[.62,.66],.036],[[.92,.09],[1.02,.32],[1.20,.44],.058],[[1.06,.02],[1.26,.16],[1.46,.40],.064],[[1.26,.18],[1.38,.16],[1.50,.20],.032],[[1.12,-.13],[1.24,-.18],[1.36,-.14],.044]]
const antler=()=>thing('antler',[-.42,1.53,-.33,.73],p=>{
  const beam=ribbon(spline([[-.30,.05],[-.10,.01],[.16,.0],[.40,-.06],[.60,-.10]],8),.052,.085),blade=outline([[.42,-.14],[.48,.03],[.70,.12],[.94,.13],[1.13,.02],[1.18,-.15],[1.02,-.25],[.80,-.26],[.58,-.20]])
  const path=([a,b,e])=>Array.from({length:13},(_,i)=>{const v=i/12,u=1-v;return [0,1].map(k=>u*u*a[k]+2*u*v*b[k]+v*v*e[k])})
  const spikes=tines.map(tine=>ribbon(path(tine),tine[3],.006)),burr=outline([[-.40,.0],[-.38,.13],[-.27,.15],[-.24,.05],[-.25,-.05],[-.34,-.08]])
  p.lineJoin='round';p.lineWidth=.052;p.strokeStyle=ink
  for(const points of [beam,blade,burr,...spikes]){trace(p,points);p.stroke()}
  for(const points of [...spikes,beam,blade])face(p,'#c08d54',points)
  face(p,horn.dark,burr)
  // The tips have been rubbed on trees all summer.
  for(const tine of tines){
    const [,,,wide]=tine,line=path(tine)
    face(p,horn.mid,ribbon(line.slice(4),wide*.74,.006));face(p,horn.lit,ribbon(line.slice(7),wide*.50,.006))
  }
  p.save();trace(p,blade);p.clip()
  face(p,'#8a5c34',[[.40,-.30],[1.24,-.30],[1.20,-.12],[1.0,-.185],[.78,-.185],[.56,-.13],[.40,-.16]]);face(p,'#dfb479',[[.44,.02],[.70,.12],[.94,.14],[1.14,.03],[1.10,-.01],[.92,.065],[.70,.05],[.50,-.03]])
  p.restore()
  // Blood once ran in these furrows.
  for(const [a,b,e] of [[[-.18,-.005],[.10,-.02],[.36,-.07]],[[.0,.028],[.20,.022],[.44,-.03]],[[.50,-.09],[.72,-.10],[.98,-.05]],[[.56,-.05],[.74,-.03],[.86,.02]],[[.66,-.14],[.86,-.16],[1.06,-.12]]])bone(p,'#7a4e2b',path([a,b,e]),.011,.003)
  for(const x of [-.06,.02])face(p,ochre,[[x-.012,-.062],[x,.066],[x+.036,.064],[x+.024,-.064]])
})
// A blade of flint with a strap, the elbow in the middle of its back.
const blade=()=>thing('blade',[-.20,.36,-.24,.24],p=>{
  const edge=[[-.10,-.12],[.02,-.17],[.15,-.13],[.25,-.05],[.31,.02],[.22,.08],[.12,.13],[.0,.16],[-.11,.11],[-.14,0]]
  solid(p,[[flint.mid,edge]],.045)
  face(p,flint.lit,[[-.10,.10],[.0,.145],[.12,.115],[.21,.07],[.10,.03],[-.04,.04]]);face(p,flint.dark,[[-.09,-.11],[.02,-.155],[.15,-.12],[.24,-.045],[.10,-.03],[-.05,-.04]])
  for(const [x,y,u,v] of [[.14,.10,.10,.0],[.02,.14,.03,.02],[.12,-.12,.12,-.01],[.0,-.15,.02,-.02]]){p.strokeStyle='#e8ecff';p.lineWidth=.010;p.beginPath();p.moveTo(x,y);p.lineTo(u,v);p.stroke()}
  for(const x of [-.10,-.04])face(p,'#7a4a2c',[[x,-.155],[x+.035,-.165],[x+.035,.155],[x,.145]])
})
// The hollow that a very large foot leaves behind.
const sole=()=>thing('sole',[-.62,.66,-.40,.40],p=>{
  const oval=(x,y,rx,ry,a=0)=>{p.beginPath();p.ellipse(x,y,rx,ry,a,0,tau);p.fill()}
  const print=(grow)=>{oval(-.30,-.01,.20+grow,.19+grow);oval(.0,.0,.30+grow,.15+grow);oval(.16,.0,.21+grow,.24+grow);for(const [x,y,r] of [[.46,.20,.095],[.52,.06,.075],[.51,-.06,.07],[.47,-.17,.065],[.40,-.27,.06]])oval(x,y,r+grow,r*.9+grow)}
  p.fillStyle='#a99bb4';p.save();p.translate(0,-.045);print(.02);p.restore();p.fillStyle='#2a2138';print(.012);p.fillStyle='#463b57';p.save();p.translate(.01,-.03);print(-.035);p.restore()
})
// Meat on the bone. What the bites have taken stays gone: they come from the side of his
// face, and their edge is still pink.
const bitten=[[[.60,.25,.105],[.47,.27,.100],[.34,.26,.095]],[[.26,.17,.10],[.41,.11,.125],[.58,.09,.115]]]
// Takes them out of whatever is painted, and what would be left standing between them.
function bite(p,bites,k=0){
  p.globalCompositeOperation='destination-out'
  for(const [x,y,r] of bitten.slice(0,bites).flat()){p.beginPath();p.arc(x,y,r-k,0,tau);p.fill()}
  if(bites)face(p,ink,[...bitten[bites-1],[.68,.36],[.30,.36]])
  p.globalCompositeOperation='source-over'
}
const flesh=bites=>thing('flesh'+bites,[-.40,1.10,-.36,.36],p=>{
  const chunk=(k,dx=0,dy=0)=>{p.beginPath();p.ellipse(.45+dx,dy,.33*k,.245*k,0,0,tau);p.fill()},holes=bitten.slice(0,bites).flat()
  p.fillStyle='#8d3221';chunk(1);p.fillStyle='#b9492c';chunk(.90,0,.012);p.fillStyle='#d8694a';chunk(.62,.02,.06)
  for(const x of [.24,.38,.52])face(p,'#7a2719',[[x,-.10],[x+.05,.10],[x+.085,.10],[x+.035,-.10]])
  p.globalCompositeOperation='source-atop'
  for(const [k,color] of [[.045,'#f09a74'],[.022,'#ffcfa6']])for(const [x,y,r] of holes){p.fillStyle=color;p.beginPath();p.arc(x,y,r+k,0,tau);p.fill()}
  bite(p,bites)
})
const meat=bites=>thing('meat'+bites,[-.40,1.10,-.36,.36],p=>{
  const shaft=k=>{p.fillRect(-.24,-.036-k,1.14,.072+k*2)},knobs=k=>{for(const x of [-.27,.93])for(const y of [-.050,.050]){p.beginPath();p.arc(x,y,.062+k,0,tau);p.fill()}}
  p.fillStyle=ink;shaft(.026);knobs(.026);p.fillStyle=horn.mid;shaft(0);p.fillStyle=horn.lit;p.fillRect(-.24,.004,1.14,.020);knobs(0)
  if(bites>2){
    // A few shreds are all he leaves.
    solid(p,[[[.10,.034],[.17,.080],[.22,.044],[.30,.034]],[[.40,-.034],[.47,-.072],[.55,-.034]],[[.60,.034],[.64,.066],[.72,.076],[.78,.034]]].map(points=>['#b9492c',points]),.036)
    return
  }
  // The ink goes around the meat and into the bites.
  const edge=picture(1.5*300,.72*300,q=>{
    q.translate(.40*300,.36*300);q.scale(300,-300);q.fillStyle=ink;q.beginPath();q.ellipse(.45,0,.36,.267,0,0,tau);q.fill();bite(q,bites,.028)
  })
  stamp(p,{image:edge,left:-.40,right:1.10,bottom:-.36,top:.36});stamp(p,flesh(bites))
})

// The antler comes out of the depth of the picture and grows while it goes up.
const held=h=>h.dx<-.1?.88:.58+.30*smooth(h.dy*1.1)
// Every tine scratches a line of its own into the air, on the way that hang() paints it.
// None of them goes on behind the frame `to`.
function scratches(d,to,back,life){
  if(life<=0)return
  const place=(when,[x,y])=>{const h=shaft(d,min(when,to)),grow=held(h),long=hypot(h.dx,h.dy)||1e-3,side=(1+.16*h.dz)*grow;return [h.x+h.dx*grow*x-h.dy/long*side*y,h.y+h.dy*grow*x+h.dx/long*side*y]}
  for(const [i,color] of [[1,ochre],[2,amber],[4,cream],[5,ochre],[7,rust]]){
    const far=back*(.62+.38*noise(i*3)),points=Array.from({length:10},(_,j)=>place(max(1,min(d.t,to)-far*j/9),tines[i][2]))
    face(d.c,color,ribbon(points,.050*life,.003))
  }
}

const moves={
  split(d){
    const {c,t,behind,skill,floor,k,force}=d,hit=skill.hits[0].at,down=skill.land,x=.66,size=.52+.13*force
    if(behind)chips(c,x,floor+.05,floor,t-down+1,11,{count:7+force*3,power:.95+.2*force,size:.055+.012*force,half:0})
    if(behind){
      // The stroke begins where they came over the top.
      for(const side of ['left','right'])brush(d,across(limb(d,side,'fist'),.13),.13,{back:clamp((t-hit+3.4)*1.3,.5,5),life:max(k(0),fade(t,hit-3,hit,hit+1)*.7)})
      cracks(c,x,floor,1.0+.30*force,3,(t-down)/44,8+force)
      dust(c,x,floor,(t-down)/26,{count:7+2*force,size:.17+.03*force,spread:.72+.22*force,seed:4,rise:.14})
    }
    // It bursts open under his fists and sinks back when he takes them away.
    plates(d,x,size,clamp((t-down+1)/2)*(1-smooth((t-down-9-2*force)/7)),5,7+force)
    // The heaviest one runs on under the floor, to both sides.
    if(force===2)for(let i=0;i<6;i++){
      const [px,late]=[[-.10,0],[-.40,1],[-.66,2],[1.20,0],[1.42,1],[.18,0]][i],up=clamp((t-down-late*.7+.6)/1.2)*(1-smooth((t-down-4-late)/6))
      if(up<=0||(i%2>0)!==behind)continue
      const h=(.34-.05*late)*up,w=.13,lean=(px-.55)*.16,y=floor+(behind?.05:-.03)
      solid(c,[[stone.mid,[[px-w,y],[px-w*.5+lean,y+h*.8],[px+lean,y+h],[px+w*.6+lean,y+h*.6],[px+w,y]]],[stone.lit,[[px-w,y],[px-w*.5+lean,y+h*.8],[px+lean,y+h],[px-w*.1,y]]]],.035)
    }
    if(!behind)chips(c,x,floor+.05,floor,t-down+1,11,{count:7+force*3,power:.95+.2*force,size:.055+.012*force,half:1})
  },
  roll(d){
    const {c,t,behind,skill,floor}=d,[{at,size:[wide],y}]=skill.shots
    if(behind){dust(c,.30,floor,(t-at+1)/24,{count:7,size:.15,spread:.45,seed:9});return}
    if(t>=at)return
    // Out of the floor beside him and into the hand.
    const up=smooth((t-2)/5),[x,y0]=d.at('rightHand'),near=smooth((t-at+4)/4)
    if(up<=0)return
    const r=wide/2*(.45+.55*up),px=x+(.78-x)*near*near,py=max(floor+r*.95,y0-.10+(y-y0+.10)*near*near)
    boulder(c,px,py,r,-(px-.78)/r,d.force)
    chips(c,.10,floor,floor,t-2,5,{count:5,power:.65,size:.045,colors:clay,life:24})
  },
  slab(d){
    const {c,t,behind,skill,floor,calm}=d,{at,x}=skill.shots[0]
    if(!behind)return
    // Where it will come up the floor already gives way.
    const early=fade(t,at-13,at-4,at+1)
    if(!early)return
    cracks(c,x,floor,.50+.45*early,7,.10+.2*early,7)
    for(let i=0;i<6;i++){
      const jump=calm?.4:abs(sin(t*.5+i*1.9)),r=.045*early*(.7+.6*noise(i))
      c.save();c.translate(x-.42+i*.17,floor+.03+(i%2)*.05+.14*early*jump);c.rotate(i+t*.1);c.scale(r,r)
      c.lineWidth=.5;c.lineJoin='round';c.strokeStyle=ink;trace(c,splinters[i%3]);c.stroke();face(c,i%2?stone.mid:stone.lit,splinters[i%3]);c.restore()
    }
  },
  homerun:batter, homerun2:batter,
  antler(d){
    const {c,t,behind,k,skill,floor,force}=d,h=shaft(d),at=skill.hits[0].at,on=min(smooth((t-1)/2),h.share)
    if(behind){
      dust(c,.78,floor,(t-at+4)/22,{count:6,size:.125,spread:.40,seed:6,rise:.06})
      // The strong one scratches a second time behind his back.
      const turn=force===2?at+5:99
      scratches(d,turn,6,k(0)*clamp((turn+1-t)/3));scratches(d,99,clamp(t-turn+1,.5,6),k(1))
    }
    if((h.z<-.05)===behind&&on>0){
      c.globalAlpha=on;hang(c,h,()=>stamp(c,antler()),{tilt:false,grow:held(h)*(.6+.4*on)});c.globalAlpha=1
    }
    if(!behind)chips(c,force===2?.62:.86,floor+.05,floor,t-at+2,24,{count:5,power:.95,size:.05,way:force===2?0:.2,life:30})
  },
  eat(d){
    const {c,t,behind,skill,floor,force}=d,meal=bites.slice(0,skill.gain.length),end=meal.at(-1),h=shaft(d)
    const eaten=meal.filter(at=>t>=at).length,left=force===2?eaten:min(2,eaten+(force&&eaten>1?1:0))
    // In the end the bone goes over his shoulder.
    const thrown=t-end-9
    if(thrown<0){
      // His head and his fist are in front of it, so one sees him bite.
      const on=smooth((t-2)/4)
      if(on&&behind){
        c.globalAlpha=on;hang(c,h,()=>stamp(c,meat(min(3,left))),{tilt:false,grow:.62+.38*on});c.globalAlpha=1
        // It is still hot.
        if(left<3)for(const i of [0,1]){
          const [x,y]=along(h,.82),rise=(t*.018+i*.5)%1,line=Array.from({length:8},(_,j)=>[x-.10+.16*i+.045*sin(j*.95+i*2+t*.12),y+.04+rise*.16+j*.040])
          c.globalAlpha=on*.55*sin(PI*rise);face(c,cream,ribbon(line,.026,.004));c.globalAlpha=1
        }
      }
    }else if(behind){
      // It is out of sight when the move ends, or it would vanish in the air.
      const g=shaft(d,end+9),s=thrown/60
      c.save();c.translate(g.x-.1-4.6*s,g.y+5.2*s-7*s*s);c.rotate(1.7+thrown*.42);c.globalAlpha=smooth((skill.frames-t)/6)
      c.translate(-.35,0);stamp(c,meat(min(3,left)));c.restore();c.globalAlpha=1
    }
    if(behind)return
    const [hx,hy]=d.at('head')
    meal.forEach((at,i)=>{
      const u=(t-at)/20,last=force===2&&i===2,w=last?(t-at-5)/15:u
      if(u<0||u>=1)return
      // Crumbs and juice, and what it sounds like. A match loads the parts of the font
      // that his names need, and these letters are among them. Others may not be.
      for(let j=0;j<9;j++){
        const s=(t-at)/60,a=-.5+1.9*noise(i*9+j*3),v=.8+1.5*noise(i*5+j*7),r=(.018+.024*noise(j*11+i))*(1-u**4)
        c.fillStyle=j%3?'#b9492c':cream;polygon(c,5,hx+.34+cos(a)*v*s,max(floor+.02,hy-.16+sin(a)*v*s-5*s*s),r,r*.8,j+t*.2);c.fill()
      }
      if(w>0)d.text(last?'꺼억':i?'우적우적':'우적',hx-.10-.12*w,hy+.50+.16*out(w),last?.34:.25,{color:cream,edge:coal,width:22,alpha:min(1,w*8,(1-w)*3),turn:.12-.22*(i%2)})
    })
  },
  elbow(d){
    const {c,t,behind,k,skill,floor}=d,at=skill.hits[0].at,point=limb(d,'right','elbow'),show=clamp((t-at+9)/4)*(1-smooth((t-at-11)/4))
    if(behind){
      dust(c,.48,floor,(t-at)/22,{count:6,size:.14,spread:.42,seed:8})
      brush(d,across(point,.14),.14,{back:clamp((t-at+3)*1.4,.5,5),life:max(k(0),fade(t,at-3,at,at+1)*.6)})
      return
    }
    // A blade of flint is strapped to it.
    if(!show)return
    const [x,y]=point(t),p=figure(d,t),fist=armOf(p,'right').fist,[hx,hy]=d.at('rightHand'),lead=atan2(y-(hy+fist[1]-p.rightHand[1])*.45-d.at('chest')[1]*.55,x-(hx+fist[0]-p.rightHand[0])*.45-(d.at('chest')[0]-.05)*.55)
    c.save();c.globalAlpha=show;c.translate(x,y);c.rotate(lead);c.scale(.6+.4*show,.6+.4*show);stamp(c,blade());c.restore()
  },
  stamp(d){
    const {c,t,behind,k,skill,floor}=d,at=skill.hits[0].at,x=.72,u=t-at
    if(behind){
      cracks(c,x,floor,.74,13,u/30,7)
      dust(c,x,floor,u/24,{count:8,size:.15,spread:.62,seed:12})
      // The sole of somebody much larger.
      if(u>=0&&u<26){c.save();c.translate(x,floor-.02);const s=(1.12-.12*out(u/3))*(1-smooth((u-20)/6));c.scale(s,s*.34);stamp(c,sole());c.restore()}
      return
    }
    chips(c,x,floor+.04,floor,u+1,31,{count:6,power:.78,size:.045,life:30})
    if(k(0)){const r=.42+.10*(1-k(0));arc(c,cream,x,floor+.02,r,r*.22,.045*k(0),PI*1.02,PI*1.98)}
  },
  mammoth(d){
    const {c,t,behind,k,edge,high,skill}=d,at=skill.hits[0].at
    prepare()
    if(behind){
      brush(d,across(limb(d,'right','fist'),.16),.16,{back:6,life:max(k(0),fade(t,at-5,at,at+1)*.7)})
      dust(c,-.4,d.floor,(t-5)/24,{count:7,size:.16,spread:.5,seed:15,way:-.3})
      return
    }
    // The palm is full of ochre and leaves its print on whatever it meets.
    if(!k(0))return
    const s=(.62+.12*(1-k(0)))*(1.2-.2*out((t-at+1)/2))
    c.save();c.translate(edge(0)+.06,high(0)+.02);c.rotate(-.18);c.scale(s*min(1,k(0)*1.6),s*min(1,k(0)*1.6));stamp(c,hand(ochre));c.restore()
    for(let i=0;i<9;i++){const a=-1.5+i*.38,r=.34+.30*(1-k(0))+.10*noise(i);c.fillStyle=i%3?ochre:amber;polygon(c,6,edge(0)+cos(a)*r,high(0)+sin(a)*r,.035*k(0),.028*k(0),i);c.fill()}
  },
  mammoth2(d){
    const {c,t,behind,floor,f,state}=d,p=figure(d,t),[rx,ry]=p.root,u=struck(state,f,t)
    prepare()
    if(!behind){
      // Ochre flies off his palm.
      if(t<14)for(let i=0;i<12;i++){const a=-1.7+i*.34,v=out(t/13),r=.16+.75*v*(.5+.5*noise(i));c.fillStyle=i%3?ochre:amber;polygon(c,6,.98+cos(a)*r,1.30+sin(a)*r-.5*v*v,.055*(1-v*v),.042*(1-v*v),i);c.fill()}
      // He roars, and it is painted like everything here.
      if(t>20&&t<44){
        const [hx,hy]=d.at('head')
        for(let i=0;i<3;i++){const on=fade(t,20+i*2,23+i*2,42+i),r=.25+.16*i+.02*sin(t*.55+i);for(const [color,wide] of [[ink,.105],[i%2?ochre:cream,.062]])arc(c,color,hx+.10,hy-.08,r,r,wide*on*(1-.12*i),-.62+.05*i,.50+.05*i)}
      }
      if(u>=0){
        plates(d,1.02,.86,clamp((u+1)/3)*(1-smooth((u-34)/10)),5,9)
        chips(c,1.0,floor+.2,floor,u+1,11,{count:16,power:2.1,size:.085,life:52,half:1})
        dust(c,1.02,floor,u/40,{count:5,size:.20,spread:1.5,seed:21,rise:.16})
      }
      return
    }
    if(u<0&&t>24){
      // The stone lies on the back of the animal until he reaches behind himself for it.
      const fist=['left','right'].map(side=>armOf(p,side).fist),hx=(fist[0][0]+fist[1][0])/2+rx,hy=(fist[0][1]+fist[1][1])/2+ry
      const q=lead(t),lain=[q.x-.92,2.30+q.lift],k=smooth((t-119)/7),reach=smooth((t-crash+3)/3),r=.46
      const x=lain[0]+(hx+.10*reach-lain[0])*k,y=lain[1]+(hy+(.30-.36*reach)-lain[1])*k
      boulder(c,x,max(floor+r*.9,y),r,.4-.6*k-.8*reach,1)
    }
    if(u>=0){
      cracks(c,1.02,floor,1.9,3,u/70,9)
      dust(c,1.02,floor,u/40,{count:11,size:.29,spread:1.5,seed:4,rise:.24})
      chips(c,1.0,floor+.2,floor,u+1,11,{count:16,power:2.1,size:.085,life:52,half:0})
      plates(d,1.02,.86,clamp((u+1)/3)*(1-smooth((u-34)/10)),5,9)
      // What is left of it.
      apart(c,[[-1.5,3.4,.17],[-.6,4.4,.14],[.7,4.6,.19],[1.7,3.6,.15],[2.4,2.6,.12]].map(([ahead,up,r])=>[1.0,.35,r,ahead,up]),u,floor,stone,{life:54,g:13})
    }
  },
}
// Drawn back, swung, and over the shoulder.
function batter(d){
  const {c,t,behind,k,skill,floor,f,calm}=d,h=shaft(d),at=skill.hits[0].at,part=!!skill.part
  const drawn=part?1:clamp(f.wait/skill.hold.need),lit=part?3:min(3,whole(drawn*3+.02))
  const on=part?h.share:min(smooth((t-2)/3),h.share),front=h.z+h.dz*.55>0
  if(behind){
    dust(c,.05,floor,(t-at+5)/26,{count:7+2*lit,size:.15+.03*lit,spread:.55+.14*lit,seed:3})
    if(part)cracks(c,-.40,floor,.80,19,(t-at+7)/40,7)
    // Pebbles begin to dance around his feet.
    if(drawn>.12&&!part&&t<=skill.hold.at+1)for(let i=0;i<9;i++){
      const high=calm?.05:abs(sin(d.tick*.24+i*2.1))*.22*drawn,r=.042*clamp(drawn*3)*(.7+.6*noise(i))
      c.save();c.translate(-.66+i*.16+.05*noise(i),floor+.04+high);c.rotate(i);c.scale(r,r)
      c.lineWidth=.5;c.lineJoin='round';c.strokeStyle=ink;trace(c,splinters[i%3]);c.stroke();face(c,i%3?stone.lit:amber,splinters[i%3]);c.restore()
    }
  }
  brush(d,(when,q)=>{const s=shaft(d,when),r=.76+.30*q;return [...along(s,r),s.z+s.dz*r]},.30,{back:part?7:6,steps:9,life:max(k(0),fade(t,at-4,at-1,at+1)*.45),deep:true})
  if(on>0&&front!==behind){c.globalAlpha=on;club(d,h,lit,(part?1.08:.55+.45*smooth((t-2)/3)));c.globalAlpha=1}
  // When the club goes through his own dolmen the rubble flies on by itself, see shots.
  // What falls down where it stood is painted here.
  const seat=d.state.fighters.indexOf(f),gone=d.state.fx?.findLast(e=>e.own==='slab'&&e.attacker===seat),since=gone?d.tick-gone.tick:99
  if(since<29){
    const x=(gone.x-f.x)*f.face,[px,py,still]=flight(x+.10,1.02,1.3,4.6,floor+.13,since/60,38,.15),small=1-smooth((since-23)/6)
    // The capstone tumbles behind the fighters, so that it never hides who is struck, and
    // comes to lie on its head.
    if(behind){
      dust(c,x,floor,since/29,{count:11,size:.24,spread:.70,seed:9,rise:.5})
      c.save();c.translate(px,py);c.rotate(-still*8);rock(c,0,0,.52*small,.19*small,.1,{...stone,seed:12,sides:8});c.restore()
    }else chips(c,x,.62,floor,since+1,53,{count:9,power:1.15,way:.3,size:.085,life:29})
  }
  if(!behind&&f.clean&&t>=at){
    const u=(t-at)/20,x=d.edge(0)
    chips(c,x,1.05,floor,t-at,41,{count:5+lit,power:1.05,way:1.2,size:.04,colors:wood,life:34})
    if(part&&u>=0&&u<1)d.text('딱!',x+.34+.22*out(u*2),2.20+.12*out(u*2),.50*(1.25-.25*out(u*4)),{color:'#ffd25c',edge:coal,width:20,alpha:min(1,(1-u)*3),turn:.14})
  }
}

// ---------------------------------------------------------------------- shots
const hues=[{lit:'#cfd0a8',mid:'#8f9078',dark:'#5b5c50',seed:4,sides:9},{...stone,seed:9,sides:8},{lit:'#c9c4d2',mid:'#8b8598',dark:'#545064',seed:17,sides:7}]
function boulder(c,x,y,r,turn,force){
  rock(c,x,y,r,r,turn,hues[force])
  const spot=(a,far,w,h,color)=>{c.save();c.translate(x+cos(a+turn)*r*far,y+sin(a+turn)*r*far);c.rotate(turn+a);c.fillStyle=color;polygon(c,6,0,0,r*w,r*h,.3);c.fill();c.restore()}
  if(force===0){spot(.4,.55,.30,.24,'#6f8a3f');spot(2.4,.62,.22,.17,'#83a04a');spot(4.2,.5,.20,.15,'#6f8a3f')}
  else{spot(1.0,.45,.05,.34,hues[force].dark);spot(3.4,.5,.045,.28,hues[force].dark);spot(1.5,.62,.04,.20,hues[force].dark)}
  // His hand is on everything he owns.
  c.save();c.translate(x+cos(turn+5.4)*r*.30,y+sin(turn+5.4)*r*.30);c.rotate(turn);c.scale(r*.72,r*.72);const was=c.globalAlpha;c.globalAlpha=was*.85;stamp(c,hand(ochre));c.restore()
}
const shots={
  roll({c,e,shot,age,behind,floor,force,calm}){
    const r=shot.size[0]/2,far=age*shot.vx
    if(behind){
      c.globalAlpha=.34;fill(c,'#120a14',()=>{c.beginPath();c.ellipse(0,floor+.01,r*1.05,.07,0,0,tau);c.fill()});c.globalAlpha=1
      const run=calm?0:age,grit=[1,1,1.25][force]
      for(let i=0;i<3;i++)dust(c,-r*.55,floor,((run+i*8)%24)/24,{count:3,size:.12*grit,spread:.10,way:-.42*grit,seed:i*5,rise:.16})
      return
    }
    boulder(c,0,0,r,-far/r+1,force)
    // The first blow leaves a crack in it, the next one will break it.
    if(e.hits<shot.hits){c.save();c.rotate(1-far/r);crack(c,[[-.24,.90],[.04,.44],[-.20,.06],[.14,-.34],[-.02,-.88]].map(([x,y])=>[x*r,y*r]));c.restore()}
    // Flint strikes fire wherever it touches the floor.
    if(force===2){
      const low=-floor-r
      if(low<.05)fill(c,'#ffd25c',()=>{for(let i=0;i<5;i++)shard(c,-r*.2,floor+.02,PI-.15-i*.22,.18+.20*noise(i+whole(age/3)),.018)})
    }
  },
  slab(d){(d.e.k?rubble:dolmen)(d)},
}
// A dark line that the light catches on one side.
function crack(c,line){
  c.lineCap=c.lineJoin='round'
  for(const [color,wide,off] of [[ink,.030,0],['#f1e6d2',.008,.016]]){c.strokeStyle=color;c.lineWidth=wide;c.beginPath();for(const [x,y] of line)c.lineTo(x+off,y);c.stroke()}
}
// Two stones and one across. It breaks a little with each of its four blows.
const broken=[[],[[-.10,1.18,-.02,.98],[-.02,.98,-.12,.86],[-.02,.98,.08,.90]],[[.30,1.16,.22,.96],[.22,.96,.34,.84],[-.26,.70,-.18,.44],[-.18,.44,-.28,.26]],[[-.36,1.08,-.24,.92],[.18,.72,.26,.42],[.26,.42,.16,.20],[-.18,.44,-.12,.30],[.10,1.20,.06,1.02]]]
const standing=stage=>thing('dolmen'+stage,[-.60,.60,-.05,1.28],p=>{
  const drop=stage===3?.05:0,cap=[[-.53,.80],[-.49,1.04],[-.24,1.19],[.20,1.23],[stage>1?.42:.48,1.10-(stage>1?.04:0)],[.54,.86],[.22,.78],[-.22,.76]].map(([x,y])=>[x,y-drop*(x+.5)*1.6])
  solid(p,[['#3a3033',[[-.20,0],[-.20,.80],[.18,.80],[.18,0]]],[stone.mid,[[-.41,0],[-.37,.82],[-.13,.84],[-.09,0]]],[stone.mid,[[.10,0],[.12,.82-drop],[.36,.84-drop],[.42,0]]],[stone.mid,cap]],.05)
  face(p,stone.lit,[[-.38,.02],[-.35,.80],[-.27,.80],[-.29,.02]]);face(p,stone.lit,[[.13,.02],[.15,.78-drop],[.22,.79-drop],[.21,.02]])
  face(p,stone.dark,[[-.17,.0],[-.18,.80],[-.14,.80],[-.10,0]]);face(p,stone.dark,[[.33,.0],[.30,.80-drop],[.35,.80-drop],[.41,0]])
  face(p,stone.lit,[cap[1],cap[2],cap[3],[.26,1.10-drop],[-.22,1.08],[-.46,1.0]]);face(p,stone.dark,[cap[0],[-.46,.86],[.10,.84-drop],[.52,.90-drop],cap[5],cap[6],cap[7]])
  // Moss, a hand, and seven hollows somebody has counted stars with.
  for(const [x,y,w] of [[-.34,1.10,.12],[.05,1.20,.16],[-.30,.80,.08]]){p.fillStyle='#758f45';polygon(p,7,x,y-drop,w,.036,.2);p.fill();p.fillStyle='#94ad5a';polygon(p,7,x-.02,y+.012-drop,w*.6,.018,.2);p.fill()}
  for(const [x,y] of [[-.32,.98],[-.22,1.0],[-.13,.97],[-.04,.95],[.02,.90],[.13,.91],[.12,.98]]){p.fillStyle='#4d4340';p.beginPath();p.arc(x+.05,y+.045-drop,.016,0,tau);p.fill()}
  p.save();p.translate(-.25,.46);p.rotate(.12);p.scale(.24,.24);stamp(p,hand(ochre));p.restore()
  for(const [x,y,u,v] of broken.slice(1,stage+1).flat())crack(p,[[x,y-drop],[(x+u)/2+.025,(y+v)/2-drop],[u,v-drop]])
})
// With the last one it comes down in the pieces that the cracks have drawn. A row is
// [corners, ahead, up, turn], in metres and radians per second.
const ruins=[
  [[[-.39,.42],[-.28,.34],[-.18,.44],[-.115,.55],[-.09,0],[-.41,0]],-.25,0,.4],[[[.11,.32],[.25,.42],[.39,.38],[.42,0],[.10,0]],.25,0,-.4],
  [[[-.37,.82],[-.13,.84],[-.115,.55],[-.18,.44],[-.28,.34],[-.39,.42]],-1.0,.6,2.6],[[[.12,.77],[.36,.79],[.39,.38],[.25,.42],[.11,.32]],1.0,.6,-2.8],
  [[[-.53,.80],[-.49,1.04],[-.24,1.17],[-.10,1.18],[-.02,.98],[-.12,.86],[-.16,.74],[-.22,.74]],-.7,1.7,2.2],[[[.31,1.10],[.42,.99],[.54,.78],[.34,.75],[.34,.80],[.22,.93]],1.2,1.5,-4.4],
  [[[-.10,1.18],[.20,1.17],[.31,1.10],[.22,.93],[.34,.80],[.34,.75],[.22,.72],[-.16,.74],[-.12,.86],[-.02,.98]],.1,2.1,-1.3]]
const ruin=ruins.map(([points],i)=>{
  const [xs,ys]=[0,1].map(k=>points.map(q=>q[k]))
  return ()=>thing('ruin'+i,[min(...xs)-.05,max(...xs)+.05,min(...ys)-.05,max(...ys)+.05],p=>{
    p.lineJoin='round';p.lineWidth=.07;p.strokeStyle=ink;trace(p,points);p.stroke();p.clip();stamp(p,standing(3))
  })
})
function dolmen({c,e,shot,age,behind,floor,state,calm}){
  // Its own stage of ruin, and a jolt for as long as the last blow rings in it.
  const stage=clamp(4-e.hits,0,3),hit=state.fx?.findLast(n=>n.type==='clash'&&abs(n.x-e.x)<.9&&state.tick-n.tick<10),since=hit?state.tick-hit.tick:99
  // It comes out of the floor, and goes back there when its time is over.
  const rise=1.30*(1-out(age/7)+clamp((age-shot.life+24)/24)**2)
  if(behind){
    // What will become of it is painted with it, long enough for the rehearsal to notice.
    if(age<9){standing(1);standing(2);for(const piece of ruin)piece()}
    c.globalAlpha=.36;fill(c,'#120a14',()=>{c.beginPath();c.ellipse(0,floor+.01,.62,.09,0,0,tau);c.fill()});c.globalAlpha=1
    c.save()
    c.beginPath();c.rect(-1,floor,2,2.4);c.clip()
    c.translate(calm||since>9?0:.022*sin(since*2.4)*(1-since/10),floor-rise);stamp(c,standing(stage));c.restore()
    cracks(c,0,floor,.72,7,.10+min(.40,age/200),8)
    dust(c,0,floor,age/28,{count:10,size:.20,spread:.95,seed:6,rise:.14})
    chips(c,0,floor+.05,floor,age,17,{count:10,power:1.05,size:.06,half:0})
    return
  }
  chips(c,0,floor+.05,floor,age,17,{count:10,power:1.05,size:.06,half:1})
  if(since<30)chips(c,(hit.x-e.x)*e.dir,hit.y-e.y,floor,since+1,hit.tick%50,{count:6,power:.75,size:.055,life:30})
}
// What his club makes of it: the capstone and a handful of rocks, [x, y, radius]. The
// second and the fourth are the hindmost, see apart().
const strewn=[[.26,-.26,.14],[-.20,.24,.15],[.24,.22,.19],[-.26,-.22,.17],[0,0,.24]]
function rubble({c,e,age,behind,floor}){
  if(behind){
    for(let i=0;i<3;i++)dust(c,-.30,-.42+.28*i,((age+i*6)%18)/18,{count:3,size:.17,spread:.16,way:-.7,seed:i*5})
    return
  }
  fill(c,cream,()=>{for(let i=0;i<5;i++){c.globalAlpha=.7;shard(c,-.35,(i/4-.5)*.8,PI,.5+.6*noise(i),.016)}})
  c.globalAlpha=1
  for(const [i,[x,y,r]] of strewn.entries())
    rock(c,x+.03*sin(age*.4+i),y+.03*cos(age*.5+i*2),r,r*.88,-age*(.16+.05*i)+i,{...stone,seed:i*3+2,sides:7})
}

// What is left of them. Stone does not vanish in the air.
const gone={
  roll({c,e,shot,force,t,broken,eaten,behind,floor}){
    const r=shot.size[0]/2,on=abs(e.vx)*20,power=broken?1:.55
    // Whoever drinks shots drinks this one as well.
    if(eaten){if(!behind&&t<8)boulder(c,0,0,r*(1-(t+1)/9),t*.5,force);return}
    if(behind)dust(c,0,floor,(t+1)/26,{count:8,size:.17,spread:.62,seed:e.n,rise:.30,way:.10+on*.06})
    else chips(c,0,floor+r,floor,t+1,e.n*7,{count:7,power:.9*power,way:on*.3,size:.060,colors:hues[force],life:30})
    // Those in front are the ones that fly back to him, they hide nobody.
    apart(c,[[.12,.42,.56,.3,2.7],[-.44,.28,.52,-1.0,2.1],[.44,.02,.54,1.1,1.8],[-.46,-.34,.46,-1.7,1.2],[.40,-.42,.46,1.8,1.0],[-.06,-.30,.50,-.4,.8]]
      .map(([x,y,k,ahead,up])=>[x*r,y*r,k*r,on+ahead*power,up*power]),t,floor,hues[force],{half:behind?0:1})
  },
  slab({c,e,t,broken,behind,floor,state}){
    if(e.k){
      if(behind)dust(c,0,floor,(t+1)/28,{count:8,size:.18,spread:.70,seed:e.n,rise:.35,way:.4})
      else chips(c,0,0,floor,t+1,e.n*7,{count:8,power:1.1,way:.8,size:.075,life:30})
      return apart(c,strewn.map(([x,y,r])=>[x,y,r,1.6+x*5,1.8+y*4]),t,floor,stone,{half:behind?0:1})
    }
    // Its time was over: only the floor has to close.
    if(!broken)return behind?cracks(c,0,floor,.72,7,.5+(t+1)/40,8):undefined
    const last=state.fx.findLast(n=>n.type==='clash'&&abs(n.x-e.x)<.9),push=last&&(last.x-e.x)*e.dir<0?.5:-.5
    if(!behind)return chips(c,0,floor+.55,floor,t+1,e.n*7,{count:12,power:1.15,way:push,size:.075,life:30,half:1})
    cracks(c,0,floor,.72,7,.5+(t+1)/60,8)
    dust(c,0,floor,(t+1)/30,{count:12,size:.27,spread:1.0,seed:e.n,rise:.40})
    chips(c,0,floor+.55,floor,t+1,e.n*7,{count:12,power:1.15,way:push,size:.075,life:30,half:0})
    // The floor takes back what lies on it.
    c.save();c.beginPath();c.rect(-2.4,floor,4.8,3);c.clip()
    for(const [i,[,ahead,up,turn]] of ruins.entries()){
      const piece=ruin[i](),x=(piece.left+piece.right)/2,y=(piece.bottom+piece.top)/2,[px,py,still]=flight(x,floor+y,ahead+push,up,floor+(piece.top-piece.bottom)*.32,t/60,20,.2)
      c.save();c.translate(px,py-.5*smooth((t-19)/10));c.rotate(turn*still);c.translate(-x,-y);stamp(c,piece);c.restore()
    }
    c.restore()
  },
}

// ------------------------------------------------------------------ cave paint
// The figures of the wall are flat ochre with a line of charcoal around them, painted
// once in every phase of their run.
const chalk='#f6e2b8', dark='#4e1c13', red='#a83a1c'
const coats=[
  {main:'#a8522a',clouds:['#7d3518','#c9783a','#8e4422','#dd9450'],hair:['#5e2a18','#7d3518','#a8522a','#3a1c14'],far:'#6b2f1a',line:'#241512'},
  {main:'#7c3a22',clouds:['#5c2718','#96502c','#4a2016','#a8622f'],hair:['#43201a','#5c2718','#7c3a22','#2c1613'],far:'#4a2217',line:'#1c100e'},
  {main:'#96391d',clouds:['#6e2413','#b5532a','#7d2c16','#c56a34'],hair:['#54190f','#6e2413','#96391d','#2f1410'],far:'#5a2013',line:'#1f110f'}]
// A closed soft line through the middles between its corners.
function outline(corners,step=.03){
  const n=corners.length,mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2],points=[]
  corners.forEach((b,i)=>{
    const a=mid(corners[(i+n-1)%n],b),e=mid(b,corners[(i+1)%n]),m=max(2,Math.ceil((hypot(a[0]-b[0],a[1]-b[1])+hypot(b[0]-e[0],b[1]-e[1]))/step))
    for(let j=0;j<m;j++){const v=j/m,u=1-v;points.push([0,1].map(k=>u*u*a[k]+2*u*v*b[k]+v*v*e[k]))}
  })
  return points
}
function spline(points,steps=8){
  const line=[],g=i=>points[clamp(i,0,points.length-1)]
  for(let k=0;k<points.length-1;k++)for(let j=0;j<steps;j++){
    const u=j/steps
    line.push([0,1].map(a=>{const [p,q,r,s]=[g(k-1)[a],g(k)[a],g(k+1)[a],g(k+2)[a]];return .5*(2*q+(r-p)*u+(2*p-5*q+4*r-s)*u*u+(3*q-p-3*r+s)*u**3)}))
  }
  return [...line,points.at(-1)]
}
// A band along a line, half as wide as a at its beginning and as b at its end.
function ribbon(points,a,b){
  const n=points.length-1,side=s=>points.map(([x,y],i)=>{const p=points[max(0,i-1)],q=points[min(n,i+1)],far=hypot(q[0]-p[0],q[1]-p[1])||1,w=(a+(b-a)*i/n)*s;return [x-(q[1]-p[1])/far*w,y+(q[0]-p[0])/far*w]})
  return [...side(1),...side(-1).reverse()]
}
const bone=(p,color,points,a,b)=>face(p,color,ribbon(points,a,b))
// Charcoal swells, thins out and leaves grains beside the line.
function char(p,points,wide,color,seed=0){
  const swell=x=>{const i=whole(x),k=smooth(x-i);return noise(seed+i)*(1-k)+noise(seed+i+1)*k}
  p.fillStyle=p.strokeStyle=color;p.lineCap='round'
  for(let i=1;i<points.length;i++){
    const [x,y]=points[i-1],[u,v]=points[i]
    if(hypot(x-u,y-v)>wide*6)continue
    p.lineWidth=wide*(.45+.75*swell(i*.17));p.globalAlpha=.86;p.beginPath();p.moveTo(x,y);p.lineTo(u,v);p.stroke()
    if(i%2){const a=noise(seed+i)*tau,r=wide*(.3+.6*noise(seed+i*3));p.globalAlpha=.7;p.beginPath();p.arc(u+cos(a)*r,v+sin(a)*r,wide*.17*(.4+noise(i*7)),0,tau);p.fill()}
  }
  p.globalAlpha=1
}
const around=points=>[...points,points[0]]
// Ochre blown onto the rock has soft clouds in it, and grains that did not hold.
function light(p,x,y,r,color,strength){const g=p.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color+strength);g.addColorStop(1,color+'00');p.fillStyle=g;p.fillRect(x-r,y-r,r*2,r*2)}
function pigment(p,points,[main,...clouds],seed=0,many=40){
  const xs=points.map(q=>q[0]),ys=points.map(q=>q[1]),left=min(...xs),bottom=min(...ys),wide=max(...xs)-left,high=max(...ys)-bottom
  p.save();trace(p,points);p.clip();p.fillStyle=main;p.fillRect(left,bottom,wide,high)
  for(let i=0;i<many;i++)light(p,left+wide*noise(seed+i*3.1),bottom+high*noise(seed+i*7.3),high*(.12+.20*noise(seed+i*5.7)),clouds[i%clouds.length],'a0')
  p.restore()
}
function worn(p,left,right,bottom,top,many,size,seed=0){
  p.globalCompositeOperation='destination-out'
  for(let i=0;i<many;i++){p.globalAlpha=.2+.6*noise(seed+i*5);p.beginPath();p.arc(left+(right-left)*noise(seed+i*11.3),bottom+(top-bottom)*noise(seed+i*13.7),size*(.3+noise(seed+i*17)),0,tau);p.fill()}
  p.globalCompositeOperation='source-over';p.globalAlpha=1
}
function strand(p,color,x,y,a,long,wide){
  const u=cos(a),v=sin(a),ex=x+u*long+v*long*.12,ey=y+v*long
  p.fillStyle=color;p.beginPath();p.moveTo(x-u*wide,y-v*wide)
  p.quadraticCurveTo(x+u*long*.4-v*wide*1.6,y+v*long*.4+u*wide*1.6,ex,ey);p.quadraticCurveTo(x+u*long*.4+v*wide*1.6,y+v*long*.4-u*wide*1.6,x-u*wide,y-v*wide);p.fill()
}

// ------------------------------------------------------------------ the animals
// A metre is a metre. Between the head and the hump of a mammoth, at 0, 1.76, is the
// place to sit. Its hair hangs over the tops of the legs.
const thigh=.48, shin=.40, hoof=.13
const back=[[1.14,1.46],[1.18,1.80],[1.08,2.12],[.88,2.40],[.54,2.42],[.32,2.16],[.20,1.80],[-.06,1.74],[-.34,1.98],[-.62,2.08],[-1.0,1.98],[-1.46,1.76],[-1.86,1.50],[-2.08,1.10],[-2.02,.74],[-1.66,.60],[-1.0,.56],[-.3,.54],[.22,.60],[.48,.82],[.62,1.04],[.84,1.04],[1.02,1.20]]
function hide(p,coat,marks){
  const {main,clouds,hair,line}=coats[coat],points=outline(back),seed=coat*7
  for(let row=0;row<3;row++)for(let i=0;i<44;i++){const u=(i+.6*noise(seed+i+row*50))/44;strand(p,hair[(i+row)%4],-1.98+2.36*u,.80+.06*sin(u*3)-.03*row,-PI/2-.25+.35*noise(i*3+row),.34+.22*noise(i*7+row*9),.045)}
  pigment(p,points,[main,...clouds],seed,22)
  p.save();trace(p,points);p.clip()
  for(const [x,y,r,color,a] of [[-.7,2.1,.75,'#3d170d','88'],[.72,2.5,.62,'#3d170d','88'],[-1.9,1.5,.6,'#3d170d','55'],[.9,1.45,.42,'#ffc070','66'],[-.5,.85,.80,'#ffb060','44'],[-1.4,.85,.6,'#ffb060','33']])light(p,x,y,r,color,a)
  for(let i=0;i<170;i++){p.globalAlpha=.55;strand(p,hair[i%4],-1.98+2.5*noise(seed+i*3.3),.70+1.2*noise(seed+i*5.9),PI+1.1+.5*noise(i),.16+.13*noise(i*3),.016)}
  p.restore();p.globalAlpha=1
  if(marks){
    // This one has been painted before, by somebody who liked him.
    p.strokeStyle=chalk;p.lineCap='round';p.globalAlpha=.9;p.lineWidth=.045
    for(let i=0;i<44;i++){if(noise(i)<.12)continue;p.beginPath();for(const j of [i,i+1])p.lineTo(-1.42+cos(j*.32)*(.0075*j+.02),1.24+sin(j*.32)*(.0075*j+.02));p.stroke()}
    p.fillStyle=chalk;for(let i=0;i<9;i++){p.beginPath();p.ellipse(-.98+i*.13,1.62+.05*sin(i),.036,.030,0,0,tau);p.fill()}
    p.globalAlpha=1
  }
  char(p,around(points),.062,line,seed)
  for(let i=0;i<34;i++)strand(p,hair[1+i%2],-1.8+.066*i,.72+.34*noise(i*5),-PI/2-.2+.4*noise(i),.24+.20*noise(i*3),.034)
  for(let i=0;i<14;i++)strand(p,hair[i%2?3:0],.50+.034*i,2.34+.05*sin(i*.24),PI*.62+.05*i,.20+.10*noise(i),.030)
  for(let i=0;i<14;i++)strand(p,hair[i%2?3:0],-.90+.045*i,2.0,PI*.70,.13+.09*noise(i*3),.026)
  for(let i=0;i<5;i++)strand(p,hair[3],-2.02-.01*i,1.12+.02*i,-PI/2-.45-.06*i,.52-.04*i,.028)
  const ear=outline([[.48,1.80],[.34,1.74],[.27,1.50],[.40,1.34],[.56,1.42],[.63,1.66]]);pigment(p,ear,[clouds[0],hair[0]],3,8);char(p,around(ear),.040,line,9)
  p.fillStyle=line;p.beginPath();p.ellipse(.87,1.72,.062,.052,.2,0,tau);p.fill();p.fillStyle='#ffe2a0';p.beginPath();p.arc(.887,1.737,.021,0,tau);p.fill()
  char(p,Array.from({length:9},(_,i)=>[.76+.027*i,1.84+.016*sin(i*.6)]),.036,line,4)
}
const curve=spline([[.90,1.24],[1.08,.98],[1.34,.84],[1.66,.86],[1.90,1.04],[2.02,1.32],[1.98,1.58]])
function ivory(p,line){
  const points=ribbon(curve,.105,.016)
  face(p,'#f3deb4',points);p.save();trace(p,points);p.clip();bone(p,'#c99d62',curve.map(([x,y])=>[x,y-.045]),.06,.01);bone(p,'#fffaea',curve.map(([x,y])=>[x-.01,y+.05]),.035,.008);p.restore()
  char(p,around(points),.032,line,2)
}
// A leg is a thigh, a shin and a foot, each of them hangs from 0, 0.
function shank(p,part,color,line){
  if(part===2){
    const points=outline([[-.17,.08],[.15,.08],[.24,-.03],[.24,-hoof],[-.20,-hoof],[-.20,-.03]],.02)
    face(p,color,points);char(p,points.filter(([,y])=>y<.02),.048,line,3)
    p.fillStyle=chalk;for(let i=0;i<3;i++){p.beginPath();p.ellipse(.03+i*.080,-hoof+.045,.032,.040,0,0,tau);p.fill()}
    return
  }
  const [w,v,long]=part?[.165,.155,shin]:[.23,.17,thigh],side=(s,n)=>Array.from({length:11},(_,i)=>[s*(w+(v-w)*i/10)*(1+.05*sin(i*n)),-long*i/10])
  const left=side(-1,.7),right=side(1,.6)
  face(p,color,[...left,...[...right].reverse()]);for(const [y,r] of [[0,w],[-long,v]]){p.beginPath();p.arc(0,y,r,0,tau);p.fill()}
  char(p,left,.048,line,5);char(p,right,.048,line,8)
}
// Where a foot is in its step, u from 0 to 1: half of it on the floor, half in the air.
const step=(u,far,high)=>{u-=whole(u);return u<.5?[far*(1-4*u),0]:[far*(4*u-3),high*sin((u-.5)*tau)]}
function legs(phase,draw,{far=.52,high=.32,lift=0}={}){
  for(const [hx,up,late,away] of [[-1.48,.07,.06,1],[.36,.07,.60,1],[-1.60,0,.30,0],[.20,0,.84,0]]){
    const [fx,fy]=step(phase+late,far,high),hy=.93+lift,dy=fy+hoof-hy,r=clamp(hypot(fx,dy),.12,thigh+shin-.002),a=atan2(dy,fx),k=a+acos(clamp((thigh**2+r*r-shin**2)/(2*thigh*r),-1,1))
    const jx=hx+cos(k)*thigh,jy=hy+sin(k)*thigh,ex=hx+cos(a)*r,ey=hy+sin(a)*r
    draw(1,away,jx,jy+up,atan2(ey-jy,ex-jx)+PI/2);draw(0,away,hx,hy+up,k+PI/2);draw(2,away,ex,ey+up,-fy*1.9)
  }
}
const curls=[[[1.02,1.52],[1.26,1.24],[1.34,.86],[1.30,.50],[1.44,.34],[1.60,.42]],[[1.04,1.56],[1.34,1.44],[1.58,1.58],[1.66,1.92],[1.60,2.22],[1.74,2.40]]]
function trunk(p,raised,coat){
  const {main,hair,line}=coats[coat],path=spline(curls[0].map((q,i)=>q.map((v,a)=>v+(curls[1][i][a]-v)*raised)),6),skin=ribbon(path,.17,.055),n=path.length
  face(p,main,skin);p.strokeStyle=hair[0];p.lineWidth=.022;p.globalAlpha=.7
  for(let i=2;i<n-1;i+=2){const [x,y]=path[i],w=.15-.10*i/n,a=atan2(path[i+1][1]-y,path[i+1][0]-x);p.beginPath();p.moveTo(x-sin(a)*w,y+cos(a)*w);p.lineTo(x+sin(a)*w*.3,y-cos(a)*w*.3);p.stroke()}
  p.globalAlpha=1;char(p,skin.slice(0,n),.045,line,1);char(p,skin.slice(n),.045,line,6);char(p,[skin[n-1],skin[n]],.045,line,2)
}
// The parts of a mammoth, the lead has marks on his hide. colossus() puts them together.
const ivories=()=>thing('ivory',[.7,2.2,.6,1.8],p=>ivory(p,coats[0].line),170)
const coated=coat=>thing('hide'+coat,[-2.6,1.7,.1,2.8],p=>hide(p,coat,!coat),coat?130:170)
const leg=(coat,part,away)=>thing('leg'+coat+part+away,[-.32,.36,-.70,.30],p=>shank(p,part,away?coats[coat].far:coats[coat].main,coats[coat].line),coat?130:170)
const nose=(coat,raised)=>{const n=Math.round(clamp(raised)*6);return thing('nose'+coat+n,[.75,1.95,.15,2.6],p=>trunk(p,n/6,coat),coat?130:170)}
// Four thin legs in a gallop.
function hooves(p,phase,color,shade,[behind,before],reach,wide,far,high){
  for(const [hx,late,away] of [[behind+.06,.10,1],[before+.05,.62,1],[behind,0,0],[before,.52,0]]){
    const [fx,fy]=step(phase+late,far,high),hy=reach*.97,r=min(hypot(fx,fy-hy),reach-.002),a=atan2(fy-hy,fx),k=a+(hx<0?-1:1)*acos(clamp(r/reach,-1,1))*.9
    const ex=hx+cos(a)*r,ey=hy+sin(a)*r
    bone(p,away?shade:color,spline([[hx,hy+.12],[hx+cos(k)*reach/2,hy+sin(k)*reach/2],[ex,ey]],5),wide,wide*.36);bone(p,dark,[[ex-.02,ey+.05],[ex+.07,ey-.01]],wide*.42,wide*.30)
  }
}
// Seen from far away a whole mammoth is one picture, in one of six phases.
const distant=(coat,step)=>{
  const n=whole((step-whole(step))*6)%6
  return thing('distant'+coat+n,[-2.6,2.3,-.25,2.9],p=>{p.scale(1,-1);colossus(p,{x:0,y:0,size:1,step:n/6,coat})},60)
}
const small={
  deer:{box:[-1.4,1.4,-.1,2.9],legs:(p,phase,near)=>hooves(p,phase,near?'#7f2a15':red,dark,[-.58,.42],.86,.085,.58,.34),body(p,near){
    const coat=near?['#7f2a15','#5a1b10','#a34a22']:[red,'#7d2413','#cf6a2c']
    const skin=outline([[-.78,.92],[-.70,1.10],[-.30,1.12],[.08,1.07],[.40,1.20],[.56,1.48],[.66,1.70],[.84,1.76],[1.08,1.60],[1.04,1.50],[.84,1.50],[.74,1.30],[.60,.98],[.44,.80],[.02,.86],[-.36,.90],[-.56,.74],[-.76,.76]])
    pigment(p,skin,coat,4,16);char(p,around(skin),.030,dark,3)
    for(const [dx,tone] of [[.08,dark],[0,'#6b2415']]){
      const beam=spline([[.74+dx,1.76],[.62+dx,1.98],[.40+dx,2.16],[.34+dx,2.44],[.50+dx,2.66]],6);bone(p,tone,beam,.036,.016)
      for(const [i,u,v] of [[4,.96,2.02],[9,.66,2.30],[13,.10,2.40],[18,.62,2.56],[20,.22,2.66]])bone(p,tone,[beam[i],[(beam[i][0]+u+dx)/2,(beam[i][1]+v)/2-.03],[u+dx,v]],.028,.010)
    }
    p.fillStyle=dark;p.beginPath();p.arc(.86,1.66,.028,0,tau);p.fill();bone(p,coat[0],[[-.76,1.02],[-.92,1.10]],.05,.02);worn(p,-1,1.2,0,2.7,60,.022)
  }},
  bison:{box:[-1.5,1.5,-.1,2.0],legs:(p,phase)=>hooves(p,phase,'#6a2a18','#3a1610',[-.76,.44],.72,.105,.46,.24),body(p){
    const skin=outline([[-1.0,.80],[-.92,1.10],[-.5,1.24],[-.05,1.40],[.34,1.74],[.74,1.62],[.98,1.34],[1.18,1.06],[1.12,.86],[.92,.80],[.74,.58],[.50,.62],[.0,.66],[-.45,.76],[-.80,.62]]),color='#6a2a18',deep='#2a1310'
    pigment(p,skin,[color,'#3f170e','#9a4a26'],8,18);for(let i=0;i<26;i++)strand(p,i%2?'#3a1610':color,.30+.6*noise(i),.76+.16*noise(i*3),-PI/2-.3,.28+.12*noise(i*5),.035)
    char(p,around(skin),.034,deep,6);bone(p,chalk,spline([[.86,1.42],[1.06,1.52],[1.12,1.72],[1.02,1.86]],5),.045,.012)
    p.fillStyle=deep;p.beginPath();p.arc(1.0,1.16,.032,0,tau);p.fill();bone(p,'#3a1610',[[-1.0,1.0],[-1.18,.84],[-1.14,.60]],.035,.018);worn(p,-1.2,1.3,0,1.9,60,.022,7)
  }},
  // `more` 1: the spear has left the hand.
  hunter:{box:[-.8,1.1,-.1,1.5],legs(p,phase,more){
    const hip=[0,.50],neck=[.10,.86]
    for(const [late,tone] of [[.5,'#7a2a17'],[0,dark]]){
      const [fx,fy]=step(phase+late,.34,.24),r=min(hypot(fx,fy-.5),.515),a=atan2(fy-.5,fx),k=a+acos(clamp(r/.52,-1,1))*.95,ex=cos(a)*r,ey=.5+sin(a)*r
      bone(p,tone,spline([hip,[cos(k)*.26,.5+sin(k)*.26],[ex,ey]],5),.062,.026);bone(p,tone,[[ex-.02,ey+.01],[ex+.10,ey]],.026,.016)
    }
    bone(p,dark,spline([hip,[.03,.68],neck],5),.060,.085);p.fillStyle=dark;p.beginPath();p.ellipse(.17,1.0,.082,.092,0,0,tau);p.fill()
    for(let i=0;i<4;i++)bone(p,i%2?red:dark,[[.12,1.06],[.02-.05*i,1.18-.03*i]],.020,.008)
    bone(p,dark,spline([neck,[.30,.76],[.42,.80+.10*sin(phase*tau)]],5),.040,.024)
    if(more)bone(p,dark,spline([neck,[.30,1.0],[.46,.92]],5),.042,.024)
    else{bone(p,dark,spline([neck,[-.16,.92],[-.10,1.12]],5),.042,.026);pike(p,-.62,1.08)}
    face(p,red,[[-.09,.56],[.10,.58],[.07,.42],[-.08,.40]]);worn(p,-.7,1,0,1.2,36,.012,3)
  }},
  bird:{box:[-.6,.7,-.4,.9],legs(p,phase){
    const y=.18*sin(phase*tau)
    bone(p,'#7a2a17',spline([[.02,.03],[-.10,.20+y],[-.30,.22+y*2.2]],5),.050,.012);bone(p,dark,spline([[-.30,-.02],[-.05,0],[.18,.03],[.40,.12]],5),.018,.022)
    p.fillStyle=dark;p.beginPath();p.ellipse(-.02,.01,.16,.062,.08,0,tau);p.fill();p.beginPath();p.arc(.42,.13,.034,0,tau);p.fill();bone(p,red,[[.44,.13],[.56,.12]],.014,.004)
    bone(p,dark,spline([[.05,.02],[-.02,.22+y],[-.22,.30+y*2.2]],5),.060,.014);worn(p,-.4,.6,-.2,.6,14,.010,5)
  }},
}
function pike(p,x,y){bone(p,dark,[[x,y],[x+1.4,y+.08]],.026,.020);face(p,red,[[x+1.36,y+.165],[x+1.68,y+.09],[x+1.36,y+.005]]);face(p,chalk,[[x,y+.07],[x+.24,y+.06],[x+.20,y-.02],[x-.06,y-.06]])}
const beast=(kind,phase,more=0)=>{
  const n=whole((phase-whole(phase))*6)%6,{box,legs,body}=small[kind]
  return thing(kind+n+more,box,p=>{legs(p,n/6,more);if(body)stamp(p,thing(kind+'body'+more,box,p=>body(p,more),110))},110)
}

// ------------------------------------------------------------------- the cave
// All of it is painted as if he looked to the right and mirrored for the other seat.
const sheet=(key,wide,high,paint)=>{if(!things.has(key))things.set(key,picture(wide,high,paint));return things.get(key)}
const put=(c,image,x,y,size,turn=0,wide=size)=>{c.save();c.translate(x,y);c.rotate(turn);c.scale(wide,-size);stamp(c,image);c.restore()}
// A wall of rock that can go on for ever, with what others have painted there before.
// Three strips make it up, all of it at once would take too long for an image. They
// overlap a little, or a gap would show between them.
const tile=1200, strip=tile/3
const wall=n=>sheet('wall'+n,strip+2,500,p=>{
  p.translate(-n*strip,0)
  const nx=24,ny=9,cw=tile/nx,ch=460/ny
  const corner=(i,j)=>{const k=(i+nx)%nx,n=k*13+j*37;return [i*cw+(noise(n)-.5)*cw*.9,j*ch+(j?(noise(n*3)-.5)*ch*.9:0),(sin(k/nx*tau*2+j*.7)+sin(k/nx*tau*5-j)*.6+noise(n*7)*1.6)*20]}
  for(let j=0;j<ny;j++)for(let i=-1;i<=nx;i++){
    const [a,b,q,r]=[corner(i,j),corner(i+1,j),corner(i,j+1),corner(i+1,j+1)]
    for(const [u,v,z] of (i+j)%2?[[a,b,q],[b,r,q]]:[[a,b,r],[a,r,q]]){
      const e=v.map((x,k)=>x-u[k]),g=z.map((x,k)=>x-u[k]),n=[e[1]*g[2]-e[2]*g[1],e[2]*g[0]-e[0]*g[2],e[0]*g[1]-e[1]*g[0]],far=hypot(...n)
      const tone=clamp((n[2]*.80+n[1]*.50+n[0]*.32)/far*1.25-.35);p.fillStyle=p.strokeStyle=blend('#6b4430','#d9a874',tone);p.lineWidth=1.2;p.beginPath();for(const [x,y] of [u,v,z])p.lineTo(x,y);p.closePath();p.fill();p.stroke()
    }
  }
  // Water has run down here, and the rock has split.
  for(let i=0;i<26;i++){
    const x=30+1140*noise(i*3),w=3+9*noise(i*7),long=150+260*noise(i*11),g=p.createLinearGradient(0,0,0,long),tone=i%3?'#2a150f':'#f0d2a4'
    g.addColorStop(0,tone+(i%3?'80':'50'));g.addColorStop(1,tone+'00');face(p,g,[[x-w*1.6,0],[x+w*1.6,0],[x+w*.7,long*.5],[x+w*.3,long],[x-w*.3,long],[x-w*.9,long*.5]])
  }
  for(let i=0;i<9;i++){
    let x=70+1040*noise(i*5+2),y=30+250*noise(i*7);const points=[[x,y]]
    for(let j=0;j<16;j++){x+=(noise(i*31+j)-.5)*22;y+=6+8*noise(i*17+j);points.push([x,y])}
    char(p,points,3.2,'#2c1710',i)
  }
  const old=(run,x,y,size,turn=0)=>{p.save();p.translate(x,y);p.rotate(turn);p.scale(size,-size);p.globalAlpha=.62;run(p);p.restore();p.globalAlpha=1}
  for(const [x,y,size,turn] of [[78,300,54,-.2],[130,262,46,.15],[184,312,50,.1],[640,150,44,-.1],[694,118,50,.2],[1090,280,54,0],[1142,322,46,-.25],[930,96,40,.1]])old(q=>stamp(q,hand('#8e3420')),x,y,size,turn)
  p.fillStyle='#7a2a17';p.globalAlpha=.7
  for(let i=0;i<22;i++){p.beginPath();p.arc(380+(i%11)*19,(i>10?118:96)+4*sin(i),5.2-.2*(i%5),0,tau);p.fill()}
  for(let i=0;i<60;i++){const a=i*.30;p.beginPath();p.arc(820+cos(a)*(4+i*.62),250+sin(a)*(4+i*.62),3.0,0,tau);p.fill()}
  p.globalAlpha=1
  // Dark under the roof, and boulders along the foot of it.
  const shade=p.createLinearGradient(0,0,0,460);for(const [k,color] of [[0,'#120807f2'],[.26,'#1a0c09a8'],[.50,'#1a0c0918'],[.80,'#1a0c0900'],[1,'#1a0c09c0']])shade.addColorStop(k,color);p.fillStyle=shade;p.fillRect(0,0,tile+2,460)
  p.globalCompositeOperation='destination-out';p.fillStyle='#000';p.fillRect(0,452,tile+2,48);p.globalCompositeOperation='source-over'
  for(let i=-1;i<35;i++){const k=(i+34)%34,x=(i+.5)*tile/34,r=15+20*noise(k*3);rock(p,x,458-r*.1,r*1.25,r*.8,noise(k),{lit:'#a87850',mid:'#6e4630',dark:'#3c231a',seed:k*3,sides:7})}
})
const ground=()=>sheet('ground',4,240,p=>{const g=p.createLinearGradient(0,0,0,240);for(const [k,color] of [[0,'#33190f'],[.22,'#6a4029'],[.52,'#a06a43'],[.72,'#8a5836'],[1,'#3a2016']])g.addColorStop(k,color);p.fillStyle=g;p.fillRect(0,0,4,240)})
const teeth=()=>sheet('teeth',tile,190,p=>{
  p.fillStyle='#150a08';p.fillRect(0,0,tile,46)
  for(let i=0;i<44;i++){
    const x=(i+.5)*tile/44,w=14+22*noise(i*3),h=(40+120*noise(i*7)**2.2),lean=(noise(i)-.5)*10
    face(p,'#150a08',[[x-w,40],[x+w,40],[x+lean,40+h]]);face(p,'#4a2a1c',[[x-w*.5,40],[x-w*.12,40],[x+lean,36+h]])
  }
})
// Dark towards all sides of a light.
const dusk=()=>sheet('dusk',320,200,p=>{const g=p.createRadialGradient(160,104,20,160,104,170);g.addColorStop(0,'#1a0a0600');g.addColorStop(.42,'#1a0a0612');g.addColorStop(.75,'#140705a0');g.addColorStop(1,'#0c0403f0');p.fillStyle=g;p.fillRect(0,0,320,200)})
const shadow=()=>thing('shadow',[-2.6,2.2,-.1,2.8],p=>{const points=outline(back);face(p,'#120807',points);bone(p,'#2a1710',curve,.10,.016);for(let i=0;i<14;i++)strand(p,'#120807',.50+.034*i,2.34+.05*sin(i*.24),PI*.62+.05*i,.24+.10*noise(i),.034);for(let i=0;i<14;i++)strand(p,'#120807',-.90+.045*i,2.0,PI*.70,.16+.09*noise(i*3),.03)},110)
// The one who rides, as somebody will paint him: both arms up, the stone over his head.
const rider=()=>thing('rider',[-.9,.9,-.2,2.0],p=>{
  bone(p,dark,spline([[-.02,.06],[.18,.02],[.30,-.12]],5),.07,.035);bone(p,dark,spline([[-.02,.02],[.0,.40],[.05,.66]],5),.075,.12)
  for(const x of [-.20,.30])bone(p,dark,spline([[.05,.62],[x*1.5,.86],[x,1.18]],5),.055,.035)
  p.fillStyle=dark;p.beginPath();p.ellipse(.08,.84,.10,.115,0,0,tau);p.fill();for(let i=0;i<5;i++)bone(p,dark,[[.02+.03*i,.92],[-.06+.05*i,1.06]],.028,.008)
  const stone=outline([[-.42,1.34],[-.34,1.62],[-.02,1.78],[.34,1.70],[.50,1.44],[.36,1.20],[.02,1.14],[-.28,1.18]]);pigment(p,stone,['#c9783a','#a83a1c','#e7ac53'],2,10);char(p,around(stone),.045,dark,3)
  worn(p,-.6,.6,0,1.9,30,.014,4)
},110)
const victim=()=>thing('victim',[-.8,.8,-.7,.7],p=>{
  const tone='#3a1a14';bone(p,tone,spline([[-.24,.02],[.0,.10],[.26,.04]],5),.07,.10);p.fillStyle=tone;p.beginPath();p.ellipse(.44,.0,.10,.11,0,0,tau);p.fill()
  for(const points of [[[.22,.06],[.38,.30],[.60,.36]],[[.20,.04],[.10,.34],[.26,.52]],[[-.24,.04],[-.44,.26],[-.68,.20]],[[-.24,.0],[-.40,.0],[-.56,-.18]]])bone(p,tone,spline(points,5),.055,.026)
  worn(p,-.7,.7,-.4,.6,20,.012,6)
},110)
// What takes time to paint is painted while the match stands still for him, one thing
// after the other.
const phases=(n,run)=>Array.from({length:n},(_,i)=>run((i+.5)/n)).flat()
const chores=[()=>hand('#8e3420'),...[0,1,2].map(n=>()=>wall(n)),ground,teeth,dusk,...phases(6,u=>['hunter','deer','bison','bird'].map(kind=>()=>beast(kind,u))),()=>beast('hunter',.5,1),...phases(6,u=>()=>beast('deer',u,1)),
  ivories,...[0,1,2].flatMap(coat=>[()=>coated(coat),()=>nose(coat,0),...[0,1,2].flatMap(part=>[()=>leg(coat,part,0),()=>leg(coat,part,1)])]),...phases(6,u=>()=>nose(0,u+.5/6)),...phases(6,u=>[1,2].map(coat=>()=>distant(coat,u))),shadow,rider,victim]
let done=0
const prepare=()=>{const end=performance.now()+3;while(done<chores.length){chores[done++]();if(performance.now()>end)break}}

// How far the wall has gone by at a frame of the ride, in units of the picture.
const sets=42, brakes=124
const ramp=u=>{u=clamp(u);return u*u*u-u**4/2}
const passed=f=>10.2*(18*ramp((f-sets)/18)+clamp(f-sets-18,0,brakes-sets-18)+24*(clamp((f-brakes)/24)-ramp((f-brakes)/24)))
// Ticks since the last blow. They go on while it holds everybody.
function struck(state,f,frame){
  if(frame<crash)return -1
  const seat=state.fighters.indexOf(f),e=state.fx?.findLast(e=>e.attacker===seat&&e.power===2&&e.skill==='mammoth2'&&(e.type==='hit'||e.type==='ko'))
  return e?state.tick-e.tick:60
}
// The largest of them: where he stands, how high his back is, how far he leans back.
// While somebody sits on him the back is exactly under the seat.
const seat=-.55
function lead(f){
  const p=figure({skill:own(12,'mammoth2',1)},f),k=smooth((f-118)/8),under=p.root[1]+(p.hip[1]-.15)*(1-k)+.02*k-1.76,free=.05*sin(f/14*tau+1.6)
  const lift=f<50?free:f<133?free+(under-free)*smooth((f-50)/4):.10*fade(f,132,137,146)
  return {x:seat-9*(1-smooth((f-24)/28))**1.3,lift,lean:.38*fade(f,127,135,147)-.05*fade(f,117,125,130),raised:max(fade(f,26,36,58),smooth((f-127)/6)),step:f/28}
}
// A mammoth at `x`, `y`, a metre as long as `size`. The near tusk of the lead once more in front.
function colossus(c,{x,y,size,step,lift=0,lean=0,raised=0,coat=0},front){
  c.save();c.translate(x,y);c.scale(size,-size);c.translate(-1.5,0);c.rotate(lean);c.translate(1.5,0)
  if(!front){
    c.save();c.translate(.09,.08+lift);stamp(c,ivories());c.restore()
    legs(step,(part,away,x,y,turn)=>{c.save();c.translate(x,y);c.rotate(turn);stamp(c,leg(coat,part,away));c.restore()},{lift})
  }
  c.translate(0,lift)
  if(!front){
    // The trunk swings with the steps.
    c.save();c.translate(1.03,1.54);c.rotate(.07*sin(step*tau));c.translate(-1.03,-1.54);stamp(c,nose(coat,raised));c.restore()
    stamp(c,coated(coat))
  }
  stamp(c,ivories());c.restore()
}
function torch(c,x,y,t,size){
  c.save();c.translate(x,y);c.scale(size,size)
  face(c,ink,[[-9,2],[9,2],[5,84],[-3,84]]);face(c,'#7a4a2c',[[-6,4],[6,4],[3,82],[-1,82]]);face(c,ink,[[-13,-6],[13,-6],[10,18],[-10,18]]);face(c,'#a9714a',[[-10,-4],[10,-4],[8,15],[-8,15]]);face(c,'#5a3520',[[-10,3],[10,3],[9,8],[-9,8]])
  const sway=4*sin(t*.07)+2*sin(t*.16+x)
  for(const [k,color] of [[1,'#d9481c'],[.70,'#ff9a2c'],[.38,'#ffe59a']]){
    const w=17*k,h=54*k*(1+.07*sin(t*.12+k*3))
    c.fillStyle=color;c.beginPath();c.moveTo(0,-1);c.quadraticCurveTo(w*1.35,-h*.28,sway*k,-h);c.quadraticCurveTo(-w*1.35,-h*.28,0,-1);c.fill()
  }
  for(let i=0;i<4;i++){const u=(t*.012+noise(i))%1;c.fillStyle='#ffc45a';c.globalAlpha=1-u;c.beginPath();c.arc(sway+12*sin(i*2+u*5),-44-70*u,2.2*(1-u*.6),0,tau);c.fill()}
  c.restore();c.globalAlpha=1
}

// Who runs along the wall: where he is painted at first, where he runs during the ride,
// and where the finished painting has him. `wakes` is the frame in which he starts.
const runners=[
  {kind:'hunter',from:[-372,322],ride:[-372,150],to:[-372,322],size:84,wakes:6,seed:.1},
  {kind:'hunter',from:[-292,304],ride:[-300,132],to:[-298,304],size:84,wakes:3,seed:.45},
  {kind:'hunter',from:[-214,324],ride:[-226,152],to:[-230,330],size:84,wakes:9,seed:.75},
  {kind:'deer',from:[176,252],ride:[238,196],to:[236,236],size:62,wakes:5,seed:.55},
  {kind:'deer',from:[276,226],ride:[332,168],to:[318,206],size:62,wakes:8,seed:.2},
  {kind:'deer',from:[366,256],ride:[430,214],to:[392,240],size:62,wakes:11,seed:.85},
  {kind:'bison',from:[-10,206],ride:[402,318],to:[290,326],size:58,wakes:12,seed:.3},
  {kind:'bird',from:[-150,120],ride:[-60,64],to:[-196,92],size:92,wakes:2,seed:.0},
  {kind:'bird',from:[-84,96],ride:[34,40],to:[-128,64],size:92,wakes:4,seed:.3},
  {kind:'bird',from:[-30,132],ride:[120,74],to:[196,98],size:92,wakes:1,seed:.6},
  {kind:'bird',from:[48,104],ride:[196,46],to:[264,72],size:92,wakes:7,seed:.8}]

function scene(d){
  const {c,width:w,t,frame,calm,f,state,unit,part}=d,s=f.face,K=clamp(w/960,.60,1),half=w/2+30,F=part==='mammoth2'?frame:0,fast=calm?.62:1
  const gone=passed(F)*K*fast,all=passed(999)*K*fast,since=struck(state,f,F),across=min(1,w/900),X=m=>s*d.x(f.x)+m*unit,floor=d.ground
  c.save();c.scale(s,1)
  // The floor trembles before anybody sees why.
  const quake=calm?0:fade(F,30,44,58)*1.4+(since>=0?3*(1-clamp(since/14)):0)
  c.translate(0,quake*sin(t*1.3))
  c.fillStyle='#120807';c.fillRect(-half,-130,half*2,720)
  for(let i=whole((gone+tile/2-half)/strip);;i++){const x=i*strip-tile/2-gone;if(x>half)break;c.drawImage(wall((i%3+3)%3),x,-110)}
  // Torches stand along the wall. Their light runs over it with the steps of the herd.
  const torches=[-1,1,3].map(k=>k*all/2-gone).filter(x=>abs(x)<half+260)
  const beat=1+(calm?0:.05*sin(F/28*tau))
  c.globalCompositeOperation='lighter';c.globalAlpha=.36*min(1,.3+t/20)
  for(const x of torches)glow(c,x,150,330*beat*(.7+.3*K),'#ff9440',300*beat)
  c.globalCompositeOperation='source-over';c.globalAlpha=1
  // The print of his hand is what wakes them.
  const home=smooth((F-126)/20)
  if(F>=1){const u=min(1,F/4),x=96*K-gone;if(x>-half-120){c.globalAlpha=1-home;put(c,hand('#b8401e'),x,262,168*K*(1.35-.35*out(u)),-.16);c.globalAlpha=1}}
  for(const [i,at] of beats.entries())if(F>=at){const x=(150+44*(noise(i*3)-.5))*K-(gone-passed(at)*K*fast);if(x>-half-60){c.globalAlpha=1-home;put(c,hand('#a83a1c'),x,120+90*noise(i*7),84*K*(1.35-.35*out((F-at)/4)),(noise(i)-.5)*.8);c.globalAlpha=1}}
  for(const {kind,from,ride,to,size,wakes,seed} of runners){
    const run=smooth((F-wakes)/50),mix=i=>(from[i]+(ride[i]-from[i])*run)*(1-home)+to[i]*home
    const drift=(1-home)*run*16*sin(F*.05+seed*9),x=(mix(0)+drift)*across,y=mix(1)
    const way=x-from[0]*across+gone,phase=seed+(F>wakes?way/(size*2.4):0)+(run>0&&run<1?F*.02:0)
    if(abs(x)<half+90)put(c,beast(kind,kind==='bird'?seed+F*.035:phase,kind==='hunter'&&F>=17&&F<40?1:0),x,y,size*(.55+.45*across))
  }
  // Those who come last go back into the rock.
  if(F>118)for(let i=0;i<3;i++){const x=(-470+116*i+(1-home)*-220)*across;put(c,distant(2-i%2,F*.04+i*.3),x,168-14*(i%2),27*(.6+.4*across))}
  for(const x of torches)torch(c,x,150,calm?20:t,.75+.25*K)

  // The floor runs up to the horizon, stones lie on it.
  c.drawImage(ground(),-half,342,half*2,240)
  c.globalAlpha=.5;glow(c,0,floor+6,w*.56,'#ffb060a0',92);c.globalAlpha=1
  // All of one colour at once: shadows, stones, light.
  const stones=Array.from({length:24},(_,i)=>{
    const z=noise(i*5+1),k=.55+1.25*z,span=w*1.25+200,r=(5+11*noise(i*7))*k
    return [((noise(i*3)*span-gone*(1+.4*z))%span+span)%span-span/2,356+190*z**1.4,r,quake?abs(sin(t*.5+i))*quake*3*k:0,i]
  }).sort((a,b)=>a[1]-b[1]),lump=(sides,x,y,rx,ry,turn)=>{for(let j=0;j<sides;j++){const a=turn+j*tau/sides;c[j?'lineTo':'moveTo'](x+cos(a)*rx,y+sin(a)*ry)}c.closePath()}
  for(const [color,run] of [['#2a150f66',([x,y,r])=>{c.moveTo(x+r*1.45,y+r*.30);c.ellipse(x+r*.2,y+r*.30,r*1.25,r*.34,0,0,tau)}],['#7d5038',([x,y,r,hop,i])=>{if(i%3)lump(6,x,y-hop,r,r*.52,i)}],['#94603f',([x,y,r,hop,i])=>{if(i%3<1)lump(6,x,y-hop,r,r*.52,i)}],['#c08a5c',([x,y,r,hop,i])=>lump(5,x-r*.12,y-hop-r*.16,r*.66,r*.28,i*2)]]){
    c.fillStyle=color;c.beginPath();for(const stone of stones)run(stone);c.fill()
  }
  if(F>0)stampede(d,{F,K,X,half,home,since,across})
  c.drawImage(dusk(),-w*.92-20,-130,w*1.84+40,730)
  for(let x=-((gone*1.2)%tile)-tile/2-tile;x<half;x+=tile)if(x+tile>-half)c.drawImage(teeth(),x,-128+14*(1-K),tile+1,190)
  c.restore()
}
// Whatever has left the wall. All of it lies behind the two.
function stampede({c,unit,ground,calm,t},{F,K,X,half,home,since,across}){
  const him=X(1.36),run=(x,y,size,phase,coat,seed)=>{
    if(x<-half-2.3*size||x>half+2.6*size)return
    c.save();c.translate(x,y+4);c.scale(size,-size);for(let i=0;i<2;i++)dust(c,-1.2-.5*i,0,((F+i*11+seed*7)%22)/22,{count:4,size:.24,spread:.5,way:-.8,seed:seed+i*5,rise:.35,colors:['#8a5a3c','#c99a6c']});c.restore()
    colossus(c,{x,y:y-size*.05*abs(sin(phase*tau)),size,step:phase,coat})
  }
  // First the spears of the hunters, then two deer, then the herd.
  for(let i=0;i<3;i++){
    const from=10+i*2,u=clamp((F-from)/(24-from+i*1.5));if(F<from||F>25+i)continue
    const x0=[-214,-292,-372][i]*across+20,y0=[250,232,248][i],long=104*K,tx=him-.14*unit,ty=ground-(.95+.24*i)*unit,a=atan2(ty-y0,tx-x0)
    const x=x0+(tx-cos(a)*1.6*long-x0)*u,y=y0+(ty-sin(a)*1.6*long-y0)*u-54*K*sin(PI*u)*(1-.3*i)
    put(c,thing('pike',[-.1,1.8,-.2,.35],p=>pike(p,0,0),110),x,y,long,a-.30*cos(PI*u)*(1-u))
  }
  for(let i=0;i<2;i++){
    const x=him-86*K+(F-40+i*9)*11*K-i*40*K,u=(((F-40+i*9)/22+.5)%1+1)%1,y=ground-14+i*20-44*K*4*u*(1-u)
    if(F>12&&x<half+130)put(c,beast('deer',.62+.9*u,1),x,y,98*K)
  }
  if(F<24)return
  const late=6.6*(1-smooth((F-22)/34)),leave=max(0,F-120)**2*.0086
  for(const [i,at] of [142,128,...beats.filter(at=>at>mounted).reverse()].entries()){
    const far=i%2,size=(far?.68:.82)*unit
    run(him-1.9*size+((calm?.04:.064)*(F-at)-late+leave)*unit,ground-(far?48:26),size,F*.038+i*.27,1+far,i)
  }
  // The largest one ends as a painting, like everything else here.
  const q=lead(F),big=88*K,u=smooth((F-134)/14)
  if(u<1){c.save();c.translate(X(q.x),ground+12);c.scale(unit,-unit);for(let i=0;i<3;i++)dust(c,-1.7+.9*i,0,((F+i*8)%24)/24,{count:5,size:.26*(1-u),spread:.55,way:-.9,seed:i*7,rise:.4,colors:['#9a6a48','#dcae7c']});c.restore()}
  const mix=(from,to)=>from+(to-from)*u
  colossus(c,{...q,x:mix(X(q.x),-36*K),y:mix(ground+12,306),size:mix(unit,big),lift:q.lift*(1-u),step:u<1?q.step:.12})
  if(since<0)return
  const pop=late=>{const v=clamp((since-late)/5);return v&&1.4-.4*out(v)},one=pop(2),two=pop(6)
  if(one)put(c,rider(),-36*K,306-1.72*big,big*.92*one)
  if(two)put(c,victim(),-36*K+2.3*big,306-1.75*big,big*.9*two,-.5)
  for(const [i,x] of [-322,-248,-174,96,170,244].entries()){const k=pop(10+i*4);if(k)put(c,hand(i%2?'#b8401e':'#5a2013'),x*across,56+14*(i%2),46*K*k,x*.0009)}
}
// The near tusk holds the other one, and somebody runs very close by.
function front(d){
  const {c,width:w,frame:F,part,f,unit,calm,ground}=d
  if(part!=='mammoth2')return
  const s=f.face,X=m=>s*d.x(f.x)+m*unit,K=clamp(w/960,.60,1)
  c.save();c.scale(s,1)
  if(F>44&&F<133){const q=lead(F);colossus(c,{...q,x:X(q.x),y:ground+12,size:unit},true)}
  if(!calm)for(const [from,top] of [[56,330],[92,358]]){const size=205*K,x=-w/2-2.7*size+(F-from)*(w+5.4*size)/44;if(F>from&&x<w/2+2.9*size)put(c,shadow(),x,top+190*(1-K)+(2.65-.07*abs(sin(F*.22)))*size,size)}
  c.restore()
}

// ---------------------------------------------------------------------- sounds
// He has a throat, wood, stone, bones and drums of hide. Nothing in here is metal.
const throats={uh:[[560,5,1],[930,7,.6],[2350,8,.25]],aa:[[720,5,1],[1150,7,.7],[2600,8,.35]],mm:[[280,4,1],[900,7,.25],[2100,8,.10]]}
const wooden=[[1],[2.76,.45,.5],[5.4,.2,.25]], hollow=[[1],[1.41,.7,.7],[2.3,.4,.5],[3.7,.25,.3]]
function grunt(v,from,to,long,{vowel='uh',at=0,level=1,hold=long*.35,wobble}={}){
  const mouth=v.mouth(throats[vowel])
  v.tone(from,{to,over:long,type:'sawtooth',at,attack:.015,hold,length:long,level:1.35*level,wobble},mouth)
  v.air(900,{type:'lowpass',at,attack:.012,hold,length:long*.8,level:.5*level},mouth)
}
const knock=(v,hz,at=0,level=.3)=>{v.ring(hz,wooden,{at,attack:.001,length:.10,level});v.air(hz*2.4,{at,q:1.4,length:.018,level:level*1.6,attack:.001})}
const clack=(v,at=0,level=1)=>{
  v.tone(190,{to:112,at,length:.13,level:.34*level});v.ring(410,hollow,{at,attack:.001,length:.11,level:.20*level})
  v.air(1500,{to:600,at,q:.8,length:.07,level:.8*level,attack:.001});v.crumbs(6,{at:at+.02,over:.16,low:500,high:1900,q:3,length:.04,level:.5*level})
}
const drum=(v,hz,at=0,level=1)=>{v.tone(hz,{to:hz*.52,over:.09,at,attack:.002,length:.24,level:.34*level});v.tone(hz*2.1,{to:hz*1.2,type:'triangle',at,attack:.001,length:.07,level:.22*level});v.air(620,{to:260,at,q:.8,length:.07,level:.62*level,attack:.001})}
// Stone gives way, `big` from 0 to 3.
const quake=big=>v=>{
  const hot=v.crush(3,.32,130)
  v.tone(114-7*big,{to:37-2*big,length:.32+.11*big,level:.21+.02*big})
  v.air(900-70*big,{to:210-15*big,q:.6,length:.20+.06*big,level:.85+.05*big},hot)
  v.crumbs(9+6*big,{over:.24+.13*big,low:380,high:2200,q:3,length:.05,level:.72,early:1.7})
}
// An old bull calls: brass with a flutter in it.
const trumpet=(low,high,long)=>v=>{
  const horn=v.crush(2.2,.42,200,v.sweep('bandpass',low*3,{to:high*3.2,over:.16,q:.6}))
  for(const [ratio,share] of [[1,1],[1.498,.5],[2.01,.4]])v.tone(low*ratio,{to:high*ratio,over:.17,type:'sawtooth',attack:.03,hold:long,length:.24,level:.62*share,wobble:[26,65]},horn)
  v.air(1700,{via:2500,to:1300,q:1.2,swell:.14,hold:long*.7,length:.26,level:.20})
}
const swing=(power,frames,kind='punch')=>v=>cues.swing(v,{power,kind,lead:frames/60})
// One step for every strength: when it is due, how loud, what.
const each=(frames,gain,recipe,seconds)=>frames.map((at,i)=>[at,gain,recipe(i),f=>f.force===i,seconds])
const sounds={
  split:[[1,.52,v=>{grunt(v,98,150,.20);v.crumbs(6,{at:.03,over:.20,low:320,high:900,q:2,length:.045,level:.4})}],
    ...each([12,17,21],1,i=>swing(Math.min(2,i+1),8)),...each([23,28,32],.72,i=>quake(i),1.3)],
  roll:[[2,.42,v=>{
      // A rock is pulled out of its bed.
      v.air(210,{via:430,to:300,q:1.7,swell:.17,length:.10,level:1.1},v.crush(3,.42,90))
      v.crumbs(11,{over:.24,low:260,high:1100,q:3,length:.05,level:.62,early:.8});v.tone(66,{to:98,over:.2,swell:.18,length:.08,level:.26})
    }],
    [16,.62,v=>{for(let i=0;i<8;i++){const at=.01+i*.082,k=1-i*.10;v.tone(96-3*i,{to:50,at,length:.10,level:.30*k});v.air(430,{to:230,at,q:1,length:.075,level:.72*k});v.crumbs(2,{at,over:.05,low:600,high:1700,q:3,length:.035,level:.5*k})}},f=>f.force<2],
    [18,.72,v=>{for(const [at,k] of [[.01,1],[.34,.8],[.66,.55]]){v.tone(120,{to:44,at,length:.16,level:.32*k});v.air(1200,{to:380,at,q:.8,length:.08,level:.85*k,attack:.001});v.crumbs(6,{at:at+.01,over:.09,low:2400,high:6800,q:6,length:.026,level:.42*k})}},f=>f.force>1]],
  // Struck it knocks, and what it was made of falls one after the other.
  'slab.struck':[[1,.6,v=>{clack(v,0,1.1);v.crumbs(5,{at:.03,over:.18,low:700,high:2600,q:4,length:.03,level:.42,early:1.4})},undefined,.5]],
  'slab.broken':[[1,.66,v=>{quake(1)(v);clack(v,.09,.9);clack(v,.21,.7);clack(v,.36,.45)},undefined,1.2]],
  'slab.driven':[[1,.66,v=>{knock(v,560,0,.42);clack(v,.004,1.2);quake(1)(v)},undefined,1.2]],
  'roll.broken':[[1,.6,v=>{clack(v,0,1.1);quake(0)(v);clack(v,.13,.5)},undefined,1]],
  slab:[[1,.44,v=>{grunt(v,84,66,.26,{vowel:'mm'});for(let i=0;i<5;i++)v.tone(70+9*i,{to:52,at:.03+i*.055,length:.06,level:.24})}],
    ...each([19,22,26],.52,()=>v=>{
      // Stone on stone, then the capstone falls into its place.
      v.air(230,{via:460,to:320,q:1.5,swell:.13,length:.08,level:1.1},v.crush(3,.42,90));v.crumbs(14,{over:.17,low:300,high:1500,q:3,length:.05,level:.62,early:.9})
      v.tone(56,{to:96,over:.14,swell:.12,length:.08,level:.30});clack(v,.17)
    })],
  homerun:[[2,.9,v=>{
      // Wood under strain creaks in little steps.
      for(let i=0;i<9;i++)v.tone(150+i*17,{to:118+i*15,type:'square',at:i*.026+.0006*i*i,attack:.001,length:.022,level:.50},v.sweep('bandpass',620+i*70,{q:1.6}))
      v.air(420,{via:900,to:620,q:1.1,swell:.22,length:.06,level:.22})
    }],...each([10,14,21],1,i=>swing(Math.min(2,i+1),i?8:7,'kick'))],
  homerun2:[[1,.5,v=>{for(const [i,hz] of [330,415,523].entries())knock(v,hz,i*.055,.34);grunt(v,120,186,.24,{vowel:'aa',at:.06})}],[10,1,swing(2,9,'kick')],
    [20,.7,v=>{knock(v,640,.004,.55);knock(v,980,.010,.30);v.air(2400,{to:900,q:.7,length:.10,level:.9,attack:.001});v.tone(150,{to:52,length:.34,level:.28})},f=>f.touch>0]],
  antler:[[1,.5,v=>{for(const [i,hz] of [700,880,1100].entries())knock(v,hz,i*.020,.26);grunt(v,132,232,.11)}],[2,1,swing(1,6)],[8,.9,swing(1,7),f=>f.force>1]],
  eat:[[3,.55,v=>{
      // He smells it first.
      for(const at of [0,.16])v.air(1500,{via:3100,to:2300,q:2.2,at,swell:.08,length:.05,level:.55});v.tone(210,{to:250,type:'triangle',at:.02,length:.05,level:.10})
    }],
    // No step may lie behind the end of the smallest meal, so the last bite begins with the
    // second one and waits.
    ...[undefined,f=>f.force>0,f=>f.force>1].map((when,i)=>[bites[Math.min(i,1)],.66,v=>{
      const hot=v.crush(2.6,.42,200),at=i>1?(bites[2]-bites[1])/60:0
      v.crumbs(9,{at,over:.07,low:700,high:2600,q:2,length:.032,level:1,early:1.2},hot);v.air(720,{to:360,at,q:1.2,length:.09,level:.75},hot);v.tone(215,{to:138,at,type:'triangle',length:.07,level:.32})
      if(i<2)for(const more of [.17,.31])v.crumbs(5,{at:at+more,over:.06,low:380,high:1300,q:2,length:.036,level:.62})
      // He swallows and burps, while the word for it stands.
      else{v.tone(330,{to:130,at:at+.09,over:.08,attack:.01,length:.07,level:.34});grunt(v,112,82,.36,{at:at+.19,hold:.24,level:.66,wobble:[24,150]})}
    },when,i>1?1.8:undefined])],
  elbow:[[2,.47,v=>{v.air(480,{via:1500,to:900,q:1.3,swell:.16,length:.06,level:.6});grunt(v,88,128,.17,{vowel:'mm',level:.9})}],[12,1,swing(2,8)]],
  stamp:[[1,.55,v=>{grunt(v,150,104,.11);v.air(700,{via:1300,to:500,q:1,swell:.08,length:.08,level:.4})}],[12,.62,quake(0)]],
  mammoth:[[1,.5,(v,{root})=>{
      // A horn is blown over the drums.
      const horn=v.crush(2,.40,120,v.sweep('lowpass',600,{to:2100,over:.35}))
      for(const [at,step,long] of [[.02,12,.10],[.20,19,.42]])for(const [ratio,share] of [[1,1],[1.004,.7],[2.002,.4]])v.tone(pitch(root+step)*ratio*.97,{to:pitch(root+step)*ratio,over:.05,at,type:'sawtooth',attack:.02,hold:long,length:.22,level:.34*share},horn)
      for(const [at,k] of [[0,1],[.2,.8],[.3,.6],[.4,1]])drum(v,132,at,k)
    },undefined,1.5],[7,1,swing(2,9)]],
  mammoth2:[
    [2,.6,v=>{v.air(3600,{to:1900,q:.8,length:.16,level:.6,attack:.004});v.crumbs(14,{over:.22,low:1800,high:5200,q:4,length:.03,level:.5})}],
    [16,.56,v=>{grunt(v,126,182,.34,{vowel:'aa',hold:.30,wobble:[17,60]});grunt(v,84,122,.34,{vowel:'aa',hold:.30,level:.6,wobble:[13,50]})},undefined,1.4],
    // Spears, then hooves.
    [21,.7,v=>{for(const at of [0,.035,.08])v.air(2100,{via:4300,to:1500,q:2.4,at,swell:.05,length:.05,level:.55});for(const at of [.055,.09,.13])knock(v,430,at,.22)}],
    [33,.6,v=>{for(let i=0;i<8;i++)knock(v,240+60*(i%3),i*.036+.018*(i>>2),.18+.02*i)}],
    [42,.5,trumpet(250,470,.34)],
    [47,.36,v=>{v.air(170,{via:260,to:150,type:'lowpass',swell:.35,hold:1.1,length:.5,level:.7});v.crumbs(40,{at:.1,over:1.7,low:220,high:760,q:2,length:.07,level:1.1,early:.9})},undefined,2.2],
    ...beats.filter(at=>at>=mounted).flatMap((at,i)=>[[at,.72+.05*i,v=>{drum(v,118,0);drum(v,88,.05,.8);v.crumbs(5,{at:.02,over:.12,low:420,high:1500,q:3,length:.045,level:.5})}],[at+7,.5,v=>{drum(v,146,0,.8);drum(v,128,.055,.6)}]]),
    [128,.52,trumpet(330,640,.26)],[141,1,swing(2,9)],
    [crash,.76,(v,{root})=>{
      quake(3)(v);clack(v,.02,.9)
      for(const [at,k] of [[.0,1],[.24,.55],[.40,.4]])drum(v,96,at,k)
      v.tone(pitch(root),{to:pitch(root-12),over:.9,length:1.3,level:.30});v.crumbs(26,{at:.10,over:1.0,low:420,high:2400,q:3,length:.05,level:.6,early:1.3})
      grunt(v,108,82,.4,{vowel:'aa',at:.55,level:.5})
    },undefined,1.9]],
}

export const show={
  moves,shots,gone,scene,front,words:'꺼억우적딱!',
  face:{frame:9,turn:.55,rise:.02,near:1.02},
  view:{mammoth:[[1,1,.1],[16,1.06,.3],[60,1,0]],
    mammoth2:[[1,1.16,.2],[24,1.14,.1],[42,1,0],[54,.84,-.2],[112,.82,-.1],[122,.76,-.1],[131,.69,0],[144,.71,.1],[150,1.06,.3],[178,1,.2]]},
  // Wood on something softer.
  mark:v=>{knock(v,300,.012,.10);v.crumbs(4,{at:.02,over:.08,low:700,high:2100,length:.03,level:.12})},
  sounds,
}
