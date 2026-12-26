// 하늘소 sees a puzzle with sliding blocks wherever he goes: the tiles of the roof
// light up under him, crates come out of the floor, and whatever he moves falls into
// its place with a click. He strikes with two long banded horns, as longhorn beetles
// have them, and with the plates on his shoulder.
import {arc,bow,burst,clamp,fade,glow,ink,noise,out,picture,polygon,smooth,tau} from '../arena-brushes.js'
import {gapOf} from '../contact.js'
import {skillOf} from '../kits.js'
import {cues,plate} from '../sound-effects.js'
import {pitch} from '../sound-voice.js'
import {tones} from '../arena-impacts.js'
import {along,beats,pushed,square,stamps,tile} from './02-haneulso.js'

const {abs,cos,floor,max,min,round,sin,PI}=Math
const bark='#b9773f', plank='#a4643a', dusk='#6b3f27', brass='#e5a93d', gold='#ffd77a', cream='#fff1b8'

// The tiles are those of the roof itself, see arena-roof.js, and the two stand in one
// lane of them. A painter only knows where he is, so camera and scale are read from
// the canvas. Gives where a point of the floor lies, by its metre on the stage and
// how much larger than in the plane of the fight it looks.
const lane=[.9476,1.0899]
function deck(c,x0,y0,face){
  const {a=154,e=0}=c.getTransform?.()||{},k=(c.canvas?.height||540)/540,unit=abs(a)/k,mid=x0-(e-(c.canvas?.width||0)/2)/(k*unit)
  return (x,k)=>[(mid+(x-mid)*k-x0)*face,-267*(k-1)/unit-y0]
}
// 0, then 1 from `full` to `off`, then 0 again at `end`.
const hold=(t,on,full,off,end)=>clamp(min((t-on)/(full-on),(end-t)/(end-off)))
const quad=(c,color,points)=>{c.fillStyle=color;c.beginPath();for(const [x,y] of points)c.lineTo(x,y);c.closePath();c.fill()}
// Tile number `j` of the lane, counted from the middle of the stage. `up` metres out
// of the floor it shows its front as well.
function slab(c,at,j,color,alpha,{up=0,inset=.02,front=dusk}={}){
  if(alpha<=0)return
  const l=(j-.5)*tile+inset,r=(j+.5)*tile-inset,[far,near]=[lane[0]+.004,lane[1]-.006]
  const lift=([x,y],h)=>[x,y+h],a=at(l,far),b=at(r,far),d=at(r,near),e=at(l,near)
  c.globalAlpha=alpha
  if(up>.01){
    quad(c,ink,[lift(e,-.01),lift(d,-.01),lift(d,up),lift(e,up)])
    quad(c,front,[lift(e,.012),lift(d,.012),lift(d,up-.012),lift(e,up-.012)])
    quad(c,ink,[a,b,d,e].map(p=>lift(p,up+.006)))
  }
  quad(c,color,[a,b,d,e].map(p=>lift(p,up)))
}
// Only its edge, for what is about to happen there.
function outline(c,at,j,color,alpha,width=.022){
  if(alpha<=0)return
  const l=(j-.5)*tile+.035,r=(j+.5)*tile-.035
  c.globalAlpha=alpha;c.strokeStyle=color;c.lineWidth=width;c.lineJoin='miter'
  c.beginPath();for(const [x,k] of [[l,lane[0]+.012],[r,lane[0]+.012],[r,lane[1]-.014],[l,lane[1]-.014]])c.lineTo(...at(x,k))
  c.closePath();c.stroke()
}
// A sign that lies on the floor.
function sign(d,at,x,k,label,size,alpha,color=cream){
  const {c}=d,[px,py]=at(x,k)
  if(alpha<=0)return
  c.save();c.translate(px,py);c.scale(1,.36)
  d.text(label,0,0,size,{font:'en',color,edge:null,alpha})
  c.restore()
}
// Four corners that close around a place: something has fallen into it.
function snap(c,x,y,w,h,u,color=gold){
  if(u<0||u>=1)return
  const s=1+.7*(1-out(u*2.4)),l=.34*min(w,h),b=.042*(1-.6*u)
  c.globalAlpha=1-u**3
  for(const [shade,g] of [[ink,.018],[color,0]]){
    c.fillStyle=shade;c.beginPath()
    for(const [i,j] of [[-1,-1],[1,-1],[-1,1],[1,1]]){
      const px=x+i*w/2*s,py=y+j*h/2*s
      c.rect(min(px,px-i*l)-g,py-b/2-g,l+2*g,b+2*g);c.rect(px-b/2-g,min(py,py-j*l)-g,b+2*g,l+2*g)
    }
    c.fill()
  }
}
// Bars of wind behind something heavy, square at both ends.
function wake(c,strength,seed=0,{from=-.38,low=.35,high=1.45,long=.85}={}){
  if(strength<=0)return
  c.globalAlpha=.8*strength
  for(let i=0;i<5;i++){
    const y=low+(high-low)*i/4,l=long*(.4+.6*noise(seed+i*3)),x=from-.18*noise(seed+i*7)
    c.fillStyle=i%2?cream:brass
    c.fillRect(x-l,y-.018,l,.036);c.fillRect(x-l-.13,y-.018,.06,.036)
  }
}
// Where a block has stood: its outline on a tile it has left.
function ghost(c,at,j,alpha,color=brass){
  if(alpha<=0)return
  const [l,y]=at((j-.42)*tile,1),[r]=at((j+.42)*tile,1)
  c.globalAlpha=alpha*.28;c.fillStyle=color;c.fillRect(min(l,r),y,abs(r-l),1.42)
  c.globalAlpha=alpha;c.strokeStyle=color;c.lineWidth=.03;c.lineJoin='miter'
  c.strokeRect(min(l,r),y,abs(r-l),1.42)
}
// Rubble: squares that turn and fall. `u` from 0 to 1 over their life.
function rubble(c,x,y,u,{count=8,size=.13,spread=.7,rise=.5,fall=1.1,seed=0,floor:low=-9}={}){
  if(u<0||u>=1)return
  for(let i=0;i<count;i++){
    const a=(i+.5*noise(seed+i))/count*2-1,s=size*(.5+.7*noise(seed+i*3))*(1-.3*u)
    const px=x+(a+(noise(seed+i*11)-.5)*.5)*spread*(.3+.7*out(u*1.4)),py=max(low+s/2,y+(noise(seed+i*13)-.5)*size*1.6+(noise(seed+i*5)*.6+.4)*rise*sin(PI*min(1,u*1.15))-fall*u*u)
    c.save();c.translate(px,py);c.rotate((noise(seed+i)-.5)*9*u);c.globalAlpha=min(1,(1-u)*2.5)
    c.fillStyle=ink;c.fillRect(-s/2-.014,-s/2-.014,s+.028,s+.028)
    c.fillStyle=[bark,brass,dusk][i%3];c.fillRect(-s/2,-s/2,s,s)
    c.restore()
  }
}

// One of his long horns, bark and cream in turn. It leaves the head at x, y in the
// direction `a`, `curl` bends it on the way.
function feeler(c,x,y,a,curl,length,{wide=.075,alpha=1,shade=false}={}){
  if(alpha<=0||length<.06)return
  const n=7,points=[[x,y]],turns=[]
  for(let i=0;i<n;i++){
    const b=a+curl*(i+.6)/n,s=length/n*(1.15-.05*i)
    turns.push(b);points.push([points[i][0]+cos(b)*s,points[i][1]+sin(b)*s])
  }
  // Every joint is thicker than what grows out of it.
  const band=(i,grow)=>{
    const [px,py]=points[i],[qx,qy]=points[i+1],b=turns[i],w=wide*(1-.72*i/n),u=[-sin(b),cos(b)],v=[cos(b)*grow,sin(b)*grow]
    const p=w*.66+grow,q=(i===n-1?w*.12:w)+grow
    c.beginPath();c.moveTo(px+u[0]*p-v[0],py+u[1]*p-v[1]);c.lineTo(qx+u[0]*q+v[0],qy+u[1]*q+v[1])
    c.lineTo(qx-u[0]*q+v[0],qy-u[1]*q+v[1]);c.lineTo(px-u[0]*p-v[0],py-u[1]*p-v[1]);c.fill()
  }
  c.globalAlpha=alpha
  c.fillStyle=ink;for(let i=0;i<n;i++)band(i,.024)
  for(let i=0;i<n;i++){c.fillStyle=i%2?(shade?'#cdb486':'#ffe9b4'):shade?'#7c4a26':'#c4752f';band(i,0)}
}
// The armour he pushes with: three plates one above the other, seen from the side.
function plates(c,x,low,high,alpha,t=0){
  if(alpha<=0)return
  const h=(high-low)/3
  c.globalAlpha=alpha
  for(const i of [0,2,1]){
    const y=low+i*h,o=i===1?.03:-.035,face=(g)=>[[x+o-.20-g,y+.05-g],[x+o-.05,y-g],[x+o+.02+g,y+.05],[x+o+.02+g,y+h-.05],[x+o-.05,y+h+g],[x+o-.20-g,y+h-.05+g]]
    quad(c,ink,face(.026));quad(c,brass,face(0))
    quad(c,cream,[[x+o-.035,y+.03],[x+o+.006,y+.07],[x+o+.006,y+h-.07],[x+o-.035,y+h-.03]])
    quad(c,dusk,[[x+o-.20,y+.05],[x+o-.13,y+.028],[x+o-.13,y+h-.028],[x+o-.20,y+h-.05]])
  }
}

// One large square plate in front of a hand, almost edge on.
function shield(c,x,y,alpha){
  if(alpha<=0)return
  const face=g=>[[x-.17-g,y-.43-g],[x+.02+g,y-.36-g],[x+.02+g,y+.36+g],[x-.17-g,y+.43+g]]
  c.globalAlpha=alpha
  quad(c,ink,face(.028));quad(c,brass,face(0))
  quad(c,dusk,[[x-.125,y-.34],[x-.045,y-.31],[x-.045,y+.31],[x-.125,y+.34]])
  quad(c,gold,[[x-.105,y-.30],[x-.065,y-.285],[x-.065,y+.285],[x-.105,y+.30]])
  quad(c,cream,[[x-.015,y-.375],[x+.02,y-.36],[x+.02,y+.36],[x-.015,y+.375]])
}

// ----------------------------------------------------------------------- crates
// One cell of a brick, painted once for every look. `crack` from 0 to 2, `lit` when
// it stands on its goal.
const cells=new Map(),fine=208
function crate({mark=0,crack=0,lit=0}={}){
  const key=[mark,crack,lit].join()
  if(!cells.has(key))cells.set(key,picture(fine,fine,c=>{
    const box=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h)},n=fine
    const [body,light,dark,panel,metal,shine]=lit?['#ffc14d','#ffe9a6','#c97a26','#ffe08a','#fff3c4','#ffffff']:[bark,'#dda05c',dusk,plank,brass,'#ffe0a0']
    box(ink,0,0,n,n);box(body,9,9,n-18,n-18)
    // Light comes from above and from the left.
    quad(c,light,[[9,9],[n-9,9],[n-27,27],[27,27],[27,n-27],[9,n-9]])
    quad(c,dark,[[n-9,n-9],[n-9,9],[n-27,27],[n-27,n-27],[27,n-27],[9,n-9]])
    box(ink,31,31,n-62,n-62);box(panel,36,36,n-72,n-72)
    c.globalAlpha=.5;for(const y of [80,122])box(dark,36,y,n-72,5);c.globalAlpha=1
    if(mark){
      // Two horns, his seal.
      for(const [color,width] of [[ink,27],[metal,15]]){
        c.strokeStyle=color;c.lineWidth=width;c.lineCap='round'
        for(const s of [-1,1]){c.beginPath();c.moveTo(n/2+s*7,150);c.bezierCurveTo(n/2+s*14,112,n/2+s*52,104,n/2+s*42,58);c.stroke()}
        c.beginPath();c.ellipse(n/2,148,width*.62,width*.72,0,0,tau);c.fillStyle=color;c.fill()
      }
    }else for(const [color,width] of [[ink,30],[light,19]]){
      c.save();c.beginPath();c.rect(36,36,n-72,n-72);c.clip()
      c.strokeStyle=color;c.lineWidth=width;c.lineCap='butt'
      c.beginPath();c.moveTo(30,n-30);c.lineTo(n-30,30);c.stroke();c.restore()
    }
    for(const [x,y] of [[0,0],[1,0],[0,1],[1,1]]){
      const px=x?n-52:5,py=y?n-52:5
      box(ink,px,py,47,47);box(metal,px+5,py+5,37,37);box(shine,px+5,py+5,37,7)
      c.fillStyle=ink;polygon(c,8,px+23,py+26,7,7);c.fill()
    }
    // Every blow leaves its own crack.
    c.lineJoin='miter';c.lineCap='butt'
    const split=(points,w)=>{c.strokeStyle=ink;c.lineWidth=w;c.beginPath();for(const [x,y] of points)c.lineTo(x,y);c.stroke()}
    if(crack>0){split([[0,70],[46,84],[70,60],[104,104],[96,140],[132,168]],11);split([[104,104],[150,92],[168,112]],8)}
    if(crack>1){
      split([[n,40],[158,58],[150,92],[118,72],[104,34],[112,0]],12);split([[96,140],[60,150],[44,n]],12)
      c.globalCompositeOperation='destination-out'
      quad(c,'#000',[[0,0],[62,0],[40,22],[46,40],[14,58],[0,50]]);quad(c,'#000',[[n,n],[n,150],[172,160],[178,184],[150,n]])
      c.globalCompositeOperation='source-over'
      split([[62,0],[40,22],[46,40],[14,58],[0,50]],11);split([[n,150],[172,160],[178,184],[150,n]],11)
    }
  }))
  return cells.get(key)
}
// A crate with its middle at x, y, in metres.
function put(c,image,x,y,w,h,turn=0,alpha=1){
  c.save();c.globalAlpha=alpha;c.translate(x,y);c.rotate(turn);c.scale(1,-1)
  c.drawImage(image,-w/2,-h/2,w,h);c.restore()
}

const moves={
  charge(d){
    const {c,t,f,behind,skill,k,calm,tick}=d,travel=skill.travel,[start]=travel[0],end=travel.at(-1)[1],gone=along(travel,t)
    if(behind){
      // The tiles that he is going to take, before he goes.
      const at=deck(c,f.x,f.lift||0,f.face),first=round((f.x-f.face*gone)/tile),dim=f.touch?clamp((f.touch+7-t)/6):1
      travel.forEach(([from],i)=>{
        const j=first+f.face*(i+1),shown=hold(t,1+i*2,3+i*2,from+5,from+12),pressed=hold(t,from+2,from+5,from+11,from+22)
        slab(c,at,j,gold,.26*shown*dim);outline(c,at,j,brass,.95*shown*dim)
        slab(c,at,j,cream,.88*pressed)
        sign(d,at,j*tile,1.012,String(i+1),.30,shown*dim*(1-pressed),cream)
      })
      // He is a block himself.
      for(let i=0;i<travel.length;i++)ghost(c,at,first+f.face*i,.7*fade(t,travel[i][0]+3,travel[i][0]+5,travel[i][0]+17))
      wake(c,hold(t,start+1,start+4,end-2,end+4),calm?0:tick>>2)
      return
    }
    if(k(0))plates(c,d.edge(0),.46,1.44,k(0))
  },
  horn(d){
    const {c,t,behind,skill,at,calm,tick}=d,first=skill.hits[0].at,last=skill.hits.at(-1).to
    const [hx,hy]=at('head'),x=hx+.05,y=hy+.13
    // Small and low while he ducks. In the frame of the blow they are out to the
    // front and then swing up over his head.
    const wind=clamp((t-1)/(first-3)),over=smooth((t-first)/(last-first)*1.15),blow=t>=first&&t<last+1
    const a=t<first-1?-.3-.25*wind:-.42+1.75*over,curl=t<first-1?.9*wind:1.15-1.25*over
    const alpha=t<first?.75*wind:clamp((skill.hang[0]-t)/(skill.hang[0]-last)),long=t<first?.36*wind:1.05
    if(behind){
      if(blow){
        // The way they came, up from the floor. Its lower end follows the horns.
        c.lineCap='butt'
        for(const [r,w,color,share] of [[.90,.24,brass,.5],[1.0,.07,cream,.95]]){
          c.globalAlpha=share*min(1,2.6-2.6*over)
          arc(c,color,x,y,r,r,w,-1.38+2.4*over,a+.45)
        }
      }
      feeler(c,x-.07,y+.02,a+.20,curl,long*.94,{alpha,shade:true})
      const open=clamp((t-first-3)/4)*clamp((skill.land+3-t)/4)
      if(open>0){
        // Shells up, and wings that are far too small for him.
        const [bx,by]=at('chest'),beat=calm?0:tick%4<2?.22:-.22
        c.save();c.translate(bx-.20,by+.16)
        for(const [turn,wing] of [[2.75-beat,1],[3.30+beat,1],[2.12,0]]){
          c.save();c.rotate(PI/2+(turn-PI/2)*open);c.globalAlpha=wing?.82:1
          c.fillStyle=ink;polygon(c,10,.30,0,.33,wing?.105:.135);c.fill()
          c.fillStyle=wing?'#f6efd6':'#4a3326';polygon(c,10,.30,0,.305,wing?.082:.112);c.fill()
          c.fillStyle=cream
          if(!wing)for(const [px,py,r] of [[.16,.03,.030],[.31,-.03,.038],[.45,.02,.028]]){polygon(c,8,px,py,r,r);c.fill()}
          c.restore()
        }
        c.restore()
      }
      return
    }
    feeler(c,x,y,a,curl,long,{alpha})
  },
  brick(d){
    const {c,t,f,skill,behind,at}=d,shot=skill.shots[0],k=hold(t,3,8,shot.at,shot.at+3)
    if(!behind||!k)return
    // Squares run from his hands along the floor to the place where it will come up.
    const [hx]=at('leftHand'),low=d.floor
    for(let i=0;i<5;i++){
      const u=clamp((t-5-i*1.6)/(shot.at-8)),x=hx+(shot.x-hx)*smooth(u),s=.10
      if(u<=0||u>=1)continue
      c.globalAlpha=.9*k;c.fillStyle=ink;c.fillRect(x-s/2-.014,low+.012-.014,s+.028,.05+.028);c.fillStyle=i%2?brass:cream;c.fillRect(x-s/2,low+.012,s,.05)
    }
    pad(c,shot.x,low,.70,gold,.30*k);pad(c,shot.x,low,.70,brass,.95*k,.024)
    pad(c,shot.x,low,.70*(1.6-.6*smooth((t-3)/(shot.at-3))),cream,.6*k,.014)
  },
  quake(d){
    const {c,t,f,skill,behind,force,state,tick}=d,stamp=skill.shots[0].at,low=d.floor,since=t-stamp
    if(behind){
      const at=deck(c,f.x,f.lift||0,f.face),j=round((f.x+f.face*.44)/tile)
      // The tile that is about to be put in order.
      outline(c,at,j,brass,.95*hold(t,2,6,stamp-1,stamp+1));slab(c,at,j,gold,.24*hold(t,2,8,stamp-1,stamp+1))
      slab(c,at,j,cream,.92*fade(t,stamp-1,stamp,stamp+12))
      // Whoever stood on the last one is still standing on it.
      const met=since>0&&state.fx.findLast(e=>e.attacker===state.fighters.indexOf(f)&&e.skill==='quake'&&(e.type==='hit'||e.type==='ko'||e.type==='block'))
      if(met&&tick-met.tick<22)slab(c,at,round(met.x/tile),cream,1,{up:(.15+.04*force)*fade(tick-met.tick,-1,0,22)})
      return
    }
    if(since>=0)rubble(c,.44,low+.02,since/15,{count:4+2*force,size:.085+.015*force,spread:.62+.12*force,rise:.20+.10*force,fall:.2,seed:3,floor:low})
  },
  hoist(d){
    const {c,t,behind,skill,at}=d,{from,to}=skill.grab,on=fade(t,from-4,from-1,to+5)
    if(!on)return
    // Both horns come up from below, like a fork under a load.
    const [hx,hy]=at('head'),x=hx+.05,y=hy+.12,u=clamp((t-from+4)/4),live=t>=from&&t<to+1
    const alpha=live?1:.55*on,long=(.42+.36*u)*(live?1:.86)
    feeler(c,x,y,(behind?-.95:-1.15)+.35*u,1.1+.5*u,long,{alpha,shade:behind})
    if(!behind&&live)bow(c,brass,x+.62,y-.02,.34,.10,.55)
  },
  hoist2(d){
    const {c,t,f,foe,behind,skill,at,floor:low}=d,rows=skill.carry.path,last=skill.hits.at(-1).at,since=t-last
    const [hx,hy]=at('head'),turned=skill.carry.turn&&t>=skill.carry.turn
    if(behind){
      // The tile he has in mind, and what it looks like when it is taken.
      const at2=deck(c,f.x,f.lift||0,f.face),j=round((since<0?f.x+f.toss*.89*rows.at(-1)[1]:foe.x)/tile)
      outline(c,at2,j,brass,.95*hold(t,6,12,last-1,last+1));slab(c,at2,j,gold,.3*hold(t,6,12,last-1,last+1))
      slab(c,at2,j,cream,.95*hold(t,last-1,last,last+8,last+20))
    }
    if(since>=0){
      const x=(foe.x-f.x)*f.face
      if(!behind){snap(c,x,low+.24,1.35,.62,since/20);rubble(c,x,low+.05,since/22,{count:7,size:.11,spread:.9,rise:.5,fall:.5,seed:8,floor:low})}
      return
    }
    if(turned)return
    // They carry him from below until he is over the top.
    const [foot,off]=[rows[1][0],rows.at(-3)[0]],grasp=clamp((off+6-t)/5),lift=clamp((t-foot)/(rows[2][0]-foot)),over=clamp((t-off+8)/10)
    // One to the front, one to the back, and the other one lies in between.
    const u=smooth(lift),way=(from,to)=>from+(to-from)*u
    if(behind)feeler(c,hx-.02,hy+.10,way(-.75,2.95)+.35*over,way(1.5,-1.75),.82,{alpha:grasp,shade:true})
    else feeler(c,hx+.04,hy+.10,way(-.95,.18)+1.1*over,way(1.5,1.65)-1.2*over,.82,{alpha:grasp})
    if(!behind)skill.hits.slice(0,-1).forEach((hit,i)=>burst(c,cream,hx,hy+.62,(t-hit.at)/9,{count:7,size:.6,from:.2,to:PI-.2,width:.03,seed:i*5}))
  },
  push(d){
    const {c,t,f,foe,behind,skill,k,edge,high}=d,hit=skill.hits[0],way=(foe.x-f.x)*f.face
    if(behind){
      // One tile on, and an arrow that says which.
      const at=deck(c,f.x,f.lift||0,f.face),j=round((f.x+f.face*(f.touch?way:1.25))/tile),shown=hold(t,3,8,hit.to+4,hit.to+14)
      slab(c,at,j,cream,.85*hold(t,hit.at,hit.at+2,hit.at+12,hit.at+24));outline(c,at,j+f.face*(f.touch?0:1),brass,.9*shown)
      for(let i=0;i<3;i++){
        const x=f.x+f.face*(.72+.26*i),a=fade(t,3+i*2,7+i*2,hit.to+8)
        if(a)quad((c.globalAlpha=.85*a,c),i%2?gold:cream,[[0,.968],[.13,1.016],[0,1.064],[.07,1.064],[.20,1.016],[.07,.968]].map(([dx,s])=>at(x+f.face*dx,s)))
      }
      wake(c,.8*fade(t,hit.at-4,hit.at-1,hit.at+6),3,{low:.75,high:1.4,long:.6})
      return
    }
    if(k(0))for(const s of [0,1])shield(c,edge(0)-.05*s,high(0)-.05-.10*s,k(0))
    if(f.touch)snap(c,way,.98,.92,1.5,(t-hit.at-9)/16)
  },
}
moves.board=d=>{
  const {c,t,behind,skill,k,calm,tick}=d,[start]=skill.travel[0],end=skill.travel.at(-1)[1]
  if(behind)wake(c,hold(t,start+1,start+4,end-2,end+4),calm?0:tick>>2)
  else if(k(0))plates(c,d.edge(0),.46,1.44,k(0))
}
// A blow of light on the plates with every square, both of them for the last one, and
// what the stamps leave on the floor.
moves.board2=d=>{
  const {c,t,f,foe,behind,floor:low}=d,way=(foe.x-f.x)*f.face
  if(behind){
    stamps.forEach((at,i)=>{const u=(t-at)/16;if(u>=0&&u<1)pad(c,[.38,-.30,.42][i],low,(i>1?1.5:1)*(.5+out(u)),i>1?cream:gold,1-u,.06*(1-u))})
    return
  }
  const n=beats.findLastIndex(at=>t>=at),k=n<0?0:hold(t,beats[n]-1,beats[n],beats[n]+2,beats[n]+6)
  if(k&&n<beats.length-1)plates(c,way-.20,.46,1.40,k)
  if(k&&n===beats.length-1)for(const s of [0,1])shield(c,way-.20-.05*s,1.02-.10*s,k)
  stamps.forEach((at,i)=>{const u=(t-at)/16;if(u>=0&&u<1)rubble(c,[.38,-.30,.42][i],low+.02,u,{count:i>1?9:5,size:.10,spread:i>1?.8:.5,rise:.4,fall:.4,seed:30+i,floor:low})})
}
// A square on the floor that belongs to no tile, or its edge of the given width.
function pad(c,x,y,side,color,alpha,width=0){
  if(alpha<=0)return
  const h=side*.088,n=side/2
  c.globalAlpha=alpha
  c.beginPath();c.moveTo(x-n*.96,y+h);c.lineTo(x+n*.96,y+h);c.lineTo(x+n*1.04,y-h);c.lineTo(x-n*1.04,y-h);c.closePath()
  if(width){c.strokeStyle=color;c.lineWidth=width;c.lineJoin='miter';c.stroke()}else{c.fillStyle=color;c.fill()}
}

const shots={
  // Two cells on top of each other. Blows crack them, and one that has been pushed off
  // loses the upper cell to whatever it meets first.
  brick(d){
    const {c,e,shot,age,behind,floor:low,calm,foe}=d,[w,h]=shot.size,cell=h/2,taken=e.k===6,flying=e.k>0&&!shot.wall&&!taken,tossed=e.k===5
    // Only its own things stand in the place of a super move. When he opens his, the
    // brick goes down for good. In that of somebody else it does so while he is held.
    const game=skillOf(foe),shut=game?.super&&game.carry
    const under=taken?smooth(age/9):shut?smooth((foe.frame-1)/8)*(1-smooth((foe.frame-game.frames+12)/10)):0
    // Ticks since the upper cell has gone to pieces on somebody, all of it when it
    // came down from above. While everything stands still it is only cracked.
    const since=flying&&e.hits===1?shot.every-e.rest:0,gone=since>0
    if(behind){
      const come=e.k?1:smooth((age-2)/7),go=flying||taken?1:clamp((shot.life-age)/14),share=min(come,go,1-under),crack=shot.wall?3-e.hits:e.hits===1?2:0
      if(!tossed){pad(c,0,low,.70,cream,((e.k?0:.75*fade(age,-1,1,26))+.18)*(1-under));pad(c,0,low,.72,brass,flying?0:.8*(1-under),.02)}
      if(tossed&&gone)return
      c.save()
      if(tossed)c.rotate(Math.atan2(e.vy,abs(e.vx)))
      if(flying&&(!tossed||age>4))wake(c,.9,calm?0:age>>2,tossed?{from:-.42,low:-.30,high:.30,long:.5}:{from:-.40,low:low+.12,high:low+(gone?.52:1.2),long:.7})
      c.restore();c.save()
      if(share<1){c.beginPath();c.rect(-1,low-.045,2,3);c.clip()}
      if(tossed)c.rotate(calm?-.4:-age*.13)
      else{c.translate(0,low+h/2+(share-1)*(h+.06));if(flying)c.rotate(.07)}
      put(c,crate({crack}),0,-cell/2,w,cell+.012)
      if(!gone)put(c,crate({mark:1,crack}),0,cell/2,w,cell+.012)
      c.restore()
      return
    }
    if(!e.k&&age<24)rubble(c,0,low+.05,(age-3)/18,{count:8,size:.10,spread:.62,rise:.4,fall:.3,seed:e.n,floor:low})
    if(!e.k)snap(c,0,0,w+.16,h+.12,(age-9)/16)
    if(e.k===4)snap(c,0,0,w+.16,h+.12,(age-11)/16)
    if(gone)rubble(c,-abs(e.vx)*since,tossed?since*(shot.ay*(since-1)/2-e.vy):cell/2,since/26,
      {count:tossed?10:7,size:.20,spread:.75,rise:.55,fall:1.5,seed:e.n,floor:low})
  },
  // Tile after tile jumps out of its place where the shock passes below.
  quake(d){
    const {c,e,age,behind,floor:low,force}=d,way=e.dir*(Math.sign(e.vx)||1),at=deck(c,e.x,e.y,way),j=round(e.x/tile),high=.15+.04*force,first=round((e.x-e.dir*e.vx*age-way*.08)/tile)
    if(behind){
      for(const i of [-2,-1,0,1]){
        const n=j+way*i,rel=(e.x-n*tile)*way
        const up=rel>-.42&&rel<=.40?high*cos(rel/.42*PI/2):rel>.40&&rel<1?.05*sin((rel-.4)/.6*PI):0
        if(rel>1.5||rel<-.42||(n-first)*way<0)continue
        slab(c,at,n,abs(rel)<.42?cream:gold,rel>.5?clamp(1.5-rel)*.6:.95,{up:max(0,up)})
      }
      return
    }
    for(let i=0;i<4;i++){
      const u=((age*.11+i/4)%1),s=.075*(1-u)
      c.globalAlpha=1-u;c.fillStyle=i%2?brass:cream;c.fillRect(.12-.5*u*noise(i*3)-s/2,low+.10+(.34+.1*force)*u-s/2,s,s)
    }
    bow(c,brass,.22,low+.13,.15,.10,.9)
  },
}

// A crate that has been broken goes to pieces, cell by cell. One whose time is over has
// sunk back into the floor by then and leaves nothing.
const gone={
  brick({c,e,shot,t,broken,behind,floor:low}){
    const cell=shot.size[1]/2,whole=!!shot.wall||e.hits>1
    if(behind||shot.wall&&!broken)return
    rubble(c,0,-cell/2,(t+1)/26,{count:9,size:.20,spread:.62,rise:.35,fall:.5,seed:e.n,floor:low})
    if(whole)rubble(c,0,cell/2,(t+1)/30,{count:10,size:.20,spread:.80,rise:.45,fall:1.5,seed:e.n+7,floor:low})
  },
}

// ---------------------------------------------------------------------- the puzzle
// The super move happens in a level of squares, seen from the side. He goes along
// row 0, the rows behind it are written down here from column -8 on: # is a wall, $ a
// crate and o a goal. Column 0 is where the other one stands at first, the goals of
// row 0 are 8 to 11. Three crates lie on his way and move on from the moment in which
// the row gets to them, so after the fifth push every push fills one more goal, and
// the last piece is the other one.
const level=['#######.##...##.#########','###....$..o$...$#########','##########..#############'],first=-8
const crates=[1,3,5],goals=[8,9,10,11],arrived=beats.map(at=>at+6)
const steps=beats.map(at=>[at-1,at+6,1])
const column=(i,n)=>i?max(crates[i-1],n+i):n
const solved=arrived.at(-1)
// How much smaller something looks that lies z metres behind the two.
const deep=z=>5.15/(5.15+z)
const cool={hall:['#0f1028','#25285a'],far:['#1b1d44','#23265a','#6f5a55'],floor:['#2b2e58','#363a70'],line:'#525796',wall:['#2c2f5c','#767cc0','#434782','#50559a'],wood:['#4a2c22','#a87342'],path:'#e5a93d',fog:'#25285a'}
const warm={hall:['#3a1c46','#c4683e'],far:['#5a2c50','#6d3854','#ffd77a'],floor:['#f0cf8c','#fbe4b0'],line:'#d79a4c',wall:['#a8602e','#fff0bf','#dd9a4b','#ecb465'],wood:['#a35a1c','#ffe9a6'],path:'#fff6d2',fog:'#e39a5a'}
const halls=new Map()
// Far away more of it: towers of squares, some of them with a goal in it.
function hall(look){
  if(!halls.has(look))halls.set(look,picture(1700,210,c=>{
    const [body,inset,mark]=look.far,s=42
    for(let i=0;i<41;i++){
      const high=1+floor(noise(i*3)*noise(i*7)*5.4),hung=noise(i*5)>.72?1+floor(noise(i*11)*2):0
      for(let j=0;j<high+hung;j++){
        const x=i*s,y=j<high?210-(j+1)*s:(j-high)*s
        c.fillStyle=body;c.fillRect(x,y,s-1,s-1);c.fillStyle=inset;c.fillRect(x+7,y+7,s-15,s-15)
        if(noise(i*13+j*17)>.86){c.fillStyle=mark;polygon(c,4,x+s/2,y+s/2,8,8);c.fill()}
      }
    }
  }))
  return halls.get(look)
}
// The squares lie where they lie on the stage. When his shoulder lands they slide until
// one of them is under the other one, while the two still stand in the blow, and from
// then on the place moves below them. All of it is read from the match as it is now,
// which may step back online.
const pair=2*square
const landed=({state,f})=>state.tick-(state.fx.findLast(e=>e.skill==='board'&&e.attacker===state.fighters.indexOf(f)&&(e.type==='hit'||e.type==='ko'))?.tick??-99)
function origin(d){
  const {f,foe,part,frame}=d,here=part==='board'?foe.x:f.x+f.face*gapOf(f,foe),laid=round(here/pair)*pair
  return part==='board'?laid:here+(laid-here)*(1-smooth(landed(d)/8))-f.face*along(pushed,frame)
}
// Until then the board is empty. Then the pieces come up out of the floor, those next to
// the other one first. How far one of them is after so many columns, from 0 to 1.
const grown=d=>{
  const since=d.part==='board'?-1:landed(d)
  return columns=>out(clamp((since-5-.5*columns)/8))
}

function board(d,look,zero){
  const {c,width,unit,mid,horizon,f,foe,part,frame,t}=d,half=width/2+24,face=f.face,on=part==='board2',n=on?along(steps,frame):0,risen=grown(d)
  const px=(m,k)=>(m-mid)*unit*k,py=(h,k)=>horizon+k*(267-h*unit),at=(m,h,k)=>[px(m,k),py(h,k)],col=i=>zero+face*i*square
  const path=quads=>{c.beginPath();for(const q of quads){q.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath()}}
  const paint=(color,quads,line=0,edge=ink)=>{if(!quads.length)return;path(quads);c.fillStyle=color;c.fill();if(line){c.strokeStyle=edge;c.lineWidth=line;c.lineJoin='round';c.stroke()}}
  const flat=(x,z,s,t=s)=>[at(x-s,0,deep(z-t)),at(x+s,0,deep(z-t)),at(x+s,0,deep(z+t)),at(x-s,0,deep(z+t))]
  // Only what is on the picture.
  const seen=(x,k)=>abs(px(x,k))<half+unit*k*square
  // Blocks and crates, `up` says how much of them is out of the floor.
  const boxes=(list,[side,top,front,inset],image)=>{
    const s=[],t=[],u=[],v=[],shown=list.map(box=>({r:.4,h:square,...box,high:(box.h||square)*(box.up??1)})).filter(({high})=>high>.02)
    for(const {x,z,r,high} of shown){
      const a=deep(z-r),b=deep(z+r),l=x-r,q=x+r
      if(l>mid)s.push([at(l,0,a),at(l,0,b),at(l,high,b),at(l,high,a)])
      if(q<mid)s.push([at(q,0,a),at(q,0,b),at(q,high,b),at(q,high,a)])
      t.push([at(l,high,a),at(q,high,a),at(q,high,b),at(l,high,b)])
      if(!image)for(let y=high;y>.01;y-=square){
        const low=max(0,y-square),foot=max(0,y-square+.1)
        u.push([at(l,low,a),at(q,low,a),at(q,y,a),at(l,y,a)])
        if(y-.1>foot)v.push([at(l+.1,foot,a),at(q-.1,foot,a),at(q-.1,y-.1,a),at(l+.1,y-.1,a)])
      }
    }
    paint(side,s);paint(top,t);path([...s,...t]);c.strokeStyle=ink;c.lineWidth=2;c.lineJoin='round';if(t.length)c.stroke()
    if(image)for(const {x,z,r,h,high,lit} of shown){const a=deep(z-r),[l,y]=at(x-r,high,a);c.drawImage(image(lit),0,0,fine,fine*high/h,l,y,2*r*unit*a,high*unit*a)}
    else{paint(front,u,2);paint(inset,v)}
  }
  const shade=c.createLinearGradient(0,0,0,horizon);shade.addColorStop(0,look.hall[0]);shade.addColorStop(1,look.hall[1])
  c.globalAlpha=1;c.fillStyle=shade;c.fillRect(-half,-100,half*2,horizon+101)
  c.drawImage(hall(look),-850-((on?face*along(pushed,frame):0)+mid)*unit*.13,horizon-206)
  // The floor, square by square.
  c.fillStyle=look.floor[0];c.fillRect(-half,horizon,half*2,560-horizon)
  const tiles=[]
  for(let r=-1;r<9;r++)for(let i=-12;i<26;i++)if((i+r)&1&&seen(col(i),deep(r*square)))tiles.push(flat(col(i),r*square,.4))
  paint(look.floor[1],tiles)
  const lines=[]
  for(let i=-12;i<27;i++)lines.push([at(col(i)-.4*face,0,deep(-1.2)),at(col(i)-.4*face,0,deep(7))])
  for(let r=-1;r<8;r++)lines.push([[-half,py(0,deep(r*square-.4))],[half,py(0,deep(r*square-.4))]])
  path(lines);c.strokeStyle=look.line;c.lineWidth=1.6;c.stroke()
  const fog=c.createLinearGradient(0,horizon,0,horizon+150);fog.addColorStop(0,look.fog);fog.addColorStop(1,look.fog+'00')
  c.fillStyle=fog;c.fillRect(-half,horizon-1,half*2,152)
  // The rows behind his.
  for(let r=level.length;r>0;r--){
    const z=r*square,row=[...level[r-1]].map((sign,j)=>({sign,x:col(j+first),z,up:risen(abs(j+first)+r)})).filter(({x,up})=>up>0&&seen(x,deep(z-.4)))
    const of=sign=>row.filter(cell=>cell.sign===sign)
    paint(look.path,of('o').map(({x,up})=>flat(x,z,.26*up)))
    boxes(of('#'),look.wall)
    boxes(of('$').map(cell=>({...cell,r:.35,h:.70})),look.wood,()=>crate({lit:look===warm?1:0}))
  }
  // Dimmer, so that nobody takes them for his row.
  c.globalAlpha=.34;c.fillStyle=look.fog;c.fillRect(-half,horizon,half*2,py(0,deep(.4))-horizon);c.globalAlpha=1
  // His own. The light runs ahead of him as far as the other one, and then with the two.
  // In front of them are the goals.
  const from=on?col(n+.5):f.x+face*min(.4+max(0,(foe.x-f.x)*face),.4+t*.26),back=from-face*9
  c.globalAlpha=on?.34:.42;paint(look.path,[[at(back,0,deep(-.4)),at(from,0,deep(-.4)),at(from,0,deep(.4)),at(back,0,deep(.4))]]);c.globalAlpha=1
  if(!on){
    // The squares he is going to take.
    const way=[];for(let i=-9;i<10;i++){const x=col(i);if((x-f.x)*face>.2&&(from-x)*face>-.1)way.push(flat(x,0,.33))}
    if(way.length){path(way);c.strokeStyle=gold;c.lineWidth=4;c.stroke()}
    return
  }
  const full=arrived.filter(at=>frame>=at).length-4,row0=(i,more)=>({x:col(i),z:0,up:risen(abs(i-n)),...more})
  for(const lit of [false,true]){
    const list=goals.filter((_,i)=>i<full===lit).map(g=>flat(col(g),0,.36*risen(g)))
    if(!list.length)continue
    c.globalAlpha=lit?1:.22;paint(lit?'#fff0b0':gold,list);c.globalAlpha=1
    path(list);c.strokeStyle=lit?'#ffffff':brass;c.lineWidth=lit?4:3;c.stroke()
  }
  paint(gold,goals.filter((_,i)=>i>=full).map(g=>{const [x,y]=at(col(g),0,1),k=unit*risen(g);return [[x-.17*k,y],[x,y-.05*k],[x+.17*k,y],[x,y+.05*k]]}))
  boxes([12,13,14,15,16].map(i=>row0(i,{h:2*square})).filter(({x})=>seen(x,1)),look.wall)
  // Nearest to the middle last, it hides a side of its neighbour.
  const row=crates.map((_,i)=>column(i+1,n)).map(i=>row0(i,{r:.355,h:.71,lit:i>goals[0]-.1})).sort((a,b)=>abs(b.x-mid)-abs(a.x-mid))
  c.globalAlpha=.35;paint(ink,row.map(({x,up})=>flat(x,0,.44*up,.40*up)));c.globalAlpha=1
  boxes(row,look.wood,lit=>crate({mark:1,lit:lit?1:0}))
}
// The same level from above, small enough for every window: him, the other one, the
// crates and the goals, with the number of moves.
function chart(d){
  const {c,width,f,foe,frame,text}=d,upright=width<620,face=f.face,n=along(steps,frame)
  const rows=upright?[1,0,-1]:[3,2,1,0,-1],from=-3,to=12,count=to-from+1,s=upright?min(18,floor((width-22)/count)):20
  const w=count*s,h=rows.length*s,x0=upright?0:face*(width/2-w/2-34),y0=upright?92:98,done=frame>=solved
  const away=1-grown(d)(4)+clamp((frame-solved-4)/5)**2
  if(away>=1)return
  c.save();c.translate(0,-away*260)
  const x=i=>x0+face*(i-(from+to)/2)*s,y=r=>y0+(rows.indexOf(r)+.5)*s
  c.fillStyle=ink;c.fillRect(x0-w/2-7,y0-7,w+14,h+14)
  c.fillStyle=done?gold:brass;c.fillRect(x0-w/2-4,y0-4,w+8,h+8)
  c.fillStyle=done?'#fbe4b0':'#20224a';c.fillRect(x0-w/2,y0,w,h)
  const put=(color,list,size)=>{c.fillStyle=color;c.beginPath();for(const [i,r] of list)c.rect(x(i)-size*s/2,y(r)-size*s/2,size*s,size*s);c.fill()}
  const walls=[],others=[]
  for(const r of rows)for(let i=from;i<=to;i++){
    const sign=r>0?level[r-1][i-first]:r<0||i===from||i===to?'#':'.'
    if(sign==='#')walls.push([i,r]);if(sign==='$')others.push([i,r])
  }
  put(done?'#d9924a':'#5b60a6',walls,.92)
  c.fillStyle=gold;for(const g of goals){polygon(c,4,x(g),y(0),s*.27,s*.27);c.fill()}
  put('#7a5138',others,.74)
  const pieces=crates.map((_,i)=>[column(i+1,n),0])
  put(ink,pieces,.90);put(bark,pieces.filter(([i])=>i<goals[0]-.1),.70);put('#ffd24f',pieces.filter(([i])=>i>=goals[0]-.1),.70)
  c.fillStyle=ink;polygon(c,12,x(n),y(0),s*.44,s*.44);c.fill();c.fillStyle=tones[foe.id];polygon(c,12,x(n),y(0),s*.33,s*.33);c.fill()
  // He is the one with the horns.
  const stands=(along(pushed,frame)-gapOf(f,foe))/square,me=x(stands)
  put(ink,[[stands,0]],.90);put('#ff8a2e',[[stands,0]],.66)
  c.strokeStyle=ink;c.lineWidth=s*.13;c.beginPath();for(const k of [-1,1]){c.moveTo(me+k*s*.14,y(0)-s*.30);c.lineTo(me+k*s*.38,y(0)-s*.72)}c.stroke()
  const moved=beats.filter(at=>frame>=at).length,full=max(0,arrived.filter(at=>frame>=at).length-4)
  const pop=1+.35*(1-clamp((frame-(beats[moved-1]||-99))/7)),ty=y0+h+26
  text('이동',x0-w/2,ty,22,{align:-1,color:cream})
  text(String(moved),x0-w/2+62,ty-2,38*pop,{font:'en',color:'#ffffff'})
  text('목표',x0+w/2-62,ty,22,{align:1,color:cream})
  text(full+'/4',x0+w/2,ty-2,34,{font:'en',color:full===4?gold:'#ffffff',align:1})
  c.restore()
}
// The wall that hangs over the last goal, one letter to a block. Every stamp lets it
// down a little and lights one of them, with the last one it comes down.
const letters=['클','리','어']
const wallBlock=new Map()
function block(lit){
  if(!wallBlock.has(lit))wallBlock.set(lit,picture(200,200,c=>{
    const box=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h)},[body,light,dark,panel,metal]=lit?['#e2812f','#ffc46b','#a34d1c','#c9601f','#ffe08a']:['#4b4685','#6f69b5','#2b2756','#37326b','#8a7a5c']
    box(ink,0,0,200,200);box(body,7,7,186,186)
    quad(c,light,[[7,7],[193,7],[176,24],[24,24],[24,176],[7,193]]);quad(c,dark,[[193,193],[193,7],[176,24],[176,176],[24,176],[7,193]])
    box(ink,26,26,148,148);box(panel,30,30,140,140)
    for(const [x,y] of [[8,8],[164,8],[8,164],[164,164]]){box(ink,x-3,y-3,34,34);box(metal,x+2,y+2,24,24)}
  }))
  return wallBlock.get(lit)
}
const headOf=foe=>({7:1.18,9:1.25,3:1.48,12:1.62,8:1.55,11:1.98,6:1.85}[foe.id]||1.68)
function falling(frame,head){
  const [one,two,three]=stamps
  const rows=[[one-7,head+2.6],[one,head+.46],[one+5,head+.46],[two,head+.18],[three-7,head+.24],[three,head-.08],[three+3,head-.10],[three+11,.72]]
  const i=rows.findIndex(([at])=>frame<=at)
  if(i<1)return i?rows.at(-1)[1]:rows[0][1]
  const [a,from]=rows[i-1],[b,to]=rows[i],u=(frame-a)/(b-a)
  return from+(to-from)*(to<from-.1?u*u:smooth(u))
}
// It is as wide as the four goals and comes to rest on the three crates.
function wallOf(d,zero){
  const {width,unit,mid,ground,frame,foe,f}=d,s=min(138,(width-14)/3.04),half=width/2
  const x=(zero+f.face*(goals[0]*square+.95)-mid)*unit,low=ground-falling(frame,headOf(foe))*unit
  return {s,low,x:max(-half+1.5*s+6,min(half-1.5*s-6,x))}
}
function wall(d,zero){
  const {c,frame,text}=d
  if(frame<stamps[0]-7)return
  const {s,low,x}=wallOf(d,zero),[one,two,three]=stamps,tilt=frame<one?0:frame<two?.022:frame<three?-.030:0
  const since=frame-three
  c.save();c.translate(x,low);c.rotate(tilt)
  if(frame<three){
    c.lineCap='butt'
    for(const [color,w] of [[ink,9],[brass,4]]){c.strokeStyle=color;c.lineWidth=w;c.beginPath();for(const k of [-1,1]){c.moveTo(k*s,-s);c.lineTo(k*s,-s-700)}c.stroke()}
  }else glow(c,0,-s/2,s*2.1,'#ffe08a'+(since<8?'cc':'77'),s*1.25)
  c.globalAlpha=1
  letters.forEach((letter,i)=>{
    const lit=frame>=stamps[i],left=(i-1.5)*s,pop=lit?1+.16*(1-clamp((frame-stamps[i])/9)):1
    c.drawImage(block(lit),left,-s,s,s)
    text(letter,left+s/2,-s/2-s*.01,s*.80*pop,{color:lit?'#fffbe2':'#8a83c4',width:lit?20:12})
  })
  c.restore()
}
function scene(d){
  const {c,width,unit,mid,ground,horizon,f,part,frame,t,calm}=d,zero=origin(d),half=width/2+24,face=f.face,on=part==='board2'
  const lit=on?(frame-solved)/16:0
  if(lit<1)board(d,cool,zero)
  if(lit>0){
    // Light runs out from the goals over the whole board.
    c.save()
    if(lit<1){const x=(zero+face*9.5*square-mid)*unit,r=lit*lit*(width+900);c.beginPath();c.moveTo(x-r,ground);c.lineTo(x,ground-r*.62);c.lineTo(x+r,ground);c.lineTo(x,ground+r*.62);c.closePath();c.strokeStyle=cream;c.lineWidth=16;c.stroke();c.clip()}
    board(d,warm,zero)
    c.restore()
  }
  const middle=i=>(zero+face*i*square-mid)*unit,inMetres=(x,run)=>{c.save();c.translate(x,ground);c.scale(unit,-unit);run();c.restore()}
  if(on){
    const n=along(steps,frame),now=beats.findLastIndex(at=>frame>=at),since=frame-beats[now],moving=now>=0?hold(since,-1,1,4,7):0
    // Wind along the row while it moves.
    if(moving&&!calm){
      c.globalAlpha=.7*moving;c.fillStyle=cream
      for(let i=0;i<11;i++){const u=(noise(i*3)+t*.05*(1+noise(i)))%1,x=face*(half-u*2*half),y=ground-(.12+1.5*noise(i*7))*unit;c.fillRect(x-60,y,70+90*noise(i*5),2+2*noise(i))}
    }
    if(now>=0){
      // The foremost crate that moves clicks into its square, on a goal louder.
      const ahead=crates.findLastIndex((_,i)=>column(i+1,n)>crates[i]+.01)+1,big=now>3
      inMetres(middle(column(max(ahead,0),n)),()=>snap(c,0,ahead?.36:.9,ahead?.80:.9,ahead?.80:1.8,(since-6)/(big?13:9),big?cream:brass))
      if(big&&frame<solved+20)glow(c,middle(goals[min(3,now-4)]),ground,unit*.9*clamp((since-5)/3),'#fff0b0'+(since<9?'aa':'55'),unit*.35)
    }
  }
  c.globalAlpha=1
  if(on){chart(d);wall(d,zero)}
  c.globalAlpha=1
}
// What flies about when the wall has come down. It goes on while the blow holds the
// two, so it is counted from the blow.
function front(d){
  const {c,part,unit,ground,foe,f,state,tick}=d
  if(part!=='board2')return
  const blow=state.fx?.findLast(e=>e.attacker===state.fighters.indexOf(f)&&e.skill==='board2'&&e.power===2&&(e.type==='hit'||e.type==='ko'))
  const u=blow?(tick-blow.tick)/38:-1
  if(u<0||u>=1)return
  const {s,x}=wallOf(d,origin(d)),high=headOf(foe)
  c.save();c.translate(x,ground-high*unit);c.scale(unit,-unit)
  rubble(c,0,-.02,u,{count:16,size:.19,spread:1.75*s/unit,rise:.55,fall:2.6,seed:21,floor:-high-.08})
  c.restore()
  c.globalAlpha=1
}

// ------------------------------------------------------------------------ sounds
// Wood on stone: a piece slides and falls into its place with a click. The more tiles,
// the more clicks, so that ears know as well how far he is going to come. Under it
// lies a low horn.
const second=1/60
const swing=(power,frames,kind='punch')=>v=>cues.swing(v,{power,kind,lead:frames*second})
const wood=[[1],[2.42,.5,.6],[3.9,.26,.4]]
const click=(v,at,hz,level=.34)=>{v.ring(hz,wood,{at,attack:.001,length:.075,level});v.air(2300,{at,q:1.2,length:.016,level:level*1.8,attack:.001});v.tone(hz*.32,{at,to:hz*.2,length:.07,level:level*.7})}
const slide=(v,at,over,level=.5)=>{v.air(520,{at,via:1150,to:700,q:1.3,swell:over,length:.035,level});v.crumbs(6,{at,over,low:420,high:1500,q:2,length:.022,level:level*.8,early:1})}
const horn=(v,hz,to,{at=0,over=.16,hold=.06,length=.14,level=.30}={})=>{
  const brassy=v.crush(3,.4,150,v.sweep('lowpass',600,{at,to:2300,over}))
  for(const k of [1,1.008,1.5])v.tone(hz*k,{to:to*k,at,over,type:'sawtooth',attack:.02,hold,length,level},brassy)
  v.tone(hz,{to,at,over,attack:.02,hold,length,level:level*.45})
}
const stomp=(v,level=1)=>{
  const hot=v.crush(3,.3,130)
  v.air(1300,{q:.6,length:.04,level:.8*level,attack:.001},hot);v.air(520,{to:170,q:.7,length:.22,level:.8*level},hot)
  v.tone(150,{to:52,type:'triangle',length:.18,level:.5*level},hot);v.tone(92,{to:34,length:.34,level:.24*level})
}
// Lit tiles, then the rush over them. The wind of it is loudest when the blow is out.
const lit=(count,start)=>v=>{
  for(let i=0;i<count;i++)click(v,i*2*second,420*1.19**i,.26)
  horn(v,82,110,{at:.02,over:start*second,hold:.05,length:.16,level:.16})
}
const rushing=count=>v=>{
  for(let i=0;i<count;i++){slide(v,i*8*second,7*second,.55);click(v,(7+i*8)*second,330*1.12**i,.30)}
  v.air(560,{via:1900,to:640,q:1.1,swell:6*second,length:.16,level:.42})
}
const rising=v=>{slide(v,0,.12,.8);v.air(180,{type:'lowpass',to:90,length:.26,level:.5});v.tone(66,{to:98,over:.12,attack:.02,length:.12,level:.24});click(v,.135,300,.42);click(v,.15,520,.16)}
const domino=count=>v=>{stomp(v);for(let i=0;i<count;i++){v.air(1500-110*i,{at:.05+i*.104,q:1.5,length:.03,level:.75-.09*i,attack:.001});v.ring(300-14*i,wood,{at:.05+i*.104,length:.07,level:.24-.025*i})}}
const strong=n=>f=>f.force===n
// The scale the moves of the super move climb, in half tones above the key of the music.
const scale=[24,26,28,31,33,36,38,40]
const move=i=>(v,{root})=>{
  slide(v,0,.055,.55);click(v,.06,pitch(root+scale[i]-12),.30)
  v.tone(pitch(root+scale[i]),{at:.06,type:'triangle',attack:.002,hold:.03,length:.16,level:.16})
  if(i>3)v.ring(pitch(root+scale[i]+12),plate,{at:.105,length:.3,level:.06})
}

export const show={
  moves,shots,gone,scene,front,words:'이동목표클리어/0123456789',
  face:{frame:9,turn:.62,rise:.02,near:1.02},
  view:{
    board:[[1,1,.1],[16,1.08,.2],[60,1,0]],
    board2:[[1,1,.35],[50,1.02,.5],[85,1.12,.5],[91,1.10,.5],[101,.86,.53],[117,.87,.53],[122,.84,.53],[126,.84,.53],[142,.90,1.05],[172,.93,1.1]],
  },
  mark:v=>{v.ring(620,wood,{at:.018,attack:.001,length:.07,level:.11});v.air(2600,{at:.018,q:1.6,length:.012,level:.22,attack:.001})},
  sounds:{
    charge:[[1,.6,lit(1,4),strong(0),.5],[1,.6,lit(2,5),strong(1),.5],[1,.6,lit(3,9),strong(2),.6],
      [4,.8,rushing(1),strong(0),.6],[5,.8,rushing(2),strong(1),.7],[9,.8,rushing(3),strong(2),.8]],
    // He creaks as these beetles do, and hums when his wings are out.
    horn:[[1,.75,v=>{for(let i=0;i<9;i++)v.tone(700+95*i,{at:i*.0105,type:'sawtooth',attack:.001,length:.011,level:.20});v.air(1900,{to:3400,q:2.4,swell:.09,length:.03,level:.4})},undefined,.3],
      [3,1,swing(2,4)],
      [5,.42,v=>horn(v,131,262,{over:.10,hold:.05,length:.2,level:.26}),undefined,.6],
      [13,.6,v=>{for(const hz of [58,87.5])v.tone(hz,{type:'sawtooth',attack:.03,hold:.12,length:.12,level:.3,wobble:[21,260]},v.sweep('bandpass',480,{q:.7}))},undefined,.5]],
    // A crate is wood all the way through.
    'brick.struck':[[1,.62,v=>{click(v,0,236,.55);v.air(980,{to:360,q:.9,length:.07,level:.8,attack:.001});v.tone(152,{to:84,length:.13,level:.42});click(v,.045,300,.16)},undefined,.4]],
    'brick.broken':[[1,.66,v=>{
      v.air(1700,{to:480,q:.6,length:.15,level:.9,attack:.001},v.crush(2.4,.4,160));v.tone(124,{to:56,length:.17,level:.36})
      for(const [i,hz] of [310,420,262,520,350,470].entries())click(v,.012+i*.037,hz,.32-.04*i)
      v.crumbs(12,{at:.03,over:.28,low:480,high:2300,q:3,length:.035,level:.62,early:1.5})
    },undefined,.8]],
    'brick.driven':[[1,.66,v=>{click(v,0,250,.5);slide(v,.02,.20,.85);v.tone(118,{to:92,at:.02,length:.24,level:.26})},undefined,.6]],
    brick:[[2,.7,v=>{slide(v,0,.10,.6);click(v,.02,360,.2);click(v,.10,300,.2)},undefined,.4],
      [16,.74,rising,strong(0),.6],[20,.74,rising,strong(1),.6],[24,.74,rising,strong(2),.6]],
    quake:[[1,.5,v=>{v.tone(74,{to:123,over:.18,type:'triangle',attack:.03,hold:.05,length:.08,level:.4});v.air(500,{to:1400,q:1.4,swell:.17,length:.04,level:.4});click(v,.0,250,.2)},undefined,.4],
      [13,.85,domino(2),strong(0),.7],[18,.87,domino(3),strong(1),.8],[25,.92,domino(5),strong(2),1]],
    hoist:[[1,.8,v=>{v.ring(330,plate,{length:.14,level:.13});v.ring(247,plate,{at:.055,length:.16,level:.13});slide(v,.02,.08,.4)},undefined,.4],[3,1,swing(1,6)]],
    hoist2:[[1,.62,v=>{click(v,0,280,.4);v.ring(196,plate,{length:.2,level:.12});horn(v,73.4,147,{at:.05,over:.26,hold:.08,length:.18,level:.24})},undefined,.8],
      [19,1,swing(2,8,'kick'),strong(0)],[28,1,swing(2,9,'kick'),strong(1)],[42,1,swing(2,9,'kick'),strong(2)]],
    push:[[1,.7,v=>{slide(v,0,.11,.5);v.ring(294,plate,{at:.02,length:.1,level:.09});v.ring(294,plate,{at:.075,length:.1,level:.09})},undefined,.4],[9,1,swing(1,5)],
      [23,.7,v=>click(v,0,420,.42),f=>f.touch,.3]],
    board:[[1,.65,v=>{for(let i=0;i<4;i++)click(v,.02+i*.09,300*1.19**i,.26);horn(v,73.4,98,{at:.38,over:.22,hold:.26,length:.3,level:.26})},undefined,1.2],[6,1,swing(2,6)]],
    // The pieces come up while the two still stand in the first blow.
    board2:[[1,.55,(v,{root})=>{for(let i=0;i<5;i++){slide(v,.08+i*.045,.07,.42);click(v,.17+i*.05,pitch(root+[12,16,19,24,28][i]),.22)}v.tone(55,{to:92,over:.3,attack:.04,length:.12,level:.3});v.air(160,{type:'lowpass',swell:.28,length:.12,level:.5})},undefined,.7],
      ...beats.map((at,i)=>[at-1,.8,move(i),undefined,.6]),
      // Solved: the light runs out over the board.
      [solved,.62,(v,{root})=>{[24,28,31,36,40,43,48].forEach((n,i)=>v.ring(pitch(root+n),plate,{at:i*.032,attack:.002,length:.5,level:.085}));v.air(900,{to:6500,q:1.2,swell:.24,length:.22,level:.4})},undefined,1],
      ...[0,1].map(i=>[stamps[i],.8,(v,{root})=>{stomp(v,.85);v.crumbs(6,{at:.03,over:.16,low:1400,high:3300,q:7,length:.05,level:.8,early:1});for(const n of [0,7,12])horn(v,pitch(root+n+i*5),pitch(root+n+i*5),{at:.02,hold:.05,length:.16,level:.10})},undefined,.8]),
      [stamps[2]-9,1,swing(2,9,'kick')],
      [stamps[2],.92,(v,{root})=>{
        stomp(v,1);v.tone(70,{to:27,length:.9,level:.34});v.crumbs(22,{at:.05,over:.6,low:700,high:3600,q:3,length:.035,level:.7,early:1.4})
        for(const n of [12,19,24,28,31])v.tone(pitch(root+n),{at:.03,type:'sawtooth',attack:.008,hold:.34,length:.5,level:.10},v.sweep('lowpass',900,{to:4200,over:.12}));
        [36,40,43,48].forEach((n,i)=>v.ring(pitch(root+n),plate,{at:.05+i*.055,length:.6,level:.07}))
      },undefined,1.6]],
  },
}
