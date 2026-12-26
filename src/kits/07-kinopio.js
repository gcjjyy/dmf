// 키노피오, the smallest of all: a mountain mushroom. In Korean the cap of a mushroom
// and the hat of a gentleman are the same word, 갓. He comes from above. What he
// touches with his feet he bounces off, and a kick at that very moment brings him
// down once more.
import {symmetric} from './parts.js'

const {sin,cos,PI,min,max}=Math
const both=['leftFoot','rightFoot'], turn=2*PI

// One stomp. He leaps in frame `at` and comes down sharply from frame `p` on: three
// frames forward on somebody's shoulders, then straight down, for whoever crouches.
// Then the hat opens with a jerk that throws him up and back: off a guard as well as
// off the empty air.
const bouncing=(p,{at=6,up,ahead,on,fall,dive,clip={}})=>({frames:p+21,
  leap:[[at,up,ahead,fall],[p-1,-dive,on,fall],[p+2,-dive-3*fall,0,fall],[p+5,.052,-.038,.0105]],hang:[p+9,p+13],land:p+14,
  clip:before(stomp({plunge:p,...clip}),p+14,clip.bounced?0:8)})
// The soles have to be over somebody, otherwise he would stand on the air in front of
// him. Whoever is trodden on gives way at the knees.
const tread=(p,row)=>({at:p,to:p+5,box:[-.26,.38,-.10,.45],level:'over',push:.010,shove:.030,spot:'leg',...row})

// Whoever touches the cloud gets it all over him: it swells and bursts, and takes
// him off his feet. A guard holds, but for a long time.
const puffs={damage:3,hits:2,every:9,stun:15,block:14,fell:[.040,.012],push:.006,shove:.010,frail:true,spot:'body'}

// Under the open hat, whether a hand has asked for it in a jump or ↑ in a hop.
const hanging=()=>({frames:54,
  hits:[{at:9,to:44,damage:5,limb:both,level:'over',stun:34,block:16,push:.010,shove:.020,power:0,spot:'head',go:'spring3'}],
  leap:[[3,.026,.010,.0044],[14,-.030,.012,0]],steer:[4,44,1.8],hang:[16,43],land:46,
  by:[{leap:[[3,.012,.006,.0050],[11,-.044,.008,0]]},{},{leap:[[3,.048,.016,.0044],[18,-.025,.020,0]]}],
  then:[{on:'jump',need:'block',from:9.5,to:43,go:'spring3'},{on:'kick',from:10,to:43,go:'fold'}],clip:before(sail(),46)})

export const kit={
  id:7,
  guard:'갓 아래 숨기',
  moves:[
    {id:'hop',name:'통통 스텝',command:'236',buttons:'kick',...bouncing(23,{up:.172,ahead:.052,on:.100,fall:.0090,dive:.150}),
      text:'뛰어올라 두 발로 밟는다. 센 버튼일수록 멀리 뛰고, 강은 가까운 상대를 넘어간다. 닿는 순간 발을 누르면 두 번까지 더 밟는다.',
      hits:[tread(23,{damage:9,stun:35,block:20,go:'spring'})],
      then:[{on:'kick',need:'touch',from:23.5,to:33,go:'hop2'},{on:'jump',from:11,to:33,go:'sail'}],
      by:[{...bouncing(20,{up:.181,ahead:.045,on:.070,fall:.0095,dive:.130}),hits:[tread(20,{damage:8,stun:34,block:19,go:'spring'})],
          then:[{on:'kick',need:'touch',from:20.5,to:30,go:'hop2'},{on:'jump',from:11,to:30,go:'sail'}]},{},
        {...bouncing(28,{up:.168,ahead:.097,on:.100,fall:.0080,dive:.164}),hits:[tread(28,{damage:10,stun:36,block:20,go:'spring'})],
          then:[{on:'kick',need:'touch',from:28.5,to:38,go:'hop2'},{on:'jump',from:11,to:38,go:'sail'}]}]},
    // What becomes of a clean one by itself: he is thrown off like a ball.
    {id:'spring',part:'hop',name:'튕겨 오르기',frames:38,
      leap:[[2,.076,-.022,.0088]],steer:[2,30,2.1],hang:[20,24],land:30,
      then:[{on:'kick',from:1,to:9,go:'hop2'},{on:'jump',from:3,to:26,go:'sail'}],
      clip:before(rebound(),30)},
    {id:'hop2',part:'hop',name:'팽이 밟기',...bouncing(18,{at:2,up:.086,ahead:.007,on:.010,fall:.0082,dive:.140,clip:{bounced:true,spin:[4,16]}}),steer:[2,29,1.7],
      text:'첫 발이 닿는 순간 발을 누른다. 팽이처럼 돌며 한 번 더 밟는다.',
      hits:[tread(18,{damage:7,stun:35,block:19,box:[-.38,.44,-.10,.50],go:'spring2'})],
      then:[{on:'kick',need:'touch',from:18.5,to:28,go:'hop3'},{on:'jump',from:6,to:28,go:'sail'}]},
    {id:'spring2',part:'hop',name:'튕겨 오르기',frames:38,
      leap:[[2,.076,-.022,.0088]],steer:[2,30,2.1],hang:[20,24],land:30,
      then:[{on:'kick',from:1,to:9,go:'hop3'},{on:'jump',from:3,to:26,go:'sail'}],
      clip:before(rebound(),30)},
    {id:'hop3',part:'hop',name:'공중제비 밟기',...bouncing(18,{at:2,up:.082,ahead:.004,on:.010,fall:.0082,dive:.140,clip:{bounced:true,flip:[3,16]}}),steer:[2,29,1.4],
      text:'한 번 더 누르면 공중제비를 돌아 밟고 넘어뜨린다.',
      hits:[tread(18,{damage:7,fell:[.030,.034],block:18,shove:.040,box:[-.42,.48,-.10,.50],go:'spring3'})]},
    {id:'spring3',part:'hop',name:'튕겨 오르기',frames:38,
      text:'활강이 막힌 순간 ↑를 누르면 다시 튕겨 오른다. 맞혔을 때는 저절로 튕긴다.',
      leap:[[2,.080,-.032,.0084]],steer:[2,30,1.4],hang:[20,24],land:30,
      clip:before(rebound(true),30)},

    {id:'sail',part:'hop',name:'갓 펴기',start:'air',
      text:'뛰는 도중에 ↑를 누르면 갓을 펴고 늦게 내려온다. 대공기를 헛치게 만들 때 쓴다.',
      ...hanging()},

    {id:'cap',name:'갓 박치기',command:'623',buttons:'punch',frames:56,
      text:'갓을 눌러쓰고 머리부터 솟아오른다. 뛰어드는 상대를 들이받는 기술이고, 막히면 크게 빈다.',
      hits:[{at:6,to:15,damage:14,box:[-.28,.68,.62,1.56],level:'mid',fell:[.070,.018],spot:'head',block:21}],
      travel:[[2,7,.34]],leap:[[6,.080,.015,.0056]],hang:[24,28],land:42,safe:[[1,8,'strike'],[1,16,'air']],
      by:[{travel:[[2,6,.28]],leap:[[5,.060,.008,.0058]],hits:[{at:5,to:13,damage:12,box:[-.28,.67,.60,1.52],level:'mid',fell:[.062,.014],spot:'head',block:19}],safe:[[1,5,'strike'],[1,15,'air']]},{},
        {travel:[[2,8,.44]],leap:[[7,.108,.022,.0056]],safe:[[1,10,'all'],[1,18,'air']],clip:butt(1),hits:[{at:7,to:9,damage:6,box:[-.28,.66,.55,1.56],level:'mid',stun:24,push:0,shove:.014,spot:'body',block:20},{at:10,to:20,damage:11,box:[-.30,.68,.62,1.60],level:'mid',fell:[.090,.014],spot:'head',block:21}]}],
      clip:butt()},

    {id:'spore',name:'포자 구름',command:'214',buttons:'punch',frames:42,
      text:'갓을 털어 포자 구름을 띄운다. 약은 제자리, 중은 앞, 강은 멀리 던진다. 닿으면 퐁 터지며 넘어뜨리고, 막은 상대는 오래 붙잡아 둔다.',
      shots:[{at:18,x:1.20,y:.86,...puffs,size:[.84,.92],wait:14,life:190,wave:[.045,84]}],
      by:[{shots:[{at:18,x:.40,y:.86,...puffs,push:.012,shove:.018,size:[.90,.92],wait:10,life:170,wave:[.045,84]}]},{},
        {frames:45,clip:toss(),shots:[{at:18,x:.55,y:1.20,vx:.052,vy:.062,ay:-.0036,rest:true,...puffs,size:[.84,.84],wait:44,life:230}]}],
      clip:shake()},

    {id:'roll',name:'데굴데굴',command:'[4]6',buttons:'punch',frames:45,
      text:'갓 속으로 몸을 말고 굴러 들이받는다. 높은 공격 밑으로 지나가고, 맞히면 뒤로 튕겨 나온다. 막힌 순간 주먹을 눌러도 튕긴다.',
      hits:[{at:11,to:25,damage:10,box:[-.30,.50,.04,.76],level:'mid',stun:27,block:18,push:.030,shove:.040,spot:'leg',go:'bounce'}],
      travel:[[7,25,2.10]],leap:[[26,.046,-.040,.0066]],land:40,duck:[5,27],
      then:[{on:'punch',need:'block',from:11.5,to:28,go:'bounce'}],
      by:[{travel:[[7,22,1.15]],leap:[[23,.044,-.030,.0062]],frames:44,land:38,clip:ball(22,1),
        hits:[{at:9,to:22,damage:8,box:[-.30,.50,.04,.76],level:'mid',stun:26,block:17,push:.030,shove:.040,spot:'leg',go:'bounce'}]},{},
        {travel:[[8,38,3.60]],leap:[[39,.050,-.040,.0062]],frames:60,land:54,duck:[5,40],clip:ball(38,3),then:[{on:'punch',need:'block',from:12.5,to:41,go:'bounce'}],
          hits:[{at:12,to:38,damage:12,box:[-.30,.52,.04,.78],level:'mid',fell:[.042,.044],block:18,shove:.050,spot:'leg',go:'bounce'}]}],
      clip:ball(25,2)},
    {id:'bounce',part:'roll',name:'되튀기',frames:32,
      text:'막힌 순간 주먹을 누르면 뒤로 튕겨 나온다. 맞혔을 때는 저절로 튕긴다.',
      leap:[[2,.062,-.048,.0068]],hang:[17,20],land:24,
      clip:recoil()},

    {id:'glide',name:'갓 활강',command:'214',buttons:'kick',air:true,
      text:'공중에서 갓을 활짝 펴고 천천히 내려온다. ←와 →로 움직이고, 발을 누르면 갓을 접고 떨어진다. 막히면 ↑로 다시 튕겨 오른다. 통통 스텝 도중에는 ↑로도 펼친다.',
      ...hanging()},
    {id:'fold',part:'glide',name:'갓 접기',frames:44,
      text:'발을 누르면 갓을 접고 곧장 떨어지며 밟는다.',
      hits:[{at:7,to:28,damage:8,box:[-.38,.46,-.10,.45],level:'over',stun:30,block:20,push:.016,shove:.030,spot:'leg'}],
      leap:[[3,.012,.004,.0100]],steer:[2,10,1.0],hang:[12,16],land:30,
      clip:before(stomp({plunge:7,quick:true,open:20}),30)},

    {id:'skip',name:'폴짝 차기',kind:'normal',command:'6',buttons:'front',frames:36,tier:3,
      text:'폴짝 뛰어 낮은 공격을 넘으면서 찬다.',
      hits:[{at:13,to:17,damage:9,limb:'rightFoot',level:'mid',stun:24,block:16,push:.030,shove:.044,spot:'body'}],
      leap:[[5,.042,.034,.0052]],land:24,
      clip:{
        hip:[[4,-.05,.62,.02],[8,.02,.92,0],[13,.10,.92,-.04],[17,.10,.92,-.04],[23,.02,.90,0],[25,-.02,.62,0],[31,-.01,.78,0]],
        hipYaw:[[4,-.60],[9,-.10],[13,.40],[17,.42],[25,-.35]],
        body:[[4,.04,-.80,-.30],[9,.02,-.45,.05],[13,-.02,-.12,.30],[17,-.02,-.10,.32],[25,.03,-.60,-.24]],
        head:[[4,0,-.15,-.05],[13,0,.0,-.12],[17,0,.0,-.12],[25,0,-.18,-.05]],
        rightFoot:[[4,-.22,.11,.18],[8,.12,.42,.14],[11,.52,.66,.05],[13,.93,.74,.0],[17,.94,.73,.0],[21,.32,.42,.12],[24,-.20,.095,.17]],
        rightToe:[[4,0,-.77,-.3],[9,0,-.30,-.4],[13,0,0,.75],[17,0,0,.75],[22,0,-.3,-.2],[24,0,-.77,0]],
        rightKnee:[[5,.36,-.04,.40],[9,.48,.34,.16],[13,.36,.42,.04],[17,.36,.42,.04],[23,.38,-.05,.34]],
        leftFoot:[[4,.25,.095,-.16],[8,.08,.30,-.14],[13,-.06,.44,-.14],[17,-.06,.44,-.14],[23,.22,.16,-.16],[24,.25,.095,-.16]],
        leftToe:[[4,0,.115,0],[9,0,.10,-.6],[17,0,.10,-.7],[24,0,.115,0]],
        leftKnee:[[8,.48,.08,-.20],[13,.48,.10,-.22],[17,.48,.10,-.22],[24,.45,-.10,-.30]],
        leftHand:[[4,.16,-.30,-.06],[9,.22,.22,-.30],[17,.18,.24,-.34],[26,.32,-.08,.0]],
        rightHand:[[4,.06,-.34,.12],[9,-.04,.04,.36],[13,-.20,-.22,.38],[17,-.20,-.22,.38],[26,.20,-.16,.12]],
        rightElbow:[[9,-.20,-.24,.36],[17,-.34,-.10,.30],[26,-.06,-.44,.18]],
      }},

    {id:'king',name:'대왕버섯',kind:'super',command:'236236',buttons:'kick',frames:70,
      text:'숲이 밤이 된다. 첫발이 닿으면 밟을 때마다 몸이 커지고, 마지막에는 숲의 왕이 되어 내려앉는다.',
      hits:[{at:18,to:42,damage:5,box:[-.26,.28,-.10,.45],level:'over',block:24,shove:.05,power:1,spot:'leg',stop:10,go:'king2'}],
      // Up first and then across, so that he does not fly over whoever is near.
      leap:[[5,.125,.034,.0062],[14,.0692,.086,.0062]],hang:[34,40],land:46,safe:[[1,19,'all']],pace:[[10,1],[16,.75]],
      clip:stomp({plunge:18,open:20,rest:46})},
    {id:'king2',part:'king',name:'대왕버섯',frames:188,
      hits:[...[7,27,50,76,104].map((at,i)=>({at,to:at+3,damage:[3,4,4,4,5][i],held:true,power:i>2?1:0,spot:'body',stop:3+i})),
        {at:146,to:149,damage:20,held:true,power:2,spot:'body',fell:[.066,.060],stop:22}],
      leap:[[2,-9,0,0]],travel:[[1,8,.30]],
      carry:{path:[[1,.35,0,.2],[8,0,0,1.45],[104,0,0,1.5],[146,0,0,1.5]]},
      clip:grow},
  ],
  guide:{
    summary:'고무공처럼 튀어 다니며 위에서 밟는다. 팔다리가 짧고, 뛰는 것을 보고 제때 받아치는 상대에게 약하다.',
    combos:[
      {name:'통통통',steps:['hop:1','hop2','hop3'],text:'밟는 순간마다 발을 한 번씩 누른다. 세 번째는 공중제비를 돌아 넘어뜨린다.'},
      {name:'발끝에서 갓까지',steps:['toe','lowkick','cap:1'],text:'하단 두 번으로 열고, 앉은 채로 커맨드를 넣어 갓 박치기로 띄운다.'},
      {name:'폴짝 이어치기',steps:['jab','cross','skip','cap:1'],text:'잽과 스트레이트에 이어 폴짝 차기로 따라붙고 갓 박치기로 띄운다.'},
      {name:'위에서 시작',steps:['airheel','high','cap:2'],text:'공중 돌려차기로 뛰어들어 하이킥으로 띄우고, 떨어지는 상대를 강 갓 박치기로 들이받는다.'},
      {name:'임금님 납신다',steps:['hook','king'],text:'훅이 맞는 순간 필살기를 넣는다. 첫발이 닿으면 끝까지 밟는다.'},
    ],
    plan:[
      // The numbers are ticks that pass first: nobody answers before he has seen something.
      {text:'포자 구름을 막은 상대는 오래 굳는다. 앉아서 막고 있으면 그 틈에 통통 스텝으로 밟는다.',me:['spore:1','54','hop:1'],foe:['low'],want:'hit',gap:[1.4,1.7]},
      {text:'뛰어드는 상대는 갓 박치기로 들이받는다.',me:['28','cap:1'],foe:['airkick'],want:'air',gap:[2.05,2.4]},
      {text:'내려올 때를 들켰으면 공중에서 ↑로 갓을 편다. 늦게 떨어지는 만큼 대공기가 먼저 헛나간다.',me:['hop:2','sail'],foe:['28','upper'],want:'punish',gap:[2.4,1.4]},
      {text:'장풍을 쏘는 상대에게는 강 통통 스텝으로 장풍을 뛰어넘어 밟는다.',me:['hop:2'],foe:['beep:1'],want:'punish',who:1,gap:[2.4,2.05,2.8]},
    ],
    against:[
      {text:'통통 스텝은 뛰는 것을 보고 어퍼컷으로 떨어뜨린다.',me:['18','upper'],foe:['hop:1'],want:'air',gap:[1.7,1.4]},
      {text:'갓 박치기를 막으면 크게 빈다. 내려오는 자리에서 하이킥으로 띄운다.',me:['ward','high'],foe:['cap:2'],want:'punish'},
      {text:'갓을 터는 동안은 비어 있다. 그때 때리면 떠 있던 구름도 사라진다.',me:['front'],foe:['spore:1'],want:'punish'},
    ],
  },
}

// ------------------------------------------------------------------------ clips
// While he is above somebody he is a little nearer to whoever looks on. His legs
// would vanish inside the other body otherwise.
function before(make,land,from=0){
  return tools=>{
    const clip=make(tools),{frames}=tools
    return t=>{
      const pose=clip(t),near=.40*max(0,min(1,from?(t-from)/6:1,(frames-t)/(frames-land)))
      for(const key of ['hip','leftFoot','rightFoot'])pose[key]=[pose[key][0],pose[key][1],pose[key][2]+near]
      return pose
    }
  }
}
// Up, the knees to the chest, then both legs down on whoever is there. From a body
// he starts squashed together, from the floor he has to bend his knees first.
// `spin` and `flip` are the frames in which he turns on the way.
function stomp({plunge:p,bounced,spin,flip,quick,open=5,rest}){
  const go=bounced?1:quick?1:5,up=bounced?4:quick?2:8,high=quick?3:p-4,out=p+open,down=rest||p+(quick?23:14)
  // Who comes down with his feet out to the end has no time to gather them once more.
  const first=(...rows)=>quick?[]:rows,then=(...rows)=>out+4<down-1?rows:[]
  return ({track})=>{
    const clip=track({
      hip:[...first([go,-.04,bounced?.62:.50,0],[up,.03,.98,0]),[high,-.01,.88,0],[p,-.03,.96,0],[out,-.03,.96,0],...then([out+4,.0,.90,0]),[down-1,-.02,.92,0],[down+1,-.04,.54,0],[down+6,-.02,.74,0]],
      hipYaw:[...first([go,-.42],[up,-.28]),[p,-.14],[out,-.14],...then([out+4,-.34]),[down+2,-.40]],
      body:[...first([go,.03,-.60,-.46],[up,.02,-.40,.06]),[high,.02,-.45,-.40],[p,.0,-.24,-.08],[out,.0,-.24,-.10],...then([out+4,.0,-.46,-.02]),[down-1,.02,-.52,-.12],[down+1,.03,-.60,-.44],[down+7,.03,-.68,-.20]],
      head:[...first([go,0,-.18,.10],[up,0,-.10,.10]),[high,0,-.10,-.40],[p,0,-.10,-.42],[out,0,-.10,-.38],...then([out+4,0,-.12,-.20]),[down+2,0,-.2,.02]],
      ...symmetric([...first([go,.02,-.34,.14],[up,.22,.36,.20]),[high,.12,.10,.42],[p,.06,.40,.28],[out,.05,.42,.28],...then([out+3,.08,.50,.20]),[down-1,.10,.46,.22],[down+2,.24,-.18,.16],[down+7,.26,-.10,.08]]),
      leftElbow:[...first([go,-.20,-.36,-.22],[up,.10,.10,-.40]),[high,.0,-.16,-.46],[p,-.04,.06,-.44],[out,-.04,.06,-.44],...then([out+4,.08,.10,-.44]),[down+3,.02,-.42,-.24]],
      rightElbow:[...first([go,-.22,-.36,.22],[up,.08,.10,.40]),[high,-.02,-.16,.46],[p,-.06,.06,.44],[out,-.06,.06,.44],...then([out+4,.06,.10,.44]),[down+3,-.08,-.44,.2]],
      leftFoot:[...first([go,bounced?.14:.25,bounced?.12:.095,-.15],[up,.08,.13,-.12]),[high,.26,.66,-.12],[p,.16,.10,-.09],[out,.16,.10,-.10],...then([out+4,.30,.44,-.13]),[down-2,.24,.22,-.15],[down,.25,.095,-.16]],
      rightFoot:[...first([go,bounced?.04:-.22,bounced?.10:.12,.15],[up,-.06,.12,.13]),[high,.17,.60,.13],[p,.07,.07,.10],[out,.07,.07,.11],...then([out+4,.06,.36,.15]),[down-2,-.14,.18,.17],[down,-.22,.095,.17]],
      leftToe:[...first([go,0,.10,bounced?.05:-.1],[up,0,.10,-.9]),[high,0,.05,-.10],[p,0,.05,.12],[out,0,.05,.12],...then([out+4,0,.05,-.35]),[down,0,.115,0]],
      rightToe:[...first([go,0,bounced?-.3:-.77,bounced?.05:-.4],[up,0,-.3,-1]),[high,0,-.15,-.10],[p,0,-.15,.12],[out,0,-.15,.12],...then([out+4,0,-.30,-.60]),[down,0,-.77,0]],
      leftKnee:[...first([go,.48,.05,-.24]),[high,.50,.36,-.16],[p,.48,.04,-.16],[out,.48,.04,-.16],...then([out+4,.50,.18,-.18]),[down+1,.46,.0,-.30]],
      rightKnee:[...first([go,.40,.0,.36]),[high,.46,.32,.20],[p,.46,.02,.20],[out,.46,.02,.20],...then([out+4,.44,.10,.26]),[down+1,.36,-.05,.42]],
    })
    if(!spin&&!flip)return clip
    const [from,to]=spin||flip
    return t=>{
      const pose=clip(t),u=min(1,max(0,(t-from)/(to-from)))
      pose[spin?'spin':'flip']=-u*u*(3-2*u)*turn%turn
      return pose
    }
  }
}
// Thrown off by what he stood on. The last time he shows off on the way.
function rebound(salto){
  return ({track})=>{
    const clip=track({
      hip:[[1,-.04,.62,0],[5,.02,.98,0],[13,.0,.94,0],[29,-.02,.93,0],[31,-.04,.56,0],[36,-.02,.76,0]],
      hipYaw:[[1,-.30],[6,-.40],[29,-.36],[31,-.42]],
      body:[[1,.03,-.50,-.40],[5,.02,-.55,.10],[14,.02,-.70,-.05],[29,.02,-.65,-.16],[31,.03,-.62,-.42]],
      head:[[1,0,-.18,-.10],[6,0,-.10,-.08],[20,0,-.14,-.24],[31,0,-.20,.02]],
      ...symmetric([[1,.04,-.34,.12],[5,.20,.34,.24],[13,.14,.16,.42],[24,.12,.26,.38],[31,.26,-.16,.14],[36,.27,-.08,.08]]),
      leftElbow:[[1,-.20,-.36,-.22],[6,.08,.08,-.42],[26,.0,-.05,-.46],[32,.02,-.42,-.24]],
      rightElbow:[[1,-.22,-.36,.22],[6,.06,.08,.42],[26,-.02,-.05,.46],[32,-.08,-.44,.2]],
      leftFoot:[[1,.14,.12,-.13],[5,.05,.12,-.12],[13,.20,.42,-.15],[26,.22,.20,-.16],[30,.25,.095,-.16]],
      rightFoot:[[1,.04,.10,.14],[5,-.08,.10,.13],[13,-.12,.34,.17],[26,-.16,.18,.17],[30,-.22,.095,.17]],
      leftToe:[[1,0,.10,.05],[5,0,.10,-1],[14,0,.10,-.4],[30,0,.115,0]],
      rightToe:[[1,0,-.30,.05],[5,0,-.30,-1.1],[14,0,-.50,-.7],[30,0,-.77,0]],
      leftKnee:[[1,.48,.05,-.24],[13,.50,.14,-.18],[31,.46,.0,-.30]],
      rightKnee:[[1,.40,.0,.36],[13,.42,.02,.30],[31,.36,-.05,.42]],
    })
    return !salto?clip:t=>{
      const pose=clip(t),u=min(1,max(0,(t-4)/14))
      pose.flip=u*u*(3-2*u)*turn%turn
      return pose
    }
  }
}
// How far the whole body leans in the cap butt, and how it turns in the strong one.
const tips=[[3,0],[6,-.42],[10,-.38],[17,-.10],[23,0]]
const whirl=t=>{const u=min(1,max(0,(t-8)/18));return u*(2-u)*turn}
// The lean as it is seen from the side, for the hat in the effects.
export function lean(t,turned){
  const i=tips.findIndex(([at])=>t<=at)
  if(i<1)return 0
  const [a,b]=[tips[i-1],tips[i]],u=(t-a[0])/(b[0]-a[0])
  return (a[1]+(b[1]-a[1])*u*u*(3-2*u))*(turned?cos(whirl(t)):1)
}
// Head first, the hands thrown back, and up there he holds on to his hat. The
// strong one turns like a drill on the way.
function butt(turns){
  return ({track})=>{
    const clip=track({
      hip:[[4,-.05,.50,.02],[6,.05,.92,0],[10,.06,1.00,0],[24,.02,.96,0],[41,.0,.92,0],[43,-.03,.56,0],[49,-.02,.74,0]],
      flip:tips,
      hipYaw:[[4,-.35],[7,-.10],[24,-.20],[43,-.40]],
      body:[[4,.02,-.45,-.78],[6,.0,-.20,-.36],[10,.0,-.10,-.12],[18,.0,-.30,-.02],[26,.02,-.60,-.08],[43,.03,-.65,-.40]],
      head:[[4,0,-.15,-.62],[6,0,-.05,-.34],[10,0,0,-.10],[18,0,-.10,.05],[26,0,-.20,-.22],[43,0,-.20,-.05]],
      leftHand:[[3,.22,.26,-.06],[4,.24,.24,-.05],[7,-.16,-.46,-.10],[15,-.18,-.48,-.12],[23,.06,.36,-.14],[40,.10,.40,-.10],[45,.24,-.10,-.06]],
      rightHand:[[3,.22,.26,.06],[4,.24,.24,.05],[7,-.18,-.46,.12],[15,-.20,-.48,.14],[23,.06,.36,.14],[40,.10,.40,.10],[45,.20,-.14,.10]],
      leftElbow:[[4,.22,-.18,-.40],[8,-.30,-.20,-.36],[15,-.30,-.20,-.36],[24,.06,.0,-.46],[40,.06,.0,-.46],[45,.05,-.42,-.22]],
      rightElbow:[[4,.22,-.18,.40],[8,-.32,-.20,.36],[15,-.32,-.20,.36],[24,.04,.0,.46],[40,.04,.0,.46],[45,-.06,-.44,.18]],
      leftFoot:[[3,.26,.095,-.17],[4,.25,.21,-.17],[5,.22,.33,-.16],[6,.14,.36,-.14],[8,-.05,.14,-.10],[16,-.10,.12,-.10],[26,.12,.34,-.14],[40,.20,.20,-.16],[42,.26,.095,-.17]],
      rightFoot:[[4,-.22,.11,.18],[8,-.14,.07,.10],[16,-.18,.10,.10],[26,-.08,.30,.16],[40,-.16,.18,.17],[42,-.22,.095,.18]],
      leftToe:[[5,0,.10,-.2],[8,0,.05,-1.15],[16,0,.05,-1.15],[28,0,.10,-.5],[42,0,.115,0]],
      rightToe:[[4,0,-.70,-.3],[8,0,-.10,-1.25],[16,0,-.10,-1.25],[28,0,-.5,-.6],[42,0,-.77,0]],
      leftKnee:[[5,.48,.02,-.24],[9,.42,-.20,-.10],[17,.42,-.20,-.10],[27,.50,.04,-.2],[42,.46,-.02,-.30]],
      rightKnee:[[5,.36,-.04,.42],[9,.40,-.22,.14],[17,.40,-.22,.14],[27,.44,.0,.28],[42,.34,-.06,.42]],
    })
    return !turns?clip:t=>{
      const pose=clip(t)
      pose.spin=whirl(t)%turn
      return pose
    }
  }
}

// The hat is shaken from side to side until it smokes.
function shake(){
  const beats=[8,11,14,17,20]
  return {
    hip:[[5,-.05,.80,0],[9,-.02,.70,0],[20,.0,.70,0],[30,.0,.80,0]],
    hipYaw:[[5,-.50],...beats.map((t,i)=>[t,i%2?-.20:-.60]),[30,-.45]],
    body:[[5,.02,-.70,.14],...beats.map((t,i)=>[t,i%2?.10:-.06,i%2?-.25:-.70,-.52]),[30,.03,-.70,-.18]],
    head:[[5,0,-.20,.30],...beats.map((t,i)=>[t,i%2?.22:-.22,i%2?.45:-.65,-.62]),[24,0,-.10,-.45],[32,0,-.20,-.02]],
    ...symmetric([[4,.10,.30,.10],[6,.10,.38,.10],[9,.22,.30,.09],[21,.22,.30,.09],[27,.24,.08,.12],[34,.27,-.08,.06]]),
    leftElbow:[[6,.06,-.02,-.46],[21,.16,-.12,-.44],[33,.04,-.42,-.22]],
    rightElbow:[[6,.04,-.02,.46],[21,.14,-.12,.44],[33,-.07,-.44,.18]],
  }
}
// And for the far one it is swung back and brought down like a whip.
function toss(){
  return {
    hip:[[7,-.12,.66,0],[13,-.13,.70,0],[18,.12,.78,0],[24,.13,.74,0],[36,.01,.80,0]],
    hipYaw:[[8,-.70],[14,-.74],[18,-.06],[24,.0],[37,-.42]],
    body:[[7,.04,-.80,.30],[13,.05,-.86,.42],[18,-.02,-.16,-.70],[24,-.02,-.12,-.76],[37,.03,-.68,-.18]],
    head:[[7,0,-.25,.42],[13,0,-.25,.56],[18,0,.0,-.80],[24,0,.0,-.70],[34,0,-.2,-.05]],
    ...symmetric([[5,.08,.34,.10],[13,.04,.40,.10],[18,.34,.24,.08],[24,.32,.18,.08],[34,.27,-.06,.07]]),
    leftElbow:[[6,.04,.0,-.46],[13,-.02,.06,-.46],[18,.26,-.16,-.40],[24,.24,-.18,-.40],[35,.04,-.42,-.22]],
    rightElbow:[[6,.02,.0,.46],[13,-.04,.06,.46],[18,.24,-.16,.40],[24,.22,-.18,.40],[35,-.07,-.44,.18]],
    leftFoot:[[7,.25,.095,-.16],[11,.24,.22,-.16],[16,.40,.20,-.16],[18,.42,.095,-.16],[28,.42,.095,-.16],[38,.25,.095,-.16]],
    rightFoot:[[8,-.24,.095,.18],[18,-.22,.17,.20],[26,-.22,.17,.20],[38,-.22,.095,.17]],
    rightToe:[[8,0,-.77,0],[18,0,-.30,-.50],[26,0,-.30,-.50],[38,0,-.77,0]],
  }
}

// Curled up he is a wheel. Its middle stays at the same height, so the hips have to
// run around it: `to` is the frame in which it stops turning, `turns` how often it
// has gone round by then. With his hat on he would not fit in, so he makes himself small.
const wheel={x:.24,y:.05,r:.50,small:.78}
function ball(to,turns){
  const from=6,open=to+3
  return ({track,frames})=>{
    const clip=track({
      hip:[[5,-.02,.50,0],[to+16,-.02,.92,0],[to+18,-.03,.58,0],[min(to+23,frames),-.02,.76,0]],
      hipYaw:[[5,-.30],[7,-.05],[to,-.05],[to+10,-.36]],
      body:[[4,.02,-.35,-.70],[7,0,-.05,-1.0],[to,0,-.05,-1.0],[to+8,.02,-.55,-.10],[to+15,.02,-.62,-.12],[to+18,.03,-.62,-.38]],
      head:[[4,0,-.10,-.90],[7,0,0,-1.95],[to,0,0,-1.95],[to+8,0,-.12,-.18],[to+18,0,-.20,.0]],
      ...symmetric([[4,.22,-.14,.02],[7,.26,-.40,-.02],[to,.26,-.40,-.02],[to+7,.14,.20,.34],[to+14,.12,.24,.36],[to+19,.26,-.14,.12]]),
      leftElbow:[[7,.10,-.36,-.34],[to,.10,-.36,-.34],[to+9,.0,-.04,-.46],[to+20,.02,-.42,-.24]],
      rightElbow:[[7,.10,-.36,.34],[to,.10,-.36,.34],[to+9,-.02,-.04,.46],[to+20,-.08,-.44,.2]],
      leftFoot:[[5,.24,.095,-.15],[to+7,.16,.34,-.14],[to+14,.22,.18,-.16],[to+17,.25,.095,-.16]],
      rightFoot:[[5,-.10,.12,.15],[to+7,-.06,.30,.16],[to+14,-.16,.16,.17],[to+17,-.22,.095,.17]],
      leftToe:[[5,0,.10,.0],[to+9,0,.10,-.4],[to+17,0,.115,0]],
      rightToe:[[5,0,-.40,.0],[to+9,0,-.50,-.6],[to+17,0,-.77,0]],
      leftKnee:[[7,.46,.40,-.16],[to,.46,.40,-.16],[to+10,.50,.10,-.2],[to+18,.46,.0,-.3]],
      rightKnee:[[7,.44,.38,.18],[to,.44,.38,.18],[to+10,.42,.0,.3],[to+18,.36,-.05,.42]],
    })
    const k=.62,sole=.039
    return t=>{
      const pose=clip(t),u=min(1,max(0,(t-from-1)/(to-from-1)))
      if(t<=from||t>=open)return pose
      const a=-turn*turns*u,x=wheel.x*cos(a)-wheel.y*sin(a),y=wheel.x*sin(a)+wheel.y*cos(a)
      // In and out of it within three frames.
      const w=min(1,(t-from)/2,(open-t)/3),mix=(p,q)=>p+(q-p)*w
      pose.size=mix(1,wheel.small)
      pose.hip=[mix(pose.hip[0],-x/k),mix(pose.hip[1],(wheel.r/pose.size-y-sole)/k),0]
      for(const [key,z,fx,fy] of [['leftFoot',-.12,.36,-.30],['rightFoot',.13,.34,-.33]])
        pose[key]=[mix(pose[key][0],pose.hip[0]+fx),mix(pose[key][1],pose.hip[1]+fy),z]
      pose.leftToe=pose.leftToe.map(v=>mix(v,0));pose.rightToe=pose.rightToe.map(v=>mix(v,0))
      if(t<=to)pose.flip=a%turn
      return pose
    }
  }
}

// Thrown back by what it ran into, the ball opens on the way: a somersault backwards.
function recoil(){
  return ({track})=>{
    const clip=track({
      hip:[[1,.02,.52,0],[7,.0,.80,0],[14,-.02,.94,0],[22,-.02,.92,0],[25,-.04,.54,0],[29,-.02,.76,0]],
      hipYaw:[[1,-.05],[12,-.28],[25,-.42]],
      body:[[1,0,-.05,-1.0],[7,.0,-.20,-.70],[14,.02,-.55,-.02],[22,.02,-.60,-.12],[25,.03,-.62,-.42]],
      head:[[1,0,0,-1.7],[7,0,-.05,-1.0],[14,0,-.12,-.02],[22,0,-.14,-.16],[26,0,-.20,.02]],
      ...symmetric([[1,.26,-.40,-.02],[7,.24,-.26,.10],[14,.16,.26,.36],[22,.12,.24,.38],[26,.25,-.16,.14]]),
      leftElbow:[[1,.10,-.36,-.34],[14,.04,.0,-.46],[27,.02,-.42,-.24]],
      rightElbow:[[1,.10,-.36,.34],[14,.02,.0,.46],[27,-.08,-.44,.2]],
      leftFoot:[[1,.36,.26,-.12],[7,.34,.48,-.13],[14,.24,.36,-.15],[22,.24,.18,-.16],[24,.25,.095,-.16]],
      rightFoot:[[1,.34,.23,.13],[7,.28,.44,.14],[14,-.04,.30,.17],[22,-.16,.16,.17],[24,-.22,.095,.17]],
      leftToe:[[1,0,.05,0],[14,0,.10,-.3],[24,0,.115,0]],
      rightToe:[[1,0,-.10,0],[14,0,-.45,-.6],[24,0,-.77,0]],
      leftKnee:[[1,.46,.40,-.16],[14,.50,.14,-.2],[25,.46,.0,-.3]],
      rightKnee:[[1,.44,.38,.18],[14,.42,.04,.3],[25,.36,-.05,.42]],
    })
    return t=>{
      const pose=clip(t),u=min(1,max(0,(t-2)/13)),up=.34*max(0,1-((t-7)/4)**2)
      pose.flip=u*(2-u)*turn%turn
      // As small as the ball was to begin with, and his hat stays off the floor.
      pose.size=wheel.small+(1-wheel.small)*min(1,(t-1)/8)
      for(const key of ['hip','leftFoot','rightFoot'])pose[key]=[pose[key][0],pose[key][1]+up,pose[key][2]]
      return pose
    }
  }
}

// He hangs from his own hat and pedals, one foot to the front, one to the back.
function sail(){
  return ({track})=>{
    const clip=track({
      hip:[[5,.0,.96,0],[12,.0,.92,0],[44,.0,.92,0],[47,-.03,.60,0],[53,-.02,.76,0]],
      hipYaw:[[6,-.24],[44,-.24],[47,-.40]],
      body:[[5,.0,-.40,.04],[12,.0,-.36,.0],[44,.0,-.36,.0],[47,.03,-.62,-.36]],
      head:[[5,0,-.10,.06],[14,0,-.10,-.20],[44,0,-.10,-.20],[48,0,-.2,.0]],
      ...symmetric([[4,.08,.36,.14],[8,.06,.50,.22],[44,.06,.50,.22],[48,.24,-.10,.12],[54,.27,-.08,.06]]),
      leftElbow:[[6,.10,.10,-.44],[44,.10,.10,-.44],[49,.02,-.42,-.24]],
      rightElbow:[[6,.08,.10,.44],[44,.08,.10,.44],[49,-.08,-.44,.2]],
      leftFoot:[[6,.06,.20,-.12],[14,.03,.18,-.11],[44,.03,.18,-.11],[46,.25,.095,-.16]],
      rightFoot:[[6,.0,.18,.12],[14,.0,.18,.12],[44,.0,.18,.12],[46,-.22,.095,.17]],
      leftToe:[[6,0,.08,-.4],[14,0,.05,-.05],[44,0,.05,-.05],[46,0,.115,0]],
      rightToe:[[6,0,-.20,-.5],[14,0,-.15,-.10],[44,0,-.15,-.10],[46,0,-.77,0]],
      leftKnee:[[8,.48,.02,-.16],[44,.48,.02,-.16],[47,.46,.0,-.3]],
      rightKnee:[[8,.46,.0,.20],[44,.46,.0,.20],[47,.36,-.05,.42]],
    })
    return t=>{
      const pose=clip(t),k=max(0,min(1,(t-4)/5,(46-t)/3)),a=(t-16)*turn/14
      for(const [side,late] of [['left',0],['right',turn/2]]){
        const [x,y,z]=pose[side+'Foot'],[yaw,lean,pitch]=pose[side+'Toe'],way=k*sin(a-late)
        pose[side+'Foot']=[x+.45*way,y+k*(.08+.10*cos(a-late)),z]
        pose[side+'Toe']=[yaw,lean,pitch+.45*way]
      }
      pose.flip=.06*k*sin(a/2)
      return pose
    }
  }
}

// The super move. Every beat is a stomp, after it he is one size larger. How high he
// is stands in `root`, so that the body under his feet stays where it is.
const beats=[[7,0],[27,.40],[50,.60],[76,.76],[104,.90]]
const sizes=[1,1.16,1.36,1.60,1.86], last=146, top=1.05, stand=.20
function grow({track}){
  const keys={hip:[],body:[],head:[],hand:[],foot:[],knee:[]}
  const pose=(t,hip,body,head,[hx,hy,hz],foot,knee)=>{
    keys.hip.push([t,-.03,hip,0]);keys.body.push([t,.0,-.34,body]);keys.head.push([t,0,-.12,head])
    keys.hand.push([t,hx,hy,hz]);keys.foot.push([t,foot]);keys.knee.push([t,knee])
  }
  const squash=t=>pose(t,.56,-.42,-.10,[.08,-.32,.18],.10,.10)
  const plunge=t=>pose(t,.94,-.10,-.42,[.06,.38,.32],.10,.04)
  pose(1,.70,-.36,-.30,[.06,.10,.30],.12,.06)
  beats.forEach(([at],i)=>{
    if(!i)pose(at-3,.90,-.10,-.42,[.06,.38,.32],.10,.04)
    squash(at+1)
    const next=beats[i+1]?.[0]
    if(!next)return
    const mid=(at+next)/2
    pose(at+5,.98,.06,-.10,[.20,.36,.22],.12,.02)
    pose(mid,.90,-.30,-.34,[.12,.12,.42],.52,.32)
    plunge(next-4)
  })
  // The last one: up there he takes his time, the hands behind his back like an
  // old gentleman in a 갓 on his walk, and so he stands when all is over.
  const strolls=[-.20,-.42,.05]
  pose(110,.46,-.56,.10,[.02,-.36,.20],.10,.12)
  pose(117,1.0,.10,.10,[.18,.40,.18],.12,.02)
  pose(125,.98,.14,-.16,strolls,.14,.04)
  pose(137,.98,.16,-.44,strolls,.14,.04)
  pose(142,.96,-.08,-.44,[.05,.42,.30],.10,.02)
  squash(last+1)
  pose(last+13,.94,.14,-.10,strolls,.10,.04)
  pose(last+27,.94,.16,-.02,strolls,.10,.04)
  // The air goes out of him, and he had not expected it.
  pose(last+31,.60,-.34,.12,[.18,.40,.24],.10,.08)
  const clip=track({
    hip:[...keys.hip,[185,-.02,.80,0]],body:[...keys.body,[185,.03,-.70,-.18]],head:[...keys.head,[185,0,-.20,-.02]],
    hipYaw:[[1,-.16],[117,-.16],[125,-.80],[137,-.72],[142,-.16],[last+2,-.20],[last+13,-.80],[last+27,-.76],[185,-.42]],
    ...symmetric([...keys.hand,[185,.27,-.08,.07]]),
    leftElbow:[[1,-.04,.0,-.44],[117,-.04,.0,-.44],[125,-.28,-.18,-.34],[137,-.28,-.18,-.34],[142,-.04,.0,-.44],[last+2,-.02,-.20,-.44],[last+13,-.28,-.18,-.34],[last+27,-.28,-.18,-.34],[last+31,.04,.0,-.46],[185,.04,-.42,-.22]],
    rightElbow:[[1,-.06,.0,.44],[117,-.06,.0,.44],[125,-.28,-.18,.34],[137,-.28,-.18,.34],[142,-.06,.0,.44],[last+2,-.04,-.20,.44],[last+13,-.28,-.18,.34],[last+27,-.28,-.18,.34],[last+31,.02,.0,.46],[185,-.07,-.44,.18]],
    leftFoot:[...keys.foot.map(([t,y])=>[t,.15,y,-.12]),[185,.25,.095,-.16]],
    rightFoot:[...keys.foot.map(([t,y])=>[t,.05,y*.94,.13]),[185,-.22,.095,.17]],
    leftToe:[[1,0,.05,.05],[last+31,0,.05,0],[185,0,.115,0]],rightToe:[[1,0,-.18,.05],[last+31,0,-.18,0],[185,0,-.77,0]],
    leftKnee:[...keys.knee.map(([t,y])=>[t,.48,y,-.18]),[185,.44,-.19,-.33]],
    rightKnee:[...keys.knee.map(([t,y])=>[t,.45,y,.22]),[185,.26,-.30,.43]],
  })
  return t=>{
    const p=clip(t)
    p.root=[0,altitude(t)]
    p.size=scale(t)
    return p
  }
}
// How high and how large he is, also for the effects.
export const growth=t=>[altitude(t),scale(t)]
function altitude(t){
  // In the first frame he still hangs in the leap of the first part.
  if(t<2)return 0
  if(t<beats[0][0]){const u=(t-2)/(beats[0][0]-2);return .85+(stand-.85)*u}
  for(const [i,[at]] of beats.entries()){
    const next=beats[i+1]
    if(next&&t<next[0]){
      const u=max(0,(t-at-2)/(next[0]-at-2))
      return stand+4*next[1]*u*(1-u)
    }
  }
  const from=112
  if(t<from)return stand
  if(t<130){const u=(t-from)/18;return stand+top*(1-(1-u)**3)}
  if(t<138)return stand+top+.05*sin((t-130)/8*PI)
  if(t<last){const u=(t-138)/(last-138);return stand+top*(1-u*u)}
  return stand*max(0,1-(t-last)/5)
}
// He pops from one size to the next, a little too far at first, like a ball.
const pop=u=>u<=0?0:u>=1?1:1-(1-u)**3*cos(u*8)
function scale(t){
  if(t>=174)return 2.1-1.1*pop((t-174)/9)
  if(t>=112)return sizes[4]+(2.1-sizes[4])*pop((t-112)/12)
  let k=sizes[0]
  beats.forEach(([at],i)=>{if(i&&t>=at+2)k=sizes[i-1]+(sizes[i]-sizes[i-1])*pop((t-at-2)/9)})
  return k
}
