// 고인돌, a strongman from the stone age: enormous arms on short legs. He strikes
// seldom, and every blow counts. Whatever he fights with is wood, stone, bone or
// horn, and everybody can see it coming.
import {physique} from '../physique.js'
import {symmetric} from './parts.js'

const {leg,arm,spine,chest,sole,foot}=physique(12)
const {sin,cos,abs,hypot,sqrt,PI}=Math
const clamp=(x,low,high)=>Math.min(high,Math.max(low,x))
const ease=u=>{u=clamp(u,0,1);return u*u*(3-2*u)}
const add=(a,b,k=1)=>a.map((x,i)=>x+b[i]*k)
const dot=(a,b)=>a.reduce((sum,x,i)=>sum+x*b[i],0)
const unit=a=>add([0,0,0],a,1/(hypot(...a)||1))

// ---------------------------------------------------------------------- feet
// A foot that stands stays where it stands while he moves on. A step is [up, down,
// x, z, height, coil]: the two frames between which the foot is in the air and where
// it comes down, seen from where he will be by then. With a `coil` it is first drawn in
// that far, under the raised knee, and strides out in the second half.
const gone=(travel,t)=>travel.reduce((sum,[from,to,dx])=>sum+dx*ease((t-from)/(to-from)),0)/leg
function walk(home,steps,travel,t){
  let [x,,z]=home
  x+=gone(travel,1)
  for(const [up,down,ahead,side=home[2],high=.12,coil=0] of steps){
    if(t<=up)break
    const next=ahead+gone(travel,down)
    if(t<down){
      const u=(t-up)/(down-up),k=ease(coil?u*2-1:u),bow=sin(PI*u)
      return [x+(next-x)*k-coil*bow-gone(travel,t),.095+high*bow,z+(side-z)*k]
    }
    x=next;z=side
  }
  return [x-gone(travel,t),.095,z]
}
// Tracks as in motion.js with feet that take steps. The heel comes up with whatever
// is in the air or left behind.
const treading=(travel,{left=[],right=[]},tracks)=>({track,from})=>{
  const pose=track(tracks)
  return t=>{
    const p=pose(t)
    for(const [side,steps] of [['left',left],['right',right]])if(!tracks[side+'Foot']){
      const at=p[side+'Foot']=walk(from[side+'Foot'],steps,travel,t)
      if(!tracks[side+'Toe'])p[side+'Toe']=[0,from[side+'Toe'][1],-Math.max(Math.min(.55,(at[1]-.095)*2.6),clamp((-.44-at[0])*1.9,0,.95))]
    }
    return p
  }
}

// ---------------------------------------------------------------------- club
// Both fists on one shaft. A row is [frame, x, y, z, heading, rise, share]: the upper
// fist, in metres from the middle between his shoulders, where the shaft points (0
// ahead, a quarter turn towards the camera, half a turn behind him) and how much of
// this the hands follow. `club` in the pose tells the painter where the thing is.
const hips=({hip:[x,y,z]})=>[x*leg,y*leg+sole*foot-.095*leg,z*leg]
const shoulder=(hip,[rx,ry,rz],side)=>{
  const off=side*.245*chest,up=.56*spine*cos(rx)-off*sin(rx),across=.56*spine*sin(rx)+off*cos(rx)
  return add(hip,[across*sin(ry)-up*sin(rz)*cos(ry),up*cos(rz),across*cos(ry)+up*sin(rz)*sin(ry)])
}
// Bends an arm the way fighter.js does.
function elbow(a,b,pole){
  const u=.325*arm,v=.295*arm,way=add(b,a,-1),d=clamp(hypot(...way),abs(u-v)+.0001,u+v-.00001),axis=unit(way),x=(u*u-v*v+d*d)/(2*d)
  const out=add(pole,a,-1),side=unit(add(out,axis,-dot(out,axis)))
  return add(add(a,axis,x),side,sqrt(Math.max(0,u*u-x*x)))
}
const knuckles=.095*arm, spread=.17
// Elbow and fist in a finished pose, for whatever is painted around them.
export function armOf(p,side){
  const wrist=p[side+'Hand'],bent=elbow(shoulder(p.hip,p.body,side==='right'?1:-1),wrist,p[side+'Elbow'])
  return {elbow:bent,fist:add(wrist,unit(add(wrist,bent,-1)),knuckles)}
}
const wield=(rows,tracks,{travel=[],steps={},one=false}={})=>({track,from,frames})=>{
  const pose=treading(travel,steps,{...tracks,
    grip:rows.map(([t,x,y,z])=>[t,x,y,z]),aim:rows.map(([t,,,,heading,rise,share=1])=>[t,heading,rise,share])})({track,from,frames})
  return t=>{
    const p=pose(t),[heading,rise,share]=p.aim,{spin=0}=p
    const way=[cos(heading)*cos(rise),sin(rise),sin(heading)*cos(rise)],hip=hips(p),fist=add(shoulder(hip,p.body,0),p.grip)
    for(const [side,s,down] of one?[['right',1,0]]:[['right',1,0],['left',-1,spread]]){
      const from=shoulder(hip,p.body,s),goal=add(fist,way,-down),pole=add(from,p[side+'Elbow'],arm)
      let wrist=add(goal,unit(add(goal,from,-1)),-knuckles)
      for(let i=0;i<3;i++)wrist=add(goal,unit(add(wrist,elbow(from,wrist,pole),-1)),-knuckles)
      const hand=add(wrist,from,-1).map(x=>x/arm)
      p[side+'Hand']=p[side+'Hand'].map((x,i)=>x+(hand[i]-x)*share)
      if(s>0){
        const turn=([x,y,z])=>[x*cos(spin)+z*sin(spin),y,z*cos(spin)-x*sin(spin)]
        p.club={off:turn(add(goal,wrist,-1)),way:turn(way),z:turn(goal)[2],share}
      }
    }
    return p
  }
}

// The slow boulders are the big ones, and strike twice while they roll over somebody. No
// single shot stops any of them.
const boulder=(at,wide,more)=>({at,x:.78,y:wide/2,size:[wide,wide],level:'low',spot:'leg',life:200,hits:2,every:10,...more})
// A slab stands until four blows or shots have broken it. What is left of it when his
// own club comes along flies on as rubble.
const dolmen={y:.6,size:[.86,1.2],wall:true,wait:3,bite:7,damage:6,stun:26,block:18,push:.03,shove:.04,hits:4,life:420,spot:'body'}
const rubble={later:true,x:1,y:.85,vx:.15,size:[.9,.8],damage:11,hits:1,life:60,fell:[.052,.070],block:22,shove:.09,stop:10}
// What holding the button does for his swing, and what the swing does to whatever flies
// or stands in its way.
const patience={max:44,gain:.008,need:44,go:'homerun2'}
const returns=(at,speed)=>({reflect:{from:at-1,to:at+6,box:[0,1.55,.1,1.9],speed},drive:{from:at,to:at+4,box:[0,1.65,0,1.6],skill:'slab',k:1}})
const raise=(at,x)=>({clip:heave(at),shots:[{...dolmen,at,x},{...rubble,at}]})

// When he bites into the meat.
export const bites=[16,34,56]

// The super move: the blows on the way and the last one. In between he sits on the back
// of the largest animal, which goes down with every one of them.
export const beats=[24,40,56,70,84,98,112],crash=150,mounted=56
const ridden=row=>beats.filter(at=>at>=mounted).flatMap(at=>[row([at,0]),row([at+7,1])])

export const kit={
  id:12,
  guard:'팔뚝으로 막기',
  moves:[
    {id:'split',name:'바위 쪼개기',command:'236',buttons:'punch',
      text:'뛰어들며 두 주먹을 내리찍는다. 앉아서는 막을 수 없다. 센 버튼일수록 멀리 뛰고, 약을 빼면 보통 공격을 맞아도 멈추지 않는다. 강은 빗나가도 땅이 울려 상대가 넘어진다.',
      by:[
        {frames:47,...slam(20,{air:12,high:.22,far:.42}),hits:[{at:20,to:23,damage:11,limb:['rightHand','leftHand'],level:'over',fell:[.040,.020],block:19,shove:.05,spot:'head',grow:.05}]},
        {frames:53,...slam(25,{air:15,high:.36,far:1.08}),armor:[6,24],hits:[{at:25,to:28,damage:13,limb:['rightHand','leftHand'],level:'over',fell:[.050,.026],block:19,shove:.05,spot:'head',grow:.05}]},
        {frames:60,...slam(29,{air:18,high:.47,far:1.80}),armor:[6,28],hits:[{at:29,to:31,damage:14,limb:['rightHand','leftHand'],level:'over',fell:[.056,.030],block:20,shove:.05,spot:'head',grow:.05},
          // The shins of a body only count for a low blow, so the floor strikes up to the hips.
          {at:32,to:35,damage:5,box:[-.7,1.5,0,.8],floor:true,fell:[.036,.016],block:17,shove:.03,spot:'leg'}]},
      ]},

    {id:'roll',name:'돌 굴리기',command:'[4]6',buttons:'kick',
      text:'바위를 바닥에 굴린다. 앉아서 막아야 한다. 센 버튼일수록 빠르고, 가장 센 것은 튀면서 간다.',
      by:[
        {frames:46,...bowl(16),shots:[boulder(16,.76,{vx:.040,damage:5,stun:24,block:18,push:.014,shove:.03})]},
        {frames:49,...bowl(17),shots:[boulder(17,.66,{vx:.072,every:6,damage:5,stun:25,block:18,push:.016,shove:.04})]},
        {frames:52,...bowl(19),shots:[boulder(19,.56,{vx:.110,vy:.040,ay:-.0040,bounce:.94,damage:10,block:20,shove:.05,fell:[.040,.034]})]},
      ]},

    {id:'slab',name:'고인돌 세우기',command:'22',buttons:'punch',
      text:'바닥에서 고인돌을 들어 올린다. 센 버튼일수록 멀리 솟는다. 상대와 장풍을 막아서다가 네 대를 맞거나 7초가 지나면 사라진다.',
      by:[{frames:46,...raise(20,.98)},{frames:49,...raise(23,1.75)},{frames:53,...raise(27,2.55)}]},

    {id:'homerun',name:'방망이 홈런',command:'214',buttons:'punch',
      text:'방망이를 젖혔다가 휘두른다. 센 버튼일수록 멀리 닿고, 누르고 있으면 더 세진다. 강은 휘두르는 동안 보통 공격을 버틴다. 장풍은 되받아치고, 세워 둔 고인돌은 조각내어 날린다.',
      by:[
        {frames:52,...batting(17,{load:8,ahead:.18}),hold:{at:8,...patience},hits:[{at:17,to:20,damage:11,box:[.1,1.45,.55,1.5],fell:[.040,.080],block:20,shove:.075,stop:12}],...returns(17,1.4)},
        {frames:57,...batting(22,{load:10,ahead:.42,dip:.22,loft:.55}),hold:{at:10,...patience},hits:[{at:22,to:25,damage:13,box:[.1,1.45,.55,1.6],fell:[.078,.040],block:20,shove:.08,stop:14}],...returns(22,1.5)},
        {frames:64,...batting(29,{load:9,ahead:.85,turn:true}),armor:[10,28],hold:{at:9,...patience},hits:[{at:29,to:32,damage:14,box:[.1,1.5,.55,1.6],fell:[.058,.110],block:21,shove:.10,stop:15}],...returns(29,1.6)},
      ]},
    {id:'homerun2',part:'homerun',name:'풀스윙',cue:true,frames:66,...batting(19,{load:0,ahead:.95,loft:.35,from:[-.14,.04,.30,2.55,1.0,1]}),
      hits:[{at:19,to:22,damage:20,box:[.1,1.55,.5,1.7],fell:[.076,.130],block:24,shove:.13,stop:18}],...returns(19,1.8)},

    {id:'antler',name:'뿔 치켜들기',command:'623',buttons:'kick',
      text:'커다란 뿔을 쳐올려 뛰어드는 상대를 받아친다. 중간 세기는 한 걸음 나아가고, 가장 센 것은 등 뒤까지 친다. 막히면 크게 빈다.',
      by:[
        {frames:44,...toss(7),hits:[{at:7,to:12,damage:11,box:[-.1,1.28,.5,2.2],fell:[.062,.020],spot:'head',block:20}],safe:[[1,7,'strike'],[1,12,'air']]},
        {frames:52,...toss(9,{ahead:.45}),hits:[{at:9,to:15,damage:12,box:[-.1,1.36,.5,2.3],fell:[.074,.022],spot:'head',block:20}],safe:[[1,15,'air']]},
        {frames:58,...toss(9,{over:true}),hits:[{at:9,to:14,damage:13,box:[-.1,1.36,.5,2.35],fell:[.080,.026],spot:'head',block:21},
          {at:15,to:19,damage:13,box:[-1.6,.45,1.0,2.5],fell:[.060,.044],spot:'head',block:21}],safe:[[1,11,'all'],[1,20,'air']]},
      ]},

    {id:'eat',name:'고기 뜯기',command:'22',buttons:'kick',
      text:'뼈에 붙은 고기를 뜯어 체력과 게이지를 채운다. 센 버튼일수록 많이 먹고, 먹는 동안에는 무방비가 된다.',
      by:[
        {frames:36,clip:feast(1),gain:[[bites[0],{hp:2,gauge:40}]]},
        {frames:54,clip:feast(2),gain:[[bites[0],{hp:1,gauge:40}],[bites[1],{hp:3,gauge:50}]]},
        {frames:76,clip:feast(3),gain:[[bites[0],{hp:1,gauge:40}],[bites[1],{hp:2,gauge:50}],[bites[2],{hp:4,gauge:70}]]},
      ]},

    {id:'elbow',name:'팔꿈치 찍기',kind:'normal',command:'6',buttons:'hook',frames:46,tier:3,armor:[6,19],
      text:'몸을 세웠다가 팔꿈치로 내리찍는다. 앉아서는 막을 수 없고, 보통 공격을 맞아도 멈추지 않는다.',
      hits:[{at:20,to:23,damage:10,box:[.1,1.0,.75,1.75],level:'over',stun:30,block:20,push:.016,shove:.040,spot:'head'}],
      ...chop(20)},

    {id:'stamp',name:'발 구르기',kind:'normal',command:'3',buttons:'high',frames:36,tier:3,
      text:'상대의 발끝을 밟는다. 가까이에서만 닿지만 서서는 막을 수 없다.',
      hits:[{at:12,to:14,damage:7,box:[.05,.92,0,.34],level:'low',stun:29,block:20,push:.012,shove:.036,spot:'leg'}],
      clip:trample(12)},

    {id:'mammoth',name:'매머드 떼',kind:'super',command:'236236',buttons:'punch',frames:66,
      text:'손바닥으로 후려쳐 손자국을 찍는다. 맞으면 벽화 속 매머드 떼가 뛰쳐나와 상대를 엄니에 싣고 달리고, 마지막에 바위로 내리찍는다.',
      hits:[{at:16,to:20,damage:5,limb:'rightHand',level:'mid',block:26,push:.055,shove:.07,power:1,go:'mammoth2',grow:.05}],
      travel:[[4,16,1.55]],safe:[[1,17,'all']],
      clip:{
        hip:[[6,-.12,.68,.04],[12,.06,.72,-.02],[16,.18,.72,-.06],[26,.18,.71,-.06],[46,0,.78,0]],
        hipYaw:[[6,-.9],[16,.45],[22,.48],[32,.05],[46,-.3]],
        body:[[6,.06,-1.25,-.20],[12,.02,-.70,-.40],[16,-.08,.60,-.34],[21,-.08,.64,-.32],[29,-.04,.10,-.26],[46,0,-.35,-.22]],
        rightHand:[[6,-.34,.10,.34],[12,-.10,.10,.30],[16,.60,.10,-.06],[20,.58,.09,-.06],[25,.26,.02,.10],[31,.24,-.06,.14],[42,.337,-.387,.141]],
        leftHand:[[6,.42,.02,-.02],[16,.05,-.30,-.20],[26,.05,-.30,-.20],[42,.21,-.434,-.112]],
        leftFoot:[[6,.36,.095,-.30],[11,.54,.17,-.30],[15,.52,.095,-.30],[32,.52,.095,-.30],[46,.379,.095,-.305]],
        rightFoot:[[6,-.42,.12,.33],[11,-.46,.22,.34],[16,-.36,.13,.34],[30,-.36,.13,.34],[46,-.337,.095,.332]],
      }},
    {id:'mammoth2',part:'mammoth',frames:178,
      hits:[...beats.map(at=>({at,to:at+3,damage:2,held:true,power:0,spot:'body',stop:3})),
        {at:crash,to:crash+3,damage:18,held:true,power:2,spot:'slam',y:.3,fell:[.034,.030],stop:20}],
      carry:{path:[[1,1.30,0,0],[9,1.44,0,0],[24,1.44,0,0],[31,1.52,0,0],[40,1.52,0,0],[46,1.60,0,0],[53,1.60,0,0],...ridden(([at,up])=>[at,up?1.50:1.44,up?.66:.34,up?.95:.62]),[123,1.44,.42,.8],[128,1.38,.26,.6],[133,1.42,1.20,1.2],[140,1.48,1.56,1.5],[145,1.44,1.10,1.5],[149,1.40,0,1.5]]},
      clip:stampede},
  ],
  guide:{
    summary:'한 대 한 대가 무거워서 몇 번만 맞혀도 승부가 기우는 강타형이다. 공격이 눈에 보일 만큼 느려서 빠르게 파고드는 상대에게 약하다.',
    combos:[
      {name:'기본',steps:['hook','homerun:0'],text:'훅이 맞으면 방망이를 짧게 휘둘러 날린다.'},
      {name:'발끝부터',steps:['toe','lowkick','antler:0'],text:'앉아서 하단으로 열고 뿔로 쳐올린다.'},
      {name:'위에서 열기',steps:['elbow','high','antler:1'],text:'팔꿈치가 맞으면 하이킥으로 띄우고 뿔로 받는다.'},
      {name:'뛰어들기',steps:['airhammer','high','antler:1'],text:'공중 내려찍기가 맞으면 하이킥으로 띄우고 뿔로 한 번 더 쳐올린다.'},
      {name:'사냥의 끝',steps:['high','homerun:0','mammoth'],text:'하이킥으로 띄운 상대를 방망이로 치고, 맞는 순간 필살기를 넣는다.'},
    ],
    plan:[
      {text:'뛰어드는 상대는 뿔 치켜들기로 쳐올린다.',me:['antler:1'],foe:['airkick'],want:'air'},
      {text:'장풍은 방망이 홈런으로 되받아친다.',me:['homerun:0'],foe:['beep:0'],want:'safe',who:1,gap:[3.3,2.8]},
      {text:'멀리 있는 상대에게는 고인돌을 세운 뒤 방망이로 깨뜨려 돌 조각을 날린다.',me:['slab:1','50','homerun:1'],want:'hit',gap:[3.9,3.3]},
      {text:'앉아서만 막는 상대는 조금 떨어진 곳에서 바위 쪼개기로 연다.',me:['split:1'],want:'open',low:true,gap:[2.05,2.4,1.7]},
      {text:'주먹을 자주 내미는 상대는 팔꿈치 찍기로 맞으면서 찍는다. 보통 공격에는 멈추지 않는다.',me:['elbow'],foe:['cross'],want:'punish'},
      {text:'상대를 넘어뜨리면 일어나기 전에 고기를 한 입 뜯을 틈이 있다.',me:['sweep','eat:0'],want:'hit'},
    ],
    against:[
      {text:'방망이를 뒤로 젖히고 힘을 모으는 동안에는 버티지 못한다. 보이면 잽으로 끊는다.',me:['jab'],foe:['homerun:2+'],want:'counter'},
      {text:'고기를 뜯는 동안에는 막지 못한다. 보이면 바로 달려가 어퍼컷을 넣는다.',me:['dash','upper'],foe:['eat:2'],want:'punish'},
      {text:'바위 쪼개기는 서서 막는다. 막고 나면 크게 비어서 훅이 들어간다.',me:['ward','hook'],foe:['split:2'],want:'punish'},
    ],
  },
}

// Down on his haunches, up with both fists over his head, and down with all he has.
// `air` ticks off the floor, `high` and `far` in metres. The fists arrive two frames
// before his feet do and go on down to the floor.
function slam(at,{air,high,far}){
  const off=at-air+1,up=4*high/air,tuck=Math.min(1,high*2.2)
  return {leap:[[off,up,far/(air+1),2*up/air]],land:at+3,clip:{
    hip:[[off-4,-.08,.47,.02],[off-2,-.06,.47,.02],[off+1,.03,.88,.01],[at-3,.0,.86,0],[at,.08,.72,-.02],[at+3,.13,.50,-.03],[at+11,.13,.48,-.03],[at+25,.01,.74,0]],
    hipYaw:[[off,-.2],[at,-.06],[at+12,-.08],[at+26,-.3]],
    body:[[off-3,-.03,-.24,-.78],[off+1,0,-.14,.04],[at-4,0,-.08,.42],[at-2,0,-.08,.30],[at,.01,-.08,-.22],[at+3,.02,-.08,-.88],[at+11,.02,-.08,-.84],[at+25,0,-.3,-.28]],
    head:[[off-3,0,-.12,-.05],[at-4,0,-.06,.16],[at,0,-.06,-.12],[at+3,0,-.06,-.12],[at+11,0,-.06,.0],[at+25,0,-.25,-.04]],
    leftFoot:[[off,.36,.12,-.28],[off+4,.24+.10*tuck,.20+.40*tuck,-.27],[at-3,.30+.06*tuck,.20+.36*tuck,-.27],[at+1,.40,.17,-.28],[at+3,.44,.095,-.29],[at+18,.44,.095,-.29]],
    rightFoot:[[off,-.28,.13,.26],[off+4,-.34-.10*tuck,.24+.42*tuck,.28],[at-3,-.30-.08*tuck,.24+.36*tuck,.29],[at+1,-.22,.17,.33],[at+3,-.22,.095,.34],[at+18,-.22,.095,.34]],
    leftToe:[[off,0,.28,-.45],[off+5,0,.28,-.7],[at,0,.28,-.15],[at+3,0,.28,0]],
    rightToe:[[off,0,-1.1,-.45],[off+5,0,-.9,-1.1],[at,0,-1.1,-.5],[at+3,0,-1.1,-.1]],
    ...symmetric([[off-4,.16,-.55,.12],[off-1,.30,-.36,.16],[off+3,.18,.46,-.10],[at-4,-.16,.54,-.16],[at-2,-.02,.58,-.17],[at,.55,.06,-.17],[at+1,.55,-.16,-.17],[at+3,.40,-.44,-.17],[at+11,.38,-.45,-.17],[at+22,.24,-.40,.14]]),
    leftElbow:[[off+3,.10,.10,-.45],[at-3,.10,.35,-.42],[at,.35,-.10,-.42],[at+11,.1,-.3,-.45],[at+25,-.171,-.284,-.363]],
    rightElbow:[[off+3,.10,.10,.45],[at-3,.10,.35,.42],[at,.35,-.10,.42],[at+11,.1,-.3,.45],[at+25,-.184,-.26,.388]],
  }}
}

// One arm back with the boulder, a long lunge, and out of the hand along the floor.
function bowl(at){
  const travel=[[at-8,at-1,.34]]
  return {travel,clip:treading(travel,{left:[[at-9,at-2,.62,-.26,.14],[at+18,at+27,.379,-.305,.10]],right:[[at-3,at+3,-.62,.10,.10],[at+16,at+27,-.337,.332,.12]]},{
    hip:[[at-10,-.10,.60,.06],[at-6,-.12,.62,.05],[at,.18,.52,-.02],[at+6,.22,.50,-.02],[at+18,.12,.60,0],[at+28,0,.76,0]],
    hipYaw:[[at-10,-.80],[at-6,-.90],[at,-.10],[at+6,.15],[at+24,-.3]],
    body:[[at-10,.10,-1.00,-.62],[at-6,.14,-1.35,-.50],[at,.04,-.10,-.80],[at+6,-.04,.25,-.55],[at+18,0,-.1,-.36],[at+28,0,-.33,-.24]],
    head:[[at-10,0,-.2,-.2],[at-6,0,-.05,-.10],[at,0,.0,.05],[at+6,0,.05,.10],[at+24,0,-.2,.0]],
    rightHand:[[at-11,.12,-.58,.06],[at-6,-.52,-.26,.14],[at-3,-.20,-.56,.08],[at,.30,-.52,.0],[at+3,.55,-.14,-.04],[at+7,.44,.38,-.06],[at+14,.40,.30,-.02],[at+26,.337,-.387,.141]],
    rightElbow:[[at-6,-.30,.10,.40],[at,.0,-.3,.35],[at+7,.30,.0,.40],[at+26,-.184,-.26,.388]],
    leftHand:[[at-10,.30,-.48,.05],[at-6,.46,-.16,-.16],[at,-.20,-.10,-.52],[at+7,-.30,-.02,-.48],[at+26,.21,-.434,-.112]],
    leftElbow:[[at-6,.20,-.3,-.35],[at,-.25,-.2,-.40],[at+26,-.171,-.284,-.363]],
  })}
}

// Both hands under the edge of the stone, and up with it out of the legs.
function heave(at){
  return {
    hip:[[at-12,-.04,.46,.02],[at-5,-.02,.43,0],[at,.02,.80,0],[at+6,.02,.84,0],[at+14,0,.80,0]],
    hipYaw:[[at-10,-.10],[at+8,-.08],[at+22,-.3]],
    body:[[at-12,0,-.14,-.74],[at-5,0,-.10,-.90],[at,0,-.08,.02],[at+6,0,-.08,.16],[at+14,0,-.12,.05],[at+24,0,-.33,-.23]],
    head:[[at-12,0,-.1,-.05],[at-5,0,-.08,.05],[at+4,0,-.06,.16],[at+22,0,-.24,-.02]],
    ...symmetric([[at-12,.36,-.47,.10],[at-5,.36,-.47,.0],[at-2,.46,-.24,-.02],[at+1,.30,.42,-.02],[at+6,.20,.52,.02],[at+13,.22,.48,.04],[at+22,.26,-.30,.12]]),
    leftFoot:[[at-13,.379,.095,-.305],[at+20,.379,.095,-.305]],
    rightFoot:[[at-17,-.337,.095,.332],[at-13,-.05,.14,.36],[at-10,.10,.095,.36],[at+18,.10,.095,.36],[at+22,-.12,.15,.35],[at+26,-.337,.095,.332]],
  }
}

// Back over the shoulder, a step, and through. `at` is the frame of contact, `dip` and
// `loft` say how the club rises on its way. `turn` lets him go round once before, with
// the club upright while it passes the other one: it must not go through him before it
// strikes. `from` is the end of the long draw, and the knee comes up for that one.
function batting(at,{load,ahead,dip=0,loft=.12,turn=false,from}){
  const travel=[turn?[load+1,at-1,ahead]:[at-7,at-1,ahead]]
  const early=from?[[1,...from]]:[[1,.10,-.45,.34,2.2,.2,0],[4,.02,-.30,.34,2.4,.7,1],[load,-.14,.04,.30,2.55,1.0]]
  const round=turn?[[load+4,-.02,.30,.20,2.2,1.32],[at-10,.02,.32,.16,2.0,1.36],[at-6,.06,.04,.34,1.9,.62]]:[[at-6,-.16,.02,.32,2.85,.55]]
  return {travel,clip:wield([
    ...early,...round,[at-3,.12,-.12-dip,.38,1.9,-dip*2],[at,.46,-.20-dip*.3,.08,.12,-.02],[at+3,.40,-.12+loft,-.14,-.80,loft],[at+9,.06,.08,-.30,-2.3,.60],[at+19,.04,.02,-.26,-2.3,.7],[at+30,.20,-.40,.10,-1.0,.2,0],[200,.2,-.4,.1,-1,.2,0]
  ],{
    ...turn&&{spin:[[load+1,0],[at-1,2*PI-.001],[at-.999,0]]},
    ...from&&{leftKnee:[[1,.525,-.231,-.486],[5,.62,.30,-.34],[11,.64,.26,-.36],[17,.525,-.231,-.486]]},
    hip:[...from?[[1,-.18,.70,.05]]:[[4,-.06,.74,.04],[load,-.16,.70,.05]],...turn?[[load+4,.0,.78,0],[at-5,.02,.78,0]]:[[at-6,-.12,.72,.04]],[at,.12,.70,-.04],[at+4,.14,.70,-.04],[at+11,.08,.75,-.02],[at+28,0,.78,0]],
    hipYaw:[...from?[[1,-1.0]]:[[4,-.60],[load,-1.0]],[at-6,-.85],[at,.45],[at+4,.62],[at+11,.70],[at+28,-.3]],
    body:[...from?[[1,.08,-1.45,-.08]]:[[4,.04,-.90,-.16],[load,.08,-1.45,-.08]],[at-6,.07,-1.40,-.12],[at-3,.02,-.70,-.18],[at,-.06,.35,-.18],[at+4,-.08,.90,-.14],[at+11,-.05,1.15,-.02],[at+20,-.03,.85,-.04],[at+32,0,-.3,-.22]],
    head:[...from?[[1,0,0,-.02]]:[[4,0,-.06,-.02],[load,0,.0,-.02]],[at,0,.05,.0],[at+11,0,.12,.14],[at+20,0,.05,.16],[at+32,0,-.26,-.04]],
    leftElbow:[...from?[[1,.30,-.30,.10]]:[[4,.2,-.4,-.2],[load,.30,-.30,.10]],[at-3,.3,-.35,-.05],[at,.1,-.45,-.35],[at+9,-.25,-.35,-.40],[at+30,-.17,-.28,-.36]],
    rightElbow:[...from?[[1,-.40,-.10,.30]]:[[4,-.3,-.2,.4],[load,-.40,-.10,.30]],[at-3,-.1,-.35,.4],[at,.15,-.45,.35],[at+9,.45,-.10,.25],[at+30,-.18,-.26,.39]],
  },{travel,steps:turn?{left:[[load,load+6,.26,-.22,.10],[at-9,at-2,.50,-.30,.14],[at+24,at+33,.379,-.305,.10]],right:[[load+2,load+9,-.24,.24,.12],[at-7,at,-.44,.30,.08],[at+22,at+31,-.337,.332,.10]]}:
    {left:[from?[1,at-2,.54,-.28,.50,.24]:[at-8,at-2,.54,-.30,.16],[at+24,at+33,.379,-.305,.10]],right:[from?[at-9,at-2,-.44,.30,.12]:[at-4,at+1,-.46,.30,.05],[at+22,at+31,-.337,.332,.10]]}})}
}

// The horn lies on the floor in front of him, then it is over his head. `ahead` is the
// step he takes with it, for somebody who leaves the floor further away. `over` takes it
// on behind his back, for somebody who jumps across him.
function toss(at,{ahead=0,over=false}={}){
  const travel=ahead?[[at-6,at+1,ahead]]:[]
  const steps=ahead?{left:[[at-7,at-1,.50,-.30,.16],[at+17,at+26,.379,-.305,.08]],right:[[at-3,at+4,-.36,.33,.08],[at+20,at+29,-.337,.332,.06]]}:{}
  const top=over?[[at+4,.10,.50,.04,0,1.70],[at+6,-.10,.50,.05,0,2.25],[at+8,-.30,.36,.06,0,2.92],[at+10,-.36,.24,.06,0,3.30],[at+16,-.35,.25,.06,0,3.18],[at+27,.0,.30,.10,.1,2.0],[at+36,.26,-.30,.14,.4,.8,.3]]:
    [[at+4,.24,.48,.02,0,1.62],[at+13,.16,.48,.04,0,1.80],[at+24,.26,.0,.12,.3,1.2,.8]]
  const end=top.at(-1)[0]+7
  return {travel,clip:wield([
    [1,.20,-.45,.20,.6,-.2,0],[at-4,.26,-.60,.12,.40,-.45,1],[at-1,.44,-.44,.08,.15,-.20],[at,.52,-.24,.05,.08,.22],[at+1,.50,.04,.03,.04,.75],[at+2,.42,.26,.02,0,1.15],...top,[end,.25,-.42,.14,.5,.5,0],[100,.25,-.42,.14,.5,.5,0]
  ],{
    hip:[[at-4,.04,.48,.02],[at-1,.08,.62,-.01],[at+1,.12,.84,-.02],[at+4,.10,.90,-.02],...over?[[at+8,-.05,.82,0],[at+18,-.06,.82,0]]:[[at+13,.05,.85,0]],[end,0,.78,0]],
    hipYaw:[[at-4,.05],[at+3,-.15],[end,-.35]],
    body:[[at-4,-.04,.18,-.90],[at-1,0,.12,-.60],[at+1,0,.04,-.08],[at+4,0,-.06,.28],...over?[[at+9,0,-.10,.56],[at+18,0,-.10,.50],[at+28,0,-.2,.12]]:[[at+13,0,-.16,.24]],[end,0,-.33,-.2]],
    head:[[at-4,0,.0,.05],[at+3,0,-.03,.26],...over?[[at+9,0,-.05,.55],[at+18,0,-.05,.55]]:[[at+13,0,-.08,.30]],[end,0,-.26,-.04]],
    leftElbow:[[at-4,.1,-.2,-.4],[at+3,.30,-.10,-.40],[at+14,.20,.05,-.42],[end,-.17,-.28,-.36]],
    rightElbow:[[at-4,.0,-.2,.4],[at+3,.25,-.10,.42],[at+14,.15,.05,.44],[end,-.18,-.26,.39]],
  },{travel,steps})}
}

// A big piece on a bone, held upright before the face. Every bite is a pull with the
// whole neck: the head goes to the edge of the meat, and away from it with a mouthful.
function feast(count){
  const at=bites.slice(0,count),end=at.at(-1)
  return wield([
    [1,.30,-.50,.28,.4,-.6,0],[5,.36,-.34,.20,.3,.9,1],...at.flatMap(t=>[[t-8,.40,-.30,.14,.2,1.10],[t-3,.23,-.30,.08,.1,1.22],[t-1,.22,-.31,.08,.1,1.25],[t+3,.44,-.36,.14,.1,.80],[t+7,.42,-.34,.18,.2,1.0]]),[end+18,.34,-.42,.24,.3,.2,0],[200,.34,-.42,.24,.3,.2,0]
  ],{
    hip:[[5,-.04,.76,0],...at.flatMap(t=>[[t-8,-.03,.77,0],[t-3,.03,.74,0],[t+3,-.10,.75,0],[t+7,-.06,.77,0]]),[end+18,0,.78,0]],
    body:[[5,0,-.30,.02],...at.flatMap(t=>[[t-8,0,-.30,.04],[t-3,.0,-.22,-.26],[t-1,.0,-.22,-.28],[t+3,.03,-.42,.16],[t+7,0,-.36,.04]]),[end+18,0,-.34,-.22]],
    head:[[5,0,-.2,.06],...at.flatMap(t=>[[t-8,0,-.18,.10],[t-3,0,-.12,-.30],[t-1,0,-.12,-.36],[t+3,.10,-.20,.42],[t+6,0,-.25,-.04],[t+9,0,-.25,.05]]),[end+18,0,-.26,-.04]],
    leftHand:[[6,.10,-.42,-.06],[end+6,.10,-.42,-.06]],
    leftElbow:[[6,-.30,-.30,-.42],[end+6,-.30,-.30,-.42]],
    rightElbow:[[6,.10,-.50,.20],[end+8,.10,-.50,.20]],
  },{one:true})
}

// Up on his toes with the elbow over his ear, then his whole weight behind it. The
// fist stays at the cheek, so that the elbow is what leads.
function chop(at){
  const travel=[[at-10,at,.32]]
  return {travel,clip:treading(travel,{left:[[at-12,at-1,.50,-.29,.24],[at+16,at+25,.379,-.305,.10]],right:[[at-4,at+2,-.44,.30,.05],[at+15,at+24,-.337,.332,.10]]},{
    hip:[[at-12,-.10,.76,.03],[at-5,.0,.90,.0],[at-3,.04,.90,.0],[at,.15,.65,-.04],[at+3,.16,.53,-.05],[at+9,.15,.53,-.05],[at+20,.03,.74,0]],
    hipYaw:[[at-12,-.70],[at-5,-.45],[at,.25],[at+3,.40],[at+9,.42],[at+22,-.32]],
    body:[[at-12,.05,-.95,-.05],[at-5,.02,-.62,.30],[at-3,.02,-.50,.26],[at,-.04,.52,-.22],[at+3,-.05,.72,-.48],[at+9,-.05,.74,-.48],[at+22,0,-.33,-.24]],
    head:[[at-12,0,-.1,-.05],[at-5,0,-.05,-.10],[at,0,.0,-.05],[at+3,0,.05,.0],[at+9,0,.05,.05],[at+22,0,-.26,-.04]],
    rightHand:[[at-12,.12,-.02,.12],[at-6,-.16,.20,-.06],[at-3,-.14,.22,-.10],[at,.02,.24,-.16],[at+3,.10,.22,-.16],[at+9,.10,.20,-.16],[at+22,.337,-.387,.141]],
    rightElbow:[[at-12,.10,.10,.55],[at-6,.36,.62,.20],[at-3,.48,.60,.10],[at,.66,.10,.05],[at+3,.60,-.20,.05],[at+9,.58,-.24,.05],[at+22,-.184,-.26,.388]],
    leftHand:[[at-12,.40,.0,-.10],[at-5,.46,.10,-.12],[at,-.06,-.30,-.30],[at+3,-.14,-.34,-.28],[at+9,-.14,-.34,-.28],[at+22,.21,-.434,-.112]],
    leftElbow:[[at-5,.15,-.35,-.30],[at,-.36,-.10,-.36],[at+9,-.38,-.10,-.36],[at+22,-.171,-.284,-.363]],
  })}
}

// The knee goes up to the chest, the sole comes down flat.
function trample(at){
  return {
    hip:[[at-5,-.12,.80,-.04],[at-2,-.02,.80,-.05],[at,.16,.60,-.05],[at+5,.17,.58,-.05],[at+15,.04,.74,0]],
    hipYaw:[[at-5,.05],[at,.40],[at+6,.40],[at+18,-.3]],
    body:[[at-5,.02,-.2,.10],[at-2,.0,-.05,.16],[at,-.02,.20,-.26],[at+6,-.02,.20,-.28],[at+18,0,-.33,-.24]],
    head:[[at-4,0,-.1,-.16],[at,0,-.05,-.42],[at+6,0,-.05,-.36],[at+18,0,-.26,-.04]],
    rightFoot:[[2,-.30,.12,.32],[at-5,.26,.62,.10],[at-3,.44,.66,.06],[at,.66,.095,.04],[at+8,.66,.095,.04],[at+13,.20,.22,.20],[at+20,-.337,.095,.332]],
    rightToe:[[2,0,-1.1,-.3],[at-5,0,-.2,.25],[at-3,0,-.1,.30],[at,0,-.1,0],[at+8,0,-.1,0],[at+13,0,-.6,-.4],[at+20,0,-1.24,0]],
    rightKnee:[[at-5,.55,.30,.16],[at-2,.60,.20,.12],[at,.60,-.05,.18],[at+8,.60,-.05,.18],[at+20,.213,-.28,.611]],
    leftHand:[[at-5,.30,.06,-.30],[at-2,.30,.18,-.30],[at,.02,-.36,-.34],[at+6,.02,-.36,-.34],[at+18,.21,-.434,-.112]],
    rightHand:[[at-5,.10,.06,.40],[at-2,.08,.18,.40],[at,-.18,-.36,.34],[at+6,-.18,-.36,.34],[at+18,.337,-.387,.141]],
    leftElbow:[[at-3,.0,-.1,-.5],[at,-.3,-.2,-.45],[at+18,-.171,-.284,-.363]],
    rightElbow:[[at-3,-.1,-.1,.5],[at,-.45,-.1,.40],[at+18,-.184,-.26,.388]],
  }
}

// He pulls his hand back, calls the herd, jumps onto the animal that comes up behind
// him and rides. At last he lifts the boulder that lay behind him and leaves the back
// of the mammoth with it. `root` is where he is on the picture, for the rules he stands
// where he stood.
function stampede({track}){
  const seat=-.55
  const ride=(low,high)=>ridden(([at,up])=>[at,...up?high:low])
  return track({
    root:[[1,0,0,0],[47,0,0,0],[51,-.24,.95,0],[54,seat,1.44,0],...ride([seat,1.24,0],[seat,1.40,0]),[126,seat+.04,1.30,0],[132,seat+.08,1.36,0],[136,-.36,1.50,0],[140,-.22,1.50,0],[144,-.10,1.20,0],[147,-.03,.62,0],[crash,0,0,0],[178,0,0,0]],
    hip:[[1,.18,.72,-.06],[7,.17,.72,-.06],[16,-.12,.77,.02],[23,.06,.68,.0],[36,.05,.69,.0],[43,-.04,.52,.02],[47,.02,.84,0],[52,.0,.74,0],...ride([0,.60,0],[0,.66,0]),[122,0,.62,0],[127,0,.80,0],[131,0,.58,0],[134,0,.88,0],[142,0,.84,0],[147,.06,.74,-.02],[crash,.13,.50,-.03],[162,.13,.48,-.03],[174,.01,.74,0]],
    hipYaw:[[1,.45],[7,.42],[16,-.20],[36,-.12],[43,-.6],[48,-.15],[118,-.10],[124,-.5],[130,-.08],[162,-.08],[176,-.33]],
    body:[[1,-.08,.60,-.34],[7,-.07,.55,-.32],[16,.0,-.25,.34],[23,.0,-.14,-.34],[30,.0,-.14,-.28],[36,.0,-.16,-.36],[43,.04,-.95,-.42],[47,0,-.25,.06],[52,0,-.20,.02],...ride([0,-.12,-.32],[0,-.20,-.02]),[120,.02,-.4,.05],[123,.06,-1.15,.10],[128,0,-.12,.12],[131,0,-.10,-.20],[135,0,-.08,.20],[141,0,-.08,.44],[145,0,-.08,.26],[147,.01,-.08,-.20],[crash,.02,-.08,-.90],[162,.02,-.08,-.84],[176,0,-.33,-.24]],
    head:[[1,-.04,.05,-.02],[7,0,.0,-.02],[16,0,-.15,.40],[23,0,-.05,.10],[30,0,-.05,.16],[36,0,-.05,.10],[43,.0,-1.75,.0],[48,0,-.4,.0],...ride([0,-.05,-.10],[0,-.20,.12]),[120,0,-.4,.0],[123,0,-1.2,.05],[129,0,-.05,.0],[141,0,-.05,.05],[147,0,-.05,-.20],[crash,0,-.05,-.12],[162,0,-.05,.05],[176,0,-.26,-.04]],
    rightHand:[[1,.40,.12,-.04],[7,.52,.10,-.05],[16,-.08,.16,.52],[23,-.20,-.36,.46],[30,-.17,-.36,.47],[36,-.20,-.36,.46],[43,.10,-.40,.24],[48,.10,.42,.30],[53,.0,.36,.40],...ridden(([at,up])=>up?[at,.10,.58,.12]:[at,.26,.32,.28]),[120,.0,.40,.25],[123,-.44,-.12,.12],[128,.04,.46,.16],[131,-.02,.44,.16],[141,-.18,.42,.16],[145,-.02,.50,.12],[147,.36,.42,.06],[crash,.46,-.38,.06],[162,.40,-.44,.05],[174,.337,-.387,.141]],
    leftHand:[[1,.05,-.30,-.20],[7,.05,-.30,-.20],[16,-.04,.16,-.52],[23,-.14,-.36,-.46],[30,-.11,-.36,-.47],[36,-.14,-.36,-.46],[43,.36,-.36,-.10],[48,.20,.42,-.28],[53,.42,-.10,-.10],...ridden(([at,up])=>up?[at,.44,-.36,.10]:[at,.40,-.28,.10]),[120,.42,-.30,.08],[123,-.30,-.10,.10],[128,.04,.46,-.16],[131,-.02,.44,-.16],[141,-.18,.42,-.16],[145,-.02,.50,-.12],[147,.36,.42,-.06],[crash,.46,-.38,-.06],[162,.40,-.44,-.05],[174,.21,-.434,-.112]],
    rightElbow:[[1,.29,-.22,.34],[16,-.36,-.10,.50],[23,-.42,.05,.45],[36,-.42,.05,.45],[43,-.1,-.2,.5],[50,-.1,.1,.5],[62,-.05,.10,.55],[118,-.05,.10,.55],[123,-.3,-.35,.3],[129,.10,-.05,.62],[145,.10,.0,.60],[crash,.1,-.2,.5],[162,.1,-.3,.45],[174,-.184,-.26,.388]],
    leftElbow:[[1,-.30,-.10,-.40],[16,-.32,-.10,-.50],[23,-.38,.05,-.45],[36,-.38,.05,-.45],[50,.1,-.1,-.5],[62,.10,-.15,-.50],[118,.10,-.15,-.50],[129,.10,-.05,-.62],[145,.10,.0,-.60],[crash,.1,-.2,-.5],[162,.1,-.3,-.45],[174,-.171,-.284,-.363]],
    leftFoot:[[1,.52,.095,-.30],[8,.52,.095,-.30],[12,.44,.16,-.30],[16,.379,.095,-.305],[47,.36,.11,-.30],[51,.30,.34,-.36],[56,.10,.16,-.40],[122,.10,.16,-.40],[127,.24,.12,-.24],[132,.24,.12,-.24],[138,.30,.48,-.27],[145,.34,.42,-.27],[crash,.44,.095,-.29],[164,.44,.095,-.29],[170,.41,.16,-.30],[175,.379,.095,-.305]],
    rightFoot:[[1,-.36,.13,.34],[8,-.36,.12,.34],[14,-.337,.095,.332],[47,-.30,.13,.33],[51,-.24,.40,.38],[56,.10,.12,.48],[122,.10,.12,.48],[127,-.20,.12,.28],[132,-.20,.12,.28],[138,-.38,.52,.28],[145,-.34,.44,.29],[crash,-.22,.095,.34],[166,-.22,.095,.34],[171,-.28,.16,.34],[176,-.337,.095,.332]],
    leftToe:[[1,0,.287,0],[47,0,.28,-.4],[52,0,.2,-.7],[57,0,.15,-.35],[122,0,.15,-.35],[128,0,.28,0],[134,0,.28,-.5],[145,0,.28,-.6],[crash,0,.28,0]],
    rightToe:[[1,0,-1.0,-.25],[14,0,-1.24,0],[47,0,-1.1,-.5],[52,0,-.5,-.8],[57,0,-.2,-.4],[122,0,-.2,-.4],[128,0,-1.0,0],[134,0,-1,-.5],[145,0,-.9,-1.1],[crash,0,-1.1,-.1],[176,0,-1.24,0]],
    leftKnee:[[47,.525,-.231,-.486],[56,.60,.02,-.52],[122,.60,.02,-.52],[128,.525,-.231,-.486]],
    rightKnee:[[47,.213,-.28,.611],[56,.58,.02,.55],[122,.58,.02,.55],[128,.213,-.28,.611]],
  })
}
