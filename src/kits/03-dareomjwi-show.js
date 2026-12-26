// The world of 다럼쥐: satin ribbons, a hand microphone, hi-hats, light sticks, notes
// with an acorn for a head, and lamps on the floor that count the beat.
import {arc,blend,bow,burst,clamp,fade,fill,glow,noise,out,picture,polygon,ripple,rush,shard,smooth,tau} from '../arena-brushes.js'
import {cues} from '../sound-effects.js'
import {pitch} from '../sound-voice.js'
import {combatPose} from '../contact.js'
import {reaction} from '../reactions.js'
import {physique} from '../physique.js'
import {beat} from './03-dareomjwi.js'

const {abs,cos,floor,hypot,max,min,sin,PI}=Math
const rose='#ff9a86', deep='#c4566a', cream='#fff1d6', gold='#ffc94d', amber='#d98a2b', mint='#7ff0cf', teal='#2f9d8c', ink='#2a1230'

// Comes from a to b, stays until x and is gone at z.
const stay=(t,a,b,x,z)=>clamp(min((t-a)/(b-a),(z-t)/(z-x)))

// ---------------------------------------------------------------------- things
const images=new Map()
const keep=(key,make)=>{if(!images.has(key))images.set(key,make());return images.get(key)}
// Puts a painted thing down, `size` high. `face` -1 keeps it the right way round.
function stamp(c,image,x,y,size,{turn=0,face=1,alpha=1,ax=.5,ay=.5}={}){
  if(alpha<=0)return
  const k=size/image.height
  c.save();c.translate(x,y);c.scale(face,-1);c.rotate(-turn);c.globalAlpha=alpha
  c.drawImage(image,-image.width*k*ax,-size*ay,image.width*k,size)
  c.restore()
}
// An eighth note whose head is an acorn.
const acorn=(color=rose,shade=deep)=>keep('acorn'+color,()=>picture(190,240,c=>{
  c.lineJoin=c.lineCap='round'
  const nut=()=>{c.beginPath();c.moveTo(-60,8);c.bezierCurveTo(-46,-38,2,-46,26,-38);c.lineTo(26,40);c.bezierCurveTo(0,50,-44,46,-60,8);c.closePath()}
  const cap=()=>{c.beginPath();c.moveTo(14,-48);c.quadraticCurveTo(60,-42,58,2);c.quadraticCurveTo(60,44,14,50);c.quadraticCurveTo(28,0,14,-48);c.closePath()}
  const stem=()=>{c.beginPath();c.moveTo(124,150);c.lineTo(124,30)}
  const flag=()=>{c.beginPath();c.moveTo(124,26);c.quadraticCurveTo(130,60,156,78);c.quadraticCurveTo(182,98,162,138);c.quadraticCurveTo(162,106,124,94);c.closePath()}
  const lying=run=>{c.save();c.translate(72,180);c.rotate(-.42);run();c.restore()}
  c.strokeStyle=ink
  c.lineWidth=30;stem();c.stroke();c.lineWidth=18;flag();c.stroke()
  lying(()=>{c.lineWidth=18;nut();c.stroke();cap();c.stroke()})
  c.strokeStyle=c.fillStyle=blend(color,'#ffffff',.25);c.lineWidth=13;stem();c.stroke();flag();c.fill()
  lying(()=>{
    c.fillStyle=color;nut();c.fill()
    c.save();nut();c.clip();c.fillStyle=shade;c.beginPath();c.ellipse(4,34,62,20,.1,0,tau);c.fill();c.restore()
    c.fillStyle=cream;c.beginPath();c.ellipse(-20,-16,18,8,-.35,0,tau);c.fill()
    c.fillStyle='#8a5232';cap();c.fill()
    c.save();cap();c.clip();c.strokeStyle='#5c3120';c.lineWidth=5
    for(let i=-4;i<5;i++){c.beginPath();c.moveTo(6,i*20-30);c.lineTo(66,i*20+30);c.moveTo(6,i*20+30);c.lineTo(66,i*20-30);c.stroke()}
    c.restore()
  })
}))
// The microphone, head up. `short` is what looks out of a closed hand.
const mike=short=>keep('mike'+!!short,()=>picture(110,short?150:270,c=>{
  c.lineJoin=c.lineCap='round'
  const body=()=>{c.beginPath();c.moveTo(32,96);c.lineTo(78,96);c.lineTo(short?72:67,short?146:250);c.quadraticCurveTo(55,short?150:262,short?38:43,short?146:250);c.closePath()}
  const head=()=>{c.beginPath();c.ellipse(55,48,38,40,0,0,tau)}
  c.strokeStyle=ink;c.lineWidth=14;body();c.stroke();head();c.stroke();c.strokeRect(27,82,56,16)
  c.fillStyle='#4a2a52';body();c.fill()
  c.fillStyle='#7b4a80';c.fillRect(38,100,9,short?44:140)
  c.fillStyle='#e9e2f0';head();c.fill()
  c.save();head();c.clip()
  c.strokeStyle='#a79bb8';c.lineWidth=4
  for(let i=-5;i<6;i++){c.beginPath();c.moveTo(55+i*13-34,8);c.lineTo(55+i*13+34,90);c.moveTo(55+i*13+34,8);c.lineTo(55+i*13-34,90);c.stroke()}
  c.fillStyle='#ffffff';c.globalAlpha=.8;c.beginPath();c.ellipse(41,34,12,9,-.6,0,tau);c.fill()
  c.restore()
  c.fillStyle=gold;c.fillRect(27,82,56,16);c.fillStyle='#fff2b8';c.fillRect(27,84,56,5)
  if(!short){c.fillStyle=rose;c.fillRect(47,132,16,26);c.fillStyle=cream;c.fillRect(50,135,10,9)}
}))

// Held in a closed hand: the grip behind the fist, the head in front of it.
function held(d,[x,y],angle,size,alpha=1){
  if(d.behind)stamp(d.c,mike(),x,y,size,{turn:angle-PI/2,alpha,ay:.72})
  else stamp(d.c,mike(1),x+cos(angle)*size*.25,y+sin(angle)*size*.25,size*150/270,{turn:angle-PI/2,alpha,ay:.88})
}
// A satin ribbon. `way(u)` gives [x, y, z] for u from 0 to 1, where z above 0 is the
// side of the audience, `wide(u)` its width. An upright one keeps its edges above
// each other the way a spiral does. Where it turns its back it shows the dull side.
function satin(c,way,wide,{n=18,lit=rose,dull=deep,upright=false,alpha=1,rim=.016}={}){
  const at=Array.from({length:n+1},(_,i)=>way(i/n)),up=[],low=[]
  at.forEach(([x,y],i)=>{
    const a=at[max(0,i-1)],b=at[min(n,i+1)],l=hypot(b[0]-a[0],b[1]-a[1])||1,w=wide(i/n)/2
    const nx=upright?0:-(b[1]-a[1])/l*w,ny=upright?w:(b[0]-a[0])/l*w
    up.push([x+nx,y+ny]);low.push([x-nx,y-ny])
  })
  const strip=(from,to,p=0,q=1)=>{
    const mix=(i,s)=>[low[i][0]+(up[i][0]-low[i][0])*s,low[i][1]+(up[i][1]-low[i][1])*s]
    for(let i=from;i<=to;i++)c.lineTo(...mix(i,q))
    for(let i=to;i>=from;i--)c.lineTo(...mix(i,p))
    c.closePath()
  }
  c.globalAlpha=alpha;c.lineJoin='round'
  c.beginPath();c.moveTo(...up[0]);strip(0,n)
  c.strokeStyle=ink;c.lineWidth=rim*2;c.stroke();c.fillStyle=lit;c.fill()
  // The back of it, and the light along one edge.
  const back=i=>upright?at[i][2]<0:at[min(n,i+1)][0]<at[i][0]
  c.fillStyle=dull;c.beginPath()
  for(let i=0;i<n;i++)if(back(i)){c.moveTo(...up[i]);c.lineTo(...up[i+1]);c.lineTo(...low[i+1]);c.lineTo(...low[i])}
  c.fill()
  c.fillStyle=cream;c.beginPath()
  for(let i=1;i<n;i++)if(!back(i)){
    const mix=(j,s)=>[low[j][0]+(up[j][0]-low[j][0])*s,low[j][1]+(up[j][1]-low[j][1])*s]
    c.moveTo(...mix(i,.86));c.lineTo(...mix(i+1,.86));c.lineTo(...mix(i+1,.66));c.lineTo(...mix(i,.66))
  }
  c.globalAlpha=alpha*.85;c.fill()
}
// A ribbon wound round her: heights `y`, radii `r`, and only the half of it that
// belongs to this call, behind her or in front of her.
function coil(d,{y:[y0,y1],r:[r0,r1],turns,phase,width,from=0,to=1,...look}){
  const n=max(6,Math.ceil(abs(turns)*18)),point=u=>{
    const a=phase+turns*tau*u,r=r0+(r1-r0)*u,z=sin(a)*r
    return [cos(a)*r,y0+(y1-y0)*u-z*.15,z]
  }
  let start=-1
  const wide=u=>width*min(1,(u-from)*9+.12,(to-u)*9+.12)
  for(let i=0;i<=n;i++){
    const u=from+(to-from)*i/n,mine=i<n&&(point(u+(to-from)/n/2)[2]<0)===d.behind
    if(mine&&start<0)start=u
    if(!mine&&start>=0){
      const a=start,b=u
      satin(d.c,v=>point(a+(b-a)*v),v=>max(.02,wide(a+(b-a)*v)),{n:max(3,Math.round((b-a)/(to-from)*n)),upright:true,...look})
      start=-1
    }
  }
}
// A narrow band that turns over and over on its way, `way(0)` is its free end.
function band(c,way,width,{n=28,turns=3,phase=0,lit=rose,dull=deep,alpha=1,rim=.028}={}){
  const at=Array.from({length:n+1},(_,i)=>way(i/n)),up=[],low=[],side=[]
  at.forEach(([x,y],i)=>{
    const a=at[max(0,i-1)],b=at[min(n,i+1)],l=hypot(b[0]-a[0],b[1]-a[1])||1,u=i/n,s=cos(phase+turns*PI*u),w=width/2*min(1,u*6+.1)*s
    up.push([x-(b[1]-a[1])/l*w,y+(b[0]-a[0])/l*w]);low.push([x+(b[1]-a[1])/l*w,y-(b[0]-a[0])/l*w]);side.push(s)
  })
  const quads=want=>{c.beginPath();for(let i=0;i<n;i++)if(want===undefined||side[i]+side[i+1]>0===want){c.moveTo(...up[i]);c.lineTo(...up[i+1]);c.lineTo(...low[i+1]);c.lineTo(...low[i]);c.closePath()}}
  c.globalAlpha=alpha;c.lineJoin=c.lineCap='round'
  quads();at.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y))
  c.strokeStyle=ink;c.lineWidth=rim;c.stroke()
  c.fillStyle=lit;quads(true);c.fill();c.fillStyle=dull;quads(false);c.fill()
  c.fillStyle=cream;c.beginPath()
  for(let i=1;i<n;i++)if(side[i]>.25&&side[i+1]>.25){
    const mix=(j,q)=>[low[j][0]+(up[j][0]-low[j][0])*q,low[j][1]+(up[j][1]-low[j][1])*q]
    c.moveTo(...mix(i,.88));c.lineTo(...mix(i+1,.88));c.lineTo(...mix(i+1,.66));c.lineTo(...mix(i,.66))
  }
  c.globalAlpha=alpha*.9;c.fill()
}
// The way a limb has come, as a band tied to it. `u` runs from 0 when it sets out
// over 1 at the blow to 2 when the end has caught up.
function streamer(d,[x0,y0],[x1,y1],[x2,y2],u,width,look){
  const tail=abs(1-u),flat=d.calm?0:d.tick*.45
  if(tail>.92)return
  band(d.c,v=>{
    const s=tail+(1-tail)*v,flap=(1-v)*.075*sin(v*9-flat)
    return [(1-s)**2*x0+2*s*(1-s)*x1+s*s*x2+flap*.4,(1-s)**2*y0+2*s*(1-s)*y1+s*s*y2+flap]
  },width,{turns:3.4*(1-tail),phase:-flat*.5,...look})
}
// Two cymbals that open where a blow falls on the beat.
function hat(c,x,y,size,open,alpha){
  if(alpha<=0)return
  c.globalAlpha=alpha
  for(const s of [-1,1]){
    c.save();c.translate(x,y+s*(.015+open*.10)*size/.3);c.rotate(s*open*.26)
    fill(c,ink,()=>{polygon(c,16,0,0,size*1.08,size*.27);c.fill()})
    fill(c,s>0?gold:amber,()=>{polygon(c,16,0,0,size,size*.20);c.fill()})
    fill(c,'#fff3bd',()=>{polygon(c,16,-size*.18,size*.05,size*.52,size*.06);c.fill()})
    fill(c,s>0?amber:'#a8621c',()=>{polygon(c,8,0,s*size*.09,size*.22,size*.12);c.fill()})
    c.restore()
  }
}
// The strokes a comic draws around two hands that clap.
function clap(c,x,y,size,color,alpha,count=3,from=.5,to=2.64){
  if(alpha<=0)return
  c.globalAlpha=alpha
  for(const [shade,grow] of [[ink,.022],[color,0]])fill(c,shade,()=>{for(let i=0;i<count;i++){
    const a=from+(to-from)*(count>1?i/(count-1):.5),r=size*.62,ca=cos(a),sa=sin(a),w=size*.105+grow,l0=r-grow,l1=r+size*(i%2?.62:.85)+grow
    c.beginPath();c.moveTo(x+ca*l0-sa*w*.4,y+sa*l0+ca*w*.4);c.lineTo(x+ca*l1-sa*w,y+sa*l1+ca*w);c.lineTo(x+ca*l1+sa*w,y+sa*l1-ca*w);c.lineTo(x+ca*l0+sa*w*.4,y+sa*l0-ca*w*.4);c.closePath();c.fill()
  }})
}
// Paper that is thrown, three colours, `u` from 0 to 1.
function paper(c,x,y,u,{count=18,size=1,seed=0,from=.3,to=2.8}={}){
  if(u<=0||u>=1)return
  c.globalAlpha=min(1,(1-u)*2.5)
  ;[gold,mint,rose].forEach((color,k)=>fill(c,color,()=>{for(let i=k;i<count;i+=3){
    const a=from+(to-from)*noise(seed+i),r=size*(.35+.65*noise(seed+i*3))*out(u*1.25),w=.045*abs(cos(u*9+i))+.012
    const px=x+cos(a)*r+.05*sin(u*14+i),py=y+sin(a)*r-1.1*u*u*size
    c.beginPath();c.moveTo(px-w,py-.022);c.lineTo(px+w,py-.030);c.lineTo(px+w,py+.026);c.lineTo(px-w,py+.030);c.closePath();c.fill()
  }}))
}
// A cone of stage light that falls on the floor at x.
const cone=()=>keep('cone',()=>picture(256,256,c=>{
  c.beginPath();c.moveTo(108,0);c.lineTo(148,0);c.lineTo(246,256);c.lineTo(10,256);c.closePath()
  const g=c.createLinearGradient(0,0,0,256);g.addColorStop(0,'#fff6d8');g.addColorStop(.5,'#ffe7a099');g.addColorStop(1,'#ffdf8a22')
  c.fillStyle=g;c.fill()
}))
function spotlight(c,x,half,height,alpha,lean=0){
  if(alpha<=0)return
  c.save();c.transform(1,0,lean/height,1,x,0);c.scale(1,-1);c.globalAlpha=alpha*.62
  c.drawImage(cone(),-half,-height,half*2,height);c.restore()
  c.globalAlpha=alpha*.6;fill(c,'#fff0b8',()=>{polygon(c,20,x,.015,half*.94,half*.17);c.fill()})
}
// Heads of the audience, most of them with ears.
const people=(key,color,seed)=>keep('people'+key,()=>picture(1024,150,c=>{
  c.fillStyle=color
  for(let i=0;i<12;i++){
    const x=62+i*81+12*noise(seed+i),r=27+9*noise(seed+i*3),y=74+22*noise(seed+i*7),kind=floor(noise(seed+i*11)*4)
    c.beginPath();c.ellipse(x,y,r,r*.95,0,0,tau);c.fill()
    c.beginPath();c.ellipse(x,y+r*2.1,r*1.5,r*1.35,0,0,tau);c.fill()
    for(const s of [-1,1]){
      c.beginPath()
      if(kind===0)c.ellipse(x+s*r*.72,y-r*.78,r*.42,r*.42,0,0,tau)
      else if(kind===1)c.ellipse(x+s*r*.42,y-r*1.35,r*.24,r*.8,s*.2,0,tau)
      else if(kind===2){c.moveTo(x+s*r*.95,y-r*.2);c.lineTo(x+s*r*.92,y-r*1.45);c.lineTo(x+s*r*.12,y-r*.8)}
      c.fill()
    }
  }
}))
// They stand up behind the far edge of the floor and swing their sticks, once to
// and fro in two beats.
function sticks(c,x0,x1,count,time,alpha,high=.32){
  if(alpha<=0)return
  c.lineCap='round'
  const all=(from,to,k)=>{
    c.beginPath()
    for(let i=k??0;i<count;i+=k===undefined?1:3){
      const x=x0+(x1-x0)*(i+.35*noise(i*3))/(count-1),y=.98+.10*noise(i*5),a=.40*sin(time*tau/48+(i%2)*.7)
      c.moveTo(x+sin(a)*from,y+cos(a)*from);c.lineTo(x+sin(a)*to,y+cos(a)*to)
    }
  }
  c.globalAlpha=alpha
  c.strokeStyle=ink;all(-.26,.02);c.lineWidth=.07;c.stroke();all(.02,high);c.lineWidth=.088;c.stroke()
  ;[gold,mint,rose].forEach((color,k)=>{all(.03,high,k);c.strokeStyle=color;c.lineWidth=.055;c.stroke()})
  c.strokeStyle='#ffffff';all(.06,high-.03);c.lineWidth=.018;c.stroke()
  c.save();c.scale(1,-1);const w=x1-x0+.5;c.drawImage(people('near',ink,3),x0-.25,-.98,w,w*150/1024*.86);c.restore()
}

// ------------------------------------------------------------------- the beat
// Ticks since the blow of this part has met somebody, -1 before that.
const since=({f,t,state})=>!f.touch||t<f.touch?-1:t>f.touch?t-f.touch+beat.stop:beat.stop-state.stop
const middle=beat.stop+(beat.from+beat.to)/2+.5
// A ring closes round her feet and is there on the very tick on which the next
// press is perfect. Four lamps in front of her say how far the string has come.
function count(d,n,perfect){
  const {c,t,behind,calm}=d,e=since(d),listens=d.skill.then.some(({need})=>need)
  if(behind){
    if(e<0||e>22||!listens)return
    const u=clamp(e/middle),gone=clamp((e-middle-3)/6),r=.50+1.02*(1-u),lit=u>.86
    c.globalAlpha=(.30+.70*u)*(1-gone)
    arc(c,ink,0,.02,r,r*.19,.085);arc(c,lit?gold:cream,0,.02,r,r*.19,lit?.055:.036)
    c.globalAlpha=.75*(1-gone)
    arc(c,ink,0,.02,.50,.095,.050);arc(c,gold,0,.02,.50,.095,.022)
    return
  }
  const on=stay(t,0,3,d.skill.frames-16,d.skill.frames-6)
  for(let i=0;i<4;i++){
    const x=-.45+i*.30,y=-.115,full=i<n,just=i===n-1&&e>=0&&e<12
    c.globalAlpha=on*(full?1:.55)
    if(full&&!calm||just){c.globalAlpha=on*(just?.9:.45);glow(c,x,y,just?.30:.20,(perfect?gold:rose)+'cc',just?.12:.08);c.globalAlpha=on}
    fill(c,ink,()=>{polygon(c,14,x,y,.108,.040);c.fill()})
    fill(c,full?perfect?gold:rose:'#6b5470',()=>{polygon(c,14,x,y+.006,.084,.028);c.fill()})
    if(full)fill(c,cream,()=>{polygon(c,10,x-.02,y+.013,.036,.010);c.fill()})
  }
}
// What a press on the beat looks like: 딱! is written on the floor, and the light
// finds her. It grows from one to the next.
function right(d,n){
  const {c,t}=d,on=fade(t,0,1.5,26),u=clamp((t-.5)/11)
  spotlight(c,0,.52+.10*n,3.3,on*(.34+.13*n))
  const flash=fade(t,-1,.5,13)
  if(flash<=0)return
  c.globalAlpha=flash
  for(const [color,w,grow] of [[ink,.045,1.03],[gold,.030,1]])fill(c,color,()=>{for(let i=0;i<14;i++){
    const a=(i+.5)*tau/14,r=(.62+.34*out(u))*grow,l=(.34+.16*(i%2))*(1.1-u*.7)
    shard(c,cos(a)*(r+l),.02+sin(a)*(r+l)*.19,Math.atan2(sin(a)*.19,cos(a))+PI,l,w)
  }})
  c.save();c.translate(-.02,-.03);c.scale(1,.50)
  d.text('딱!',0,.10,.98+.22*(1-out(u*2)),{color:gold,edge:ink,width:24,alpha:flash})
  c.restore()
}
// The word for a blow, over the place where it falls.
function say(d,text,x,y,size,look){
  const e=since(d)
  if(e<0||e>18)return
  d.text(text,x,y+.10*out(e/8),size*(1.35-.35*out(e/4)),{edge:ink,width:20,alpha:clamp((18-e)/7),turn:.10,...look})
}
// A palm: the ribbon at her wrist, the strokes of a clap, and on the beat a hi-hat
// that opens and notes that fly out of it.
function palm(d,n,hand,perfect){
  const {c,t,behind,k,edge,high,skill,at}=d,hit=skill.hits[0].at,near=hand==='rightHand'
  const u=t<hit?(t-hit+4)/4:1+(t-hit)/8,[hx,hy]=at(hand),x=edge(0),y=high(0)
  if(behind&&n===1)rush(c,rose,fade(t,2,6,hit+4)*(.4+.3*d.force),3)
  if(behind&&perfect)right(d,n-1)
  count(d,n,perfect)
  if(behind!==near)streamer(d,[-.62,1.30],[.02,2.06],[hx-.02,hy],u,perfect?.12:.09,perfect?{lit:gold,dull:amber}:{})
  if(behind&&perfect)streamer(d,[-.66,1.02],[.05,.42],[hx-.04,hy-.05],u-.12,.10,{lit:mint,dull:teal})
  if(behind)return
  if(perfect)hat(c,x+.02,y,.30,clamp((t-hit)/3+.35),k(0))
  clap(c,x-.02,y+.02,perfect?.30:.21,perfect?gold:cream,k(0),perfect?5:3)
  say(d,'짝',x-.02,y+(perfect?.50:.38),perfect?.34:.24,{color:perfect?gold:cream})
  if(perfect)scatter(d,x,y,3,hit)
}
// Little notes that jump out of a perfect blow.
function scatter(d,x,y,count,hit){
  const e=since(d)-2
  if(e<0||e>30)return
  const u=e/30
  for(let i=0;i<count;i++){
    const a=.1+2.9*(i+.5)/count+.3*noise(i*5+hit),r=.34+.80*out(u)*(.7+.3*noise(i*7))
    stamp(d.c,acorn(...[[gold,amber],[mint,teal],[rose,deep]][i%3]),x+cos(a)*r,y+.02+sin(a)*r*.9-.35*u*u,.27+.06*noise(i),{face:d.f.face,turn:.5*sin(u*6+i),alpha:min(1,e/2,(1-u)*2.2)})
  }
}
// A kick, `big` for the ones on the beat.
function leg(d,n,perfect,foot='rightFoot'){
  const {c,t,behind,k,edge,high,at,skill,f}=d,hit=skill.hits[0].at,x=edge(0),y=high(0),[fx,fy]=at(foot)
  const u=t<hit?(t-hit+4)/4:1+(t-hit)/9
  if(behind&&perfect)right(d,n-1)
  count(d,n,perfect)
  if(behind){
    streamer(d,[-.80,.42],[.46,-.02],[fx-.06,fy-.02],u,perfect?.13:.09,perfect?{lit:gold,dull:amber}:{})
    if(perfect)streamer(d,[-.86,.80],[.30,.30],[fx-.10,fy+.04],u-.15,.10,{lit:mint,dull:teal})
    // As long as she waits, the audience claps along.
    if(f.wait)waiting(d)
    return
  }
  bow(c,perfect?gold:rose,x+.03,y,perfect?.34:.25,.13,k(0),.04)
  if(perfect)hat(c,x+.02,y,.34,clamp((t-hit)/3+.4),k(0))
  say(d,'쿵',x-.05,y+(perfect?.52:.40),perfect?.42:.28,{color:perfect?gold:cream})
  if(perfect)scatter(d,x,y,4,hit)
}
// The kick is held back: dots of a rest, one after the other.
function waiting(d){
  const {c,f,t}=d
  sticks(c,-1.9,2.7,16,d.tick,clamp(f.wait/8)*clamp((36-t)/14))
  for(let i=0;i<3;i++)if(f.wait>i*7&&t<13){
    c.globalAlpha=1
    fill(c,ink,()=>{polygon(c,12,-.32+i*.32,2.12,.085,.085);c.fill()})
    fill(c,gold,()=>{polygon(c,12,-.32+i*.32,2.12,.060,.060);c.fill()})
  }
}

const moves={
  encore(d){palm(d,1,'rightHand',false)},
  encore2(d){palm(d,2,'leftHand',false)},
  encore3(d){leg(d,3,false)},
  beat2(d){palm(d,2,'leftHand',true)},
  beat3(d){leg(d,3,true)},
  beat4(d){
    const {c,t,behind,k,edge,high,at,f}=d,floorY=d.floor,x=edge(0),y=high(0),[fx,fy]=at('leftFoot'),[bx,by]=at('rightFoot')
    const e=since(d),u=t<13?(t-8)/5:1+(t-13)/11
    if(behind){
      c.save();c.translate(0,floorY)
      right(d,4)
      for(const s of [-1,1])spotlight(c,.10+.65*s,.62,3.3,stay(t,6,10,28,46)*.5,-.9*s)
      sticks(c,-1.9,2.7,16,d.tick,stay(t,1,7,38,54))
      if(f.wait)waiting(d)
      c.restore()
      streamer(d,[-.95,.10],[.42,-.42],[fx-.06,fy-.02],u,.15,{lit:gold,dull:amber})
      streamer(d,[-1.25,.70],[-.80,-.10],[bx-.04,by],u-.1,.12,{lit:mint,dull:teal})
      return
    }
    c.save();c.translate(0,floorY);count(d,4,true);c.restore()
    bow(c,gold,x+.05,y,.48,.18,k(0),.05)
    hat(c,x+.03,y,.36,clamp((t-13)/3+.5),k(0))
    if(e>=0){
      paper(c,x,y+.1,e/46,{count:30,size:1.25,seed:7})
      scatter(d,x,y,7,13)
      // Everybody knows what is called now.
      const on=clamp((44-e)/10)
      d.text('앙코르!',.30,2.22+.08*out(e/9),.52*(1.35-.35*out(e/6)),{color:cream,edge:deep,width:22,alpha:on,turn:.06})
    }
  },

  note(d){
    const {c,t,behind,at,skill,force}=d,leaves=skill.shots[0].at
    const [mx,my]=at('leftHand'),[hx,hy]=at('rightHand')
    if(force===2){chord(d,leaves);return}
    if(behind)return
    // Sung into the left hand: the staff runs from the mouth over to the right one.
    const sung=fade(t,1,4,leaves+12)
    stamp(c,mike(),mx+.03,my+.02,.40,{turn:.30,alpha:min(1,sung*2),ay:.62})
    const run=clamp((t-2)/(leaves-3)),gone=clamp((t-leaves)/8)
    staff(c,v=>{const s=gone+(run-gone)*v;return [mx+.12+(hx-mx-.10)*s,my+.12+(hy-my-.02)*s+.16*sin(s*PI*2)*(1-s*.4)]},run-gone,.75,force?gold:rose)
    if(t<leaves){
      for(let i=0;i<3;i++){const u=((t-2)/(leaves-2)*1.5+i/3)%1;if(t>2)stamp(c,acorn(...[[rose,deep],[gold,amber]][force]),mx+.15+.35*u,my+.18+.35*u+.05*sin(u*9),.10+.06*u,{face:d.f.face,alpha:.8*fade(u,0,.2,1)})}
    }else burst(c,force?gold:rose,hx+.18,hy,(t-leaves)/10,{count:8,size:.42,from:-1,to:1,width:.03})
  },

  ribbon(d){
    const {c,t,behind,k,skill,at}=d,{hits}=skill,[first]=hits,last=hits.at(-1),off=skill.hang[0],lift=-d.floor
    const n=hits.findLastIndex(({at})=>t>=at),next=hits[n+1],big=!next,live=stay(t,first.at-2,first.at+1,last.to,off)
    if(live){
      const on=hits.reduce((s,_,i)=>max(s,k(i)),0)
      // It goes round with her, once from blow to blow, and gets longer all the time.
      // When a blow lands it passes above her face and below it.
      const spin=n<0?0:n+(next?smooth((t-hits[n].at)/(next.at-hits[n].at)):0),turns=1.2+.55*hits.length*clamp((t-first.at+1)/(last.at-first.at))
      const bottom=max(-lift+.06,-.35),top=2.25,brow=(1.96-bottom)/(top-bottom)
      coil(d,{y:[bottom,top],r:[.52+.10*on,.80+.12*on],turns:-turns,phase:(.25+turns*brow-spin)*tau,width:.13+.05*on,alpha:live*(.62+.38*on),
        lit:on?big?gold:rose:blend(rose,'#8a5a78',.35),dull:on?big?amber:deep:'#7c3f5c'})
      if(behind)ripple(c,rose,0,(t-first.at)/16,{size:.8})
      else if(on){
        const x=d.edge(0)
        clap(c,min(.95,x)+.02,1.05,big?.34:.20,big?gold:cream,on*.95,big?5:3,-.9,.9)
      }
    }else if(!behind&&t<56){
      // On the way down it floats above her.
      const [hx,hy]=at('rightHand'),w=d.tick*.35
      satin(c,v=>[hx-.10*v+.12*sin(v*7-w)*v,hy+.06+.75*v,1],v=>.10*(1-v*.6),{n:12,alpha:stay(t,off-2,off,46,56)})
    }
  },

  turn(d){
    const {c,t,behind,force,skill}=d,end=skill.frames,on=stay(t,3,7,end-14,end-4)
    if(!on)return
    const speed=[tau/19,tau/15,tau/13][force]
    if(behind){ripple(c,gold,0,(t-3)/18,{size:.7});if(force)rush(c,rose,fade(t,4,8,18)*.8,9)}
    // Two ribbons fly out from her waist, wider the further she goes.
    coil(d,{y:[.62,.88],r:[.30,.52+.10*force],turns:-.85,phase:-(t-3)*speed,width:.12,alpha:on})
    coil(d,{y:[1.22,1.02],r:[.26,.46+.08*force],turns:-.75,phase:PI-(t-3)*speed,width:.09,alpha:on,lit:[gold,gold,mint][force],dull:[amber,amber,teal][force]})
    if(behind){
      // The trace of her toe on the floor.
      c.globalAlpha=on*.9
      for(let i=0;i<8;i++){const a=-(t-3)*speed+i*.42,r=.30+.025*i;fill(c,i%2?gold:cream,()=>{polygon(c,6,cos(a)*r,.02+sin(a)*r*.19,.028*(1-i/10),.012);c.fill()})}
    }
  },
  turn2(d){
    const {c,t,behind,k,edge,high,at}=d,x=edge(0),y=high(0),[lx,ly]=at('leftHand'),[rx,ry]=at('rightHand'),u=t<10?(t-6)/4:1+(t-10)/8
    if(behind){
      rush(c,rose,fade(t,1,5,12)*.7,5);streamer(d,[-.70,1.75],[.10,2.20],[lx-.02,ly+.02],u,.11,{lit:mint,dull:teal})
      // Around both heads and not across them, and no larger than her hands reach if there
      // is only one.
      clap(c,x-.04,y+.05,d.f.touch?.72:.36,gold,k(0),9,-.15,PI+.15)
      return
    }
    streamer(d,[-.70,1.05],[.10,.55],[rx-.02,ry-.02],u,.11)
    clap(c,x-.04,y,.25,cream,k(0),6,PI+.4,tau-.4)
    say(d,'짝!',x-.04,y+.62,.44,{color:gold})
  },

  tap(d){
    const {c,t,behind,k,edge,skill,f}=d,{hits}=skill,rows=[[10,0],[16,1],[22,2]],over=t>=36
    const done=(f.count?3+2*(f.count-1):0)+rows.filter(([at,i])=>(i>0||!f.count)&&t>=at).length+(over?1:0),on=stay(t,1,6,48,60)
    if(behind)return
    // A strip of pads as on a rhythm machine, one for every tap this button can get
    // out of her, and on each of them what it sounded like. It reads from the left on
    // either side of the stage.
    const n=4+2*(skill.mash?.max||0),since=over?t-36:(t-10)%6,y=-.225
    const strip=draw=>{for(let i=0;i<n;i++)draw(i,-.42+(f.face>0?i:n-1-i)*.235,i<done,i===done-1)}
    strip((i,x,lit,now)=>{
      const pad=(grow,color)=>fill(c,color,()=>{c.beginPath();c.moveTo(x-.090-grow+.03,y+.055+grow);c.lineTo(x+.090+grow+.03,y+.055+grow);c.lineTo(x+.090+grow-.03,y-.050-grow);c.lineTo(x-.090-grow-.03,y-.050-grow);c.closePath();c.fill()})
      c.globalAlpha=on*(lit?1:.6)
      if(now&&since<8)glow(c,x,y,.32,gold+'cc',.15)
      pad(.018,ink);pad(0,lit?now?cream:i%4?rose:gold:'#5b4766')
    })
    hits.forEach((hit,i)=>{
      if(!k(i))return
      const x=edge(i),y=max(.10,d.high(i)),end=i===3
      clap(c,x-.02,y-.02,end?.30:.18,end?gold:cream,k(i),end?5:3,.1,2.2)
      if(end)bow(c,gold,x+.05,y+.06,.24,.12,k(i),.05)
    })
    // The shoes shine where they have just been.
    if(over){const [x,y]=d.at('leftFoot');streamer(d,[-.55,.32],[.10,-.02],[x-.05,y],1+(t-36)/12,.10,{lit:gold,dull:amber})}
    ripple(c,gold,edge(3)||.8,(t-36)/16,{size:.6})
    strip((i,x,lit,now)=>{
      const high=now?.10*(1-clamp(since/5)):0
      if(over&&now)d.text('쾅',x+.12*f.face,y+.14+high,.42,{color:gold,edge:ink,width:22,alpha:on,turn:.06})
      else if(lit)d.text(i%2?'닥':'타',x,y+.09+high,.20,{color:now?cream:'#ffd9c8',edge:ink,width:24,alpha:on})
    })
  },

  mic(d){
    const {c,t,behind,k,edge,high,at,f}=d,hand=at('rightHand'),size=.56
    const angles=[[1,.2],[6,.5],[14,1.95],[17,1.6],[20,-.35],[23,.35],[27,-.42],[33,-.35],[41,.5]]
    const i=max(1,angles.findIndex(([at])=>at>=t)),[a0,b0]=angles[i-1],[a1,b1]=angles[i]||angles.at(-1),angle=t>=41?.5:b0+(b1-b0)*smooth((t-a0)/(a1-a0||1))
    if(t>6.5&&t<13.5){
      // Tossed up, twice round, and back into the hand.
      if(behind)return
      const u=(t-6.5)/7,x=.27-.30*u,y=1.66+.42*u+4*.46*u*(1-u)
      c.globalAlpha=.6;arc(c,gold,x,y,.30,.30,.028,u*12,u*12+2.4)
      stamp(c,mike(),x,y,size,{turn:.3+u*tau*1.75})
      return
    }
    held(d,hand,angle,size,stay(t,1,3,41,46))
    // The hand comes down on whoever ducks a little later, so all this waits for him.
    const last=!f.touch||t<f.touch?-1:f.touch<27?0:1
    for(const n of [0,1]){
      if(!k(n)||n!==last)continue
      const x=edge(n),y=high(n)
      if(behind){
        // It is switched on: the squeal leaves behind the head that was tapped.
        c.globalAlpha=k(n);c.lineJoin='round'
        for(let j=0;j<2+n;j++)for(const [color,w] of [[ink,.075],[mint,.040]])arc(c,color,x,y+.06,.52+j*.17,.52+j*.17,w,-.30,1.05)
      }else clap(c,x+.05,y+.16,n?.28:.22,n?gold:cream,k(n),n?5:3,.7,2.5)
    }
    if(!behind&&last>=0&&t<37)d.text(last?'톡톡':'톡',edge(last)+.04,high(last)+.62,last?.38:.30,{color:last?gold:cream,edge:ink,width:20,alpha:clamp((37-t)/7),turn:.1})
  },

  curtain(d){
    const {c,t,behind,k,edge,high,at}=d,hand=at('rightHand'),[hx,hy]=hand,u=t<16?(t-9)/7:1+(t-16)/14
    if(behind){
      rush(c,rose,fade(t,5,10,22));rush(c,gold,fade(t,6,11,22)*.8,31)
      streamer(d,[-1.30,.80],[-.30,2.00],[hx-.10,hy],u,.14,{lit:gold,dull:amber});streamer(d,[-1.25,1.30],[-.35,.50],[hx-.10,hy-.03],u-.1,.11)
    }
    held(d,hand,1.2*(1-clamp((t-9)/4)),.56,stay(t,2,6,50,60))
    if(!behind)clap(c,edge(0),high(0)+.05,.34,gold,k(0),5,-1,1)
  },
  curtain2(d){
    const {c,t,behind,skill,foe,f}=d,x=(foe.x-f.x)*f.face
    skill.hits.forEach((hit,i)=>{
      const end=hit.power===2,u=(t-hit.at)/(end?26:9)
      if(u<0||u>=1)return
      const y=hit.y,near=x-.16
      if(end!==behind)return
      if(end){
        const e=t>hit.at?20+t-hit.at:20-d.state.stop
        hat(c,x-.05,y-.02,.98,clamp(.35+e/14),clamp((34-e)/12));clap(c,x-.05,y,.80,cream,clamp((28-e)/12),11,.05,PI-.05)
        return
      }
      hat(c,near+.02,y,.30,clamp(u*3+.3),1-u);clap(c,near,y,.30,i%2?mint:cream,1-u,5,.4,2.8)
      stamp(c,acorn(...[[gold,amber],[mint,teal],[rose,deep]][i%3]),near+.15+.45*u,y+.25+.7*out(u),.30,{face:f.face,turn:.4*sin(u*5+i),alpha:min(1,(1-u)*2)})
    })
  },
}
// Five lines of a staff along a way, `share` of it is there.
function staff(c,way,share,alpha,color){
  if(share<=.03||alpha<=0)return
  const n=22,points=Array.from({length:n+1},(_,i)=>way(i/n))
  const lines=()=>{c.beginPath();for(let l=-2;l<=2;l++)points.forEach(([x,y],i)=>i?c.lineTo(x,y+l*.032):c.moveTo(x,y+l*.032))}
  c.lineJoin=c.lineCap='round';lines()
  c.globalAlpha=alpha*.8;c.strokeStyle=ink;c.lineWidth=.024;c.stroke()
  c.globalAlpha=alpha;c.strokeStyle=color;c.lineWidth=.011;c.stroke()
}
// Both arms open and two voices leave at once.
function chord(d,leaves){
  const {c,t,behind,at}=d,ready=fade(t,2,9,leaves+3),gone=t-leaves
  const [lx,ly]=at('leftHand'),[rx,ry]=at('rightHand')
  if(behind){
    // They are wound out of the air between the hands.
    if(!ready)return
    c.globalAlpha=ready*.8;glow(c,(lx+rx)/2,(ly+ry)/2,.45,gold+'88')
    for(const [k,color] of [[0,mint],[1,rose]])staff(c,v=>{const a=t*.32+k*PI+v*3.6,r=.52*(1-v*.8)*(1-.35*clamp(t/leaves));return [(lx+rx)/2+cos(a)*r,(ly+ry)/2+sin(a)*r*.8]},1,ready,color)
    return
  }
  if(gone<0){
    stamp(c,acorn(mint,teal),lx+.10,ly+.10,.16+.20*clamp(t/leaves),{face:d.f.face,alpha:ready,turn:.2*sin(t*.5)})
    stamp(c,acorn(rose,deep),rx+.10,ry+.06,.16+.20*clamp(t/leaves),{face:d.f.face,alpha:ready,turn:-.2*sin(t*.5)})
    return
  }
  burst(c,mint,lx+.15,ly,gone/12,{count:8,size:.5,from:-.6,to:1.4,width:.032});burst(c,rose,rx+.15,ry,gone/12,{count:8,size:.5,from:-1.4,to:.6,width:.032,seed:5})
}

const shots={
  // It swims on its own wave and pulls the five lines behind it.
  note({c,e,shot,skill,force,age,behind,on,calm,f}){
    const [color,shade]=force===2?shot.index?[rose,deep]:[mint,teal]:force?[gold,amber]:[rose,deep]
    const [high,long]=shot.wave,wave=a=>high*sin(tau*a/long),way=e.dir*(Math.sign(e.vx)||1),fast=abs(e.vx)
    if(behind){
      const back=min(age,[.80,1.10,.95][force]/fast)
      c.globalAlpha=.75;glow(c,0,0,.40,color+'aa')
      staff(c,v=>[-back*fast*v-.10,wave(age-back*v)-wave(age)],back*fast,on?.9:.4,color)
      return
    }
    const slope=high*tau/long*cos(tau*age/long)/fast
    stamp(c,acorn(color,shade),0,.05,shot.size[1]*1.45,{face:way,turn:clamp(slope*.35,-.5,.5)*way+(calm?0:.10*sin(age*.4)),ay:.62})
  },
}

// ------------------------------------------------------------ the great stage
// Seen from the first rows. Everything behind the fighters goes by one clock: ticks
// since the microphone has touched somebody, fifteen of them are a beat.
const bar=15,quiet=108,one=150
const beats=[22,34,46,58,70,82]
const ticks=({frame,state,f})=>8+frame+3*beats.filter(at=>at<=frame).length+(frame>=124?20:0)-(f.move==='special'?state.stop:0)
const velvet=()=>keep('velvet',()=>picture(900,660,c=>{
  const n=15,w=900/n,slab=(color,a,b,flare=.05)=>{
    c.fillStyle=color;c.beginPath()
    for(let i=0;i<n;i++){c.moveTo((i+a+flare)*w,0);c.lineTo((i+b-flare)*w,0);c.lineTo((i+b)*w,664);c.lineTo((i+a)*w,664)}
    c.fill()
  }
  c.beginPath();c.moveTo(0,0);c.lineTo(900,0);c.lineTo(900,632)
  for(let i=n;i>0;i--)c.quadraticCurveTo((i-.5)*w,686,(i-1)*w,632)
  c.closePath();c.clip()
  c.fillStyle='#8a2349';c.fillRect(0,0,900,660)
  slab('#571236',0,.27);slab('#6f1a40',.27,.36,.01);slab('#b03a5f',.50,.78);slab('#d4607c',.58,.68,.02)
  const g=c.createLinearGradient(0,0,0,660);g.addColorStop(0,'#14061ecc');g.addColorStop(.30,'#14061e33');g.addColorStop(.75,'#14061e00');g.addColorStop(1,'#14061e55')
  c.fillStyle=g;c.fillRect(0,0,900,660)
  c.fillStyle=ink;c.fillRect(0,586,900,16);c.fillStyle=gold;c.fillRect(0,589,900,10)
  c.fillStyle='#a8621c';c.fillRect(0,602,900,60);c.fillStyle=gold
  for(let i=0;i<90;i++)c.fillRect(i*10,602,6,60)
}))
const pelmet=()=>keep('pelmet',()=>picture(1440,120,c=>{
  const n=10,w=144
  for(let i=0;i<n;i++){
    const swag=(k,color)=>{c.fillStyle=color;c.beginPath();c.moveTo(i*w,0);c.lineTo((i+1)*w,0);c.quadraticCurveTo((i+.5)*w,k*2,i*w,0);c.fill()}
    swag(118,ink);swag(113,gold);swag(104,'#a8621c');swag(97,'#6f1a40');swag(78,'#8a2349');swag(56,'#b03a5f');swag(34,'#8a2349')
  }
  for(let i=0;i<=n;i++){
    c.fillStyle=ink;c.beginPath();c.moveTo(i*w-17,0);c.lineTo(i*w+17,0);c.lineTo(i*w+9,84);c.lineTo(i*w-9,84);c.fill()
    c.fillStyle='#8a2349';c.beginPath();c.moveTo(i*w-13,0);c.lineTo(i*w+13,0);c.lineTo(i*w+6,68);c.lineTo(i*w-6,68);c.fill()
    c.fillStyle=gold;c.fillRect(i*w-7,66,14,15)
  }
  c.fillStyle=ink;c.fillRect(0,0,1440,17);c.fillStyle=amber;c.fillRect(0,0,1440,13);c.fillStyle=gold;c.fillRect(0,0,1440,7)
}))
// The far side of the hall: balconies, one above the other.
const tiers=[[128,.62],[186,.78],[250,.98],[322,1.22]]
const hall=()=>keep('hall',()=>picture(1440,400,c=>{
  const g=c.createLinearGradient(0,0,0,380);g.addColorStop(0,'#12071f');g.addColorStop(.55,'#35133f');g.addColorStop(1,'#7a2f55')
  c.fillStyle=g;c.fillRect(0,0,1440,400)
  for(const [y,k] of tiers){
    c.fillStyle='#1c0b2b';c.fillRect(0,y,1440,26*k);c.fillStyle='#c4566a';c.fillRect(0,y,1440,2.6*k)
    c.fillStyle='#2b1238';for(let i=0;i<40;i++)c.fillRect(i*37+6,y+7*k,24,12*k)
    c.fillStyle='#ffc94d';for(let i=0;i<20;i++)c.fillRect(i*74+34,y+11*k,6*k,3*k)
  }
}))
// A sea of light sticks, three rows of them, everybody with the same colour.
const sea=(name,main,other)=>keep('sea'+name,()=>picture(1300,96,c=>{
  c.lineCap='round'
  for(let row=0;row<3;row++){
    const y=54+row*21,n=66
    c.fillStyle='#170924';c.beginPath()
    for(let i=0;i<n;i++){const x=(i+.5*(row%2)+.4*noise(i+row*70))*1300/n;c.moveTo(x+8,y+9);c.arc(x,y+9,8,0,tau)}
    c.fill()
    for(const [halo,w] of [[1,9],[0,4.2]])for(let k=0;k<2;k++){
      c.strokeStyle=k?other:main;c.globalAlpha=halo?.26:1;c.lineWidth=w;c.beginPath()
      for(let i=0;i<n;i++){
        if((noise(i*7+row*31)>.80)!==!!k)continue
        const x=(i+.5*(row%2)+.4*noise(i+row*70))*1300/n+4,a=(noise(i*3+row)-.5)*.5,h=24+9*noise(i*5+row)
        c.moveTo(x,y-2);c.lineTo(x+sin(a)*h,y-2-cos(a)*h)
      }
      c.stroke()
    }
    c.globalAlpha=1
  }
}))
const colours={rose:['#ff8f9d',cream],mint:[mint,cream],gold:[gold,'#fff6d2']}
const truss=()=>keep('truss',()=>picture(1440,64,c=>{
  c.strokeStyle='#4a2f5c';c.lineWidth=4;c.beginPath();c.moveTo(0,6);c.lineTo(1440,6);c.moveTo(0,34);c.lineTo(1440,34)
  for(let i=0;i<72;i++){c.moveTo(i*20,i%2?6:34);c.lineTo(i*20+20,i%2?34:6)}
  c.stroke()
}))
const beam=(name,color)=>keep('beam'+name,()=>picture(150,440,c=>{
  const g=c.createLinearGradient(0,0,0,440);g.addColorStop(0,'#ffffff');g.addColorStop(.06,color);g.addColorStop(1,color+'00')
  c.fillStyle=g;c.beginPath();c.moveTo(69,0);c.lineTo(81,0);c.lineTo(150,440);c.lineTo(0,440);c.fill()
}))
// The band: round ears on the drums, long ones at the keys, sharp ones on the bass.
const players=beat=>keep('band'+beat,()=>picture(1040,420,c=>{
  c.scale(2,2);c.lineCap=c.lineJoin='round'
  const dark='#1a0b29',rim='#ffc2a8',body=(x,y,ears,lean)=>{
    c.save();c.translate(x,y);c.rotate(lean)
    for(const [color,dx,dy] of [[rim,-1.6,-1.6],[dark,0,0]]){
      c.save();c.translate(dx,dy);c.fillStyle=color
      c.beginPath();c.ellipse(0,-58,15,14,0,0,tau);c.fill()
      c.beginPath();c.moveTo(-17,-40);c.quadraticCurveTo(0,-50,17,-40);c.lineTo(13,0);c.lineTo(-13,0);c.fill()
      for(const s of [-1,1]){
        c.beginPath()
        if(ears==='long')c.ellipse(s*7,-80,4.5,14,s*.2,0,tau)
        else if(ears==='sharp'){c.moveTo(s*14,-60);c.lineTo(s*14,-80);c.lineTo(s*3,-70)}
        else c.ellipse(s*11,-70,6.5,6.5,0,0,tau)
        c.fill()
      }
      c.restore()
    }
    c.restore()
  }
  const stroke=(color,w,...p)=>{c.strokeStyle=color;c.lineWidth=w;c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke()}
  // The steps they stand on.
  c.fillStyle='#1c0b2b';c.fillRect(20,150,480,60);c.fillRect(170,118,180,40)
  c.fillStyle='#5a2850';c.fillRect(20,150,150,4);c.fillRect(350,150,150,4);c.fillRect(170,118,180,4)
  c.fillStyle=gold;for(let i=0;i<30;i++)c.fillRect(27+i*16,190,8,4)
  // Drums.
  body(260,112,'round',beat?.05:-.05)
  stroke(dark,7,[246,74],[beat?226:238,beat?46:88]);stroke(dark,7,[274,74],[beat?282:294,beat?88:46])
  stroke(cream,2.4,[beat?226:238,beat?46:88],[beat?238:218,beat?28:94]);stroke(cream,2.4,[beat?282:294,beat?88:46],[beat?302:282,beat?94:28])
  for(const s of [-1,1]){
    stroke('#6b5470',2.4,[260+s*62,120],[260+s*62,62]);c.fillStyle=amber;c.beginPath();c.ellipse(260+s*62,62,25,5,s*(beat?.22:.08),0,tau);c.fill()
    c.fillStyle=gold;c.beginPath();c.ellipse(260+s*62,60.5,22,3.4,s*(beat?.22:.08),0,tau);c.fill()
    c.fillStyle='#c4566a';c.fillRect(260+s*30-16,78,32,18);c.fillStyle=cream;c.fillRect(260+s*30-16,76,32,4)
  }
  c.fillStyle='#c4566a';c.beginPath();c.arc(260,112,31,0,tau);c.fill();c.fillStyle=cream;c.beginPath();c.arc(260,112,26,0,tau);c.fill()
  c.drawImage(acorn(),242,88,36,46)
  // Keys on the left, a bass on the right.
  body(92,150,'long',beat?.10:-.04)
  c.fillStyle='#4a2f5c';c.fillRect(56,102,84,11);c.fillStyle=cream;c.fillRect(58,100,80,4)
  stroke('#4a2f5c',3.4,[66,112],[126,150]);stroke('#4a2f5c',3.4,[128,112],[68,150]);stroke(dark,7,[82,114],[beat?86:74,100]);stroke(dark,7,[104,114],[beat?120:110,100])
  body(428,150,'sharp',beat?-.12:.06)
  c.save();c.translate(428,118);c.rotate(beat?-.42:-.24)
  c.fillStyle='#c4566a';c.beginPath();c.ellipse(-10,3,19,12,0,0,tau);c.fill();c.fillStyle=cream;c.fillRect(4,0,56,4.4);c.fillStyle=gold;c.fillRect(58,-2,10,9);c.restore()
  // Speakers at both ends.
  for(const x of [-2,474])for(const y of [70,122]){
    c.fillStyle='#24102f';c.fillRect(x,y,48,50);c.fillStyle='#5a2850';c.fillRect(x,y,48,3)
    c.fillStyle='#0f0618';c.beginPath();c.arc(x+24,y+27,17,0,tau);c.fill();c.fillStyle='#5a4a68';c.beginPath();c.arc(x+24,y+27,beat?8:6,0,tau);c.fill()
  }
}))
const boards=()=>keep('boards',()=>picture(1440,140,c=>{
  const g=c.createLinearGradient(0,0,0,140);g.addColorStop(0,'#2c1238');g.addColorStop(.35,'#54264f');g.addColorStop(1,'#7c3a5e')
  c.fillStyle=g;c.fillRect(0,0,1440,140)
  for(let i=0;i<130;i++){c.globalAlpha=.10+.16*noise(i);c.fillStyle=[rose,gold,mint,cream][i%4];c.fillRect(noise(i*3)*1440,4+noise(i*7)*20,2+3*noise(i*5),14+50*noise(i*11))}
  c.globalAlpha=1
}))

// The bones of somebody as they are on the stage right now, as a shadow.
const bent=(a,b,pole,u,v)=>{
  const n=b.map((x,i)=>x-a[i]),l=max(.01,min(u+v,hypot(...n))),k=(u*u-v*v+l*l)/(2*l),long=hypot(...n)||1
  const r=pole.map((x,i)=>x-a[i]),dot=r.reduce((s,x,i)=>s+x*n[i]/long,0),side=r.map((x,i)=>x-n[i]/long*dot),w=hypot(...side)||1,h=Math.sqrt(max(0,u*u-k*k))
  return a.map((x,i)=>x+n[i]/long*k+side[i]/w*h)
}
function shadow(c,f,rival,color,tick){
  const q=physique(f.id),p=reaction(f,rival)||combatPose(f,rival),[rx,ry,rz]=p.body,[hx,hy,hz]=p.hip
  // From the frame of the chest into the one of the stage.
  const chest=(y,z)=>{
    const a=y*cos(rx)-z*sin(rx),b=y*sin(rx)+z*cos(rx)
    return [hx-a*sin(rz)*cos(ry)+b*sin(ry),hy+a*cos(rz),hz+b*cos(ry)+a*sin(rz)*sin(ry)]
  }
  const draw=(w,...points)=>{c.lineWidth=w;c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke()}
  c.save();c.translate(f.x,f.lift||0);c.scale(f.face,1)
  c.strokeStyle=c.fillStyle=color;c.lineCap=c.lineJoin='round'
  const neck=chest(.66*q.spine,0),[nx,ny]=neck
  for(const [side,s] of [['left',-1],['right',1]]){
    const shoulder=chest(.56*q.spine,.245*s*q.chest),socket=[hx+.11*s*q.waist*sin(p.hipYaw),hy,hz+.11*s*q.waist*cos(p.hipYaw)]
    draw(.13*q.biceps,shoulder,bent(shoulder,p[side+'Hand'],p[side+'Elbow'],.325*q.arm,.295*q.arm),p[side+'Hand'])
    draw(.19*q.thigh,socket,bent(socket,p[side+'Foot'],p[side+'Knee'],.46*q.leg,.455*q.leg),p[side+'Foot'])
    const [fx,fy]=p[side+'Foot'],pitch=p[side+'Toe'][2]
    draw(.10,[fx-.04,fy],[fx+.17*cos(pitch),fy+.17*sin(pitch)])
  }
  draw(.33*q.waist,[hx,hy+.04],chest(.42*q.spine,0))
  const tip=p.head[2],sx=nx-.17*sin(tip),sy=ny+.17*cos(tip)
  c.beginPath();c.ellipse(sx,sy,.165*q.head,.185*q.head,0,0,tau);c.fill()
  if(f.id===3){
    // Her tail and the bow on top.
    const sway=.10*sin(tick*tau/60)
    c.beginPath();c.moveTo(sx-.05,sy+.16);c.quadraticCurveTo(sx-.36,sy+.12,sx-.34+sway,sy-.42);c.quadraticCurveTo(sx-.16,sy-.30,sx-.08,sy-.05);c.fill()
    c.beginPath();c.moveTo(sx-.02,sy+.17);c.lineTo(sx-.13,sy+.31);c.lineTo(sx+.02,sy+.27);c.lineTo(sx+.13,sy+.33);c.lineTo(sx+.03,sy+.17);c.fill()
  }
  c.restore()
}

// What the light rigs do on every beat, as the lean of the eight lamps.
const rigs=[i=>(3.5-i)*.15,i=>(i-3.5)*.13,()=>.34,()=>-.34]
function scene(d){
  const {c,width:w,t,part,calm,state,tick,horizon}=d,half=w/2+20,far=horizon+178,edge=494,slim=w<620
  const f=d.f,foe=d.foe,dance=part==='curtain2',shift=k=>clamp(-d.mid*d.unit*k,-60,60)
  const tc=dance?ticks(d):-1,b=floor(max(0,tc)/bar),into=max(0,tc)-b*bar,done=tc>=one,hush=dance&&tc>=quiet&&!done
  const wide=(image,y,high,x=0)=>c.drawImage(image,-720+x,y,1440,high)
  // Paint one of the large pictures at a time while the curtain is still closed.
  ;[velvet,pelmet,hall,()=>sea('rose',...colours.rose),()=>sea('mint',...colours.mint),()=>sea('gold',...colours.gold),()=>players(0),()=>players(1),boards,truss][floor(t)]?.()
  c.fillStyle='#0d0517';c.fillRect(-half,-160,half*2,720)
  const parted=dance?out((tc-1)/28):0,fall=done?clamp((tc-one-26)/15):0
  const drop=fall<1?fall*fall:1-.035*abs(sin(clamp((tc-one-41)/12)*PI))
  if(dance&&drop<1||dance&&tc<one+45){
    // Which colour everybody has in his hand.
    const name=done?'gold':b<4?'rose':'mint',light=hush?.10:clamp((tc-4)/14),pulse=calm?0:sin(PI*clamp(into/9))
    wide(hall(),0,far+4,shift(.03))
    tiers.forEach(([y,k],i)=>{
      const wave=calm?0:.26*sin(tick*tau/120+i*.7),jump=(calm?0:done?12*abs(sin(tc*tau/60+i*.5)):hush?0:5*sin(PI*clamp((into-i*1.5)/8)))*k
      c.save();c.translate(shift(.04+.02*i),y+14*k-jump);c.transform(1,0,wave,1,0,0);c.globalAlpha=light
      const long=1300*k*.8,image=sea(name,...colours[name])
      for(let x=-long*Math.ceil(half/long);x<half;x+=long)c.drawImage(image,x,-78*k*.8,long+1,78*k)
      c.restore()
    })
    c.globalAlpha=1
    // Two screens, on a narrow picture only one.
    const lit=clamp((tc-bar)/5)*(hush?0:1),sh=slim?108:132,sw=slim?min(w*.80,220):sh*1.62
    for(const side of slim?[0]:[-1,1]){
      const x=side*min(w*.345,400)+shift(.05),y=slim?142:150
      c.strokeStyle='#1c0b2b';c.lineWidth=5;c.beginPath();c.moveTo(x-sw*.36,50);c.lineTo(x-sw*.36,y);c.moveTo(x+sw*.36,50);c.lineTo(x+sw*.36,y);c.stroke()
      c.fillStyle=ink;c.fillRect(x-sw/2-7,y-sh/2-7,sw+14,sh+14)
      c.fillStyle=lit?blend('#2a1230',done?gold:b<4?rose:mint,lit):'#22102c';c.fillRect(x-sw/2,y-sh/2,sw,sh)
      if(!lit)continue
      c.save();c.beginPath();c.rect(x-sw/2,y-sh/2,sw,sh);c.clip()
      c.fillStyle='#ffffff';c.globalAlpha=.30;c.beginPath();c.ellipse(x,y+sh*.44,sw*.62,sh*.20,0,0,tau);c.fill();c.globalAlpha=1
      if(!done)d.text(String(b%4+1),x-side*sw*.33+(slim?sw*.36:0),y-sh*.10,sh*.80*(1.16-.16*out(into/7)),{font:'en',color:cream,edge:null,alpha:.72})
      const m=sh*.46,mid=(f.x+foe.x)/2
      c.save();c.translate(x-mid*m,y+sh*.42);c.scale(m,-m)
      shadow(c,foe,f,'#5a2850',tick);shadow(c,f,foe,ink,tick)
      c.restore();c.restore()
    }
    // An arch of bulbs, and under it the band plays on, two pictures in turn.
    const wing=slim?.62:1,ax=shift(.07)
    c.globalAlpha=lit||hush?1:.4
    for(const [r,color] of [[1,ink],[.97,done?'#b0632f':'#6d2c66'],[.80,done?'#d98a2b':'#85377a'],[.62,done?gold:'#a04a84']]){c.fillStyle=color;c.beginPath();c.ellipse(ax,far-34*wing,262*r*wing,196*r*wing,0,PI,tau);c.rect(ax-262*r*wing,far-34*wing-1,524*r*wing,34*wing);c.fill()}
    for(const k of [0,1]){
      const on=!hush&&lit&&(calm||done||(b+k)%2===0)
      c.fillStyle=on?'#fff6d2':'#b0632f';c.beginPath()
      for(let i=0;i<23;i++)if(i%2===k){const a=PI+(i+.5)*PI/23,x=ax+cos(a)*233*wing,y=far-34*wing+sin(a)*174*wing;c.moveTo(x+5*wing,y);c.arc(x,y,5*wing,0,tau)}
      c.fill()
    }
    c.globalAlpha=1
    const k=slim?.62:.90
    c.drawImage(players(hush||calm?0:b%2),-260*k+ax,far+6-210*k,520*k,210*k)
    wide(truss(),40,52,shift(.05))
    // Eight lamps, eight beams: they jump on the beat and then stand still.
    if(!hush&&tc>=2*bar-4){
      const was=rigs[(b+3)%4],now=rigs[b%4],u=calm?1:out(into/8),on=clamp((tc-2*bar+4)/5)
      for(let i=0;i<8;i++){
        const x=(i-3.5)*w*.128+shift(.05),a=done?(3.5-i)*.23*out((tc-one)/12+.4):calm?rigs[0](i):was(i)+(now(i)-was(i))*u,[name,color]=done?i%2?['rose',rose]:['gold',gold]:[['rose',rose],['gold',gold],['mint',mint]][(i+(b>>2))%3]
        c.save();c.translate(x,72);c.rotate(a);c.globalAlpha=(done?.70:.56)*on;c.drawImage(beam(name,color),-62,0,124,400);c.restore()
      }
    }
    c.globalAlpha=1;c.fillStyle=ink;c.beginPath()
    for(let i=0;i<8;i++){const x=(i-3.5)*w*.128+shift(.05);c.roundRect(x-9,56,18,20,5)}
    c.fill()
    // The last kick lets the whole house shine.
    if(done){
      const u=(tc-one)/30
      c.globalAlpha=.40*(1-clamp(u-.6));c.fillStyle='#ffcf6a'
      for(let i=0;i<18;i++){const a=(i+.5)*tau/18+(calm?0:tc*.004);shard(c,shift(.05)+cos(a)*700,far-90+sin(a)*700,a+PI,700*out(u*3+.3),46)}
      c.globalAlpha=1
    }
  }
  // Boards that run away from us.
  wide(boards(),far,edge-far)
  c.globalAlpha=.35;c.strokeStyle='#2a1230';c.lineWidth=1.6;c.beginPath()
  const run=(d.mid*d.unit)%70
  for(let i=-14;i<=14;i++){c.moveTo((i*70-run)*.62,far);c.lineTo((i*70-run)*1.12,edge)}
  for(const y of [10,28,54,90]){c.moveTo(-half,far+y);c.lineTo(half,far+y)}
  c.stroke();c.globalAlpha=1
  // The count of the bar: four lamps in the floor.
  const apart=min(w*.21,150),lamps=[0,1,2,3].map(i=>[(i-1.5)*apart,dance&&!hush&&(done||b%4===i)]),foot=edge-13,size=min(1,apart/78)
  const discs=(color,dy,rx,ry,which=()=>true,dx=0)=>fill(c,color,()=>{c.beginPath();for(const [x,on] of lamps)if(which(on)){c.moveTo(x+(dx+rx)*size,foot+dy);c.ellipse(x+dx*size,foot+dy,rx*size,ry,0,0,tau)}c.fill()})
  c.globalAlpha=.8;for(const [x,on] of lamps)if(on)glow(c,x,foot,70,gold+'99',26)
  c.globalAlpha=1;discs(ink,0,33,8.6);discs('#6b3a5e',-1,28,6.4,on=>!on);discs(gold,-1,28,6.4,on=>on);discs(cream,-3,13,2.4,on=>on,-5)
  // The front of the stage with its bulbs, and the pit.
  c.fillStyle='#1d0c2b';c.fillRect(-half,edge,half*2,80);c.fillStyle=amber;c.fillRect(-half,edge,half*2,11);c.fillStyle=gold;c.fillRect(-half,edge,half*2,4)
  for(const k of [0,1]){
    const on=dance&&!hush&&(calm||done||(b+k)%2===0)
    c.fillStyle=on?'#fff6d2':'#9a6a34';c.beginPath()
    for(let i=-16;i<=16;i++)if((i&1)===k){const x=i*38;if(abs(x)<half){c.moveTo(x+4.6,edge+7);c.arc(x,edge+7,4.6,0,tau)}}
    c.fill()
  }
  const x=d.x(f.x),chest=454-1.02*d.unit
  // Nobody breathes: one light, on her.
  if(hush||done&&tc<one+4){
    const k=hush?clamp((tc-quiet)/5):clamp((one+4-tc)/4)
    c.globalAlpha=.86*k;c.fillStyle='#090310';c.fillRect(-half,-160,half*2,edge+160)
    c.globalAlpha=.50*k;c.drawImage(cone(),x-112,20,224,440)
    c.globalAlpha=.72*k;fill(c,'#fff0b8',()=>{polygon(c,28,x,454,108,17);c.fill()})
    c.globalAlpha=1
  }
  // The curtain. Closed it hangs behind the two, then it flies to both sides, and
  // after the last kick it comes down from above.
  const cloth=velvet(),high=440,top=far+8-high
  if(parted<1||dance&&!slim){
    const inner=(half+10)*parted-(slim?0:46)*parted,lag=dance&&!calm?.16*sin(PI*clamp(tc/30)):0
    for(const s of [-1,1]){
      c.save();c.scale(s,1);c.transform(1,0,-lag,1,lag*top,0);c.drawImage(cloth,inner,top,half+24-inner,high);c.restore()
    }
  }
  if(fall>0){
    const y=top-high*(1-drop)
    for(const s of [-1,1]){c.save();c.scale(s,1);c.drawImage(cloth,-1,y,half+20,high);c.restore()}
    const size=min(w*.235,132)
    d.text('앙코르',0,y+high*.485,size,{color:gold,edge:ink,width:13})
  }
  const night=dance?1-clamp(tc/9):clamp(t/9)
  if(night){
    // The lights go out, and one of them finds her.
    c.globalAlpha=.62*night;c.fillStyle='#090310';c.fillRect(-half,-160,half*2,edge+160)
    if(dance||t>=12){
      const r=.98*d.unit*(dance?1:1.25-.25*out((t-12)/6))
      c.globalAlpha=.42*night;fill(c,'#fff0b8',()=>{polygon(c,40,x,chest,r,r*1.06);c.fill()})
      c.globalAlpha=.30*night;fill(c,'#fff8dc',()=>{polygon(c,40,x,chest,r*.90,r*.96);c.fill()})
      c.globalAlpha=.55*night;fill(c,'#fff0b8',()=>{polygon(c,28,x,454,r*.9,17);c.fill()})
    }
    c.globalAlpha=1
  }
  // Whoever is tall makes the picture move down, so there is more above it.
  c.fillStyle='#571236';c.fillRect(-half,-160,half*2,160);c.fillStyle='#8a2349';c.fillRect(-half,-34,half*2,26)
  c.drawImage(pelmet(),-720,-2,1440,slim?64:74)
}
// Over everything: the first rows, and what rains from the roof.
function front(d){
  const {c,width:w,part,calm,tick}=d,half=w/2+20,dance=part==='curtain2',tc=dance?ticks(d):-1,done=tc>=one,hush=dance&&tc>=quiet&&!done,b=floor(max(0,tc)/bar),into=max(0,tc)-b*bar
  const jump=calm||!dance||hush?0:done?9*abs(sin(tc*tau/40)):4*sin(PI*clamp(into/9)),up=dance&&!hush?clamp((tc-8)/12):.0
  c.lineCap='round'
  if(up){
    const color=done?gold:b<4?'#ff8f9d':mint,n=Math.round(half/28)
    for(const [shade,wide] of [['#12071f',13],[color,7.5],['#ffffff',2.2]]){
      c.strokeStyle=shade;c.lineWidth=wide;c.beginPath()
      for(let i=0;i<n;i++){
        const x=-half+(i+.5+.4*noise(i*3))*half*2/n,a=(calm?.1:.30*sin(tick*tau/120+(i%3)*.5))+(noise(i*7)-.5)*.3,y=528-jump-12*up-10*noise(i*5),long=34
        if(abs(x)<w*.20&&!done)continue
        c.moveTo(x,y);c.lineTo(x+sin(a)*long,y-cos(a)*long)
      }
      c.stroke()
    }
  }
  const long=560
  for(const [key,color,dy] of [['rim',done?'#c98a4a':dance&&!hush?'#6b3560':'#3a1c46',-2.4],['front','#0c0516',0]])
    for(let x=-long*Math.ceil(half/long);x<half;x+=long)c.drawImage(people(key+color,color,11),x,486+dy-jump,long+1,82)
  if(done)for(const [k,color] of [gold,mint,rose,cream].entries()){
    c.fillStyle=color;c.beginPath()
    for(let i=k;i<56;i+=4){
      // Shot from both sides, then it floats.
      const s=i%2?1:-1,age=(tc-one)-3*noise(i*13),slow=1-Math.exp(-age*.085)
      if(age<=0)continue
      const x=s*(half*.96-slow*half*(.25+1.35*noise(i*3)))+(calm?0:9*sin(age*.10+i)),y=430-slow*(330+190*noise(i*7))+age*(2.3+1.2*noise(i*5)),turn=calm?.6:cos(age*.16+i),r=3.4+3*noise(i*11)
      c.moveTo(x-r,y-r*.8*turn);c.lineTo(x+r,y-r*.5*turn);c.lineTo(x+r,y+r*.8*turn);c.lineTo(x-r,y+r*.5*turn);c.closePath()
    }
    c.fill()
  }
}

// ---------------------------------------------------------------------- sounds
const swing=(power,frames,kind='punch')=>v=>cues.swing(v,{power,kind,lead:frames/60})
const tss=(v,at=0,length=.04,level=.4)=>{v.air(8400,{type:'highpass',at,length,level,attack:.001});v.air(5600,{at,q:2.4,length:length*.5,level:level*.6,attack:.001})}
// Two fingers: 딱.
const snap=(v,at=0,level=.7)=>{v.air(2500,{at,q:2,length:.026,level,attack:.001});v.air(1300,{at:at+.004,q:3,length:.05,level,attack:.001});v.tone(1750,{at,to:1150,type:'triangle',attack:.001,length:.03,level:level*.3})}
// Two palms, never quite at once.
const palms=(v,at=0,level=.6)=>{for(const [late,hz] of [[0,1150],[.008,1500],[.019,980]])v.air(hz,{at:at+late,q:.9,length:late>.01?.09:.02,level,attack:.001})}
const kick=(v,at=0,level=.42)=>{v.tone(165,{at,to:50,over:.07,attack:.002,length:.22,level});v.air(2600,{at,q:1,length:.012,level:level*.8,attack:.001})}
const wood=(v,hz,at=0,level=.4)=>{v.tone(hz,{at,to:hz*.93,type:'triangle',attack:.001,length:.05,level});v.tone(hz*2.7,{at,attack:.001,length:.022,level:level*.4});v.air(hz*3,{at,q:2,length:.01,level:level*.7,attack:.001})}
const bell=(v,hz,at=0,level=.3,length=.5)=>v.fm(hz,{ratio:3.5,index:1.1,fade:.12,at,attack:.002,length,level})
// The band: a short chord of saws behind a filter that opens.
const stab=(v,root,steps,at=0,level=.3,length=.2)=>{
  const hot=v.crush(1.5,.34,170,v.sweep('lowpass',1000,{to:3800,over:.05,at}))
  for(const step of steps)for(const [detune,share] of [[1,1],[1.007,.75]])v.tone(pitch(root+step)*detune,{at,type:'sawtooth',attack:.006,hold:.04,length,level:level*share/Math.sqrt(steps.length)},hot)
}
// The beat a blow has begun goes on: one hat in between, one on the spot.
const goesOn=v=>{tss(v,.10,.025,.22);tss(v,.20,.06,.5);wood(v,1050,.20,.16)}
const met=f=>!!f.touch
// On the beat it rings, a step higher every time.
const perfect=(steps,last)=>(v,{root})=>{
  snap(v,0,.8);kick(v,0,.34)
  steps.forEach((step,i)=>bell(v,pitch(root+step),.012+i*.05,.30,i===steps.length-1?.6:.2))
  if(last)v.air(5200,{type:'highpass',length:.7,level:.24,attack:.003})
}
// The feet: ball and heel, and what it sounds like on boards.
const shoe=(hz,both=true)=>v=>{wood(v,hz,0,.52);v.air(3600,{q:1.6,length:.012,level:.8,attack:.001});v.tone(190,{to:120,attack:.001,length:.05,level:.22});if(both){wood(v,hz*1.18,.045,.26);v.air(4200,{at:.045,q:1.6,length:.008,level:.4,attack:.001})}}
// The microphone against somebody: the speakers hear it too.
const thump=(level,squeal)=>v=>{
  const hot=v.crush(3,.4,120)
  v.tone(210,{to:70,attack:.002,length:.16,level:.5*level},hot);v.air(900,{q:1,length:.05,level:.7*level,attack:.001},hot)
  v.tone(squeal,{to:squeal*1.03,at:.03,swell:.09,hold:.05,length:.16,level:.10*level,wobble:[7,14]});v.tone(squeal*1.5,{at:.06,swell:.07,length:.12,level:.035*level})
}
// Somebody sings one note into it, without a word.
const sung=(v,hz,at,length,level=.3)=>{const throat=v.mouth([[720,5,1],[1180,7,.7],[2600,9,.35]]);v.tone(hz,{at,type:'sawtooth',attack:.03,hold:length*.5,length:length*.6,level,wobble:[6,18]},throat);v.tone(hz,{at,type:'triangle',attack:.03,hold:length*.5,length:length*.6,level:level*.35,wobble:[6,18]})}
const pluck=(v,hz,at=0,level=.34)=>{v.fm(hz,{ratio:2,index:1.7,fade:.09,at,attack:.003,length:.5,level});v.tone(hz/2,{at,type:'triangle',attack:.004,length:.24,level:level*.5})}
const only=n=>f=>f.force===n
// A satin ribbon tears through the air and plays the next tone of a run.
const silk=(step,last)=>(v,{root})=>{
  v.air(1500,{via:4600,to:1900,q:1.1,swell:.03,length:last?.26:.10,level:last?.62:.42})
  pluck(v,pitch(root+step),.03,last?.34:.24)
  if(last){bell(v,pitch(root+step+12),.035,.18,.6);cues.swing(v,{power:2,kind:'kick',lead:.033})}
}
// One beat of the great dance: drum, bass, chord, hands of the crowd, and a line
// on top that climbs.
const chords=[[31,35,38],[31,36,40],[33,36,40],[33,38,42],[29,33,36],[31,35,38]]
const line=[43,47,48,50,52,55]
const pulse=i=>(v,{root})=>{
  kick(v,0,.5);v.tone(pitch(root+[7,0,9,2,5,7][i]),{type:'triangle',attack:.004,hold:.07,length:.10,level:.34})
  stab(v,root,chords[i],0,.30,.16);pluck(v,pitch(root+line[i]),.004,.30);palms(v,.002,.30);tss(v,.125,.03,.26)
}
const crowd=(v,at,swell,length,level)=>{for(const [hz,q] of [[620,1.1],[1250,1.4],[2500,1.6]])v.air(hz,{at,via:hz*1.25,to:hz,q,swell,length,level:level*(700/hz)**.35})}

export const show={
  moves,shots,scene,front,words:'딱짝쿵톡타닥쾅앙코르!1234',
  face:{frame:9,turn:.52,rise:-.02,near:.86},
  view:{curtain:[[1,1.0,.1],[16,1.08,.2]],
    curtain2:[[1,1.08,.2],[22,1.14,.1],[82,1.20,.1],[98,1.36,-.36],[118,1.40,-.36],[124,1.02,.2],[162,1.0,.35]]},
  // Whatever she hits, a small bell answers.
  mark:v=>{v.fm(1760,{ratio:3.5,index:.9,fade:.05,at:.012,attack:.002,length:.16,level:.10});v.air(7600,{type:'highpass',at:.012,length:.05,level:.12,attack:.001})},
  sounds:{
    encore:[[4,1,swing(0,6),only(0)],[6,1,swing(0,6),only(1)],[7,1,swing(1,8),only(2)],[10,.8,goesOn,met]],
    encore2:[[7,1,swing(0,6)],[13,.8,goesOn,met]],
    encore3:[[6,1,swing(1,7,'kick')],[13,.7,v=>{v.tone(120,{to:62,length:.22,level:.4,attack:.002});v.air(420,{q:1,length:.08,level:.4,attack:.001})},met],
      [8,.8,v=>{for(const at of [0,.25,.5])palms(v,at,.45);crowd(v,0,.4,.4,.12)},f=>f.wait>3]],
    beat2:[[1,.62,perfect([43,47])],[7,1,swing(0,6)],[13,.8,goesOn,met]],
    beat3:[[1,.62,perfect([45,50,54])],[6,1,swing(1,7,'kick')],[13,.8,goesOn,met],
      [8,.8,v=>{for(const at of [0,.25,.5])palms(v,at,.45);crowd(v,0,.4,.4,.12)},f=>f.wait>3]],
    beat4:[[1,.62,perfect([47,52,55,59],true)],[5,1,swing(2,8,'kick')],
      [13,.6,(v,{root})=>{kick(v,0,.5);stab(v,root,[31,35,38,43],0,.4,.5);v.air(5200,{type:'highpass',length:.9,level:.34,attack:.002});crowd(v,.05,.18,.9,.30)},met,1.6]],
    note:[[1,.7,(v,{root})=>{sung(v,pitch(root+31),0,.16,.34);tss(v,0,.03,.2)},only(0)],[1,.7,(v,{root})=>sung(v,pitch(root+38),0,.20,.34),only(1)],
      [1,.8,(v,{root})=>{sung(v,pitch(root+35),0,.28,.28);sung(v,pitch(root+42),.10,.20,.24)},only(2)],
      [12,.46,(v,{root})=>pluck(v,pitch(root+31),0,.42),only(0)],[14,.6,(v,{root})=>{pluck(v,pitch(root+38),0,.40);bell(v,pitch(root+50),.02,.10,.3)},only(1)],
      [20,.55,(v,{root})=>{pluck(v,pitch(root+35),0,.36);pluck(v,pitch(root+42),.03,.34);v.air(3000,{via:5200,to:2200,q:1.2,swell:.03,length:.2,level:.3})},only(2)]],
    ribbon:[[1,.8,v=>{v.air(900,{via:3400,to:2400,q:1.2,swell:.08,length:.14,level:.6});v.tone(520,{to:1240,over:.09,type:'triangle',attack:.01,length:.07,level:.16})}],
      [3,.6,silk(36),f=>f.force!==2],[4,.6,silk(31),only(2)],[10,.5,silk(43,true),only(0)],[10,.6,silk(40),only(1)],[18,.5,silk(43,true),only(1)],
      [10,.6,silk(35),only(2)],[16,.65,silk(38),only(2)],[22,.6,silk(43),only(2)],[29,.55,silk(47,true),only(2)]],
    turn:[[2,.7,v=>{v.air(700,{via:2600,to:900,q:1,swell:.12,length:.22,level:.62});v.air(2400,{via:5400,to:2600,q:1.4,at:.03,swell:.11,length:.16,level:.32});v.tone(1380,{to:1720,over:.05,at:.02,attack:.006,length:.05,level:.10})}],
      [13,.7,(v,{root})=>{v.air(800,{via:2300,to:800,q:1,swell:.09,length:.2,level:.5});bell(v,pitch(root+50),.05,.14,.4)}]],
    turn2:[[4,1,swing(1,6)],[10,.8,v=>{palms(v,0,.8);palms(v,.03,.4)}]],
    tap:[[4,.7,v=>v.air(500,{via:1500,to:700,q:1.4,swell:.05,length:.05,level:.5})],
      [10,.8,shoe(820)],...[0,1,2].flatMap(n=>[[16,.65,shoe(980,false),f=>f.count===n],[22,.65,shoe(1100,false),f=>f.count===n]]),
      [31,1,swing(1,5,'kick')],[36,.65,v=>{shoe(620)(v);kick(v,0,.4);v.air(1800,{to:700,at:.01,q:1.4,length:.14,level:.4,attack:.002})}]],
    mic:[[5,.7,(v,{root})=>{v.air(900,{via:2600,to:1500,q:1.6,swell:.05,length:.16,level:.5});for(const i of [0,1,2,3])v.tone(1500+i*160,{at:.02+i*.045,attack:.004,length:.03,level:.10});bell(v,pitch(root+55),.06,.10,.3)}],
      [13,.6,v=>palms(v,0,.4)],[14,1,swing(1,6)],[20,.75,thump(.8,2500),met],[24,.8,swing(0,4)],[28,.7,thump(1.1,3150),f=>f.touch>27]],
    curtain:[[1,.8,v=>{for(let i=0;i<9;i++)tss(v,i*.026,.02,.10+.035*i);v.air(300,{via:900,to:300,q:.8,swell:.2,length:.12,level:.4})}],[8,1,swing(2,8)],[16,.65,thump(1,2800)]],
    // The cloth flies aside and the whole house is there.
    curtain2:[[1,.9,(v,{root})=>{v.air(1200,{via:3600,to:1500,q:.9,swell:.14,length:.36,level:.62});v.crumbs(12,{at:.05,over:.35,low:2600,high:5200,q:7,length:.03,level:.5,early:1});crowd(v,.08,.4,1.1,.34);v.tone(pitch(root+7),{to:pitch(root+19),over:.45,at:.02,type:'sawtooth',swell:.42,length:.06,level:.16},v.sweep('lowpass',500,{to:3200,over:.45}))},null,1.9],
      [7,.6,v=>{kick(v,0,.44);wood(v,1300,0,.34);tss(v,.125,.03,.26)}],
      ...[0,1,2,3,4,5].map(i=>[beats[i],.52,pulse(i)]),
      // Two beats of nothing, but for the crowd that holds its breath and two sticks.
      [86,.7,v=>{v.air(5200,{type:'highpass',length:.05,level:.3,attack:.001});v.air(2600,{via:3400,to:2000,q:1.8,at:.05,swell:.22,length:.25,level:.14})}],
      [109,.8,v=>{wood(v,1300,0,.42);wood(v,1300,.125,.42)}],[116,1,swing(2,8,'kick')],
      [124,.7,(v,{root})=>{kick(v,0,.6);stab(v,root,[24,31,36,40,43],0,.52,1.1);for(const [i,step] of [43,48,52,55,60].entries())bell(v,pitch(root+step),.02+i*.055,.22,i===4?1.2:.3)
        v.air(4600,{type:'highpass',length:1.7,level:.36,attack:.002});for(const at of [.04,.11])v.air(1500,{at,to:500,q:.8,length:.09,level:.7,attack:.001});crowd(v,.10,.35,1.9,.55)},null,2.9],
      [145,.6,v=>{v.air(260,{to:120,type:'lowpass',length:.3,level:.7,attack:.004});v.air(1600,{to:700,q:.9,length:.2,level:.3,attack:.004})}]],
  },
}
