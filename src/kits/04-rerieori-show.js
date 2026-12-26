// 레리어리 belongs to a cold night of cut stones, cloth and moonlight. Ruby is the
// only strong colour he allows, everything else is grey and blue.
import {arc,blend,burst,clamp,fade,fill,glow,noise,out,pale,picture,ripple,rush,shard,smooth,tau,wind} from '../arena-brushes.js'
import {cues,glass,plate} from '../sound-effects.js'
import {pitch} from '../sound-voice.js'
import {physique} from '../physique.js'
import {crossings} from './04-rerieori.js'

const {abs,atan2,cos,floor,hypot,max,min,sin,PI}=Math
const ruby='#e8203f', deep='#8d1030', rose='#ff7d90', glint='#ffe6ea', ink='#160d26'
const silver='#e6ecf8', grey='#9eaabc'

const path=(c,points)=>{c.beginPath();for(const [x,y] of points)c.lineTo(x,y);c.closePath()}
const facet=(c,color,...points)=>{c.fillStyle=color;path(c,points);c.fill()}

// A cut stone, drawn out into a spike: a blunt end behind x, y and the point
// `length` ahead of it. Light falls from above, whichever way it lies.
function gem(c,x,y,angle,length,width,{alpha=1,seed=0}={}){
  if(alpha<=0||length<=0)return
  const u=cos(angle),v=sin(angle),up=u<0?-1:1,p=(a,b)=>[x+a*length*u-b*width*up*v,y+a*length*v+b*width*up*u]
  const a=-.10,b=.20+.05*noise(seed)
  c.globalAlpha=alpha
  path(c,[p(a-.02,.62),p(b,1.22),p(1.05,0),p(b,-1.22),p(a-.02,-.62)]);c.fillStyle=ink;c.fill()
  facet(c,deep,p(a,-.5),p(b,-1),p(1,0),p(b,-.28),p(a,-.1))
  facet(c,ruby,p(a,.5),p(b,1),p(1,0),p(b,-.28),p(a,-.1))
  facet(c,rose,p(b,1),p(1,0),p(b+.06,.34))
  facet(c,glint,p(b*.4,.62),p(b+.02,.80),p(b+.16,.52),p(b*.5,.42))
}
// Pieces of a stone that has broken, `u` from 0 to 1. They fall.
function chips(c,x,y,u,{count=7,size=.5,seed=0,from=0,to=tau,big=.13,gravity=.5}={}){
  if(u<0||u>=1)return
  for(let i=0;i<count;i++){
    const a=from+(to-from)*(i+.7*noise(seed+i))/count,r=size*(.35+.65*noise(seed+i*3))*out(u*1.2)
    const turn=a+u*(6*noise(seed+i*5)-3)
    gem(c,x+cos(a)*r,y+sin(a)*r-gravity*u*u,turn,big*(.6+.7*noise(seed+i*7))*(1-.6*u),big*.22*(1-.6*u),{alpha:min(1,2.4*(1-u)),seed:i})
  }
}

// Cloth is a row of columns from its upper edge to its hem: [x, y, hx, hy, z, turned].
// `z` says on which side of him a column hangs, `turned` that its lining shows. A
// fold that looks at us is lighter than one that runs away from us.
const outside=['#4f5a72','#7683a0','#a9b6cc'], inside=['#6d0d29','#b0163a','#e2304f']
function cloth(c,columns,near,alpha=1,lining){
  if(alpha<=0)return
  c.lineJoin='round'
  const shown=[]
  for(let i=1;i<columns.length;i++){
    const a=columns[i-1],b=columns[i]
    if((a[4]+b[4]>=0)===near)shown.push([a,b,i])
  }
  const quad=(a,b)=>path(c,[[a[0],a[1]],[b[0],b[1]],[b[2],b[3]],[a[2],a[3]]])
  c.globalAlpha=alpha;c.strokeStyle=ink;c.lineWidth=.045
  for(const [a,b] of shown){quad(a,b);c.stroke()}
  for(const [a,b,i] of shown){
    const cross=(b[0]-a[0])*(a[3]-a[1])-(b[1]-a[1])*(a[2]-a[0]),tall=hypot(a[2]-a[0],a[3]-a[1])||1
    const wide=clamp(abs(cross)/tall/.12),red=lining?lining(i/columns.length):cross>0===near
    c.fillStyle=(red?inside:outside)[min(2,floor(wide*2+(i%2)*.9))]
    quad(a,b);c.fill()
  }
  // A seam of silver runs along the hem.
  c.strokeStyle=silver;c.lineWidth=.020;c.beginPath();for(const [a,b] of shown){c.moveTo(a[2],a[3]);c.lineTo(b[2],b[3])}c.stroke()
}
// The cape on its way round him: the hand leads at the angle `lead` around his axis,
// 0 in front, positive on our side, and the cloth trails behind it over `span`.
// The hem swings out and comes later than the hand.
function round(d,{lead,span,wide=.62,flare=.3,long=.85,lag=.45,hold=1,up=.12}){
  const {t,at}=d,n=15,[hx,hy]=at('rightHand'),[cx,cy]=at('chest'),columns=[]
  for(let i=0;i<=n;i++){
    const s=i/n,wave=sin(s*16-t*.55)
    const a=lead+s*span,r=wide*(1-s)+.16*s+.30*sin(PI*s)*flare+.03*wave,b=a+lag*(1-.4*s),q=r+flare*(.55-.25*s)+.075*wave
    const y=cy+up+(hy-cy-up)*(1-s)**2*hold-.05*sin(PI*s)
    // The upper corner is in his hand.
    const pull=hold*(1-s)**3*(hx-cx-cos(lead)*wide)
    columns.push([cx+cos(a)*r+pull,y-sin(a)*r*.17,cx+cos(b)*q+pull*.6,y-long*(1-.18*s)*(1-.35*flare*(1-s))-sin(b)*q*.17,sin(a)])
  }
  return columns
}
// The whole sheet thrown over his head. He has it at `grip`, one end is at his neck,
// the other one free beyond his hand. What hangs on them goes where the hand was a
// moment ago: the folds are arcs behind it. When the arm stops, it comes over and falls.
// `reach` is the way of that hand, read off the clip of the heavy one: the frame, the
// angle and the distance from the chest.
const reach=[[7,3.5,.63],[8,3.2,.66],[10,2.7,.76],[11,2.56,.82],[12,2.33,.80],[13,1.96,.77],[14,1.58,.76],[15,1.2,.75],[16,.84,.75],[17,.6,.74],[19,.16,.62],[21,-.22,.59],[25,-.42,.57],[30,-.54,.5]]
const folds=[0,.07,.16,.24,.35,.44,.52,.63,.72,.86,1], shades=[1,2,0,1,2,1,0,2,1,2], grip=.35
function thrown(d,t){
  const {at,floor:down}=d,[hx,hy]=at('rightHand'),[cx,cy]=at('chest'),nx=cx-.05,ny=cy+.20,m=8,mix=(a,b,k)=>a+(b-a)*k
  const past=(u,j)=>{const i=reach.findIndex(([at])=>u<=at);if(i<1)return reach[i<0?reach.length-1:0][j];const a=reach[i-1],b=reach[i];return mix(a[j],b[j],(u-a[0])/(b[0]-a[0]))}
  // At the end it slips out of the hand and back to where he wears it.
  const home=smooth((t-30)/7),late=1-.5*smooth((t-17)/6),turn=along([[8,-1.65],[20,-1.0],[28,-1.55],[33,-1.75],[39,-2.2]],t),[turned,far]=[past(t,1),past(t,2)]
  return Array.from({length:m+1},(_,j)=>folds.map(s=>{
    const v=j/m,free=max(0,1-s/grip),w=max(0,(s-grip)/(1-grip)),wave=sin(s*11+v*4-t*.4)
    const u=t-(7*v+w*v+3.2*free)*late,a=past(u,1),r=mix(past(u,2)*(1+.55*v),.10+.60*v,w)+.50*free+.045*wave*v
    // Where it would be if it only followed the hand, moved over so that the corners fit.
    const first=mix(far,.10,w),held=(1-w)*(1-home),keep=(1-v)**1.6,ex=nx+(hx-nx)*held-.16*(1-w)*home,ey=ny+(hy-ny)*held-.05*sin(PI*w)
    const fx=cx+cos(a)*r+(ex-cx-cos(turned)*first)*keep,fy=cy+sin(a)*r+(ey-cy-sin(turned)*first)*keep
    const k=max(1-smooth((t-9-2*v)/4),smooth((t-18-2.5*v)/9)),b=turn+.10*wave*v+.24*(.5-s),long=(1.04-.16*s-.30*home)*v
    return [mix(fx,ex+cos(b)*long+.20*free*(1-home),k),max(down+.05+.02*wave,mix(fy,ey+sin(b)*long-.30*free*free,k))]
  }))
}
function drape(c,rows,red,alpha){
  const last=rows.length-1,n=rows[0].length-1,down=i=>rows.map(row=>row[i]),up=i=>down(i).reverse()
  c.globalAlpha=alpha;c.lineJoin='round';c.strokeStyle=ink;c.lineWidth=.05
  path(c,[...down(0),...rows[last],...up(n),...[...rows[0]].reverse()]);c.stroke()
  for(let i=0;i<n;i++){c.fillStyle=(red(folds[i])?inside:outside)[shades[i]];path(c,[...down(i),...up(i+1)]);c.fill()}
  c.strokeStyle=silver;c.lineWidth=.020;c.beginPath();for(const [x,y] of rows[last])c.lineTo(x,y);c.stroke()
}
// Ticks since a blow of this move landed or was stopped. The clip stands still then,
// what flies off does not.
const met=(d,...types)=>{
  const seat=d.f===d.state.fighters[0]?0:1
  return d.f.touch?(d.state.fx||[]).filter(e=>e.attacker===seat&&e.skill===d.skill.id&&types.includes(e.type)):[]
}
const since=d=>{const e=met(d,'hit','ko','block','just').at(-1);return e?d.tick-e.tick:-1}
// A stone that meets a guard breaks on it, and the pieces fall where that was.
function broken(d,count=6,big=.13){
  const {c,f}=d
  for(const [i,e] of met(d,'block','just').entries())
    chips(c,(e.x-f.x)*f.face-.10,e.y-(f.lift||0),(d.tick-e.tick)/20,{count,size:.62,from:1.0,to:4.0,big,seed:6+i*11,gravity:1.1})
}
// Cloth is heavy: when a blow stops him, it swings on for so many frames.
const swung=(d,most)=>d.t+clamp(since(d)*.3,0,most)
// Between rows of [frame, value].
function along(rows,t){
  const i=rows.findIndex(([at])=>t<=at)
  if(i<1)return rows[i<0?rows.length-1:0][1]
  const [a,x]=rows[i-1],[b,y]=rows[i]
  return x+(y-x)*smooth((t-a)/(b-a))
}

// The stone grows out of the boot along the leg and ends where the blow ends. Whoever
// stands too close folds the leg, and the stone is as short as what is left of it.
function spike(d,n,limb,size,steep=.5,on=d.k(n)){
  const {c,at}=d
  if(!on)return
  const [fx,fy]=at(limb),[hx,hy]=at('hip'),away=max(.2,fx-hx),a=clamp(atan2(fy-hy,away),-steep,steep)
  size*=clamp(hypot(away,fy-hy)/.8,.5,1)
  const x=fx-cos(a)*size*.42,y=fy-sin(a)*size*.42,long=clamp((d.edge(n)-x)/max(.3,cos(a)),.2,size*1.05)
  gem(c,x,y,a,long,min(.06+.09*size,.30*long),{alpha:on})
}
// Before that, splinters settle on the shin.
function frost(d,limb,from,at,size=1){
  const {c,t}=d,on=fade(t,from,at-1,at+1)
  if(!on)return
  const [fx,fy]=d.at(limb),[hx,hy]=d.at('hip'),a=atan2(fy-hy,fx-hx)
  c.globalAlpha=on*.5;glow(c,fx,fy,.34*size,ruby+'99')
  for(let i=0;i<6;i++){
    const u=clamp((t-from-i*.6)/(at-from-2)),r=(1-smooth(u))*.42*size,b=i*tau/6+.4,s=(i/5-.5)*.34
    gem(c,fx+cos(a)*s+cos(b)*r,fy+sin(a)*s+sin(b)*r,a+(1-u)*2,.15*size*u,.030*size,{alpha:on*.8,seed:i})
  }
}
// What the tip has left in the other one.
function stuck(d,alpha=1){
  const {c,f,foe,state}=d,hit=state.fx?.findLast(e=>e.skill==='wedge'&&e.type==='hit')
  if(!hit||alpha<=0)return
  const x=(foe.x-f.x)*f.face,y=(foe.lift||0)-(f.lift||0)+hit.y-.12*min(1,(foe.lift||0)*2)
  gem(c,x-.44,y+.07,-.16,.60,.115,{alpha})
}

const moves={
  wedge(d){
    const {c,t,behind,force,skill,f}=d,[hit]=skill.hits,limb=hit.limb,size=[.62,.86,1.15][force]
    if(behind){
      frost(d,limb,[3,5,7][force],hit.at,[.8,1,1.35][force])
      const [from,to]=skill.travel.at(-1)
      rush(c,grey,fade(t,from,from+4,to+4)*[.5,.8,1][force],force*9)
      return
    }
    // The heavy one takes aim: something cold flashes at the end of the arm.
    if(force===2){
      const aim=fade(t,6,11,18),[x,y]=d.at('leftHand')
      if(aim){
        glow(c,x+.09,y,.22*aim,silver+'cc')
        c.globalAlpha=aim;fill(c,silver,()=>{for(let i=0;i<4;i++)shard(c,x+.09,y,i*PI/2+t*.05,(i%2?.20:.34)*aim,.022)})
      }
    }
    broken(d,[5,6,8][force],.12+.02*force)
    if(!f.tipped)spike(d,0,limb,size)
    else{
      stuck(d,clamp((skill.frames-t)/6))
      chips(c,d.edge(0),d.high(0),since(d)/16,{count:5,size:.45,from:1.9,to:4.4,big:.12})
    }
    // Whoever hits nothing loses the stone.
    if(!f.touch){const [x,y]=d.at(limb);chips(c,x+.1,y,(t-hit.to-1)/16,{count:[3,4,6][force],size:.34,from:-.9,to:.9,big:.11+.03*force,seed:4,gravity:.9})}
  },
  wedge2(d){
    const {c,t,behind,k,f}=d,[hit]=d.skill.hits,struck=f.touch>=hit.at
    const swirl=fade(t,2,6,17)
    if(swirl)cloth(c,round(d,{lead:along([[2,1.6],[14,-3.4],[20,-4.5]],swung(d,4)),span:1.9,wide:.42,flare:.55,long:.62,hold:0}),!behind,min(1,swirl*4))
    if(behind)return
    if(!struck&&t<hit.to)stuck(d)
    if(k(0))spike(d,0,'rightFoot',.8)
    if(struck){
      // The stone goes in, and comes out on the other side in pieces.
      const x=d.edge(0),y=d.high(0),u=since(d)/26
      chips(c,x+.25,y,u,{count:11,size:1.15,from:-.9,to:.9,big:.26,seed:2,gravity:1.0})
      burst(c,rose,x+.3,y,u*2,{count:9,size:1.1,from:-.6,to:.6,width:.03})
    }
  },
  cape(d){
    const {c,behind,force,k,skill}=d,[hit]=skill.hits,t=swung(d,[3,4,4][force])
    if(force===2){
      const on=clamp((t-5)/2)*clamp((38-t)/4)
      if(behind&&on)drape(c,thrown(d,t),s=>s<.62-.75*smooth((t-27)/8),on)
      // The edge of the hem. It passes behind whoever it strikes, he is to be seen.
      if(k(0)&&behind===!!d.f.touch){
        const r=clamp(d.edge(0)+.05,.62,1.42)
        crescent(c,-.05,1.35,r,-.75,1.15,.11*r,silver,k(0)*.85)
        wind(c,pale,r-.07,1.2,.5*r,.4,force*7+(t|0),k(0))
      }
      return
    }
    const quick=force===0,scale=quick?.70:1
    const lead=quick?along([[2,2.7],[4,2.3],[6,1.1],[8,.1],[12,-.7],[16,-1.9],[21,-3.2]],t):along([[3,2.7],[6,2.35],[8,1.5],[11,.15],[16,-.7],[21,-1.9],[27,-3.2]],t)
    const end=quick?19:24,on=fade(t,quick?1:2,quick?4:6,end)
    if(on)cloth(c,round(d,{lead,span:along([[hit.at-6,.7],[hit.at,2.3],[hit.to+3,2.0],[end,.9]],t),wide:.62*(quick?.94:1),flare:scale*along([[hit.at-5,.1],[hit.at,1.1],[hit.to+4,.8],[end,0]],t),
      long:scale*.92,hold:1-smooth((t-hit.to-6)/8)}),!behind,min(1,on*3))
    if(!behind&&k(0)){
      // Only the crack of the hem hurts.
      const x=min(d.edge(0),hit.box[1]),y=(hit.box[2]+hit.box[3])/2
      crescent(c,x-.62*scale,y,.62*scale,-1.15,1.15,.13*scale,silver,k(0))
      wind(c,pale,x,y,.4*scale,.3,force*7+(t|0),k(0))
    }
  },
  shard(d){
    const {c,t,behind,force,skill}=d,[x,y]=d.at('rightHand'),[bx,by]=d.at('chest')
    if(behind){
      const lit=fade(t,2,8,14)
      if(lit){c.globalAlpha=lit*.8;glow(c,bx+.14,by+.12,.42,ruby+'aa')}
      return
    }
    // Three splinters between the fingers, from the brooch to the end of the arm.
    const held=t<skill.shots[0].at?clamp((t-7)/3):0
    if(held){
      const a=atan2(y-by,x-bx)
      for(const i of [-1,0,1])gem(c,x+.02,y+i*.03,(t<12?PI*.6:a)+i*.42,.24*held,.040,{alpha:held,seed:i+1})
    }
    const u=(t-15)/9,way=[.30,.87,1.29][force]
    burst(c,rose,x+cos(way)*.12,y+sin(way)*.12,u,{count:6,size:.40,from:way-.6,to:way+.6,width:.022})
  },
  crescent(d){
    const {c,t,behind,k,force,skill}=d,[hit]=skill.hits,on=t<hit.at?clamp((t-hit.at+4)/4):k(0)
    // The heel draws the moon. Its horns are where the leg came from and where it is.
    // It stands behind him, so that his face and the leg are seen against it, and only
    // the edge at the heel is in front of whoever gets it.
    const [fx,fy]=d.at('rightFoot'),[hx,hy]=d.at('hip')
    const r=hypot(fx-hx,fy-hy)+.13,now=atan2(fy-hy,fx-hx)-.10,wide=[.24,.32,.42][force]
    if(behind){
      const up=fade(t,3,8,hit.at)
      if(up){c.globalAlpha=up*.55;glow(c,fx,fy,.42,silver+'88')}
      if(on){c.globalAlpha=on*.5;glow(c,hx+.5,hy+.35,1.0,'#8fa8dc77')}
      crescent(c,hx,hy,r,now,min(1.95,now+[1.35,1.7,2.05][force]*clamp((t-hit.at+4)/4)),wide,silver,on,force===2)
    }else crescent(c,hx,hy,r+.02,now-.06,now+.62,wide*.36,silver,on)
  },
  turnkick(d){
    const {c,t,behind,k}=d,[hit]=d.skill.hits
    const swirl=fade(t,4,9,32)
    if(swirl)cloth(c,round(d,{lead:along([[4,1.8],[20,-4.3],[32,-5.4]],swung(d,4)),span:along([[20,1.7],[32,.8]],t),wide:.40,flare:along([[4,.1],[16,.75],[32,.0]],t),long:along([[22,.66],[32,.40]],t),hold:0}),!behind,min(1,swirl*6))
    if(behind||!k(0))return
    // Flat, as the leg went: from behind him round to the front.
    const x=d.edge(0),y=d.high(0),r=max(.4,x-.05),beat=k(0)
    c.save();c.translate(.05,y);c.scale(1,.30)
    crescent(c,0,0,r,-2.2,.10,.46,ruby,beat)
    c.restore()
    wind(c,pale,x,y,.25,.35,t|0,beat)
    if(!d.f.touch)spike(d,0,hit.limb,.5)
    broken(d,4,.10)
  },
  dive(d){
    const {c,tick,behind,k,calm}=d,[hit]=d.skill.hits
    if(behind){
      frost(d,'rightFoot',2,hit.at,.9)
      const on=k(0)
      if(!on)return
      // Cold air tears open above him.
      const [fx,fy]=d.at('rightFoot'),[hx,hy]=d.at('hip'),a=atan2(hy-fy,hx-fx),beat=calm?0:tick
      for(const [color,seed,wide] of [[grey,0,.030],[silver,20,.014]])fill(c,color,()=>{for(let i=0;i<7;i++){
        const s=(i/6-.5)*.62,u=(noise(seed+i)+beat*.09)%1
        c.globalAlpha=on*.8*(1-u)
        shard(c,hx+cos(a)*(.1+u*.9)-sin(a)*s,hy+sin(a)*(.1+u*.9)+cos(a)*s,a,.55+.4*noise(seed+i*3),wide)
      }})
      return
    }
    spike(d,0,'rightFoot',.95,1.3)
    broken(d,7,.16)
  },
  dive2(d){
    const {c,t,behind,f,foe}=d
    if(behind||t>16)return
    const hit=d.state.fx?.findLast(e=>e.skill==='dive'),x=(foe.x-f.x)*f.face-.16,y=(hit?.y??1.2)-(f.lift||0),n=hit?d.tick-hit.tick:t
    chips(c,x,y,n/24,{count:7,size:.7,from:.6,to:3.4,big:.17,seed:5,gravity:1.1})
    // He steps on the other one, not only at him.
    const u=(t-1)/9
    if(t>1&&u<1){c.globalAlpha=1-u;arc(c,silver,x,y,.12+.42*out(u),.05+.18*out(u),.05*(1-u),0,tau,-.5)}
  },
  moon(d){
    const {c,t,behind,skill,state}=d,{hits}=skill,first=hits[0].at,last=hits.at(-1).to
    // The match stands still long enough to paint the place he takes them to.
    if(state.flash)prepare()
    if(behind){
      frost(d,'rightFoot',3,first,1.5)
      rush(c,silver,fade(t,first-2,first+2,last+6),7)
      return
    }
    // The stone drills on as long as the guard keeps meeting it.
    const n=max(0,hits.findLastIndex(hit=>t>=hit.at)),age=since(d)
    const on=t<first?0:clamp((last+4-t)/4)*(age<0?1:clamp(1-(age-10)/6))
    if(on&&age<0){const [x,y]=d.at('leftFoot');c.globalAlpha=on;fill(c,silver,()=>shard(c,x,y-.06,PI,1.1,.020))}
    spike(d,n,'rightFoot',1.3,.5,on)
    broken(d,7,.20)
    if(!d.f.touch){const [x,y]=d.at('rightFoot');chips(c,x+.1,y,(t-last-1)/18,{count:7,size:.45,from:-.9,to:.9,big:.2,seed:4,gravity:.9})}
  },
  moon2(d){
    const {c,t,tick,behind,f,foe,skill,state,calm}=d,last=skill.hits.at(-1).at,q=physique(foe.id)
    // The breast of whoever hangs there. When the stone has struck, all that breaks
    // stays at that place, while he himself is thrown off.
    const struck=t>=last,x=struck?.35+.012*min(6,t-last):(foe.x-f.x)*f.face
    const y=(struck?.12:foe.lift||0)-(f.lift||0)+.84*q.leg+.30*q.spine
    // Ticks since the last blow. It holds the two of them for the first twenty.
    const n=t<last?-1:t<last+1?20-min(20,state.stop):20+t-last
    // The thorn that holds him up there goes through the breast: its blunt end in front
    // of him, the point behind. It comes from the boot, so whoever is short gets it from
    // above, and it swings level as he is lifted.
    if(t<last){
      const [fx,fy]=d.at('rightFoot'),level=smooth((t-3)/9)
      const a=clamp(atan2(y-fy,max(.4,x-fx)),-.7,.4)*(1-level)+((calm?0:.05*sin(tick*.18))-.10)*level
      const thorn=()=>gem(c,x-.56*cos(a),y-.56*sin(a),a,1.22,.14)
      if(behind)thorn()
      else{c.save();c.beginPath();c.rect(x-1,y-1,.84,2);c.clip();thorn();c.restore()}
    }
    // He draws the cape around himself and is gone.
    if(t>11&&t<18.5){
      const shut=smooth((t-14.5)/4)
      cloth(c,round(d,{lead:along([[11,2.6],[19,-6.2]],t),span:5.2,wide:.40-.32*shut,flare:.34*(1-shut),long:1.25+.2*shut,hold:0,up:.12+.55*smooth((t-12)/4)}),!behind,clamp((t-11)/1.5))
    }
    if(!behind)chips(c,.1,1.1,(t-17)/14,{count:6,size:.8,big:.12,seed:12,gravity:.5})
    // What falls on them at the end is one stone from the knee down. It goes in at the
    // top and comes out below.
    const fall=clamp((t-117)/2)*(t<last?1:clamp(1-(t-last)/6))
    if(fall){
      const [fx,fy]=d.at('rightFoot'),top=y+.42
      if(behind){gem(c,fx-.02,fy+.34,-PI/2,1.75,.17,{alpha:fall});c.globalAlpha=fall*.7;fill(c,rose,()=>{for(let i=0;i<5;i++)shard(c,fx+(i-2)*.14,fy+.7+noise(i)*.5,PI/2,1.1+noise(i*3),.024)})}
      else{
        c.save();c.beginPath();c.rect(fx-1,top,2,9);c.clip();gem(c,fx-.02,fy+.34,-PI/2,1.75,.17,{alpha:fall});c.restore()
        // Splinters stand up around the place where it has gone in.
        if(struck)for(const i of [-2,2,-1,1,0])gem(c,fx-.02+i*.085,top-.07,PI/2-i*.42,(.40-.06*abs(i))*out((n+1)/5),.05,{alpha:clamp(1-(t-last)/2),seed:i+3})
      }
    }
    if(behind)return
    if(struck){
      chips(c,x,y,n/40,{count:14,size:1.7,big:.34,seed:9,gravity:1.6})
      burst(c,silver,x,y,n/22,{count:12,size:1.5,width:.04,seed:3})
      ripple(c,ruby,x,(t-last-5)/24,{size:1.3,width:.09})
    }
  },
}
// A sickle: the outer edge runs around x, y from one angle to the other, the inner
// one is flatter, so both ends are points. `wide` is its middle.
function crescent(c,x,y,r,from,to,wide,color,alpha,twice=false){
  if(alpha<=0||to<=from)return
  const n=12,sickle=(grow,w,shift=0)=>{
    c.beginPath()
    for(let i=0;i<=n;i++){const a=from+(to-from)*i/n;c.lineTo(x+cos(a)*(r+grow+shift),y+sin(a)*(r+grow+shift))}
    for(let i=n;i>=0;i--){const u=i/n,a=from+(to-from)*u,q=r+shift-grow-w*sin(PI*u)**.8;c.lineTo(x+cos(a)*q,y+sin(a)*q)}
    c.closePath();c.fill()
  }
  c.globalAlpha=alpha*.85;fill(c,ink,()=>sickle(.022,wide))
  c.globalAlpha=alpha;fill(c,color===ruby?deep:'#aebbd6',()=>sickle(0,wide))
  fill(c,color,()=>sickle(0,wide*.62))
  fill(c,color===ruby?rose:'#ffffff',()=>sickle(0,wide*.22))
  if(!twice)return
  c.globalAlpha=alpha*.45;fill(c,ruby,()=>sickle(0,wide*.30,-wide*1.35))
}

const shots={
  // Three stones, each a little different, that turn with their way.
  shard({c,e,shot,age,behind,tick,calm}){
    const a=atan2(e.vy,abs(e.vx)||1e-6),left=shot.life-age,size=.98+.16*noise(e.k*7+1)
    if(behind){
      c.globalAlpha=.75;glow(c,0,0,.26,ruby+'88')
      const long=min(.62,.10+age*.06)
      fill(c,ruby,()=>shard(c,0,0,a+PI,long,.050))
      c.globalAlpha=.9;fill(c,glint,()=>shard(c,0,0,a+PI,long*.7,.016))
      return
    }
    gem(c,-cos(a)*.14*size,-sin(a)*.14*size,a,.34*size,.078*size,{alpha:clamp(left/3),seed:e.k})
    // It catches the light now and then.
    const wink=calm?0:fade((tick+e.k*5)%16,0,2,5)
    if(wink){c.globalAlpha=wink;fill(c,'#ffffff',()=>{for(let i=0;i<4;i++)shard(c,cos(a)*.05,sin(a)*.05+.03,i*PI/2,.13*wink,.014)})}
  },
}

// ----------------------------------------------------------------- the place
// A balcony of a ruined castle over a sea of clouds. He cuts the moon as a jeweller
// cuts a stone: every flight past it leaves a line, every line lets it fill with
// ruby, and in the end it breaks along the lines he has drawn.
//
// The flights, [how steep, how far beside the middle of the moon, the way]. They all
// rise. Lengths are parts of its radius.
const flights=[[.22,.12,1],[.40,-.40,-1],[.62,.44,1],[.10,-.58,-1],[1.00,-.30,1],[.80,.34,-1],[.06,.52,1],[1.24,.10,-1]]
const course=([steep,beside,way])=>({u:way*cos(steep),v:-sin(steep),x:way*sin(steep)*beside,y:cos(steep)*beside})
// The pieces: a disc of radius 1, split by every line and by his fall.
const pieces=(()=>{
  let list=[Array.from({length:36},(_,i)=>[cos(i*tau/36),sin(i*tau/36)])]
  for(const line of [...flights.map(course),{u:0,v:1,x:.02,y:0}]){
    const side=([x,y])=>(x-line.x)*line.v-(y-line.y)*line.u
    list=list.flatMap(points=>[1,-1].map(sign=>points.flatMap((p,i)=>{
      const q=points[(i+1)%points.length],a=side(p)*sign,b=side(q)*sign,k=a/(a-b)
      return [...a>=0?[p]:[],...a*b<0?[[p[0]+(q[0]-p[0])*k,p[1]+(q[1]-p[1])*k]]:[]]
    })))
  }
  return list.map((points,i)=>{
    let area=0,x=0,y=0
    points.forEach(([a,b],j)=>{const [e,f]=points[(j+1)%points.length],k=a*f-e*b;area+=k/2;x+=(a+e)*k/6;y+=(b+f)*k/6})
    return {points,x:x/area,y:y/area,area:abs(area),i}
  }).filter(({area})=>area>.002).map(p=>({...p,points:p.points.map(([a,b])=>[a-p.x,b-p.y]),
    // The light comes from above on the left. No two neighbours are alike.
    tone:clamp(.50-.30*p.x-.34*p.y+.44*(noise(p.i*7+3)-.5))}))
})()
const facets=['#4c0a22','#7a0f2c','#a81433','#d41f3f','#f23c55','#ff7d90','#ffc2cb']

// Things that never change are painted once.
const kept=new Map()
const works={
  // One width of clouds that joins its other end.
  far:()=>clouds(3,['#8fa1d2','#6e81b8','#5569a2'],.62),
  near:()=>clouds(8,['#6f82ba','#4d609a','#37477c'],1),
  left:()=>tower(1),
  right:()=>tower(2),
  rail:()=>picture(720,96,c=>{
    c.scale(1.5,1.5)
    const stone=(x,y,w,h,color='#2b3a6c')=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
    // Balusters of cut stone. Some are missing, and a piece of the rail with them.
    for(let i=0;i<15;i++){
      if(i===6||i===7||i===12)continue
      const x=i*32+8
      stone(x,18,16,38,'#1c274f');stone(x+3,16,10,42);stone(x,30,16,10,'#35467e');stone(x+3,18,3,38,'#6d80b8')
    }
    const top=(from,to)=>{stone(from,4,to-from,13,'#1c274f');stone(from,4,to-from,9,'#4a5c98');stone(from,3,to-from,3,'#b4c3e8')}
    top(0,186);top(262,384);top(406,480)
    facet(c,'#4a5c98',[186,4],[204,8],[196,17],[186,17]);facet(c,'#4a5c98',[262,4],[250,14],[262,17])
    stone(0,56,480,8,'#1c274f');stone(0,56,480,3,'#8193c6')
    for(const [x,y,r] of [[214,50,9],[236,54,6],[395,52,7]])facet(c,'#4a5c98',[x-r,y+6],[x-r*.4,y-r*.7],[x+r*.6,y-r*.5],[x+r,y+6])
  }),
}
const work=name=>{if(!kept.has(name))kept.set(name,(works[name]||(()=>body(bodies[name])))());return kept.get(name)}
// Paints one of those still missing.
const prepare=()=>{const name=[...Object.keys(works),...Object.keys(bodies)].find(name=>!kept.has(name));if(name)work(name)}

function clouds(seed,[top,body,low],size){
  return picture(960,270,c=>{
    c.scale(1.5,1.5)
    for(const [row,color,y] of [[0,top,52],[1,body,66],[2,low,104]]){
      c.fillStyle=color
      const n=13
      for(let i=0;i<n;i++){
        const r=(34+8*row)*size*(.6+.7*noise(seed+i*3+row*7)),x=(i+.6*noise(seed+i+row*20))*640/n
        for(const dx of [-640,0,640]){c.beginPath();c.ellipse(x+dx,y+(12*noise(seed+i*5+row)-6)*size,r*1.25,r,0,0,tau);c.fill()}
      }
      c.fillRect(0,y+8,640,200)
    }
  })
}
// A ruined tower, 170 wide and 470 high. Its inner side, towards the moon, is on the
// right and has the light. The second one has lost its roof and keeps half an arch.
function tower(kind){
  return picture(300,705,c=>{
    c.scale(1.5,1.5)
    const base='#1f2b57',lit='#7387bd',shade='#141d40',edge='#9fb0dc'
    const box=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
    const top=kind===1?66:44
    facet(c,shade,[34,top],[150,top],[156,470],[16,470])
    facet(c,base,[52,top],[150,top],[156,470],[40,470])
    facet(c,lit,[134,top],[150,top],[156,470],[138,470])
    // Courses of stone.
    for(let i=0;i<30;i++){const y=top+14+floor(noise(i)*26)*15,x=52+noise(i*3)*66;box(noise(i*7)>.5?'#293768':'#192348',x,y,14+12*noise(i*5),6)}
    if(kind===1){
      // The crown, and what is left of the pointed roof.
      facet(c,shade,[20,66],[162,66],[150,84],[34,84]);facet(c,lit,[130,66],[162,66],[150,84],[132,84])
      box(base,20,48,142,20);box(edge,20,47,142,3);box(lit,132,48,30,20)
      facet(c,base,[34,48],[52,6],[60,20],[70,-2],[84,48]);facet(c,shade,[34,48],[52,6],[56,48])
      box(base,98,30,22,20);box(lit,140,26,22,24);box(edge,140,24,22,3);box(edge,98,29,22,3)
    }else{
      facet(c,base,[34,46],[46,18],[62,30],[74,4],[92,46]);facet(c,lit,[120,46],[134,28],[150,46]);facet(c,shade,[34,46],[46,18],[52,46])
      box(base,24,44,134,16);box(edge,24,43,134,3);box(lit,134,44,24,16)
    }
    // Windows go right through it.
    c.globalCompositeOperation='destination-out'
    for(const [x,y,w,h] of kind===1?[[78,112,22,44],[82,268,18,40]]:[[72,92,30,58],[84,242,18,36]]){c.fillRect(x,y,w,h);c.beginPath();c.arc(x+w/2,y,w/2,PI,0);c.fill()}
    facet(c,'#000',[30,kind===1?196:170],[44,190],[36,212],[52,228],[38,250],[18,246])
    c.globalCompositeOperation='source-over'
    for(const [x,y,w,h] of kind===1?[[78,112,22,44],[82,268,18,40]]:[[72,92,30,58],[84,242,18,36]]){box(edge,x-3,y,3,h);box(shade,x-5,y+h,w+10,5);if(w>20)box(base,x+w/2-2,y-8,4,h+8)}
  })
}

// What he looks like against the moon: a body painted once, with the boots in ruby and
// a cold edge towards the light, and a cape that moves. One unit is his height, y up,
// and he looks to the right.
const bodies={
  // [bounds], limbs from joint to joint [x, y, half the width], [boots], hair
  fly:[[-.60,-.40,.98,.56],[[[.02,0,.072],[.27,.03,.050],[.40,.04,.040]],[[-.02,-.04,.070],[.14,-.20,.050],[.02,-.25,.036]],
      [[.0,.02,.074],[-.15,.20,.088],[-.21,.28,.034]],[[-.20,.23,.042],[-.36,.26,.032],[-.44,.40,.024]],[[-.12,.22,.040],[-.03,.10,.031],[.09,.17,.024]]],
    [[[.34,.036,.056],[.50,.045,.036]],[[.05,-.24,.050],[-.12,-.28,.030],[-.20,-.24,.020]]],[-.25,.36,2.75]],
  perch:[[-.40,-.05,.40,.72],[[[-.07,.18,.074],[.16,.28,.052],[.13,.16,.042]],[[-.10,.17,.070],[.05,.19,.050],[.01,.12,.040]],
      [[-.08,.19,.078],[.02,.40,.088],[.07,.48,.034]],[[.02,.43,.040],[.16,.30,.032],[.27,.10,.024]],[[-.04,.42,.040],[-.20,.34,.031],[-.27,.20,.024]]],
    [[[.14,.18,.054],[.10,.04,.032],[.19,.015,.018]],[[.02,.14,.050],[-.04,.04,.030],[.04,.015,.018]]],[.11,.555,3.6]],
  stand:[[-.34,-.05,.36,1.06],[[[-.03,.55,.070],[-.06,.30,.049],[-.065,.20,.041]],[[.04,.55,.068],[.10,.31,.048],[.105,.20,.041]],
      [[.0,.57,.070],[.01,.76,.094],[.02,.85,.034]],[[.09,.78,.038],[.21,.67,.030],[.09,.57,.023]],[[-.07,.78,.038],[-.15,.66,.030],[-.10,.55,.023]]],
    [[[-.063,.24,.054],[-.07,.04,.031],[.01,.012,.018]],[[.103,.24,.054],[.11,.04,.031],[.19,.012,.018]]],[.03,.925,3.4]],
}
const sharp=300
function body([box,limbs,boots,[hx,hy,back]]){
  return picture((box[2]-box[0])*sharp,(box[3]-box[1])*sharp,c=>{
    c.scale(sharp,-sharp);c.translate(-box[0],-box[3])
    const chain=joints=>{for(let i=0;i<joints.length;i++){
      const [ax,ay,a]=joints[i];c.beginPath();c.arc(ax,ay,a,0,tau);c.fill()
      if(!i)continue
      const [bx,by,b]=joints[i-1],l=hypot(bx-ax,by-ay),u=(bx-ax)/l,v=(by-ay)/l
      path(c,[[ax-v*a,ay+u*a],[bx-v*b,by+u*b],[bx+v*b,by-u*b],[ax+v*a,ay-u*a]]);c.fill()
    }}
    const head=()=>{
      c.beginPath();c.arc(hx,hy,.064,0,tau);c.fill()
      const p=(r,a)=>[hx+cos(back+a)*r,hy+sin(back+a)*r]
      path(c,[p(.074,-2.5),p(.090,-1.9),p(.096,-1.2),p(.118,-.55),p(.215,-.12),p(.135,.08),p(.185,.34),p(.09,.75)]);c.fill()
    }
    for(const [color,boot,x,y] of [['#7f92cf','#ff7d90',-.011,.013],['#0c1230','#a31534',0,0]]){
      c.save();c.translate(x,y)
      c.fillStyle=color;limbs.forEach(chain);head()
      c.fillStyle=boot;boots.forEach(chain)
      c.restore()
    }
  })
}
function shape(c,x,y,size,way,turn,pose,beat){
  const [box]=bodies[pose],w=sin(beat),v=cos(beat*1.3),cloak='#1a2550',lining='#8d1030'
  c.save();c.translate(x,y);c.scale(way*size,-size);c.rotate(turn)
  if(pose==='fly'){
    facet(c,lining,[-.16,.24],[-.52,.20-.04*w],[-.90,.10+.05*v],[-1.30,.16-.09*w],[-1.12,-.02+.04*v],[-.80,-.10+.04*w],[-.42,-.02-.04*v],[-.10,.10])
    facet(c,cloak,[-.17,.30],[-.52,.34+.05*w],[-.92,.26-.06*v],[-1.30,.16-.09*w],[-.90,.10+.05*v],[-.52,.18-.04*w],[-.14,.16])
    // The stone on the boot.
    facet(c,ink,[.50,.09],[.60,.105],[1.0,.045],[.60,-.015],[.50,0]);facet(c,ruby,[.52,.08],[.61,.09],[.96,.045],[.61,.0],[.52,.01]);facet(c,rose,[.61,.09],[.96,.045],[.63,.055])
  }else if(pose==='perch'){
    facet(c,cloak,[.03,.50],[-.16,.49+.03*w],[-.40,.24+.04*v],[-.56,.02-.05*w],[-.40,-.10],[-.20,.0],[-.10,.20])
    facet(c,lining,[-.24,.20],[-.40,.12+.04*v],[-.56,.02-.05*w],[-.40,-.10],[-.20,.0])
  }else{
    facet(c,lining,[-.04,.74],[-.34,.66-.03*w],[-.66,.50+.05*v],[-1.02,.60-.07*w],[-.86,.34-.05*v],[-.50,.24+.04*w],[-.12,.30])
    facet(c,cloak,[-.05,.86],[-.34,.84+.04*w],[-.68,.66-.05*v],[-1.02,.60-.07*w],[-.70,.54+.04*v],[-.40,.52-.03*w],[-.10,.56])
  }
  c.scale(1,-1);c.drawImage(work(pose),box[0],-box[3],box[2]-box[0],box[3]-box[1])
  c.restore()
}

// Where everything stands. The moon belongs to whoever hangs in front of it and grows
// with the camera, the towers belong to the edges of the picture.
function plan({width:w,unit,ground}){
  const slim=w<620,r=slim?min(.46*w,1.5*unit):.51*unit+79
  return {w,half:w/2+24,slim,r,y:ground-1.66*unit,edge:slim?.40*w:.355*w,size:slim?1.05*unit:.45*unit+66,small:slim?.72:1}
}
// A flight: where he is at -1, 0 and 1 of the way, and how he lies in the air. It
// begins on a tower or in the clouds and ends on a tower or above the picture. The
// blow lands in the middle.
function flight(p,i){
  const {u,v,x,y}=course(flights[i]),mx=x*p.r,my=p.y+y*p.r,wall=way=>(p.edge-way*mx)/abs(u)
  const way=u>0?1:-1,from=min(wall(-way),(362-my)/-v),to=min(wall(way),(my+130)/-v)
  return {way,turn:atan2(-v,abs(u)),low:from<wall(-way),at:k=>[mx+u*k*(k<0?from:to),my+v*k*(k<0?from:to)]}
}
const progress=(i,frame)=>{const long=i<4?9:7;return (frame-crossings[i]+long*.42)/long}
// A line in the air, `k` of its way, that keeps a light core for a while.
function scar(c,p,i,k,width,core){
  const {at}=flight(p,i),[ax,ay]=at(-1.05),[bx,by]=at(-1.05+2.1*clamp(k)),a=atan2(by-ay,bx-ax),long=hypot(bx-ax,by-ay)
  if(k<=0||long<2)return
  const spindle=(wide,color,share)=>{const m=long/2,q=(s,o)=>[ax+cos(a)*(m+m*share*s)-sin(a)*o,ay+sin(a)*(m+m*share*s)+cos(a)*o];facet(c,color,q(-1,0),q(-.3,wide),q(.3,wide),q(1,0),q(.3,-wide),q(-.3,-wide))}
  spindle(width,ruby,1)
  if(core>0){c.globalAlpha*=core;spindle(width*.4,glint,.96);c.globalAlpha=1}
}

function scene(d){
  const {c,t,tick,frame,part,calm}=d,p=plan(d),{w,half,r,y,small}=p
  const on=part==='moon2',f=on?frame:0,drop=122,run=calm?t*.25:t
  // It cracks as soon as he touches it and falls apart when time goes on.
  const blow=f>=drop&&d.state.fx?.findLast(e=>e.skill==='moon2'&&e.power===2),end=f<drop?0:.01+f-drop+(blow?min(20,tick-blow.tick)*.10:0)
  // How full the moon is: every line lets in as much as the last.
  const full=on?crossings.reduce((sum,at)=>sum+smooth((f-at)/7),0)/crossings.length:0,broken=end>0
  const red=broken?max(0,1-end/26):full
  // Night, in bands.
  const bands=['#060a20','#0b1233','#121d4a','#1c2c62','#29407c','#3a5594']
  bands.forEach((color,i)=>{c.fillStyle=blend(color,'#4a0f2e',red*.42*(i/5));c.fillRect(-half,i?-20+i*58:-100,half*2,i?470:180)})
  // Stars, half of them brighter while the others are not.
  for(const half of [0,1]){
    c.globalAlpha=(calm?.55:.55+.25*sin(run*.03+half*PI))*(1-.6*red)
    fill(c,silver,()=>{for(let i=half;i<34;i+=2){const s=1.2+2.2*noise(i*5)**3;c.rect((noise(i*3)-.5)*w,-80+noise(i)*330,s,s)}})
  }
  // Its light on the air around it.
  // In few steps, because every colour of a glow is a picture that is painted once and kept.
  const light=blend('#c4d2f4','#ff5a6e',Math.round(red*5)/5)
  if(!broken)for(const [k,alpha] of [[2.1,.10],[1.6,.13],[1.24,.20]]){c.globalAlpha=alpha*(1+.6*red);c.fillStyle=light;c.beginPath();c.arc(0,y,r*k,0,tau);c.fill()}
  c.globalAlpha=1
  strip(d,p,'far',296,.62,.10,run*.35)
  if(!broken)moon(d,p,f,full,run)
  // The lines stay in the air.
  if(on)for(const i of flights.keys()){
    const k=progress(i,f),old=f-crossings[i]
    c.globalAlpha=clamp(1-end/14)
    if(k>0&&c.globalAlpha)scar(c,p,i,k,(4.2-1.8*clamp(old/30))*small,broken?0:clamp(1-old/22)*.9)
  }
  c.globalAlpha=1
  if(broken){
    shatter(d,p,end)
    // Behind it the real one comes out, thin and far away, and clear of the clouds
    // however far the camera has gone back.
    const k=smooth((end-14)/20)
    if(k){c.save();c.translate(0,min(y-r*.34,150));c.rotate(-.5);c.scale(1,-1);glow(c,0,0,r*.5*k,silver+'66');crescent(c,0,0,r*.17,-1.3,1.3,r*.10,silver,k);c.restore()}
  }
  // The towers, left and right of the moon.
  for(const side of [-1,1]){
    const s=small*(p.slim?.9:1),name=side<0?'left':'right',high=side<0?y-r*.98:y-r*.62
    c.save();c.translate(side*p.edge,high);c.scale(-side*s,s);c.drawImage(work(name),-168,-24,200,470);c.restore()
  }
  // Ledges where he waits, and he himself where he passes behind the one who hangs.
  if(on){
    const ledges=(color,from,high)=>fill(c,color,()=>{for(const i of [0,1,2,3,4]){const {at,way,low}=flight(p,i),[x,h]=at(-1);if(!low)c.rect(x-way*small*14-22*small,h+from,44*small,high*small)}})
    ledges('#141d40',4,9);ledges('#9fb0dc',3,3)
    figures(d,p,f,false)
  }
  strip(d,p,'near',332,.86,.22,run*.6)
  // Where the pieces go in, the clouds splash.
  if(end>10)for(let i=0;i<5;i++){
    const u=(end-12-i*4)/34
    if(u>0&&u<1){c.globalAlpha=(1-u)*.8;c.fillStyle=blend('#8fa1d2','#ff7d90',.35);for(let j=0;j<3;j++){c.beginPath();c.arc((noise(i*3)-.5)*r*2.4+(j-1)*16*(1+u),332-46*sin(PI*u)*(1-.2*j%2),(13-7*u)*small,0,tau);c.fill()}}
  }
  c.globalAlpha=1
  // Moonlight on the clouds and the balcony.
  if(!broken){c.globalAlpha=.55;glow(c,0,346,r*1.5,light+'88',34);c.globalAlpha=1}
  balcony(d,p,light,broken?.25:1)
}
// A strip of clouds that goes round without an end. `depth` is how much of the way of
// the camera it follows.
function strip({c,mid,unit},{half},name,y,size,depth,drift){
  const wide=640*size,shift=((drift+mid*unit*depth)%wide+wide)%wide,image=work(name)
  for(let x=-half-shift;x<half;x+=wide)c.drawImage(image,x,y-44*size,wide+1,180*size)
}
function moon({c,calm},{r,y},f,full,run){
  const disc=()=>{c.beginPath();c.arc(0,y,r,0,tau)}
  c.fillStyle='#b9c6e2';disc();c.fill()
  c.save();disc();c.clip()
  c.fillStyle='#e6ecf8';c.beginPath();c.arc(-r*.10,y-r*.10,r*.98,0,tau);c.fill()
  // Its seas have flat edges, it was always a stone.
  c.fillStyle='#cdd8ee'
  for(const [x,h,k,a] of [[-.42,-.30,.30,.3],[.28,-.46,.20,1.1],[.34,.22,.32,.6],[-.30,.40,.24,2.0],[-.02,-.02,.15,.2]]){c.beginPath();for(let i=0;i<7;i++){const b=a+i*tau/7,q=r*k*(.8+.3*noise(i+x*9));c.lineTo(x*r+cos(b)*q,y+h*r+sin(b)*q*.8)}c.closePath();c.fill()}
  if(full>0){
    // Poured in like wine. Each blow makes it swing.
    const near=crossings.findLast(at=>f>=at)??0,swing=calm?0:10*max(0,1-(f-near)/16)*(r/150)
    const level=y+r-full*r*2.06,surface=dy=>{c.beginPath();c.moveTo(-r,y+r);for(let i=0;i<=12;i++){const x=-r+i*r/6;c.lineTo(x,level+dy+sin(x/r*3.2+f*.55)*swing+sin(x/r*5+run*.12)*r*.012)}c.lineTo(r,y+r);c.closePath();c.fill()}
    c.fillStyle='#ffb3bd';surface(0);c.fillStyle='#e8203f';surface(r*.030);c.fillStyle='#b5122f';surface(r*.62);c.fillStyle='#8d1030';surface(r*1.25)
  }
  // Full, it shows what he has made of it.
  const cut=smooth((f-94)/9)
  if(cut)for(const q of pieces){c.globalAlpha=cut;facet(c,facets[min(6,floor(q.tone*7))],...q.points.map(([a,b])=>[(a+q.x)*r,y+(b+q.y)*r]))}
  c.globalAlpha=1
  c.restore()
  // Glass: an edge and two lights on it.
  arc(c,'#f7faff',0,y,r,r,r*.022)
  c.globalAlpha=.75;arc(c,'#ffffff',0,y,r*.88,r*.88,r*.035,PI*1.08,PI*1.36);arc(c,'#ffffff',0,y,r*.88,r*.88,r*.035,PI*1.40,PI*1.45);c.globalAlpha=1
}
// It breaks where he has cut it. The pieces turn, fall, and the clouds take them.
function shatter({c,calm},{r,y},n){
  for(const q of pieces){
    const u=n/60,out2=out(n/22),k=noise(q.i*3+1),turn=(calm?.3:1)*(noise(q.i*5)-.5)*n*.09
    const x=q.x*r*(1+out2*(.9+.8*k))+(k-.5)*r*.5*out2,h=y+q.y*r*(1+out2*(.7+.6*k))-r*.22*out2+r*3.4*u*u*(.7+.6*k)
    const alpha=clamp((352-h)/26+.2)*clamp(3-3*u)
    if(alpha<=0)continue
    const s=r*(1-.25*u),a=cos(turn),b=sin(turn),flat=cos(turn*2.3),g=([px,py])=>[x+(px*a-py*b)*s*flat,h+(px*b+py*a)*s]
    c.globalAlpha=min(1,alpha)
    facet(c,facets[min(6,floor(clamp(q.tone+.25*abs(sin(turn*2))-.1)*7))],...q.points.map(g))
  }
  c.globalAlpha=1
}
// Him, between the towers. Every second time he passes in front of the two.
function figures({c,tick,calm},p,f,ahead){
  const beat=(calm?0:tick)*.35,{size,small}=p
  for(const i of flights.keys()){
    if((i%2===1)!==ahead)continue
    const way=flight(p,i),k=progress(i,f),big=size*(ahead?1.25:1)
    if(k>0&&k<1){
      const [x,y]=way.at(-1+2*k),[bx,by]=way.at(-1+2*max(0,k-.30))
      // The air he leaves behind.
      c.globalAlpha=.55;fill(c,'#0a0f2a',()=>shard(c,x,y,atan2(by-y,bx-x),hypot(bx-x,by-y),big*.10));c.globalAlpha=1
      shape(c,x,y,big,way.way,way.turn,'fly',beat+i)
    }
  }
  if(ahead)return
  // He waits on a ledge for the next one, at first for some time.
  const next=crossings.findIndex((_,i)=>progress(i,f)<=0)
  if(next>=0&&next<4&&(next?progress(next-1,f)>=1:f>=19)){
    const {at,way,low}=flight(p,next),[x,y]=at(-1)
    if(!low)shape(c,x-way*small*14,y+4,size,way,0,'perch',beat)
  }
  // On top of it all.
  if(f>=101&&f<117){
    const up=smooth((f-112)/5),land=out((f-101)/4)
    c.globalAlpha=clamp(3-3*up)
    shape(c,0,p.y-p.r-size*(.9*(1-land)+3*up),size*.86,1,0,'stand',beat*.7)
    c.globalAlpha=1
  }
}
// The floor: cut slabs that lead to the edge.
function balcony(d,{half},light,bright){
  const {c,mid,unit}=d,far=384,near=580,shift=mid*unit*.5
  const wide=480*.92,at=((shift*.55)%wide+wide)%wide,rail=work('rail')
  for(let x=-half-at;x<half;x+=wide)c.drawImage(rail,x,far-54,wide+1,59)
  c.fillStyle='#2a3767';c.fillRect(-half,far,half*2,near-far)
  // Slabs that catch more light than others.
  const rows=[0,16,38,70,114,196],step=74,first=((shift%step)+step)%step,s=y=>.55+1.05*y/196
  for(const [color,from,to] of [['#33427a',.55,.8],['#3c4c85',.8,1]])fill(c,color,()=>{
    for(let j=0;j<5;j++)for(let i=-10;i<=10;i++){
      const k=noise((i+floor(shift/step))*13+j*5),x=i*step-first+(j%2)*step*.5,a=rows[j],b=rows[j+1]
      if(k<from||k>=to||abs(x*s(b))>half+step*2)continue
      c.moveTo(x*s(a),far+a);c.lineTo((x+step)*s(a),far+a);c.lineTo((x+step)*s(b),far+b);c.lineTo(x*s(b),far+b);c.closePath()
    }
  })
  c.globalAlpha=.42*bright;glow(c,0,far+58,min(half*.72,330),light+'cc',62);c.globalAlpha=1
  fill(c,'#1c2650',()=>{for(let j=0;j<5;j++)c.rect(-half,far+rows[j]-.6-j*.3,half*2,1.2+j*.6)})
  c.fillStyle='#8a9bd0';c.fillRect(-half,far,half*2,2)
}

// Over everything: the line he has just drawn, him if he comes past on our side,
// and at the end small stones that rain down.
function front(d){
  const {c,frame:f,part,calm}=d
  if(part!=='moon2')return
  const p=plan(d)
  for(const i of flights.keys()){
    const k=progress(i,f),old=f-crossings[i]
    if(k<=0||old>12)continue
    c.globalAlpha=clamp(1-old/12);scar(c,p,i,k,3.4*p.small,1)
  }
  c.globalAlpha=1
  figures(d,p,f,true)
  const n=f-122
  if(n<4)return
  for(let i=0;i<(calm?8:16);i++){
    const u=(n*(.012+.010*noise(i))+noise(i*3)*.35)
    if(u>1)continue
    const x=(noise(i*7)-.5)*p.w*1.05,y=-90+680*u*u*.6+u*260,s=(7+9*noise(i*5))*p.small
    const a=noise(i)*3+n*.11*(noise(i*9)-.5),q=(r,b)=>[x+cos(a+b)*r*s,y+sin(a+b)*r*s]
    c.globalAlpha=min(1,(1-u)*4);facet(c,deep,q(1.3,0),q(.6,1.5),q(1,PI),q(.7,-1.4));facet(c,i%3?ruby:rose,q(1.3,0),q(.6,1.5),q(1,PI))
  }
  c.globalAlpha=1
}

// ---------------------------------------------------------------------- sounds
// Three things can be heard of him: a stone that is touched, heavy cloth, and wind
// between towers. Whatever ends in a stone begins with one.
const stone=(v,hz,at=0,length=.4,level=.14)=>v.ring(hz,glass,{at,attack:.002,length,level})
const flap=(v,at,hz=620,level=.8,length=.09)=>{
  v.air(hz,{at,via:hz*1.7,to:hz*.5,q:.9,swell:.035,length,level})
  v.air(hz*4.2,{at:at+.032,q:.9,attack:.002,length:length*.45,level:level*.36})
}
const gust=(v,at,hz,swell,length,level)=>{for(const [k,q] of [[1,2.6],[2.13,6]])v.air(hz*k,{at,via:hz*k*2.1,to:hz*k*.8,q,swell,length,level:level/k})}
const crack=(v,at,size,level)=>v.crumbs(Math.round(10*size),{at,over:.10+.16*size,low:2300,high:7200,q:7,length:.04,level,early:1.6})
const swing=(power,frames)=>v=>cues.swing(v,{power,kind:'kick',lead:frames/60})
const by=(force,...steps)=>steps.map(([at,gain,recipe,when=()=>true,seconds])=>[at,gain,recipe,f=>f.force===force&&when(f),seconds])
const tipped=[.85,v=>{for(const [i,hz] of [2637,3136,3951].entries())stone(v,hz,.03+i*.05,i===2?.55:.26,.15);crack(v,.02,.8,.30)},f=>f.tipped,.9]
// The notes of the eight cuts climb a minor chord, and each still rings with the next.
const climb=[0,3,7,10,12,15,19,22]

export const show={
  moves,shots,scene,front,
  face:{frame:5,turn:.62,rise:.02,near:1.02},
  view:{moon:[[1,1.0,.1],[14,1.08,.15],[24,1.12,.3],[66,1,0]],moon2:[[1,1.14,.4],[18,1.06,.64],[88,1.10,.12],[104,.76,.11],[124,.76,.11],[174,1,.2]]},
  mark:v=>{v.ring(3136,glass,{at:.012,attack:.001,length:.18,level:.062});v.crumbs(3,{at:.008,over:.05,low:3800,high:7000,q:6,length:.022,level:.20})},
  sounds:{
    // All three begin with the same touch of the stone, so the ear knows what comes.
    // How long it takes tells the strength.
    wedge:[
      [1,.8,v=>stone(v,2637,0,.30,.16),,.5],
      ...by(0,[2,.8,v=>{stone(v,3520,.01,.18,.12);v.air(900,{via:2100,to:900,q:1.2,swell:.06,length:.07,level:.4})},,.5],[5,1,swing(0,6),,.5],[11,...tipped]),
      ...by(1,[3,.8,v=>{stone(v,3520,.05,.34,.13);v.air(520,{via:1500,to:700,q:.9,swell:.10,length:.14,level:.40})},,.7],[9,1,swing(1,8),,.6],[17,...tipped]),
      // The heavy one is set down, turned and drawn before it comes.
      ...by(2,[3,.8,v=>{stone(v,1760,.06,.45,.17);stone(v,2637,.17,.45,.14);stone(v,3520,.27,.5,.14);v.air(700,{via:5200,to:1800,q:5,swell:.38,length:.10,level:.62})},,.9],[18,1,swing(2,9),,.8],[27,...tipped]),
    ],
    wedge2:[[2,.85,v=>{flap(v,0,560);flap(v,.10,700);stone(v,1976,.03,.25,.12);stone(v,2637,.11,.3,.12)},,.6],[6,1,swing(2,8),,.8],
      [14,.9,v=>{crack(v,.01,2.2,.55);for(const [i,hz] of [3951,3136,2349].entries())stone(v,hz,.02+i*.035,.5-.06*i,.13);v.tone(150,{to:52,length:.3,level:.26})},f=>f.touch>=14,1]],
    // He grips the cloth, and it cracks when the hem is out.
    cape:[
      [1,.8,v=>flap(v,0,460,.7,.07),,.35],
      ...by(0,[3,.8,v=>{flap(v,.01,760,.95,.08);v.air(3400,{at:.068,q:.8,attack:.001,length:.035,level:.55})},,.4]),
      ...by(1,[4,.85,v=>{flap(v,.055,640,1.05,.11);v.air(3000,{at:.098,q:.7,attack:.001,length:.05,level:.6})},,.5]),
      ...by(2,[5,.70,v=>{flap(v,.02,300,.8,.14);flap(v,.10,380,.95,.14);flap(v,.19,520,1.2,.18);gust(v,.02,330,.17,.24,.55);v.air(2300,{at:.20,q:.6,attack:.001,length:.08,level:.7})},,.7]),
    ],
    shard:[[3,.6,v=>{v.ring(1245,plate,{attack:.002,length:.16,level:.13});v.air(2600,{at:.05,q:2,attack:.002,length:.05,level:.5});for(let i=0;i<3;i++)stone(v,2637,.07+i*.03,.10,.07)},,.5],
      // Flat, over the arch and straight up: the ear knows where they went.
      ...[[2349,2637,2349],[1976,2637,3136],[2637,3951,5274]].flatMap((notes,force)=>by(force,[14,.85,v=>{
        for(const [i,hz] of notes.entries())stone(v,hz,.015+i*[.028,.045,.055][force],.42,.15)
        v.air([1500,1100,900][force],{via:[3000,3200,4600][force],to:[1100,1500,3600][force],q:1.6,swell:.035,length:.16,level:.6})
      },,.8]))],
    crescent:[
      [1,.7,v=>flap(v,0,380,.8,.10),,.4],
      // The moon hums as the leg goes up and falls with the heel.
      ...[[10,.09],[13,.12],[19,.20]].flatMap(([at,up],force)=>by(force,[2,.8,v=>{
        v.tone(740,{via:1480,to:620,over:up+.17,swell:up,length:.26,level:.20,wobble:[7,16]});v.tone(1114,{via:2220,to:930,over:up+.17,swell:up,length:.2,level:.07})
        gust(v,0,520,up,.2,.42)
      },,.8],[at-1,1,swing(force===2?2:1,6),,.7])),
    ],
    turnkick:[[4,.8,v=>{flap(v,0,430);flap(v,.10,560,.9)},,.5],[11,1,swing(2,9),,.8]],
    dive:[[2,.8,v=>{v.tone(2350,{to:780,over:.34,attack:.03,length:.36,level:.11});v.tone(2362,{to:790,over:.34,attack:.03,length:.30,level:.07});gust(v,.05,900,.10,.30,.55);stone(v,3520,.02,.2,.08)},,.7]],
    dive2:[[1,.7,v=>{stone(v,2637,0,.2,.14);stone(v,3951,.06,.35,.12);v.air(800,{via:2600,to:3600,q:1.8,swell:.06,length:.16,level:.45})},,.6]],
    // One stroke of a bell far below, wind, and then the boot.
    moon:[[1,.8,(v,{root})=>{gust(v,.05,260,.62,.7,.30);v.ring(pitch(root+24),plate,{at:.30,attack:.004,length:1.7,level:.13});for(const [i,step] of [48,55,60].entries())stone(v,pitch(root+step),.46+i*.09,.7,.09)},,2.1],[5,1,swing(2,8),,.8],
      // He skims over the balcony with the leg out, stone against stone.
      [12,.75,(v,{root})=>{v.air(620,{via:2900,to:1100,q:2.2,swell:.07,length:.15,level:.55});stone(v,pitch(root+72),.05,.45,.08)},,.7]],
    moon2:[[1,.9,(v,{root})=>{for(const step of [48,55,63])stone(v,pitch(root+step),.01,.8,.10);crack(v,.01,1.6,.45);v.tone(170,{to:60,length:.3,level:.28})},,1],
      [11,.85,v=>{flap(v,0,420,.9);flap(v,.07,620);gust(v,.05,480,.12,.42,.5)},,.8],
      // A blade of air, the note, and a beat underneath. The match stands still for a
      // moment at every cut, so none of them begins before the last one is through.
      ...crossings.map((at,i)=>{
        const from=max(at-5,(crossings[i-1]||0)+1),lead=(at-from)/60
        return [from,.8,(v,{root})=>{
          v.air(1500,{via:5200,to:1200,q:2.4,swell:lead,length:.09,level:.62})
          stone(v,pitch(root+48+climb[i]),lead,.85,.11+.006*i);v.tone(pitch(root+36+climb[i]),{at:lead,type:'triangle',attack:.004,length:.35,level:.10})
          v.tone(118,{to:56,at:lead,length:.16,level:.22+.02*i})
        },,1]
      }),
      // Nothing but wind and one high note, then he falls.
      [100,.8,(v,{root})=>{gust(v,0,300,.14,.26,.55);stone(v,pitch(root+72),.03,.6,.07)},,.8],
      [115,.9,v=>{v.tone(3300,{to:900,over:.13,attack:.02,length:.13,level:.10});v.air(1200,{via:6200,to:2400,q:1.2,swell:.11,length:.06,level:.6})},,.4],
      [122,.82,(v,{root})=>{
        v.tone(98,{to:31,length:.9,level:.42});v.air(5200,{type:'highpass',attack:.002,length:.5,level:.26})
        for(const [i,step] of [70,67,63,60,58,55,51,48].entries())stone(v,pitch(root+step),.01+i*.055,.9-.05*i,.12)
        v.crumbs(34,{at:.01,over:1.1,low:1800,high:7600,q:8,length:.05,level:.60,early:1.5})
      },,1.7],
      [130,.6,v=>{for(let i=0;i<9;i++)stone(v,[2637,3136,3951,4699,5274][i*7%5],.05+i*.11+.04*(i%2),.3,.075*(1-i*.07));gust(v,.1,280,.5,.7,.35)},,1.7]],
  },
}
