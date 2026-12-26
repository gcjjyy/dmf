// 피시키드 came out of an old computer, and everything he does looks like it:
// square waves, keycaps, a floppy disk, and a program that runs until it is done.
import {arc,blend,bow,burst,clamp,fade,fill,fonts,glow,noise,out,pale,picture,pixels,polygon,ripple,rush,shard,smooth,tau,typeset,wind} from '../arena-brushes.js'
import {combatPose} from '../contact.js'
import {physique} from '../physique.js'
import {reaction} from '../reactions.js'
import {roster} from '../roster.js'
import {cues} from '../sound-effects.js'
import {done,files} from './01-pishikid.js'

const {abs,cos,floor,ceil,hypot,min,max,sin,sqrt,PI}=Math
const lime='#c9f553', leaf='#86bd37', moss='#4f7f2c', amber='#ffbc46', alarm='#ff6a3c', screen='#0b1a12', light='#fbffe0'
const once=make=>{let image;return ()=>image||=make()}
// The same for letters. There is nothing until the page has them, or they would stay
// in whatever it has instead.
const lettered=make=>{
  let image,waits
  return ()=>{
    if(!image&&waits===undefined){waits=typeset([says])||null;waits?.then(()=>{waits=null})}
    return image||=waits?null:make()
  }
}

// A keycap seen a little from above, its middle at x, y. `down` from 0 to 1.
function keycap(d,x,y,w,h,label,{down=0,alpha=1,turn=0,lit=0,size=h*.46}={}){
  const {c}=d,deepness=h*.24*(1-down*.7),r=(px,py,pw,ph,color)=>{c.fillStyle=color;c.beginPath();c.roundRect(px-pw/2,py-ph/2,pw,ph,h*.14);c.fill()}
  if(alpha<=0)return
  c.save();c.translate(x,y);c.rotate(turn);c.globalAlpha=alpha
  r(0,-deepness*.5,w*1.06,h*1.04+deepness,'#1a1030')
  r(0,-deepness*.5,w,h+deepness,'#8d8a7a')
  r(0,deepness*.5-h*.02,w*.97,h*.98,blend('#f4efd9',lime,lit*.8))
  r(0,deepness*.5+h*.03,w*.82,h*.74,blend('#fffdf0',lime,lit*.55))
  c.restore()
  d.text(label,x,y+deepness*.5+h*.02,size,{color:'#2a2436',edge:null,alpha,turn})
}
// The bar that he draws along behind him, what is loaded and how much of it.
function loaded(d,label,share,alpha,color=lime){
  const {c}=d,[x,y,w,h,n]=[-1.32,1.72,.94,.15,8],step=(w-.04)/n
  if(alpha<=0)return
  c.globalAlpha=alpha
  c.fillStyle='#1a1030';c.fillRect(x-.02,y-h/2-.02,w+.04,h+.04)
  c.fillStyle=color;c.fillRect(x-.006,y-h/2-.006,w+.012,h+.012)
  c.fillStyle=screen;c.fillRect(x+.008,y-h/2+.008,w-.016,h-.016)
  c.fillStyle=color
  for(let i=0;i<floor(share*n+.01);i++)c.fillRect(x+.02+i*step,y-h/2+.02,step-.014,h-.04)
  d.text(label,x+w/2,y+.20,.18,{font:'mono',color,edge:'#10200f',width:20,alpha})
}

const moves={
  beep(d){
    const {c,t,behind,at,color}=d
    const [x,y]=at('rightHand')
    if(behind){
      // The speaker is charged between the palms: rings of squares run inwards.
      const k=fade(t,2,10,16)
      if(!k)return
      c.globalAlpha=k;glow(c,x,y,.5,lime+'88')
      for(let i=0;i<3;i++){
        const u=((t*.07+i/3)%1),r=.42*(1-u)
        c.globalAlpha=k*u
        c.fillStyle=i%2?amber:lime
        for(const [sx,sy] of [[1,0],[-1,0],[0,1],[0,-1]])c.fillRect(x+sx*r-.025,y+sy*r-.025,.05,.05)
      }
      return
    }
    burst(c,lime,x+.18,y,(t-14)/9,{count:7,size:.34+.08*d.force,from:-.9,to:.9,width:.03})
    c.globalAlpha=fade(t,13,15,22)
    for(const r of [.16,.24])arc(c,r<.2?pale:color,x+.10,y,r,r,.03,-.8,.8)
  },
  boot(d){step(d,'640K OK',1/3)},
  boot2(d){step(d,'HIMEM.SYS',2/3)},
  boot3(d){
    step(d,'RUN!',1)
    const {c,t,behind}=d
    if(!behind)burst(c,lime,d.edge(0),d.high(0)+.15,(t-11)/14,{count:9,size:.7,from:.4,to:2.6,width:.034})
  },
  reset(d){
    const {c,t,behind,k,edge,high}=d
    if(behind){
      rush(c,d.color,fade(t,4,9,14))
      loaded(d,'RESET',.67*(1-clamp((t-11)/9)),fade(t,0,3,30),alarm)
      return
    }
    // The button nobody dares to press, and all that was loaded is gone again.
    const u=(t-12)/12
    if(u<0||u>=1)return
    const x=edge(0),y=high(0),r=.17*(1+.5*out(u))
    c.globalAlpha=1-u
    arc(c,'#1a1030',x-.02,y,r*.42,r*1.12,.075);arc(c,alarm,x-.02,y,r*.36,r,.05);arc(c,light,x+.03,y,r*.62,r*1.55,.022)
    bow(c,d.color,x+.05,y,.36,.13,k(0))
  },
  reboot(d){
    const {c,t,behind,k,color,at,floor}=d
    const [fx,fy]=at('rightFoot')
    if(behind){
      // The kick writes its own way into the air.
      const up=fade(t,5,8,24)
      if(up){
        c.globalAlpha=up*.7;glow(c,.25,fy*.6,.8,color+'88',1.1)
        fill(c,color,()=>{for(let i=0;i<7;i++)shard(c,-.05+i*.11,fy-.25-noise(i)*.5,-PI/2,.5+.7*noise(i*3),.018)})
      }
      ripple(c,color,.1,(t-6)/16,{size:.8})
      return
    }
    // Three keys at once start the machine again.
    ;['Ctrl','Alt','Del'].forEach((label,i)=>{
      const from=5+i*3,u=(t-from)/(23-from)
      if(u<0||u>1)return
      const x=.52-i*.40-.10*u,y=floor+.35+(1.1+i*.12)*out(u*1.4)+.5*u
      keycap(d,x,y,.42,.30,label,{alpha:min(1,(1-u)*3),turn:(i-1)*.25+.6*u*(i-1),lit:max(0,1-u*4)})
    })
    bow(c,color,fx+.08,fy-.05,.30,.16,k(0)||k(1),.30)
  },
  floppy(d){
    const {c,t,behind,k,color}=d
    // Hung in the air the frames repeat, the disk turns on.
    const on=t<8?clamp((t-5)/3):t<22?1:clamp(1-(t-22)/8)
    if(!on)return
    const a=-(d.tick*.55),y=.84
    if(behind){
      c.globalAlpha=on
      // The disk itself, lying flat in the air: a square that turns.
      const s=.86,corner=(i,r=1)=>{const p=a+i*tau/4+.785;return [cos(p)*s*r,y+sin(p)*s*r*.26]}
      const face=(r,color)=>fill(c,color,()=>{c.beginPath();for(let i=0;i<4;i++)c.lineTo(...corner(i,r));c.closePath();c.fill()})
      c.globalAlpha=on*.95;face(1.07,'#1a1030');face(1,'#4a63a8');face(.62,'#6f88cc')
      arc(c,'#c9d3e6',0,y,.24,.062,.05);fill(c,'#eef3ff',()=>{polygon(c,10,0,y,.10,.026);c.fill()})
      const [mx,my]=corner(0,.8),[nx,ny]=corner(1,.8)
      fill(c,'#cfd6e4',()=>{c.beginPath();c.moveTo(mx,my);c.lineTo(nx,ny);c.lineTo(nx*.66,y+(ny-y)*.66);c.lineTo(mx*.66,y+(my-y)*.66);c.fill()})
      return
    }
    // The wind of the leg, a ring in front of him.
    c.globalAlpha=on*.8
    arc(c,color,0,y,.98,.25,.05,PI*1.02,PI*1.98);arc(c,pale,0,y,1.0,.26,.018,PI*1.1,PI*1.8)
    if(k(0)){const x=d.edge(0);bow(c,color,x,d.high(0),.24,.12,k(0));wind(c,pale,x,d.high(0),.2,.3,d.tick,k(0))}
  },
  enter(d){
    const {c,t,behind,at}=d
    if(behind)return
    const [x,y]=at('rightHand')
    const k=fade(t,9,15,34),hit=clamp((t-18)/3)
    if(!k)return
    // The key is as large as he can carry and goes down with his fist.
    keycap(d,x+.06,y-.02-.16*hit,.58,.42,'Enter',{down:hit,alpha:min(1,k*1.6),turn:-.08-.12*hit,lit:hit,size:.17})
    if(t>=19){
      burst(c,lime,x+.10,y-.34,(t-19)/13,{count:9,size:.55,from:PI*1.05,to:PI*1.95,width:.03})
      ripple(c,lime,x+.08,(t-19)/16,{size:.6})
    }
  },
  finish(d){
    const {c,t,behind,k,edge,high,color}=d
    if(behind){rush(c,color,fade(t,3,8,20));rush(c,lime,fade(t,5,10,22),31);return}
    bow(c,color,edge(0)+.06,high(0),.40,.16,k(0));wind(c,pale,edge(0),high(0),.3,.6,5,k(0))
  },
  finish2(d){
    const {c,t,behind,at,foe,f,calm}=d,x=(foe.x-f.x)*f.face
    if(behind){
      const load=fade(t,done-16,done-5,done+1)
      if(load){
        const [hx,hy]=at('rightHand')
        c.globalAlpha=load;glow(c,hx,hy,.55,lime+'aa')
        fill(c,lime,()=>{for(let i=0;i<10;i++){const a=i*tau/10+noise(i),r=.75*(1-((t*.05+noise(i*3))%1));shard(c,hx+cos(a)*r,hy+sin(a)*r,a+PI,.16,.02)}})
      }
      return
    }
    // The last one goes in, and he falls to pieces that find together again.
    const since=t-done,crumbles=clamp((since-3)/26)
    if(crumbles<1)sprite(d,progress(t),{gone:crumbles,open:t>=97&&since<0&&(calm||floor(d.tick/8)%2>0)})
    disk(d,x)
    files.forEach(({at,y,power,share,damage},i)=>{
      const u=(t-at)/(power?12:8)
      if(u<0||u>=1)return
      const near=x-.16
      if(damage){
        // Flat, from above, on what does not go on.
        d.text('탁',near+.10,y+.36+.10*out(u),.34,{color:light,edge:'#1a1030',alpha:min(1,(1-u)*1.6),turn:i%2?.16:-.16})
        burst(c,light,near,y+.06,u,{count:7,size:.34,width:.03,from:.3,to:2.8,seed:i})
        return
      }
      bow(c,lime,near+.05,y,.20+.06*(power||0),.10,1-u)
      burst(c,light,near,y,u,{count:8,size:.40+.16*(power||0),width:.03,seed:i})
    })
    if(since<0)return
    const u=since/20,y=1.36
    if(u>=1)return
    c.globalAlpha=1-u
    for(const [r,color] of [[1.25,lime],[.95,pale],[.7,leaf]]){const s=r*out(u*1.6);c.strokeStyle=color;c.lineWidth=.07*(1-u);c.strokeRect(x-s/2,y-s/2,s,s)}
    burst(c,pale,x,y,u,{count:14,size:1.3,width:.05,seed:3})
  },
}
// A step of the rush: the bar fills up and says what has been loaded.
function step(d,label,share){
  const {c,t,behind,k,edge,high,color,skill}=d,[from,to]=skill.travel[0]||[1,9]
  const on=fade(t,from-1,from+4,to+16),x=edge(0),y=high(0)
  if(behind){
    rush(c,color,fade(t,from-1,from+3,to+4))
    loaded(d,label,share*(k(0)?1:.8),on)
    return
  }
  if(!k(0))return
  bow(c,color,x+.02,y,.17+.05*skill.hits[0].power,.09,k(0))
  c.globalAlpha=k(0)
  // Square sparks, like everything that comes out of a machine.
  for(let i=0;i<6;i++){const a=-1.1+i*.44,r=.10+.05*(t-skill.hits[0].at),s=.04+.02*noise(i);c.fillStyle=i%2?lime:pale;c.fillRect(x+cos(a)*r,y+sin(a)*r*1.4,s,s)}
}

const shots={
  // A tone as this machine plays it: a square wave with a speaker in front.
  beep({c,age,behind,on,color,calm,force}){
    const beat=calm?0:floor(age/4)%2
    if(behind){
      c.globalAlpha=.8;glow(c,0,0,.42,lime+'99')
      // The wave it leaves behind goes up and down in steps.
      const long=min(1.05,.25+age*.05),step=[.19,.13,.09][force]
      c.lineWidth=.045;c.strokeStyle=color;c.lineJoin='miter'
      for(const [w,shade,a] of [[.085,'#1a1030',.55],[.042,lime,.95]]){
        c.beginPath();c.moveTo(-.12,beat?.09:-.09)
        for(let i=0,x=-.12,up=beat;x>-long;i++){x-=step;c.lineTo(x,up?.09:-.09);up=!up;c.lineTo(x,up?.09:-.09)}
        c.lineWidth=w;c.strokeStyle=shade;c.globalAlpha=a*(on?1:.4);c.stroke()
      }
      return
    }
    c.globalAlpha=1
    const s=.32+.05*force
    pixels(c,'#1a1030',0,0,s/7,[' #####  ','######## ','#########','#########','#########','######## ',' #####  '])
    pixels(c,lime,0,0,s/8.6,['  ###  ',' ##### ','#######','#######','#######',' ##### ','  ###  '])
    pixels(c,'#fbffe0',-.012,.012,s/9.6,['       ','  ##   ',' ####  ',' ####  ','  ##   ','       ','       '])
    // Rings of sound in front of it.
    c.globalAlpha=.85
    for(let i=0;i<2;i++){const r=.24+.09*i+(calm?0:.02*(age%4));c.strokeStyle=i?color:pale;c.lineWidth=.026;c.beginPath();c.moveTo(r*.72,r*.62);c.lineTo(r,r*.30);c.lineTo(r,-r*.30);c.lineTo(r*.72,-r*.62);c.stroke()}
  },
}
// Whoever stops it has the squares of it on him. What meets nobody runs flat.
const gone={
  beep({c,t,behind,broken,eaten,force,color,text}){
    const u=(t+1)/20
    if(behind||eaten||u>=1)return
    c.fillStyle=c.strokeStyle=color
    if(!broken){c.globalAlpha=1-u;c.lineWidth=.042*(1-u);c.beginPath();c.moveTo(-.9*(1-u*.4),0);c.lineTo(.2,0);c.stroke();return}
    for(let i=0;i<12;i++){
      const a=PI+(i-5.5)*.30+noise(i)*.2,r=.16+(.42+.10*force)*out(u)*(.6+.4*noise(i*3)),s=.075*(1-u)*(.7+.6*noise(i*5))
      // Along the grid, like everything on a screen.
      const x=Math.round(r*cos(a)/.05)*.05,y=Math.round((r*sin(a)-.5*u*u)/.05)*.05
      c.globalAlpha=min(1,(1-u)*2);c.fillStyle=i%3?color:light;c.fillRect(x-s/2,y-s/2,s,s)
    }
    text('삑',-.22,.44+.14*out(u),.24+.05*force,{color:light,edge:'#1a1030',alpha:min(1,(1-u)*2),turn:-.12})
  },
}

// ------------------------------------------------------ the place of FINISH.EXE
// He takes his opponent to where he comes from: they stand on the keys of an old
// computer, in front of its screen. What is installed there is the opponent. He turns
// into squares from his feet up, as far as the bar has come.

// How much of the program is there at a frame of the second part, `late` frames
// behind the blows.
const steps=[{at:0,share:.10},...files]
function progress(frame,late=0){
  if(frame>=done)return 1
  let share=0
  for(const step of steps)share+=(step.share-share)*out((frame-step.at-late)/6)
  return share
}
// The bones of somebody as he is drawn right now: where each begins, where it leads,
// how thick it is and how near to us, the farthest first.
const joint=(a,b,pole,u,v)=>{
  const n=b.map((q,i)=>q-a[i]),long=hypot(...n)||1,l=min(u+v,long),k=(u*u-v*v+l*l)/(2*l)
  const r=pole.map((q,i)=>q-a[i]),dot=r.reduce((sum,q,i)=>sum+q*n[i]/long,0),side=r.map((q,i)=>q-n[i]/long*dot),w=hypot(...side)||1,h=sqrt(max(0,u*u-k*k))
  return a.map((q,i)=>q+n[i]/long*k+side[i]/w*h)
}
function bones(f,rival){
  const q=physique(f.id),p=reaction(f,rival)||combatPose(f,rival),[rx,ry,rz]=p.body,[hx,hy,hz]=p.hip,list=[]
  const chest=(y,z)=>{const a=y*cos(rx)-z*sin(rx),b=y*sin(rx)+z*cos(rx);return [hx-a*sin(rz)*cos(ry)+b*sin(ry),hy+a*cos(rz),hz+b*cos(ry)+a*sin(rz)*sin(ry)]}
  const add=(near,r,a,b)=>list.push({near,r,x:a[0],y:a[1],u:b[0]-a[0],v:b[1]-a[1]})
  add(0,.17*q.waist,[hx,hy+.02],chest(.24*q.spine,0));add(0,.18*max(q.chest,q.depth),chest(.24*q.spine,0),chest(.48*q.spine,0))
  for(const [side,s] of [['left',-1],['right',1]]){
    const shoulder=chest(.56*q.spine,.245*s*q.chest),socket=[hx+.11*s*q.waist*sin(p.hipYaw),hy,hz+.11*s*q.waist*cos(p.hipYaw)],hand=p[side+'Hand'],foot=p[side+'Foot']
    const elbow=joint(shoulder,hand,p[side+'Elbow'],.325*q.arm,.295*q.arm),knee=joint(socket,foot,p[side+'Knee'],.46*q.leg,.455*q.leg),tip=p[side+'Toe'][2]
    add(s*2,.09*q.biceps,shoulder,elbow);add(s*2,.09*q.biceps,elbow,hand);add(s,.11*q.thigh,socket,knee);add(s,.085*q.thigh,knee,foot)
    add(s,.065*q.foot,[foot[0]-.05,foot[1]-.03],[foot[0]+.20*cos(tip),foot[1]-.03+.20*sin(tip)])
  }
  const [nx,ny]=chest(.66*q.spine,0),turn=p.head[2],eye=k=>[nx-.18*sin(turn)+k*q.head*cos(turn),ny+.18*cos(turn)+k*q.head*sin(turn)]
  add(3,.18*q.head,[nx-.14*sin(turn),ny+.14*cos(turn)],[nx-.20*sin(turn),ny+.20*cos(turn)])
  return {list:list.sort((a,b)=>a.near-b.near),eyes:[eye(.12),eye(.01)]}
}
// The squares themselves, over the figure. `gone` is the share of them that has fallen
// off again, `open` lights the one that is missing at 99 %.
const small=.052, across=43, tones=['#e6ff96',lime,leaf,moss,'#2f5426']
function sprite({c,f,foe},share,{gone=0,open=false}={}){
  const {list,eyes}=bones(foe,f),side=foe.face*f.face,far=(foe.x-f.x)*f.face,up=(foe.lift||0)-(f.lift||0)
  let low=9,high=-9
  for(const {y,v,r} of list){low=min(low,y-r,y+v-r);high=max(high,y+r,y+v+r)}
  // Which of the tones a square has, bone by bone from the farthest to the nearest and
  // lit from the front and above.
  const first=ceil(low/small),rows=ceil((min(high,low+(high-low)*share)-first*small)/small),map=new Int8Array(across*max(0,rows)).fill(-1)
  const cover=({x,y,u,v},r,shade)=>{
    const long=u*u+v*v||1
    for(let j=max(first,ceil((min(y,y+v)-r)/small));j<first+rows&&j*small<max(y,y+v)+r;j++)for(let i=max(-21,ceil((min(x,x+u)-r)/small));i<=21&&i*small<max(x,x+u)+r;i++){
      const k=clamp(((i*small-x)*u+(j*small-y)*v)/long),dx=i*small-x-u*k,dy=j*small-y-v*k
      if(dx*dx+dy*dy<r*r)map[(j-first)*across+i+21]=shade?clamp(floor(shade-(dx*.6+dy*.94)/r+.5*(noise(i*7+j*3)-.5)),0,4):-1
    }
  }
  for(const bone of list)cover(bone,bone.r,bone.near>1?1.5:bone.near<0?3.1:2.2)
  // The arm and the leg he strikes with on our side stay in front.
  for(const {near,x,y,u,v,r} of bones(f,foe).list)if(near===1||near===2)cover({x:(x-far)*side,y:y-up,u:u*side,v},r*.9,0)
  const box=(i,j,n,m=small)=>c.fillRect(i*small-small/2,j*small-small/2,n*small,m),dot=(i,j)=>c.fillRect(i*small-small*.42,j*small-small*.42,small*.84,small*.84)
  const cells=tones.map(()=>[])
  let last=null
  c.save();c.translate(far,up);c.scale(side,1)
  c.globalAlpha=.88;c.fillStyle=screen
  for(let j=first;j<first+rows;j++)for(let i=-21,from=null;i<=22;i++){
    const shade=i>21||noise(i*13+j*29)<gone?-1:map[(j-first)*across+i+21]
    if(shade>=0){cells[shade].push(i,j);from??=i}
    else if(from!==null){box(from,j,i-from);last=[j,from,i];from=null}
  }
  c.globalAlpha=1
  if(last){
    // The one that is missing is the last one, on top of his head.
    const [top,from,to]=last,hole=share>=.985&&share<1?floor((from+to)/2):null
    cells.forEach((list,k)=>{c.fillStyle=tones[k];for(let n=0;n<list.length;n+=2)if(list[n+1]!==top||list[n]!==hole)dot(list[n],list[n+1])})
    if(share>.93&&!gone){c.fillStyle=screen;for(const [x,y] of eyes)box(Math.round(x/small),Math.round(y/small),1)}
    // Where the next ones go.
    if(share<.985){c.fillStyle=light;box(from,top,to-from,small*.5)}
    if(hole!==null&&open){c.fillStyle=amber;dot(hole,top)}
  }
  c.restore()
}
// The second disk, out of his back pocket and into the slot.
function disk(d,x){
  const {c,t,at}=d,on=fade(t,39,42,69)
  if(!on)return
  const [hx,hy]=at('rightHand'),inside=smooth((t-55)/3),deep=smooth((t-60)/7),s=.46,near=x-.20
  c.save()
  if(inside){c.beginPath();c.rect(near-1.2,hy-.6,1.2+.02,1.2);c.clip()}
  c.translate(hx+.16*inside+.02+.36*deep,hy+.10*(1-inside));c.rotate(-.18*(1-inside));c.globalAlpha=on
  const box=(px,py,w,h,color)=>{c.fillStyle=color;c.fillRect(px-w/2,py-h/2,w,h)}
  box(0,0,s*1.10,s*1.10,'#1a1030');box(0,0,s,s,'#4a63a8');box(0,-s*.24,s*.72,s*.44,light);box(0,s*.33,s*.50,s*.30,'#cfd6e4');box(s*.10,s*.33,s*.12,s*.22,'#3a4660')
  c.fillStyle=amber;c.fillRect(-s*.36,-s*.12,s*.72,s*.05)
  c.restore()
  if(t<56)d.text('2',hx+.02,hy+.10-s*.27,.20,{font:'en',color:'#2a2436',edge:null,alpha:on,turn:.18})
  const u=(t-57)/14
  if(u>=0&&u<1)d.text('철컥',near-.10,hy+.50+.10*out(u),.34,{color:amber,edge:'#1a1030',alpha:min(1,(1-u)*2),turn:-.10})
}

// Rows of keys: how far behind the two and how high, and what is written on them. A
// key is 1.25 m wide, some are more than that.
const wideKey=1.25
const board=[
  {z:3.7,h:.34,keys:['`','1','2','3','4','5','6','7','8','9','0','-','=',['←',2]]},
  {z:1.85,h:.17,keys:[['Tab',1.75],'Qㅂ','Wㅈ','Eㄷ','Rㄱ','Tㅅ','Yㅛ','Uㅕ','Iㅑ','Oㅐ','Pㅔ','[',']',['\\',1.5]]},
  {z:0,h:0,keys:[['Caps',2],'Aㅁ','Sㄴ','Dㅇ','Fㄹ','Gㅎ','Hㅗ','Jㅓ','Kㅏ','Lㅣ',';','\'',['Enter',2.25]]},
  {z:-1.85,h:-.17,keys:[['Shift',2.5],'Zㅋ','Xㅌ','Cㅊ','Vㅍ','Bㅠ','Nㅜ','Mㅡ',',','.','/',['Shift',2.75]]},
  {z:-3.7,h:-.34,keys:[['Ctrl',1.5],['Alt',1.5],['',7],['한/영',1.5],['Ctrl',1.5]]},
].map(({keys,...row})=>{let x=-8.125;return {...row,keys:keys.map(key=>{const [label,wide=1]=[key].flat(),from=x;x+=wide*wideKey;return {label,from,to:x}})}})
// All that is written on the keys, in one picture: as words of their own they would
// crowd out everybody else's.
const legends=[...new Set(board.flatMap(row=>row.keys.map(key=>key.label)))].filter(Boolean),plate=[132,64,8]
const printed=lettered(()=>picture(plate[0]*plate[2],plate[1]*ceil(legends.length/plate[2]),c=>{
  c.fillStyle='#23291c';c.textBaseline='middle';c.textAlign='center'
  legends.forEach((label,i)=>{
    const x=(i%plate[2]+.5)*plate[0],y=(floor(i/plate[2])+.55)*plate[1],pair=label.length===2,write=(sign,at,face,size)=>{c.font=fonts[face].replace('100px',size+'px');c.fillText(sign,x+at,y)}
    if(pair){write(label[0],-22,'en',50);write(label[1],32,'ko',32)}else write(label,0,label>'z'?'ko':'en',label.length>1?34:50)
  })
}))
const typed=[...'FINISH.EXE'],typing=i=>2+i*2.7
function keyboard(d,F,shine){
  const {c,unit,mid,t,f,foe,width}=d,far=3.4*540/unit
  const P=(x,z,h)=>{const k=far/(far+z);return [(x-mid)*unit*k,187+(267-h*unit)*k]}
  const face=(color,...points)=>{c.fillStyle=color;c.beginPath();for(const [x,y] of points)c.lineTo(x,y);c.fill()}
  c.fillStyle='#0c100d';c.fillRect(-width/2-24,P(0,4.8,.30)[1],width+48,400)
  const struck=max(...steps.map(({at})=>F?fade(F,at-1,at+.5,at+9):0),F?fade(F,done-1,done+.5,done+14):0)
  for(const {z,h,keys} of board){
    const k=far/(far+z),dim=clamp(.62+.10*z)
    if(P(0,z+.9,h)[1]>545)break
    for(const {label,from,to} of keys){
      const x=(from+to)/2
      if(abs((x-mid)*unit*k)>width/2+(to-from)*unit*k/2+20)continue
      // It goes down under whoever stands on it, and for every letter that is typed.
      const under=who=>z||who.lift>.25?0:1-clamp((abs(x-who.x)-(to-from)/2-.06)/.30)
      const press=max(under(f),under(foe)),hit=typed.reduce((most,sign,i)=>sign===label[0]?max(most,fade(t,typing(i)-1.5,typing(i),typing(i)+9)):most,label==='Enter'&&F?fade(F,0,1,10):0)
      const wave=F>=done?sin(PI*clamp((F-done-1-abs(x-foe.x)*1.1-abs(z)*.8)/13)):0
      const y=h+.09*(1-max(press,hit))+.42*wave*(1-press),lit=max(hit,struck*under(foe))
      const [a0,a1,b0,b1]=[from+.05,to-.05,from+.14,to-.14],[p0,p1,p2,p3]=[P(a0,z+.86,h-.30),P(a1,z+.86,h-.30),P(a1,z-.86,h-.30),P(a0,z-.86,h-.30)]
      const [q0,q1,q2,q3]=[P(b0,z+.76,y),P(b1,z+.76,y),P(b1,z-.68,y),P(b0,z-.68,y)]
      const tone=(a,b)=>blend(blend('#0d120f',a,dim),b,lit)
      face(tone('#4a4436','#4a5a2c'),p0,q0,q1,p1,p2,p3)
      face(tone('#7d7259','#8a9a48'),q3,q2,p2,p3)
      face(tone(blend('#b3a888','#cfe09a',shine),lime),q0,q1,q2,q3)
      const [r0,r1,r2,r3]=[P(b0+.09,z+.66,y),P(b1-.09,z+.66,y),P(b1-.09,z-.50,y),P(b0+.09,z-.50,y)]
      face(tone(blend('#c8bd9c','#e2f0b0',shine),light),r0,r1,r2,r3)
      if(!label||!printed())continue
      const n=legends.indexOf(label),[w,high,columns]=plate,[lx,ly]=P(x,z+.02,y),size=.0098*unit*k
      c.globalAlpha=.85;c.drawImage(printed(),n%columns*w,floor(n/columns)*high,w,high,lx-w*size*.5,ly-high*size*.31,w*size,high*size*.62);c.globalAlpha=1
    }
  }
}

const says='C:\\>FINISH.EXE접근 거부대상 없음설치 중남은 시간초분년→2번 디스켓을 넣으십시오읽는 중응답 없음기다린다때린다실행 완료TURBO×OK640K'+files.map(file=>file.name||'').join('')+roster.map(({name})=>name).join('')+board.flatMap(row=>row.keys.map(key=>key.label)).join('')
// Where things are on the screen. An upright window has less room at the sides and
// more above their heads.
const layout=w=>{
  const slim=w<620,sw=slim?w*.92:min(w*.86,860),bw=slim?sw*.86:min(sw*.76,620)
  return {slim,sw,bw,bottom:slim?334:302,by:slim?142:112,bh:slim?22:30,n:slim?20:25}
}
// A picture tube: dark lines, dark corners, light on the glass.
const tube=once(()=>picture(480,300,c=>{
  c.fillStyle='#0006';for(let y=0;y<300;y+=3)c.fillRect(0,y,480,1.2)
  const g=c.createRadialGradient(240,150,120,240,150,290);g.addColorStop(0,'#0000');g.addColorStop(1,'#000c');c.fillStyle=g;c.fillRect(0,0,480,300)
  c.globalAlpha=.07;c.fillStyle='#e8ffd8';c.beginPath();c.moveTo(40,0);c.lineTo(190,0);c.lineTo(70,300);c.lineTo(-80,300);c.fill()
}))
// Figures one by one out of one picture, or every number would be a picture of its own.
const figures='0123456789%',cell=[112,132]
const counted=lettered(()=>picture(cell[0]*figures.length,cell[1]*2,c=>{
  c.font=fonts.en;c.textBaseline='middle';c.textAlign='center';c.lineJoin='round';c.strokeStyle='#07130c';c.lineWidth=14
  for(const [row,color] of [light,amber].entries())[...figures].forEach((sign,i)=>{const at=[(i+.5)*cell[0]-3,(row+.53)*cell[1]];c.strokeText(sign,...at);c.fillStyle=color;c.fillText(sign,...at)})
}))
function number({c},n,x,y,size,{alpha=1,warns=false}={}){
  if(alpha<=0||!counted())return
  const signs=[...n+'%'],wide=sign=>(sign==='%'?.80:sign==='1'?.44:.56)*size,k=size/100
  let at=x-signs.reduce((sum,sign)=>sum+wide(sign),0)/2
  c.globalAlpha=alpha
  for(const sign of signs){c.drawImage(counted(),figures.indexOf(sign)*cell[0],warns?cell[1]:0,...cell,at+wide(sign)/2-cell[0]*k/2,y-cell[1]*k/2,cell[0]*k,cell[1]*k);at+=wide(sign)}
  c.globalAlpha=1
}
// A window with one line in it and what there is to choose from.
function ask(d,k,x,y,w,h,line,choices,pick,size){
  const {c}=d
  if(k<=0)return
  c.save();c.translate(x,y);c.scale(1,max(.04,out(k)))
  c.fillStyle='#000000';c.globalAlpha=.6;c.fillRect(-w/2+8,-h/2+9,w,h);c.globalAlpha=1
  c.fillStyle='#1d1705';c.fillRect(-w/2,-h/2,w,h)
  c.strokeStyle=amber;c.lineWidth=2;c.strokeRect(-w/2+5,-h/2+5,w-10,h-10);c.strokeRect(-w/2+10,-h/2+10,w-20,h-20)
  d.text(line,0,choices.length?-h*.15:0,size,{color:amber,edge:null,room:w-36})
  const wide=min(150,(w-50)/2)
  choices.forEach((choice,i)=>{
    const px=(i-(choices.length-1)/2)*(wide+12),py=h*.23,on=i===pick
    if(on){c.fillStyle=amber;c.fillRect(px-wide/2,py-size*.62,wide,size*1.24)}
    d.text(choice,px,py,size*.86,{color:on?'#1d1705':amber,edge:null,room:wide-12})
  })
  c.restore();c.globalAlpha=1
}
function scene(d){
  const {c,width:w,t,calm,part,f,foe,mid,unit}=d,{slim,sw,bw,bottom,by,bh,n}=layout(w),half=w/2+24,s=f.face
  const F=part==='finish2'?d.frame:0,share=F?progress(F,8):0,over=F>=done,hangs=F>=100&&!over,fast=F>=62
  // The room is dark, but for what the screen gives.
  c.fillStyle='#090b10';c.fillRect(-half,-100,half*2,660)
  glow(c,0,200,w*.80,'#5d9a3f66',330)
  c.save();c.translate(clamp(-mid*unit*.10,-26,26),0)
  const box=(x,y,wide,high,r,color)=>{c.fillStyle=color;c.beginPath();c.roundRect(x-wide/2,y,wide,high,r);c.fill()}
  box(0,-90,sw+76,bottom+128,34,'#2b2a22');box(0,-90,sw+68,bottom+120,32,'#96937b');box(0,-90,sw+56,bottom+112,30,'#a9a68d');box(0,-90,sw+20,bottom+100,28,'#4b4a3d')
  // The button that makes it faster, with its lamp.
  const lamp=[sw/2-(slim?26:44),bottom+20]
  d.text('TURBO',lamp[0]-(slim?36:48),lamp[1]+1,slim?11:14,{font:'en',color:'#3a392e',edge:null})
  box(lamp[0],lamp[1]-5,18,10,3,'#2b2a22');box(lamp[0],lamp[1]-3.5,14,7,2,fast?'#ff5a2c':'#5a2a1c');if(fast)glow(c,...lamp,26,'#ff5a2caa')
  c.beginPath();c.roundRect(-sw/2,-90,sw,bottom+90,20);c.clip()
  c.fillStyle='#07130c';c.fillRect(-sw/2,-90,sw,bottom+90)
  c.globalAlpha=.75+.25*share;glow(c,0,190,sw*.68,'#2f6b2a99',220);c.globalAlpha=1
  // Every blow goes through the picture, a slap on the case most of all.
  const jolt=calm?0:files.reduce((sum,{at,damage,power})=>sum+(F>=at?(damage?15:power?9:5)*(1-clamp((F-at)/7))*cos((F-at)*2.1):0),0)
  c.translate(jolt*s,0)
  if(!F)prompt(d,slim,bw)
  else program(d,{F,share,over,hangs,fast})
  c.translate(-jolt*s,0)
  c.drawImage(tube(),-sw/2,0,sw,bottom)
  if(!calm){c.globalAlpha=.08;c.fillStyle='#d8ffb0';c.fillRect(-sw/2,(t*(fast?5.4:2.7))%(bottom+90)-60,sw,42);c.globalAlpha=1}
  if(abs(jolt)>4){c.globalAlpha=.5;c.fillStyle='#07130c';for(let i=0;i<3;i++)c.fillRect(-sw/2,110+noise(i+floor(F))*180,sw,3+5*noise(i*3));c.globalAlpha=1}
  c.restore();c.globalAlpha=1
  keyboard(d,F,.35*share+(over?.5*(1-clamp((F-done)/40)):0))
}
// The line he types, and what the machine says to it when nobody is there or somebody
// does not let him in.
function command(d,signs,slim,bw,answer){
  const {c,t,calm}=d,size=slim?22:46,y=slim?170:150
  let x=-bw/2
  for(const sign of ['C',':','\\','>',...signs]){
    const wide=(sign>'\u3000'?.92:.602)*size
    d.text(sign,x+wide/2,y-(answer?size:0),size,{font:'mono',color:lime,edge:null});x+=wide
  }
  if(answer)d.text(answer,-bw/2,y+size*.12,size,{color:amber,edge:null,align:-1})
  else if(calm||floor(t/6)%2===0){c.fillStyle=lime;c.fillRect(x+2,y-size*.42,size*.52,size*.86)}
}
function prompt(d,slim,bw){
  const {t,f,frame,part}=d
  command(d,typed.filter((_,i)=>t>=typing(i)),slim,bw,f.touch&&!f.clean?'접근 거부':part==='finish'&&frame>22?'대상 없음':'')
}
// Whoever lies on a keyboard writes.
function asleep(d,slim,bw){
  const {foe}=d,lying=foe.move==='down'||foe.move==='ko',n=lying?floor(foe.frame/2.4):foe.move==='rise'?12:0
  const key=board[2].keys.find(({from,to})=>foe.x>=from&&foe.x<to)
  command(d,Array(min(slim?9:11,n)).fill(key.label[1]),slim,bw)
}
function program(d,{F,share,over,hangs,fast}){
  const {c,width:w,f,foe,calm,tick}=d,{slim,sw,bw,by,bh,n}=layout(w),s=f.face,x=-bw/2
  if(F>=done+33)return asleep(d,slim,bw)
  const now=files.filter(file=>file.name&&F>=file.at-9).at(-1),blink=calm||floor(tick/8)%2>0
  // The blows are counted above the one who strikes. An upright window has no room next to that.
  d.text('FINISH.EXE → '+roster[foe.id-1].name,slim?-s*x:x,by-13,slim?13:17,{color:leaf,edge:null,align:slim?s:-1,room:bw})
  if(fast&&!hangs&&!over&&!slim)d.text('TURBO ×2',-x,by-13,slim?13:17,{font:'en',color:amber,edge:null,align:1})
  // The bar, a square for every one that was knocked out of him.
  c.fillStyle=lime;c.fillRect(x-5,by-4,bw+10,bh+8);c.fillStyle='#07130c';c.fillRect(x-3,by-2,bw+6,bh+4)
  const step=bw/n,full=floor(share*n+.001)
  c.fillStyle=over?light:lime
  for(let i=0;i<full;i++)c.fillRect(x+i*step+1.5,by+2,step-3,bh-4)
  if(!over&&blink){c.fillStyle=hangs?amber:moss;c.fillRect(x+full*step+1.5,by+2,step-3,bh-4)}
  if(over){
    // Larger than anything a program has ever said.
    const u=(F-done)/33,on=min(1,(1-u)*2.4),big=slim?w*.40:min(230,sw*.50)*(1.22-.22*out(u*5)),y=slim?234:188
    number(d,100,0,y,big,{alpha:on})
    d.text('실행 완료',0,slim?300:by-13,slim?30:26,{color:lime,edge:'#07130c',width:20,alpha:on*clamp((u-.10)*8)})
    return
  }
  const left=hangs?F<108?'1초':F<114?'1분':F<122?'1년':'99년':max(2,9-floor(F/11))+'초'
  d.text('남은 시간 '+left,-x,by+bh+16,slim?13:16,{color:hangs?amber:leaf,edge:null,align:1})
  if(now)d.text(hangs?'설치 중':now.name,x,by+bh+16,slim?13:16,{color:hangs?amber:leaf,edge:null,align:-1})
  number(d,floor(share*100+.001),slim?0:s*(sw/2-104),slim?230:228,slim?86:108,{warns:hangs})
  // What is already in him.
  if(!slim)files.filter(file=>file.name&&F>=file.at+8).slice(-4).forEach((file,i)=>{
    const lx=s>0?-sw/2+30:sw/2-196,y=212+i*23
    d.text(file.name,lx,y,17,{color:lime,edge:null,align:-1});d.text('OK',lx+166,y,17,{font:'mono',color:light,edge:null,align:1})
  })
  // Away from the head of whoever is taller.
  const [ww,wx,wy,size]=slim?[sw*.94,0,230,19]:[430,-s*70,122,25]
  ask(d,min((F-34)/4,(70-F)/3),wx,wy,ww,size*2.3,F<58?'2번 디스켓을 넣으십시오':'읽는 중',[],0,size)
  if(hangs)ask(d,(F-102)/4,wx,wy+(slim?0:12),ww,size*3.5,'응답 없음',['기다린다','때린다'],F<112?0:1,size)
}
// The squares fly out of him and into the bar.
function front(d){
  const {c,part,frame:F,width:w,f,foe,unit,ground}=d
  if(part!=='finish2'||F>=done)return
  const {bw,by,bh,n}=layout(w),step=bw/n,shift=clamp(-d.mid*unit*.10,-26,26)
  let before=0
  for(const {at,share,y=1} of steps){
    const from=floor(before*n+.001),to=floor(share*n+.001),sx=d.x(foe.x)-f.face*.15*unit,sy=ground-(y+(foe.lift||0))*unit
    before=share
    for(let i=from;i<to;i++){
      const u=clamp((F-at-(i-from)*.9)/11)
      if(u<=0||u>=1)continue
      const k=u*u*(3-2*u),tx=-bw/2+(i+.5)*step+shift,ty=by+bh/2,x=sx+(tx-sx)*k,yy=sy+(ty-sy)*k-(46+40*noise(i))*sin(PI*u),size=(.13+.05*noise(i*3))*unit*(1-k)+step*.8*k
      c.save();c.translate(x,yy);c.rotate((1-k)*(noise(i*5)-.5)*6)
      c.fillStyle=screen;c.fillRect(-size/2-2,-size/2-2,size+4,size+4);c.fillStyle=i%3?lime:light;c.fillRect(-size/2,-size/2,size,size)
      c.restore()
    }
  }
}
// ---------------------------------------------------------------------- sounds
const square=(v,hz,at,hold=.03,level=.14)=>v.tone(hz,{type:'square',at,attack:.002,hold,length:.025,level})
const swing=(power,frames,kind='punch')=>v=>cues.swing(v,{power,kind,lead:frames/60})
// A key goes down, and a drive looks for its track.
const click=(v,at=0)=>{v.air(1900,{at,q:1.8,length:.012,level:.7,attack:.001});v.tone(190,{at,type:'triangle',attack:.001,length:.018,level:.25})}
const seek=v=>{for(let i=0;i<4;i++)v.air(950,{at:i*.021,q:2.4,length:.016,level:.5,attack:.001})}

export const show={
  moves,shots,gone,scene,front,words:says+'RUN!RESETCtrlAltDelEnter탁철컥삑%0123456789',
  face:{frame:9,turn:.62,rise:.02,near:1.02},
  view:{finish:[[1,1.0,.1],[16,1.12,.2],[60,1,0]],finish2:[[1,1.14,.1],[30,1.18,.1],[44,1.10,0],[56,1.30,.25],[66,1.20,.1],[94,1.24,.1],[102,1,0],[122,1.03,0],[done-3,1.24,-.05],[done+2,1,.2],[done+48,1,.4]]},
  mark:v=>v.tone(1318,{to:1976,over:.02,type:'square',at:.02,length:.12,level:.07}),
  sounds:{
    beep:[[4,.5,v=>{for(let i=0;i<5;i++)square(v,520+i*120,i*.028,.012,.10)}],
      // Low and long, or high and gone at once.
      ...[[784,.14],[1046,.10],[1568,.06]].map(([hz,hold],force)=>[14,.9,v=>{square(v,hz,0,hold,.17);square(v,hz*1.5,.02,hold-.01,.08);v.tone(hz,{to:hz*.84,type:'square',at:hold+.01,attack:.002,hold:.05,length:.10,level:.10});v.air(2600,{q:1.2,length:.05,level:.5,attack:.001})},f=>f.force===force])],
    boot:[[1,.67,v=>{seek(v);square(v,1000,.01,.05,.13)}],[5,1,swing(0,5)]],
    boot2:[[1,.6,v=>{seek(v);square(v,1318.5,.02,.04,.12)}],[3,1,swing(1,6)]],
    boot3:[[1,.7,v=>{for(const [i,hz] of [1046.5,1318.5,1568,2093].entries())square(v,hz,i*.034,i===3?.10:.018,.13)}],[4,1,swing(2,7)]],
    reset:[[1,.6,v=>{v.air(1900,{q:3,length:.02,level:.8,attack:.001});square(v,220,.02,.06,.12)}],[5,1,swing(1,7,'kick')]],
    reboot:[[1,.7,v=>{for(const [i,hz] of [660,880,1320].entries()){v.air(2400,{at:i*.05,q:3,length:.016,level:.7,attack:.001});square(v,hz,i*.05,.03,.12)}}],[2,1,swing(1,4,'kick')]],
    floppy:[[2,.8,v=>{for(let i=0;i<9;i++)v.tone(150+22*(i%3),{type:'sawtooth',at:i*.045,attack:.004,length:.04,level:.22});v.air(1800,{via:3200,to:1300,q:1,swell:.12,length:.3,level:.4})}],[6,1,swing(1,5,'kick')]],
    enter:[[12,1,swing(2,7)],[19,.8,v=>{v.air(1500,{q:1.6,length:.03,level:1,attack:.001});v.tone(210,{to:120,type:'triangle',length:.09,level:.4});square(v,880,.03,.05,.12)}]],
    finish:[[1,.8,v=>{for(const at of [0,.05,.09,.15,.19])click(v,at);v.tone(220,{to:880,over:.24,type:'sawtooth',swell:.22,length:.06,level:.35},v.sweep('lowpass',700,{to:4200,over:.24}))}],[9,1,swing(2,7)]],
    finish2:[
      // Every file is a note, and with the second disk they come twice as fast.
      ...files.filter(file=>file.name).map(({at},i)=>[at,.55,v=>{const hz=523.25*2**([0,2,4,7,9,12,14,19][i]/12);square(v,hz,.01,.05,.12);square(v,hz*2,.07,.03,.07)}]),
      [39,.5,v=>v.air(900,{via:2600,to:1500,q:1.3,swell:.09,length:.07,level:.6})],
      [57,.9,v=>{v.tone(104,{to:58,type:'triangle',length:.09,level:.5});v.air(1250,{q:2,length:.025,level:1,attack:.001});v.air(2100,{at:.075,q:3,length:.02,level:.9,attack:.001})}],
      [60,.7,v=>{for(let i=0;i<7;i++){v.tone([92,92,110,82,92,123,92][i],{type:'sawtooth',at:i*.036,attack:.003,length:.026,level:.30});v.air(1050,{at:i*.036,q:3,length:.012,level:.5,attack:.001})}}],
      [99,.7,v=>{v.tone(233,{to:110,over:.16,type:'square',hold:.16,length:.10,level:.13});v.tone(110,{type:'square',at:.18,attack:.004,hold:.10,length:.06,level:.10})}],
      ...files.filter(file=>file.damage).map(({at},i)=>[at,.9,v=>{v.air(1700,{q:1.1,length:.028,level:1,attack:.001});v.tone(300-40*i,{to:150,type:'triangle',length:.09,level:.45});v.crumbs(5,{over:.14,low:2400,high:5200,q:5,length:.012,level:.5,early:1.2})}]),
      [done-32,.8,v=>{v.tone(130,{to:1046,over:.48,type:'square',swell:.46,length:.05,level:.16});v.air(700,{via:4200,to:4200,q:1.4,swell:.48,length:.05,level:.5});seek(v)}],
      [done,.9,v=>{for(const [i,hz] of [1046.5,1568,2093,3136].entries())square(v,hz,.03+i*.05,i===3?.30:.03,.13);v.tone(96,{to:34,length:.7,level:.4});v.crumbs(20,{over:.5,low:900,high:4200,q:3,length:.03,level:.7,early:1.4})}],
    ],
  },
}
