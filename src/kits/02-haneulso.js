// 하늘소, a longhorn beetle in plate armour who takes the roof for a puzzle with
// sliding blocks. He comes closer one tile at a time, puts bricks where somebody
// wants to go, and moves whatever stands on the board, the other one included.

// The side of a tile, and his short thighs: metres of a clip times `leg` are
// metres on the floor.
export const tile=.71
const leg=.83
const ease=u=>{u=Math.max(0,Math.min(1,u));return u*u*(3-2*u)}
// How far rows of `travel` have carried somebody by a frame.
export const along=(travel,t)=>travel.reduce((sum,[from,to,dx])=>sum+dx*ease((t-from)/(to-from)),0)
// A clip in which a foot stays where it stands while he moves on. Every step is
// [up, down, x, height]: in one frame the foot leaves the floor, in the other it is
// back, x ahead of where he is by then. The heel comes up with whatever is left behind.
const stepping=(travel,{left=[],right=[]},tracks)=>({track,from})=>{
  const pose=track(tracks),gone=t=>along(travel,t)/leg
  const walk=(home,steps,t)=>{
    let place=home+gone(1)
    for(const [up,down,x,height=.13] of steps){
      if(t<=up)break
      const next=x+gone(down)
      if(t<down){
        const u=(t-up)/(down-up)
        return [place+(next-place)*ease(u)-gone(t),height*Math.sin(Math.PI*u)]
      }
      place=next
    }
    return [place-gone(t),0]
  }
  return t=>{
    const p=pose(t)
    for(const [side,steps] of [['left',left],['right',right]]){
      const home=from[side+'Foot'],[x,up]=walk(home[0],steps,t)
      p[side+'Foot']=[x,.095+up,p[side+'Foot'][2]]
      p[side+'Toe']=[0,p[side+'Toe'][1],-Math.max(Math.min(.5,up*2.2),Math.min(.85,Math.max(0,-.46-x)*1.7))]
    }
    return p
  }
}

// One, two or three tiles behind the shoulder, a stamp on each of them and a lunge
// at the end. `start` is the frame in which he leaves the first one.
const strides=(n,start)=>Array.from({length:n},(_,i)=>[start+i*8,start+i*8+7,i<n-1?tile:tile+.15])
const tackle=(n,start)=>{
  const travel=strides(n,start),end=travel.at(-1)[1],beats=travel.map(([at])=>at)
  return {travel,clip:stepping(travel,{
    left:[...beats.map(at=>[at-1,at+5,.58,.15]),[end+9,end+17,.391,.10]],
    right:[...beats.map(at=>[at+1,at+7,-.42,.12]),[end+14,end+23,-.384,.10]],
  },{
    hip:[[start-1,-.12,.60,.05],...beats.flatMap(at=>[[at+3,.10,.67,-.03],[at+6,.20,.60,-.06]]),[end+5,.24,.60,-.06],[end+16,.06,.71,-.01]],
    hipYaw:[[start-1,-.42],[start+4,-1.10],[end+5,-1.12],[end+18,-.45]],
    body:[[start-1,.06,-.62,-.46],[start+4,-.40,-1.30,-.30],[end+1,-.46,-1.36,-.32],[end+6,-.42,-1.30,-.30],[end+18,-.04,-.62,-.24]],
    head:[[start-1,0,-.16,-.16],[start+4,.02,-.24,-.16],[end+6,.02,-.24,-.16],[end+18,0,-.2,-.02]],
    leftHand:[[start-1,.20,-.34,.10],[start+4,.02,-.44,.20],[end+6,.02,-.44,.20],[end+18,.30,-.26,.04]],
    leftElbow:[[start-1,.12,-.40,-.34],[start+4,.32,-.42,-.10],[end+6,.32,-.42,-.10],[end+18,.10,-.34,-.38]],
    rightHand:[[start-1,.12,-.40,.26],[start+4,-.16,-.36,.24],[end+6,-.16,-.36,.24],[end+18,.20,-.38,.20]],
    rightElbow:[[start-1,-.12,-.30,.42],[start+4,-.46,-.14,.26],[end+6,-.46,-.14,.26],[end+18,-.10,-.32,.42]],
  })}
}

// Down with the head and forward with open arms, one foot after the other.
const lunge=travel=>({travel,clip:stepping(travel,{left:[[1,6,.58,.08],[32,41,.391,.07]],right:[[6,11,-.384,.06]]},{
    hip:[[4,-.10,.66,.02],[8,.12,.60,-.02],[13,.16,.58,-.02],[22,.10,.62,0],[34,.02,.72,0]],
    hipYaw:[[4,-.30],[8,-.06],[13,-.04],[34,-.2]],
    body:[[4,.02,-.32,-.20],[8,.0,-.06,-.88],[13,.0,-.04,-.96],[22,.0,-.10,-.70],[34,.02,-.25,-.28]],
    head:[[4,0,-.16,.0],[8,0,-.05,-.20],[13,0,-.05,-.26],[24,0,-.1,-.2]],
    leftHand:[[4,.10,-.28,-.34],[8,.46,-.26,-.20],[13,.50,-.24,.10],[22,.40,-.32,.06]],
    rightHand:[[4,.06,-.30,.38],[8,.46,-.28,.22],[13,.50,-.26,-.08],[22,.38,-.34,.04]],
    leftElbow:[[4,-.12,-.22,-.44],[9,.16,-.20,-.46],[14,.20,-.24,-.40],[30,.08,-.32,-.40]],
    rightElbow:[[4,-.16,-.22,.46],[9,.14,-.20,.48],[14,.18,-.24,.42],[30,-.05,-.34,.42]],
})})

// A brick is two cells high. What becomes of it when he drives it on: three speeds
// behind the shoulder, one tile under both hands, a throw off the horns. The board of
// the super move takes it for a piece, and it goes down into the floor. It is as high as
// it can be so that all of them still get over it: the straight of most must meet it.
const cell=[.66,1.44]
// Whoever stands where it comes up is moved by the brick itself, to the side he is on:
// away from him, or towards him with the way back closed. So the blow does not push.
const block={x:1.1,y:cell[1]/2,size:cell,wall:true,wait:4,bite:6,damage:5,stun:21,block:18,push:0,shove:0,hits:3,life:250,level:'low',spot:'leg'}
const later={later:true,at:999,x:1.1,y:cell[1]/2,size:cell,every:60}
const driven=[
  {...later,vx:.085,damage:9,hits:2,life:80,fell:[.036,.050]},
  {...later,vx:.105,damage:10,hits:2,life:80,fell:[.040,.056]},
  {...later,vx:.130,damage:11,hits:2,life:80,fell:[.044,.062]},
  {...later,wall:true,vx:.067,vy:.022,ay:-.004,rest:true,bite:11,damage:4,stun:22,block:18,push:.06,shove:.06,hits:3,life:170,every:9},
  {...later,vx:.048,vy:.098,ay:-.0052,damage:10,level:'over',life:90,hits:2,spot:'head',fell:[.030,.030]},
  {...later,vy:-.07,wait:60,clash:false,hits:3,life:10},
]
const [slow,quick,fast,shoved,tossed,taken]=[1,2,3,4,5,6]
const raise=(x,at)=>({shots:[{...block,at,x},...driven]})

// The super move: eight squares, each a little sooner than the one before. The
// place moves under him by one of its cells while everything else stays, so he
// walks without getting anywhere. The last square he pushes with outstretched arms,
// which takes the other one a little farther than himself. Then three stamps, one for
// each letter.
export const beats=[14,27,39,50,60,69,77,85],stamps=[99,108,122],square=.80
export const pushed=beats.map((at,i)=>[at-1,at+6,i<beats.length-1?square:square-.16])

// The shock runs from tile to tile and stays low.
const ripple={x:.52,y:.13,size:[.46,.26],clash:false,level:'low',spot:'leg'}

export const kit={
  id:2,
  guard:'어깨 방벽',
  moves:[
    {id:'charge',name:'한 칸 전진',command:'[4]6',buttons:'punch',
      text:'어깨 갑옷으로 들이받아 멀리 밀어낸다. 센 버튼일수록 한 칸씩 더 가고, 돌진하는 동안에는 기본기를 맞아도 멈추지 않는다.',
      by:[
        {frames:41,...tackle(1,4),armor:[4,12],hits:[{at:10,to:13,damage:8,box:[-.1,.95,.3,1.66],stun:27,block:25,push:.100,shove:.085}],
          drive:{from:5,to:14,box:[0,.7,0,1.6],skill:'brick',k:slow}},
        {frames:53,...tackle(2,5),armor:[4,21],hits:[{at:11,to:21,damage:10,box:[-.1,.95,.3,1.66],block:24,shove:.095,fell:[.038,.080]}],
          drive:{from:6,to:22,box:[0,.7,0,1.6],skill:'brick',k:quick}},
        {frames:63,...tackle(3,9),armor:[4,33],hits:[{at:15,to:33,damage:12,box:[-.1,.95,.3,1.66],block:23,shove:.105,fell:[.046,.104]}],
          drive:{from:10,to:34,box:[0,.7,0,1.6],skill:'brick',k:fast}},
      ]},

    {id:'horn',name:'뿔 올려치기',command:'[2]8',buttons:'punch',start:'crouch',end:'stand',
      text:'몸을 낮췄다가 두 뿔을 쳐올린다. 뛰어드는 상대를 받아치는 기술이고, 세워 둔 벽돌은 앞으로 던져 넘긴다.',
      by:[
        {frames:43,clip:rip(6),hits:[{at:6,to:12,damage:10,box:[-.1,.92,.7,2.10],fell:[.060,.024],spot:'head',block:18}],
          leap:[[7,.046,.006,.0056]],hang:[16,16],land:28,safe:[[1,6,'strike'],[1,14,'air']],drive:{from:6,to:11,box:[0,1.1,0,1.8],skill:'brick',k:tossed}},
        {frames:46,clip:rip(7,.10),travel:[[1,7,.10]],hits:[{at:7,to:14,damage:12,box:[-.1,.95,.7,2.15],fell:[.070,.030],spot:'head',block:21}],
          leap:[[8,.058,.012,.0056]],hang:[17,17],land:29,safe:[[1,9,'strike'],[1,15,'air']],drive:{from:7,to:12,box:[0,1.1,0,1.8],skill:'brick',k:tossed}},
        {frames:54,clip:rip(8),hits:[{at:8,to:10,damage:6,box:[-.1,.95,.4,1.9],stun:24,push:0,shove:.02,spot:'body',block:20},{at:11,to:17,damage:9,box:[-.1,1.0,.7,2.2],fell:[.078,.034],spot:'head',block:22}],
          leap:[[9,.076,.022,.0056]],hang:[18,18],land:30,safe:[[1,11,'all'],[1,18,'air']],drive:{from:8,to:13,box:[0,1.1,0,1.8],skill:'brick',k:tossed}},
      ]},

    {id:'brick',name:'벽돌 세우기',command:'22',buttons:'punch',frames:40,
      text:'벽돌을 세워 장풍과 길을 막는다. 센 버튼일수록 멀리 솟아서 상대 등 뒤를 막을 수도 있다. 솟는 순간은 앉아서 막아야 하고, 세 대를 맞으면 부서진다.',
      by:[{frames:36,...raise(.72,16),clip:heave(16)},{...raise(1.75,20),clip:heave(20)},{frames:44,...raise(2.55,24),clip:heave(24)}]},

    {id:'quake',name:'땅 고르기',command:'22',buttons:'kick',
      text:'발을 굴러 바닥 칸을 차례로 튀어 오르게 한다. 서서는 막을 수 없고, 공중에 있는 상대에게는 닿지 않는다.',
      by:[
        {frames:40,clip:stamp(13,.40),shots:[{...ripple,at:13,vx:.105,life:9,damage:7,stun:27,block:19,push:.03,shove:.04}]},
        {frames:47,clip:stamp(18,.52),shots:[{...ripple,at:18,vx:.110,life:17,damage:8,stun:30,block:20,push:.04,shove:.05}]},
        {frames:57,clip:stamp(25,.66),shots:[{...ripple,at:25,vx:.115,life:28,damage:10,block:24,shove:.06,fell:[.044,.014]}]},
      ]},

    {id:'hoist',name:'뿔걸이 던지기',command:'63214',buttons:'punch',frames:46,
      text:'상대를 뿔에 걸어 등 뒤로 넘긴다. 막을 수 없고 서로 자리가 바뀐다. 약한 버튼은 멀리 닿고, 센 버튼은 더 아프다.',
      by:[{...lunge([[2,9,.22]]),grab:{from:9,to:12,reach:.30,go:'hoist2'}},{...lunge([[2,8,.12]]),grab:{from:8,to:11,reach:.26,go:'hoist2'}},{...lunge([[2,7,.05]]),grab:{from:7,to:10,reach:.22,go:'hoist2'}}]},
    {id:'hoist2',part:'hoist',
      by:[
        {frames:52,clip:heaveOver(5,10,19,27),carry:{path:[[1,1,0,0],[5,.92,.02,-.1],[10,.46,.76,-1.0],[15,.02,1.10,-1.7],[19,-.36,1.06,-2.5],[23,-.76,.74,-3.4],[27,-1.10,0,-4.55]],turn:29},
          hits:[{at:27,to:30,damage:17,held:true,power:2,spot:'slam',y:.16,side:-1,fell:[.022,.040],stop:12}]},
        {frames:62,clip:heaveOver(6,13,28,37),carry:{path:[[1,1,0,0],[6,.92,.02,-.1],[13,.46,.78,-1.0],[20,.06,1.18,-1.6],[28,-.38,1.12,-2.5],[33,-.84,.74,-3.5],[37,-1.15,0,-4.55]],turn:39},
          hits:[{at:37,to:40,damage:21,held:true,power:2,spot:'slam',y:.16,side:-1,fell:[.026,.052],stop:14}]},
        {frames:78,clip:heaveOver(6,14,42,51,[23,32]),carry:{path:[[1,1,0,0],[6,.92,.02,-.1],[14,.46,.80,-1.0],[19,.10,1.32,-1.5],[23,.06,1.08,-1.5],[28,.04,1.36,-1.6],[32,.02,1.08,-1.6],[37,-.06,1.34,-1.9],[42,-.40,1.18,-2.6],[47,-.90,.76,-3.6],[51,-1.20,0,-4.55]],turn:53},
          hits:[...[23,32].map(at=>({at,to:at+3,damage:3,held:true,power:0,spot:'body',stop:4})),{at:51,to:54,damage:19,held:true,power:2,spot:'slam',y:.16,side:-1,fell:[.034,.066],stop:16}]},
      ]},

    {id:'push',name:'밀어내기',kind:'normal',command:'6',buttons:'hook',frames:42,tier:3,
      text:'두 손으로 한 칸 밀어낸다. 막아도 밀려난다. 세워 둔 벽돌도 한 칸 옮긴다. 뒤를 오래 누르고 있었다면 한 칸 전진이 대신 나온다.',
      hits:[{at:14,to:17,damage:5,limb:['leftHand','rightHand'],level:'mid',stun:30,block:26,push:.126,shove:.160,power:1,spot:'body',stop:8}],
      travel:[[5,13,.20]],drive:{from:12,to:18,box:[0,1.05,0,1.6],skill:'brick',k:shoved},
      clip:stepping([[5,13,.20]],{left:[[4,12,.52,.12],[31,39,.391,.10]],right:[[8,16,-.40,.08],[22,30,-.384,.08]]},{
        hip:[[7,-.17,.74,.03],[11,.02,.71,-.01],[14,.17,.71,-.03],[19,.19,.70,-.03],[30,.05,.75,0]],
        hipYaw:[[7,-.24],[14,-.06],[19,-.04],[32,-.22]],
        body:[[7,.0,-.26,.06],[11,.0,-.12,-.20],[14,.0,-.05,-.44],[19,.0,-.05,-.44],[31,.02,-.26,-.18]],
        head:[[7,0,-.14,.06],[14,0,-.05,-.04],[19,0,-.05,-.04],[32,0,-.18,.03]],
        leftHand:[[7,.06,-.16,-.04],[10,.22,-.10,.0],[14,.60,.04,.10],[18,.60,.02,.10],[24,.42,-.12,.04]],
        rightHand:[[7,.04,-.18,.06],[10,.20,-.12,.02],[14,.60,.02,-.10],[18,.60,.0,-.10],[24,.40,-.16,.02]],
        leftElbow:[[7,-.16,-.18,-.48],[14,.26,-.20,-.44],[19,.26,-.22,-.44],[30,.08,-.32,-.40]],
        rightElbow:[[7,-.18,-.18,.50],[14,.24,-.20,.46],[19,.24,-.22,.46],[30,-.04,-.34,.42]],
      })},

    {id:'board',name:'전판 밀기',kind:'super',command:'[4]646',buttons:'punch',frames:70,
      text:'퍼즐판 위에서 상대를 상자와 함께 한 칸씩 밀어 마지막 칸을 채운다. 첫 어깨가 맞아야 시작된다.',
      hits:[{at:12,to:27,damage:4,box:[-.1,.95,.3,1.7],block:26,shove:.09,power:1,go:'board2'}],
      safe:[[1,18,'all']],armor:[4,28],...tackle(2,6),drive:{from:2,to:3,box:[-12,12,-1,4],skill:'brick',k:taken}},
    // A shot that was still under way when the shoulder landed must not break the puzzle off.
    {id:'board2',part:'board',frames:172,safe:[[1,172,'all']],
      hits:[...beats.map((at,i)=>({at,to:at+3,damage:1,held:true,power:0,spot:i%2?'body':'head',stop:4})),{at:stamps[2],to:stamps[2]+3,damage:23,held:true,power:2,spot:'head',fell:[.026,.030],stop:20}],
      carry:{path:[[1,1,0,0],[84,1,0,0],[92,1.18,0,0]],style:'stand'},
      clip:solving()},
  ],
  guide:{
    summary:'한 칸씩 밀고 들어가 상대를 구석에 가두는 중량형이다. 걸음이 느려서 멀리 달아나는 상대와 벽돌을 뛰어넘는 상대에게 약하다.',
    combos:[
      {name:'한 칸 밀기',steps:['jab','cross','push'],text:'잽과 스트레이트로 확인하고 두 손으로 한 칸 밀어낸다.'},
      {name:'앉아서 모으기',steps:['toe','lowkick','horn:1'],text:'앉은 채 하단을 두 번 차는 동안 힘을 모아 뿔로 쳐올린다.'},
      {name:'세 칸 밀기',steps:['hook','charge:2'],text:'뒤를 누른 채 훅을 치고, 맞는 순간 세 칸을 밀고 나간다.'},
      {name:'뛰어들기',steps:['airheel','upper','horn:2'],gap:[2.3,2.1],text:'공중 돌려차기가 맞으면 어퍼컷으로 띄우고 두 뿔로 다시 받는다.'},
      {name:'마지막 칸',steps:['hook','upper','board'],text:'훅과 어퍼컷으로 띄운 상대를 필살기로 이어받아 판을 끝낸다.'},
    ],
    plan:[
      {text:'밀어내기는 막혀도 상대를 한 칸 뒤로 보낸다. 벽이 등에 닿을 때까지 되풀이한다.',me:['push'],want:'shut'},
      {text:'벽돌은 장풍을 막아 준다. 그 벽돌을 돌진으로 들이받아 상대에게 보낸다.',me:['brick:0',20,'charge:1'],foe:['beep:1'],want:'hit',who:1,gap:[2.8,3.1]},
      {text:'뛰어드는 상대는 뿔 올려치기로 떨어뜨린다.',me:['horn:1'],foe:['airkick'],want:'air'},
      {text:'막기만 하는 상대는 등 뒤에 벽돌을 세워 가두고 뿔에 걸어 넘긴다.',me:['brick:1','hoist:1'],want:'open',low:true},
    ],
    against:[
      {text:'센 돌진은 막으면 크게 빈다. 바로 앞에 멈춘 순간 어퍼컷을 넣는다.',me:['ward','upper'],foe:['charge:2'],want:'punish'},
      {text:'벽돌을 세우는 동안에는 움직이지 못한다. 벽돌을 뛰어넘어 때린다.',me:['airkick'],foe:['brick:1'],want:'hit',gap:[2.4,2.05,2.8]},
      {text:'전판 밀기는 첫 어깨만 막으면 끝난다.',me:['ward','high'],foe:['board'],want:'punish'},
    ],
  },
}

// He digs both hands into the floor and pulls the brick out of it from afar.
function heave(at){
  return {
    hip:[[at-10,-.02,.56,.03],[at-4,.02,.50,.0],[at+1,-.04,.80,0],[at+5,-.05,.82,0],[at+16,-.01,.77,0]],
    hipYaw:[[at-8,-.10],[at+5,-.06],[at+18,-.22]],
    body:[[at-10,.0,-.16,-.80],[at-4,.0,-.10,-1.02],[at+1,.0,-.06,-.10],[at+5,.0,-.05,.04],[at+16,.02,-.25,-.16]],
    head:[[at-10,0,-.08,-.20],[at-4,0,-.06,-.12],[at+2,0,-.05,.10],[at+16,0,-.18,.04]],
    leftHand:[[at-10,.24,-.52,-.04],[at-4,.30,-.52,.02],[at-1,.52,-.30,.02],[at+2,.48,.32,.02],[at+7,.44,.34,.0],[at+16,.38,-.10,.0]],
    rightHand:[[at-10,.20,-.54,.06],[at-4,.26,-.54,.0],[at-1,.50,-.32,.0],[at+2,.46,.30,.0],[at+7,.42,.32,.02],[at+16,.30,-.24,.12]],
    leftElbow:[[at-4,.10,-.30,-.46],[at+2,.34,-.10,-.42],[at+8,.32,-.10,-.42],[at+18,.09,-.32,-.39]],
    rightElbow:[[at-4,.06,-.30,.48],[at+2,.32,-.10,.44],[at+8,.30,-.10,.44],[at+18,-.06,-.35,.42]],
  }
}
// Down on his haunches, horns low, and up with everything he has. In the frame of
// the blow he stands on his toes with the head thrown back. `step` is how far he leans
// in over his feet before that.
function rip(at,step=0){
  const back=step/leg
  return {
    hip:[[at-3,-.10,.46,.02],[at-1,.04,.70,-.01],[at,.15,.93,-.03],[at+3,.16,.96,-.03],[at+10,.10,.92,0],[at+17,.02,.84,0],[at+22,-.02,.80,0],[at+25,-.05,.52,0],[at+32,-.03,.62,0]],
    hipYaw:[[at-3,-.20],[at,-.10],[at+9,-.10],[at+26,-.22]],
    body:[[at-3,.02,-.22,-1.02],[at-1,.02,-.24,-.40],[at,.02,-.26,.34],[at+4,.02,-.26,.42],[at+12,.02,-.26,.20],[at+22,.02,-.28,-.14],[at+25,.02,-.28,-.60],[at+33,.02,-.28,-.36]],
    head:[[at-3,0,-.12,-.70],[at-1,0,-.10,-.10],[at,0,-.08,.70],[at+4,0,-.08,.78],[at+12,0,-.10,.36],[at+25,0,-.15,-.12]],
    leftHand:[[at-3,-.04,-.44,-.24],[at,-.22,-.46,-.30],[at+4,-.30,-.40,-.34],[at+11,-.24,-.34,-.40],[at+20,.12,-.40,-.32],[at+25,.30,-.46,-.12]],
    rightHand:[[at-3,-.08,-.43,.26],[at,-.26,-.44,.32],[at+4,-.34,-.38,.36],[at+11,-.28,-.32,.42],[at+20,.08,-.40,.36],[at+25,.26,-.48,.18]],
    leftElbow:[[at-3,-.34,-.22,-.44],[at+4,-.38,-.12,-.42],[at+14,-.30,-.16,-.46],[at+25,.05,-.30,-.46]],
    rightElbow:[[at-3,-.36,-.20,.46],[at+4,-.40,-.10,.44],[at+14,-.32,-.14,.48],[at+25,-.02,-.30,.48]],
    leftFoot:[[1,.391,.095,-.332],[at,.391-back,.095,-.332],[at+4,.24,.20,-.27],[at+11,.12,.28,-.27],[at+19,.30,.22,-.31],[at+23,.391,.095,-.332]],
    rightFoot:[[1,-.384,.095,.341],[at,-.384-back,.095,.341],[at+4,-.32,.17,.29],[at+11,-.34,.25,.29],[at+19,-.36,.20,.32],[at+23,-.384,.095,.341]],
    leftToe:[[at-1,0,.49,0],[at,0,.42,-.40],[at+4,0,.28,-.80],[at+11,0,.25,-.85],[at+19,0,.42,-.45],[at+23,0,.49,0]],
    rightToe:[[at-1,0,-.99,0],[at,0,-.85,-.55],[at+4,0,-.68,-.85],[at+11,0,-.65,-.90],[at+19,0,-.9,-.5],[at+23,0,-.99,0]],
  }
}
// All of his weight on the hind leg, the other knee up, and down with it. `high`
// is how far the foot goes up.
function stamp(at,high){
  const up=Math.round(at*.55)
  return {
    hip:[[up,-.26,.78,.10],[at-3,-.24,.82,.08],[at,.12,.55,.0],[at+6,.13,.53,.0],[at+17,.04,.71,0]],
    hipYaw:[[up,-.30],[at-3,-.32],[at,-.12],[at+7,-.12],[at+18,-.23]],
    body:[[up,.02,-.34,.04],[at-3,.03,-.36,.16],[at,.0,-.20,-.46],[at+6,.0,-.20,-.50],[at+18,.02,-.28,-.20]],
    head:[[up,0,-.14,.06],[at-3,0,-.14,.10],[at,0,-.10,-.10],[at+7,0,-.10,-.08],[at+18,0,-.18,.03]],
    leftFoot:[[2,.391,.095,-.332],[up,.18,high*.86,-.22],[at-3,.24,high,-.20],[at,.47,.095,-.31],[at+12,.47,.095,-.31],[at+16,.43,.15,-.32],[at+20,.391,.095,-.332]],
    leftToe:[[2,0,.49,-.1],[up,0,.30,-.18],[at-3,0,.25,.16],[at,0,.40,0],[at+12,0,.40,0],[at+16,0,.45,-.2],[at+20,0,.49,0]],
    leftKnee:[[2,.45,-.28,-.48],[up,.56,.12,-.24],[at-3,.56,.18,-.22],[at,.54,-.20,-.30],[at+16,.45,-.28,-.48]],
    rightToe:[[up,0,-.99,0],[at-3,0,-.99,0],[at,0,-.90,-.42],[at+9,0,-.90,-.42],[at+19,0,-.99,0]],
    leftHand:[[up,.30,.10,-.34],[at-3,.30,.32,-.30],[at,.26,-.42,-.28],[at+6,.24,-.44,-.28],[at+18,.38,-.23,-.02]],
    rightHand:[[up,.06,.10,.44],[at-3,.04,.32,.40],[at,-.04,-.46,.38],[at+6,-.06,-.46,.38],[at+18,.24,-.38,.19]],
    leftElbow:[[up,.02,-.06,-.52],[at-3,.0,.06,-.52],[at,.0,-.18,-.52],[at+18,.08,-.32,-.40]],
    rightElbow:[[up,-.14,-.06,.52],[at-3,-.16,.06,.52],[at,-.26,-.18,.48],[at+18,-.08,-.34,.43]],
  }
}
// Horns under the ribs, up over the head and down behind. He takes hold until
// `hook`, has him overhead from `top` on, lets go at `off`, and at `slam` there is
// a body on the tile behind him. With `jolts` he bounces it on the horns before.
function heaveOver(hook,top,off,slam,jolts=[]){
  return {
    hip:[[1,.16,.58,-.02],[hook,.14,.56,-.02],[top,.04,.80,0],...jolts.flatMap(at=>[[at-4,.03,.88,0],[at,.03,.70,0]]),[off-6,.0,.84,0],[off,-.12,.74,0],[slam-2,-.13,.68,0],[slam+2,-.08,.66,0],[slam+3,.08,.66,0],[slam+9,.10,.64,0],[slam+18,.03,.74,0]],
    hipYaw:[[1,-.04],[slam+2,-.04],[slam+18,-.2]],
    body:[[1,0,-.04,-.96],[hook,0,-.04,-1.04],[top,0,-.03,-.12],...jolts.flatMap(at=>[[at-4,0,-.02,.02],[at,0,-.02,-.22]]),[off-6,0,-.02,.10],[off,0,0,.66],[slam-2,0,0,.80],[slam+2,0,0,.56],[slam+3,0,0,-.56],[slam+9,0,-.04,-.56],[slam+18,.02,-.24,-.24]],
    head:[[1,0,-.04,-.26],[hook,0,-.04,-.62],[top,0,-.03,.10],...jolts.flatMap(at=>[[at-4,0,-.03,.46],[at,0,-.03,.10]]),[off-6,0,0,.40],[off,0,0,.72],[slam+2,0,0,.80],[slam+3,0,0,-.40],[slam+10,0,-.05,-.18]],
    // The front foot is still out where he reached for him, and comes back under the load.
    leftFoot:[[1,.53,.095,-.34],[hook+1,.53,.095,-.34],[top-2,.46,.17,-.33],[top+1,.391,.095,-.332]],
    leftHand:[[1,.50,-.24,.10],[hook,.46,-.30,.06],[top,.22,.50,-.06],[off-6,.10,.56,-.08],[off,-.26,.46,-.10],[slam-2,-.40,.18,-.24],[slam+2,-.36,.02,-.30],[slam+3,.36,.02,-.30],[slam+9,.40,-.26,-.10],[slam+18,.38,-.22,.0]],
    rightHand:[[1,.50,-.26,-.08],[hook,.46,-.32,-.04],[top,.20,.50,.08],[off-6,.08,.56,.10],[off,-.28,.44,.12],[slam-2,-.42,.16,.26],[slam+2,-.38,.0,.32],[slam+3,.34,.0,.32],[slam+9,.36,-.30,.14],[slam+18,.26,-.36,.16]],
    leftElbow:[[1,.20,-.24,-.40],[top,.20,.06,-.46],[off,-.06,.16,-.48],[slam+2,-.16,-.06,-.50],[slam+3,.16,-.06,-.50],[slam+18,.09,-.32,-.39]],
    rightElbow:[[1,.18,-.24,.42],[top,.18,.06,.48],[off,-.08,.16,.50],[slam+2,-.18,-.06,.52],[slam+3,.14,-.06,.52],[slam+18,-.06,-.35,.42]],
  }
}
// Shoulder first, square by square, both plates for the last one. Then he lets the
// letters fall: left foot, right foot, everything he has.
function solving(){
  const row=(at,far,near)=>[[at-4,...far],[at,...near]],shoulder=beats.slice(0,-1),last=beats.at(-1),[one,two,three]=stamps
  const all=(far,near)=>shoulder.flatMap(at=>row(at,far,near))
  return stepping(pushed,{
    left:[...beats.map(at=>[at-5,at,.58,.13]),[one-8,one,.44,.40],[three-12,three-1,.50,.62],[three+26,three+36,.391,.10]],
    right:[...beats.map(at=>[at-1,at+6,-.44,.07]),[two-7,two,-.36,.40],[three+30,three+40,-.384,.10]],
  },{
    hip:[[1,.20,.60,-.06],...all([.08,.66,-.04],[.25,.59,-.06]),[last-4,.02,.68,-.02],[last,.24,.66,-.03],[last+4,.24,.66,-.03],[one-4,-.20,.80,.08],[one,.08,.60,0],[two-4,.12,.80,-.10],[two,-.02,.60,0],[three-5,-.24,.84,.09],[three-1,.14,.53,0],[three+16,.14,.55,0],[three+30,.02,.78,0]],
    hipYaw:[[1,-1.10],[shoulder.at(-1)+2,-1.10],[last,-.08],[one,-.14],[three+30,-.2]],
    body:[[1,-.42,-1.34,-.30],...all([-.32,-1.20,-.22],[-.46,-1.38,-.36]),[last-4,.0,-.20,-.10],[last,.0,-.05,-.48],[last+4,.0,-.05,-.48],[one-4,.02,-.34,.10],[one,.0,-.20,-.36],[two-4,-.02,-.10,.08],[two,.0,-.26,-.36],[three-5,.03,-.34,.18],[three-1,.0,-.20,-.52],[three+16,.0,-.20,-.50],[three+30,.0,-.42,.06],[165,.0,-.36,.02]],
    head:[[1,.02,-.24,-.16],[shoulder.at(-1)+2,.02,-.24,-.18],[last,0,-.05,-.05],[one-4,0,-.14,.10],[one,0,-.10,-.02],[three-5,0,-.14,.20],[three-1,0,-.10,-.10],[three+16,0,-.10,.0],[three+30,0,-.22,.14]],
    leftHand:[[1,.02,-.44,.20],[shoulder.at(-1)+1,.02,-.44,.20],[last-4,.22,-.12,.0],[last,.60,.03,.10],[last+4,.60,.02,.10],[one-4,.30,.20,-.32],[one,.26,-.40,-.30],[two-4,.30,.20,-.32],[two,.26,-.40,-.30],[three-5,.24,.44,-.24],[three-1,.30,-.42,-.24],[three+16,.28,-.44,-.24],[three+30,.05,-.42,-.08]],
    rightHand:[[1,-.16,-.36,.24],[shoulder.at(-1)+1,-.16,-.36,.24],[last-4,.20,-.14,.02],[last,.60,.01,-.10],[last+4,.60,.0,-.10],[one-4,.04,.22,.42],[one,-.04,-.44,.38],[two-4,.04,.22,.42],[two,-.04,-.44,.38],[three-5,.08,.46,.30],[three-1,.06,-.46,.34],[three+16,.04,-.46,.34],[three+30,-.02,-.44,.10]],
    leftElbow:[[1,.32,-.42,-.10],[shoulder.at(-1)+1,.32,-.42,-.10],[last,.26,-.20,-.44],[one,.0,-.14,-.52],[three-5,.02,.10,-.52],[three-1,.02,-.18,-.52],[three+30,-.22,-.24,-.50]],
    rightElbow:[[1,-.46,-.14,.26],[shoulder.at(-1)+1,-.46,-.14,.26],[last,.24,-.20,.46],[one,-.24,-.14,.50],[three-5,-.14,.10,.54],[three-1,-.22,-.18,.50],[three+30,-.28,-.24,.50]],
    leftKnee:[[last+4,.45,-.28,-.48],[one-4,.56,.10,-.26],[one,.52,-.22,-.34],[three-5,.56,.18,-.22],[three-1,.54,-.20,-.30],[three+30,.45,-.28,-.48]],
    rightKnee:[[one,.125,-.3,.61],[two-4,.52,.06,.34],[two,.20,-.3,.58],[three+30,.125,-.3,.61]],
  })
}
