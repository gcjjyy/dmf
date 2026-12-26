// 최강맥둥이 carries half a kitchen and all of a bedroom with him: a bowl, a fork, a
// blanket, a pillow. Nothing here glows. These are things with an outline, and most
// of them are soft.
import {arc,blend,burst,clamp,fade,fill,glow,ink,noise,out,picture,polygon,ripple,shard,smooth,tau} from '../arena-brushes.js'
import {tones} from '../arena-impacts.js'
import {stage} from '../arsenal.js'
import {combatPose,gapOf} from '../contact.js'
import {pose} from '../motion.js'
import {physique} from '../physique.js'
import {reaction} from '../reactions.js'
import {cues} from '../sound-effects.js'
import {pitch} from '../sound-voice.js'
import {pool} from './09-maekdungi.js'

const {abs,cos,floor,max,min,sin,PI}=Math
const lav='#b4a9d0', fluff='#e2dcf3', dusk='#7d70a6', rice='#fffaf0', metal='#c3cad8', shine='#f4f7fc', iron='#79819a'
const broth='#f08a2c', oily='#ffbb5c', noodle='#ffe6a3', wheat='#d8a452', onion='#7dbb4e', yolk='#ffc43a', chilli='#e0432e'

// ----------------------------------------------------------- things of his own
// One closed shape with an outline.
function solid(c,color,path,line=.022){
  c.beginPath();path(c);c.closePath()
  c.lineJoin='round';c.strokeStyle=ink;c.lineWidth=line*2;c.stroke()
  c.fillStyle=color;c.fill()
}
const oval=(x,y,rx,ry,from=0,to=tau,turn=0)=>c=>c.ellipse(x,y,rx,ry,turn,from,to)
const shape=points=>c=>points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y))
// A thick line with an outline, for whatever hangs, waves or is held.
function rope(c,color,points,width=.03,line=.018){
  c.lineCap=c.lineJoin='round'
  for(const [shade,w] of [[ink,width+line*2],[color,width]]){
    c.beginPath()
    points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y))
    c.strokeStyle=shade;c.lineWidth=w;c.stroke()
  }
}
const strand=(x,y,angle,length,wave=.03,phase=0,n=9)=>Array.from({length:n+1},(_,i)=>{
  const u=i/n,s=sin(u*PI*2.4+phase)*wave*min(1,u*4)
  return [x+cos(angle)*length*u-sin(angle)*s,y+sin(angle)*length*u+cos(angle)*s]
})
// Breath, steam, dust: round lumps with one outline around all of them.
function cloud(c,x,y,r,{wide=1,count=6,seed=0,turn=0,shades=[lav,fluff]}={}){
  if(r<=0)return
  const lumps=[[x,y,r*.66]]
  for(let i=0;i<count;i++){
    const a=turn+i*tau/count+noise(seed+i)*.7
    lumps.push([x+cos(a)*r*.62*wide,y+sin(a)*r*.42,r*(.40+.20*noise(seed+i*3))])
  }
  // The lumps of a layer are one shape, so that no seams show while a cloud fades.
  const lay=(color,grow,dx=0,dy=0)=>fill(c,color,()=>{
    c.beginPath()
    for(const [px,py,s] of lumps){
      const q=max(.001,s*grow+(color===ink?.02:0))
      for(let k=0;k<9;k++)c[k?'lineTo':'moveTo'](px+dx*s+cos(k*tau/9)*q,py+dy*s+sin(k*tau/9)*q)
      c.closePath()
    }
    c.fill()
  })
  lay(ink,1);lay(shades[0],1);lay(shades[1],.70,-.06,.20)
}
// The bowl everything ends in. The middle of its opening is at x, y, `r` half as
// wide, turned by `turn`: at PI it stands on its head.
function bowl(c,x,y,r,turn=0,{full=true,steam=0,alpha=1,worn=false}={}){
  if(alpha<=0)return
  c.save();c.translate(x,y);c.rotate(turn);c.globalAlpha=alpha
  const up=!worn&&cos(turn)>-.2,line=min(.024,r*.09)
  const opening=()=>{
    solid(c,shine,oval(0,0,r,r*.27),line)
    fill(c,full?broth:iron,()=>{c.beginPath();oval(0,0,r*.86,r*.20)(c);c.fill()})
    if(!full)return
    fill(c,noodle,()=>{for(const [dx,rx] of [[-.34,.34],[.10,.40],[.42,.26]]){c.beginPath();oval(dx*r,r*.05,rx*r,r*.13)(c);c.fill()}})
    for(const [dx,s] of [[-.30,.20],[.12,.26]])arc(c,wheat,dx*r,r*.06,s*r,r*.08,r*.045)
    // Half an egg and what is green.
    solid(c,rice,oval(r*.50,r*.09,r*.20,r*.13),line*.6)
    fill(c,yolk,()=>{c.beginPath();oval(r*.50,r*.09,r*.10,r*.065)(c);c.fill()})
    fill(c,onion,()=>{for(const [dx,dy] of [[-.60,.06],[-.10,-.08],[.20,.14]]){c.beginPath();oval(dx*r,dy*r,r*.08,r*.045)(c);c.fill()}})
  }
  const body=()=>{
    solid(c,iron,shape([[-r*.40,-r*.66],[r*.40,-r*.66],[r*.34,-r*.88],[-r*.34,-r*.88]]),line)
    solid(c,metal,oval(0,0,r,r*.80,PI,tau),line)
    fill(c,iron,()=>{c.beginPath();oval(0,0,r*.94,r*.74,-PI*.42,-PI*.05)(c);c.closePath();c.globalAlpha=alpha*.45;c.fill();c.globalAlpha=alpha})
    c.lineCap='round';arc(c,shine,0,0,r*.80,r*.60,r*.09,PI*1.10,PI*1.34)
  }
  if(up){body();opening()}else{opening();body()}
  c.restore()
  if(steam)for(let i=0;i<3;i++)rope(c,rice,strand(x+(i-1)*r*.5,y+r*.3,PI/2,r*(.5+.2*i%2),r*.10,steam*.15+i*2,6),r*.05,.008)
}
// A quilt: light squares, dark seams, a folded edge.
function quilt(c,points,seams,line=.024){
  solid(c,lav,shape(points),line)
  c.lineCap='round';c.strokeStyle=dusk;c.lineWidth=.018
  for(const [x0,y0,x1,y1] of seams){c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.stroke()}
}
// The same quilt when it is on the way: a row of [x, y, x, y] from its far edge to the one
// that hangs towards whoever looks on. Every square of it is stuffed.
function duvet(c,rows,line=.022){
  const top=rows.map(r=>r.slice(0,2)),hem=rows.map(r=>r.slice(2))
  const stuffed=(edge,other)=>edge.flatMap(([x,y],i)=>{
    if(i===edge.length-1)return [[x,y]]
    const [a,b]=edge[i+1],long=Math.hypot(a-x,b-y)||1,side=(b-y)*(other[i][0]-x)-(a-x)*(other[i][1]-y)>0?1:-1
    return [[x,y],[(x+a)/2-side*(b-y)/long*.022,(y+b)/2+side*(a-x)/long*.022]]
  })
  solid(c,lav,shape([...stuffed(top,hem),...stuffed(hem,top).reverse()]),line)
  const half=top.map(([x,y],i)=>[(x+hem[i][0])/2,(y+hem[i][1])/2])
  c.lineCap=c.lineJoin='round';c.strokeStyle=dusk;c.lineWidth=.018;c.beginPath()
  for(let i=1;i<top.length-1;i++){c.moveTo(...top[i]);c.lineTo(...hem[i])}
  half.forEach((p,i)=>c[i?'lineTo':'moveTo'](...p));c.stroke()
  // Both ends have a light border.
  const n=top.length-1,part=(p,q)=>[p[0]+(q[0]-p[0])*.6,p[1]+(q[1]-p[1])*.6]
  for(const [i,j] of [[0,1],[n,n-1]])solid(c,fluff,shape([top[i],part(top[i],top[j]),part(hem[i],hem[j]),hem[i]]),.014)
}
const melt=(a,b,u)=>u<=0?a:u>=1?b:a.map((row,i)=>row.map((v,j)=>v+(b[i][j]-v)*u))
// Over whoever has been knocked down, from his feet to his belly and no further.
function tucks({f,foe,floor}){
  const q=physique(foe.id),p=reaction(foe,f)||combatPose(foe,f),side=foe.face*f.face,up=(foe.lift||0)-(f.lift||0),far=(foe.x-f.x)*f.face
  const lean=p.body[2],place=([x,y])=>[far+side*x,up+y],hip=place(p.hip),feet=place([(p.leftFoot[0]+p.rightFoot[0])/2,(p.leftFoot[1]+p.rightFoot[1])/2])
  const belly=place([p.hip[0]-sin(lean)*.34*q.spine,p.hip[1]+cos(lean)*.34*q.spine]),thick=.20*q.chest
  return [.27,.20,.18,.20,.23,.24,.20].map((h,i)=>{
    const v=i/6*1.5,[a,b,w]=v<1?[feet,hip,v]:[hip,belly,(v-1)*2],x=a[0]+(b[0]-a[0])*w,y=a[1]+(b[1]-a[1])*w
    return [x,y+h+thick-.20,x-.04,max(floor+.02,y-.22)]
  })
}
// The fork he eats with, its points at the end. From x, y along `angle`.
function fork(c,x,y,angle,length,size=1){
  c.save();c.translate(x,y);c.rotate(angle)
  const neck=length-.40*size,tines=.24*size,half=.105*size
  solid(c,dusk,shape([[-.10,-.034*size],[neck*.52,-.030*size],[neck*.52,.030*size],[-.10,.034*size]]))
  solid(c,metal,shape([[neck*.50,-.018*size],[neck,-.022*size],[neck,.022*size],[neck*.50,.018*size]]))
  solid(c,metal,shape([[neck-.02,-.03*size],[neck+.07*size,-half],[neck+.18*size,-half],[neck+.18*size,half],[neck+.07*size,half],[neck-.02,.03*size]]))
  for(const k of [-1,-.33,.33,1])solid(c,metal,shape([[neck+.15*size,k*half*.80-.016*size],[length-.04*size,k*half*.80-.012*size],[length,k*half*.80],[length-.04*size,k*half*.80+.012*size],[neck+.15*size,k*half*.80+.016*size]]),.014)
  fill(c,shine,()=>{c.fillRect(neck+.06*size,half*.30,.11*size,.03*size);c.fillRect(neck*.54,.002,neck*.42,.010*size)})
  c.restore()
}
// What he sits on, seen from the side.
function cushion(c,x,y,half,flat=1){
  const h=.10*flat
  solid(c,dusk,oval(x,y,half,h))
  solid(c,lav,oval(x,y+h*.35,half*.94,h*.74),.012)
  arc(c,fluff,x,y+h*.45,half*.62,h*.36,.016,PI*.15,PI*.85)
  for(const s of [-1,1])fill(c,yolk,()=>{polygon(c,5,x+s*half,y,.035,.05);c.fill()})
}
// Dust along the floor behind whatever slides.
function trail(d,x,length,strength,seed=0){
  if(strength<=0)return
  const {c,floor:y}=d
  c.globalAlpha=strength
  for(const [color,w] of [[dusk,.034],[fluff,.014]])fill(c,color,()=>{for(let i=0;i<6;i++)
    shard(c,x-.12*i*noise(seed+i),y+.03+.035*(i%4),PI,length*(.45+.55*noise(seed+i*3)),w*(.6+.5*noise(seed+i)))})
  c.globalAlpha=1
}
// The way of a foot round him, on a circle that lies on the floor: thin where it began.
function wipe(c,color,x,y,r,a,b,width,rise=0){
  if(b<=a)return
  const n=14,line=wide=>Array.from({length:n+1},(_,i)=>{const u=i/n,h=a+(b-a)*u,q=r-wide*u;return [x+cos(h)*q,y+sin(h)*q*.19+rise*u*u]})
  fill(c,color,()=>{c.beginPath();shape([...line(0),...line(width).reverse()])(c);c.closePath();c.fill()})
}
// Everything he says.
const words='후우우 덥석 털썩 든든 퉁 텅 터엉 출렁 쿨 데굴 뻥 하암 여기요 아 꿀꺽 냠 끄윽 콕 쭈욱 쿵 풍덩 휘적휘익 톡톡 음 싱겁다 화끈 땡 꾸르륵 끄으윽 복 잘 먹었습니다'
const mouth=at=>{const [x,y]=at('head');return [x+.17,y+.01]}
const meets=({f,foe})=>(foe.x-f.x)*f.face-.17*physique(foe.id).depth
// Ticks since his blow met something: the clock of a cloud does not stop with the frame.
const since=({f,state,tick,skill})=>f.touch?tick-(state.fx?.findLast(e=>e.skill===skill.id&&state.fighters[e.attacker]===f&&/hit|ko|block|just/.test(e.type))?.tick??tick):0
// What the belly hits is a drum: its rings stand upright and run outwards.
function drum({c},x,y,u,big,alpha){
  if(alpha<=0||u>=1)return
  c.globalAlpha=alpha;c.lineCap='round'
  for(let i=2;i>=0;i--){
    const s=(.40+.26*i+.34*out(u))*big
    for(const [color,w] of [[ink,.080],[[rice,fluff,lav][i],.048]])arc(c,color,x-.10+.04*i,y,(.05+.10*i+.10*out(u))*big,.42*s,w,-PI*.60,PI*.60)
  }
}
// Whatever wobbles, on both sides of him.
function wobble(c,x,y,u,s){
  if(u<=0||u>=1)return
  c.globalAlpha=1-u*u;c.lineCap='round'
  for(const side of [-1,1])for(const [color,w] of [[ink,.055*(1-u*.5)],[fluff,.030*(1-u*.5)]])
    arc(c,color,x,y,s+.18*u,s*.62+.10*u,w,side<0?PI*.84:-PI*.16,side<0?PI*1.16:PI*.16)
}

// ---------------------------------------------------------------------- moves
const moves={
  // The breath leaves him, sinks and lies on the floor, and his leg goes through it.
  sigh(d){
    const {c,t,behind,k,edge,at,force}=d,big=[.72,1,1.35][force],[x,y]=mouth(at),on=k(0)
    // The foot comes round from behind, on the side of whoever looks on.
    const turn=PI*(1.02+.98*smooth((t-16)/10)),r=edge(0),alpha=t<26?.55*clamp((t-17)/3):on
    if(behind){
      trail(d,-.25,.55+.35*force,fade(t,17,20,30))
      return
    }
    for(let i=0;i<3+force;i++){
      const u=(t-4-i*2.4)/14
      if(u<=0||u>=1)continue
      c.globalAlpha=.94
      cloud(c,x+.06+.36*big*out(u),y-.06-.42*u*u,(.04+.15*sin(PI*min(1,u*1.15)))*big,{seed:i*9,count:5,wide:1.15})
    }
    d.text(['후','후우','후우우'][force],x-.62,y+.40+.10*smooth((t-6)/16),.19+.04*force,{color:rice,alpha:fade(t,5,9,24),turn:.10})
    if(alpha>0){
      c.globalAlpha=alpha
      for(const [i,shade] of (t<26?[dusk,lav]:[lav,rice]).entries())wipe(c,shade,.02,.08+.03*i,r+.02-.06*i,max(PI*1.02,turn-2.3+.35*i),turn+.03,.46-.22*i,.10+.05*i)
    }
    if(on){
      c.globalAlpha=on
      for(let i=0;i<3;i++)cloud(c,r-.10-.17*i,.10+.05*i,(.11-.02*i)*big**.5,{seed:20+i,count:5,wide:1.2})
    }
  },
  // Two hands on the floor. They close like tongs, and only while they are bright do
  // they hold.
  sigh2(d){
    const {c,t,behind,at,skill}=d,[x,y]=at('rightHand'),{from,to}=skill.grab
    if(behind){trail(d,-.35,.55+.30*d.force,fade(t,from-6,from-2,to+3),4);return}
    const on=t<from?.4*fade(t,from-5,from-2,30):t<=to?1:clamp((to+4-t)/3),wide=.10+.22*clamp((from+2-t)/6)
    if(on<=0)return
    c.globalAlpha=on;c.lineCap='round'
    for(const s of [-1,1])for(const [color,w] of [[ink,.085],[t<from?dusk:lav,.052],[rice,.016]])
      arc(c,color,x+.05+s*wide*.4,y+.03,wide,.17,w,s<0?PI*.68:-PI*.32,s<0?PI*1.32:PI*.32)
  },
  // Pulls, and sits down where it is soft.
  sigh3(d){
    const {c,t,behind,at}=d,[hx,hy]=at('hip')
    // The cushion gets there just in time, sinks to the floor with him when nobody lies
    // under it any more, and stays there when he gets up.
    const come=clamp((t-23)/11),soft=t<34?1:t<38?.55:t<44?.75:.9,left=1-smooth((t-54)/9),down=smooth((t-44)/7)
    if(come>0&&left>0&&behind===t>=47){
      c.save();c.translate((hx+.02)*(1-down)+.08*down-1.25*(1-come),t<34?.34+.62*sin(PI*(.35+.65*come)):(hy-.24)*(1-down)+.10*down);c.rotate(-1.1*(1-come))
      c.globalAlpha=left*min(1,come*4);cushion(c,0,0,.36+.06*(1-soft),soft)
      c.restore()
    }
    c.globalAlpha=1
    if(behind){
      for(const [start,size,x] of [[15,.8,1.05],[34,1.25,.45]]){
        const u=(t-start)/18
        ripple(c,lav,x,u,{size,width:.09})
        if(u>0&&u<1){c.globalAlpha=1;for(const s of [-1,1])cloud(c,x+s*(.35+.55*out(u))*size,.10+.10*u,.17*size*(1-u),{seed:start+s,count:5,wide:1.3})}
      }
      return
    }
    d.text('덥석',-.62,.86+.12*out(t/8),.26,{color:rice,alpha:fade(t,0,2,14),turn:.10})
    d.text('털썩',hx-.72,1.10+.16*out((t-34)/10),.34,{color:rice,alpha:fade(t,32,34,56),turn:.12})
    // What was in the cushion takes its time.
    feathers(c,hx,.50,(t-34)/30,d.floor)
  },
  // First comes the belly, and what it meets flies off as from a drum.
  belly(d){
    const {c,t,behind,k,edge,high,at,force,skill}=d,start=skill.hits[0].at,on=k(0),[hx,hy]=at('hip'),big=.78+.22*force
    const run=fade(t,4,8,start+3)
    if(behind){
      trail(d,-.30,.5+.4*force,run,force*5)
      if(run>0){c.globalAlpha=run*.8;fill(c,lav,()=>{for(let i=0;i<5+2*force;i++)shard(c,-.42-noise(i)*.25,.35+noise(i*3)*.85,PI,.35+.35*force*noise(i*5),.022)})}
      // Nothing common gets through this much padding. It is there as long as it helps.
      const [from,to]=skill.armor||[0,-1],thick=clamp((t-from+1)/2)*clamp((to+3-t)/3)
      if(!skill.armor||thick<=0)return
      const round=[['hip',.40,.34],['chest',.40,.36],['head',.31,.31],['leftFoot',.17,.14],['rightFoot',.17,.14],['leftHand',.13,.13],['rightHand',.13,.13]]
      c.globalAlpha=thick
      for(const [color,grow] of [[ink,.045],[fluff,.020],[lav,-.012]])fill(c,color,()=>{for(const [i,[name,rx,ry]] of round.entries()){
        const [px,py]=at(name),s=grow+(d.calm?0:.014*sin(d.tick*.8+i*2))
        polygon(c,14,px,py,rx+s,ry+s);c.fill()
      }})
      return
    }
    const armor=skill.armor?fade(t,skill.armor[0]-1,skill.armor[0]+2,skill.armor[1]+3):0
    d.text('든든',hx-.66,hy+.62,.24,{color:rice,alpha:armor,turn:.08})
    if(on>0)drum(d,edge(0),high(0),(t-start)/8,big,on)
    d.text(['퉁','텅','터엉'][force],hx-.72-.12*force,hy+.70,.24+.07*force,{color:rice,alpha:fade(t,start-1,start,start+10),turn:.12})
    // It goes on wobbling on the way back.
    for(let i=0;i<3;i++)wobble(c,hx+.06,hy+.18,(t-start-5-i*5)/8,.38)
  },
  // Somebody flew off, and that is where the drum belongs.
  belly2(d){
    const {c,t,behind,at,force}=d,[hx,hy]=at('hip'),big=.78+.22*force
    if(behind)return
    const x=min(meets(d),hx+.62)
    drum(d,x,hy+.12,(t-1)/7,big,clamp((8-t)/4))
    burst(c,fluff,x,hy+.12,(t-1)/11,{count:9,size:.55+.18*force,width:.045,from:-1.2,to:1.2})
    d.text(['퉁','텅','터엉'][force],hx-.74-.12*force,hy+.74,.26+.08*force,{color:rice,alpha:fade(t,0,1,9),turn:.12})
    for(const from of [6,12,18])wobble(c,hx+.06,hy+.18,(t-from)/8,.38)
    d.text('출렁',hx-.62,hy+.62+.08*out((t-9)/12),.22,{color:rice,alpha:fade(t,9,12,27),turn:.10*sin(t*.55)})
  },
  // At home wherever he lies down: a pillow, a blanket that breathes, and a clock that
  // says how much longer it takes until it has done him good.
  lie(d){
    const {c,t,behind,at,f,tick,calm,skill}=d,[hx,hy]=at('hip'),[nx,ny]=at('head')
    const slide=skill.travel[0]?.[2]||0,there=smooth((t-9)/6),gone=clamp((t-25)/9),breath=calm?0:sin(tick*.10)
    if(behind){
      if(slide)trail(d,slide>0?-.45:.75,slide>0?.7:-.6,fade(t,5,9,17),2)
      if(there<=0||gone>=1)return
      c.globalAlpha=there*(1-gone)
      alarm(c,nx-.42,.18,.16,min(1,f.wait/(skill.hold?.need||60)),calm?0:tick)
      return
    }
    pillow(c,nx+.16,there*(1-gone))
    if(there>0&&gone<1){
      // Thrown over him from the feet up, and thrown off again.
      const lift=.55*gone+.50*(1-there),x=.28*gone,puff=.022*breath,top=y=>y+lift*.6+puff
      const hem=nx+.44
      c.globalAlpha=min(1,there*1.6)*(1-gone)
      const over=[[hem+x,.12+lift],[hem+.02+x,top(.50)],[hem+.20+x,top(.64)],[hx+.12+x,top(.66)],[hx+.34+x,top(.60)],[hx+.50+x,top(.44)],[hx+.60+x,.10+lift]]
      quilt(c,over,[[hem+.24+x,.12+lift,hem+.22+x,top(.62)],[hx+.14+x,.11+lift,hx+.12+x,top(.64)],[hx+.38+x,.11+lift,hx+.33+x,top(.58)],[hem+.03+x,.36+lift*.8,hx+.54+x,.34+lift*.8]])
      solid(c,fluff,shape([[hem-.02+x,.12+lift],[hem+x,top(.51)],[hem+.13+x,top(.60)],[hem+.13+x,.12+lift]]),.018)
    }
    c.globalAlpha=1
    if(f.wait>2&&t<21){
      // A bubble at his nose, in time with the blanket, and what one hears.
      const r=.075+.040*breath,bx=nx+.30,by=ny+.13+r*.4
      c.globalAlpha=.72;fill(c,fluff,()=>{polygon(c,14,bx,by,r,r);c.fill()})
      c.globalAlpha=1;arc(c,ink,bx,by,r,r,.022);fill(c,rice,()=>{polygon(c,6,bx-r*.35,by+r*.35,r*.24,r*.18);c.fill()})
      for(let i=0;i<2;i++){
        const u=calm?.16+.54*i:((tick*.011+i*.5)%1)
        d.text('쿨',nx+.10-.34*u,ny+.40+.62*u,.19+.13*u,{color:rice,alpha:fade(u,0,.12,1.1),turn:.25*sin(u*7+i)})
      }
    }
  },
  // Rolled up in the blanket like rice in seaweed.
  lie2(d){
    const {c,t,behind,k,edge,skill}=d,{at:from,to}=skill.hits[0],end=skill.travel[0][1]+1
    const on=clamp((t-3)/3)*clamp((end+3-t)/4),turn=-(1.42-(1.42+tau)*smooth((t-1)/(end-1)))
    if(behind){
      trail(d,-.30,.6+.35*d.force,fade(t,4,9,end+2),d.force*3)
      return
    }
    if(on>0){
      // Seen from the side: layer over layer, and a loose end that flaps. Head and feet
      // stay outside.
      const cx=0,r=.48*(.45+.55*on),y=.465*(.45+.55*on),layer=(from,to,rest)=>Array.from({length:31},(_,i)=>{const a=-turn+i*PI*3.6/30,q=from+(to-from)*i/30;return [cx+cos(a)*q,y+sin(a)*q*rest]})
      c.globalAlpha=min(1,on*2.5)
      solid(c,lav,oval(cx,y,r,r*.96))
      c.lineCap=c.lineJoin='round'
      for(const [color,w] of [[fluff,.060],[dusk,.022]]){c.beginPath();for(const [px,py] of layer(.05,r*.96,.96))c.lineTo(px,py);c.strokeStyle=color;c.lineWidth=w;c.stroke()}
      const a=-turn+PI*3.6,ex=cx+cos(a)*r,ey=max(.10,y+sin(a)*r)
      solid(c,fluff,shape([[ex,ey],[ex+cos(a-1.9)*.30,max(.05,ey+sin(a-1.9)*.30)],[ex+cos(a-1.5)*.17,max(.05,ey+sin(a-1.5)*.17)]]),.018)
    }
    const live=k(0)
    if(live>0){
      const r=edge(0)
      c.globalAlpha=live
      for(let i=0;i<3;i++)cloud(c,r-.10-.20*i,.12+.02*i,.13-.02*i,{seed:i*5,turn:t*.3,count:5,wide:1.2})
      fill(c,rice,()=>{for(let i=0;i<3;i++)shard(c,r-.10-.05*i,.24+.12*i,PI,.44,.018)})
    }
    d.text(['데굴','데굴','데굴데굴'][d.force],-.62,1.02+.05*sin(t*.6),.22,{color:rice,alpha:fade(t,from-3,from,to+5),turn:.12*sin(t*.45)})
  },
  // Everybody knows the night on which one kicks the blanket off. It goes up, and whoever
  // lies there afterwards is tucked in: the other one, or himself if he has missed.
  lie3(d){
    const {c,t,behind,k,at,f,floor,calm}=d,[lx,ly]=at('leftFoot'),[rx,ry]=at('rightFoot'),x=(lx+rx)/2,y=max(ly,ry),on=k(0)
    if(behind){ripple(c,lav,-.1,(t-6)/16,{size:.8,width:.08});return}
    const away=d.skill.hits[0].to-1,left=clamp((57-t)/6),u=clamp((t-away)/22),there=smooth((t-away-17)/7)
    if(left>0){
      // Off the bed, over the soles, and with its hem behind them.
      const kicked=[[-.64,-.44,.24],[-.51,-.17,.26],[-.33,.05,.25],[-.12,.15,.23],[.07,.15,.21],[.19,.05,.19],[.24,-.12,.15]].map(([a,b,w])=>[x+a,y+b,x+a-.05,y+b-w])
      const bed=[.50,.60,.66,.66,.61,.52,.38].map((h,i)=>[-.28+.137*i,h,-.28+.137*i,.12]),off=smooth((t-1)/5)
      // On its way it swings like a leaf. If he has kicked nobody it stays above him, so that
      // it does not look as if it had hit.
      const [ox,oy]=f.clean?tucks(d)[3]:[.16,.30],go=smooth(u),up=f.clean?.40:.02,cx=up+(ox-up)*go,cy=(1.42+floor)*(1-go)+oy*go+(f.clean?1.3:2.4)*u*(1-u)
      const tilt=.62*sin(1.1-u*6)*(1-u*.7),flying=Array.from({length:7},(_,i)=>{
        const v=(i/6-.5)*1.12,w=.06*sin(i*1.5-(calm?0:t*.45))*(1-.5*u),a=cx+v*cos(tilt)-w*sin(tilt),b=cy+v*sin(tilt)+w*cos(tilt)
        return [a,b,a-.05,b-.20-.11*cos(tilt)]
      })
      const down=f.clean?tucks(d):[.46,.50,.49,.45,.39,.31,.18].map((h,i)=>{const far=.30*smooth((t-42)/9),low=1-.55*smooth((t-42)/9);return [-.10+far+.125*i,floor+h*low,-.12+far+.125*i,floor+.04]})
      c.globalAlpha=left
      duvet(c,t<away?melt(bed,kicked,off):melt(melt(kicked,flying,smooth((t-away)/5)),down,there))
    }
    if(on>0){
      c.globalAlpha=on;c.lineCap='round'
      for(let i=0;i<2;i++)for(const [color,w] of [[ink,.080],[[rice,lav][i],.050]])arc(c,color,x+.02,y-.12,.30+.11*i,.34+.12*i,w,PI*.12,PI*.62)
    }
    d.text('뻥',-.62,1.0+.14*out((t-7)/9),.40,{color:rice,alpha:fade(t,5,7,24),turn:.14})
  },
  // Slept well. The bubble bursts, and he needs a yawn for the rest.
  lie4(d){
    const {c,t,behind,at}=d,[nx,ny]=at('head')
    if(behind){
      const left=clamp((26-t)/10)
      if(left>0){c.globalAlpha=left;alarm(c,-1.08,.18,.16,1,d.calm?0:t*3)}
      pillow(c,-.50,left)
      return
    }
    const off=clamp((22-t)/8),x=.10+.03*t
    if(off>0){c.globalAlpha=off;quilt(c,[[x-.30,.07],[x-.24,.24],[x+.02,.30],[x+.30,.26],[x+.42,.07]],[[x-.06,.08,x-.02,.29],[x+.20,.08,x+.20,.28]])}
    burst(c,fluff,nx+.20,ny+.14,(t-1)/8,{count:7,size:.26,width:.022})
    const u=(t-19)/17,[mx,my]=[nx+.17,ny-.02]
    if(u>0&&u<1){c.globalAlpha=min(1,(1-u)*4);gape(c,mx-.02,my-.02,.10*sin(PI*min(1,u*1.3)),.13*sin(PI*min(1,u*1.3)))}
    d.text('하암',nx-.66,ny+.18+.12*out(u),.27,{color:rice,alpha:fade(t,19,23,38),turn:.12})
  },
  // Out of the pocket, onto both hands, and up.
  bowl(d){
    const {c,t,behind,at}=d,[ax,ay]=at('leftHand'),[bx,by]=at('rightHand')
    if(behind){ripple(c,lav,.1,(t-16)/14,{size:.6});return}
    if(t<d.skill.shots[0].at){const size=.5+.5*out((t-3)/6);if(t>3)bowl(c,(ax+bx)/2+.03,max(ay,by)+.17*size,.25*size,.10*sin(t*.8),{steam:d.calm?1:d.tick})}
    else{
      burst(c,oily,(ax+bx)/2+.08,max(ay,by)+.05,(t-17)/12,{count:7,size:.42,width:.03,from:.5,to:2.2,gravity:.5})
      d.text('여기요',-.70,1.36+.10*out((t-17)/8),.20,{color:rice,alpha:fade(t,16,18,34),turn:.10})
    }
  },
  // Nothing in the kitchen is safe from this mouth. The wind shows how far it draws.
  gulp(d){
    const {c,t,behind,at,f,foe,skill,state,tick,calm}=d,{from,to,box}=skill.swallow,[x,y]=mouth(at),far=box[1]
    const eaten=f.touch?state.fx?.findLast(e=>e.type==='swallow'&&state.fighters[e.attacker]===f):null,n=f.touch?tick-(eaten?.tick??-99):-1
    if(n>=7){
      if(behind)return
      // Down it goes.
      const u=(t-f.touch)/12,[hx,hy]=at('hip')
      wobble(c,hx+.04,hy+.18,u+.01,.36)
      d.text('꿀꺽',x-.86,y+.32+.10*out(u),.28,{color:rice,alpha:fade(t,f.touch-1,f.touch+1,f.touch+20),turn:.12})
      return
    }
    const wide=n>=0?1:clamp((t-2)/(from-1))*clamp((to+4-t)/4),on=n>=0||t>=from&&t<to+1
    if(wide<=0)return
    if(behind){
      // Threads of air that run together, dim until the mouth is really open.
      for(let i=0;i<7;i++){
        const u=calm?.3+.08*i:((tick*.045+noise(i*3))%1),a=(i/6-.5)*1.5,q=v=>[x+.06+(far+.30-.17)*v,y-.05+a*v**1.7+.05*sin(v*7+i)*v]
        c.globalAlpha=wide*(on?.95:.40)*fade(u,0,.2,1.02)
        rope(c,on?fluff:dusk,Array.from({length:6},(_,j)=>q(clamp((1-u)+.30*(j/5)*(1-u)**.5))),.022+.020*(1-u),.012)
      }
      fill(c,yolk,()=>{for(let i=0;i<4;i++){const u=calm?.4:((tick*.04+i/4)%1),v=1-u;c.globalAlpha=wide*(on?1:.4)*fade(u,0,.2,1.02);c.fillStyle=i%2?yolk:onion;polygon(c,6,x+.06+(far+.1)*v,y-.05+(i/3-.5)*1.1*v**1.6,.030,.020,u*8+i);c.fill()}})
      c.globalAlpha=1
      return
    }
    const s=wide*(calm?1:1+.05*sin(tick*.7))
    c.globalAlpha=1
    gape(c,x+.03,y-.06,.17*s,.23*s)
    if(n>=0){
      // Whatever it was, it still has the colour of whoever sent it.
      const u=clamp(n/6),r=.17*(1-.55*u),px=x+.05+(far-x)*(1-u),py=y-.06+.10*sin(PI*u)
      solid(c,tones[foe.id],oval(px,py,r*(1+.4*u),r*(1-.25*u)))
      fill(c,rice,()=>{c.beginPath();oval(px-r*.25,py+r*.30,r*.36,r*.24)(c);c.fill()})
    }
    d.text(on?'아':'',x-.80,y+.30,.30,{color:rice,alpha:wide})
  },
  // The way back is the shorter one.
  gulp2(d){
    const {c,t,behind,k,at,skill}=d,[x,y]=mouth(at),[near,far,low,top]=skill.hits[0].box,u=clamp((t-13+since(d))/6)
    // It hangs in the air a little longer than it hurts.
    const on=max(k(0),fade(t,12,13,24))
    if(behind){
      // Drawn in before it comes out.
      c.globalAlpha=1
      const load=fade(t,4,9,13)
      if(load>0){c.globalAlpha=load*.6;fill(c,lav,()=>{for(let i=0;i<8;i++){const a=i*tau/8,r=.50*(1-((t*.07+noise(i))%1));shard(c,x-.1+cos(a)*r,y+sin(a)*r,a+PI,.16,.018)}})}
      return
    }
    d.text('냠',x-.80,y+.26,.24,{color:rice,alpha:fade(t,1,3,12),turn:.1})
    d.text('끄윽',-.72,1.42,.38,{color:rice,alpha:fade(t,12,13,30),turn:.13})
    if(on<=0)return
    gape(c,x+.02,y-.05,.12,.10)
    // Heavy air: it gets broader the further it goes.
    const reach=min(far,d.f.touch?max(near+.5,meets(d)+.25):far),middle=(low+top)/2,big=on<1?.6+.4*on:1
    c.globalAlpha=1
    for(let i=4;i>=0;i--){
      const v=(i+.6)/5,r=(.13+.36*v)*big*min(1,u*2.2+.45),px=x+.12+(reach-x-.12-.38*big)*v*min(1,u*1.6+.55)
      cloud(c,px,y+(middle-y)*v+.05*sin(i*2.1),r,{seed:i*7,count:6,turn:t*.05,shades:i%2?[broth,oily]:[lav,fluff]})
    }
    for(let i=0;i<3;i++)rope(c,noodle,strand(x+.45+i*.42*u,y-.05+(i-1)*.26,.3*(i-1)+t*.2,.20,.03,t+i,5),.026,.014)
  },
  // As long as he is, and always in his pocket.
  fork(d){
    const {c,t,behind,k,edge,high,at,f,foe,skill}=d,[x,y]=at('rightHand'),{at:hit,to,box}=skill.hits[0]
    if(behind)return
    const drawn=smooth((t-3)/5),away=clamp((t-26)/7)
    if(drawn<=0||away>=1)return
    // It ends where the blow does. Against somebody who stands close he holds it shorter:
    // then more of it is behind his hand, and never is it behind the other one.
    const stop=f.touch?edge(0)+.10:(foe.lift||0)>.5?box[1]:max(.6,min(box[1],meets(d)+.10)),out=smooth((t-hit+3)/3)*(1-smooth((t-to-5)/6))
    const long=1.12*(.35+.65*drawn)*(1-.6*away),tip=(x+long-.50)*(1-out)+stop*out,grip=min(x-.12,tip-long),level=t<hit-1?.16-.02*t:0
    c.globalAlpha=1-away
    fork(c,x+(grip-x)*cos(level),y+(grip-x)*sin(level),level,tip-grip,1.05)
    c.globalAlpha=1
    d.text('콕',-.62,1.30,.30,{color:rice,alpha:fade(t,hit-1,hit,hit+12),turn:.12})
    const on=k(0)
    if(on>0){
      const px=edge(0),py=high(0)
      c.globalAlpha=on
      fill(c,rice,()=>{for(let i=0;i<4;i++)shard(c,px-.30-.04*i,y+(i/3-.5)*.30,PI,.42+.10*(i%2),.016)})
      if(f.touch)burst(c,oily,px,py,(t-hit)/5,{count:6,size:.34,width:.03,from:-1.4,to:1.4})
    }
  },
  // The cushion takes the way, he only sits on it.
  slide(d){
    const {c,t,behind,k,edge,high,at,skill}=d,[hx,hy]=at('hip'),on=k(0),{at:start}=skill.hits[0]
    const there=clamp((t-6)/3)*clamp((44-t)/6)
    if(behind){
      trail(d,-.42,.95,fade(t,8,13,27),7)
      if(there>0){c.globalAlpha=there;cushion(c,hx-.05,.085,.37,t<24?.8:1)}
      for(let i=0;i<3;i++){const u=(t-9-i*4)/12;if(u>0&&u<1){c.globalAlpha=1;cloud(c,-.55-.25*i-.3*u,.12+.10*u,.14*(1-u),{seed:i*11,count:5})}}
      return
    }
    if(on>0){
      const x=edge(0)
      c.globalAlpha=on
      cloud(c,x-.04,.13,.15,{seed:4,turn:t*.3,count:5,wide:1.1});cloud(c,x-.26,.09,.10,{seed:8,count:5,wide:1.3})
      fill(c,rice,()=>{for(let i=0;i<4;i++)shard(c,x-.22-.05*i,.20+.10*i,PI,.42,.018)})
    }
    d.text('쭈욱',-.68,.92,.24,{color:rice,alpha:fade(t,start-4,start,start+8),turn:.10})
    d.text('쿵',-.60,.86+.08*out((t-28)/6),.20,{color:rice,alpha:fade(t,27,29,40)})
  },
}
// A pillow that gives way in the middle, where the head lies.
function pillow(c,x,alpha){
  if(alpha<=0)return
  c.globalAlpha=alpha
  solid(c,rice,shape([[x-.34,.03],[x-.38,.15],[x-.33,.25],[x-.12,.19],[x+.12,.19],[x+.33,.25],[x+.38,.15],[x+.34,.03]]))
  fill(c,fluff,()=>{c.beginPath();shape([[x-.32,.045],[x-.35,.11],[x+.35,.11],[x+.32,.045]])(c);c.fill()})
}
function feathers(c,x,y,u,floor){
  if(u<=0||u>=1)return
  for(let i=0;i<7;i++){
    const way=(i/6-.5)*2,far=out(min(1,u*2.4))*(.35+.45*noise(i*3)),px=x+way*far*1.25+.07*sin(u*11+i),py=max(floor+.05,y+far*(1.25-abs(way)*.7)-1.5*u*u*(.6+.4*noise(i)))
    c.save();c.translate(px,py);c.rotate(.9*sin(u*9+i*2));c.globalAlpha=min(1,(1-u)*3)
    solid(c,rice,c=>{c.moveTo(-.10,0);c.quadraticCurveTo(-.02,.065,.10,.02);c.quadraticCurveTo(.02,-.045,-.10,0)},.014)
    c.strokeStyle=dusk;c.lineWidth=.010;c.beginPath();c.moveTo(-.13,-.012);c.lineTo(.04,.010);c.stroke()
    c.restore()
  }
}
// An open mouth, painted where he has none.
function gape(c,x,y,rx,ry){
  if(rx<=.01||ry<=.01)return
  solid(c,'#7a1f3a',oval(x,y,rx,ry))
  c.fillStyle='#e8657f';c.beginPath();c.ellipse(x-rx*.05,y-ry*.52,rx*.66,ry*.40,0,0,tau);c.fill()
  c.fillStyle=rice;c.beginPath();c.ellipse(x,y+ry*.62,rx*.62,ry*.22,0,PI,tau);c.fill()
}
// A kitchen clock on two feet. `share` of its round is done.
function alarm(c,x,y,r,share,tick){
  const ring=share>=1?sin(tick*1.1)*.03:0
  for(const s of [-1,1]){
    rope(c,iron,[[x+s*r*.5,y-r*.6],[x+s*r*.85,y-r*1.05]],.026,.012)
    solid(c,share>=1?yolk:metal,oval(x+s*r*.58+ring,y+r*.95,r*.34,r*.26,0,tau,-s*.6),.014)
  }
  solid(c,metal,oval(x+ring*.4,y,r,r))
  fill(c,rice,()=>{c.beginPath();oval(x+ring*.4,y,r*.80,r*.80)(c);c.fill()})
  if(share>0)fill(c,oily,()=>{c.beginPath();c.moveTo(x,y);c.ellipse(x,y,r*.78,r*.78,0,PI/2-tau*min(.9999,share),PI/2);c.closePath();c.fill()})
  const a=PI/2-tau*share
  rope(c,ink,[[x,y],[x+cos(a)*r*.60,y+sin(a)*r*.60]],.022,.004)
}

// How far it has turned in the air.
const tipped=age=>age<18?-.10*sin(age*.5):-PI*smooth((age-18)/22)
const shots={
  // It spins as slowly as something that is full, and whoever gets it wears it.
  bowl({c,e,age,behind,floor,force,calm}){
    if(e.y<=.16){
      // Broken: as long as it splashes it is still hot.
      const u=clamp((age-45)/9)
      if(behind){c.globalAlpha=1;solid(c,broth,oval(0,floor+.03,.34+.16*out(u),.05+.02*out(u)));fill(c,oily,()=>{c.beginPath();oval(-.05,floor+.045,.20+.10*out(u),.022)(c);c.fill()});return}
      c.globalAlpha=1
      for(let i=0;i<6;i++){const a=PI*(.10+.16*i),r=(.16+.30*out(u))*(.7+.5*noise(i));solid(c,i%2?broth:oily,oval(cos(a)*r*1.1,floor+.10+sin(a)*r-.30*u*u,.045*(1-.5*u),.055*(1-.5*u)),.014)}
      bowl(c,.03,floor+.20+.05*sin(PI*u),.23,PI*.86+.25*u,{full:false})
      for(let i=0;i<4;i++)rope(c,noodle,strand(-.14+i*.09,floor+.09,.4+i*.75,.26,.03,i+u*3,6),.028,.014)
      return
    }
    if(behind){
      // Soup that has not kept up with it.
      for(let i=0;i<4;i++){const u=((age*.06+i/4)%1);c.globalAlpha=1-u;solid(c,i%2?broth:oily,oval(-.20*u*(1+force),.05-(e.vy>0?.34:-.30)*u,.035*(1-u*.5),.05*(1-u*.5)),.012)}
      c.globalAlpha=1
      if(e.vy<-.02)for(let i=0;i<4;i++)rope(c,noodle,strand((i-1.5)*.08,.02,PI/2+(i-1.5)*.12,.30,.03,i+age*.3,6),.028,.014)
      return
    }
    c.globalAlpha=1
    bowl(c,0,0,.25,tipped(age),{steam:e.vy>0?(calm?1:age):0})
  },
}
const gone={
  // Whom it hit falls, and wears it on the way. Off a guard it drops, and nobody has eaten
  // anything. What was left alone runs away between the slabs.
  bowl({c,e,f,foe,age,t,broken,eaten,behind,floor,state,tick,calm}){
    if(!broken){
      const u=t/16
      if(u>=1)return
      c.globalAlpha=1-u
      if(behind)solid(c,broth,oval(0,floor+.03,.50*(1-.5*u),.07*(1-u)+.004))
      else bowl(c,.03,floor+.20,.23,PI*.86+.25,{full:false,alpha:1-u})
      return
    }
    if(behind||eaten)return
    const way=e.dir*(Math.sign(e.vx)||1),u=clamp(t/14),alpha=clamp((30-t)/5)
    c.globalAlpha=alpha
    if(!state.fx.some(o=>/^(hit|ko)$/.test(o.type)&&o.skill==='bowl'&&o.attacker===e.seat&&abs(o.tick-(tick-t))<2)){
      const x=-.30*out(t/12)-.016*t,y=max(floor+.20,.10+.052*t-.0052*t*t)
      bowl(c,x,y,.25,tipped(age)-.18*t,{full:false,alpha})
      burst(c,broth,.05,0,u,{count:8,size:.55,width:.04,from:.3,to:PI,gravity:.7,seed:3})
      return
    }
    // Whatever it touched first, it ends on the head.
    const q=physique(foe.id),p=reaction(foe,f)||combatPose(foe,f),lean=p.body[2],side=foe.face*way,up=cos(lean),over=.62*q.spine+.36*q.head,hop=smooth(t/7)
    const hx=(foe.x-e.x)*way+side*(p.hip[0]-sin(lean)*over),hy=(foe.lift||0)-e.y+p.hip[1]+up*over
    const x=hx*hop,y=hy*hop+.45*min(1,Math.hypot(hx,hy))*sin(PI*hop),turn=tipped(age),worn=side*lean-PI+(calm?0:.10*sin(t*.6)*(1-u))
    for(let i=0;i<5;i++)rope(c,noodle,strand(x+side*(i-2)*.09,y,-PI/2+(i-2)*.13,max(.03,min(.30+.10*noise(i),y-floor-.05)*hop),.022,i+t*.12,6),.030,.014)
    bowl(c,x,y,.25+.04*hop,turn+(worn-turn)*hop,{full:false,alpha,worn:true})
    burst(c,broth,0,0,u,{count:11,size:.80,width:.05,from:-.6,to:PI+.6,gravity:.7,seed:3})
    burst(c,oily,hx,hy,(t-5)/12,{count:7,size:.55,width:.04,from:-.4,to:PI+.4,gravity:.5,seed:9})
  },
}

// ------------------------------------------------------------ the super move
// The bowl of it, in metres: half its width, its depth, and what it stands on.
const half=1.15, deep=.58, foot=.10, blows=[20,30,40,50,62,84], gulps=[107,113,119], last=150
const along=(rows,t)=>{
  const k=rows.findIndex(row=>row[0]>=t)
  if(k<1)return rows.at(k)
  const a=rows[k-1],b=rows[k],u=smooth((t-a[0])/(b[0]-a[0]))
  return a.map((x,j)=>x+(b[j]-x)*u)
}
// How far round he has stirred it.
const stirred=t=>t<22?.02*t:t<54?.44+.17*(t-22):5.88+2.4*(1-Math.exp((54-t)/14))
// Head, belly and mouth as drawn, however much he has in him.
function self(d){
  const p=pose('special',clamp(d.t,1,192),9,d.skill.pose),size=p.size??1,tilt=p.head[2],[x,y]=d.at('head'),[hx,hy]=d.at('hip')
  return {size,tilt,head:[x*size,y*size],hip:[hx*size,hy*size],mouth:[(x+.20*cos(tilt)+.04*sin(tilt))*size,(y+.20*sin(tilt)-.05*cos(tilt))*size]}
}
// It slides in, stands, is lifted to his mouth and goes over his shoulder.
function vessel(d,me){
  const {t,f,foe,calm}=d,g=gapOf(f,foe)/.91
  if(t<92)return {x:pool[0][1]*g+4.2*(1-out((t-1)/12)),y:pool[0][2]+(t>20&&!calm?.03*sin((t-20)*1.6)*Math.exp((20-t)*.25):0),tip:0}
  const [,x,y,tip]=along(pool,t),held=smooth((t-98)/6)*(1-smooth((t-121)/4))
  const ex=me.mouth[0]+.05+half*cos(tip),ey=me.mouth[1]-.12+half*sin(tip)
  // Over the shoulder it goes where the body in it goes, however long that one is.
  const lift=foe.lift||0,bent=min(1,abs(1.5-tip)/1.5),hip=lift+physique(foe.id).leg*(.86-.56*bent*(1-min(1,lift*1.4))),worn=smooth((t-121)/4)*(1-smooth((t-130)/3))
  const wx=(foe.x-f.x)*f.face-.34*sin(tip),wy=hip+.34*cos(tip)
  return {x:x*g+(ex-x*g)*held+(wx-x*g)*worn*(1-held),y:y+(ey-y)*held+(wy-y)*worn*(1-held),tip:tip+(t>133&&!calm?.07*sin((t-133)*1.3)*Math.exp((133-t)*.24):0)}
}
function tub(d,{x,y,tip},{front=false,level=1,shade=broth,line=0,hiding=false,more=0}={}){
  const {c,t}=d,R=half,low=deep+more,way=cos(tip)>=0?1:-1,open=.21*abs(cos(tip))*clamp((2.0-y)/1.3),seen=way>0&&open>.012,spin=-stirred(t)
  const soup=()=>{
    fill(c,shade,()=>{c.beginPath();oval(0,-.05,R*.90,R*.90*open)(c);c.fill()})
    c.lineCap='round'
    for(let i=0;i<4;i++){
      const q=R*(.80-.19*i),a=spin*(1+.12*i)+i*1.9
      arc(c,[oily,noodle,wheat,noodle][i],0,-.05,q,q*open,.055-.008*i,a,a+2.5-.2*i)
    }
  }
  const floats=side=>{
    for(let i=0;i<7;i++){
      const a=spin*.92+i*tau/7,q=R*(.52+.22*noise(i*7)),px=cos(a)*q,py=-.05+sin(a)*q*open+.02*sin(t*.2+i)
      if((sin(a)>=0)!==side)continue
      if(i===0){solid(c,rice,oval(px,py,.30,.12),.022);solid(c,yolk,c=>c.ellipse(px,py+.02,.14,.11,0,0,PI),.014)}
      else if(i%3===1){solid(c,rice,oval(px,py+.02,.15,.065,0,tau,.2*sin(a)),.018);arc(c,fluff,px,py+.035,.09,.03,.014,.4,2.7)}
      else{solid(c,onion,oval(px,py+.01,.10,.05),.016);fill(c,shade,()=>{c.beginPath();oval(px,py+.012,.050,.022)(c);c.fill()})}
    }
  }
  const inside=()=>{
    solid(c,shine,oval(0,0,R,R*open),.030)
    fill(c,'#565d78',()=>{c.beginPath();oval(0,-.012,R*.94,R*.94*open)(c);c.fill()})
    if(level>0){soup();floats(true)}
    else{fill(c,'#6d7592',()=>{c.beginPath();oval(0,-.03,R*.62,R*.60*open)(c);c.fill()});rope(c,noodle,strand(-.2,-.06,.05,.42,.02,1,6),.026,.012)}
  }
  c.save();c.translate(x,y);c.rotate(tip)
  if(!front){if(seen&&!hiding)inside();c.restore();return}
  if(seen){
    if(hiding)inside()
    if(level>0){
      c.save();c.beginPath();c.rect(-R,-R,R*2,R+line);c.clip();soup();c.restore()
      floats(false)
    }
  }
  // The side towards us, with the edge of its opening.
  const edge=r=>c=>c.ellipse(0,0,r,r*open,0,PI,way>0?tau:0,way<0)
  solid(c,iron,shape([[-R*.38,-low+.04],[R*.38,-low+.04],[R*.34,-low-foot],[-R*.34,-low-foot]]),.030)
  const wall=c=>{
    edge(R)(c)
    c.bezierCurveTo(R*.99,-.30-more*.7,R*.74,-low,R*.42,-low)
    c.quadraticCurveTo(0,-low-way*R*.38*open,-R*.42,-low)
    c.bezierCurveTo(-R*.74,-low,-R*.99,-.30-more*.7,-R,0)
  }
  solid(c,metal,wall,.034)
  const {globalAlpha}=c
  c.save();c.beginPath();wall(c);c.closePath();c.clip()
  c.globalAlpha=globalAlpha*.42
  fill(c,iron,()=>{c.beginPath();c.moveTo(R*.985,-.02);c.bezierCurveTo(R*.97,-.30,R*.73,-low+.01,R*.42,-low+.01);c.lineTo(R*.10,-low+.01);c.bezierCurveTo(R*.52,-low+.02,R*.74,-.34,R*.74,-.06-R*open*.6);c.closePath();c.fill()})
  c.globalAlpha=globalAlpha
  c.lineCap=c.lineJoin='round'
  c.strokeStyle=shine;c.lineWidth=.06;c.beginPath();c.moveTo(-R*.90,-.14);c.bezierCurveTo(-R*.86,-.32,-R*.72,-.45,-R*.52,-.50);c.stroke()
  // A border all round it.
  const ring=(v,w,n,wave=0)=>{c.beginPath();for(let i=0;i<=n;i++){const a=(i/n-.5)*PI*.92;c.lineTo(R*w*sin(a),-v-(i%2?wave:0)-way*R*w*open*cos(a))}c.stroke()}
  c.strokeStyle=dusk;c.lineWidth=.022;ring(.16,.955,16);ring(.31,.885,16)
  c.strokeStyle=lav;c.lineWidth=.034;ring(.185,.95,30,.10)
  c.restore()
  const badge=-.255-way*R*.93*open
  solid(c,rice,oval(0,badge,.17,.17),.020);arc(c,chilli,0,badge,.135,.135,.016)
  d.text('복',0,badge,.22,{color:chilli,edge:null,turn:way<0?PI:0})
  for(const [color,w] of [[ink,.090],[shine,.052]]){c.beginPath();edge(R-.012)(c);c.strokeStyle=color;c.lineWidth=w;c.stroke()}
  c.restore()
}
// What jumps out of it.
function splash(c,x,y,u,big,shade,crown){
  if(u<=0||u>=1)return
  c.globalAlpha=clamp((1-u)*3)
  if(crown&&u<.62){
    // A crown of drops, the tall ones in the middle.
    const w=(.40+.50*out(u*1.6))*big,h=.80*big*sin(PI*min(1,u*1.6)),n=7,tip=i=>{const v=i/(n-1)*2-1;return [x+w*v*1.25,y+h*(1-.45*v*v)*(i%2?.72:1),v]}
    solid(c,shade,c=>{
      c.moveTo(x-w*.86,y-.08)
      for(let i=0;i<n;i++){
        const [px,py,v]=tip(i),wide=.075*big
        c.quadraticCurveTo(x+w*(v-.11)*.98,y+h*.16,px-wide,py);c.quadraticCurveTo(px,py+wide*1.9,px+wide,py)
        c.quadraticCurveTo(x+w*(v+.11)*.98,y+h*.16,x+w*(v+1/(n-1))*.94,y+h*.16)
      }
      c.lineTo(x+w*.86,y-.08)
    },.026)
  }
  for(let i=0;i<9;i++){
    const v=(i+.5)/9*2-1,s=(.050+.045*noise(i*3))*big*(1-.4*u)
    solid(c,i%3?shade:oily,oval(x+v*1.25*big*u,y+(1.35+.9*noise(i))*big*u-2.1*big*u*u,s,s*1.25),.016)
  }
}
// As long as trees. The lower end is in the soup, his hand somewhere below the middle.
function pole(c,px,py,hx,hy,slip){
  const a=Math.atan2(hy-py,hx-px),long=Math.hypot(hx-px,hy-py)+3.4
  c.save();c.translate(px+cos(a)*slip,py+sin(a)*slip);c.rotate(a)
  c.lineCap='round'
  const stroke=(color,from,to,w,y=0)=>{c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(from,y);c.lineTo(to,y);c.stroke()}
  const n=5,wide=i=>.050+.080*(i+.5)/n
  for(let i=0;i<n;i++)stroke(ink,long*i/n,long*(i+1)/n,wide(i)+.048)
  for(let i=0;i<n;i++)stroke('#c98b4e',long*i/n,long*(i+1)/n,wide(i))
  for(let i=0;i<n;i++)stroke('#f0c88a',long*i/n+.05,long*(i+1)/n-.03,.018,wide(i)*.22)
  stroke('#a93a32',long-1.5,long,.122);stroke(yolk,long-1.62,long-1.56,.106);stroke(yolk,long-1.80,long-1.74,.102)
  c.restore()
}
function shaker(c,x,y,turn){
  c.save();c.translate(x,y);c.rotate(turn)
  solid(c,lav,shape([[-.17,-.30],[.17,-.30],[.13,.14],[-.13,.14]]),.024)
  solid(c,rice,shape([[-.150,-.16],[.150,-.16],[.140,.02],[-.140,.02]]),.012)
  solid(c,metal,c=>{c.moveTo(-.145,.13);c.quadraticCurveTo(-.14,.32,0,.32);c.quadraticCurveTo(.14,.32,.145,.13)},.024)
  fill(c,ink,()=>{for(const [px,py] of [[-.06,.21],[0,.26],[.06,.21]]){polygon(c,6,px,py,.017,.017);c.fill()}})
  c.restore()
}
function spoon(c,x,y,angle,length,load){
  c.save();c.translate(x,y);c.rotate(angle)
  rope(c,metal,[[-.10,0],[length,0]],.034,.016)
  solid(c,metal,oval(length+.10,0,.15,.09),.018)
  if(load)fill(c,load,()=>{c.beginPath();oval(length+.10,.012,.105,.058)(c);c.fill()})
  c.restore()
}
// The lid of the largest pot stands about, and whoever flies against it rings it.
// `n` frames since then, `run` ticks: it rings while everybody else stands still.
function cover({c,calm},x,n,run){
  // It takes a moment until it notices that it is falling.
  const rung=n>=0&&!calm?.10*sin(run*1.7)*Math.exp(-run*.12):0,u=clamp((n-8)/18),down=u*u,flop=u>=1?.06*abs(sin((n-26)*.4))*Math.exp((26-n)*.16):0
  fill(c,'#0d0a2066',()=>{c.beginPath();oval(x+.10+.95*down,.03,.62+.55*down,.07)(c);c.fill()})
  c.save();c.translate(x,.04);c.rotate(-.05+rung-1.36*down+flop);c.translate(0,1.02)
  solid(c,iron,oval(.10,0,.20,1.06),.034)
  solid(c,dusk,oval(-.68,0,.13,.17),.026);solid(c,dusk,shape([[-.60,-.08],[-.46,-.12],[-.46,.12],[-.60,.08]]),.020)
  solid(c,metal,c=>{c.ellipse(0,0,.20,1.05,0,-PI/2,PI/2);c.bezierCurveTo(-.34,1.02,-.54,.52,-.54,0);c.bezierCurveTo(-.54,-.52,-.34,-1.02,0,-1.05)},.030)
  c.lineCap='round'
  for(const [color,w,k] of [[lav,.055,.93],[iron,.018,.80]]){c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(.02,k);c.bezierCurveTo(-.27*k,.92*k,-.40*k,.46*k,-.40*k,0);c.bezierCurveTo(-.40*k,-.46*k,-.27*k,-.92*k,.02,-k);c.stroke()}
  c.strokeStyle=shine;c.lineWidth=.07;c.beginPath();c.moveTo(-.20,.62);c.quadraticCurveTo(-.38,.36,-.40,.10);c.stroke()
  c.restore()
  for(let i=0;i<3;i++){
    const u=(run-i*4)/18
    if(u<=0||u>=1)continue
    c.globalAlpha=1-u*u
    for(const [color,w] of [[ink,.075],[[rice,yolk,oily][i],.045]])arc(c,color,x-.20,1.06,.45+.62*out(u),1.10+.34*out(u),w,PI*.70,PI*1.30)
  }
  c.globalAlpha=1
}
const feast={
  // Two chopsticks for something larger than usual. They close when his hands do.
  feast(d){
    const {c,t,behind,at,foe,f}=d
    if(behind){trail(d,-.35,.6,fade(t,3,6,14),3);return}
    const on=clamp((t-2)/4)*clamp((24-t)/6),live=t>=9&&t<16
    if(on<=0)return
    const reach=min(1.08,max(.75,(foe.x-f.x)*f.face+.10)),gap=t<9?.62-.10*(t-2)/7:t<16?.62-.40*smooth((t-8)/2):.34
    c.globalAlpha=on*(live?1:.75)
    for(const [i,[x,y]] of [at('leftHand'),at('rightHand')].sort((a,b)=>b[1]-a[1]).entries()){
      const side=i?-1:1,a=Math.atan2(1.0+side*gap*.5-y,reach-x)
      c.save();c.translate(x,y);c.rotate(a)
      solid(c,'#c98b4e',shape([[-.55,-.040],[reach-x+.12,-.020],[reach-x+.12,.020],[-.55,.040]]),.022)
      solid(c,'#a93a32',shape([[-.55,-.040],[-.22,-.036],[-.22,.036],[-.55,.040]]),.014)
      c.restore()
    }
    c.globalAlpha=1
  },
  feast2(d){
    const {c,t,behind,at,f,foe,state,tick,calm}=d,me=self(d),g=gapOf(f,foe),near=(foe.x-f.x)*f.face,tall=.88*physique(foe.id).leg+.9*physique(foe.id).spine
    // Whoever has short legs hangs lower in it, so it gets deeper as it is lifted.
    const more=.13*clamp((.84-physique(foe.id).leg)/.12)*smooth((t-91)/6)
    const pot=vessel(d,me),hot=smooth((t-84)/10),shade=hot?blend(broth,chilli,hot):broth,full=t<gulps[2]?1:0
    const wall=(min(stage.wall,f.x*f.face+2.5*g)-f.x*f.face)+.78
    const blown=t-146.4,[mx,my]=me.mouth
    // The last blow stops them both for twenty ticks, but not what hangs in the air.
    const run=t>=last?t-last+clamp(20-state.stop,0,20):-1
    if(behind){
      cover(d,wall,t>=last?t-last:-1,run)
      if(t<20)trail(d,pot.x+half+1.3,1.1,fade(t,2,4,13),5)
      tub(d,pot,{level:full,shade,more,hiding:t>=92})
      if(t>=20)splash(c,near,.62,(t-20)/20,1,shade,true)
      // Too much of it. His ears whistle.
      if(t>85&&t<97)for(const s of [-1,1])cloud(c,near+s*(.30+.05*(t-85)),(foe.lift||0)+tall+.10+.03*(t-85),.05+.013*(t-85),{count:5,seed:s+3,shades:[oily,rice]})
      if(t>=last){
        // What came up with him.
        const left=clamp((172-t)/14),n=run*.6
        if(left>0){
          for(let i=5;i>=0;i--){const v=(i+.6)/6,r=(.18+.34*v)*(.7+.35*out(run/14))*min(1,left*1.6);c.globalAlpha=min(1,left*1.4);cloud(c,mx+.2+(near-mx+.1)*v,my+(1.25-my)*v+.10*sin(i*2+tick*.25)*(calm?0:1),r,{seed:i*5,count:6,turn:calm?0:tick*.06,shades:i%2?[broth,oily]:[lav,fluff]})}
          c.globalAlpha=min(1,left*1.5)
          for(let i=0;i<4;i++)rope(c,noodle,strand(mx+.5+.42*i+n*.02*(i+1),my+.36*sin(i*2.4)-.004*n*n*(1+i%2),.5*i+n*.12,.34,.05,t*.3+i,6),.034,.016)
        }
      }
      c.globalAlpha=1
      return
    }
    // Chopsticks still hold him while he goes up, and let go when he goes down.
    if(t<17){
      const [x,y]=at('rightHand'),to=[near,(foe.lift||0)+tall*.55]
      c.globalAlpha=clamp((17-t)/3)
      for(const s of [-1,1]){
        const a=Math.atan2(to[1]+s*.14-y,to[0]-x),long=Math.hypot(to[0]-x,to[1]-y)+.42
        c.save();c.translate(x,y+s*.05);c.rotate(a);solid(c,'#c98b4e',shape([[-.5,-.036],[long,-.018],[long,.018],[-.5,.036]]),.022);solid(c,'#a93a32',shape([[-.5,-.036],[-.2,-.033],[-.2,.033],[-.5,.036]]),.014);c.restore()
      }
      c.globalAlpha=1
    }
    if(t>=20&&t<58){
      const slip=3.6*(1-smooth((t-20)/4))+4*smooth((t-53)/5),[lx,ly]=at('leftHand'),[rx,ry]=at('rightHand')
      pole(c,near+.20,.42,lx,ly,slip);pole(c,near-.22,.40,rx,ry,slip)
    }
    if(t>=54&&t<68){
      const [x,y]=at('rightHand'),here=clamp((t-54)/3)*clamp((66-t)/2)
      c.globalAlpha=here;shaker(c,x+.10,y+.06,-2.35+.18*sin(t*1.5)*(calm?0:1))
      for(let i=0;i<14;i++){
        const u=(t-56-i*.55)/9
        if(u<=0||u>=1)continue
        const px=x+.30+(near-x-.22)*u*(.86+.28*noise(i*3)),py=y-.14+(tall+.05-y+.14)*u+(.16+.30*noise(i*5))*sin(PI*u)
        c.globalAlpha=1;solid(c,rice,shape([[px-.030,py-.026],[px+.026,py-.034],[px+.034,py+.022],[px-.022,py+.032]]),.012)
      }
      c.globalAlpha=1
    }
    if(t>=64&&t<82){
      // Into the soup, to his mouth, and away with it.
      const [x,y]=at('rightHand'),up=smooth((t-67)/3),off=smooth((t-73)/3),to=Math.atan2(my-y,mx-x),reach=Math.hypot(mx-x,my-y)-.14
      c.globalAlpha=clamp((t-64)/2)*clamp((82-t)/3)
      spoon(c,x,y,-.70+(to+.70)*up+(1.15-to)*off,.30+(max(.06,reach)-.30)*up+(.24-max(.06,reach))*off,t<72?shade:null)
      c.globalAlpha=1
    }
    if(t>=80&&t<94){
      // One pinch would have been enough.
      const [x,y]=at('rightHand')
      for(let i=0;i<16;i++){
        const u=(t-82-i*.28)/10
        if(u<=0||u>=1)continue
        const px=x+.06+(near-x)*u*(.85+.3*noise(i)),py=y+.05+(tall*.9-y)*u+.42*sin(PI*u)*(.6+.6*noise(i*3))
        c.globalAlpha=min(1,(1-u)*4);solid(c,i%4?chilli:'#ff8a3c',shape([[px-.030,py],[px,py+.022],[px+.034,py],[px,py-.024]]),.011)
      }
      c.globalAlpha=1
    }
    if(t>=98&&t<126){
      gape(c,mx,my,.15*me.size,.17*me.size)
      if(t<122){
        const {tip}=pot
        for(let i=0;i<4;i++)rope(c,noodle,strand(mx+.02,my-.03+.045*i,tip+.35-.12*i,.42+.10*noise(i),.035,-t*.9+i*1.7,7),.034,.015)
      }
    }
    // It stands heavily, and nothing shows below it.
    const up=clamp((pot.y-pool[0][2])/.2)
    if(t<100&&up<1){c.globalAlpha=1-up;fill(c,'#30265f',()=>{c.beginPath();oval(pot.x,-.02,.76,.09)(c);c.fill()});c.globalAlpha=1}
    tub(d,pot,{front:true,level:full,shade,more,hiding:t>=92,line:-.05+(half*.21+.06)*smooth((t-86)/6)})
    splash(c,near,.52,(t-20)/20,.8,shade,false)
    for(const at of [30,40,50])splash(c,near-.20,.60,(t-at)/12,.55,shade,false)
    if(t>=130&&t<150){
      // Not a drop left.
      const u=(t-133)/9
      if(u>0&&u<1){c.globalAlpha=1-u;for(const s of [-1,1])for(const [color,w] of [[ink,.055],[rice,.030]])arc(c,color,pot.x,.20,1.24+.16*u,.62+.10*u,w,s<0?PI*.80:PI*.08,s<0?PI*.94:PI*.20);c.globalAlpha=1}
    }
    // Every gulp has to go somewhere.
    for(const at of [...gulps,139])wobble(c,me.hip[0]+.05,me.hip[1]+.22,(t-at-1)/9,.40*me.size)
    if(t>=146&&t<last){
      // The body comes out of the thick of it.
      const u=clamp((t-146)/4),to=max(mx+.5,near+.55)
      c.globalAlpha=1
      for(let i=0;i<6;i++){const v=i/5;cloud(c,mx-.05+(to-mx)*v,my-.05+((foe.lift||0)+.90*physique(foe.id).leg-my)*v,(.32+.36*v)*(.8+.2*u),{seed:i*7,count:6,turn:t*.2,shades:i%2?[broth,oily]:[lav,fluff]})}
      gape(c,mx,my,.17*me.size,.15*me.size)
    }
    if(t>=last&&t<166){gape(c,mx,my,.15*me.size,.12*me.size*(1+(calm?0:.12*sin(tick*1.4))))}
    const say=(word,x,y,size,from,to,turn=.10,color=rice)=>d.text(word,x,y,size,{color,alpha:fade(t,from-1.5,from,to),turn})
    say('풍덩',near+.62,1.92+.10*out((t-20)/8),.42,20,38,-.10)
    for(const [i,at] of [30,40,50].entries())say(i%2?'휘익':'휘적',-.56,1.30,.25,at-3,at+7)
    say('톡톡',-.50,1.56,.26,57,66)
    say('음',-.46,1.52,.28,70,76);say('싱겁다',-.50,1.62,.25,76,83)
    say('화끈',near-.80,min(2.30,tall+.62),.32,85,97,.10,'#ffb08a')
    for(const [i,at] of gulps.entries())say('꿀꺽',me.head[0]-.46*me.size-.28,me.head[1]+.05+.10*i,.28+.05*i,at,at+7)
    say('땡',pot.x+.42,.98,.28,133,143)
    say('꾸르륵',me.hip[0]+.74*me.size,me.hip[1]+.16,.24,138,147,-.08)
    if(t>=147)d.text('끄으윽',-.42,2.02+.10*out((t-147)/8),.42+.10*out((t-147)/6),{color:rice,alpha:fade(t,149,150,160),turn:.14+(calm?0:.03*sin(tick*1.8))})
  },
}
Object.assign(moves,feast)

// ------------------------------------------------------------ the kitchen
// At night it is as large as a cathedral: pots for towers, a lamp for a moon. And it is an
// organ. Every blow of the super move lifts one lid, and out comes a note. From here on
// everything is in units of the picture, y down, 0 in the middle.
const base=372, sharp=1.5, painted=new Map()
const still=(name,w,h,paint)=>{
  if(!painted.has(name))painted.set(name,picture(w*sharp,h*sharp,c=>{c.scale(sharp,sharp);c.lineJoin='round';paint(c)}))
  return painted.get(name)
}
const sites={
  wide:[['jar',-198,106,112],['mill',-292,66,212],['pots',-412,140,258],['steamer',206,120,166],['grater',314,94,222],['pots',436,150,242],['jar',-556,122,150],['steamer',578,132,206]],
  tall:[['pots',-116,78,222],['mill',-60,36,136],['steamer',118,76,190],['grater',62,46,150]]
}
const order={wide:[1,3,0,4,2,5],tall:[1,2,0,3,1,2]}
const slab=(x,y,w,h,r=4)=>c=>c.roundRect(x-w/2,y-h,w,h,r)
function kettle(c,x,y,w,h,tone,lit){
  for(const s of [-1,1])arc(c,ink,x+s*(w/2+4),y-h*.66,9,8,8);
  for(const s of [-1,1])arc(c,'#8f97bd',x+s*(w/2+4),y-h*.66,9,8,4)
  solid(c,tone,slab(x,y,w,h,9),2.2)
  fill(c,'#0e0a2455',()=>{c.beginPath();slab(x-lit*w*.32,y-1,w*.30,h-2,7)(c);c.fill()})
  fill(c,'#fff1c04d',()=>{c.beginPath();slab(x+lit*w*.33,y-h*.12,w*.09,h*.66,4)(c);c.fill()})
  solid(c,'#98a0c6',slab(x,y-h+7,w+7,9,3),1.8)
}
const outline={
  jar:(x,y,w,h)=>c=>{c.moveTo(x-w*.27,y);c.bezierCurveTo(x-w*.62,y-h*.36,x-w*.58,y-h*.82,x-w*.33,y-h);c.lineTo(x+w*.33,y-h);c.bezierCurveTo(x+w*.58,y-h*.82,x+w*.62,y-h*.36,x+w*.27,y)},
  mill:(x,y,w,h)=>c=>{c.moveTo(x-w*.50,y);c.lineTo(x-w*.50,y-h*.07);c.bezierCurveTo(x-w*.10,y-h*.24,x-w*.14,y-h*.46,x-w*.30,y-h*.60);c.bezierCurveTo(x-w*.54,y-h*.74,x-w*.40,y-h*.96,x-w*.20,y-h);
    c.lineTo(x+w*.20,y-h);c.bezierCurveTo(x+w*.40,y-h*.96,x+w*.54,y-h*.74,x+w*.30,y-h*.60);c.bezierCurveTo(x+w*.14,y-h*.46,x+w*.10,y-h*.24,x+w*.50,y-h*.07);c.lineTo(x+w*.50,y)}
}
const tower={
  pots(c,x,y,w,h,lit){let at=y;for(const [i,[a,b]] of [[1,.44],[.80,.31],[.60,.25]].entries()){kettle(c,x,at,w*a,h*b,['#4c5788','#6257a0','#47648f'][i],lit);at-=h*b}},
  jar(c,x,y,w,h,lit){
    solid(c,'#704a4c',outline.jar(x,y,w,h),2.2)
    c.save();c.beginPath();outline.jar(x,y,w,h)(c);c.clip()
    fill(c,'#1a0e2466',()=>{c.beginPath();oval(x-lit*w*.44,y-h*.5,w*.36,h*.62)(c);c.fill()})
    c.strokeStyle='#a8746a';c.lineWidth=2.4;for(const v of [.60,.68]){c.beginPath();for(let i=0;i<=14;i++)c.lineTo(x-w*.6+i*w*1.2/14,y-h*v+(i%2?3:-3));c.stroke()}
    fill(c,'#ffd9a855',()=>{c.beginPath();oval(x+lit*w*.32,y-h*.62,w*.05,h*.20,0,tau,lit*.1)(c);c.fill()})
    c.restore()
    solid(c,'#8a5e5a',slab(x,y-h+6,w*.76,9,4),2)
  },
  mill(c,x,y,w,h,lit){
    solid(c,'#7d5048',outline.mill(x,y,w,h),2.2)
    c.save();c.beginPath();outline.mill(x,y,w,h)(c);c.clip()
    fill(c,'#1a0e2455',()=>c.fillRect(lit>0?x-w:x+w*.06,y-h,w*.94,h))
    c.strokeStyle='#b98468';c.lineWidth=2;for(const v of [.10,.60,.66,.94]){c.beginPath();c.moveTo(x-w,y-h*v);c.lineTo(x+w,y-h*v);c.stroke()}
    c.restore()
  },
  steamer(c,x,y,w,h,lit){
    const n=4,s=h/n
    for(let i=0;i<n;i++){
      const at=y-i*s
      solid(c,i%2?'#8d6a4c':'#9c7855',slab(x,at,w*(i%2?.94:1),s,4),2)
      fill(c,'#1a0e2440',()=>{c.fillRect(x-w*.47,at-s*.30,w*.94,2.4);c.fillRect(lit>0?x-w*.47:x+w*.12,at-s+3,w*.35,s-5)})
      fill(c,'#ffe2ae44',()=>c.fillRect(x+lit*w*.36-4,at-s*.84,8,s*.62))
    }
  },
  // A house with its lights still on.
  grater(c,x,y,w,h,lit){
    solid(c,'#66719c',c=>shape([[x-w*.5,y],[x-w*.36,y-h],[x+w*.36,y-h],[x+w*.5,y]])(c),2.2)
    fill(c,'#0e0a2440',()=>{c.beginPath();shape(lit>0?[[x-w*.47,y-2],[x-w*.34,y-h+2],[x-w*.12,y-h+2],[x-w*.18,y-2]]:[[x+w*.47,y-2],[x+w*.34,y-h+2],[x+w*.12,y-h+2],[x+w*.18,y-2]])(c);c.closePath();c.fill()})
    for(let r=0;r<8;r++)for(let i=0;i<4;i++){
      const v=(r+.8)/8.6,px=x+(i-1.5)*w*(.21-.06*v),py=y-h*v
      fill(c,noise(r*9+i*4)>.36?'#ffd27a':'#2b2458',()=>{polygon(c,7,px,py,w*.052,h*.022);c.fill()})
    }
  }
}
// What sits on top of each of them, its lower edge at the origin.
const lids={
  pots(c,w){const r=w*.32;solid(c,'#b3bad8',c=>{c.moveTo(-r,0);c.bezierCurveTo(-r*.8,-r*.62,r*.8,-r*.62,r,0)},2.2);solid(c,'#4a3f88',slab(0,-r*.44,r*.36,9,4),2)},
  jar(c,w){const r=w*.42;solid(c,'#8a5e5a',c=>{c.moveTo(-r,0);c.quadraticCurveTo(0,-r*.62,r,0)},2.2);solid(c,'#b98468',slab(0,-r*.27,r*.34,9,4),2)},
  mill(c,w){solid(c,'#b3bad8',slab(0,0,w*.34,7,2),1.8);solid(c,'#a86c5a',oval(0,-w*.24,w*.24,w*.22),2.2)},
  steamer(c,w){const r=w*.50;solid(c,'#b58e63',c=>{c.moveTo(-r,0);c.bezierCurveTo(-r*.9,-r*.50,r*.9,-r*.50,r,0)},2.2);arc(c,'#7a5a3e',0,0,r*.62,r*.26,2,PI*1.08,PI*1.92);solid(c,'#7a5a3e',slab(0,-r*.35,r*.22,8,4),1.8)},
  grater(c,w){for(const [color,s] of [[ink,12],['#b3bad8',7]])arc(c,color,0,0,w*.24,w*.34,s,PI,tau)}
}
// Both are painted once and then only moved. The first one stands on its origin, the
// second hangs from it.
const topOf=(c,kind,w)=>{const wide=w*1.2+12,high=w*.7+20;c.drawImage(still('lid '+kind+w,wide,high,c=>{c.translate(wide/2,high-6);lids[kind](c,w)}),-wide/2,6-high,wide,high)}
const hung=(c,kind,l)=>c.drawImage(still(kind+l,64,l+50,c=>{c.translate(32,4);hangs[kind](c,l)}),-32,-4,64,l+50)
// A pointed window.
const lancet=(x,w,sill,spring,apex)=>c=>{c.moveTo(x-w/2,sill);c.lineTo(x-w/2,spring);c.quadraticCurveTo(x-w*.46,(spring+apex)/2,x,apex);c.quadraticCurveTo(x+w*.46,(spring+apex)/2,x+w/2,spring);c.lineTo(x+w/2,sill)}
const windows=tall=>tall?[[0,128,322,150,44],[-168,76,322,190,96],[168,76,322,190,96]]:[[0,212,316,138,-26],[-275,132,316,176,48],[275,132,316,176,48],[-525,132,316,176,48],[525,132,316,176,48]]
function panes(c,row,day){
  const [x,w,sill,,apex]=row,shut=lancet(...row),g=c.createLinearGradient(0,apex,0,sill)
  for(const [at,color] of day?[[0,'#ff8f4e'],[.55,'#ffc069'],[1,'#fff0b8']]:[[0,'#080c2c'],[.6,'#1a2560'],[1,'#3a4a9a']])g.addColorStop(at,color)
  c.save();c.beginPath();shut(c);c.closePath();c.fillStyle=g;c.fill();c.clip()
  if(day&&x===0){
    // The sun is an egg, sunny side up.
    const r=w*.34,y=sill-r*1.05
    c.fillStyle='#fffdf2';c.beginPath();for(let i=0;i<=40;i++){const a=i*tau/40,q=r*(1+.10*sin(a*3+.6)+.07*sin(a*5+2));c.lineTo(cos(a)*q*1.12,y+sin(a)*q*.92)}c.fill()
    c.fillStyle='#ffb21e';c.beginPath();c.ellipse(0,y,r*.50,r*.47,0,0,tau);c.fill()
    c.fillStyle='#ffe08a';c.beginPath();c.ellipse(-r*.16,y-r*.18,r*.15,r*.10,-.5,0,tau);c.fill()
  }
  if(!day){
    c.fillStyle='#dfe6ff';for(let i=0;i<w/6;i++){const s=noise(i*7+x)>.8?2.2:1.2;c.fillRect(x-w/2+noise(i*3+x)*w,apex+10+noise(i*5+x)*(sill-apex)*.72,s,s)}
    c.fillStyle='#10143c';c.beginPath();c.moveTo(x-w/2,sill);for(let i=0;i<=8;i++)c.lineTo(x-w/2+i*w/8,sill-18-20*noise(i+x*.1));c.lineTo(x+w/2,sill);c.fill()
  }
  c.restore()
  c.strokeStyle=day?'#8a4a3c':'#2d2459';c.lineWidth=5
  for(const k of w>150?[-.25,0,.25]:[0]){c.beginPath();c.moveTo(x+k*w,sill);c.lineTo(x+k*w,k?apex+(sill-apex)*.19:apex);c.stroke()}
  for(let y=sill-52;y>apex+60;y-=52){c.beginPath();c.moveTo(x-w/2,y);c.lineTo(x+w/2,y);c.stroke()}
  for(const [color,s] of [[ink,13],[day?'#b0705a':'#564a99',7]]){c.beginPath();shut(c);c.closePath();c.strokeStyle=color;c.lineWidth=s;c.stroke()}
}
function nave(c,tall){
  const W=tall?270:720,g=c.createLinearGradient(0,-200,0,base+10)
  for(const [at,color] of [[0,'#0d0922'],[.5,'#1c163f'],[1,'#352b69']])g.addColorStop(at,color)
  c.fillStyle=g;c.fillRect(-W,-220,W*2,620)
  for(const row of windows(tall))panes(c,row,false)
  // Its pillars are plates that nobody has washed up yet, and a bowl on top of each.
  for(const x of tall?[-100,100,-236,236]:[-150,150,-400,400,-650,650]){
    const r=tall?15:24
    for(let y=base,i=0;y>104;y-=11,i++)solid(c,i%3?'#3c3272':'#4a3f88',oval(x+2*noise(i+x),y,r*(.90+.14*noise(i*3+x)),6),1.4)
    solid(c,'#564a99',c=>{c.moveTo(x-r*1.7,82);c.quadraticCurveTo(x-r*1.4,108,x,108);c.quadraticCurveTo(x+r*1.4,108,x+r*1.7,82)},2)
  }
  const feet=tall?[-236,-100,100,236]:[-650,-400,-150,150,400,650]
  for(const [i,x] of feet.slice(0,-1).entries()){
    const to=feet[i+1],top=82-(to-x)*.66
    for(const [color,s] of [[ink,20],['#3c3272',15],['#564a99',4]]){c.beginPath();c.moveTo(x,82);c.quadraticCurveTo(x+(to-x)*.06,(82+top)/2-14,(x+to)/2,top);c.quadraticCurveTo(to-(to-x)*.06,(82+top)/2-14,to,82);c.strokeStyle=color;c.lineWidth=s;c.stroke()}
  }
}
function note(c,x,y,s,color,turn){
  c.save();c.translate(x,y);c.rotate(turn)
  for(const [shade,grow] of [[ink,3],[color,0]]){
    c.fillStyle=c.strokeStyle=shade;c.lineCap='round'
    c.beginPath();c.ellipse(0,0,s*.42+grow,s*.32+grow,-.35,0,tau);c.fill()
    c.lineWidth=s*.16+grow*1.6;c.beginPath();c.moveTo(s*.36,-s*.05);c.lineTo(s*.36,-s*1.25);c.quadraticCurveTo(s*.50,-s*.95,s*.86,-s*.72);c.stroke()
  }
  c.restore()
}
const hangs={
  ladle(c,l){solid(c,'#98a0c6',slab(0,l,6,l,3),1.8);solid(c,'#b3bad8',c=>{c.moveTo(-17,l-4);c.quadraticCurveTo(-15,l+18,0,l+18);c.quadraticCurveTo(15,l+18,17,l-4)},2)},
  pan(c,l){solid(c,'#4a3f88',slab(0,l*.62,8,l*.62,4),1.8);solid(c,'#6c719c',oval(0,l*.62+24,25,25),2.2);arc(c,'#98a0c6',0,l*.62+24,17,17,2)},
  whisk(c,l){solid(c,'#a86c5a',slab(0,l*.5,8,l*.5,4),1.8);for(const r of [15,8,1])arc(c,'#c3cad8',0,l*.5+20,r,22,2.2)}
}
function scene(d){
  const {c,width:w,t,part,frame,calm,f}=d,tall=w<520,half=w/2+24,way=f.face,n=part==='feast2'?frame:-1,time=calm?0:t
  const hush=clamp((n-128)/8)*(1-clamp((n-146)/3)),day=smooth((n-last)/16),blown=n>=last?n-last:-1
  // The room leans over with the bowl. Nobody has to follow who would rather not.
  const lean=calm?0:-way*.115*smooth((n-103)/16)*(1-smooth((n-121)/9)),z=clamp(d.unit/154,.9,1.35),far=d.mid*d.unit
  c.fillStyle='#0d0922';c.fillRect(-half,-110,half*2,680)
  c.save()
  c.translate(0,430);c.rotate(lean);c.translate(0,-430)
  const layer=(depth,run)=>{const s=tall?1:1+(z-1)*depth;c.save();c.translate(clamp(-far*depth*.09,-60,60),base);c.scale(s,s);c.translate(0,-base);run();c.restore()}
  layer(.35,()=>{
    c.drawImage(still(tall?'nave tall':'nave',tall?540:1440,620,c=>{c.translate(tall?270:720,220);nave(c,tall)}),tall?-270:-720,-220,tall?540:1440,620)
    if(day>0){
      c.globalAlpha=day
      c.drawImage(still(tall?'day tall':'day',tall?540:1440,380,c=>{c.translate(tall?270:720,40);for(const row of windows(tall))panes(c,row,true)}),tall?-270:-720,-40,tall?540:1440,380)
      c.globalAlpha=1
    }
    // Midnight, and it can be heard.
    const [x,y,r]=tall?[-100,190,19]:[-150,196,28],tick=n>=132&&n<147?1+floor((n-132)/8):floor(time/60)
    solid(c,'#b98468',oval(x,y,r+5,r+5),2.2);solid(c,'#fff6df',oval(x,y,r,r),1.4)
    for(const [a,l,s] of [[0,.52,4],[.04,.78,3],[tick*tau/60*5,.80,1.6]]){c.strokeStyle=s<2?chilli:ink;c.lineWidth=s;c.lineCap='round';c.beginPath();c.moveTo(x,y);c.lineTo(x+sin(a)*r*l,y-cos(a)*r*l);c.stroke()}
  })
  // Rays of the morning, broad and slow.
  if(day>0){c.fillStyle='#ffe2a0';for(let i=0;i<5;i++){const a=PI/2+(i-2)*.30;c.globalAlpha=day*.13;c.beginPath();c.moveTo(-20,150);c.lineTo(20,150);c.lineTo(cos(a+.07)*700,150+sin(a+.07)*560);c.lineTo(cos(a-.07)*700,150+sin(a-.07)*560);c.closePath();c.fill()}c.globalAlpha=1}
  const swing=(i,by=1)=>by*((calm?0:.035*sin(t*.045+i*1.7))+(calm?0:blows.reduce((k,at)=>n>=at?k+.10*sin((n-at)*.35+i)*Math.exp((at-n)*.07):k,0))+(blown>=0&&!calm?way*-.75*sin(blown*.16)*Math.exp(-blown*.030):0))-lean
  layer(.6,()=>{
    if(!tall){
      for(const s of [-1,1]){c.lineCap='round';for(const [color,l] of [[ink,9],['#8f6a5e',5]]){c.strokeStyle=color;c.lineWidth=l;c.beginPath();c.moveTo(s*176,104);c.lineTo(s*460,104);c.stroke()}}
      for(const [i,[x,kind,l]] of [[-244,'ladle',52],[-346,'whisk',60],[254,'pan',62],[372,'ladle',58]].entries()){c.save();c.translate(x,106);c.rotate(swing(i));hung(c,kind,l);c.restore()}
    }else for(const [i,[x,kind]] of [[-82,'ladle'],[84,'whisk']].entries()){c.save();c.translate(x,96);c.rotate(swing(i));hung(c,kind,40);c.restore()}
  })
  layer(1,()=>{
    const rows=sites[tall?'tall':'wide']
    c.drawImage(still(tall?'towers tall':'towers',tall?540:1440,320,c=>{c.translate(tall?270:720,-base+310);for(const [kind,x,w,h] of rows.toReversed())tower[kind](c,x,base,w,h,x<0?1:-1)}),tall?-270:-720,base-310,tall?540:1440,320)
    for(const [i,[kind,x,w,h]] of rows.entries()){
      const top=base-h
      // Steam, as long as there is something to cook, and until somebody blows it away.
      const breath=(1-hush)*(blown>=0?clamp(1-blown/16):1)
      if(breath>0&&kind!=='grater'&&abs(x)<half+60)for(let j=0;j<3;j++){
        const u=(time*.007+j/3+noise(i*3))%1,s=(5+13*u)*(tall?.75:1),drift=6*sin(u*5+i)+(blown>=0?way*blown*(9+8*u):0)
        c.globalAlpha=.40*(1-u)*min(1,u*6)*breath;c.fillStyle='#e9e2ff';c.beginPath()
        for(const [a,b,r] of [[0,0,1],[-.8,.4,.7],[.8,.5,.65]])for(let k=0;k<=10;k++)c[k?'lineTo':'moveTo'](x+drift+a*s+cos(k*tau/10)*s*r,top-12-u*(tall?50:72)+b*s+sin(k*tau/10)*s*r*.85)
        c.fill()
      }
      c.globalAlpha=1
      const beat=blows.findLastIndex((at,k)=>n>=at&&order[tall?'tall':'wide'][k]===i),u=beat<0?1:(n-blows[beat])/17
      const hop=u<1?sin(PI*u)*(tall?22:34):0,shake=calm?0:(1-hush)*(blown>=0?0:.9*max(0,sin(t*.55+i*2.4))),flown=blown>=0?blown+2*noise(i):0
      if(flown<46){
        c.save()
        c.translate(x+way*(flown*13+flown*flown*.10),top+1-hop-shake-flown*(9+3*noise(i*5))+flown*flown*.26)
        c.rotate((u<1?.24*sin(u*PI*2)*(i%2?1:-1):0)+way*flown*.13)
        topOf(c,kind,w);c.restore()
      }
      if(u<1){
        // A puff to either side, and a note out of the middle.
        c.fillStyle='#fbf6ff';c.globalAlpha=(1-u)*.95
        for(const s of [-1,1])for(const [a,r] of [[.5,8],[.8,6]]){polygon(c,9,x+s*(w*.26+34*out(u)*a),top-3-6*u*a,r*(1.2-u*.6),r*(1.1-u*.6));c.fill()}
        c.globalAlpha=min(1,(1-u)*3)
        note(c,x+10*sin(u*6+i),top-22-52*out(u),tall?15:21,[yolk,rice,'#ffb08a',fluff,yolk,chilli][beat],.18*sin(u*7))
        c.globalAlpha=1
      }
    }
  })
  // The table runs on to the towers, square by square.
  const rows=[.68,.755,.845,.955,1.09,1.27,1.52],y=k=>187+267*k,step=(tall?1.6:1)*d.unit
  c.fillStyle='#5a4e97';c.fillRect(-half-80,y(.68),half*2+160,420)
  c.fillStyle='#473c7c';c.beginPath()
  for(let r=0;r<rows.length-1;r++){
    const [a,b]=[rows[r],rows[r+1]],from=floor((-half-80)/a/step+far/step)
    for(let j=from;(j*step-far)*a<half+80;j++)if((j+r)%2===0){c.moveTo((j*step-far)*a,y(a));c.lineTo(((j+1)*step-far)*a,y(a));c.lineTo(((j+1)*step-far)*b,y(b));c.lineTo((j*step-far)*b,y(b));c.closePath()}
  }
  c.fill()
  c.fillStyle='#8d80c4';c.fillRect(-half-80,y(.68)-3,half*2+160,5);c.fillStyle='#1a103066';c.fillRect(-half-80,y(.68)+2,half*2+160,7)
  // The moon of this place, and what it lights up.
  const lx=0,ly=tall?146:120,r=tall?33:43,hang=ly+150,turn=swing(9,1.1),on=blown>=0?clamp(1-blown/9):1
  c.save();c.translate(lx,ly-hang);c.rotate(turn)
  c.strokeStyle=ink;c.lineWidth=5;c.beginPath();c.moveTo(0,-160);c.lineTo(0,hang-r);c.stroke()
  if(on>0){
    const g=c.createLinearGradient(0,hang,0,hang+(454-ly)),wide=(tall?110:220)*(1-.45*hush)
    g.addColorStop(0,'#fff1c0');g.addColorStop(1,'#fff1c000')
    c.globalAlpha=(.24+.12*hush)*on*on;c.fillStyle=g;c.beginPath();c.moveTo(-r*.8,hang+6);c.lineTo(r*.8,hang+6);c.lineTo(wide,hang+470-ly);c.lineTo(-wide,hang+470-ly);c.closePath();c.fill()
    c.globalAlpha=on;glow(c,0,hang,r*3.1,'#fff1c066')
  }
  c.globalAlpha=1
  solid(c,'#8f97bd',c=>{c.moveTo(-r*.52,hang-r*.74);c.quadraticCurveTo(0,hang-r*1.55,r*.52,hang-r*.74)},2.2)
  solid(c,day>.5?'#ffe9c4':'#fff6d2',oval(0,hang,r,r),2.4)
  fill(c,'#ead9a4',()=>{for(const [a,b,s] of [[-.36,-.20,.20],[.30,.24,.26],[.12,-.46,.12],[-.22,.46,.13]]){polygon(c,12,a*r,hang+b*r,s*r,s*r*.9);c.fill()}})
  c.restore()
  glow(c,0,462,tall?120:230,'#fff1c03a',tall?26:44)
  if(day>0){c.globalAlpha=.13*day;c.fillStyle='#ff9d4d';c.fillRect(-half-80,-200,half*2+160,800);c.globalAlpha=1}
  c.restore()
}
// The dark round him while nobody dares to breathe, and what he has to say at the end.
function front(d){
  const {c,width:w,part,frame:n,f,calm}=d
  if(part!=='feast2')return
  const tall=w<520,hush=smooth((n-128)/9)*(1-clamp((n-146)/2))
  if(hush>0){
    const x=d.x(f.x),g=c.createRadialGradient(x,330,tall?90:150,x,330,tall?300:520)
    g.addColorStop(0,'#0a061600');g.addColorStop(1,'#0a0616')
    c.globalAlpha=.80*hush;c.fillStyle=g;c.fillRect(-w/2-24,-110,w+48,680);c.globalAlpha=1
  }
  if(n>=last+8){
    const u=(n-last-8)/9,size=(tall?58:100)*(1.35-.35*out(u)),y=tall?214:138,turn=-.04*f.face*(tall?.6:1)
    d.text('잘 먹었습니다',4,y+(tall?5:8),size,{color:broth,edge:ink,width:26,alpha:clamp(u*3),turn,room:w*.90})
    d.text('잘 먹었습니다',0,y,size,{color:rice,edge:ink,width:15,alpha:clamp(u*3),turn,room:w*.88})
  }
}

// ---------------------------------------------------------------------- sounds
// Most of it comes out of his mouth or his belly, the rest off the kitchen shelf.
const vowels={a:[[720,5,1],[1150,7,.7],[2600,8,.35]],o:[[430,5,1],[820,7,.7],[2400,8,.2]],u:[[320,5,1],[740,7,.5],[2250,8,.14]],m:[[260,4,1],[1050,8,.12]]}
const dish=[[1],[1.007,.8],[2.71,.5,.7],[5.15,.24,.5],[8.43,.12,.3]], stick=[[1],[2.31,.6,.7],[3.92,.3,.5]]
const force=n=>f=>f.force===n
const swing=(power,frames,kind='punch')=>v=>cues.swing(v,{power,kind,lead:frames/60})
// [at, Hz, to, seconds, vowel, loudness]: he never says a word, he only makes noises.
function say(v,list){
  for(const [at,hz,to,over,vowel,level=1] of list){
    const throat=v.mouth(vowels[vowel])
    v.tone(hz,{to,over,type:'sawtooth',at,attack:.03,hold:over*.5,length:over*.5,level:.42*level},throat)
    v.air(1500,{type:'lowpass',at,swell:over*.25,hold:over*.25,length:over*.5,level:.7*level},throat)
  }
}
const clack=(v,at=0,hz=1650,level=.3)=>{v.ring(hz,stick,{at,attack:.001,length:.055,level});v.air(3400,{at,q:3,attack:.001,length:.014,level:level*1.4})}
const clang=(v,hz,{at=0,length=.6,level=.2}={})=>{v.ring(hz,dish,{at,attack:.001,length,level});v.air(hz*5,{at,q:1.2,attack:.001,length:.03,level:level*1.6})}
// Something hard drops into soup.
const plop=(v,at,hz,level=.4)=>v.tone(hz,{to:hz*2.3,over:.06,at,attack:.006,length:.07,level})
const slosh=(v,at=0,level=1)=>{
  v.air(2300,{to:600,at,q:.7,attack:.006,length:.20,level:.62*level});v.air(420,{type:'lowpass',at,attack:.01,length:.16,level:.5*level})
  for(const [i,late] of [.05,.10,.17].entries())plop(v,at+late,[300,410,250][i],.26*level)
}
const cloth=(v,{at=0,over=.1,level=.5}={})=>{v.air(800,{via:2500,to:900,at,q:.8,swell:over,length:over*.9,level});v.crumbs(8,{at,over:over*1.6,low:700,high:2300,q:1.2,length:.035,level:level*.5,early:.9})}
// A drum with a lot of give.
const boing=(v,{at=0,hz=118,level=.5,length=.42,air=1}={})=>{
  v.tone(hz*2.6,{to:hz,over:.05,at,type:'triangle',attack:.002,length:length*.45,level})
  v.tone(hz,{to:hz*1.5,over:length*.8,at:at+.03,attack:.012,hold:.05,length,level:level*.75,wobble:[15,230]})
  v.air(520,{to:190,at,q:.8,attack:.002,length:.10,level:level*1.3*air})
}
const gulped=(v,at=0,hz=210,level=.6)=>{
  const throat=v.mouth(vowels.o)
  v.tone(hz,{to:hz*.5,over:.05,at,type:'sawtooth',attack:.004,length:.05,level:level*1.2},throat)
  v.tone(hz*.55,{to:hz*2,over:.07,at:at+.085,attack:.008,length:.09,level:level*.8});v.air(900,{to:380,at:at+.085,q:2,attack:.004,length:.05,level:level*.6})
}
// Pulses too slow to be a note. That is what a snore, a burp and an empty stomach are.
const rattle=(v,{at=0,hz=34,to=hz,over=.3,vowel='o',level=1,rough=300,fade=.12,share=.55})=>{
  const throat=v.crush(3.2,share,90,v.mouth(vowels[vowel]))
  v.tone(hz,{to,over,at,type:'sawtooth',attack:.02,hold:over*.8,length:over*.2+fade,level,wobble:[11,rough]},throat)
  v.tone(hz*1.51,{to:to*1.51,over,at,type:'square',attack:.03,hold:over*.7,length:over*.2+fade,level:level*.35,wobble:[17,rough*1.3]},throat)
}
const snore=(at,hz)=>v=>{
  rattle(v,{at,hz,to:hz*1.25,over:.34,vowel:'o',level:1.9,rough:160,fade:.05});v.air(700,{via:1500,to:1300,at,q:1.4,swell:.28,length:.08,level:.28})
  v.air(1500,{to:820,at:at+.46,q:3.5,attack:.06,hold:.10,length:.30,level:.26});v.tone(1180,{to:760,over:.4,at:at+.48,attack:.07,hold:.06,length:.32,level:.055})
}
const tock=(v,at,hz)=>{v.air(hz*2,{at,q:7,attack:.001,length:.022,level:.8});v.tone(hz,{at,type:'triangle',attack:.001,length:.035,level:.22})}
// The wind of a sigh. How long it takes tells how far he is going to slide.
const sighing=(long,hz)=>v=>{
  v.air(900,{via:1700,to:1500,q:1.2,swell:.05,length:.03,level:.35})
  say(v,[[.05,hz,hz*.72,long*.55,'a'],[.05+long*.38,hz*.74,hz*.5,long*.7,'u',.8]])
}
const pats=(n,over)=>v=>{for(let i=0;i<n;i++){const at=over*(i+1)/n;v.tone(150+12*i,{to:70,at,type:'triangle',length:.05,level:.34});v.air(900+90*i,{to:420,at,q:1,attack:.002,length:.035,level:.55})}}
const rolling=(n,over)=>v=>{
  v.air(170,{type:'lowpass',swell:over*.3,hold:over*.5,length:over*.3,level:.5})
  for(let i=0;i<n;i++){const at=.01+over*i/n;v.tone([132,104,150][i%3],{to:62,at,length:.08,level:.36});v.air(560,{to:260,at,q:.8,length:.07,level:.6});v.air(1500,{via:2100,to:900,at:at+.03,q:1,swell:.03,length:.05,level:.35})}
}
// The dinner tune: one struck pot lid for every blow, each leading on to the next, and the
// last of them leaves it hanging.
const lid=(step,level=1)=>(v,{root})=>{
  const hz=pitch(root+36+step)
  v.fm(hz,{ratio:2.76,index:1.7,fade:.09,attack:.002,length:.42,level:.34*level});v.ring(hz,dish,{attack:.001,length:.36,level:.13*level})
  for(const at of [.07,.115,.145])v.air(3000+step*60,{at,q:4,attack:.001,length:.02,level:.32*level})
}
const both=(...parts)=>(v,o)=>{for(const part of parts)part(v,o)}
const swallowed=v=>{gulped(v);say(v,[[.24,210,180,.10,'m',.8],[.31,240,190,.12,'a',.8]])}
const sounds={
  sigh:[[1,.58,sighing(.20,250),force(0),.7],[1,.56,sighing(.34,225),force(1),.9],[1,.54,sighing(.60,205),force(2),1.3],
    [17,1,v=>{swing(1,9,'kick')(v);v.air(300,{via:1000,to:340,q:1,swell:.13,length:.24,level:.26});v.crumbs(9,{at:.06,over:.16,low:900,high:2600,q:1.6,length:.03,level:.35,early:1})},,.6]],
  sigh2:[[1,.7,v=>{for(const at of [0,.055])v.air(1500,{at,to:700,q:1,attack:.002,length:.04,level:.8});say(v,[[.03,190,330,.11,'o',.8]])},,.4],[4,1,swing(1,5),,.5]],
  // Up, and down on the pillow.
  sigh3:[[3,.8,v=>{v.tone(240,{to:880,over:.10,attack:.01,length:.06,level:.36});cloth(v,{over:.08,level:.5})},,.4],
    [17,.6,v=>{say(v,[[0,230,390,.11,'u']]);v.air(500,{via:1500,to:420,q:1,swell:.22,length:.10,level:.5})},,.6],
    [34,.5,v=>{v.air(380,{to:140,type:'lowpass',attack:.004,length:.26,level:1});v.air(1700,{to:600,at:.02,q:.6,attack:.02,length:.30,level:.45});boing(v,{hz:84,level:.42,length:.4,air:.4});v.crumbs(10,{at:.08,over:.5,low:2200,high:4600,q:1.5,length:.05,level:.16})},,1]],
  belly:[[1,.42,v=>{
      // One deep breath, and the skin goes tight.
      v.air(620,{via:2300,to:1900,q:1.5,swell:.10,length:.04,level:.7});v.tone(92,{to:196,over:.15,type:'triangle',swell:.12,length:.09,level:.55,wobble:[26,70]})
    },,.5],
    [5,.7,pats(2,.13),force(1),.5],[5,.7,pats(5,.25),force(2),.6],
    // So much of him takes a lot of air along.
    ...[11,15,21].map((at,i)=>[at-5,.9,swing(i?2:1,5,'kick'),force(i),.5]),
    [11,.5,v=>{boing(v,{hz:86,level:.44,length:.24});v.air(260,{via:700,to:240,at:.08,q:.9,swell:.06,length:.14,level:.4})},f=>f.touch,.7],
    [15,.6,v=>{for(const [i,at] of [0,.10,.19].entries()){v.tone(120-14*i,{to:150-10*i,over:.05,at,attack:.008,length:.07,level:.34-.08*i});v.air(460,{at,q:1.6,attack:.006,length:.05,level:.4-.1*i})}},f=>!f.touch&&f.frame>=[15,19,25][f.force],.5]],
  belly2:[[1,.52,v=>{boing(v,{hz:128,level:.56,length:.55});v.tone(260,{to:700,over:.20,at:.05,type:'triangle',attack:.02,length:.16,level:.14})},,.9]],
  lie:[[1,.75,v=>{say(v,[[.02,235,170,.16,'o',.8]]);cloth(v,{at:.02,over:.12,level:.45})},,.5],
    [12,.68,v=>{v.air(340,{to:130,type:'lowpass',attack:.004,length:.18,level:1});v.tone(112,{to:58,length:.12,level:.34});cloth(v,{at:.05,over:.05,level:.3});v.tone(620,{to:540,at:.10,over:.08,type:'triangle',attack:.02,length:.08,level:.07,wobble:[19,60]})},,.5],
    [20,.8,snore(.02,31),f=>f.wait>12,1.1],[20,.8,snore(.02,27),f=>f.wait>66,1.1]],
  lie2:[[2,.45,both(rolling(4,.38),v=>cloth(v,{over:.07,level:.45})),,.8],[23,.45,rolling(3,.26),force(2),.6]],
  lie3:[[1,.7,v=>{say(v,[[0,250,430,.13,'a']]);v.air(1400,{via:700,to:600,q:.9,swell:.05,length:.05,level:.5})},,.6],
    // A sheet that is shaken out.
    [3,.9,v=>{swing(2,4,'kick')(v);v.air(1500,{via:5200,to:1500,at:.02,q:.8,swell:.05,length:.14,level:.7});v.air(3800,{at:.075,q:.9,attack:.001,length:.05,level:.5});cloth(v,{at:.12,over:.16,level:.4})},,.8]],
  lie4:[[6,.62,v=>{
      v.air(900,{via:2200,to:1800,q:1.1,swell:.20,length:.08,level:.3})
      say(v,[[.10,190,285,.36,'a',.8],[.42,290,235,.24,'a'],[.62,240,130,.44,'o',.8]])
    },,1.6]],
  bowl:[[1,.7,v=>{v.ring(910,dish,{swell:.10,length:.20,level:.16});v.air(4200,{via:5600,to:3600,q:2.4,swell:.09,length:.05,level:.4});plop(v,.07,260,.28);plop(v,.13,340,.24)},,.5],
    [9,1,swing(1,8),,.5],
    // It goes up and thinks about it.
    [18,.55,v=>{v.tone(620,{to:1240,over:.24,attack:.03,hold:.14,length:.18,level:.12,wobble:[9,40]});v.tone(1240,{to:470,over:.34,at:.27,attack:.05,hold:.16,length:.18,level:.12,wobble:[9,40]})},,.9],
  ],
  // On a head, on two arms, or on whatever else was in the air.
  'bowl.broken':[[1,.58,v=>{clang(v,560,{length:.6,level:.26});clang(v,745,{at:.05,length:.4,level:.12});slosh(v,.03)},,1]],
  gulp:[[1,.62,v=>{say(v,[[0,170,265,.24,'a']]);v.air(420,{via:2100,to:1800,q:1.1,swell:.20,length:.12,level:.6})},f=>f.force<2,.7],
    [1,.58,v=>{say(v,[[0,150,290,.52,'a']]);v.air(420,{via:2400,to:1900,q:1.1,swell:.44,length:.14,level:.65})},force(2),1],
    [3,.9,swallowed,f=>f.touch&&f.touch<22,.7],[22,.9,swallowed,f=>f.touch>=22,.7]],
  gulp2:[[2,.7,v=>{for(const at of [0,.05])v.tone(170,{to:92,at,type:'triangle',length:.05,level:.4});v.air(700,{via:1800,to:1500,at:.06,q:1.2,swell:.08,length:.03,level:.45})},,.4],
    [12,1,v=>{rattle(v,{hz:74,to:50,over:.30,vowel:'o',level:2.2,rough:380});rattle(v,{at:.03,hz:49,to:38,over:.28,vowel:'a',level:1.3,rough:260});v.air(480,{to:240,q:.8,attack:.02,hold:.10,length:.18,level:.16})},,.7]],
  fork:[[1,.6,v=>{v.air(3000,{via:6200,to:5200,q:3,swell:.09,length:.03,level:.7});v.ring(2480,[[1],[1.52,.6,.8],[2.61,.3,.5]],{at:.09,attack:.002,length:.22,level:.10})},,.5],[7,1,swing(2,8),,.5],
    [15,.6,v=>{for(const [i,hz] of [1865,1880,2796].entries())v.tone(hz,{at:.004*i,attack:.001,length:.42,level:[.16,.12,.07][i],wobble:[31,18]});v.air(5200,{q:2,attack:.001,length:.02,level:.5})},,.6]],
  slide:[[4,.6,v=>{
      v.air(420,{to:180,type:'lowpass',at:.06,attack:.004,length:.10,level:.9});v.tone(118,{to:62,at:.06,length:.09,level:.36})
      // Trousers on a polished floor.
      v.tone(480,{to:860,over:.24,at:.11,type:'triangle',swell:.05,hold:.10,length:.16,level:.15,wobble:[38,90]});v.air(1700,{via:2500,to:1200,at:.10,q:3,swell:.10,length:.18,level:.5})
    },,.7],[8,1,swing(1,8,'kick'),,.5]],
  // An empty stomach in an empty kitchen, which has the acoustics of a cathedral.
  feast:[[1,.56,(v,{root})=>{
      for(const [step,share] of [[0,1],[7,.7],[12,.8],[19,.45],[24,.4]])v.tone(pitch(root+step+12),{type:'triangle',at:.02,attack:.09,hold:.62,length:.8,level:.13*share})
      rattle(v,{at:.10,hz:58,to:96,over:.26,vowel:'u',level:.62,rough:600});rattle(v,{at:.38,hz:104,to:66,over:.22,vowel:'o',level:.62,rough:700});rattle(v,{at:.64,hz:60,to:118,over:.16,vowel:'u',level:.5,rough:500,fade:.06})
    },,1.8],
    [2,.9,v=>{swing(2,8)(v);clack(v,.115,1480,.22);clack(v,.15,1720,.16)},,.6]],
  feast2:[[1,.7,v=>{clack(v,0,1500,.3);v.tone(330,{to:1250,over:.20,attack:.03,hold:.06,length:.10,level:.17});v.tone(1250,{to:420,over:.10,at:.22,attack:.02,length:.08,level:.17});v.air(500,{via:1700,to:900,q:1,swell:.16,length:.20,level:.4})},,.6],
    [20,.62,both(lid(0),v=>{slosh(v,0,1.5);v.tone(150,{to:52,length:.24,level:.34});plop(v,.26,210,.3)}),,.9],
    ...[4,7,12].map((step,i)=>[30+10*i,.56+.03*i,both(lid(step),v=>{v.air(500,{via:1300,to:420,q:1.1,swell:.05,length:.16,level:.45});clack(v,.02,1240+130*i,.12);plop(v,.06,280+50*i,.24);plop(v,.12,360-40*i,.2)}),,.7]),
    [56,.7,v=>{for(let i=0;i<4;i++){v.crumbs(7,{at:.02+i*.05,over:.03,low:3600,high:8200,q:3,length:.016,level:i%2?.5:.75,early:1})}},,.4],
    [62,.68,lid(9),,.7],
    // A sip, and no.
    [69,.8,v=>{for(let i=0;i<9;i++)v.air(900*1.13**i,{at:i*.016,q:3,attack:.004,length:.026,level:.34+.03*i});say(v,[[.18,215,205,.11,'m',.9],[.32,190,165,.16,'m',.9]])},,.7],
    [84,.55,both(lid(11,1.15),v=>{v.air(6200,{type:'highpass',at:.03,attack:.02,hold:.05,length:.40,level:.42});v.crumbs(12,{at:.03,over:.4,low:3000,high:7000,q:4,length:.02,level:.5,early:1.3})}),,.8],
    [93,.36,v=>{v.air(180,{via:520,to:260,type:'lowpass',swell:.20,length:.16,level:.9});v.tone(70,{to:140,over:.26,type:'triangle',swell:.18,length:.12,level:.34});plop(v,.12,230,.26);plop(v,.20,310,.26);clang(v,410,{at:.22,length:.4,level:.07})},,.7],
    [106,.8,v=>{for(const [i,at] of [0,.10,.20].entries())gulped(v,at,[230,195,160][i],[.6,.68,.8][i]);for(let i=0;i<13;i++)v.air(700*1.09**i,{at:i*.026,q:2.4,attack:.008,length:.034,level:.36})},,.7],
    [131,.52,v=>{clang(v,330,{at:.03,length:.9,level:.30});clang(v,331.6,{at:.17,length:.5,level:.12});clang(v,333,{at:.26,length:.4,level:.06})},,1.2],
    // Nothing moves. The kitchen clock.
    [136,1,v=>tock(v,0,980),,.4],[139,.62,v=>{rattle(v,{hz:52,to:84,over:.20,vowel:'u',level:.6,rough:600});rattle(v,{at:.21,hz:88,to:56,over:.14,vowel:'o',level:.5,rough:500,fade:.06})},,.8],[143,1,v=>tock(v,0,820),,.4],
    [146,.5,(v,{root})=>{
      const hot=v.crush(3.6,.30,120)
      rattle(v,{at:.02,hz:46,to:74,over:.10,vowel:'o',level:1});rattle(v,{at:.07,hz:82,to:44,over:.66,vowel:'a',level:2.6,rough:420,fade:.25,share:1.5});rattle(v,{at:.09,hz:54,to:34,over:.72,vowel:'o',level:2.6,rough:300,fade:.3,share:1.3})
      v.air(900,{to:260,at:.05,q:.6,attack:.03,hold:.10,length:.4,level:.42},hot);v.tone(96,{to:36,at:.07,over:.4,hold:.02,length:.5,level:.26})
      // The pot lid takes it, and the tune is home.
      clang(v,pitch(root+12),{at:.10,length:1.7,level:.17});for(const [step,share] of [[24,1],[31,.7],[36,.7],[40,.5]])v.ring(pitch(root+step),dish,{at:.10,attack:.004,length:1.2,level:.09*share})
      v.crumbs(18,{at:.16,over:.9,low:1200,high:5200,q:5,length:.03,level:.5,early:1.5})
    },,2.2],
    // Thanks for the meal, with a bow.
    [166,.8,(v,{root})=>{for(const [i,step] of [43,40,43,48].entries())v.fm(pitch(root+step),{ratio:2.76,index:1.3,fade:.08,at:[0,.11,.22,.40][i],attack:.002,length:i===3?.7:.22,level:.30})},,1.3]],
}

export const show={moves,shots,gone,scene,front,sounds,words,
  mark:v=>v.ring(1396,dish,{at:.018,attack:.001,length:.20,level:.075}),
  face:{frame:9,turn:.55,rise:.05,near:1.05},
  view:{
    feast:[[1,1,0],[11,1.08,.1],[30,1,0]],
    feast2:[[1,1.08,.05],[13,1,-.2],[20,1.06,.1],[30,1.18,0],[40,1.20,.24],[50,1.22,0],[62,1.22,.05],[71,1.30,-.20],[84,1.20,.05],[92,1.12,0],[102,1,-.15],[113,.94,-.05],[122,.92,0],
      [126,.96,.2],[133,1.08,.68],[146,1.24,.92],[147,1.22,-.10],[150,1.06,-.1],[157,.95,0],[170,.98,-.1],[192,1.04,-.3]]
  }}
