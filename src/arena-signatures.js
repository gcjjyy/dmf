// The twelve signature moves. Whatever looks as if it hurt is on screen for
// exactly the frames in which it does and ends just in front of whoever is out
// of reach: distances and times are read from the tables the match itself uses.
//
// Everything is drawn in metres, looking the way the fighter faces. What tells
// the opponent that something is coming stays dim and does not cross the floor
// between the two.
import { skills } from './arsenal.js'
import { physique } from './physique.js'
import { arc, clamp, fade, fill, glow, noise, out, picture, polygon, shard, tau } from './arena-paint.js'
import { tones } from './arena-impacts.js'

const {abs,cos,sin,PI}=Math
const pale='#fff8dc'

// 1 while a pulse is active. It is gone three frames after.
const live=(t,start,lasts)=>t<start?0:t<start+lasts?1:clamp(1-(t-start-lasts+1)/3)

// A bow of compressed air. Its outermost point is at x, height y.
function bow(c,color,x,y,tall,deep,alpha,lean=0){
  if(alpha<=0)return
  const crescent=(k,w)=>{
    c.beginPath()
    c.moveTo(x-deep*.9,y+tall*k)
    c.quadraticCurveTo(x+deep*.9*k,y+lean,x-deep*.9,y-tall*k)
    c.quadraticCurveTo(x+deep*.9*k-w*2,y+lean,x-deep*.9,y+tall*k)
    c.fill()
  }
  c.globalAlpha=alpha*.45;fill(c,color,()=>crescent(1,deep*.95))
  c.globalAlpha=alpha*.95;fill(c,color,()=>crescent(1,deep*.45))
  c.globalAlpha=alpha;fill(c,pale,()=>crescent(.80,deep*.16))
}
// Short dashes of wind that run up to x and no further.
function wind(c,color,x,y,tall,length,seed,alpha){
  c.globalAlpha=alpha*.8
  fill(c,color,()=>{for(let i=0;i<5;i++){
    const h=(i/4-.5)*2
    shard(c,x-.03-.10*h*h,y+h*tall*.8,PI,length*(.55+.45*noise(seed+i)),.014)
  }})
}
// Streaks left behind on a rush. They tell the way, not the reach.
function rush(c,f,color){
  let k=0
  for(const [start,end,dx] of skills[f.id].travel)if(dx>.3)k=Math.max(k,fade(f.frame,start-1,start+3,end+4))
  if(!k)return
  c.globalAlpha=k*.75
  const streaks=(from,step)=>{for(let i=from;i<13;i+=step)
    shard(c,-.30-noise(i*4)*.7,.16+noise(i*3)*1.5,PI,.40+noise(i)*.60,.007+noise(i)*.010)}
  fill(c,color,()=>streaks(0,1))
  fill(c,pale,()=>streaks(2,5))
}
function gather(c,t,color){
  const k=fade(t,1,6,16)
  if(k<=0)return
  c.globalAlpha=k*.8
  glow(c,0,.78,.72,color+'88')
  fill(c,color,()=>{for(let i=0;i<12;i++){
    const a=i*tau/12+t*.012,d=.26+.60*clamp(1-t/11)
    shard(c,d*cos(a),.78+d*sin(a),a+PI,.22,.012)
  }})
}
// A few flashes of lightning, painted once from left to right and stretched
// between the hands and wherever the bolt ends.
const flashes=[]
const wide=520, tall=150
function flash(n){
  return flashes[n]||=picture(wide,tall,c=>{
    const line=(seed,rough,color,width)=>{
      c.beginPath();c.moveTo(0,tall/2)
      for(let i=1;i<=30;i++){
        const u=i/30,ends=Math.min(1,u*6,(1-u)*7)
        c.lineTo(u*wide,tall/2+ends*(sin(i*.55+seed)*8+rough*(noise(seed*5+i)-.5)))
      }
      c.lineWidth=width;c.strokeStyle=color;c.lineJoin='round';c.stroke()
    }
    const seed=n*1.7
    line(seed,19,'#2f50ff9c',28)
    line(seed,19,tones[8],14)
    line(seed,19,'#ecffff',5)
    for(const i of [15,30])line(seed+i,66,tones[8],2)
  })
}
function bolt(c,n,[x0,y0],[x1,y1]){
  c.save()
  c.transform((x1-x0)/wide,(y1-y0)/wide,0,.0062,x0,y0)
  c.drawImage(flash((n|0)%4),0,-tall/2)
  c.restore()
}
// A shaft of light, brightest at the floor.
let shaft
const pillar=()=>shaft||=picture(128,256,c=>{
  for(const [part,color] of [[1,'#ffab2a80'],[.80,'#ffcb45a0'],[.52,'#ffe98acc'],[.24,'#fffdf2']]){
    c.fillStyle=color;c.fillRect(64-64*part,0,128*part,256)
  }
  c.globalCompositeOperation='destination-in'
  const g=c.createLinearGradient(0,0,0,256)
  g.addColorStop(0,'#0000');g.addColorStop(.45,'#000c');g.addColorStop(1,'#000')
  c.fillStyle=g;c.fillRect(0,0,128,256)
  c.globalCompositeOperation='source-over'
})

// Each entry draws one fighter's move. `k(n)` is the presence of pulse n, `edge(n)`
// how far it carries: to its reach, or to the body that stopped it.
const moves=[null,
  // Two straight blows, a gust in front of each fist.
  ({c,f,color,behind,k,edge})=>{
    if(!behind)return
    for(const n of [0,1]){
      bow(c,color,edge(n),1.42,.24+.06*n,.13,k(n))
      wind(c,pale,edge(n),1.42,.16,.24,n*7,k(n))
    }
  },
  // The plate is hot for as long as it swallows blows, then the wall comes.
  ({c,f,color,behind,k,edge})=>{
    const [from,to]=skills[2].armor,t=f.frame,on=t>=from&&t<=to
    if(behind){
      if(on){c.globalAlpha=.75;glow(c,.12,.86,.72,'#ffb45ecc',.92)}
      bow(c,color,edge(0),.92,.62,.24,k(0))
      wind(c,pale,edge(0),.92,.5,.32,3,k(0))
    }else if(on){
      // A plate of light in front of the shoulder.
      c.globalAlpha=.55+.25*sin(t*1.3)
      polygon(c,6,.42,.98,.17,.34)
      c.strokeStyle=color;c.lineWidth=.034;c.stroke()
      c.strokeStyle='#ffe9c4';c.lineWidth=.012;c.stroke()
    }
  },
  // Left, right, and the kick that rises.
  ({c,color,behind,k,edge})=>{
    if(!behind)return
    bow(c,color,edge(0),1.42,.20,.11,k(0))
    bow(c,color,edge(1),1.34,.22,.12,k(1))
    bow(c,color,edge(2),1.46,.46,.22,k(2),.10)
    wind(c,pale,edge(2),1.40,.30,.30,5,k(2))
  },
  // Only the last third of the leg is the sweet spot, so only that is bright.
  ({c,f,color,behind,k,edge})=>{
    if(!behind||!k(0))return
    const [tip]=skills[4].tip,far=edge(0)
    bow(c,color,far,1.46,.50,.20,k(0))
    if(far>tip){
      c.globalAlpha=k(0)*.9
      fill(c,pale,()=>{for(const s of [1,-1])shard(c,tip,1.47+s*.05,s*.10,far-tip,.018)})
      c.globalAlpha=k(0)*.5
      fill(c,color,()=>{for(const s of [1,-1])shard(c,tip,1.47+s*.13,s*.05,(far-tip)*.85,.022)})
    }
  },
  // Back, then through.
  ({c,color,behind,k,edge})=>{
    if(!behind)return
    bow(c,color,edge(0),1.46,.34,.18,k(0),-.12)
    wind(c,pale,edge(0),1.44,.26,.36,11,k(0))
  },
  grail,
  // The heel comes down first. The floor only shakes once he stands on it.
  ({c,f,color,behind,k,edge})=>{
    const t=f.frame,[,down]=skills[7].hop,y=.80-.04*(t-skills[7].pulses[0][0])
    if(behind&&k(0)){
      bow(c,color,edge(0),y,.40,.17,k(0),-.20)
      c.globalAlpha=k(0)*.9
      fill(c,color,()=>{for(let i=0;i<6;i++)shard(c,edge(0)-.12-.09*i,y+.33+.10*noise(i),PI*.62,.30+.30*noise(i*3),.014)})
    }
    const age=t-down
    if(age<0||age>=10||!behind)return
    c.globalAlpha=.8*(1-age/10)
    const r=.26+.24*out(age/8)
    arc(c,color,.22,.01,r,r*.176,.030*(1-age/10))
    arc(c,pale,.22,.01,r*.8,r*.14,.012*(1-age/10))
  },
  lightning,
  // One foot across the floor.
  ({c,color,behind,k,edge})=>{
    if(!behind||!k(0))return
    const far=edge(0),r=.62
    for(const [w,shade,alpha] of [[.150,color,.45],[.070,color,.95],[.026,pale,1]]){
      c.globalAlpha=k(0)*alpha
      const lane=d=>{c.ellipse(far-r,.10,r-d,(r-d)*.30,0,-1.25,.95)}
      c.strokeStyle=shade;c.lineWidth=w*.55
      c.beginPath();lane(w*.275);c.stroke()
    }
    wind(c,'#dfeaff',far-.02,.17,.07,.34,2,k(0))
  },
  // Hands up for as long as they turn a blow away, then the answer.
  ({c,f,color,behind,k,edge})=>{
    const [from,to]=skills[10].parry,t=f.frame
    if(behind){
      bow(c,color,edge(0),1.60,.26,.14,k(0))
      wind(c,pale,edge(0),1.60,.18,.30,9,k(0))
      return
    }
    if(t<from||t>to+1)return
    c.globalAlpha=t>to?.35:.55+.35*Math.min(1,t/3)
    const spin=t*.35
    arc(c,color,.38,1.40,.25,.46,.030,-1.25,1.25)
    arc(c,pale,.38,1.40,.25,.46,.010,-1.15,1.15)
    for(let i=0;i<3;i++)arc(c,color,.38,1.40,.31,.53,.014,-1.1+((spin+i*.75)%2.2),-.75+((spin+i*.75)%2.2))
  },
  judgment,
  // Both fists come down and the floor answers under them.
  ({c,f,color,behind,k,edge})=>{
    if(!k(0))return
    const far=edge(0),age=f.frame-skills[12].pulses[0][0],near=.12
    const grow=.62+.38*out((age+1)/3),half=(far-near)/2*grow,x=far-half
    if(behind){
      c.globalAlpha=k(0)
      glow(c,x,.06,half*1.05,color+'cc',.34)
      arc(c,color,x,.02,half-.020,(half-.020)*.20,.040)
      arc(c,pale,x,.02,half-.045,(half-.045)*.19,.014)
    }
    c.globalAlpha=k(0)*(behind?1:.8)
    fill(c,behind?color:pale,()=>{for(let i=behind?0:1;i<14;i+=2){
      const u=noise(i*6)*2-1
      shard(c,x+u*half*.86,.02,PI/2-u*.5,(.14+.30*noise(i))*(.4+.6*out((age+1)/3))*(behind?1:.6),.022)
    }})
  }
]

// The cup calls a pillar out of the floor. The ring on the ground says where.
// It begins where the nearest anybody can stand begins, and grows around
// whoever it catches, also around somebody at the very end of its reach.
function grail({c,f,foe,color,behind,k,edge}){
  const t=f.frame,[start,,reach]=skills[6].pulses[0],near=.48
  const far=f.touch?clamp(abs(foe.x-f.x)+.3,reach,reach+.3):edge(0)
  const x=(near+far)/2,half=(far-near)/2,on=k(0)
  if(behind){
    // The circle draws itself during the windup and is closed as it strikes.
    const drawn=clamp((t-6)/(start-10)),calm=fade(t,5,start-6,start+7)
    c.globalAlpha=calm*.75
    const turn=t*.05
    arc(c,color,x,.02,half-.012,.118,.022,turn,turn+tau*drawn)
    arc(c,pale,x,.02,half-.060,.105,.010,-turn,-turn+tau*drawn)
    fill(c,pale,()=>{for(let i=0;i<14;i++){
      const a=i*tau/14-turn
      if(i<14*drawn)shard(c,x+(half-.22)*cos(a),.02+.088*sin(a),a,.050,.014)
    }})
    if(on){
      const w=half*(.35+.65*on)
      c.globalAlpha=on
      glow(c,x,.10,half,'#ffcc36cc',.30)
      c.save();c.scale(1,-1)
      c.drawImage(pillar(),x-w,-2.9,w*2,2.9)
      c.restore()
    }
  }
  if(!on&&t>start-1&&t<start+12&&!behind){
    // Embers. Too small to be mistaken for the pillar.
    c.globalAlpha=1-(t-start)/12
    fill(c,pale,()=>{for(let i=0;i<9;i++)shard(c,x+(noise(i)*2-1)*half*.85,.2+noise(i*3)+.05*(t-start),PI/2,.06,.010)})
  }
  if(!on)return
  c.globalAlpha=on*(behind?1:.75)
  const pillars=(from,step,size)=>{for(let i=from;i<14;i+=step){
    const u=noise(i*4+.1)*2-1
    shard(c,x+u*half*.93,0,PI/2,(.9+1.1*noise(i))*size,.012+noise(i)*.016)
  }}
  fill(c,behind?color:pale,()=>pillars(behind?0:1,2,behind?1:.42))
}

// Charged at the hip and let go through both palms. Tapping the button gives
// up the bolt for a quick thrust, which must not look as if it reached across
// the stage.
function lightning({c,f,color,behind,k,edge}){
  const t=f.frame,[start]=skills[8].pulses[0]
  const thrust=clamp((t-21)/5),x=.11+.90*thrust,y=.80+.38*thrust
  const load=f.quick?fade(t,3,start-5,start):fade(t,3,start-1,start+7)
  if(behind){
    c.globalAlpha=load
    glow(c,x,y,.20+(f.quick?.16:.34)*load,color+'cc')
    return
  }
  c.globalAlpha=load*(1-.6*thrust)
  fill(c,'#bbfdff',()=>{for(let j=0;j<8;j++){
    const a=j*tau/8+t*.077,d=(.21+.14*noise(j+(t|0)))*(f.quick?.75:1)
    shard(c,x+d*cos(a),y+d*sin(a),a+PI,d,.014)
  }})
  if(!k(0))return
  const far=edge(0)
  c.globalAlpha=k(0)
  if(f.quick){
    // A star between the palms. They reach as far as the blow does, so it bursts
    // from a hand's breadth further back.
    const from=Math.min(x,far-.24),r=far-from
    glow(c,from+r*.35,y,r*.65,'#d8fbffcc')
    fill(c,color,()=>{for(let j=0;j<9;j++){const a=(j/8-.5)*2.2;shard(c,from,y,a,r/Math.max(.45,cos(a))*(j%2?.72:1)*(abs(a)<.2?1:.62),.040)}})
    fill(c,'#ffffff',()=>{for(let j=0;j<5;j++)shard(c,from,y,(j/4-.5)*1.5,r*.62,.022)})
    return
  }
  const to=[far,skills[8].pulses[0][3]]
  bolt(c,t,[x,y],to)
  // It ends in a crown of splinters, so that the end can be seen.
  fill(c,'#ecffff',()=>{for(let i=0;i<7;i++){const a=PI/2+(i+.5)*PI/7;shard(c,far,to[1],a,.24+.16*noise(i+(t|0)),.020)}})
}

// Seized, bound, carried over and driven into the ground.
function judgment({c,f,foe,color,behind,k,edge}){
  const t=f.frame,[grip,slam]=skills[11].pulses.map(row=>row[0])
  if(behind&&!f.grab){
    // Five claws that close over exactly the reach of the hand.
    c.globalAlpha=k(0)*.95
    const far=edge(0)
    fill(c,color,()=>{for(let i=0;i<5;i++){const a=(i-2)*.36;shard(c,far-.34+.34*cos(a*1.2),1.22+.42*sin(a),PI+a*.5,.40,.034)}})
    bow(c,color,far,1.22,.36,.12,k(0)*.8)
  }
  if(!f.grab)return
  const x=(foe.x-f.x)*f.face
  if(t<slam){
    const y=.71+(foe.lift||0),from=behind?0:PI
    c.globalAlpha=fade(t,grip-1,grip+3,slam)
    for(let i=0;i<4;i++)arc(c,i%2?color:'#ffdd65',x,y+i*.23-.28,.40,.11,.028,from,from+PI,.2*cos(t*.27+i))
    return
  }
  const age=t-slam
  if(age>9||behind)return
  c.globalAlpha=1-age/10
  const r=.30+.26*out(age/6)
  arc(c,color,x,.02,r,r*.18,.045*(1-age/10))
  arc(c,'#ffdd65',x,.02,r*.8,r*.14,.018)
  fill(c,color,()=>{for(let i=0;i<9;i++){const u=noise(i*6)*2-1;shard(c,x+u*r,.02,PI/2-u*.6,(.16+.22*noise(i))*(1-age/12),.022)}})
}

export function signatures(c,state,behind){
  state.fighters.forEach((f,i)=>{
    if(f.move!=='special')return
    const foe=state.fighters[1-i],skill=skills[f.id],color=tones[f.id],t=f.frame
    // From the hit on, whatever stopped the blow is where it ends.
    const event=state.fx?.findLast(e=>e.attacker===i&&e.move==='special'||e.attacker===i&&(e.type==='parry'||e.type==='armor'))
    const pulse=n=>skill.pulses[n],lasts=skill.lasts||4
    const met=n=>f.touch>=pulse(n)[0]&&f.touch<pulse(n)[0]+lasts
    const k=n=>{
      const on=live(t,pulse(n)[0],lasts)
      return met(n)&&event?on*clamp(1-(state.tick-event.tick-(f.id===8?4:1))/5):on
    }
    const edge=n=>{
      const reach=f.quick?skill.quick.reach:pulse(n)[2],half=.17*physique(foe.id).depth
      // The rules measure up to the middle of the body, the eye up to its skin.
      return met(n)?clamp((foe.x-f.x)*f.face-half,.3,reach):reach-half-.1
    }
    c.save()
    c.translate(f.x,0);c.scale(f.face,1)
    if(behind){gather(c,t,color);rush(c,f,color)}
    moves[f.id]({c,f,foe,color,behind,k,edge})
    c.restore()
  })
}
