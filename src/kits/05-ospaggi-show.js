// Ospaggi walks to a double bass. Around him there are claws, a tail that he hides
// under his coat, paw prints, the strings he leans against, and a shadow that has
// ears and eyes of its own.
import {arc,blend,burst,clamp,fade,fill,glow,ink,noise,out,pale,picture,polygon,ripple,shard,smooth,tau} from '../arena-brushes.js'
import {gapOf} from '../contact.js'
import {cues} from '../sound-effects.js'
import {pitch} from '../sound-voice.js'
import {cuts,linger,portrait,snap} from './05-ospaggi.js'

const {abs,atan2,cos,hypot,max,min,sin,PI}=Math
const dusk='#9288b2', violet='#cf94ff', fur='#efeafb', shade='#b4a7d8', gut='#f0dfae', eye='#ffe23c', black='#120c26'

// Three claws side by side. The stroke begins at x, y and runs `long` metres along
// `turn`, `u` of it is done.
function claws(c,x,y,turn,long,u,{alpha=1,bend=.20,apart=.13,wide=.075,color=violet}={}){
  if(alpha<=0||u<=0)return
  c.save();c.translate(x,y);c.rotate(turn);c.globalAlpha=alpha
  for(const [paint,grow,e] of [[ink,.036,.030],[color,0,0],['#fff4ff',-wide*.55,-.05]]){
    c.fillStyle=paint
    for(let i=-1;i<=1;i++){
      const l=long*(i?.80:1)*u,x0=long*(i?.09:0),y0=i*apart,w=wide*(i?.85:1)+grow,h=bend*long*u
      c.beginPath();c.moveTo(x0-e,y0-e*bend)
      c.quadraticCurveTo(x0+l*.55,y0+h+w,x0+l+e,y0-e*bend)
      c.quadraticCurveTo(x0+l*.45,y0+h-w,x0-e,y0-e*bend)
      c.fill()
    }
  }
  c.restore()
}
// The print of a paw that walks along x. `flat` 1 looks at it from above.
function paw(c,color,x,y,s,alpha,{flat=.34,turn=0}={}){
  if(alpha<=0)return
  c.save();c.translate(x,y);c.scale(1,flat);c.rotate(turn);c.globalAlpha=alpha;c.fillStyle=color
  // One pad with three lobes, four toes.
  c.beginPath()
  for(const [px,py,rx,ry] of [[-.22,.20,.21,.19],[-.22,-.20,.21,.19],[.02,0,.24,.24],[.22,.42,.17,.12],[.46,.16,.18,.12],[.46,-.16,.18,.12],[.22,-.42,.17,.12]]){
    c.moveTo((px+rx)*s,py*s);c.ellipse(px*s,py*s,rx*s,ry*s,0,0,tau)
  }
  c.fill();c.restore()
}
// The points of something that bends: `angle` tells its way at every share of it.
// It does not go below `low`.
function bent(x,y,long,angle,low=-9,n=11){
  const points=[[x,y]]
  for(let i=1;i<=n;i++){
    const a=angle((i-.5)/n)
    x+=cos(a)*long/n;y=max(low,y+sin(a)*long/n)
    points.push([x,y])
  }
  return points
}
// The tail along such points. `puff` makes the hair stand on end, `from` and `to`
// are the pieces that are wanted: a part of it may lie behind him.
function tail(c,points,{wide=.115,puff=0,alpha=1,from=0,to=points.length-1}={}){
  if(alpha<=0)return
  const n=points.length-1,girth=i=>wide*(.62+.55*sin(PI*min(1,(i/n)*.62+.22)))*(i>n-1?.72:1)*(1+.30*puff)
  // A part that goes on from one behind him begins flush with it.
  const line=(paint,grow,dy=0,first=from)=>{
    c.strokeStyle=paint
    for(let i=first;i<to;i++){
      c.lineCap=from&&i===from?'butt':'round'
      c.lineWidth=max(.01,girth(i+.5)+grow)
      c.beginPath();c.moveTo(points[i][0],points[i][1]+dy);c.lineTo(points[i+1][0],points[i+1][1]+dy);c.stroke()
    }
  }
  const spikes=(paint,grow)=>{
    c.fillStyle=paint
    for(let i=max(1,from);i<=to;i++)for(const s of [-1,1]){
      const [ax,ay]=points[i-1],[bx,by]=points[min(n,i+1)],a=atan2(by-ay,bx-ax)+s*(i===n?.5:1.15),l=puff*(.15+.07*noise(i*3+s))
      shard(c,points[i][0],points[i][1],a,girth(i)*.4+l+grow,.055+grow*.6)
    }
  }
  c.globalAlpha=alpha
  if(puff>.05)spikes(ink,.035)
  line(ink,.050)
  if(puff>.05)spikes(fur,0)
  line(shade,0);line(fur,-.040,.012)
  // Its tip is the colour of the dusk.
  if(to>n-1)line(dusk,.004,0,max(from,n-2))
  c.lineCap='butt'
}
// Two eyes that need no light. `open` from 0 to 1.
export function eyes(c,x,y,s,{open=1,alpha=1,apart=1.15,edge=black}={}){
  if(alpha<=0)return
  c.save();c.translate(x,y);c.globalAlpha=alpha
  for(const side of [-1,1]){
    const lid=max(.06,open),almond=(paint,g)=>{
      c.fillStyle=paint;c.beginPath();c.moveTo(-s*.5*g,s*.12*side*g)
      c.quadraticCurveTo(0,s*.52*lid*g,s*.5*g,-s*.12*side*g);c.quadraticCurveTo(0,-s*.46*lid*g,-s*.5*g,s*.12*side*g);c.fill()
    }
    c.save();c.translate(side*s*apart*.5,0)
    if(edge)almond(edge,1.36)
    almond(eye,1)
    if(open>.3){c.fillStyle=black;polygon(c,6,0,s*.02,s*.075,s*.27*lid,PI/2);c.fill()}
    c.restore()
  }
  c.restore()
}
// How he looks when nothing is left of him but the outline, 1.9 metres high.
let outline
function ghost(c,x,alpha,{squeeze=1,lean=0,floor=0}={}){
  if(alpha<=0)return
  outline||=picture(240,300,p=>{
    const shape=()=>{
      p.beginPath()
      // From the left ear over the head, down the hair, the narrow waist, two legs.
      const points=[[96,34],[100,8],[117,24],[131,23],[146,6],[151,34],[154,58],[146,84],[166,92],[186,116],[205,104],[211,116],[190,140],[160,124],
        [150,160],[156,190],[196,226],[193,288],[218,294],[172,297],[168,234],[128,206],[96,240],[66,294],[34,297],[50,284],[72,226],[104,184],[108,150],[92,128],[84,158],[70,152],[78,108],[92,88],[84,62]]
      points.forEach(([px,py],i)=>i?p.lineTo(px,py):p.moveTo(px,py));p.closePath()
    }
    p.lineJoin='round';shape();p.strokeStyle='#cdbdf2';p.lineWidth=9;p.stroke();p.fillStyle='#2a2150';p.fill()
  })
  c.save();c.translate(x,floor);c.transform(squeeze,0,lean,1,0,0);c.scale(1,-1);c.globalAlpha=alpha
  c.drawImage(outline,-.80,-1.90,1.52,1.90)
  c.restore()
}
// Metres that he has covered on the floor since the move began, by the rules.
const covered=(skill,t)=>skill.travel.reduce((x,[from,to,dx])=>x+dx*smooth((t-from)/(to-from)),0)
// Where claws go in. They do not pass somebody who stands there, not even for the one
// tick that a guard takes to feel them.
const skin=({edge,f,foe},n)=>{
  const far=edge(n),gap=(foe.x-f.x)*f.face-.14
  return gap>.2&&foe.lift<.5?min(far,gap):far
}

const moves={
  softly(d){
    const {c,t,behind,k,high,skill,calm,tick}=d,[[,lean],[go,arrive]]=skill.travel,at=skill.hits[0].at,here=covered(skill,t)
    if(behind){
      // He leans into the strings of a bass until they throw him back in.
      const on=fade(t,1,4,at+16),free=t-go-1,back=covered(skill,lean)
      if(on){
        const pull=free<0?smooth(t/lean)*(.20-back*.55):0,rest=-.30+back*.45-here
        const swing=free<0?0:.17*Math.exp(-free*.13)*(calm?0:cos(tick*2.1))
        for(let i=0;i<3;i++){
          const x=rest-i*.085,bow=-pull*(1-i*.10)+swing*(1-i*.2),string=(paint,w,b=bow)=>{
            c.strokeStyle=paint;c.lineWidth=w;c.beginPath();c.moveTo(x,.02);c.quadraticCurveTo(x+b*2,1.12,x,2.24);c.stroke()
          }
          c.globalAlpha=on;string(ink,.046);string(gut,.024+.006*i)
          if(free>=0&&!calm){c.globalAlpha=on*.35;string(gut,.02,-bow)}
        }
      }
      // Whoever swings now hits what he has left standing there.
      const stays=fade(t,2,4,go+9)
      ghost(c,-here,.62*stays,{squeeze:1+.02*max(0,t-go)})
      if(stays)eyes(c,.10-here,1.58,.13,{open:clamp((go+6-t)/5),alpha:stays,edge:null})
      return
    }
    // Soft feet on the way in.
    const run=covered(skill,go)
    for(let i=0,x=run+.18;x<covered(skill,arrive)-.10;i++,x+=.27){
      const passed=t-go-(arrive-go)*(.30+.6*(x-run)/(covered(skill,arrive)-run))
      paw(c,'#e9dcff',x-here,.03+(i%2)*.055,.15,.85*clamp(passed/2)*clamp((22-passed)/12))
    }
    if(k(0)){
      const big=[.78,.92,1.12][d.force]
      claws(c,max(.30,skin(d,0)-big*.56),high(0)+.13,-.30,big,out((t-at+1.6)/2.4),{alpha:k(0),wide:.075+.012*d.force,apart:.13+.025*d.force,bend:.24})
    }
  },
  claws(d){
    const {c,t,behind,k,high,skill,force}=d,last=skill.hits.length-1,at=skill.hits[last].at
    if(behind){
      // A wound-up paw before the push.
      const load=fade(t,at-8,at-3,at)
      if(load){c.globalAlpha=load*.6;glow(c,.1,1.15,.55,violet+'88')}
      return
    }
    const ways=[[-.72,-.18,.24],[-2.55,.40,.18],[.62,-.24,-.24],[-2.2,.38,.30]]
    for(let i=0;i<last;i++){
      const on=k(i)
      if(!on)continue
      const [turn,dx,dy]=ways[i%4],long=[.52,.60,.82][force],x=skin(d,i)
      claws(c,x+dx,high(i)+dy,turn,long,out((t-skill.hits[i].at+1.4)/2),{alpha:on,apart:.11+.03*force,wide:.060+.016*force,bend:i%2?-.24:.24})
      d.text('냥',x-.34+.30*(i%2),high(i)+.52+.10*(i%3),.17+.03*force,{color:'#ffffff',edge:'#3a2a63',width:20,alpha:on,turn:i%2?.18:-.16})
    }
    // Both paws at once: what stays is their print.
    const on=k(last)
    if(on){
      const x=skin(d,last)+.06,y=high(last)-.02,s=.38*(1.35-.35*out((t-at+1)/3))*(force===2?1.25:1)
      for(const [paint,dx] of [[ink,-.020],[ink,.020],[violet,0]])paw(c,paint,x+dx,y-abs(dx)*.6,s,on,{flat:1,turn:PI/2-.12})
      burst(c,violet,x,y,(t-at)/9,{count:8,size:.62,from:-1.1,to:1.1,width:.03})
    }
  },
  pounce(d){
    const {c,t,behind,skill,at,floor,f}=d,[[up,rise,forward,weight]]=skill.leap,n=t-up,air=2*rise/weight
    if(!behind)return
    if(n>0&&n<air+14){
      // Prints in the air, as if there were steps.
      const way=m=>[forward*m,rise*m-weight*m*m/2],now=min(n,air),[x]=way(now),y=f.lift
      for(let m=2,i=0;m<now-3;m+=5,i++){
        const [px,py]=way(m),[qx,qy]=way(m+1),gone=clamp((30-(now-m)-max(0,n-air)*2)/16),tilt=atan2(qy-py,qx-px)
        for(const [paint,dy] of [[ink,-.022],['#e9dcff',0]])paw(c,paint,px-x,py-y+.04+(i%2)*.13+dy,.25,gone*.95,{flat:.66,turn:tilt})
      }
      ripple(c,dusk,-x,n/14,{size:.55,width:.035})
    }
    const on=fade(t,5,9,up+air+11),[hx,hy]=at('hip'),sway=n/air
    tail(c,bent(hx-.10,max(floor+.10,hy+.02),.92,s=>PI-.25+.9*sway-(1.5-2.6*sway)*s+.35*sin(s*4+d.tick*.16),floor+.07),{alpha:clamp(on*2)})
  },
  pounce2(d){
    const {c,t,behind,k,at,skill,floor}=d,[,[go,vy,vx]]=skill.leap,way=atan2(vy,vx),on=k(0)&&t>=go?k(0):0
    if(behind){
      const [hx,hy]=at('hip')
      if(t<22)tail(c,bent(hx-.08,max(floor+.10,hy+.04),.86,s=>(t<go?2.3-1.6*s:way+PI-.10-.5*s)+.2*sin(s*5+d.tick*.3),floor+.07),{alpha:clamp((22-t)/5)})
      if(t>16)ripple(c,violet,.35,(t-17)/14,{size:.75,width:.05})
      return
    }
    if(!on)return
    // Two paws, one tear down the air. It ends where they are.
    const [rx,ry]=at('rightHand'),[lx,ly]=at('leftHand'),long=(1.15+.12*d.force)*clamp((t-go+.6)/2.2)
    claws(c,(rx+lx)/2+cos(way)*.10-cos(way)*long,(ry+ly)/2+sin(way)*.10-sin(way)*long,way,long,1,{alpha:on,bend:.16,apart:.19,wide:.105})
  },
  pounce3(d){
    const {c,t,behind,at,skill,floor}=d,land=skill.land
    if(behind){
      const [hx,hy]=at('hip'),down=t<land
      if(down)fill(c,shade,()=>{for(let i=0;i<4;i++){c.globalAlpha=.55;shard(c,-.24+i*.15,1.5+.25*(i%2),PI/2,.55+.3*noise(i),.012)}})
      tail(c,bent(hx-.08,max(floor+.10,hy),.88,s=>down?1.9-.7*s:2.75-2.3*s),{alpha:clamp((18-t)/4)})
      return
    }
    if(t<land)return
    const u=(t-land)/10,[x,y]=at('head')
    for(const s of [-1,1])paw(c,'#e9dcff',s*.30+.04,floor+.03+(s<0?.05:0),.17,.9*(1-u))
    d.text('쉿',x+.40,y+.12+.06*u,.20,{color:'#ffffff',edge:'#3a2a63',width:20,alpha:min(1,(1-u)*2.5),turn:.12})
  },
  shadow(d){
    const {c,t,behind,skill,f,foe}=d,[from,to]=skill.vanish,[[at,where,distance]]=skill.warp
    if(!behind)return
    // Where he will come up, by the same sum as the rules.
    const side=Math.sign(foe.x-f.x)||f.face,gap=gapOf(f,foe)+distance
    const goal=clamp(where==='behind'?foe.x+side*gap:where==='front'?foe.x-side*gap:f.x-side*distance,-5.5,5.5)
    const u=smooth((t-from-4)/(to-from-8)),x=t<at?(goal-f.x)*f.face*u:0,way=t<at?Math.sign((goal-f.x)*f.face)||1:1
    const pool=min(1,t/from)*clamp((to+13-t)/9),sunk=clamp((t-from)/5),risen=clamp((t-to+4)/5)
    if(pool<=0)return
    const stretch=1+.45*sin(PI*u)
    c.globalAlpha=.92*pool
    fill(c,black,()=>{polygon(c,16,x,.015,.52*pool*stretch,.095*pool);c.fill()})
    c.globalAlpha=pool;arc(c,dusk,x,.015,.52*pool*stretch,.095*pool,.016)
    // While he is under the floor the ears stick out of it, and the eyes look ahead.
    const under=t>=from&&t<to+1
    if(under){
      const h=max(.11,.98*max(1-out(sunk),out(risen)*(risen<1?1:0))),w=.40-.10*clamp(h-.2)
      c.globalAlpha=1
      for(const [paint,g] of [[dusk,.022],[black,0]])fill(c,paint,()=>{
        c.beginPath();c.moveTo(x-w-g,.02-g);c.quadraticCurveTo(x-w*.72-g,h+g,x-.02,h+g);c.quadraticCurveTo(x+w*.72+g,h+g,x+w+g,.02-g);c.fill()
        for(const s of [-1,1]){c.beginPath();c.moveTo(x+s*.05,h*.93);c.lineTo(x+s*.19+s*g*.4,h+.17+g*1.6);c.lineTo(x+s*.27+s*g,h*.80);c.fill()}
      })
      eyes(c,x+way*.07,h*.62+.01,.15,{open:h>.2?1:.55,edge:null})
      if(h<.2)d.text('스윽',x-way*.72,.20,.15,{color:'#e9dcff',edge:'#241a44',width:20,alpha:.9*sin(PI*u)})
    }
  },
  hairpin(d){
    const {c,t,behind,skill,at,force,calm,tick}=d,{from,to}=skill.parry
    // The hair stands for exactly as long as it answers a blow.
    const up=clamp((t-from+2)/2)*clamp((to+2-t)/2),[hx,hy]=at('hip'),[sx,sy]=at('head'),shiver=calm?0:.012*(tick%4<2?1:-1)
    if(behind){
      const on=clamp(t/4)*clamp((skill.frames-t)/9)
      tail(c,bent(hx-.10,hy+.02,.98+.10*up,s=>PI-.75-up*.55-(.9-.5*up)*s+shiver*6*s),{puff:up,alpha:clamp(on*2),wide:.115+.02*up})
      if(!up)return
      // From the neck to the coat tails, longer where the back is highest.
      const n=11,line=s=>[sx-.16+(hx-.13-sx+.16)*s,sy-.02+(hy+.10-sy+.02)*s+.17*sin(PI*s)]
      for(const [paint,g,rows] of [[ink,.032,1],[violet,.0,force===2?1:0],[fur,0,1]])if(rows)fill(c,paint,()=>{
        for(let i=0;i<n;i++){
          const s=i/(n-1),[x,y]=line(s),a=1.05+1.35*s+shiver*3*(i%2?1:-1),l=(.17+.17*sin(PI*s)+.05*noise(i))*up
          shard(c,x,y-.05,a,l+g+(paint===violet?.15:paint===ink&&force===2?.15:0),.052+g*.7)
        }
      })
      return
    }
    d.text('하악',sx+.50,sy+.22,.24+.03*force,{color:'#ffffff',edge:'#3a2a63',width:20,alpha:clamp((t-from+1)/2)*clamp((from+15-t)/6),turn:.10+shiver*2})
  },
  hairpin2(d){
    const {c,t,behind,k,skill}=d,at=skill.hits[0].at
    if(behind){
      // The blow has met a shadow and a handful of hair.
      ghost(c,0,.6*clamp((at-t)/5),{squeeze:1+.05*t})
      fill(c,fur,()=>{for(let i=0;i<12;i++){
        const u=t/(16+8*noise(i)),a=i*tau/12+noise(i*5)
        if(u<1){c.globalAlpha=1-u;shard(c,cos(a)*(.2+.75*out(u)),1.25+sin(a)*(.2+.6*out(u))-.4*u*u,a+t*.12,.17,.022)}
      }})
      return
    }
    claws(c,.40,.20,PI/2-.16,1.92,out((t-at+1.8)/3),{alpha:k(0),bend:-.17,apart:.21,wide:.11})
  },
  tail(d){
    const {c,t,behind,k,skill,at}=d,hit=skill.hits[0],[hx,hy]=at('hip')
    // It comes round on the far side, the tip after the root, and lies along the
    // floor for as long as it can trip somebody. Then the same way back.
    const come=smooth((t-5)/(hit.at-5)),gone=smooth((t-hit.to-1)/11),way=come*(1-gone),far=hit.box[1]
    const long=(.55+(far-.45)*come)*(1-.55*gone),points=[]
    for(let i=0;i<=12;i++){
      const s=i/12,a=PI*(1-clamp(way*1.55-s*.55)),r=long*s
      points.push([hx-.05+cos(a)*r,max(.065,(hy-.05)*(1-s)**2.4+.065+.17*sin(a)*r+.03*sin(s*7+t*.5)*(1-k(0)))])
    }
    const on=clamp((t-2)/3)*clamp((skill.frames-t)/5),front=way>.9
    if(behind){
      const run=clamp((come-.1)*1.4)*(t<hit.at?1:k(0))
      if(run>0){c.globalAlpha=.8*run;arc(c,violet,hx,.05,far*.86*come,far*.16*come,.055,PI*(1-come),PI);c.globalAlpha=.7*run;arc(c,pale,hx,.05,far*.93*come,far*.17*come,.020,PI*(1-come*.9),PI)}
      tail(c,points,{alpha:on,to:front?5:12})
      return
    }
    if(front)tail(c,points,{alpha:on,from:4})
    if(k(0)){
      c.globalAlpha=k(0)
      fill(c,pale,()=>{for(let i=0;i<4;i++)shard(c,far-.02-i*.30,.17+.05*(i%2),PI-.12,.26,.014)})
    }
  },
  turn(d){
    const {c,t,behind,k,high,skill,at}=d,hit=skill.hits[0].at,come=clamp((t-8)/(hit-8)),[hx,hy]=at('rightHand')
    // The sleeve draws a ring around him: the far half while he turns, the near
    // end of it, thick as a scythe, where it lands.
    const y=high(0)-.02,on=t<hit?clamp((t-8)/3):k(0)
    // Thin where it comes from, thick at the front.
    const crescent=()=>{
      const wide=max(.55,skin(d,0))
      c.globalAlpha=k(0)
      for(const [paint,grow,back] of [[ink,.055,.05],[violet,0,0],['#fff4ff',-.075,-.08]])fill(c,paint,()=>{
        c.beginPath()
        for(let i=0;i<=10;i++){const a=2.1-back+(-2.75+back*1.6)*i/10,r=1+grow*.6;c.lineTo(cos(a)*wide*r,y+sin(a)*.30*r)}
        for(let i=10;i>=0;i--){const a=2.1-back+(-2.75+back*1.6)*i/10,w=(.15+grow)*sin(PI*min(1,i/10*.72+.02));c.lineTo(cos(a)*(wide-w*1.4),y+sin(a)*.30-w*(.9))}
        c.fill()
      })
    }
    if(behind){
      if(on)for(const [paint,w,dy] of [[ink,.080,0],[violet,.048,0],[pale,.016,.010]]){c.globalAlpha=on*.9;arc(c,paint,0,y+dy,.86,.19,w,max(PI-PI*come,.0),PI)}
      if(k(0))crescent()
      return
    }
    // A snap of the fingers while he turns away.
    const snap=t-4
    if(snap>0&&snap<13){
      const x=.42-covered(skill,t)+covered(skill,5),z=1.42,u=snap/13
      fill(c,pale,()=>{for(let i=0;i<3;i++){c.globalAlpha=1-u;const a=.55+i*.55;shard(c,x+.06+cos(a)*(.07+.12*u),z+.05+sin(a)*(.07+.12*u),a,.13*(1-u*.5),.020)}})
      d.text('딱',x+.24,z+.30,.19,{color:'#ffffff',edge:'#3a2a63',width:20,alpha:min(1,(1-u)*2),turn:-.14})
    }
    if(!k(0))return
    // In front of him there is only the edge that has gone past his knuckles, so that
    // one sees the hand that strikes.
    c.save();c.beginPath();c.rect(hx+.03,y-1,3,2);c.clip();crescent();c.restore()
    // The cuff link is the last thing one sees.
    fill(c,'#ff5a6e',()=>{polygon(c,4,hx-.10,hy+.02,.05,.05);c.fill()});fill(c,pale,()=>{for(let i=0;i<4;i++)shard(c,hx-.10,hy+.02,i*PI/2+.785,.17,.014)})
  },
  nine(d){
    const {c,t,behind,k,high,skill}=d,go=skill.travel[0]
    if(!behind){
      if(k(0))claws(c,max(.24,skin(d,0)-.62),high(0)+.34,-.52,1.15,out((t-skill.hits[0].at+1.6)/2.4),{alpha:k(0),wide:.10,apart:.16,bend:.20})
      return
    }
    if(t>go[0]-3&&t<go[1])paw(c,'#e9dcff',-.30,.04,.2,.5)
  },
  nine2(d){
    const {c,t,behind,foe,f,k,calm,at}=d,reach=(foe.x-f.x)*f.face,torn=since(d)
    // Where he stands beside himself, as the clip has it.
    const aside=t<77?0:-.42*(1-smooth((t-148)/22))
    if(behind){
      // Nothing moves in the silence but the tip of his tail, twice in a bar.
      const on=fade(t,90,97,150),[hx,hy]=at('hip')
      if(on){
        const beat=torn>=0&&torn<30?1.1:calm?.2:.75*sin((t-96)*PI/18)
        tail(c,bent(hx+aside+.10,hy+.02,.95,s=>-.9+2.6*s+beat*s*s,.07),{alpha:clamp(on*2)})
      }
      return
    }
    // Every scratch leaves a line that is still closed.
    const cx=torn<0?reach:gapOf(f,foe)*1.24,cy=(torn<0?foe.lift||0:.10)+1.16
    beats.forEach((beat,i)=>{
      const [dx,dy,turn,long]=marks[i],cut=cuts[i-1],way=cut?cut.way:1
      // The first one is seen here for the ticks in which it holds them both.
      const on=cut?k(i-1):clamp((5-t)/3)
      if(on){
        const l=1.35,a=way>0?-turn:PI+turn
        claws(c,cx+dx-cos(a)*l*.5,cy+dy-sin(a)*l*.5,a,l,out((t-beat+1.6)/2.6),{alpha:on,wide:.095,apart:.17,bend:way*.16})
      }
      const age=torn<0?0:torn,open=torn<0?0:out(age/5)*clamp((30-age)/14)
      if(t<beat+2||torn>=30)return
      c.save();c.translate(cx+dx,cy+dy);c.rotate(-turn*way)
      const l=long*(1+open*.75),w=.010+.050*open
      for(const [paint,g] of [[ink,.022+.012*open],[open?'#ffb84d':'#e9dcff',0],...open?[['#fffbe8',-.020*open]]:[]]){
        c.fillStyle=paint;c.globalAlpha=torn<0?.95:clamp((30-age)/8)
        c.beginPath();c.moveTo(-l/2-g,0);c.quadraticCurveTo(0,(w+g)*2,l/2+g,0);c.quadraticCurveTo(0,-(w+g)*2,-l/2-g,0);c.fill()
      }
      c.restore()
    })
    if(torn<0)return
    // One dry snap.
    const [hx,hy]=at('leftHand'),x=hx+aside,u=torn/26
    burst(c,'#fff4c8',cx,cy,torn/22,{count:18,size:1.9,width:.05})
    if(u>=1)return
    fill(c,'#fff4c8',()=>{for(let i=0;i<5;i++){const a=1.35+i*.42;c.globalAlpha=1-u;shard(c,x+cos(a)*(.12+.14*u),hy+.08+sin(a)*(.12+.14*u),a,.22*(1-u*.5),.03)}})
    d.text('딱',x+.40,hy+.16+.06*out(u*3),.36,{color:'#ffffff',edge:'#3a2a63',width:20,alpha:min(1,(1-u)*2.5),turn:.14})
  },
}
// Ticks since he has snapped his fingers. The blow holds the two of them for the
// first twenty.
function since({state,frame,t,part='nine2'}){
  const now=frame??t
  return part!=='nine2'||now<snap?-1:now<snap+1?20-min(20,state.stop):20+now-snap
}
// Where on the other one the nine lines are: x, y, slant, length.
const marks=[[-.04,.10,.5,.62],[.06,-.16,-.7,.60],[-.02,.30,.15,.50],[.02,.02,1.15,.70],[.05,-.34,.35,.56],[-.05,.20,-.35,.62],[.03,-.05,-1.05,.66],[0,-.48,-.12,.50],[.01,.06,.0,.80]]

// ---------------------------------------------------------------------- the night
// A town on a slope, nine houses with a window each, and over it a night that is
// only a cloth. The lamps go out, two eyes stay. Every scratch wakes a window and
// calls a cat to the ridge above it, and leaves its line in the dark. Then he snaps
// his fingers, and all nine lines open.
const nights=['#1b1440','#31266e','#7a69c2'], amber='#ffd267', dawn='#fff3cf'
const counted=['하나','둘','셋','넷','다섯','여섯','일곱','여덟','아홉']
// Frames of nine2 at which a scratch lands; the first one is over when it begins.
const beats=[-3,...cuts.map(cut=>cut.at)]
// Where the houses stand, in the order in which they wake: [share of half the
// width, height of the ridge, breadth, row]. The side is the one he comes from.
const wide=[[-.56,226,150,1],[.60,232,146,1],[-.42,150,138,0],[.44,144,132,0],[.80,136,140,0],[-.78,142,146,0],[.95,214,150,1],[-.94,208,150,1],[0,122,104,0]]
const tall=[[-.62,262,104,2],[.66,256,100,2],[-.30,196,100,1],[.34,190,100,1],[.80,168,96,0],[-.80,160,96,0],[.42,118,92,0],[-.36,110,92,0],[.02,66,80,0]]

// Everything that never moves is painted once for a width. There is room for a wide
// and an upright window, so turning a phone and back paints nothing twice.
const still=new Map()
function painted(key,w,h,paint){
  if(!still.has(key)){
    if(still.size>23)still.delete(still.keys().next().value)
    still.set(key,picture(Math.ceil(w*1.6),Math.ceil(h*1.6),c=>{c.scale(1.6,1.6);paint(c)}))
  }
  return still.get(key)
}
const poly=(c,color,points)=>{c.fillStyle=color;c.beginPath();for(const [x,y] of points)c.lineTo(x,y);c.closePath();c.fill()}
function house(c,[x,y,w,row],i){
  const h=w/2,r=w*.62,eave=y+r,[wall,roof,edge]=[['#3a2f78','#251c54','#7f6fca'],['#33286c','#1f1749','#7464c0'],['#2c2260','#1a133f','#6a5ab4']][row]
  const side=i%2?1:-1,cx=x+side*h*.50
  // The chimney, the wall under the gable, two beams of roof that meet.
  poly(c,roof,[[cx-9,y+r*.72],[cx-9,y+r*.12],[cx+9,y+r*.12],[cx+9,y+r*.72]]);poly(c,edge,[[cx-12,y+r*.12],[cx-12,y+r*.02],[cx+12,y+r*.02],[cx+12,y+r*.12]])
  poly(c,wall,[[x-h*.84,470],[x-h*.84,eave-4],[x,y+6],[x+h*.84,eave-4],[x+h*.84,470]])
  poly(c,'#ffffff12',[[x-h*.84,470],[x-h*.84,eave-4],[x,y+6],[x,470]])
  poly(c,roof,[[x-h*1.08,eave+8],[x,y-3],[x+h*1.08,eave+8],[x+h*.92,eave+17],[x,y+w*.17],[x-h*.92,eave+17]])
  c.strokeStyle=edge;c.lineWidth=2.4;c.lineJoin='round';c.beginPath();c.moveTo(x-h*1.08,eave+8);c.lineTo(x,y-3);c.lineTo(x+h*1.08,eave+8);c.stroke()
  // Rows of tiles on the beams, small shutters that stay closed.
  c.strokeStyle='#00000055';c.lineWidth=1.6;c.beginPath()
  for(let k=1;k<7;k++)for(const s of [-1,1]){const u=k/7;c.moveTo(x+s*h*1.08*u,y-3+(r+11)*u);c.lineTo(x+s*(h*.92*u),y+w*.17+(r+17-w*.17)*u)}
  c.stroke()
  for(const s of [-1,1]){poly(c,roof,[[x+s*h*.46-9,eave+30],[x+s*h*.46+9,eave+30],[x+s*h*.46+9,eave+54],[x+s*h*.46-9,eave+54]])}
  pane(c,x,y,w,'#17103a',edge)
}
// The window under the gable: a round top, a cross.
const sill=(y,w)=>y+w*.46
function pane(c,x,y,w,glass,frame,grow=0){
  const a=w*.115+grow,b=w*.15+grow,m=sill(y,w)
  const shape=g=>{c.beginPath();c.moveTo(x-a-g,m+b+g);c.lineTo(x-a-g,m-b*.3);c.quadraticCurveTo(x-a-g,m-b-g,x,m-b-g);c.quadraticCurveTo(x+a+g,m-b-g,x+a+g,m-b*.3);c.lineTo(x+a+g,m+b+g);c.closePath();c.fill()}
  c.fillStyle=frame;shape(3);c.fillStyle=glass;shape(0)
  c.fillStyle=frame;c.fillRect(x-1.3,m-b,2.6,b*2);c.fillRect(x-a,m-1.3+b*.1,a*2,2.6)
}
// Five ways for a cat to sit on a roof, and what they all do when the night tears.
const cat=[
  o=>{o.oval(0,-15,12,16);o.oval(0,-37,9.5,8.5);o.ears(0,-42,6.5);o.tail([[10,-4],[24,-2],[26,-16]])},
  o=>{o.oval(-2,-14,11,15,-.35);o.oval(-9,-33,9,8);o.ears(-9,-38,6);o.leg(-9,-2,-10,-14);o.tail([[8,-5],[20,2],[22,20]])},
  o=>{o.oval(2,-9,21,10);o.oval(-17,-17,9,8);o.ears(-17,-22,6);o.tail([[20,-7],[33,-3],[34,-16]])},
  o=>{o.oval(0,-19,18,8,.06);o.oval(-19,-28,8.5,7.5);o.ears(-19,-33,5.8);for(const x of [-13,-7,9,14])o.leg(x,-1,x,-17);o.tail([[16,-22],[27,-34],[21,-50]])},
  o=>{o.oval(1,-15,11,16,.22);o.oval(5,-36,9.5,8.5);o.ears(5,-41,6.5);o.leg(12,-22,9,-31);o.tail([[-9,-4],[-24,-3],[-25,-17]])},
  o=>{o.oval(-1,-25,16,9);o.oval(-6,-31,9,7);o.oval(-19,-24,8.5,7.5);o.ears(-19,-29,5.8);for(const [x,q] of [[-15,-11],[-9,-8],[9,8],[15,12]])o.leg(x,-1,q,-22);o.tail([[13,-26],[21,-44],[15,-60]],8);o.hair()},
]
const looks=[[0,-37],[-11,-33],[-19,-17],[-21,-28],[6,-36],[-21,-24]]
const sitting=pose=>painted('cat'+pose,96,100,c=>{
  c.translate(48,74);c.lineCap='round'
  for(const [color,g] of [['#b9a8f2',1.7],['#0e0924',0]]){
    c.fillStyle=c.strokeStyle=color
    cat[pose]({
      oval(x,y,rx,ry,turn=0){c.beginPath();c.ellipse(x,y,rx+g,ry+g,turn,0,tau);c.fill()},
      ears(x,y,s){for(const k of [-1,1]){c.beginPath();c.moveTo(x+k*s*.2-g,y+4);c.lineTo(x+k*s*1.15,y-s*1.35-g*1.6);c.lineTo(x+k*(s*1.5+g),y+5);c.fill()}},
      leg(x,y,a,b){c.lineWidth=5+g*2;c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke()},
      tail([a,b,e],w=5){c.lineWidth=w+g*2;c.beginPath();c.moveTo(...a);c.quadraticCurveTo(...b,...e);c.stroke()},
      hair(){for(let i=0;i<9;i++){const a=-2.8+i*.27;shard(c,-2+cos(a)*12,-27+sin(a)*7,a,13+g*2,5+g)}},
    })
  }
})
// One line in the dark, from above to below. `open` tears it apart, `u` of it has
// been drawn.
function slit(c,[x,y,turn,long,bend,broad],u,open,seed,fresh){
  c.save();c.translate(x,y);c.rotate(turn)
  const n=14,wide=open*broad*(17+7*noise(seed*7)),half=k=>(1.5+1.2*fresh+wide)*sin(PI*k)**.7,sag=k=>bend*sin(PI*k),rag=(i,q)=>1+open*.45*(noise(seed*3+i*q)-.5)
  for(const [color,g] of [['#0b0722',2+4*open],[open?'#ffb84d':blend('#8d7cc8','#ffffff',fresh),0],...open?[[dawn,-5.5*open*broad]]:[]]){
    c.fillStyle=color;c.beginPath()
    for(let i=0;i<=n;i++){const k=i/n;c.lineTo(sag(k)-max(.3,(half(k)+g)*rag(i,3)),(k*u-.5)*long)}
    for(let i=n;i>=0;i--){const k=i/n;c.lineTo(sag(k)+max(.3,(half(k)+g)*rag(i,5)),(k*u-.5)*long)}
    c.fill()
  }
  c.restore()
}
// Three marks of a paw, one on each side and one above the two of them. All of
// them lean towards the place where they stand.
const lines=(w,flip)=>beats.map((_,i)=>{
  const upright=w<560,set=[-1,1,0][i%3],nth=[0,-1,1][i/3|0],apart=upright?27:min(50,w*.052)
  return [flip*(set*(upright?w*.33:min(w*.32,340))+nth*apart),(upright?176:186)+abs(nth)*12-(set?0:10),flip*-set*(upright?.30:.52),(upright?270:330)-abs(nth)*44,flip*(set||.6)*(upright?14:24),upright?.56:1]
})
// A search light looks for the burglar. It is always where he was a moment ago,
// until he stands still for it.
function hunted({t,part,frame,f,x},half){
  if(part!=='nine2')return x(f.x-f.face*.4)+f.face*half*1.2*(1-smooth((t-12)/26))
  let at=f.x,from=0
  cuts.forEach((cut,i)=>{const u=smooth((frame-cut.at-3)/9);from+=(cut.x-from)*u})
  at+=f.face*(from+(-.42-from)*smooth((frame-84)/14))
  return x(at)
}

function scene(d){
  const {c,width:w,t,part,hits,frame,calm,horizon,mid,unit,f}=d,half=w/2+24,edge=horizon+182,upright=w<560,flip=f.face
  const wakes=i=>hits>i?part==='nine2'?max(0,frame-beats[i]):0:-1
  const torn=since(d),open=torn<0?0:out((torn+1)/10),n=min(9,hits),drift=sin(mid*.6),near=unit/140
  const lamps=upright?5:7,off=i=>9+i*(upright?4:2.9),burning=i=>torn>=0?clamp((torn-2-i)/3):clamp((off(i)+2-t)/2)
  let light=0;for(let i=0;i<lamps;i++)light+=burning(i)/lamps
  // Nothing far away grows as much as what is near when the camera comes closer.
  const layer=(share,run)=>{const k=1+(near-1)*share;c.save();c.translate(-drift*60*share,edge*(1-k));c.scale(k,k);run();c.restore()}
  const sky=c.createLinearGradient(0,-20,0,edge)
  nights.forEach((color,i)=>sky.addColorStop([0,.45,1][i],blend(blend(color,'#5a3a78',light*.35),'#c77a8c',open*.35)));c.fillStyle=sky;c.fillRect(-half,-100,half*2,edge+104)
  // The far side of the town, only roofs against the haze.
  layer(.12,()=>c.drawImage(painted('far'+(w|0),w+120,150,p=>{
    p.fillStyle='#3d3279';p.beginPath();p.moveTo(0,150)
    for(let x=0,i=0;x<w+120;i++){const b=22+30*noise(i*3+1),h=36+58*noise(i*7+2);p.lineTo(x,150-h);p.lineTo(x+b/2,150-h-b*.55);p.lineTo(x+b,150-h);x+=b}
    p.lineTo(w+120,150);p.fill()
    p.fillStyle='#c9a86a';for(let i=0;i<w/16;i++)p.fillRect(noise(i*5)*(w+110),96+noise(i*9)*44,2.2,3.2)
  }),-w/2-60,upright?edge-190:edge-170,w+120,150))
  const homes=(upright?tall:wide).map(([x,...rest])=>[x*w/2*flip,...rest])
  for(const row of upright?[0,1,2]:[0,1]){
    const share=.24+.14*row
    layer(share,()=>{
      c.drawImage(painted('row'+row+flip+(w|0),w+160,480,p=>{p.translate(w/2+80,0);homes.forEach((home,i)=>home[3]===row&&house(p,home,i))}),-w/2-80,0,w+160,480)
      homes.forEach(([x,y,b,at],i)=>{
        const age=wakes(i)
        if(at!==row||age<0)return
        // A window goes on.
        const first=clamp(1-age/9)
        c.globalAlpha=.55+.35*first;glow(c,x,sill(y,b),b*(.62+.25*first),'#ffb84daa')
        c.globalAlpha=1
        if(first>.3)pane(c,x,y,b,first>.6?dawn:amber,'#3a2350',first*3)
        else c.drawImage(painted('pane',60,70,p=>pane(p,30,-30,140,amber,'#3a2350')),x-30*b/140,y+30*b/140,60*b/140,70*b/140)
      })
    })
    // Moonlit haze lies between the rows. Against it the two of them stand out.
    const top=[250,300,330][row],haze=c.createLinearGradient(0,top,0,edge)
    haze.addColorStop(0,'#9a89e000');haze.addColorStop(1,row?'#a594ea88':'#8b7bd277');c.fillStyle=haze;c.fillRect(-half,top,half*2,edge-top+4)
  }
  // The wire with the lamps.
  const wire=x=>(upright?46:58)+(upright?26:44)*(1-(x/half)**2)
  c.strokeStyle='#120b2e';c.lineWidth=2.4;c.beginPath();for(let i=0;i<=16;i++){const x=-half+i*half/8;c.lineTo(x,wire(x))}c.stroke()
  const hung=Array.from({length:lamps},(_,i)=>{
    // From both ends towards the middle.
    const k=i%2?lamps-1-(i>>1):i>>1,x=((k+.5)/lamps*2-1)*half*.94
    return [x,wire(x)+19,burning(i)]
  })
  for(const [x,y,on] of hung)if(on){c.globalAlpha=on;glow(c,x,y,upright?70:104,'#ffb84d99')}
  c.globalAlpha=1;fill(c,'#120b2e',()=>{for(const [x,y] of hung){c.fillRect(x-6,y-20,12,12);polygon(c,8,x,y,13,14,.39);c.fill()}})
  for(const [x,y,on] of hung){c.fillStyle=blend('#4a3c80',dawn,on);polygon(c,8,x,y,10,11,.39);c.fill()}
  const seek=(torn<0?clamp((t-14)/8):clamp(1-torn/3))*(.75+.25*clamp((frame-92)/14)*(part==='nine2')),sx=hunted(d,half),still=part==='nine2'&&frame>90?smooth((frame-90)/14):0
  if(seek>0){
    c.fillStyle='#d9ccff'
    c.globalAlpha=.26*seek;polygon(c,28,sx,edge-118*near,104*near,104*near,0);c.fill()
    if(still){c.globalAlpha=.13*still*seek;c.beginPath();c.moveTo(sx-26,-20);c.lineTo(sx+26,-20);c.lineTo(sx+96*near,d.ground+8);c.lineTo(sx-96*near,d.ground+8);c.fill()}
    c.globalAlpha=1
  }
  // The lines of his claws go through sky and houses alike.
  lines(w,flip).forEach((line,i)=>{const age=wakes(i);if(age>=0)slit(c,line,clamp((age+2)/5),open,i+1,torn<0?clamp(1-age/16):0)})
  // The cats sit in front of them, a new one for every scratch.
  homes.forEach(([x,y,b,row],i)=>{
    const age=wakes(i)
    if(age<0)return
    const share=.24+.14*row,k=1+(near-1)*share,px=x*k-drift*60*share,py=edge+(y-3-edge)*k,size=(upright?.86:1.12)*k*(row?1:.94)
    const scared=torn>=0&&torn<30,pose=scared?5:i%5,hop=scared&&!calm?sin(PI*clamp(torn/14))*16:0,way=x>0?1:-1
    const [ex,ey]=looks[pose],shut=!scared&&(d.tick+i*37)%190<7
    // It climbs up from behind: ears and eyes first, a small hop, then it sits.
    const low=scared?0:(-9-ey)*(1-out(age/5))-7*sin(PI*clamp(age/9))
    c.save();c.translate(px,py-hop);c.scale(way*size,size)
    if(low>0){c.beginPath();for(const [a,b] of [[-70,-90],[70,-90],[70,88],[0,0],[-70,88]])c.lineTo(a,b);c.clip()}
    c.translate(0,low);c.drawImage(sitting(pose),-48,-74,96,100)
    c.fillStyle=eye;c.beginPath();for(const s of [-3.4,3.4])c.ellipse(ex+s,ey,scared?2.6:2,shut?.5:scared?2.9:1.9,0,0,tau);c.fill()
    c.restore()
    if(i===n-1&&torn<0)d.text(counted[i],px+way*(upright?-4:36)*size,py-(upright?66:40)*size,upright?22:27,{color:eye,edge:'#120c26',width:22,alpha:clamp((26-age)/8)})
  })
  floor(d,{edge,half,homes,wakes,open,light,near,seek,sx})
}
// The roof the two of them stand on: tiles to the edge, and on them the light of
// every window that is awake.
function floor({c,mid,unit,ground},{edge,half,homes,wakes,open,light,near,seek,sx}){
  const end=562,deep=end-edge,g=c.createLinearGradient(0,edge,0,end)
  g.addColorStop(0,blend(blend('#4b3f8e','#8a5a72',light*.5),'#d98f6a',open*.55));g.addColorStop(1,blend(blend('#1d1545','#3a2348',light*.5),'#7a4460',open*.5))
  c.fillStyle=g;c.fillRect(-half,edge,half*2,deep+20)
  const down=v=>edge+deep*v**1.6,across=(x,v)=>(x-mid*unit*.40/near)*(.42+.86*v**1.6)*near
  const lit=homes.map(([x],i)=>[x,wakes(i)]).filter(([,age])=>age>=0)
  for(const [fresh,alpha] of [[false,.17],[true,.30]]){
    c.fillStyle=amber;c.globalAlpha=alpha;c.beginPath()
    for(const [x,age] of lit)if(!fresh||age<8){
      const far=x,aim=x*.42
      for(const [a,b,e,g] of [[-15,-2,-7,-62],[2,15,62,7]]){c.moveTo(far+a,edge+3);c.lineTo(far+b,edge+3);c.lineTo(aim+e,down(.86));c.lineTo(aim+g,down(.86))}
    }
    c.fill()
  }
  if(seek>0){c.globalAlpha=.24*seek;c.fillStyle='#d9ccff';polygon(c,28,sx,ground+7,104*near,19*near,0);c.fill()}
  c.globalAlpha=1
  const rows=8,step=66
  for(const [color,width,dy] of [['#0f0929',2.6,0],['#8f7fd6',1.1,2.6]]){
    c.strokeStyle=blend(color,'#ffd9a0',dy?open*.6:0);c.lineWidth=width;c.globalAlpha=dy?.45:.8;c.beginPath()
    for(let j=1;j<=rows;j++){
      const v=j/rows,y=down(v),sag=7+15*v,first=Math.floor((-half/((.42+.86*v**1.6)*near)+mid*unit*.40/near)/step)-1,count=Math.ceil(half*2/((.42+.86*v**1.6)*near)/step)+3
      for(let k=first;k<first+count;k++){
        const a=across((k+(j%2)*.5)*step,v),b=across((k+1+(j%2)*.5)*step,v)
        if(k===first)c.moveTo(a,y-sag+dy)
        c.quadraticCurveTo((a+b)/2,y+sag*.7+dy,b,y-sag+dy)
      }
    }
    c.stroke()
  }
  // The edge of the roof, one round tile beside the other.
  c.globalAlpha=1;c.fillStyle='#1a1242';c.fillRect(-half,edge-7,half*2,13)
  c.fillStyle=blend('#6d5db8','#ffd08a',open*.7);c.beginPath()
  for(let x=-half-((mid*unit*.42)%30+30)%30;x<half+30;x+=30)c.ellipse(x+15,edge-6,13.5,6.5,0,PI,0)
  c.fill()
}
// How dark it is for the two of them. It only ever gets lighter after the lamps
// are out, one window at a time. The eyes are not touched by it.
function front(d){
  const {c,width:w,t,hits,part,frame,f,x,ground,unit,calm}=d,torn=since(d)
  const dark=torn<0?clamp((t-6)/24)*max(.08,.38-.034*min(9,hits)):.10*clamp(1-torn/5)
  if(dark>0){c.globalAlpha=dark;c.fillStyle='#0a0524';c.fillRect(-w/2-20,-100,w+40,680)}
  // Metres again, as for the moves.
  c.save();c.translate(x(f.x),ground);c.scale(unit*f.face,-unit)
  const gaze=(ax,ay,bx,by,on,left,open=1)=>{
    c.globalAlpha=on;glow(c,bx,by,.5,'#ffe23c55')
    // Each of them draws its own thin line behind it.
    c.globalAlpha=.7*left;fill(c,eye,()=>{for(const s of [-1,1])shard(c,bx+s*.12,by,atan2(ay-by,ax-bx),hypot(bx-ax,by-ay)+.02,.018)})
    eyes(c,bx,by,.21,{alpha:on,open})
  }
  if(part==='nine'){
    // Of all that runs there only the eyes are to be seen.
    const on=clamp((frame-2)/2)*clamp((14-frame)/2),y=1.26+(calm?0:.05*sin(frame*.9)),fast=frame>4?.22:0
    if(on)gaze(.16-fast,y,.16,y,on,on,clamp((frame-2)/3))
  }else if(torn<0)cuts.forEach((cut,i)=>{
    // They run ahead to where he will be next.
    const was=cuts[i-1]||{at:7-linger,x:0,y:0},from=was.at+linger,to=cut.at-3
    if(to-from<2||frame<from||frame>=to)return
    const u=smooth((frame-from+.5)/(to-from)),ax=was.x+.1,ay=was.y+1.3
    gaze(ax,ay,ax+(cut.x-ax)*u,ay+(cut.y+1.25-ay)*u,1,1-u*.5)
  })
  c.restore()
  if(torn>=0&&torn<70){
    // Scraps of the night come down.
    for(const [color,g] of [['#7a68c4',2.2],['#171038',0]])fill(c,color,()=>{for(let i=0;i<16;i++){
      const u=torn/(42+26*noise(i*3)),y=70+200*noise(i*5)+(calm?120:430)*u*u+60*u,sway=calm?0:18*sin(u*7+i),px=(noise(i*7)-.5)*w*1.02+sway
      if(u<1){c.globalAlpha=clamp((1-u)*3);polygon(c,3,px,y,7+7*noise(i)+g,4+5*noise(i*9)+g,i+(calm?0:u*6));c.fill()}
    }})
  }
  c.globalAlpha=1
}

// ---------------------------------------------------------------------- sounds
// A double bass, brushes on a snare, dry fingers, and cloth that gives way.
const swing=(power,frames,kind='punch')=>v=>cues.swing(v,{power,kind,lead:frames/60})
// A string under a finger. The sines below reach nobody's phone, so the wood and
// the overtones have to tell the note.
function pluck(v,midi,{at=0,to=midi,over=.12,long=.42,level=1,slap=1}={}){
  const hz=pitch(midi),end=pitch(to),body=v.sweep('lowpass',2500,{at,to:460,over:.2,q:1.2})
  for(const [ratio,share,life] of [[1,.62,1],[2.004,.40,.7],[3.01,.16,.5]])v.tone(hz*ratio,{to:end*ratio,over,type:'sawtooth',at,attack:.003,length:long*life,level:share*level},body)
  v.tone(hz,{to:end,over,at,attack:.005,length:long,level:.30*level})
  v.air(1900,{at,q:2.2,length:.018,level:.5*level*slap,attack:.001})
}
const fingers=(v,at=0,level=1)=>{
  v.air(2300,{at,q:3.4,length:.035,level:.9*level,attack:.001});v.air(1500,{at:at+.004,q:2,length:.06,level:.4*level})
  v.tone(1750,{to:1300,at,type:'triangle',length:.022,level:.16*level})
}
const brush=(v,{at=0,hz=3600,swell=.05,length=.14,level=.4}={})=>v.air(hz*.6,{via:hz,to:hz*.55,q:.8,at,swell,length,level})
// Three claws, one just behind the other.
const rip=(v,at=0,level=1,up=false)=>{for(let i=0;i<3;i++)v.air(up?2300:6200,{to:up?6000:2100,q:1.5,at:at+i*.014,attack:.002,length:.060,level:.42*level})}
const force=n=>f=>f.force===n
// A walk in minor that stops on the note before home.
const walk=[0,3,5,6,7,10,12,10,11]
const step=i=>(v,{root})=>{pluck(v,root+walk[i],{long:.5,level:1.05});rip(v,.0,.6,i%2>0);v.air(5200,{q:1,at:.0,length:.03,level:.18,attack:.001})}

export const show={
  moves,scene,front,words:'냥쉿스윽하악딱나둘셋넷다섯여일곱덟아홉',
  face:{frame:portrait,turn:.56,rise:.0,near:.80},
  view:{nine:[[1,1.0,.1],[18,1.12,.25],[60,1,0]],nine2:[[1,1.14,.15],[12,1.15,.27],[77,1.18,.22],[92,1.20,-.10],[120,1.32,-.16],[127,1.04,.2],[172,1,.35]]},
  mark:v=>{rip(v,.012,.28);v.tone(196,{to:165,over:.05,type:'triangle',at:.01,attack:.003,length:.10,level:.08})},
  sounds:{
    // The string is bent, and lets go of him.
    softly:[[1,.5,(v,{root})=>{fingers(v);pluck(v,root+12,{at:.03,to:root+7,over:.16,long:.30,level:.8})},undefined,.6],
      ...[[7,0],[12,1],[13,2]].map(([at,n])=>[at,.4,(v,{root})=>{pluck(v,root+7,{to:root+12+n,over:.07,long:.34+.08*n});brush(v,{swell:.06,length:.12,level:.3})},force(n),.7]),
      [9,1,swing(0,5),force(0)],[14,1,swing(1,6),force(1)],[20,1,swing(2,7),force(2)]],
    // A step is heard once in a move. The flurry goes back, so every round of it has
    // steps of its own: the beats, the first of them in a later round, how many rounds.
    claws:[...[[[7,12,17],12,2],[[9,14,19,24],19,2],[[12,18,24],18,1]].flatMap(([beats,again,more],n)=>[0,1,2].slice(0,more+1).flatMap(round=>beats.flatMap((at,i)=>round&&at<again?[]:
        [[at-2,.8,v=>{rip(v,0,.8+.1*n,i%2>0);brush(v,{hz:3000,swell:.02,length:.07,level:.24})},f=>f.force===n&&f.count===round,.2]]))),
      ...[28,36,38].map((at,n)=>[at-5,1,v=>{cues.swing(v,{power:1,kind:'punch',lead:5/60});v.air(2100,{at:.083,q:1.1,length:.05,level:.5,attack:.001})},force(n)])],
    pounce:[[1,.48,(v,{root})=>{pluck(v,root,{long:.14,level:.8});pluck(v,root+5,{at:.083,to:root+17,over:.20,long:.36,level:.9});brush(v,{at:.07,hz:2600,swell:.08,length:.22,level:.34})},undefined,.8]],
    pounce2:[[1,.48,(v,{root})=>{pluck(v,root+15,{long:.10,level:.7});pluck(v,root+10,{at:.05,to:root-2,over:.14,long:.26,level:.9})},undefined,.6],[2,1,swing(2,6)]],
    pounce3:[[1,.4,v=>v.air(1900,{to:500,q:.9,swell:.06,length:.18,level:.4}),undefined,.5],[8,.5,v=>{v.tone(140,{to:95,length:.05,level:.2});v.air(5600,{via:6800,to:4800,q:1.1,swell:.03,hold:.05,length:.12,level:.34})},undefined,.5]],
    shadow:[[2,.36,(v,{root})=>{pluck(v,root+10,{to:root-5,over:.34,long:.62});v.air(1300,{to:220,q:.9,attack:.02,length:.34,level:.45})},undefined,1],
      ...[17,19,23].map((at,n)=>[at,.5,(v,{root})=>{pluck(v,root-5,{to:root+10+n,over:.13,long:.30,slap:.4});brush(v,{hz:2400,swell:.09,length:.10,level:.34})},force(n),.7])],
    // He spits, and the bass stands on a note that wants to go somewhere.
    hairpin:[[1,.46,(v,{root})=>{
      v.air(4300,{via:6800,to:3900,q:.8,swell:.05,hold:.13,length:.16,level:.62});v.air(2300,{via:2900,to:2000,q:3,swell:.05,hold:.12,length:.14,level:.24})
      for(let i=0;i<5;i++)pluck(v,root+(i%2?0:1),{at:.02+i*.055,long:.09,level:.62-.05*i,slap:.5})
    },undefined,.8]],
    hairpin2:[[1,.44,(v,{root})=>{fingers(v);for(const [i,note] of [7,10,12,19].entries())pluck(v,root+note,{at:.10+i*.045,long:i===3?.36:.09,level:.85})},undefined,.8],[2,1,swing(2,5)]],
    tail:[[3,.6,v=>{brush(v,{hz:2700,swell:.17,length:.14,level:.46});v.crumbs(7,{at:.05,over:.16,low:2600,high:5200,length:.02,level:.3,early:.7})},undefined,.5],[8,1,swing(0,6,'kick')]],
    turn:[[4,.62,v=>fingers(v,0,1.1),undefined,.3],[9,1,swing(1,7)],[10,.4,(v,{root})=>pluck(v,root+3,{to:root+10,over:.09,long:.26}),undefined,.5]],
    // Seven switches in the dark, then something runs that has no feet.
    nine:[[1,.62,(v,{root})=>{
      for(let i=0;i<7;i++){const at=.76+i*.048;v.air(2700-170*i,{at,q:3,length:.016,level:.9,attack:.001});v.tone(620-45*i,{to:330,at:at+.004,type:'triangle',length:.05,level:.26})}
      pluck(v,root-5,{at:1.10,to:root,over:.18,long:.34,level:.5,slap:.2})
    },undefined,1.6],[5,.45,v=>v.air(700,{via:2400,to:900,q:1.3,swell:.16,length:.08,level:.6}),undefined,.4],[11,1,swing(2,7)]],
    nine2:[[1,.42,step(0),undefined,.7],...cuts.map(({at},i)=>[at-1,.42,step(i+1),undefined,.7]),
      [snap,.42,(v,{root})=>{
        // The snap, the night in nine strips, the chord that was missing, and a last word.
        fingers(v,0,1.3)
        for(let i=0;i<9;i++)rip(v,.03+i*.026,.62-.03*i,i%2>0)
        const hot=v.crush(2.2,.42,120)
        v.tone(98,{to:36,at:.03,length:.7,level:.34});v.air(2600,{to:420,at:.03,q:.5,length:.75,level:.8},hot)
        for(const [i,note] of [0,7,12,15].entries())pluck(v,root+note,{at:.03+i*.014,long:1.0,level:.72})
        for(const [i,note] of [36,43,48].entries())v.ring(pitch(root+note),[[1],[2.76,.4,.5]],{at:.16+i*.07,attack:.002,length:.6,level:.05})
        pluck(v,root+12,{at:.86,long:.16,level:.55});pluck(v,root,{at:1.03,long:.55,level:.7})
      },undefined,1.9]],
  },
}
