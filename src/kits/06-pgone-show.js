// pgone's world: a golden cup with a ram's horns for handles, rings on water,
// liquid light, and lambs that one counts until the eyes fall shut.
import {arc,blend,clamp,fade,fill,glow,noise,out,picture,polygon,shard,smooth,tau} from '../arena-brushes.js'
import {tones} from '../arena-impacts.js'
import {height,limbBox} from '../contact.js'
import {pitch} from '../sound-voice.js'
import {cues,glass} from '../sound-effects.js'

const {abs,atan2,cos,floor,hypot,max,min,round,sin,PI}=Math
const gold='#ffcd3d', light='#fff3c4', brass='#e08a2c', umber='#7c4218', ruby='#e82c32', ink='#1a1030'
const slate='#839bbf', dew='#cfe0f6', wool='#fff7e8', shade='#d6c9e4', dusk='#565079', blush='#ff9fb0'

// A value that follows [frame, value] rows, eased from one to the next.
const along=(t,rows)=>{
  const i=rows.findIndex(([at])=>t<=at)
  if(i<1)return rows.at(i)[1]
  const [a,x]=rows[i-1],[b,y]=rows[i]
  return x+(y-x)*smooth((t-a)/(b-a))
}
// Still things are painted once, `fine` points to a metre, [left, right, low, high]
// around their origin.
const fine=440, stills=new Map()
const still=(key,[l,r,b,h],paint,dots=fine)=>{
  if(!stills.has(key))stills.set(key,{l,b,w:r-l,h:h-b,image:picture((r-l)*dots,(h-b)*dots,c=>{
    c.translate(-l*dots,h*dots);c.scale(dots,-dots);c.lineJoin=c.lineCap='round';paint(c)
  })})
  return stills.get(key)
}
const stamp=(c,{l,b,w,h,image},x,y,{turn=0,wide=1,high=wide,alpha=1}={})=>{
  if(alpha<=0||!wide||!high)return
  c.save();c.translate(x,y);c.rotate(turn);c.scale(wide,-high);c.globalAlpha=alpha
  c.drawImage(image,l,-b-h,w,h);c.restore()
}
// Rounded things with a dark outline, all of one colour.
const blobs=(c,color,list,grow=0)=>fill(c,color,()=>{for(const [x,y,r,ry=r] of list){c.beginPath();c.ellipse(x,y,r+grow,ry+grow,0,0,tau);c.fill()}})
const line=(c,color,width,points)=>{
  c.beginPath();for(const [x,y] of points)c.lineTo(x,y)
  c.strokeStyle=color;c.lineWidth=width;c.stroke()
}
// Drops of gold, [x, y, size].
function drops(c,list,color=gold){
  blobs(c,ink,list,.016);blobs(c,color,list)
  blobs(c,light,list.map(([x,y,r])=>[x-r*.25,y+r*.3,r*.34]))
}
// A ring lying in the air or on the floor. Its far half belongs behind the bodies.
const hoop=(c,color,x,y,r,width,behind,flat=.19)=>arc(c,color,x,y,r,r*flat,width,behind?0:PI,behind?PI:tau)

// ------------------------------------------------------------------- the cup
// Its stem lies in the origin.
const goblet=()=>still('cup',[-.31,.31,-.20,.42],c=>{
  // Horns curl out of the bowl and back to it.
  const horn=(s,color,width)=>{
    c.strokeStyle=color;c.lineWidth=width
    c.beginPath();c.moveTo(s*.120,.235);c.bezierCurveTo(s*.20,.30,s*.285,.235,s*.250,.145)
    c.bezierCurveTo(s*.228,.090,s*.160,.105,s*.168,.155);c.bezierCurveTo(s*.174,.185,s*.206,.180,s*.208,.160)
    c.stroke()
  }
  for(const s of [-1,1]){horn(s,ink,.066);horn(s,brass,.040);horn(s,gold,.020)}
  const bowl=g=>{c.beginPath();c.moveTo(-.140-g,.300+g*.5);c.bezierCurveTo(-.140-g,.150,-.100-g,.085-g,-.040-g,.060-g)
    c.lineTo(.040+g,.060-g);c.bezierCurveTo(.100+g,.085-g,.140+g,.150,.140+g,.300+g*.5);c.closePath()}
  const foot=g=>{c.beginPath();c.moveTo(-.026-g,.066);c.lineTo(-.022-g,-.060);c.quadraticCurveTo(-.034-g,-.108+g,-.110-g,-.122+g*.6)
    c.lineTo(-.112-g,-.150-g);c.lineTo(.112+g,-.150-g);c.lineTo(.110+g,-.122+g*.6);c.quadraticCurveTo(.034+g,-.108+g,.022+g,-.060);c.lineTo(.026+g,.066);c.closePath()}
  c.fillStyle=ink;foot(.018);c.fill();bowl(.018);c.fill()
  c.fillStyle=brass;foot(0);c.fill();bowl(0);c.fill()
  c.save();bowl(0);c.clip()
  c.fillStyle=gold;c.beginPath();c.moveTo(-.055,.05);c.quadraticCurveTo(-.085,.16,-.075,.32);c.lineTo(.2,.32);c.lineTo(.2,.05);c.fill()
  c.fillStyle=light;c.beginPath();c.moveTo(.062,.09);c.quadraticCurveTo(.100,.16,.098,.31);c.lineTo(.072,.31);c.quadraticCurveTo(.076,.17,.046,.09);c.fill()
  c.fillStyle=umber;c.fillRect(-.2,.236,.4,.010)
  c.restore()
  c.fillStyle=gold;c.fillRect(-.004,-.10,.016,.14);c.beginPath();c.ellipse(.030,-.136,.066,.008,0,0,tau);c.fill()
  c.fillStyle=ink;polygon(c,6,-.006,.165,.040,.046,PI/2);c.fill()
  c.fillStyle=ruby;polygon(c,6,-.006,.165,.028,.034,PI/2);c.fill()
  c.fillStyle='#ffb0a0';polygon(c,3,.002,.176,.010,.012,.6);c.fill()
  // The mouth, seen a little from above.
  blobs(c,ink,[[0,.302,.160,.044]]);blobs(c,light,[[0,.303,.144,.032]]);blobs(c,umber,[[0,.300,.126,.023]])
})
// Where the middle of a fist is, as drawn in this image.
function fist(d,name){
  const [x,y]=d.at(name),b=limbBox({...d.f,frame:round(d.t)},d.foe,name)
  return [x+(b.x-b.px)*.244,y+(b.y-b.py)*.244]
}
// `full` from 0 to 1 is what is in it, `lit` how much that shines. Gives back where
// its mouth is.
function cup(d,x,y,{turn=0,size=1,full=0,lit=0}={}){
  const {c}=d,mouth=[x-sin(turn)*.31*size,y+cos(turn)*.31*size]
  if(size<=0)return mouth
  if(lit){c.globalAlpha=lit;glow(c,x-sin(turn)*.2,y+cos(turn)*.2,.46*size,gold+'99')}
  stamp(c,goblet(),x,y,{turn,wide:size})
  if(full){
    c.save();c.translate(x,y);c.rotate(turn);c.scale(size,size);c.globalAlpha=1
    blobs(c,blend(gold,'#ffffff',lit*.7),[[0,.300,.122*(.4+.6*full),.021*(.4+.6*full)]]);c.restore()
  }
  return mouth
}
// It comes out of the pendant on his chest and goes back there.
const kept=({t,skill},to)=>(skill.part?1:out((t-1)/5))*clamp((to-t)/7)
const carried=(d,to,options={})=>cup(d,...fist(d,'rightHand'),{...options,size:kept(d,to)})
// Lifted with both hands, the stem between his fists.
const lifted=(d,to,options={})=>{
  const [x,y]=fist(d,'rightHand'),[i,j]=fist(d,'leftHand'),turn=1.3*atan2(j-y,i-x)
  return cup(d,(x+i)/2-.05*sin(turn),(y+j)/2+.05,{turn,...options,size:1.3*kept(d,to)})
}
// A struck cup: rings of sound that run away from it, `u` from 0 to 1.
function ringing(c,x,y,u,size=.5,color=light){
  if(u<=0||u>=1)return
  for(let i=0;i<3;i++){
    const r=size*(.25+.75*out(u)-.16*i)
    if(r>.05){c.globalAlpha=(1-u)*(1-.28*i);arc(c,i?slate:color,x,y,r,r,.030*(1-u*.6))}
  }
}
// A flash on polished metal: a star of four points.
function glint(c,x,y,u,size=.3){
  if(u<=0||u>=1)return
  const r=size*sin(u*PI)
  for(const [color,k] of [[gold,1],['#ffffff',.62]])fill(c,color,()=>{for(let i=0;i<4;i++){c.globalAlpha=1;shard(c,x,y,i*PI/2+.12,r*k*(i%2?1:.7),r*.10*k)}})
}

// -------------------------------------------------------------------- the lamb
const curls=Array.from({length:11},(_,i)=>{const a=i*tau/11;return [-.035+cos(a)*.170,.012+sin(a)*.100,.082+.018*noise(i*3)]})
const lamb=leaps=>still('lamb'+leaps,[-.42,.44,-.32,.34],c=>{
  const legs=leaps?[[[-.15,-.07],[-.30,-.13]],[[.09,-.08],[.26,-.16]],[[-.11,-.08],[-.24,-.19]],[[.13,-.07],[.31,-.11]]]
    :[[[-.15,-.08],[-.16,-.215]],[[.06,-.08],[.065,-.215]],[[-.09,-.08],[-.085,-.225]],[[.12,-.08],[.135,-.225]]]
  const leg=([a,b],color)=>{line(c,ink,.088,[a,b]);line(c,color,.054,[a,b]);line(c,'#2f2a4a',.054,[[b[0]*.93+a[0]*.07,b[1]*.93+a[1]*.07],b])}
  legs.slice(0,2).forEach(l=>leg(l,'#443e63'))
  legs.slice(2).forEach(l=>leg(l,dusk))
  const body=[...curls,[-.035,.012,.19,.12]]
  blobs(c,ink,body,.020);blobs(c,shade,body)
  blobs(c,wool,curls.map(([x,y,r])=>[x*.95-.002,y*.92+.024,r*.86]));blobs(c,wool,[[-.035,.03,.18,.10]])
  c.lineCap='round'
  for(const [x,y,a] of [[-.17,.075,.4],[-.19,-.02,1.4],[.055,.095,-.2],[-.05,.11,.1]])arc(c,shade,x,y,.030,.026,.012,a,a+3.4)
  // The head, asleep like whoever it is going to meet.
  c.save();c.translate(.215,.075);c.rotate(leaps?.10:-.06)
  const ear=(x,y,a,color)=>{c.save();c.translate(x,y);c.rotate(a);blobs(c,ink,[[-.035,0,.056,.029]],.016);blobs(c,color,[[-.035,0,.056,.029]]);blobs(c,blush,[[-.034,-.002,.034,.013]]);c.restore()}
  blobs(c,ink,[[0,0,.098,.088],[.058,-.030,.052,.044]],.018)
  blobs(c,dusk,[[0,0,.098,.088]]);blobs(c,'#7a73a3',[[.058,-.030,.052,.044]])
  blobs(c,ink,[[.090,-.020,.008,.006]])
  c.lineCap='round';arc(c,wool,.022,.022,.024,.020,.012,PI*1.08,PI*1.92)
  blobs(c,blush,[[.012,-.026,.019,.012]])
  ear(-.055,.030,.42,dusk)
  const top=[[-.055,.090,.040],[-.008,.104,.047],[.042,.088,.036]]
  blobs(c,ink,top,.018);blobs(c,shade,top);blobs(c,wool,top.map(([x,y,r])=>[x,y+.010,r*.84]))
  c.restore()
  // A bell, so that nobody gets lost.
  blobs(c,ink,[[.155,-.055,.030]],.014);blobs(c,gold,[[.155,-.055,.030]]);blobs(c,light,[[.148,-.046,.010]]);blobs(c,ink,[[.157,-.070,.007]])
})
// A tuft of wool, and the bed that is made of it.
const tuft=()=>still('tuft',[-.16,.16,-.14,.14],c=>{
  const list=[0,1,2,3,4,5].map(i=>[cos(i*tau/6)*.062,sin(i*tau/6)*.048,.050])
  blobs(c,ink,list,.016);blobs(c,shade,list);blobs(c,wool,[...list.map(([x,y,r])=>[x*.94,y*.9+.012,r*.82]),[0,.01,.06]])
})
const bed=()=>still('bed',[-1.05,1.05,-.34,.34],c=>{
  const list=Array.from({length:15},(_,i)=>{const u=i/14*2-1;return [u*.86,-.02-.05*noise(i*5)+.05*(i%2),.15+.10*(1-u*u)*(.7+.3*noise(i))]})
  blobs(c,ink,list,.022);blobs(c,shade,list)
  blobs(c,wool,list.map(([x,y,r])=>[x*.985,y+r*.20,r*.80]));blobs(c,'#ffffff',list.filter((_,i)=>i%3===1).map(([x,y,r])=>[x-.03,y+r*.42,r*.36]))
})
// Letters of somebody who sleeps, from a head at x, y. `n` ticks after he nodded off.
function snore(d,x,y,n,left=1,way=1){
  for(let i=0;i<3;i++){
    const u=(n-i*7)/30
    if(u<=0||u>=1)continue
    d.text('z',x+way*(.08+.34*u)+.05*sin(u*7+i),y+.06+.56*u,.22+.16*u,{font:'en',color:dew,alpha:min(1,(1-u)*2.2)*left,turn:.25*sin(u*5+i)})
  }
}

// ----------------------------------------------------------- what the floor gives
// A crown as a drop makes it when it falls into milk, seen a little from above. Its
// far wall stands behind whoever is in it, its near one only reaches the knees.
const crown=far=>still('crown'+far,[-.72,.72,-.20,1.40],c=>{
  const n=far?8:7,petals=Array.from({length:n},(_,i)=>{
    const a=(far?1-(i+.5)/n:1+(i+.5)/n)*PI,x=cos(a),y=sin(a)*.085
    return {x:x*.41,y,u:x*.57+.02*(noise(i*9)-.5),v:(far?.90:.36)+(far?.34:.22)*noise(i*7+(far?2:5))+y,w:far?.15:.16,r:.034+.018*noise(i*3+1),deep:abs(x)}
  }).sort((p,q)=>far?p.deep-q.deep:q.deep-p.deep)
  // Broad below, a thin neck, and a drop that is about to come off.
  const petal=({x,y,u,v,w,r},g,k=1)=>{
    const h=v-y,neck=.017*k+g,lean=x+(u-x)*.35
    w*=k;c.beginPath();c.moveTo(x-w-g,y-g)
    c.bezierCurveTo(x-w*.80-g,y+h*.30,lean-w*.10-neck,y+h*.42,u-neck,v-.03);c.lineTo(u+neck,v-.03)
    c.bezierCurveTo(lean+w*.10+neck,y+h*.42,x+w*.80+g,y+h*.30,x+w+g,y-g);c.closePath();c.fill()
    c.beginPath();c.arc(u,v,r*k+g,0,tau);c.fill()
  }
  const lake=(color,g,from=0,to=tau)=>{c.fillStyle=color;c.beginPath();c.ellipse(0,0,.60+g,.105+g,0,from,to);c.fill()}
  if(far){lake(ink,.022);lake(brass,0);lake(gold,-.025);lake(umber,-.075)}
  c.fillStyle=ink;for(const p of petals)petal(p,.022)
  for(const p of petals){
    c.fillStyle=ink;petal(p,.007)
    c.fillStyle=far?'#a8561a':brass;petal(p,0)
    c.fillStyle=far?brass:gold;petal({...p,x:p.x+.026,u:p.u+.006,v:p.v+.004},0,.64)
    c.fillStyle=far?'#f0a63a':light;petal({...p,x:p.x+.055,u:p.u+.012,v:p.v+.010},0,.24)
  }
  if(far)return
  // The near rim of the pool it rises from.
  c.save();c.beginPath();c.rect(-1,-.3,2,.27);c.clip()
  lake(ink,.022);lake(brass,0);c.translate(0,.022);lake(gold,-.004);c.restore()
  c.lineCap='round';arc(c,light,0,.012,.52,.088,.014,PI*1.12,PI*1.42)
})
// Whoever stands in the way of it is in the middle of its rings.
function shock({c,e,shot,age,on,behind,calm,floor}){
  const half=shot.size[0]/2,a=age-shot.wait,all=shot.life-shot.wait
  if(!on){
    // A ring that closes, and water that begins to tremble.
    const u=clamp(age/(shot.wait-1)),beat=calm?0:sin(age*1.5)*.012*u
    if(!behind)return
    c.globalAlpha=.30+.35*u;arc(c,ink,0,floor+.01,half*.96,half*.185,.050,PI/2-PI*u,PI/2+PI*u)
    c.globalAlpha=.45+.5*u;arc(c,gold,0,floor+.01,half*.96,half*.185,.026,PI/2-PI*u,PI/2+PI*u)
    for(const k of [.62,.30]){c.globalAlpha=.55*u;arc(c,k>.5?slate:dew,0,floor+.01+beat,half*k*(1.15-.15*u),half*k*.19,.014)}
    return
  }
  const met=e.rest?clamp(1-(shot.every-e.rest-3)/7):1,up=a<3?.45+.30*a:1.12-.12*min(1,(a-2)/3),sink=1-.42*smooth((a-all+4)/4)
  const high=min(1.12,up)*sink,wide=.90+.10*out(a/4)+.04*(a/all)
  if(behind){c.globalAlpha=.75*met;glow(c,0,floor+.35,.95,gold+'88',.75)}
  stamp(c,crown(behind),0,floor,{wide,high,alpha:met})
  // The note itself: rings that climb out of the floor.
  for(let i=0;i<3;i++){
    const u=((calm?a*.06:a*.11)+i/3)%1,r=half*(.70+.32*u)
    c.globalAlpha=met*sin(u*PI)*.95
    hoop(c,i%2?dew:light,0,floor+.08+1.05*u,r,.026,behind)
  }
}
// Molten gold: a stream that falls out of the cup, then a puddle.
const pool=()=>still('pool',[-.56,.56,-.15,.15],c=>{
  const edge=[[0,0,.455,.082],[-.30,.018,.17,.060],[.27,-.016,.20,.064],[.08,.030,.24,.062],[-.10,-.030,.24,.062]]
  blobs(c,ink,edge,.022);blobs(c,umber,edge,.004);blobs(c,brass,edge.map(([x,y,r,q])=>[x,y+.008,r*.97,q*.92]))
  blobs(c,gold,edge.map(([x,y,r,q])=>[x*.92,y*.8+.012,r*.84,q*.70]))
  blobs(c,light,[[-.20,.034,.10,.014],[-.02,.044,.045,.008],[.22,-.004,.055,.009]])
})
const falls=new Map()
// Where the front of the stream is after each tick, as shots.js moves it.
function fall(shot){
  if(!falls.has(shot)){
    const way=[[0,shot.y]]
    let {vy,y}=shot,x=0
    while(y>shot.size[1]/2&&way.length<90){vy+=shot.ay;y+=vy;x+=shot.vx;way.push([x,max(y,shot.size[1]/2)])}
    falls.set(shot,way)
  }
  return falls.get(shot)
}
function molten({c,shot,age,behind,calm,floor}){
  const way=fall(shot),land=way.length-1,[ex,ey]=way[min(age,land)],flow=11
  if(!behind&&age<land+flow){
    // Poured for `flow` ticks, every bit of it falls the same way.
    const rope=[]
    for(let a=max(0,age-flow);a<=min(age,land);a++){const [x,y]=way[a];rope.push([x-ex,y-ey])}
    if(rope.length>1){
      c.globalAlpha=1;c.lineCap=c.lineJoin='round'
      line(c,ink,.118,rope);line(c,brass,.082,rope);line(c,gold,.056,rope);line(c,light,.016,rope.map(([x,y])=>[x-.012,y]))
    }
    if(age<=land)drops(c,[[0,0,.062],[.07,.10,.026],[-.05,.16,.020]])
    c.lineCap='butt'
  }
  if(age<land)return
  const n=age-land,left=shot.life-age,wide=(.40+.54*out(n/7))*(1-.12*smooth((40-left)/34)),alpha=clamp(left/5)
  if(behind){
    c.globalAlpha=.55*alpha;glow(c,0,floor+.10,.62*wide,gold+'88',.26)
    stamp(c,pool(),0,floor+.02,{wide,alpha})
    if(left<50){c.globalAlpha=.55*smooth((50-left)/40)*alpha;blobs(c,umber,[[0,floor+.03,.36*wide,.052]])}
    return
  }
  if(n<8)drops(c,[-1,-.45,.35,1].map((s,i)=>{const u=n/8;return [s*.40*(.4+u),floor+.05+(.30+.12*noise(i))*u*(1.25-u)*2,.030*(1-u*.6)]}))
  // It is hot: bubbles that burst, and air that shivers over it.
  for(let i=0;i<4;i++){
    const u=((calm?0:age*.021)+noise(i*11))%1,x=(noise(i*6)-.5)*.62*wide
    c.globalAlpha=alpha*.95
    if(u<.7)blobs(c,light,[[x,floor+.030,.010+.030*u,.008+.022*u]])
    else arc(c,light,x,floor+.045,.045+.05*(u-.7),.026,.010*(1-u)*3)
  }
  c.lineCap='round'
  for(let i=0;i<3;i++){
    const u=((calm?.4:age*.016)+i/3)%1,x=(i-1)*.24*wide,y=floor+.08+.34*u
    c.globalAlpha=alpha*.55*sin(u*PI)
    line(c,light,.016,[0,1,2,3,4].map(j=>[x+.028*sin(j*1.5+age*(calm?0:.16)+i*2),y+j*.045]))
  }
  c.lineCap='butt'
}

function hopping(d){
  const {c,e,shot,age,behind,calm,floor,foe}=d
  const low=e.y-shot.size[1]/2,leaps=low>.07?1:0,gone=e.rest?shot.every-e.rest:0,faint=gone?.50*clamp((shot.life-age)/14):clamp((shot.life-age)/8)
  if(behind){
    c.globalAlpha=.30*faint;blobs(c,ink,[[0,floor+.015,.24*(1-.35*min(1,low)),.040]])
    // Stars trail behind it like in a picture book.
    if(!gone)for(let i=0;i<3;i++){
      const u=((calm?0:age*.035)+i/3)%1,x=-.30-.42*u,y=.05+.16*sin(i*2.4+age*.05)
      c.globalAlpha=(1-u)*.9;fill(c,i%2?gold:dew,()=>{for(let j=0;j<4;j++)shard(c,x,y,j*PI/2,.075*(1-u*.6),.016)})
    }
    return
  }
  // Flat where it lands, long where it leaps.
  const pace=e.vy/(abs(shot.vy)||1),press=leaps?0:clamp(1-low/.07)*.16,high=1-press+.07*abs(pace)*leaps,born=out((age+2)/6),big=1.16
  // What can be touched is a little taller than the lamb.
  const y=low-e.y+.25*big-press*.12
  stamp(c,lamb(leaps),0,y,{turn:clamp(pace*.22,-.28,.28)*leaps,wide:(2-high)*born*big,high:high*born*big,alpha:faint})
  d.text(String(e.n),-.050,y+.034,.29*born,{font:'en',color:'#3d5488',edge:null,alpha:faint})
  if(age<9)puffy(c,-.06,y,age/9,.38)
  // Whoever it has touched nods off.
  if(gone&&foe.move==='hurt'&&gone<44){const way=sign(e);snore(d,(foe.x-e.x)*way,foe.lift+height(foe.id)-.04-e.y,gone)}
}
const sign=e=>e.dir*(Math.sign(e.vx)||1)
// Bits of wool that fly up, `u` from 0 to 1.
function puffy(c,x,y,u,size=.4,count=7){
  if(u<=0||u>=1)return
  const list=Array.from({length:count},(_,i)=>{const a=i*tau/count+noise(i),r=size*out(u)*(.55+.45*noise(i*3));return [x+cos(a)*r,y+sin(a)*r*.7+.06*u,.040*(1-u)]})
  c.globalAlpha=1;blobs(c,ink,list,.010);blobs(c,wool,list)
}

// ----------------------------------------------------------------- the pillar
// Light that shoots out of the floor like water, as wide and as tall as it strikes.
function column(d,near,far,top,k,seed=0){
  if(k<=0)return
  const {c,behind,calm,tick,floor}=d,x=(near+far)/2,half=(far-near)/2*(.72+.28*k),beat=calm?0:tick,n=12
  if(behind){
    c.globalAlpha=.8*k;glow(c,x,floor+.1,half*2.1,gold+'aa',.42)
    for(const [i,[wide,color,alpha]] of [[1.02,ink,.55],[.97,brass,.92],[.80,gold,.95],[.50,'#ffe89c',1],[.20,'#ffffff',1]].entries()){
      const edge=y=>half*wide*(.90+.16*2.7**(-5*y)+(i>1?.10:.045)*sin(y*5.5-beat*.55+seed+i*1.7))
      c.globalAlpha=alpha*k;c.fillStyle=color;c.beginPath()
      for(let j=0;j<=n;j++)c.lineTo(x-edge(j/n*top),floor+j/n*top)
      for(let j=n;j>=0;j--)c.lineTo(x+edge(j/n*top),floor+j/n*top)
      c.ellipse(x,floor,edge(0),edge(0)*.17,0,0,-PI,true);c.closePath();c.fill()
    }
  }
  // Rings climb in it as they climb out of a bowl that has been struck.
  for(let i=0;i<4;i++){
    const u=(beat*.05+i/4+seed)%1,y=floor+.12+(top-.12)*u,r=half*(1.12-.10*u)
    c.globalAlpha=k*min(1,4*sin(u*PI));hoop(c,ink,x,y,r,.052,behind,.15);hoop(c,i%2?gold:light,x,y,r,.028,behind,.15)
  }
  if(behind)return
  c.globalAlpha=k;fill(c,'#ffffff',()=>{for(let i=0;i<5;i++){const u=(beat*.09+noise(i*7+seed))%1;shard(c,x+(noise(i*3+seed)*2-1)*half*.85,floor+.2+(top-.4)*u,PI/2,.34,.020)}})
}

// --------------------------------------------------------------------- moves
// What has become of a move of his lately, as the match tells it.
const recent=({state,f,skill},...types)=>(state.fx||[]).filter(e=>e.skill===skill.id&&types.includes(e.type)&&state.fighters[e.attacker]===f)
const news=(d,...types)=>recent(d,...types).at(-1)
// A shot that was caught is drawn out long and runs into the cup, in the colour of
// whoever has sent it.
function swig(d,mx,my){
  const {c,f,foe,tick}=d
  for(const {x:far,y:high,tick:since} of recent(d,'swallow')){
    const v=(tick-since)/9,x=(far-f.x)*f.face,y=high-(f.lift||0)
    if(v>=1)continue
    const list=Array.from({length:12},(_,i)=>{const w=clamp(v*1.7-i*.062),q=1-w;return [x*q+mx*w,y*q+my*w+.20*sin(w*PI),.105*(1-.55*w)*(1-i*.045),w]}).filter(p=>p[3]<1).map(p=>p.slice(0,3))
    c.globalAlpha=1;blobs(c,ink,list,.022);blobs(c,tones[foe.id],list);c.lineCap=c.lineJoin='round';line(c,'#ffffff',.055,list);c.lineCap='butt'
  }
}
const moves={
  chalice(d){
    const {c,t,skill,behind,calm,tick}=d,[shot]=skill.shots,hits=shot.at+shot.wait,ends=shot.at+shot.life,hum=fade(t,8,12,hits+8)
    if(behind)return
    const [x,y]=fist(d,'rightHand'),shake=calm?0:hum*.010*sin(tick*2.4)
    const [mx,my]=cup(d,x+shake,y,{size:kept(d,skill.frames-9),full:1,lit:hum*.8})
    // His knuckles have struck it.
    if(t>=8)ringing(c,mx,my-.12,(t-8)/20,.62)
    glint(c,mx+.10,my,(t-8)/9,.34)
    if(t>=16)ringing(c,mx,my-.12,((t-16)%14)/14*(t<hits+8?1:0),.42,dew)
    // What is left of the crown rains down again.
    const u=(t-ends)/12,x0=shot.x
    if(u>0&&u<1){
      drops(c,[0,1,2,3,4,5].map(i=>[x0+(i-2.5)*.17+(i-2.5)*.05*u,max(.03,.95+.25*noise(i*3)-1.5*u*u-.25*noise(i)),.034*(1-u*.7)]))
      c.globalAlpha=1-u;arc(c,gold,x0,.02,.40+.30*u,(.40+.30*u)*.18,.03*(1-u))
    }
  },
  sheep(d){
    const {c,t,behind}=d
    if(behind||t<7||t>=25)return
    // Plucked, carried down, and then it is one.
    const [x,y]=fist(d,'rightHand'),grow=along(t,[[7,.35],[10,.75],[21,1.25],[25,1.7]]),shiver=t>20&&!d.calm?.012*sin(d.tick*2.6):0
    stamp(c,tuft(),x+.07+shiver,y-.04-.05*clamp((t-12)/8),{wide:grow,turn:.2*sin(t*.4)})
    if(t<16)puffy(c,x-.04,y-.02,(t-8)/8,.22,5)
  },
  raise(d){
    const {c,t,skill,behind,k}=d,shines=max(k(0),k(1)),[first,second]=skill.hits
    for(const [n,hit] of skill.hits.entries()){const [near,far,,top]=hit.box;column(d,near,far,top,k(n),n*.4)}
    if(behind)return
    const [mx,my]=lifted(d,skill.over+16,{full:1,lit:max(shines,.35*fade(t,2,first.at,first.at+6))})
    glint(c,mx-.10,my,(t-first.at+1)/8,.42)
    if(second)glint(c,mx+.12,my,(t-second.at+1)/8,.42)
    const u=(t-skill.over)/12
    if(u>0&&u<1){const x=second?1.06:.2;drops(c,[0,1,2,3,4].map(i=>[x+(i-2)*.22,max(.04,1.9+.5*noise(i*3)-2.2*u*u-.4*u),.034*(1-u*.5)]))}
  },
  drink(d){
    const {c,t,skill,behind,f,calm,tick}=d,{from,to}=skill.swallow,last=skill.frames,got=f.touch>0
    if(behind)return
    const turn=along(t,[[1,0],[from,-1.30],[to,-1.25],[to+8,1.2],[last-9,1.45],[last-2,0]])
    const [mx,my]=carried(d,last-2,{turn,full:got?1:0,lit:got?fade(t,f.touch,f.touch+3,to+16):0})
    // Air runs into it. That is cool and blue: it hurts nobody.
    const open=fade(t,from-1,from+2,to+3)
    if(open&&!got){
      c.lineCap='round'
      for(let i=0;i<3;i++){
        const u=((calm?.3:tick*.055)+i/3)%1,q=1-u
        c.globalAlpha=open*min(1,3*sin(u*PI));arc(c,i%2?slate:dew,mx+.04+.50*q,my-.05*q,.03+.09*q,.10+.24*q,.030*(1-.4*u))
      }
      fill(c,dew,()=>{for(let i=0;i<6;i++){
        const u=((calm?.45:tick*.05)+i/6)%1,a=(noise(i*5)-.5)*1.5,q=.78*(1-u)+.05
        c.globalAlpha=open*min(1,3*sin(u*PI));shard(c,mx+cos(a)*q,my+sin(a)*q,a,.05+.22*u,.020)
      }})
      c.lineCap='butt'
    }
    if(got){
      swig(d,mx,my)
      const u=(t-f.touch)/12
      if(u>0&&u<1)drops(c,[0,1,2,3].map(i=>{const a=-.7+i*.5;return [mx+cos(a)*.32*out(u),my+sin(a)*.3*out(u)+.1*u-.25*u*u,.032*(1-u*.6)]}))
      glint(c,mx,my,(t-f.touch)/9,.42)
      const gulp=t-to-9
      d.text('꿀꺽',.86,1.98+.012*gulp,.24,{color:light,alpha:fade(gulp,0,3,16),turn:.06})
    }else d.text('…',-.12,2.10,.30,{color:dew,alpha:fade(t,to+11,to+14,last-3)})
  },
  spill(d){
    const {c,t,f,foe,state,behind,k}=d
    if(behind)return
    const [mx,my]=carried(d,36,{turn:along(t,[[1,-.6],[6,.9],[9,.2],[12,-1.2],[18,-1.7],[32,0]]),full:t<11?1:0,lit:fade(t,1,4,12)})
    const u=(t-10)/7,on=k(0)
    swig(d,mx,my)
    if(u>0&&t<20)splash(c,mx,my,min(1,.25+.75*out(u*1.4)),t<12?1:on,d.edge(0))
    // Whoever it meets drips, from the moment that holds both of them still.
    const met=news(d,'hit','ko','block','just'),v=met?(state.tick-met.tick)/30:(t-16)/14
    if(v<=0||v>=1)return
    const x=(foe.x-f.x)*f.face-.12
    drops(c,(met?[0,1,2,3,4,5,6,7,8]:[0,1,2,3,4,5,6]).map(i=>{
      if(!met)return [1.0+1.25*noise(i*7+3)+.12*v,.75+.75*noise(i*3+1)-1.7*v*v-.2*v,.040*(1-v*.5)]
      const a=(i+.5*noise(i*5))/9*tau,q=out(v*1.5)
      return [x+cos(a)*(.18+.62*q),1.12+(foe.lift||0)*.5+sin(a)*(.22+.40*q)-1.5*v*v,(.030+.034*noise(i*3))*(1-v*.6)]
    }).filter(([,y])=>y>.03))
  },
  pour(d){
    if(d.behind)return
    carried(d,40,{turn:along(d.t,[[1,0],[7,.3],[11,-.3],[15,-2.0],[25,-2.15],[37,0]]),full:d.t<14?1:0,lit:.6*fade(d.t,2,9,16)})
  },
  clink(d){
    const {t,behind,k}=d
    if(behind)return
    const [mx,my]=carried(d,34,{turn:along(t,[[1,0],[7,.5],[13,-.75],[20,-.65],[30,0]]),full:.8,lit:k(0)})
    chime(d,mx,my,t-14,k(0))
  },
  toast(d){
    const {t,behind,k}=d
    if(behind)return
    const [mx,my]=carried(d,74,{turn:along(t,[[1,0],[7,.2],[13,.25],[18,-.45],[34,-.35],[45,1.2],[58,1.45],[69,0]]),full:t<50?1:0,lit:.7*fade(t,1,6,40)})
    chime(d,mx,my,t-18,k(0))
    if(t>40)d.text('…',-.10,2.12,.30,{color:dew,alpha:fade(t,46,50,66)})
  },
  toast2(d){
    const {c,t,foe,f,behind,calm,tick}=d,x=(foe.x-f.x)*f.face,y=foe.lift||0,tall=height(foe.id),n=sinceLast(t,d.state)
    // Wool gathers under whoever falls asleep, until the light comes down on him.
    const soft=n<0?along(t,[[68,0],[84,.60],[108,1]]):0
    if(soft&&behind)stamp(c,bed(),x+.04,max(d.floor+.12,y+along(t,[[76,.03],[89,.17],[108,.335]])*tall),{wide:soft*(.33+.39*tall),high:soft*1.02*(1+(calm?0:.03*sin(tick*.07)))})
    if(behind)return
    if(n>=0)puffy(c,x+.05,.95,n/24,1.15,14)
    // Every blow is a ring in the colour it takes out of the sky.
    beats.forEach((at,i)=>{
      const u=(t-at+1)/13
      if(u<=0||u>=1)return
      const r=.16+.46*out(u),up=y+along(t,[[62,1.05],[89,.80],[108,.55]]),wide=.085*(1-u**2)
      c.globalAlpha=1;arc(c,ink,x,up,r,r,wide+.030*(1-u*.6));arc(c,evening[i],x,up,r,r,wide)
      drops(c,[0,1,2,3,4,5].map(j=>{const a=j*tau/6+i;return [x+cos(a)*r*1.25,up+sin(a)*r*1.25+.1*u-.25*u*u,.042*(1-u)]}),evening[i])
    })
    // Lying down his head is at the edge of a narrow picture, so they drift back over him.
    if(t>58&&n<0)snore(d,x+tall*along(t,[[62,.0],[89,.22],[108,.54]]),y+along(t,[[62,tall],[89,.87*tall],[108,1.12]]),(t-58)%46,1,along(t,[[84,1],[106,-1]]))
    if(n>=0&&n<34){
      // What bounces off him.
      const list=j=>{const u=((n*.045+noise(j*3))%1),a=.25+2.6*noise(j*7+floor(n*.045+noise(j*3))*13),r=.25+.95*u;return [x+cos(a)*r,y*.6+.62+sin(a)*r*.62-.9*u*u,.052*(1-u)*min(1,(34-n)/8)]}
      for(let i=0;i<6;i++)drops(c,[list(i),list(i+6)].filter(([,h])=>h>.02),evening[i])
    }
    const [mx,my]=carried(d,190,{full:t>146&&t<166?0:1,lit:.8*fade(t,132,139,150),turn:along(t,[[1,-.45],[8,0],[139,0],[146,-1.9],[160,-1.9],[170,0]])})
    // The last sound is the clink of two glasses.
    if(t>=172){glint(c,mx+.02,my-.02,(t-171)/12,.55);ringing(c,mx,my-.10,(t-171)/20,.75)}
  },
}
// Ticks since the last blow of the super move, also while it holds the two still.
const sinceLast=(frame,{stop})=>frame<pours?-1:frame<pours+1?max(0,20-stop):20+frame-pours
// The clear note of two rims: it is what pushes the other one away.
function chime(d,x,y,n,on){
  if(n<0||n>14)return
  const {c}=d,u=n/14
  glint(c,x,y,(n+1)/9,.62)
  c.lineCap='round'
  for(let i=0;i<3;i++){const r=.12+.11*i+.30*out(u);c.globalAlpha=(1-u)*(1-.22*i);arc(c,i%2?dew:light,x-.04,y-.05,r,r,.036*(1-u*.6),-.85,.85)}
  c.lineCap='butt'
  d.text('쨍',x+.02,y+.42+.10*out(u),.27,{color:light,alpha:on,turn:-.12})
}
// What was in the cup, thrown: one sheet of it from the mouth to where it ends.
const sheet=()=>still('sheet',[-.10,1.62,-1.18,.52],c=>{
  const path=g=>{
    c.beginPath();c.moveTo(-.02-g,-.03-g);c.bezierCurveTo(.30,.34+g,.85,.50+g,1.30+g,.22+g);c.quadraticCurveTo(1.52+g,.10+g,1.50+g,.02)
    c.quadraticCurveTo(1.38,.04-g,1.30,-.06-g);c.quadraticCurveTo(1.52+g,-.10,1.56+g,-.28);c.quadraticCurveTo(1.36,-.22-g,1.24,-.34-g)
    c.quadraticCurveTo(1.42+g,-.46,1.42+g,-.66);c.quadraticCurveTo(1.22,-.52-g,1.06,-.64-g);c.quadraticCurveTo(1.14+g,-.84,1.08+g,-1.02-g)
    c.quadraticCurveTo(.92,-.76-g,.70,-.66-g);c.bezierCurveTo(.46,-.52-g,.22,-.32-g,-.02-g,-.03-g);c.closePath()
  }
  c.fillStyle=ink;path(.024);c.fill()
  c.save();path(0);c.clip();c.fillStyle=brass;c.fillRect(-1,-2,4,4)
  c.fillStyle=gold;c.beginPath();c.moveTo(0,-.02);c.bezierCurveTo(.35,.24,.8,.40,1.6,.16);c.lineTo(1.6,-.30);c.bezierCurveTo(1.0,-.10,.5,-.18,0,-.02);c.fill()
  c.beginPath();c.moveTo(.2,-.16);c.bezierCurveTo(.7,-.30,1.0,-.36,1.5,-.62);c.lineTo(1.2,-.90);c.bezierCurveTo(.9,-.52,.6,-.38,.2,-.16);c.fill()
  c.fillStyle=light;c.beginPath();c.moveTo(.10,.05);c.bezierCurveTo(.4,.28,.85,.38,1.36,.14);c.bezierCurveTo(.9,.28,.5,.18,.10,.05);c.fill()
  c.restore()
})
function splash(c,x,y,u,alpha,edge){
  if(alpha<=0)return
  const wide=max(.2,(edge-x)/1.52)*u
  stamp(c,sheet(),x,y,{wide,high:.35+.65*u,turn:.30*(1-u),alpha})
  c.globalAlpha=alpha
  drops(c,[[1.49,.12,.045],[1.54,-.14,.034],[1.47,-.46,.040],[1.20,-1.0,.034],[1.32,.36,.030]].map(([a,b,r])=>[x+a*wide,y+b*(.35+.65*u),r]))
}

const shots={chalice:shock,sheep:hopping,pour:molten}
// The lamb goes up in wool. Gold that has met somebody splashes off his feet, and none
// of it is left to lie there. A puddle that was left alone has dried up.
const gone={
  sheep({c,e,shot,t,broken,behind}){
    if(!behind&&(broken||e.hits===shot.hits))puffy(c,0,0,(t+1)/18,.62,11)
  },
  pour({c,t,broken,behind,floor}){
    const u=(t+1)/24
    if(!broken||u>=1)return
    if(behind)stamp(c,pool(),0,floor+.02,{wide:.5+.4*out(u*2),alpha:1-u*u})
    else drops(c,[0,1,2,3,4,5,6,7].map(i=>{const s=i/3.5-1;return [s*(.16+.50*u),floor+.05+(1.5+1.3*noise(i*3))*u*(1-u),(.030+.022*noise(i))*(1-u*.7)]}))
  },
  chalice:()=>{},
}

// ------------------------------------------------------------- the last toast
// An evening over a lake. The light of the sky lies in rings around the place where
// the sun has gone down, and every blow pours the innermost of them into a cup as
// large as a house. When the sky is empty the cup is full.
const evening=['#fff0c2','#ffcf6b','#ffa160','#ec7285','#9f70be','#667cb6'], deep='#0b0f30', haze='#1c2457'
const beats=[14,31,47,62,76,89], pours=146, base=414
// The great cup stays below the bars of a match, which reach down to about a hundred.
const sizeOf=w=>min(430,w*(w<620?.92:.66))
// The flank of the bowl, from its rim down to the stem, in its own measure.
const flank=Array.from({length:21},(_,i)=>{const u=i/20,v=1-u;return [.36*v**3+3*.36*v*v*u+3*.27*v*u*u+.055*u**3,.66*v**3+3*.51*v*v*u+3*.36*v*u*u+.315*u**3]})
const girth=y=>{const i=flank.findIndex(p=>p[1]<=y);if(i<1)return i?.055:.36;const [a,b]=flank[i-1],[u,v]=flank[i];return a+(u-a)*(y-b)/(v-b)}
const bowlOf=(c,g=0)=>{c.beginPath();for(const [x,y] of flank)c.lineTo(x+g,y-(x<.2?g:0));for(const [x,y] of flank.toReversed())c.lineTo(-x-g,y-(x<.2?g:0));c.closePath()}
const giant=front=>still('giant'+front,[-.66,.66,-.09,.76],c=>{
  const ring=(color,width,grow=0)=>arc(c,color,0,.66,.362+grow,.050+grow*.5,width,front?PI:0,front?tau:PI)
  if(!front){
    for(const s of [-1,1])for(const [color,width] of [[ink,.108],[brass,.076],[gold,.040]]){
      c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(s*.325,.57);c.bezierCurveTo(s*.46,.74,s*.62,.60,s*.545,.43)
      c.bezierCurveTo(s*.485,.32,s*.355,.37,s*.390,.465);c.bezierCurveTo(s*.41,.52,s*.465,.50,s*.462,.455);c.stroke()
    }
    // Ridges, as on the horns of an old ram.
    for(const s of [-1,1])for(const [x,y,a] of [[.405,.650,2.0],[.475,.652,1.45],[.538,.610,.75],[.562,.540,.15],[.543,.465,-.35],[.492,.408,-1.1]])line(c,umber,.012,[[s*(x-cos(a)*.030),y-sin(a)*.030],[s*(x+cos(a)*.030),y+sin(a)*.030]])
    // The horns end at the glass, nothing of them is inside it.
    c.globalCompositeOperation='destination-out';bowlOf(c);c.fill();c.globalCompositeOperation='source-over'
    c.fillStyle='#8fa3cc33';bowlOf(c);c.fill()
    ring(ink,.052);ring(brass,.030);return
  }
  c.strokeStyle=ink;c.lineWidth=.020;bowlOf(c,.004);c.stroke()
  // Glass: it is only seen where it shines.
  c.fillStyle='#ffffff70';c.beginPath();c.moveTo(-.325,.60);c.quadraticCurveTo(-.315,.47,-.215,.40);c.lineTo(-.185,.415);c.quadraticCurveTo(-.275,.48,-.285,.60);c.fill()
  c.fillStyle='#ffffff4d';c.beginPath();c.moveTo(-.265,.60);c.quadraticCurveTo(-.260,.52,-.225,.47);c.lineTo(-.212,.478);c.quadraticCurveTo(-.245,.53,-.247,.60);c.fill()
  c.fillStyle='#ffffff59';c.beginPath();c.moveTo(.318,.59);c.quadraticCurveTo(.30,.48,.235,.43);c.lineTo(.250,.42);c.quadraticCurveTo(.335,.49,.336,.59);c.fill()
  // Foot, stem, and the leaves that hold the glass.
  const foot=g=>{c.beginPath();c.moveTo(-.034-g,.30);c.quadraticCurveTo(-.014-g,.20,-.022-g,.115);c.quadraticCurveTo(-.05-g,.045+g,-.205-g,.018+g*.4);c.quadraticCurveTo(-.215-g,-.030-g,0,-.036-g)
    c.quadraticCurveTo(.215+g,-.030-g,.205+g,.018+g*.4);c.quadraticCurveTo(.05+g,.045+g,.022+g,.115);c.quadraticCurveTo(.014+g,.20,.034+g,.30);c.closePath();c.fill()}
  c.fillStyle=ink;foot(.016);c.fillStyle=brass;foot(0)
  c.fillStyle=gold;c.beginPath();c.moveTo(.0,.29);c.lineTo(.004,.11);c.quadraticCurveTo(.03,.04,.17,.010);c.quadraticCurveTo(.05,.0,-.01,.05);c.lineTo(-.014,.29);c.fill()
  c.fillStyle=light;c.beginPath();c.ellipse(-.09,.010,.07,.008,.10,0,tau);c.fill()
  const leaves=(g,color)=>{c.fillStyle=color;c.beginPath();c.moveTo(-.030-g,.275-g);c.quadraticCurveTo(-.15-g,.30-g,-.232-g,.392+g);c.quadraticCurveTo(-.13,.385+g,-.085,.352+g)
    c.quadraticCurveTo(-.05,.41+g,0,.458+g*1.6);c.quadraticCurveTo(.05,.41+g,.085,.352+g);c.quadraticCurveTo(.13,.385+g,.232+g,.392+g);c.quadraticCurveTo(.15+g,.30-g,.030+g,.275-g);c.closePath();c.fill()}
  leaves(.013,ink);leaves(0,brass)
  c.fillStyle=gold;c.beginPath();c.moveTo(.01,.285);c.quadraticCurveTo(.13,.305,.205,.383);c.quadraticCurveTo(.12,.368,.082,.336);c.quadraticCurveTo(.045,.40,.004,.438);c.closePath();c.fill()
  blobs(c,ink,[[0,.268,.052,.030]],.012);blobs(c,gold,[[0,.268,.052,.030]]);blobs(c,light,[[.014,.276,.020,.008]])
  c.fillStyle=ink;polygon(c,6,0,.358,.044,.052,PI/2);c.fill();c.fillStyle=ruby;polygon(c,6,0,.358,.031,.038,PI/2);c.fill();c.fillStyle='#ffb0a0';polygon(c,3,.008,.372,.012,.014,.6);c.fill()
  ring(ink,.052);ring(gold,.032);c.lineCap='round';arc(c,light,0,.664,.362,.050,.010,PI*1.10,PI*1.42)
})
// Two patches of the night, laid out in turn so that they do not twinkle as one.
const patch=n=>still('stars'+n,[-1.7,1.7,-3.1,0],c=>{
  c.fillStyle='#fff6da'
  for(let i=n;i<18;i+=2){
    const x=(noise(i*3+1)-.5)*3.3,y=-.05-2.9*noise(i*5+2),r=.010+.022*noise(i*7)**3
    if(r>.022)for(let j=0;j<4;j++)shard(c,x,y,j*PI/2,r*3.4,r*.5);else c.fillRect(x-r/2,y-r/2,r,r)
  }
},200)
const spark=()=>still('spark',[-1,1,-1,1],c=>{c.fillStyle='#ffffff';for(let j=0;j<4;j++)shard(c,0,0,j*PI/2,1,.21)},40)
const ball=i=>still('ball'+i,[-1,1,-1,1],c=>{blobs(c,evening[i],[[0,0,1]]);blobs(c,'#ffffff90',[[-.2,.3,.42]])},40)
// A constellation nobody has heard of: [x, y] of its stars, and which are joined.
const ram=[[[-58,20],[-30,-18],[4,-34],[36,-22],[46,6],[28,24],[12,10],[20,-6],[-44,48],[-12,52],[-66,-2]],[[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,7],[0,8],[8,9],[9,5],[0,10]]]

function scene(d){
  const {c,width:w,t,part,frame,calm,x,f,foe,mid,unit,ground}=d,half=w/2+24,H=356,slim=w<620,size=sizeOf(w)
  const act=part==='toast2',n=act?frame:0,since=act?sinceLast(frame,d.state):-1,side=Math.sign(foe.x-f.x)||1,sway=calm?0:t
  const taken=beats.reduce((k,at)=>k+smooth((n-at-4)/13),0),lead=((f.x+foe.x)/2-mid)*unit,gx=lead*.45,sx=lead*.25
  const wide=slim?.62:.55+.45*w/960,steps=[0,96,186,286,392,510,680].map(r=>r*wide)
  const reach=k=>k<=0?0:steps[floor(k)]+(steps[min(6,floor(k)+1)]-steps[floor(k)])*(k%1)
  // Night has been there all along, behind the light.
  const sky=c.createLinearGradient(0,-20,0,H);sky.addColorStop(0,deep);sky.addColorStop(1,haze)
  c.fillStyle=sky;c.fillRect(-half,-100,half*2,H+100)
  for(let i=-floor(w/680+.4);i<=w/680+.4;i++)for(const n of [0,1])
    stamp(c,patch(n),i*340+n*60+sx*.4,5,{wide:(i+n)%2?-100:100,high:-100,alpha:(.25+.75*taken/6)*(calm?.85:.66+.34*sin(t*.045+i*2.4+n*1.7))})
  if(n>92){
    const [X,Y,k]=slim?[side*w*.20,118,.72]:[side*w*.385,150,1.05],[dots,joins]=ram
    c.lineCap='round'
    joins.forEach(([a,b],i)=>{const u=clamp((n-94-i*3)/6),[p,q]=dots[a],[r,s]=dots[b];if(u){c.globalAlpha=.55;line(c,dew,1.6,[[X+p*k*side,Y+q*k],[X+(p+(r-p)*u)*k*side,Y+(q+(s-q)*u)*k]])}})
    dots.forEach(([p,q],i)=>stamp(c,spark(),X+p*k*side,Y+q*k,{turn:.4,wide:7*k,alpha:clamp((n-92-i*3)/6)}))
  }
  c.globalAlpha=1
  const rings=(low)=>{for(let i=5;i>=0;i--){const r=reach(i+1-taken);if(r<1)continue;c.fillStyle=low?blend(evening[i],haze,.30):evening[i];c.beginPath();c.ellipse(sx,H,r,r*.90,0,low?0:PI,low?PI:tau);c.fill()}}
  rings(false)
  const sun=reach(1-taken)*.52
  if(sun>1){c.fillStyle='#ffffff';c.beginPath();c.arc(sx,H,sun,PI,tau);c.fill()}
  // The lake is the same evening upside down, a little darker.
  const water=c.createLinearGradient(0,H,0,560);water.addColorStop(0,'#1a2152');water.addColorStop(1,'#080b26')
  c.save();c.beginPath();c.rect(-half,H,half*2,210);c.clip()
  c.fillStyle=water;c.fillRect(-half,H,half*2,210)
  rings(true)
  // In the end all of it lies on the water, around whoever it was poured on.
  const ex=x(foe.x)
  if(since>=0)for(let i=0;i<6;i++){
    const u=out((since-1-i*4)/36)
    if(u>0){c.globalAlpha=min(1,(since-i*4)/4);c.fillStyle=blend(evening[5-i],haze,.12);const r=[900,640,450,310,200,112][i]*(slim?.52:w/960)*u;c.beginPath();c.ellipse(ex,ground+6,r,r*.21,0,0,tau);c.fill()}
  }
  c.globalAlpha=1
  shore(c,half,H,sx,-1)
  // Small waves cut the picture in the water.
  for(let i=0;i<22;i++){
    const v=noise(i*7+3)**1.5,y=H+8+v*176,u=((noise(i*3)+sway*(.0006+.0008*v)*(i%2?1:-1))%1+1)%1,l=(18+60*noise(i*11))*(.35+v)
    c.globalAlpha=.16+.24*noise(i*5);c.fillStyle=i%3?'#141a48':'#fff3d0';c.fillRect((u-.5)*w*1.2-l/2,y,l,1.2+3.2*v)
  }
  const circle=(X,Y,r,k,alpha,width,color=light)=>{if(alpha>0){c.globalAlpha=alpha;arc(c,color,X,Y,r,r*k,width)}}
  for(const at of [1,...beats,pours]){
    const u=(n-at)/46,v=(n-at-9)/46
    if(act&&u>0&&u<1)circle(ex,ground+4,30+(w*.55)*out(u),.21,(1-u)*.9,5*(1-u)+1)
    if(act&&at<pours&&v>0&&v<1)circle(gx,base,size*.24+(w*.5)*out(v),.13,(1-v)*.8,4*(1-v)+1,dew)
  }
  // Both of them stand on it as if it were ice.
  for(const [who,k] of [[f,0],[foe,.5]])if((who.lift||0)<.3)for(let i=0;i<2;i++){const u=((calm?.35:t*.014)+i/2+k)%1;circle(x(who.x),ground+3,(.26+.55*u)*unit,.20,(1-u)*.75,2.4)}
  c.restore();c.globalAlpha=1
  shore(c,half,H,sx,1)
  cupOfLight(d,{gx,size,taken,n,since,side,H,act})
  reeds(c,half,sway,slim)
  // In the empty bowl, where neither the bars nor the pad of a phone cover it.
  if(n>=172)d.text('건배',gx,base-.49*size-8*out((n-172)/8),size*.19,{color:light,edge:deep,width:size*.035,alpha:clamp((n-171)/3),room:size*.62,turn:-.05*side})
}
// Hills on the other side, with a few windows. `way` -1 is their picture in the water.
const hills=()=>still('hills',[-1.6,1.6,-.01,.16],c=>{
  for(const [color,h,seed] of [['#3a4080',.125,3],['#1f2658',.085,9]]){
    c.fillStyle=color;c.beginPath();c.moveTo(-1.6,-.01)
    for(let i=0;i<=40;i++){const u=i/20-1,rise=abs(u)**.7;c.lineTo(u*1.6,h*rise*(.55+.30*sin(i*.55+seed)+.15*sin(i*1.3+seed*2)))}
    c.lineTo(1.6,-.01);c.fill()
  }
  c.fillStyle='#ffd98a'
  for(let i=0;i<18;i++){const u=noise(i*3+4)*2-1;if(abs(u)>.22)c.fillRect(u*1.55,.008+.022*noise(i*7)*abs(u),.007,.006)}
})
const shore=(c,half,H,sx,way)=>stamp(c,hills(),sx*.8,H,{wide:max(400,half)/1.55,high:-way*max(400,half)/1.55*.86,alpha:way>0?1:.42})

// Where the giant cup is: its origin, how far it is tipped, and its pouring lip.
function posture({gx,size,n,side,calm,t}){
  const up=1-smooth((n-1)/24),k=along(n,[[134,0],[146,1],[162,1],[175,0]]),a=side*along(n,[[138,0],[146,.92],[162,1.16],[175,0]])
  const px=gx-side*k*.27*size,py=base-.5*size-k*.165*size+up*size*.86+(calm?0:sin(t*.05)*2*k),lip=[.36*side,-.16]
  return {up,a,px,py,X:px-sin(a)*.5*size,Y:py+cos(a)*.5*size,lx:px+size*(lip[0]*cos(a)-lip[1]*sin(a)),ly:py+size*(lip[0]*sin(a)+lip[1]*cos(a))}
}
function cupOfLight(d,{gx,size,taken,n,since,side,H,act}){
  const {c,width:w,t,calm}=d
  if(!act){
    // Something is waiting down there.
    c.globalAlpha=calm?.6:.6+.25*sin(t*.12);glow(c,gx,base+12,size*.55,gold+'cc',size*.10);c.globalAlpha=1;return
  }
  // It rises with the first blow, and tips over the way his own cup does.
  const {up,a,px,py,X,Y}=posture({gx,size,n,side,calm,t}),full=clamp(taken/6),upright=!a
  if(upright)stamp(c,giant(true),X,base+16,{wide:size,high:size*.42*(1-up),alpha:.20*(1-up)})
  c.save();if(up>0){c.beginPath();c.rect(-w,-60,w*2,base+16+60);c.clip()}
  if(taken>0&&since<30){c.globalAlpha=.75*full;glow(c,px,py-.05*size,size*.80,'#ffe0a0aa',size*.62);c.globalAlpha=1}
  stamp(c,giant(false),X,Y,{turn:a,wide:size,high:-size})
  // The light on its way: from both ends of the shore into the cup.
  const broad=5+.029*size
  beats.forEach((at,i)=>{
    const u=(n-at)/18
    if(u<=0||u>=1)return
    for(const s of [-1,1]){
      const from=[s*(w/2+10),H-14],to=[gx+s*.10*size,Y-.60*size],bend=[gx+s*min(w*.34,size*.62),-40+up*160]
      const spot=v=>{const m=1-v;return [m*m*from[0]+2*m*v*bend[0]+v*v*to[0],m*m*from[1]+2*m*v*bend[1]+v*v*to[1]]}
      // It has a heavy drop at its head and is one with the bowl before it leaves the shore.
      const head=min(1,1.95*u**1.1),tail=clamp((u-.40)/.60)**1.2,path=Array.from({length:15},(_,j)=>spot(tail+(head-tail)*j/14))
      for(const [color,wide,grow] of [[ink,broad,7],[evening[i],broad,0],['#ffffffb0',broad*.24,0]]){
        const rib=k=>path.map(([X,Y],j)=>{const [p,q]=path[max(0,j-1)],[r,s2]=path[min(14,j+1)],m=hypot(r-p,s2-q)||1,b=k*(wide*(.12+.88*(j/14)**.8)+grow)/2;return [X-(s2-q)/m*b,Y+(r-p)/m*b]})
        c.fillStyle=color;c.beginPath();for(const p of rib(1))c.lineTo(...p);for(const p of rib(-1).reverse())c.lineTo(...p);c.closePath();c.fill()
        c.beginPath();c.arc(...path[14],wide*.58+grow/2,0,tau);c.fill()
      }
    }
  })
  c.save();c.translate(X,Y);c.rotate(a);c.scale(size,-size)
  const wave=calm?0:.008*fade(n,14,20,104)*sin(t*.32)
  if(upright&&since<0){
    // Six layers, the first light at the bottom.
    for(let i=5;i>=0;i--){
      const v=min(1,taken-i)
      if(v<=0)continue
      const h=.338+.0515*(i+v),r=girth(h)-.012,q=r*.13
      c.fillStyle=evening[i];c.beginPath();c.moveTo(-r,h+wave*(i%2?1:-1))
      c.ellipse(0,h,r,q,0,PI,tau)
      for(const [u,y] of flank)if(y<h)c.lineTo(u-.012,y+.006)
      for(const [u,y] of flank.toReversed())if(y<h)c.lineTo(.012-u,y+.006)
      c.closePath();c.fill()
      if(i===floor(min(5.99,taken-.01))){c.fillStyle=blend(evening[i],'#ffffff',.45);c.beginPath();c.ellipse(0,h,r,q,0,0,tau);c.fill()}
    }
    // Not one drop more would fit.
    if(taken>5.9)blobs(c,'#ffffff',[[-.13,.662,.10,.011],[.05,.655,.035,.006]])
  }else if(since<44){
    // While it pours, what is left lies level.
    bowlOf(c,-.010);c.clip();c.rotate(a)
    const turned=([u,v])=>v*cos(a)-u*sin(a),lip=turned([.36*side,.66]),low=min(...flank.flatMap(([u,v])=>[turned([u,v]),turned([-u,v])]))
    const level=low+(lip-low)*(since<0?1:1-smooth((since-16)/26))
    for(let i=5;i>=0;i--){c.fillStyle=evening[i];c.fillRect(-2,low-.02,4,(level-low)*(i+1)/6+.02)}
  }
  c.restore()
  stamp(c,giant(true),X,Y,{turn:a,wide:size,high:-size})
  // Water runs off it as it comes up, and foam lies around it.
  if(n<44){c.fillStyle=dew;for(let i=0;i<9;i++){const u=((n*.045+noise(i*3))%1),q=(i/8-.5)*.70*size;c.globalAlpha=fade(n,4,10,44)*(1-u);shard(c,px+q,py-.12*size+u*size*.55,-PI/2,26,3)}c.globalAlpha=1}
  c.restore()
  if(up>0&&n>1)for(let i=0;i<3;i++){c.globalAlpha=min(1,up*3)*(1-.28*i);arc(c,i?dew:'#ffffff',px,base+14,size*(.40+.10*i+.04*sin(n*.5+i)),size*(.050+.014*i),6-1.6*i)}
  c.globalAlpha=1
  if(!upright)cascade(d,{gx,size,n,since,side,calm,t},[0,1,2,3,4,5])
}
// The whole evening at once, six stripes that fall in one arc. `which` of them.
function cascade(d,how,which){
  const {n,since,size,side,calm}=how
  if(n<=140.5||since>=44)return
  const {c,x,foe,ground,unit}=d,{lx,ly}=posture(how),ex=x(foe.x),ey=ground+8,wide=min(158,unit*1.02),flow=calm?0:d.t*.05
  const head=clamp((n-140.5)/5.2),tail=clamp((since-31)/12)
  // Some of it runs down in front of him, and there it ends in foam.
  const all=which.length>5,from=all?tail:max(tail,.45)
  const edge=(v,k)=>{const X=lx+(ex-lx)*v,Y=ly+(ey-ly)*v*v,vx=(ex-lx)*side,vy=2*v*(ey-ly),m=hypot(vx,vy)||1,b=(.10+.90*v**.6)*wide*(tail?min(1,.2+(v-tail)*7):1)*(k+.012*sin(v*9-flow*4+k*5));return [X+b*side*vy/m,Y-b*vx/m]}
  const band=(color,k0,k1)=>{c.fillStyle=color;c.beginPath();for(let j=0;j<=9;j++)c.lineTo(...edge(from+(head-from)*j/9,k0));for(let j=9;j>=0;j--)c.lineTo(...edge(from+(head-from)*j/9,k1));c.closePath();c.fill()}
  if(head<=from||!all&&tail>.6)return
  if(all)band(ink,-.535,.535)
  for(const i of which){
    band(evening[i],i/6-.5,(i+1)/6-.5+.004)
    if(i===1||i===4)band('#ffffffa8',(i+.42)/6-.5,(i+.62)/6-.5)
  }
  const foam=Array.from({length:12},(_,i)=>{const u=i/11,k=(u-.5)*(1.12+.12*head),[X,Y]=edge(head,k);return [X,Y+3*(i%2)-(head<1?6*noise(i):0),wide*(.066+.036*noise(i*3)+.014*sin(flow*9+i*2.1))*min(1,(1-tail)*3),i>>1]})
  for(const [X,Y,r] of foam){c.fillStyle=ink;c.beginPath();c.arc(X,Y,r*1.35,0,tau);c.fill()}
  for(const [X,Y,r,i] of foam)stamp(c,ball(i),X,Y,{wide:r,high:-r})
}
// The near shore, dark against the light: cattails, and blades that sway in between.
const clump=n=>still('reeds'+n,[-.3,1.8,-.1,1.7],c=>{
  c.fillStyle=c.strokeStyle='#0d1233'
  for(let i=0;i<(n?9:4);i++){
    const x=(n?.15:.34)*i+.14*noise(i*3+n),k=1-x*.35,h=k*(n?.35+.55*noise(i*5+1):.80+.55*noise(i*7+3)),b=(n?.55:.22)*(noise(i*11+n*4)-.28)
    if(n){
      // A blade is broad below and bends over at its tip.
      c.beginPath();c.moveTo(x-.028,-.1);c.quadraticCurveTo(x-.02,h*.75,x+b,h-abs(b)*.35);c.quadraticCurveTo(x+.045,h*.70,x+.034,-.1);c.fill()
    }else{
      const at=u=>[x+b*u*u,h*u]
      c.lineWidth=.026;c.beginPath();c.moveTo(x,-.1);c.quadraticCurveTo(x,h*.5,...at(1));c.stroke()
      c.lineWidth=.085;c.beginPath();c.moveTo(...at(.74));c.lineTo(...at(.90));c.stroke()
    }
  }
},200)
function reeds(c,half,sway,slim){
  const k=slim?58:100
  for(const s of [-1,1])for(const n of [0,1])stamp(c,clump(n),s*(half-14),560,{wide:-s*k,high:-k,turn:.022*sin(sway*.03+n*1.9+s)})
}

// Two of the stripes run down in front of him, so that he is in the middle of it.
function front(d){
  const {t,frame,calm,f,foe,mid,unit,width:w}=d
  // The last blow of a round darkens what is behind the two, not what is in front.
  if(d.part!=='toast2'||!f.hp||!foe.hp)return
  const lead=((f.x+foe.x)/2-mid)*unit
  cascade(d,{gx:lead*.45,size:sizeOf(w),n:frame,since:sinceLast(d.frame,d.state),side:Math.sign(foe.x-f.x)||1,calm,t},[0,3])
}

// ---------------------------------------------------------------------- sounds
// Everything he does is struck, poured or drunk out of the same cup. It is in tune
// with the music and leaves out the third, so that it fits every song.
const bowl=[[1],[1.004,.8],[2.71,.5,.8],[5.15,.22,.6],[8.43,.1,.4]]
const swing=(power,frames,kind='punch')=>v=>cues.swing(v,{power,kind,lead:frames/60})
const force=n=>f=>f.force===n
// A knock on the rim. The farther away the floor is going to answer, the higher.
const knock=step=>(v,{root})=>{
  v.air(3600,{q:1.4,length:.018,level:.8,attack:.001});v.tone(1250,{to:820,type:'triangle',length:.03,level:.3})
  v.ring(pitch(root+36+step),glass,{attack:.002,length:.34,level:.20});v.ring(pitch(root+24+step),bowl,{swell:.18,length:.75,level:.16})
}
// The floor answers: a deep note, a wave that breaks, drops that fall back.
const answer=step=>(v,{root})=>{
  const hot=v.crush(2.4,.36,150)
  v.tone(96,{to:36,length:.50,level:.30});v.tone(230,{to:84,type:'triangle',length:.22,level:.5},hot)
  v.air(1500,{via:2900,to:380,swell:.03,q:.6,length:.36,level:.95},hot)
  v.ring(pitch(root+31+step),bowl,{attack:.003,length:.80,level:.15})
  drip(v,[.16,.22,.27,.35],760)
}
// Single drops: a short note that jumps up.
const drip=(v,times,hz,level=.16)=>times.forEach((at,i)=>v.tone(hz*(1+.23*((i*3)%4)),{to:hz*1.9*(1+.23*((i*3)%4)),over:.045,at,attack:.004,length:.06,level}))
const light5=[0,7,12,19,24]
const shaft=step=>(v,{root})=>{
  light5.forEach((n,i)=>v.ring(pitch(root+36+step+n),glass,{at:i*.022,attack:.004,length:i===4?.55:.30,level:.105}))
  v.air(700,{via:5200,to:3600,swell:.07,q:.8,length:.34,level:.6});v.tone(110,{to:220,over:.12,type:'triangle',attack:.006,length:.26,level:.34},v.crush(2,.5,120))
  v.tone(84,{to:46,length:.30,level:.24})
}
// Down his throat, two mouthfuls.
const gulp=v=>{for(const at of [0,.17]){v.tone(230,{to:520,over:.05,at,attack:.006,length:.08,level:.52});v.tone(330,{to:150,over:.09,at:at+.05,type:'triangle',length:.10,level:.45});v.air(900,{at:at+.02,q:2.4,length:.06,level:.7})}}
// What is hot meets the floor.
const hiss=v=>{
  v.tone(150,{to:62,length:.16,level:.34});drip(v,[0,.05,.11],520,.2)
  v.air(5200,{to:3400,type:'highpass',attack:.012,length:.55,level:.24});v.crumbs(12,{at:.03,over:.45,low:2600,high:6400,q:5,length:.03,level:.35})
}
// One layer of light more, one note higher.
const layer=step=>(v,{root})=>{
  v.ring(pitch(root+24+step),bowl,{attack:.004,length:1.0,level:.17});v.ring(pitch(root+36+step),glass,{at:.05,attack:.004,length:.6,level:.10})
  v.air(900,{via:3600,to:1500,swell:.20,q:1.6,length:.20,level:.38})
  for(let i=0;i<5;i++)v.tone(240+34*i,{to:420+52*i,over:.05,at:.20+i*.045,attack:.006,length:.055,level:.17})
}
// Two rims, a fourth apart and never quite in tune.
const cheers=(v,root,level=1,length=1.2)=>{
  v.air(6200,{q:1.2,length:.016,level:.7*level,attack:.001})
  v.ring(pitch(root+60),glass,{attack:.001,length,level:.17*level});v.ring(pitch(root+65)*1.003,glass,{at:.012,attack:.001,length:length*.85,level:.15*level})
  v.ring(pitch(root+36),bowl,{attack:.003,length:length*.8,level:.08*level})
}

export const show={
  moves,shots,gone,scene,front,words:'꿀꺽쨍z…0123456789',
  face:{frame:9,turn:.42,rise:-.05,near:1.0},
  view:{toast:[[1,1,0],[18,1.06,.1],[34,1.02,0]],toast2:[[1,1.06,0],[28,.90,0],[89,.90,0],[108,1.0,.2],[120,1.0,.2],[132,.88,.12],[150,.88,.1],[190,1.0,0]]},
  mark:v=>v.ring(1760,glass,{at:.02,attack:.002,length:.22,level:.06}),
  sounds:{
    chalice:[0,5,12].flatMap((step,i)=>[[8,.8,knock(step),force(i)],[22+6*i,.72,answer(step),force(i)]]),
    sheep:[[8,.7,v=>{v.tone(260,{to:760,over:.045,attack:.003,length:.06,level:.62});v.air(1900,{q:1.1,at:.01,length:.07,level:1.0})}],
      // A lamb, and the bell around its neck.
      [25,.8,v=>{
        const throat=v.mouth([[780,5,1],[1650,8,.8],[2900,9,.35]])
        v.tone(410,{to:372,type:'sawtooth',wobble:[19,110],attack:.03,hold:.30,length:.14,level:.80},throat);v.air(1400,{q:1,attack:.02,length:.10,level:.25},throat)
        for(const [i,at] of [.02,.12,.42].entries())v.ring([2349,2093,2349][i],glass,{at,attack:.001,length:.16,level:.08})
        v.tone(190,{to:430,over:.10,at:.02,attack:.01,length:.12,level:.26})
      }]],
    raise:[[1,.6,v=>{v.air(420,{via:1100,to:700,swell:.07,q:1.2,length:.08,level:.7});v.tone(98,{to:150,over:.08,attack:.01,length:.10,level:.32})}],
      [5,.86,shaft(0)],[17,.86,shaft(5),force(2)]],
    drink:[[2,.56,v=>{v.air(420,{via:2100,to:2600,swell:.20,q:2.6,length:.10,level:.8});v.tone(520,{to:240,over:.24,type:'triangle',swell:.16,length:.12,level:.16});v.ring(1175,glass,{attack:.002,length:.18,level:.08})}],
      ...[22,29,43].map((at,i)=>[at,.9,gulp,f=>f.force===i&&f.touch>0])],
    spill:[[3,1,swing(2,9)],[11,.85,v=>{v.air(1300,{via:3400,to:900,swell:.03,q:.8,length:.26,level:.95},v.crush(1.8,.7,140));v.tone(170,{to:70,length:.18,level:.34});drip(v,[.14,.19,.23,.30,.36],620,.18)}]],
    pour:[[6,.6,(v,{root})=>v.ring(pitch(root+43),glass,{attack:.002,length:.30,level:.30})],
      [14,.66,v=>{for(let i=0;i<7;i++)v.tone(190+26*((i*5)%7),{to:330+34*((i*3)%7),over:.045,at:i*.040,attack:.008,length:.05,level:.30});v.air(620,{to:900,q:1.4,attack:.03,hold:.16,length:.12,level:.42})}],
      ...[29,30,33].map((at,i)=>[at,.72,hiss,force(i)])],
    clink:[[5,1,swing(1,9)],[14,.72,(v,{root})=>cheers(v,root,.95,.55)]],
    // Evening: one chord that opens like the sky, steps on water, and a rim that waits.
    toast:[[1,.8,(v,{root})=>{for(const [i,n] of [24,31,36,38,43].entries())v.ring(pitch(root+n),glass,{at:.04*i,swell:.42,length:.50,level:.085});v.air(500,{via:1600,to:700,swell:.45,q:.9,length:.40,level:.28})}],
      [6,1,swing(2,12)],[18,.6,(v,{root})=>cheers(v,root,.7,.6),f=>!f.touch]],
    toast2:[[1,.85,(v,{root})=>{
        cheers(v,root,.9,.8)
        // Something large comes up through the water.
        v.air(240,{via:900,to:420,type:'lowpass',at:.05,swell:.38,length:.34,level:.62});v.tone(48,{to:92,over:.4,at:.05,swell:.36,length:.30,level:.34});drip(v,[.44,.50,.57,.66],540,.14)
      }],
      ...beats.map((at,i)=>[at,.62+.04*i,layer([0,2,5,7,12,14][i]),undefined,1.4]),
      [138,.8,v=>{v.air(300,{via:1500,to:1500,swell:.13,q:1.1,length:.05,level:.5});v.tone(70,{to:150,over:.13,type:'triangle',swell:.12,length:.05,level:.5},v.crush(2,.6,60))}],
      [146,.72,(v,{root})=>{
        const wide=v.crush(2,.5,110)
        v.air(2600,{to:520,q:.45,attack:.01,hold:.35,length:.85,level:.62},wide);v.tone(82,{to:32,length:.90,level:.34});v.air(380,{to:150,type:'lowpass',hold:.3,length:.6,level:.30})
        // The six notes once more, all at once and downwards.
        for(const [i,n] of [62,60,55,53,50,48,43,41,38,36].entries())v.ring(pitch(root+n),glass,{at:.05+i*.052,attack:.003,length:i===9?1.1:.36,level:.095})
        drip(v,[.62,.71,.78,.88,.97,1.1],640,.10)
      },undefined,2.0],
      [172,.68,(v,{root})=>cheers(v,root,1.15,1.5),undefined,1.9]],
  },
}
