// 전기가오리, a broad wrestler who fights like the fish he is named after: he sits on
// the floor, loads, and wants everybody to come to him. Two of his moves cost the
// time it takes to load, one may be loaded for as long as one dares, and the rest is
// there to make the other one stand where he should not.

// What comes out of the paws. The slow one is a wall he can walk behind, the quick one
// has a second shell and outlasts another shot.
const ball={x:.92,y:1.04,size:[.52,.52],stun:27,block:18,push:.022,shove:.044,power:1}
// A cloud marks the place, and the lightning asks who is still there. It stands for as
// long as it hurts, so it is sent with a second blow that it never gets to use.
const strike={at:15,from:'foe',x:0,y:1.3,hits:2,every:99,clash:false,frail:true,level:'over',block:12,push:.010,shove:.030,spot:'head'}
// The current leaves him the way he opens up: around him, upwards, or along the floor.
const open=(near,far,low,high)=>({box:[near,far,low,high],block:20,shove:.075,spot:'body'})
// Both paws and both elbows while he holds his own tail like a hose.
const hold=[[.30,-.15,.16],[.26,-.33,-.02],[.10,-.40,-.28],[-.38,-.14,.30]]

export const kit={
  id:8,
  guard:'두 손 밀어내기',
  moves:[
    {id:'bolt',name:'찌릿 장풍',command:'[4]6',buttons:'punch',frames:41,
      text:'전기를 실타래처럼 감아 앞발로 쳐서 굴려 보낸다. 약은 뒤따라 걸을 만큼 느리고, 강은 빠르고 껍질이 두 겹이라 다른 장풍을 뚫는다.',
      shots:[{...ball,at:15,vx:.062,life:110,damage:8.5}],clip:swat(15,41,.5),
      by:[{frames:37,shots:[{...ball,at:14,vx:.030,life:150,damage:7.5}],clip:swat(14,37,0)},{},
        {frames:46,shots:[{...ball,at:17,vx:.104,life:72,hits:2,every:4,damage:5,push:.030}],clip:swat(17,46,1)}]},

    {id:'field',name:'방전',command:'22',buttons:'punch',frames:44,
      text:'몸을 말아 전기를 돌리다가 활짝 펴며 터뜨린다. 약은 몸 둘레, 중은 위쪽, 강은 바닥을 따라 퍼진다. 버튼을 누르고 있으면 더 커진다.',
      hold:{at:8,max:26,need:26,go:'field2'},
      hits:[{at:13,to:17,damage:9,...open(-.85,1.02,.10,2.9),fell:[.072,.014]}],clip:burst(8,13,44,1),
      by:[{frames:42,hits:[{at:12,to:15,damage:8,...open(-1.0,1.16,.10,2.0),fell:[.050,.036]}],clip:burst(8,12,42,0)},{},
        {frames:48,hits:[{at:15,to:19,damage:9,...open(-1.55,1.60,0,.85),fell:[.038,.040],spot:'leg'}],clip:burst(8,15,48,2)}]},
    {id:'field2',part:'field',frames:46,
      hold:{at:2,max:58,need:58,go:'field3'},
      hits:[{at:7,to:12,damage:13,...open(-1.05,1.22,.10,3.4),fell:[.084,.016]}],clip:burst(2,7,46,1,true),
      by:[{hits:[{at:7,to:11,damage:12,...open(-1.4,1.5,.05,2.3),fell:[.056,.044]}],clip:burst(2,7,46,0,true)},{},
        {hits:[{at:7,to:12,damage:12,...open(-2.1,2.1,0,.95),fell:[.042,.046],spot:'leg'}],clip:burst(2,7,46,2,true)}]},
    {id:'field3',part:'field',frames:52,
      hits:[{at:5,to:12,damage:17,...open(-1.30,1.50,.05,3.9),fell:[.096,.018],block:44}],clip:burst(1,5,52,1,true),
      by:[{hits:[{at:5,to:11,damage:16,...open(-1.85,1.95,0,2.7),fell:[.062,.050],block:44}],clip:burst(1,5,52,0,true)},{},
        {hits:[{at:5,to:12,damage:16,...open(-2.75,2.75,0,1.05),fell:[.046,.052],spot:'leg',block:44}],clip:burst(1,5,52,2,true)}]},

    {id:'flip',name:'가오리 뒤집기',command:'[2]8',buttons:'kick',frames:54,
      text:'물 위로 튀는 가오리처럼 몸을 뒤집으며 솟는다. 뛰어드는 상대를 지느러미로 벤다. 강은 상대를 멀리 뛰어넘는다.',
      hits:[{at:6,to:15,damage:12,box:[-.30,.95,.30,2.15],fell:[.070,.020],spot:'head',block:20}],
      leap:[[5,.080,.022,.0052]],land:44,hang:[33,33],safe:[[1,8,'strike'],[1,16,'air']],clip:somersault(28,54),
      by:[{leap:[[5,.068,.008,.0054]],safe:[[1,6,'strike'],[1,16,'air']],
          hits:[{at:6,to:14,damage:11,box:[-.30,.95,.30,2.10],fell:[.064,.014],spot:'head',block:20}],clip:somersault(24,54)},{},
        {leap:[[6,.090,.066,.0050]],safe:[[1,10,'strike'],[1,18,'air']],through:[6,34],
          hits:[{at:7,to:20,damage:12,box:[-.40,.95,.30,2.15],fell:[.074,.026],spot:'head',block:20}],clip:somersault(36,54)}]},

    {id:'thunder',name:'벼락 부르기',command:'214',buttons:'kick',frames:44,
      text:'상대가 선 자리 위로 구름을 불러 벼락을 떨어뜨린다. 서서 막아야 하고, 계속 움직이면 맞지 않는다. 센 버튼일수록 늦고 세다.',
      shots:[{...strike,size:[.62,2.6],wait:26,life:35,damage:7,fell:[.050,.010]}],clip:beckon(44),
      by:[{frames:40,shots:[{...strike,size:[.46,2.6],wait:16,life:24,damage:5,fell:[.044,.008]}],clip:beckon(40)},{},
        {frames:54,shots:[{...strike,size:[.92,2.6],wait:44,life:54,damage:10,fell:[.060,.012],power:2}],clip:beckon(54)}]},

    {id:'burrow',name:'모래 파고들기',command:'22',buttons:'kick',frames:52,
      text:'납작 엎드려 모래를 가르며 장풍과 높은 공격 밑을 지난 뒤 아래에서 솟는다. 센 버튼일수록 멀리 간다. 앉아서 막아야 한다.',
      travel:[[5,20,1.9]],duck:[4,22],safe:[[5,20,'shot']],
      hits:[{at:21,to:24,damage:9,box:[-.20,.98,0,.60],level:'low',fell:[.044,.020],spot:'leg',block:20,shove:.070}],clip:glide(21,52),
      by:[{frames:46,travel:[[5,15,.95]],duck:[4,17],safe:[[5,15,'shot']],
          hits:[{at:16,to:19,damage:8,box:[-.20,.98,0,.60],level:'low',fell:[.040,.018],spot:'leg',block:20,shove:.070}],clip:glide(16,46)},{},
        {frames:57,travel:[[5,24,2.9]],duck:[4,26],safe:[[5,24,'shot']],
          hits:[{at:25,to:28,damage:10,box:[-.20,.98,0,.60],level:'low',fell:[.048,.022],spot:'leg',block:20,shove:.070}],clip:glide(25,57)}]},

    {id:'sting',name:'꼬리침',kind:'normal',command:'6',buttons:'hook',frames:46,cancel:false,
      text:'등을 돌리며 전기 꼬리를 낮게 휘두른다. 가장 멀리 닿는 기본기라 끝으로 치면 막혀도 안전하다.',
      hits:[{at:18,to:22,damage:9,box:[.30,2.10,.10,.80],level:'mid',stun:33,block:22,push:.030,shove:.070,spot:'leg',power:1}],
      clip:whip(18,46)},

    {id:'storm',name:'뇌운 대방전',kind:'super',command:'[4]646',buttons:'punch',frames:74,
      text:'구름 속의 전기를 전부 끌어모아 꼬리를 소방 호스처럼 쥐고 화면 끝까지 쏜다. 닿으면 놓지 않고 밀고 가다가, 큰 가오리가 배를 드러내고 벼락 하나로 끝낸다.',
      hits:[{at:16,to:30,damage:4,box:[0,9.5,.55,1.70],level:'mid',block:26,shove:.09,power:1,spot:'body',fell:[.046,.030],spare:true,go:'storm2'}],
      safe:[[1,18,'all']],clip:discharge(16,74)},
    // He drives the body before him and does not hold it. Nothing stops him until the last blow.
    {id:'storm2',part:'storm',frames:176,safe:[[1,128,'all']],
      hits:[...[9,18,27,36,45,54,63,72].map((at,i)=>({at,to:at+3,damage:2,box:[-.5,9.5,-.4,4.2],power:0,spot:i%2?'head':'body',fell:[.0225,.011],stop:3,spare:true})),
        {at:82,to:85,damage:3,box:[-.5,9.5,-.4,4.4],power:1,spot:'body',fell:[.132,.006],stop:8,spare:true},
        {at:128,to:132,damage:18,box:[-.8,9.5,-.4,5.4],power:2,spot:'slam',fell:[-.060,.010],stop:20}],
      clip:outpour},
  ],
  // What the skill guide teaches, see lessons.js.
  guide:{
    summary:'전기를 모아 장풍과 방전으로 상대를 멀리 밀어내는 충전 견제형이다. 서두르지 않고 다가와 모을 틈을 주지 않는 상대에게 약하다.',
    combos:[
      {name:'앉은 김에 충전',steps:['toe','lowkick','bolt:2'],text:'하단 두 번으로 여는 동안 뒤가 모인다. 모인 전기를 강한 장풍으로 내보낸다.'},
      {name:'가까우면 방전',steps:['jab','cross','field:0'],text:'잽과 스트레이트로 확인하고 약한 방전으로 날려 보낸다.'},
      {name:'위에서 뒤집기',steps:['airheel','dig','flip:1'],text:'공중 돌려차기로 뛰어들어 앉아 때리면 그사이에 아래가 모인다. 가오리 뒤집기로 띄운다.'},
      // While the cloud waits he holds back: that is where the charge comes from.
      {name:'구름 밑에서 충전',steps:['thunder:2','52','bolt:2'],gap:[2.2,1.8],text:'강한 벼락을 불러 놓고 뒤를 누르고 있는다. 벼락이 맞으면 그동안 모인 장풍으로 떠오른 상대를 친다.'},
      {name:'섬이 깨어난다',steps:['thunder:2','52','storm'],gap:[3.9,3.3],text:'같은 벼락이 맞으면 필살기로 잇는다. 전류가 화면 끝까지 닿아 멀리서 떨어지는 상대도 따라잡는다.'},
    ],
    plan:[
      // The numbers are ticks that pass first: the recovery, or the time to see something.
      {text:'약한 장풍은 걸음보다 느리다. 먼저 보내고 뒤따라가다가, 앉아서 막는 상대 위로 벼락을 부른다.',me:['bolt:0','dash','dash','thunder:0'],foe:['low'],want:'hit',gap:[3.9,3.6]},
      {text:'뒤로 웅크리고 있으면 장풍과 뒤집기가 함께 모인다. 장풍을 뛰어넘어 오는 상대는 뒤집기로 떨어뜨린다.',me:['bolt:1','49','flip:0'],foe:['22','airkick'],want:'air',gap:[2.7,3,2.4]},
      {text:'장풍을 쏘는 상대에게는 모래를 파고든다. 장풍 밑을 지나가 발목을 친다.',me:['burrow:2'],foe:['beep:1'],want:'hit',who:1,gap:[3.3,2.8]},
      {text:'강한 벼락에 맞으면 한참 눕는다. 그 옆에서 방전을 끝까지 모으고, 일어나는 자리에서 터뜨린다.',me:['thunder:2','68','field:0+','field2:0+','field3:0'],want:'hit',gap:[1.4,1.15,1.7]},
      {text:'다가오려는 상대는 꼬리침 끝으로 막아 세운다. 막혀도 밀려나기 때문에 반격이 닿지 않는다.',me:['sting'],want:'shut',gap:[1.9,2.05,1.75]},
    ],
    against:[
      {text:'오래 웅크리고 있으면 장풍이 온다는 뜻이다. 팔을 돌리기 시작할 때 뛰어들면 굳은 몸을 때린다.',me:['8','airkick'],foe:['bolt:2'],want:'punish',gap:[2.4,2.05,2.8]},
      {text:'방전을 모으는 동안은 막지 못한다. 배터리가 차기 전에 앞차기로 끊는다.',me:['24','front'],foe:['field:1+','field2:1+','field3:1'],want:'hit',gap:[1.4,1.7]},
      {text:'머리 위에 구름이 생기면 그 자리를 떠나 달려든다. 팔을 든 상대를 때리면 구름도 흩어진다.',me:['18','dash','cross'],foe:['thunder:2'],want:'punish',gap:[2.4,2.05,2.8]},
    ],
  },
}

// Wound up like wool, one paw around the other, held out on the front one, and swatted
// away with the other the way a cat does it. `k` is how much of him goes along: the
// light one gets no more than a pat.
function swat(at,frames,k){
  const up=at-4,steps=Math.floor((up-3)/2),round=(x,y,z,start)=>Array.from({length:steps},(_,i)=>{const a=start-i*Math.PI/2;return [3+2*i,x+.15*Math.cos(a),y+.15*Math.sin(a),z]})
  const x=.06+.13*k
  return {
    hip:[[3,-.03,.74,.02],[up,-.12-.03*k,.76,.05],[at,x,.75-.05*k,-.04],[at+5,x+.03,.72-.06*k,-.04],[at+10,x,.73-.04*k,-.03],[frames-10,.01,.78,0]],
    hipYaw:[[3,-.45],[up,-.98],[at,-.02+.14*k],[at+5,.16+.20*k],[at+10,.08+.14*k],[frames-10,-.42]],
    body:[[3,.04,-.52,-.16],[up,.05,-1.34,.10+.06*k],[at,-.05,-.06+.12*k,-.20-.10*k],[at+5,-.08,.28+.24*k,-.28-.14*k],[at+10,-.05,.10+.16*k,-.24-.10*k],[frames-10,.03,-.44,-.13]],
    // His eyes stay on it.
    head:[[3,0,-.12,-.16],[up,0,-.14,.10],[at,0,.0,.02],[at+5,0,-.04,.14],[at+10,0,-.04,.10],[frames-10,0,-.20,-.03]],
    leftHand:[...round(.26,-.20,.24,Math.PI/2),[up,.50,.0,.10],[at-2,.46,.02,.02],[at,.10,-.32,-.12],[at+5,-.26,-.34,-.24],[at+10,-.10,-.38,-.16],[frames-10,.36,-.04,.08]],
    rightHand:[...round(.50,-.20,-.22,-Math.PI/2),[up,-.12,.46,.24],[at-2,.16,.48,.10],[at,.48,.10,-.10],[at+2,.58,-.10,-.16],[at+5,.44,-.38,-.26],[at+10,.30,-.44,-.18],[frames-10,.27,-.20,.18]],
    leftElbow:[[3,.04,-.32,-.36],[up,.22,-.20,-.36],[at,.02,-.30,-.40],[at+5,-.32,-.12,-.36],[at+10,-.24,-.20,-.36],[frames-10,.19,-.34,-.28]],
    rightElbow:[[3,.08,-.36,.34],[up,-.36,.14,.30],[at-1,.10,.20,.40],[at+2,.30,-.12,.36],[at+8,.14,-.34,.34],[frames-10,-.16,-.38,.36]],
    leftFoot:[[3,.389,.095,-.238],[up,.36,.17,-.238],[at-1,.43+.14*k,.095,-.238],[at+12,.43+.14*k,.095,-.238],[at+17,.41+.07*k,.13,-.238],[frames-5,.389,.095,-.238]],
    rightFoot:[[at-3,-.371,.095,.259],[at+2,-.35,.17,.27],[at+10,-.35,.16,.27],[frames-8,-.371,.095,.259]],
    leftToe:[[3,0,.21,0],[up,0,.21,.20],[at-1,0,.21,0]],
    rightToe:[[at-3,0,-1.054,0],[at+2,0,-.50,-.55],[at+10,0,-.55,-.52],[frames-8,0,-1.054,0]],
  }
}

// Rolled up into a ball, and then as wide as he goes. `shape` 0 is round, 1 tall, 2 flat.
// The parts of the longer load begin rolled up.
function burst(tuck,at,frames,shape,loaded){
  const [arm,up,low]=[[.56,.06,.80],[.24,.56,.90],[.50,-.32,.58]][shape]
  const curl={hip:[-.03,.47,.02],hipYaw:[-.62],body:[.04,-.86,-.94],head:[0,-.10,-.34],
    leftHand:[.05,-.40,.30],rightHand:[.36,-.42,-.10],leftElbow:[.24,-.38,-.24],rightElbow:[.0,-.44,.34],
    leftFoot:[.30,.095,-.24],rightFoot:[-.24,.17,.26],leftToe:[0,.10,0],rightToe:[0,-.90,-.60]}
  const spread={hip:[.0,low,0],hipYaw:[-1.10],body:[.0,-1.42,.12],head:[0,-.02,.20],
    leftHand:[arm,up,.06],rightHand:[-arm,up,.10],leftElbow:[.40,up*.5-.12,-.26],rightElbow:[-.40,up*.5-.12,-.10],
    leftFoot:[.50,.095,-.24],rightFoot:[-.48,.095,.28],leftToe:[0,-.05,0],rightToe:[0,-1.75,0]}
  const clip={}
  for(const key in curl)clip[key]=[[loaded?1:tuck-1,...curl[key]],...loaded&&at-3<2?[]:[[Math.max(tuck,at-3),...curl[key]]],[at,...spread[key]],[at+9,...spread[key]]]
  return clip
}

// A ray that jumps out of the water: one fin cuts upwards out of a deep crouch, with him
// in one line from that paw to the foot he leaves last. Then the other one comes over the
// top, and he goes round once with all four limbs spread. `fly` is the last frame of the
// turn, behind it he hangs from his arms until the floor is there. The cut has to stand by
// frame 6, a blow that lands stops him there.
function somersault(fly,frames){
  return {
    flip:[[5,0],[fly-1,-6.283],[fly,0]],
    hip:[[3,-.06,.50,.02],[6,.07,.90,0],[9,.05,.94,0],[14,.0,.94,0],[42,.0,.92,0],[45,-.02,.56,0],[49,-.02,.66,0]],
    hipYaw:[[3,-.18],[6,-1.12],[9,-1.25],[fly-4,-1.25],[fly+4,-.80],[42,-.60]],
    body:[[3,.08,-.05,-.50],[6,.0,-1.18,.24],[9,.0,-1.45,.10],[fly-4,.0,-1.45,.06],[fly+4,.02,-.95,-.10],[42,.04,-.66,-.16],[45,.04,-.54,-.44],[49,.04,-.48,-.28]],
    head:[[3,0,-.10,.20],[6,0,-.02,.40],[10,0,.16,-.05],[fly-4,0,.10,-.05],[fly+4,0,-.10,-.14],[42,0,-.20,-.10],[45,0,-.18,.10]],
    leftHand:[[3,.22,-.54,.20],[5,.50,.10,.04],[6,.36,.50,-.02],[8,.38,.48,-.02],[14,.58,.12,.0],[fly-4,.56,.10,.0],[fly+4,.40,.34,-.06],[42,.42,.24,-.04],[45,.44,-.16,.0]],
    rightHand:[[3,-.20,-.28,.42],[6,-.50,-.30,.16],[8,-.54,-.04,.10],[11,-.30,.52,.06],[15,-.56,.12,.04],[fly-4,-.54,.10,.04],[fly+4,-.32,.36,.20],[42,-.30,.26,.24],[45,-.06,-.26,.42]],
    leftElbow:[[3,.16,-.34,-.30],[6,.32,.20,-.24],[10,.42,.10,-.20],[fly-4,.42,.05,-.20],[fly+4,.34,-.02,-.34],[42,.34,-.06,-.34],[45,.26,-.34,-.28]],
    rightElbow:[[3,-.36,-.10,.30],[6,-.32,-.24,-.12],[9,-.40,.06,-.12],[12,-.30,.26,-.14],[fly-4,-.42,.05,-.10],[fly+4,-.36,-.02,.24],[42,-.36,-.06,.26],[45,-.30,-.34,.32]],
    leftFoot:[[3,.36,.095,-.24],[6,.30,.34,-.20],[9,.34,.24,-.16],[fly-4,.34,.24,-.16],[fly+3,.40,.44,-.20],[40,.38,.30,-.22],[44,.389,.095,-.238]],
    rightFoot:[[3,-.33,.095,.26],[6,-.46,.15,.22],[9,-.44,.20,.16],[fly-4,-.36,.22,.16],[fly+3,-.18,.42,.22],[40,-.28,.26,.24],[44,-.371,.095,.259]],
    leftToe:[[3,0,.10,0],[6,0,.0,-.7],[9,0,-.20,-.9],[fly-4,0,-.20,-.9],[fly+3,0,.10,-.5],[40,0,.10,-.2],[44,0,.21,0]],
    rightToe:[[3,0,-1.0,0],[6,0,-1.5,-1.0],[9,0,-1.9,-.9],[fly-4,0,-1.9,-.9],[fly+3,0,-1.0,-.8],[40,0,-.9,-.4],[44,0,-1.054,0]],
    leftKnee:[[3,.50,-.10,-.24],[6,.56,-.04,-.20],[9,.46,-.30,-.20],[fly-4,.46,-.30,-.20],[fly+3,.60,.02,-.24],[40,.50,-.12,-.30]],
    rightKnee:[[3,.30,-.26,.50],[6,-.10,-.44,.36],[9,-.30,-.40,.30],[fly-4,-.30,-.40,.30],[fly+3,.42,-.02,.40],[40,.30,-.18,.50]],
  }
}

// One arm to the sky, the way one calls a waiter, and then the finger comes down.
function beckon(frames){
  const down=Math.min(30,frames-14),up=down-6
  return {
    hip:[[6,-.03,.76,.02],[13,.02,.84,-.02],[up,.02,.84,-.02],[down,.05,.77,-.03],[frames-10,.0,.785,0]],
    hipYaw:[[6,-.60],[13,-.95],[up,-.95],[down,-.40],[frames-10,-.46]],
    body:[[6,.05,-.70,-.16],[13,.0,-1.20,.10],[up,.0,-1.20,.12],[down,.0,-.50,-.18],[frames-10,.04,-.47,-.13]],
    head:[[6,0,-.20,-.10],[13,0,-.10,.34],[up-1,0,-.10,.34],[down,0,-.10,.02],[frames-10,0,-.21,-.03]],
    rightHand:[[6,.10,-.30,.24],[13,.02,.61,.03],[up,.02,.61,.03],[down,.55,.08,-.10],[frames-13,.52,-.02,-.06],[frames-6,.27,-.18,.20]],
    rightElbow:[[6,-.30,-.30,.30],[13,-.20,.30,.28],[up,-.20,.30,.28],[down,.26,-.22,.34],[frames-10,-.10,-.38,.34]],
    leftHand:[[6,.30,-.16,.10],[13,.10,-.44,.0],[up,.10,-.44,.0],[down,-.02,-.40,.10],[frames-10,.34,-.05,.09]],
    leftElbow:[[13,.30,-.20,-.34],[up,.30,-.20,-.34],[frames-10,.20,-.34,-.28]],
    leftFoot:[[6,.36,.13,-.238],[11,.30,.095,-.238],[up+1,.30,.095,-.238],[down-1,.42,.095,-.238],[frames-10,.42,.095,-.238],[frames-4,.389,.095,-.238]],
  }
}

// Down on the belly, arms out like fins, and up again right under the other one. The
// whole body is turned about the hips, so the feet are given as they stand on the floor
// and turned back. While he goes down and comes up they need keys of their own in between,
// and the knees go outwards, or his legs would swing through the floor. A toe that points down counts from a full turn: below
// zero the legs would lift the heel.
function glide(at,frames){
  const full=2*Math.PI,keys=[
    [1,-.001,[0,.787],[.389,.095],[-.371,.095],0,0],
    [4,-.72,[-.02,.50],[-.18,.28],[-.52,.22],-.5,-.7],
    [5,-1.05,[-.11,.41],[-.60,.33],[-.80,.24],-1.3,-1.5],
    [6,-1.34,[-.22,.335],[-1.02,.17],[-1.04,.17],-2.6,-2.6],
    [Math.round((at+4)/2),-1.42,[-.25,.325],[-1.08,.165],[-1.06,.17],-2.7,-2.7],
    [at-3,-1.34,[-.22,.335],[-1.00,.17],[-1.04,.17],-2.6,-2.6],
    [at-2,-1.22,[-.15,.34],[-.70,.31],[-.97,.21],-1.6,-2.3],
    [at-1,-1.08,[-.08,.37],[-.40,.24],[-.88,.24],-.5,-1.9],
    [at,-.92,[.02,.42],[-.08,.095],[-.72,.27],0,-.95],
    [at+4,-.80,[.05,.45],[-.08,.095],[-.72,.27],0,-.95],
    [at+9,-.52,[.04,.52],[.16,.16],[-.60,.21],0,-.7],
    [at+13,-.26,[.04,.60],[.36,.095],[-.44,.16],0,-.45],
    [at+20,-.001,[.0,.72],[.389,.095],[-.371,.12],0,-.2],
    [frames,-.001,[0,.787],[.389,.095],[-.371,.095],0,0]]
  const foot=(k,z)=>keys.map(([frame,a,[hx,hy],...feet])=>{const [x,y]=feet[k],c=Math.cos(a),s=Math.sin(a);return [frame,hx+(x-hx)*c+(y-hy)*s,hy-(x-hx)*s+(y-hy)*c,z]})
  const toe=(k,yaw)=>keys.map(([frame,a,...rest])=>[frame,0,a<-1.2?yaw*.1:yaw,full+rest[3+k]-a])
  return {
    flip:keys.map(([frame,a])=>[frame,a]),
    hip:keys.map(([frame,,[x,y]])=>[frame,x,y,0]),
    leftFoot:foot(0,-.20),rightFoot:foot(1,.22),leftToe:toe(0,.21),rightToe:toe(1,-1.054),
    hipYaw:[[5,-.05],[at+4,-.05],[at+20,-.42]],
    body:[[5,.0,-.06,.02],[at-3,.0,-.06,.04],[at,.0,-.08,-.02],[at+5,.0,-.10,.10],[at+13,.02,-.30,-.16],[at+20,.03,-.42,-.26]],
    head:[[5,0,.0,.58],[at-3,0,.0,.62],[at,0,.0,.52],[at+6,0,-.05,.44],[at+18,0,-.20,.06]],
    leftHand:[[4,.34,.30,-.12],[6,.18,.16,-.50],[(at+4)/2,.30,.25,-.48],[at-3,.08,.12,-.55],[at-1,.36,.02,-.36],[at,.50,.27,-.10],[at+4,.42,.40,-.12],[at+13,.40,.02,-.06]],
    rightHand:[[4,.34,.30,.12],[6,.18,.16,.50],[(at+4)/2,.30,.25,.48],[at-3,.08,.12,.55],[at-1,.36,.02,.36],[at,.50,.27,.10],[at+4,.42,.40,.12],[at+13,.32,-.18,.14]],
    leftElbow:[[5,-.10,.10,-.50],[at-2,-.10,.10,-.50],[at,.16,-.10,-.50],[at+15,.18,-.35,-.28]],
    rightElbow:[[5,-.10,.10,.50],[at-2,-.10,.10,.50],[at,.16,-.10,.50],[at+15,-.10,-.38,.36]],
    leftKnee:[[3,.50,-.10,-.24],[5,.16,.34,-.40],[7,.20,.10,-.60],[at-4,.20,.10,-.60],[at-1,.12,.48,-.28],[at,.52,.34,-.22],[at+14,.50,-.10,-.34]],
    rightKnee:[[3,.40,-.20,.36],[5,.24,.26,.42],[7,.20,.10,.60],[at-3,.20,.10,.60],[at+4,.50,-.30,.24],[at+18,.26,-.24,.56]],
  }
}

// Coiled, once around himself on the ball of one foot, and down. Whatever hangs behind
// him comes round last.
function whip(at,frames){
  return {
    spin:[[6,0],[at,6.283],[at+.01,0]],
    hip:[[6,-.05,.70,.02],[10,.0,.76,0],[at-4,.02,.72,0],[at,.04,.52,0],[at+8,.04,.53,0],[frames-9,.0,.77,0]],
    hipYaw:[[6,-1.05],[at-3,-.70],[at,-.90],[at+8,-.86],[frames-10,-.48]],
    body:[[6,.05,-1.34,-.14],[at-4,.0,-.70,-.10],[at,-.04,-1.02,-.44],[at+8,-.04,-.98,-.38],[frames-9,.04,-.47,-.14]],
    head:[[6,0,-.10,.02],[at-4,0,.0,.0],[at,0,.12,.26],[at+8,0,.10,.24],[frames-9,0,-.21,-.03]],
    leftHand:[[6,.02,-.30,.30],[at-4,.20,-.10,-.20],[at,.50,.10,-.16],[at+8,.48,.06,-.14],[frames-9,.37,-.02,.09]],
    rightHand:[[6,.34,-.30,.12],[at-4,-.10,-.16,.30],[at,-.46,.20,.18],[at+8,-.44,.16,.18],[frames-9,.24,-.20,.23]],
    leftElbow:[[6,.0,-.26,-.44],[at,.30,-.16,-.42],[at+8,.30,-.18,-.42],[frames-9,.197,-.339,-.281]],
    rightElbow:[[6,-.12,-.48,.26],[at,-.36,-.16,.28],[at+8,-.36,-.18,.28],[frames-9,-.162,-.384,.359]],
    leftFoot:[[6,.36,.095,-.238],[10,.12,.12,-.12],[at-4,.12,.14,-.12],[at,.50,.095,-.24],[frames-16,.50,.095,-.24],[frames-12,.44,.13,-.24],[frames-7,.389,.095,-.238]],
    rightFoot:[[6,-.371,.095,.259],[10,-.12,.13,.13],[at-4,-.12,.13,.13],[at,-.52,.095,.28],[frames-14,-.50,.095,.28],[frames-8,-.44,.13,.27],[frames-3,-.371,.095,.259]],
    leftToe:[[6,0,.21,0],[10,0,.10,-.35],[at-4,0,.10,-.35],[at,0,.10,0]],
    rightToe:[[6,0,-1.054,0],[10,0,-.60,-.35],[at-4,0,-.60,-.35],[at,0,-1.60,0],[frames-14,0,-1.60,0],[frames-4,0,-1.054,0]],
  }
}

// Everything around him runs into the belly. Then he reaches behind himself, pulls his own
// tail round under the arm and holds it with both paws, like a hose with too much pressure.
function discharge(at,frames){
  const [left,right,leftElbow,rightElbow]=hold
  return {
    hip:[[7,-.02,.84,.0],[at-7,-.10,.68,.04],[at-3,-.02,.72,.02],[at,.02,.65,-.02],[at+3,-.06,.67,-.02],[at+18,-.03,.66,-.02],[frames-14,.0,.77,0]],
    hipYaw:[[7,-1.10],[at-7,-1.45],[at,-.80],[at+18,-.80],[frames-14,-.44]],
    body:[[7,.0,-1.42,.16],[at-7,.16,-1.95,-.06],[at-3,.05,-1.45,-.02],[at,.0,-.90,-.34],[at+3,.0,-.96,-.22],[at+18,.0,-.92,-.27],[frames-14,.04,-.46,-.14]],
    head:[[7,0,-.05,.26],[at-7,0,.16,-.12],[at-3,0,.0,.0],[at,0,-.02,.16],[at+18,0,-.02,.10],[frames-14,0,-.21,-.03]],
    leftHand:[[7,.52,.28,.04],[at-7,.40,-.26,.10],[at-3,.10,-.36,.30],[at,...left],[at+18,...left],[frames-16,.38,-.02,.09]],
    rightHand:[[7,-.52,.28,.10],[at-7,-.40,-.42,.12],[at-3,-.16,-.40,.34],[at,...right],[at+18,...right],[frames-16,.25,-.20,.22]],
    leftElbow:[[7,.40,.06,-.24],[at-7,.24,-.26,-.36],[at,...leftElbow],[at+18,...leftElbow],[frames-16,.20,-.34,-.28]],
    rightElbow:[[7,-.40,.06,-.10],[at-7,-.44,-.10,.24],[at,...rightElbow],[at+18,...rightElbow],[frames-16,-.16,-.38,.36]],
    leftFoot:[[6,.44,.13,-.24],[at-4,.40,.17,-.24],[at-1,.52,.095,-.24],[at+26,.52,.095,-.24],[frames-10,.389,.095,-.238]],
    rightFoot:[[6,-.42,.095,.27],[at-1,-.52,.095,.28],[at+26,-.52,.095,.28],[frames-10,-.371,.095,.259]],
  }
}

// It throws him about for as long as it runs. Then it gets away from him. He puts both
// arms to the sky and brings down what is up there.
function outpour({track}){
  const [left,right,leftElbow,rightElbow]=hold,hips=[],trunk=[],front=[],rear=[]
  for(let at=1;at<82;at+=9){
    const k=at%2?1:-1
    hips.push([at,-.03-.030*k,.66+.016*k,-.02]);trunk.push([at,.0,-.92+.05*k,-.28+.05*k]);front.push([at,left[0],left[1]+.045*k,left[2]]);rear.push([at,right[0],right[1]-.030*k,right[2]])
  }
  hips.push([82,-.03,.66,-.02]);trunk.push([82,.0,-.92,-.28]);front.push([82,...left]);rear.push([82,...right])
  return track({
    hip:[...hips,[90,-.10,.74,-.02],[108,-.04,.86,.0],[122,-.05,.88,.0],[128,.10,.60,-.03],[146,.10,.60,-.03],[166,.0,.78,0]],
    hipYaw:[[1,-.80],[82,-.80],[106,-1.05],[122,-1.05],[128,-.30],[146,-.30],[166,-.45]],
    body:[...trunk,[90,.0,-1.10,.14],[106,.0,-1.36,.14],[122,.0,-1.38,.20],[128,.0,-.50,-.50],[146,.0,-.50,-.46],[166,.04,-.47,-.13]],
    head:[[1,0,-.02,.10],[82,0,-.02,.10],[106,0,-.05,.36],[122,0,-.05,.38],[128,0,-.05,.20],[146,0,-.05,.20],[166,0,-.21,-.03]],
    leftHand:[...front,[90,.52,.10,.06],[106,.26,.55,.0],[122,.24,.56,.0],[128,.50,-.26,.0],[146,.48,-.28,.0],[166,.37,-.02,.09]],
    rightHand:[...rear,[90,-.30,.16,.20],[106,-.26,.55,.06],[122,-.24,.56,.06],[128,.40,-.34,.06],[146,.38,-.36,.06],[166,.24,-.20,.23]],
    leftElbow:[[1,...leftElbow],[82,...leftElbow],[106,.36,.20,-.24],[122,.36,.20,-.24],[128,.26,-.30,-.36],[146,.26,-.30,-.36],[166,.20,-.34,-.28]],
    rightElbow:[[1,...rightElbow],[82,...rightElbow],[106,-.36,.20,-.04],[122,-.36,.20,-.04],[128,-.02,-.46,.36],[146,-.02,-.46,.36],[166,-.16,-.38,.36]],
    leftFoot:[[1,.52,.095,-.24],[88,.52,.095,-.24],[100,.42,.095,-.24],[122,.42,.095,-.24],[128,.50,.095,-.24],[150,.50,.095,-.24],[164,.389,.095,-.238]],
    rightFoot:[[1,-.52,.095,.28],[86,-.52,.095,.28],[94,-.46,.13,.27],[100,-.42,.095,.27],[150,-.42,.095,.27],[164,-.371,.095,.259]],
  })
}
