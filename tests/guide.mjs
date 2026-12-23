// The guide may not lie. Every row has to work on the stage, every combo has
// to connect on every body, and every hand-written sentence is listed below
// with the experiment that proves it. A sentence without a proof fails.
import test from 'node:test'
import assert from 'node:assert/strict'
import {bits,stepMatch,wall} from '../src/combat.js'
import {commands} from '../src/controls.js'
import {clips,strikes,skills,traits,grab,dash,justWindow,scaling} from '../src/arsenal.js'
import {roster} from '../src/roster.js'
import {guide,guardNote,glossary,levels,notes,traitText} from '../src/guide.js'
import {techniques} from '../src/techniques.js'
import {drill,plan,scene,perform,rehearse,range,startup,pace,partner,stepsOf,keysOf,calm,start} from '../src/demo.js'

const all=roster.map(f=>f.id),bodies=[1,4,7,9,12]
const works=(id,row,foe)=>plan(id,row,foe).works
const everyone=(id,row,list=all)=>list.every(foe=>works(id,row,foe))
const nobody=(id,row,list=bodies)=>list.every(foe=>!works(id,row,foe))
const most=measure=>id=>all.every(other=>other===id||measure(id)>measure(other))
const least=measure=>most(id=>-measure(id))
const rank=(id,measure)=>1+all.filter(other=>measure(other)>measure(id)).length
const reach=step=>id=>range(id,step)
// The mean over everybody he may meet. Whoever stands lower is reached earlier.
const farthest=step=>id=>keep('farthest '+id+step,()=>all.reduce((sum,foe)=>{
  let near=.8,far=4
  while(far-near>.02){
    const gap=(near+far)/2
    if(rehearse({me:{id,steps:[step],at:9},foe:{id:foe},gap}).hits.length)near=gap
    else far=gap
  }
  return sum+near
},0)/all.length)
const trait=key=>id=>traits[id][key]
const damage=row=>id=>plan(id,row,partner(id)).seen.damage
const seen=(id,row,foe)=>plan(id,row,foe).seen
// Slide of whoever is hit, or guards, by one blow from close by.
function slide(id,step,hold=[],foe=partner(id)){
  const show=perform({me:{id,steps:[step]},foe:{id:foe,hold},gap:.9}),[,b]=show.state.fighters
  let from,to
  while(!show.over){
    show.step()
    if(from===undefined&&show.state.fx.some(e=>e.type==='hit'||e.type==='block'))from=b.x
    to=b.x
  }
  return to-from
}
// The guide has three words for distances. Whoever is chest to chest stands
// closer than a metre, near is within the reach of a jab.
const touching=.9, close=id=>range(id,'jab'), metres=(from,to,step=.1)=>Array.from({length:Math.round((to-from)/step)+1},(_,i)=>+(from+i*step).toFixed(2))
const tries=(id,row,foe,gap,verdict='every')=>{const {plays,worked}=scene(id,row,foe,[gap]);return plays[verdict](play=>worked(rehearse(play)))}
// Wherever an attack meets the guard the answer has to land, on everybody and
// up to `far`. What arrives with its last ten centimetres pushes the guard out
// of everybody's reach, so nobody promises an answer to that.
const guarded=(id,{way,attack},foe)=>{
  let far=.8
  while(rehearse(scene(id,{way,attack},foe,[far]).plays[0]).guarded.length)far+=.1
  return metres(.8,far-.2)
}
const always=(id,row,far=9,list=all)=>list.every(foe=>{
  const gaps=guarded(id,row,foe).filter(gap=>gap<=far)
  return gaps.length&&gaps.every(gap=>tries(id,row,foe,gap))
})
// A jump kick against the signature move of `id`, whoever it is and whenever he
// presses it within `late` ticks. That is time enough to see what is coming.
const leaps=(id,way,gaps,late,list=all)=>list.every(foe=>gaps.every(gap=>{
  const {plays,worked}=scene(id,{way},foe,[gap]),timely=plays.filter(({me,foe})=>me.at-foe.at<=late)
  return timely.length>late/2&&timely.every(play=>worked(rehearse(play)))
}))
// Some findings prove more than one sentence.
const found=new Map()
const keep=(key,find)=>{if(!found.has(key))found.set(key,find());return found.get(key)}
// Somebody jumps in from the start distance or a step further, kicks at once or
// on the way down, and meets an uppercut pressed at the top of the jump. Two
// moments in a row have to win nine times out of ten, on everybody. The tenth
// is a long leg that comes at once at one of the tallest. 키노피오 jumps so far
// that he passes overhead from the start distance, he starts further away.
const tops=(id,steps=['upper'],worked=({hits,taken})=>hits[0]?.aloft&&!taken.length)=>keep('tops '+id+steps,()=>{
  const wins=at=>{
    const jumps=all.flatMap(foe=>[start,2.45,2.6].filter(gap=>foe!==7||gap>start).flatMap(gap=>[8,28].map(rise=>
      ({me:{id,steps,at:20+at},foe:{id:foe,steps:['airkick'],at:20},gap,rise}))))
    return jumps.filter(play=>worked(rehearse(play))).length>=jumps.length*.9
  }
  return [[24,22],[22,20],[24,26],[26,28]].some(pair=>pair.every(wins))
})
// Whatever somebody may press on the ground.
const buttons={jab:bits.jab,cross:bits.cross,hook:bits.hook,front:bits.front,high:bits.high,throw:bits.guard|bits.jab,
  body:bits.down|bits.jab,upper:bits.down|bits.hook,lowkick:bits.down|bits.front,sweep:bits.down|bits.high}
// Somebody walks in, strikes as soon as he is near enough or just walks on, and
// runs into a front kick, or another `button`, pressed when he is `gap` away. The share of those who
// are hit before they hit, whatever they try.
const stopped=(id,gaps,foes=all,button=bits.front)=>keep('stopped '+id+gaps+foes+button,()=>{
  const tried=gaps.flatMap(gap=>foes.flatMap(foe=>['',...Object.keys(buttons)].map(swing=>{
    const s=drill(id,foe,3.2),[a,b]=s.fighters
    let kick=0,blow=0
    for(let i=1;i<150;i++){
      const apart=b.x-a.x
      if(apart<=gap)kick||=i
      if(swing&&apart<range(foe,swing)-.05)blow||=i
      stepMatch(s,[kick&&i<kick+4?button:0,blow?i<blow+4?buttons[swing]:0:bits.left])
      const hit=s.fx.find(e=>e.type==='hit'||e.type==='grab')
      if(hit)return !hit.attacker
    }
  })))
  return tried.filter(Boolean).length/tried.length
})
// The kick lands on the walker and `next` still reaches him.
const chained=(id,next,gaps)=>all.every(foe=>gaps.every(gap=>
  rehearse({me:{id,steps:['front',next],at:30},foe:{id:foe,hold:['right']},gap:gap+pace(foe)}).combo>1))
// A short step from the start distance, then the signature move of fighter 4.
const nudged=(foe,ticks)=>{
  const s=drill(4,foe,start)
  let tip=false
  for(let i=0;i<ticks+50;i++)tip||=stepMatch(s,[i<ticks?bits.right:i<ticks+4?bits.special:0,0]).fighters[0].tipped
  return tip
}
const lowest=(id,attacker,step)=>{
  const show=perform({me:{id:attacker,steps:[step]},foe:{id,hold:['guard']},gap:1.1})
  let hp=100
  while(!show.over)hp=Math.min(hp,show.step().fighters[1].hp)
  return hp
}
const unhurt=id=>lowest(id,12,'special')===100&&lowest(1,12,'special')<100
// Somebody guards the signature move from far away and tries every strike, on
// the spot and out of a dash.
const helpless=(id,step,gap)=>bodies.every(foe=>[['jab'],['cross'],['hook'],['front'],['lowkick'],['dash','jab'],['dash','front']].every(answer=>
  !rehearse({me:{id:foe,steps:['guard',...answer],at:20},foe:{id,steps:[step],at:26,after:['guard']},gap}).hits.length))
// The answer to a signature move that goes on with a follow-up.
const met=(id,steps,answer,foe)=>[.5,.7].some(share=>{
  const {hits,taken}=rehearse({me:{id:foe,steps:['guard',answer],at:20},foe:{id,steps,at:26,after:['guard']},gap:Math.max(.8,range(id,steps[0])*share),rise:28})
  return hits.length>0&&!taken.length
})
// 통통 스텝 is guarded, hops again and kicks somebody who presses `answer` at once.
const hopped=(answer,foe,gap)=>{
  const {hits,taken}=rehearse({me:{id:7,steps:['special','jump','airkick'],at:26},foe:{id:foe,steps:['guard',answer],at:20},gap,rise:28})
  return hits.length===1&&!taken.length
}
// Pressing a button against the delayed last kick of fighter 3, early or late.
const against=(answer,foe,gap=.8)=>[74,76,78,80,82,84,86,88].map(at=>
  rehearse({me:{id:3,steps:['special+'],at:36},foe:{id:foe,hold:['guard'],steps:[answer],at,after:['guard']},gap}))
// A jab is guarded, its owner steps back as soon as the arm is in again. The
// blow that the other one presses at once or a moment later finds nobody there.
// A throw may: the two whose guard lets go first just about get hold of him.
const slips=id=>all.every(foe=>Object.entries(buttons).every(([move,answer])=>move==='throw'||[.6,.9,1.2].every(gap=>[0,2].every(late=>{
  const s=drill(id,foe,gap),[a,b]=s.fighters,back=[1,1,1,0,0,1,1,1]
  let blocked=false,taps=0,free=0
  for(let i=0;i<70;i++){
    blocked||=s.fx.some(e=>e.type==='block')
    const away=taps||blocked&&a.frame>=clips.jab.frames-7?back[taps++]*bits.left:0
    if(blocked&&b.stun<2&&!s.stop)free++
    stepMatch(s,[i>11?away:i>7?bits.jab:0,free>late?free<late+5?answer:0:bits.guard])
    if(s.fx.some(e=>e.attacker&&(e.type==='hit'||e.type==='grab')))return false
  }
  return blocked
}))))

const proofs={
  // 피시키드
  '모든 능력이 가운데라 처음 고르기 좋다.':()=>Object.keys(traits[0]).every(key=>traits[1][key]===traits[0][key]),
  // Any slow blow that ends short of the reader, up to the reach of the move, answered at once or a moment later.
  '잽으로 거리를 재다가, 상대가 크게 헛치는 순간 부팅 러시로 파고든다.':()=>['upper','sweep','high'].every(step=>all.every(foe=>metres(.8,range(1,'special')-.1).filter(gap=>gap>range(foe,step)).every(gap=>[0,4].every(late=>{
    const {missed,taken,hits}=rehearse({me:{id:1,steps:['special'],at:20+clips[step].active[1]+late},foe:{id:foe,steps:[step],at:20,after:['guard']},gap})
    return taken.length||missed&&hits[0]?.punish})))),
  '상대의 하이킥을 앉아서 흘린 순간 누른다.':()=>all.every(foe=>metres(.8,range(1,'special')-.1).every(gap=>tries(1,guide(1).skill.show.use.row,foe,gap))),
  '막혔다면 앞차기를 이어서 밀어낸다.':()=>everyone(1,{steps:['special','front']},bodies)&&slide(1,'front',['guard'])>.1,
  '두 번째 주먹을 막아도 앞차기가 더 나올 수 있다.':()=>everyone(1,{steps:['special','front']}),
  // The guard is held for half a second after that fist, and a little longer does no harm.
  '앞차기가 나오는지 보고, 나오지 않으면 바로 스트레이트로 되받는다.':()=>[0,4,8].every(wait=>always(1,{way:'stand',answer:'cross',wait})),
  '뛰면 공중에서 맞으니 땅에서 막는다.':()=>nobody(1,{way:'jump'})&&everyone(1,{way:'stand'}),
  '주먹이 닿으면 앞차기로 잇는다.':()=>everyone(1,['special','front'],bodies)&&everyone(1,{steps:['special','front']},bodies),
  '막힌 뒤에 생기는 큰 빈틈을 메운다.':()=>bodies.every(foe=>met(1,['special'],'front',foe)&&!met(1,['special','front'],'front',foe)),
  '같은 버튼만 세 번 누르면 된다.':()=>stepsOf(1,'string').join()==='jab,jab,jab'&&seen(1,'string').hits.length===3,
  '뒤에 전용기를 이으면 첫 콤보가 완성된다.':()=>guide(1).combos[0].id==='jab jab jab special',
  '걸어 들어오는 상대에게는 이것이 답이다.':()=>stopped(1,[1.9,2,2.1])>.9,
  '시작 거리 안으로 들어서는 순간 누르고, 맞으면 부팅 러시로 잇는다.':()=>stopped(1,[start-.1])>.8&&chained(1,'special',[1.8,1.9,2]),
  '시작 거리쯤에서 뛰어드는 상대에게는 이것이 답이다.':()=>tops(1)&&['jab','cross','hook','front','high','lowkick','sweep'].every(step=>bodies.every(foe=>[14,18,22,26,30,34].every(at=>
    rehearse({me:{id:1,steps:[step],at:20+at},foe:{id:foe,steps:['airkick'],at:20},gap:start,rise:8}).taken.length))),
  '가장 높이 떴을 때 누르면 맞지 않고 떨어뜨린다.':()=>tops(1),
  '가까이에서 하이킥을 막으면 상대가 발을 거두기 전에 스트레이트가 들어간다.':()=>always(1,{way:'stand',attack:'high',answer:'cross'},close(1)),
  // 하늘소
  '걸음이 가장 느린 대신 튼튼하고, 때릴 때마다 상대를 누구보다 멀리 밀어낸다.':()=>least(pace)(2)&&traits[2].tough<.95&&most(trait('reel'))(2),
  '한 걸음씩 구석으로 몰아넣고 훅과 잡기를 섞는다.':'advice',
  '상대가 주먹을 뻗는 순간 들이받는다.':()=>everyone(2,'armor',bodies),
  '어깨 갑옷이 한 방을 받아 내지만, 상대의 전용기는 버티지 못한다.':()=>works(2,'armor')&&
    [0,2,4,6].every(late=>{const r=rehearse({me:{id:2,steps:['special'],at:20+late},foe:{id:3,steps:['special'],at:20},gap:1});return r.taken.length===3&&!r.hits.length}),
  '때려도 멈추지 않으니 맞서지 말고 막는다.':()=>everyone(2,'armor',bodies)&&everyone(2,{way:'stand'}),
  '막고 나면 느린 하이킥까지 들어간다.':()=>always(2,{way:'stand',answer:'high'})&&Object.keys(strikes).every(id=>clips[id].active[0]<=clips.high.active[0]),
  '열두 명 가운데 상대를 가장 멀리 밀어내는 앞차기다.':()=>most(id=>slide(id,'front',[],id===5?6:5))(2),
  '구석으로 몰 때 쓴다.':'advice',
  '잡는 거리가 Mahoraga 다음으로 길다.':()=>rank(2,reach('throw'))===2&&rank(11,reach('throw'))===1&&roster[10].name==='Mahoraga',
  '구석에서 막기만 하는 상대를 잡는다.':()=>everyone(2,'throw',bodies),
  '막아도 체력이 깎이지 않고, 여러 번 막아도 거의 제자리에서 버틴다.':()=>unhurt(2)&&slide(1,'front',['guard'],2)<slide(1,'front',['guard'],3)*.6,
  // 다럼쥐
  '걸음이 빠르고, 짧은 공격을 누구보다 여러 번 잇는다.':()=>rank(3,pace)<=3&&most(id=>Math.max(...guide(id).combos.map(c=>c.hits)))(3),
  '박자를 바꿔 상대의 가드를 흔든다.':()=>works(3,'late'),
  '열두 전용기 가운데 가장 빨리 나간다.':()=>least(id=>startup(id,'special'))(3),
  '붙어서 하이킥을 막은 직후처럼 짧은 틈에도 들어간다.':()=>always(3,{way:'stand',attack:'high',answer:'special'},touching),
  '발차기까지 세 번을 모두 막고, 대시로 다시 붙어 잡는다.':()=>always(3,{way:'stand',answer:['dash','throw']})&&seen(3,{way:'stand',answer:['dash','throw']}).guarded.length===3,
  '마지막 발차기는 늦게 나올 수도 있으니 끝까지 가드를 풀지 않는다.':()=>works(3,'late')&&all.every(foe=>[.8,1,1.2,1.4].every(gap=>{
    const {guarded,taken,hits}=rehearse({me:{id:foe,steps:['guard','dash','throw'],at:20},foe:{id:3,steps:['special+'],at:26,after:['guard']},gap});return guarded.length&&!taken.length&&hits[0]?.move==='toss'})),
  '버튼을 떼지 않고 계속 누른다.':()=>keysOf('special+')[0].includes('hold')&&stepsOf(3,'late')[0]==='special+',
  '가까이에서 가드를 풀고 발차기로 반격하려는 상대가 맞는다.':()=>['front','high'].every(kick=>bodies.every(foe=>[.8,.95,1.1].every(gap=>{
    const tried=against(kick,foe,gap);return tried.every(r=>!r.taken.length)&&tried.some(r=>r.hits.length)}))),
  '서서 막는 상대의 다리를 친다.':()=>strikes.lowkick.level==='low'&&works(3,'lowkick'),
  '앙코르로 이으면 순식간에 네 번을 맞힌다.':()=>everyone(3,['lowkick','special'],bodies)&&seen(3,['lowkick','special']).hits.length===4,
  '두 번만 치고 앙코르로 바꿔도 이어진다.':()=>everyone(3,['jab','jab','special'],bodies),
  '끝까지 칠지 바꿀지 그때그때 고른다.':'advice',
  '가까이에서 어퍼컷을 막으면 앙코르가 세 번 모두 들어간다.':()=>always(3,{way:'stand',attack:'upper',answer:'special'},close(3))&&all.every(foe=>seen(3,{way:'stand',attack:'upper',answer:'special'},foe).hits.length===3),
  // 레리어리
  '발차기가 길지만 맷집이 약하다.':()=>['lowkick','sweep'].every(step=>most(reach(step))(4))&&rank(4,reach('front'))<=4&&traits[4].tough>1.05,
  '상대가 걸어 들어오면 앞차기를 먼저 내밀고, 맞으면 홍옥의 쐐기로 잇는다.':()=>stopped(4,[1.9,2.1,start])>.9&&chained(4,'special',[1.8,2,2.2]),
  '시작 거리에서 살짝 다가가, 발끝이 겨우 닿을 때 찌른다.':()=>works(4,'tip')&&all.every(foe=>[7,10,13].every(ticks=>nudged(foe,ticks))),
  '발끝에 맞은 상대는 떠오르고, 바로 하이킥을 이으면 한 번 더 맞는다.':()=>everyone(4,['special','high'],all.filter(id=>id!==4)),
  '상대도 레리어리면 하이킥이 빗나간다.':()=>nobody(4,['special','high'],[4])&&roster[3].name==='레리어리',
  '한 걸음 안으로 들어가면 발끝에 맞지 않아 추가타가 없다.':()=>[.5,.6].every(share=>{const r=rehearse({me:{id:4,steps:['special','high'],at:9},foe:{id:1},gap:range(4,'special')*share});return !r.tipped&&r.hits.length===1}),
  '가까이에서 막고 앞차기로 되받는다.':()=>all.every(foe=>always(4,{way:'stand',answer:'front'},close(foe),[foe])),
  '너무 가까우면 상대가 덜 아프고 하이킥도 이어지지 않는다.':()=>damage('special')(4)<damage('tip')(4),
  '한 걸음 물러나서 쓴다.':'advice',
  '열두 명 가운데 가장 멀리 닿는 로우킥이다.':()=>most(reach('lowkick'))(4),
  '서서 막는 상대를 멀리서 때린다.':()=>works(4,'lowkick')&&strikes.lowkick.level==='low',
  '발끝에 맞아 떠오른 상대에게 잇는다.':()=>works(4,['special','high']),
  '앉으면 빗나가니, 먼저 쓸 때는 로우킥을 보여 준 뒤에 쓴다.':()=>works(1,'duck',4),
  '가까이에서 다리 걸기를 앉아서 막으면 긴 로우킥으로 되받는다.':()=>always(4,{way:'crouch',attack:'sweep',answer:'lowkick'},close(4)),
  // Ospaggi
  '맷집이 약해서 오래 맞서면 손해다.':()=>traits[5].tough>1.05,
  '빠른 대시로 들어가 때리고, 백스텝으로 빠져나온다.':()=>rank(5,trait('dash'))<=2&&rank(5,trait('safe'))===1,
  '상대가 스트레이트나 훅을 뻗을 때 쓴다.':()=>['cross','hook'].every(step=>[0,2].every(late=>all.every(foe=>swayed(step,foe,1,late)))),
  '잽은 빨라서 보고 흘릴 수 없다.':()=>all.every(foe=>[.8,1].every(gap=>!swayed('jab',foe,gap,4))),
  '몸을 뒤로 빼서 흘리고, 그대로 파고들어 훅을 꽂는다.':()=>everyone(5,'evade',bodies),
  '뒤로 빠지는 것을 보고 손을 뻗으면 맞는다.':()=>everyone(5,'evade',bodies)&&seen(5,'evade').missed,
  '제자리에서 막고 앞차기로 되받는다.':()=>always(5,{way:'stand',answer:'front'}),
  '맞지 않는 시간이 가장 긴 백스텝이다.':()=>most(trait('safe'))(5)&&dash.safe>0,
  '잽이 막혀도 바로 물러나면 상대의 기본기가 닿지 않는다.':()=>slips(5)&&all.every(id=>id===5||!slips(id)),
  '떠오른 상대에게 사뿐 한 걸음이 이어진다.':()=>everyone(5,['upper','special'],bodies),
  '붙어서 하이킥을 막은 직후나 상대가 뛰어들 때 쓴다.':()=>always(5,{way:'stand',attack:'high',answer:'upper'},touching)&&tops(5),
  '가드가 빨리 풀리니, 붙어서 앞차기를 막으면 스트레이트까지 들어간다.':()=>always(5,{way:'stand',attack:'front',answer:'cross'},touching)&&!works(1,{way:'stand',attack:'front',answer:'cross'}),
  // pgone
  '걸음은 느리지만 하이킥이 가장 멀리 닿는다.':()=>pace(6)<pace(1)*.95&&most(farthest('high'))(6),
  '쫓아가지 말고, 상대가 들어올 자리에 먼저 공격을 내민다.':'advice',
  // Whoever walks in is this far away when the button goes down, and strikes as soon as he can.
  '시작 거리보다 멀리서 상대가 걸어 들어오면, 시작 거리에 닿을 때쯤 누른다.':()=>[start,2.5,2.7,2.9].every(gap=>stopped(6,[gap],all,bits.special)>.88),
  '준비가 가장 길어서, 붙은 상대에게 쓰면 잽에 끊긴다.':()=>most(id=>startup(id,'special'))(6)&&everyone(6,{beat:'jab'},bodies),
  '빛이 모이면 상대 쪽으로 뛰면서 앞차기를 함께 누른다.':()=>stepsOf(6,guide(6).skill.show.counter.row).flatMap(keysOf).join()==='up,right,front',
  '충격파를 넘어 그대로 찬다.':()=>leaps(6,'vault',[.8,1.1,1.4,1.8],14),
  '붙어 있다면 잽으로 끊는다.':()=>everyone(6,{beat:'jab'}),
  '열두 명 가운데 가장 멀리 닿는 하이킥이다.':()=>most(farthest('high'))(6),
  // Only the high kick of another pgone comes as early.
  '상대의 거의 모든 기본기보다 먼저 닿는다.':()=>stopped(6,[1.9,2,2.1])>.95,
  '앞차기가 맞으면 이것으로 잇는다.':()=>everyone(6,['front','high'])&&chained(6,'high',[1.8,1.9]),
  '떠오른 상대에게 금잔의 울림이 이어진다.':()=>everyone(6,['upper','special']),
  '붙은 상대를 떼어 내고, 뛰어드는 상대를 떨어뜨린다.':()=>far(6,['upper','special'])>1.8&&tops(6),
  '막아도 체력이 깎이지 않고 덜 밀려서, 가까이에서 하이킥을 막으면 바로 스트레이트가 닿는다.':()=>unhurt(6)&&traits[6].brace<1&&always(6,{way:'stand',attack:'high',answer:'cross'},close(6)),
  // 키노피오
  '팔다리가 가장 짧은 대신 가장 빨리 걷고 가장 멀리 뛴다.':()=>['jab','cross','front','high','lowkick','sweep'].every(step=>least(reach(step))(7))&&most(pace)(7)&&most(trait('leap'))(7),
  '뛰어들어 짧게 때리고, 되맞기 전에 빠진다.':'advice',
  '앉아서 막는 상대의 머리 위로 발을 내리꽂는다.':()=>everyone(7,'special')&&nobody(7,{way:'crouch'}),
  '막혔다면 착지할 때 ↑를 눌러 바로 다시 뛴다.':()=>everyone(7,{steps:['special','jump']},bodies),
  '앉으면 맞으니 서서 막는다.':()=>nobody(7,{way:'crouch'})&&everyone(7,{way:'stand'}),
  // The second jump may carry a kick or not. A quick answer to it is struck.
  // Only the short arms of another 키노피오 do not get there from the very end of its reach.
  '다시 뛰어오르면 바로 되받지 말고, 가장 높이 떴을 때 어퍼컷으로 떨어뜨린다.':()=>[['jump'],['jump','airkick']].every(next=>{
    const row={way:'stand',answer:'upper',wait:20,next};return always(7,row,9,all.filter(foe=>foe!==7))&&always(7,row,1.7,[7])})&&
    bodies.every(foe=>[.8,1.2,1.6].every(gap=>hopped('upper',foe,gap))),
  '막힌 뒤 착지할 때 ↑를 누르고, 내려오면서 앞차기를 누른다.':()=>stepsOf(7,'again').flatMap(keysOf).join()==='special,up,front',
  '바로 발차기나 잡기로 되받으려던 상대가 맞는다.':()=>['front','high','lowkick','sweep','throw'].every(answer=>all.every(foe=>[.8,1.2,1.6].every(gap=>hopped(answer,foe,gap)))),
  '짧은 팔다리 대신 이것으로 멀리서 들어간다.':()=>bodies.every(foe=>[start,2.5,2.7].every(gap=>rehearse({me:{id:7,steps:['airkick'],at:9},foe:{id:foe},gap,rise:28}).hits.length===1)),
  '내려오면서 맞히면 땅에서 콤보로 잇는다.':()=>works(7,['airkick','cross','front']),
  '남들보다 멀리 나가는 대시다.':()=>rank(7,trait('dash'))<=2,
  '짧은 팔을 대시로 메운다.':'advice',
  '팔이 짧아 되받기 어렵지만, 어퍼컷을 막았을 때는 앞차기가 확실히 들어간다.':()=>always(7,{way:'stand',attack:'upper',answer:'front'})&&least(reach('jab'))(7),
  // 전기가오리
  '열두 명 가운데 혼자 아주 멀리서 때릴 수 있다.':()=>all.every(id=>['front','high','special'].every(step=>id===8&&step==='special'||range(id,step)*1.5<range(8,'special+'))),
  '멀면 길게 눌러 전기를 쏘고, 붙으면 짧게 눌러 손바닥으로 밀어낸다.':()=>works(8,'special')&&works(8,'quick'),
  '상대가 걸어 들어오면 길게 눌러 전기로 맞힌다.':()=>everyone(8,'approach',bodies),
  '이미 붙었다면 버튼을 바로 놓아 더 빠른 손바닥을 낸다.':()=>startup(8,'special')<startup(8,'special+'),
  '전기가 모이면 뛰어넘는다.':()=>all.every(foe=>[1,2,3,3.5].every(gap=>tries(8,{way:'jump'},foe,gap,'some'))),
  '뛰면서 앞차기를 함께 누르면 3m 떨어진 곳에서도 그대로 찬다.':()=>leaps(8,'vault',[1.9,start,2.7,3],16),
  '더 멀면 되받을 수 없으니 막으면서 다가간다.':()=>[3.6,3.8].every(gap=>helpless(8,'special+',gap)&&
    all.every(foe=>scene(8,{way:'vault'},foe,[gap]).plays.every(play=>!rehearse(play).hits.length)))&&everyone(8,{way:'stand'}),
  '버튼을 바로 놓으면 손바닥이 나간다.':()=>stepsOf(8,'quick')[0]==='special'&&works(8,'quick'),
  '전기보다 빨리 닿고 콤보의 마무리로도 이어진다.':()=>startup(8,'special')<startup(8,'special+')&&everyone(8,['cross','hook','special'],bodies),
  '앉은 상대도 맞고, 맞으면 짧게 눌러 내는 손바닥으로 이어진다.':()=>hitsDucking(8,'hook')&&everyone(8,['hook','special'],bodies),
  // The held button brings the electricity, which comes later than the palm.
  '상대를 띄운 다음 전기를 길게 모아도 늦지 않다.':()=>everyone(8,['upper','special+'])&&
    seen(8,['upper','special+']).hits[1].tick>seen(8,['upper','special']).hits[1].tick+5,
  '붙은 상대도 뛰어든 상대도 멀리 날려 보낸다.':()=>far(8,['upper','special+'])>1.8&&tops(8,['upper','special+'],({combo})=>combo===2),
  '막아도 체력이 깎이지 않으니, 전기를 쏠 거리가 날 때까지 서두르지 않고 버틴다.':()=>unhurt(8),
  // 최강맥둥이
  '다리 걸기가 가장 아프다.':()=>most(damage('sweep'))(9),
  '낮은 공격으로 상대를 앉게 만든 다음, 앉아서 막는 상대를 잡는다.':()=>crouchThrow(9),
  '가까이에서 상대가 하이킥이나 잽을 내면, 그 밑으로 파고들어 다리를 걸어 넘어뜨린다.':()=>everyone(9,'under',bodies)&&bodies.every(foe=>[24,26,28,30,32].some(at=>{const r=rehearse({me:{id:9,steps:['special'],at},foe:{id:foe,steps:['jab'],at:30},gap:1.1});return r.missed&&!r.taken.length&&r.hits.length===1})),
  '상대가 앉기 시작하면 잡기로 바꾼다.':()=>everyone(9,guide(9).skill.forms[0].row,bodies),
  '서서 막으면 다리를 맞고, 앉아서 막으면 잡힐 수 있다.':()=>nobody(9,{way:'stand'})&&everyone(9,guide(9).skill.forms[0].row),
  '제자리에서 뛰면서 앞차기를 함께 누르면 둘 다 피하고 찬다.':()=>leaps(9,'spring',[.8,1.1,1.4],16)&&
    all.every(foe=>[.8,1].every(gap=>[0,4,8].every(late=>{const r=rehearse({me:{id:foe,steps:['spring'],at:20+late},foe:{id:9,steps:['special','throw'],at:20},gap});return r.hits.length===1&&!r.taken.length}))),
  '몸을 낮춘 사이에 잡기를 누른다.':()=>stepsOf(9,guide(9).skill.forms[0].row).join()==='special,throw',
  '앉아서 막던 상대가 그대로 잡힌다.':()=>everyone(9,guide(9).skill.forms[0].row,bodies),
  '열두 명 가운데 가장 아픈 다리 걸기다.':()=>most(damage('sweep'))(9),
  '서서 막는 상대를 넘어뜨린다.':()=>works(9,'sweep')&&!!strikes.sweep.fell&&strikes.sweep.level==='low',
  '다리를 지키려고 앉은 상대에게 쓴다.':'advice',
  '앉아서 막아도 잡힌다.':()=>crouchThrow(9),
  '막아도 체력이 깎이지 않고, 가까이에서 다리 걸기를 앉아서 막으면 앞차기가 들어간다.':()=>unhurt(9)&&always(9,{way:'crouch',attack:'sweep',answer:'front'},close(9)),
  // 다윈의불독
  '막은 뒤에 남들보다 빨리 움직이고, 전용기로 상대의 공격을 쳐낸다.':()=>rank(10,trait('quick'))===1&&everyone(10,'parry',bodies),
  '먼저 들어가기보다 상대의 공격을 기다렸다가 되갚는다.':'advice',
  '맞기 직전에 누르면 공격을 쳐내고 훨씬 아픈 주먹으로 되갚는다.':()=>everyone(10,'parry',bodies)&&damage('parry')(10)>1.5*damage('special')(10),
  '멀리서 긴 발차기를 쳐내면 주먹이 닿지 않는다.':()=>{
    const long=all.filter(foe=>range(foe,'front')>1.82),tried=long.flatMap(foe=>Array.from({length:25},(_,late)=>rehearse({me:{id:10,steps:['special'],at:22+late},foe:{id:foe,steps:['front'],at:34},gap:1.8})))
    const caught=tried.filter(r=>r.events.some(e=>e.type==='parry'));return long.length>2&&caught.length>=long.length&&caught.every(r=>!r.hits.length)},
  '읽기 어려우면 가드로 막고 잽부터 낸다.':()=>always(10,{way:'stand',attack:'hook',answer:'jab'}),
  '로우킥과 잡기는 쳐내지 못한다.':()=>everyone(10,{beat:'lowkick'},bodies)&&everyone(10,{beat:'throw'},bodies),
  '막았다면 하이킥까지 들어간다.':()=>always(10,{way:'stand',answer:'high'}),
  '그냥 맞히면 훨씬 덜 아프다.':()=>damage('parry')(10)>1.5*damage('special')(10),
  '상대가 손을 뻗을 때까지 기다린다.':'advice',
  '붙어서 하이킥을 막으면 바로 들어간다.':()=>always(10,{way:'stand',attack:'high',answer:'hook'},touching)&&!works(1,{way:'stand',attack:'high',answer:'hook'}),
  '맞으면 어퍼컷을 지나 전용기까지 이어진다.':()=>everyone(10,['hook','upper','special'])&&
    all.every(foe=>rehearse({me:{id:10,steps:['guard','hook','upper','special'],at:20},foe:{id:foe,steps:['high'],at:26,after:['guard']},gap:touching}).combo===3),
  '주먹을 쓰는 캐릭터지만 앞차기가 아주 멀리 닿는다.':()=>rank(10,reach('front'))<=4,
  '저스트 가드로 인정되는 시간이 가장 길고, 훅을 막고도 잽이 먼저 나간다.':()=>most(trait('just'))(10)&&always(10,{way:'stand',attack:'hook',answer:'jab'})&&!works(1,{way:'stand',attack:'hook',answer:'jab'}),
  // Mahoraga
  '잡는 거리가 가장 길고, 던지기가 하이킥보다 아프다.':()=>most(reach('throw'))(11)&&damage('throw')(11)>damage('high')(11),
  '긴 팔로 상대를 막게 만든 뒤, 막고 있는 상대를 잡는다.':()=>rank(11,reach('jab'))===2&&everyone(11,'throw',bodies),
  '가만히 막고 있는 상대에게 쓴다.':()=>everyone(11,'special'),
  '가드를 무시하고 등 뒤로 넘기므로 구석에 몰렸을 때 자리를 바꾸기에도 좋다.':()=>everyone(11,'corner',bodies),
  '서서 막아도 앉아서 막아도 잡히고, 잡히면 풀 수 없다.':()=>nobody(11,{way:'stand'})&&nobody(11,{way:'crouch'})&&
    all.every(foe=>rehearse({me:{id:11,steps:['special'],at:9},foe:{id:foe,steps:['tech'],at:9},gap:.9}).hits.length===2),
  '상대가 두 팔을 뒤로 빼면 바로 제자리에서 뛰면서 앞차기를 함께 누른다.':()=>leaps(11,'spring',[.8,1,1.2],16),
  '벽을 등지고 있을 때 쓴다.':'advice',
  '넘긴 상대가 거꾸로 구석에 갇힌다.':()=>everyone(11,'corner',bodies)&&cornered(),
  '가장 멀리서 잡아 하이킥보다 아프게 던진다.':()=>most(reach('throw'))(11)&&damage('throw')(11)>damage('high')(11),
  '막기만 하는 상대에게 먼저 보여 줄 기술이다.':()=>works(11,'throw'),
  '두 번째로 긴 스트레이트다.':()=>rank(11,reach('cross'))===2,
  '붙어서 맞히면 훅을 지나 똬리 뒤집기까지 이어진다.':()=>everyone(11,['cross','hook','special']),
  '붙어서 훅을 막으면 긴 팔로 바로 상대를 잡을 수 있다.':()=>always(11,{way:'stand',attack:'hook',answer:'throw'},touching)&&rank(11,reach('throw'))===1,
  // 고인돌
  '주먹이 가장 멀리 닿고, 막아도 잘 밀리지 않는다.':()=>['jab','cross','hook'].every(step=>most(reach(step))(12))&&slide(1,'front',['guard'],12)<slide(1,'front',['guard'],3)*.6,
  '걸음이 느리니 쫓지 말고, 걸어 들어오면 앞차기로, 뛰어들면 어퍼컷으로 받아친다.':()=>pace(12)<pace(1)*.95&&stopped(12,[1.9,2,2.1])>.9&&tops(12),
  '앉아서 막는 상대의 머리 위로 내리찍는다.':()=>everyone(12,'special')&&nobody(12,{way:'crouch'}),
  '준비하는 동안 맞으면 끊기니 상대가 웅크렸을 때를 노린다.':()=>everyone(12,{beat:'jab'},bodies),
  '뛰어오르는 것이 보이면 일어나서 막는다.':()=>nobody(12,{way:'crouch'})&&everyone(12,{way:'stand'}),
  '그 뒤에는 앞차기가 들어간다.':()=>always(12,{way:'stand',answer:'front'}),
  '열두 명 가운데 가장 멀리 닿는 잽이다.':()=>most(reach('jab'))(12),
  '상대의 잽이 닿지 않는 거리에서 먼저 때린다.':()=>all.every(foe=>foe===12||[1.48,1.55,1.64].some(gap=>
    rehearse({me:{id:12,steps:['jab'],at:9},foe:{id:foe},gap}).hits.length===1&&!rehearse({me:{id:12},foe:{id:foe,steps:['jab'],at:9},gap}).taken.length)),
  '떠오른 상대에게 바위 쪼개기가 이어진다.':()=>everyone(12,['upper','special']),
  '뛰어든 상대에게도 어퍼컷과 전용기, 두 번만 눌러도 큰 피해를 준다.':()=>tops(12,['upper','special'],({combo})=>combo===2)&&damage(['upper','special'])(12)>1.5*damage('high')(12),
  '덜 밀리고 팔이 길어서, 남들은 닿지 않는 거리에서도 앞차기를 막고 잽을 넣는다.':()=>traits[12].brace<1&&always(12,{way:'stand',attack:'front',answer:'jab'},1.4)&&
    all.every(id=>id===12||all.some(foe=>guarded(id,{way:'stand',attack:'front'},foe).includes(1.4)&&!tries(id,{way:'stand',attack:'front',answer:'jab'},foe,1.4))),
  // What holds for all twelve
  '가장 빠른 타격이다.':()=>all.every(id=>['cross','hook','front','high','body','upper','lowkick','sweep'].every(step=>startup(id,'jab')<startup(id,step))),
  '상대의 공격을 끊을 때 쓴다.':'advice',
  '잽보다 멀리 닿는다.':()=>all.every(id=>range(id,'cross')>range(id,'jab')),
  '맞으면 훅이나 앞차기로 잇는다.':()=>all.every(id=>works(id,['cross','hook'])&&works(id,['cross','front'])),
  '짧지만 스트레이트보다 아프다.':()=>all.every(id=>range(id,'hook')<range(id,'cross')&&damage('hook')(id)>damage('cross')(id)),
  '맞으면 하이킥으로 잇는다.':()=>all.every(id=>works(id,['hook','high'])),
  '맞든 막히든 상대를 밀어내 거리를 벌린다.':()=>all.every(id=>slide(id,'front')>.1&&slide(id,'front',['guard'])>.05),
  // Those with long legs nearly always kick first. 키노피오 has a note of his own.
  '상대가 걸어서 시작 거리 안으로 들어서면 먼저 내민다.':()=>all.every(id=>id===7||stopped(id,[1.9,2,2.1],bodies)>.75)&&[6,10].every(id=>stopped(id,[1.9,2,2.1])>.9),
  '다리가 짧으니 상대가 시작 거리보다 한 걸음 더 들어왔을 때 내민다.':()=>stopped(7,[1.9],bodies)>.6&&stopped(7,[1.9],bodies)>stopped(7,[2.1],bodies)+.15,
  '맞으면 넘어진다.':()=>all.every(id=>floors(id,'high')),
  '앉은 상대에게는 빗나간다.':()=>all.every(id=>works(1,'duck',id)),
  '잽 버튼을 세 번 누르면 잽, 스트레이트, 훅이 이어진다.':()=>all.every(id=>seen(id,'string').hits.map(h=>h.move).join()==='jab,cross,hook'),
  '앉은 채로 내는 빠른 공격이다.':()=>all.every(id=>['upper','lowkick','sweep'].every(step=>startup(id,'body')<startup(id,step))),
  '앉은 상대도 맞는다.':()=>all.every(id=>hitsDucking(id,'body',[partner(id)])),
  '상대를 띄운다.':()=>all.every(id=>floors(id,'upper')),
  '뛰어드는 상대를 떨어뜨릴 때도 쓴다.':()=>all.every(id=>tops(id)),
  '막히면 빈틈이 크다.':()=>all.every(id=>works(1,{way:'stand',attack:'upper',answer:'cross'},id)&&works(1,{way:'crouch',attack:'sweep',answer:'front'},id)),
  '서서 막는 상대의 다리를 때린다.':()=>strikes.lowkick.level==='low'&&all.every(id=>works(id,'lowkick')),
  '앉아서 막는 상대를 때린다.':()=>all.every(id=>works(id,'airpunch'))&&strikes.airpunch.level==='over',
  '점프마다 한 번만 나간다.':()=>once(),
  '점프와 함께 눌러도 닿는다.':()=>all.every(id=>bodies.every(foe=>[1.4,start,2.6].every(gap=>rehearse({me:{id,steps:['vault'],at:9},foe:{id:foe},gap}).hits.length===1))),
  // A straight follows, or a low kick where the longest legs strike from too far away for it.
  '시작 거리쯤에서 뛰어들어 내려오면서 누르면 콤보로 잇는다.':()=>all.every(id=>bodies.every(foe=>[2.1,start,2.7].every(gap=>[26,34].every(rise=>['cross','lowkick'].some(next=>
    rehearse({me:{id,steps:['airkick',next],at:9},foe:{id:foe},gap,rise}).combo===2))))),
  '막고 있는 상대를 잡아 던진다.':()=>all.every(id=>works(id,'throw')),
  '뒤 방향을 누른 채 잡는다.':()=>keysOf('over').join()==='left,throw',
  '등 뒤로 던져 자리를 바꾼다.':()=>all.every(id=>seen(id,'over').swapped),
  '앞으로 빠르게 두 번 누른다.':()=>keysOf('dash').join()==='right,right',
  '시작 거리에서 한 번 나가면 잽이 닿는다.':()=>all.every(id=>all.every(foe=>dashed(id,foe))),
  '나가는 도중에도 공격할 수 있다.':()=>all.every(id=>{const r=rehearse({me:{id,steps:['dash','front'],at:9},foe:{id:partner(id)},gap:1.8});return r.moves.join().includes('dash,front')&&r.hits.length===1}),
  '뒤로 빠르게 두 번 누른다.':()=>keysOf('back').join()==='left,left',
  '처음 잠깐은 맞지 않는다.':()=>dash.safe>0&&all.every(id=>works(id,'back')),
  '붙어서 뛰면 상대를 넘어 등 뒤로 간다.':()=>all.every(id=>works(id,'across')),
  '구석에 몰렸을 때 빠져나오는 길이다.':()=>all.every(id=>bodies.every(foe=>[.8,1.1].every(gap=>rehearse({me:{id,steps:['across'],at:5},foe:{id:foe},gap,middle:gap/2-wall}).swapped))),
  '상단, 중단, 내리찍기를 막는다.':()=>['jab','hook','airkick'].every(step=>stops('stand',step)),
  // From this close the jump goes over the head, and the kick comes from behind.
  '상대가 등 뒤로 넘어와 때려도 막힌다.':()=>all.every(id=>bodies.every(foe=>[1,1.4,1.8].every(gap=>[8,28].every(rise=>overhead(id,foe,gap,rise))))),
  '하단은 막지 못한다.':()=>!stops('stand','sweep')&&!stops('stand','lowkick'),
  '중단과 하단을 막는다.':()=>['hook','sweep','lowkick'].every(step=>stops('crouch',step)),
  '내리찍기는 막지 못한다.':()=>!stops('crouch','airkick'),
  '맞기 직전에 가드를 누른다.':()=>all.every(id=>works(id,'just')),
  '덜 밀리고 훨씬 빨리 풀린다.':()=>just(),
  '상단 공격이 머리 위로 지나간다.':()=>all.every(id=>works(id,'duck')),
  '시작 거리쯤에서 뛰어드는 상대가 가장 높이 떴을 때 누른다.':()=>stepsOf(1,'antiair').join()==='upper'&&all.every(id=>[25,26,24].includes(plan(id,'antiair').me.at-plan(id,'antiair').foe.at)),
  '공중 공격을 맞지 않고 떨어뜨린다.':()=>all.every(id=>tops(id)),
  // Up to there the uppercut mostly finds nobody or comes too late, and a guard stops whatever comes down.
  '더 가까이에서 뛰면 서서 막는다.':()=>all.every(id=>all.every(foe=>[1.2,1.5,1.8,2,2.2].every(gap=>[8,28].every(rise=>overhead(id,foe,gap,rise)))))&&
    all.every(id=>{const tried=bodies.flatMap(foe=>[1.2,1.5,1.8].map(gap=>rehearse({me:{id,steps:['upper'],at:45},foe:{id:foe,steps:['airkick'],at:20},gap,rise:28})));return tried.filter(r=>r.hits.length&&!r.taken.length).length<tried.length/4}),
  '잡히자마자 잡기를 누르면 빠져나온다.':()=>all.every(id=>works(id,'tech')),
  '붙어서 시작한다.':()=>all.every(id=>guide(id).combos.filter(({row})=>!strikes[row[0]].air).every(c=>all.every(foe=>[.8,touching].every(gap=>rehearse({me:{id,steps:c.row,at:9},foe:{id:foe},gap}).combo===c.hits)))),
  '뛰어드는 콤보는 시작 거리쯤에서 뛰어 내려오면서 때린다.':()=>all.every(id=>guide(id).combos.filter(({row})=>strikes[row[0]].air).every(c=>
    bodies.every(foe=>[2,start,2.6].every(gap=>[28,32].every(rise=>rehearse({me:{id,steps:c.row,at:9},foe:{id:foe},gap,rise}).combo===c.hits))))),
  '공격이 닿는 순간 다음 버튼을 누른다.':()=>all.every(id=>flows(id,.9)&&guide(id).combos.every(c=>works(id,c.row))),
  '헛치면 이어지지 않는다.':()=>all.every(id=>!flows(id,3))
}

// Ospaggi presses `late` ticks after the button of a punch and strikes instead of being struck.
const swayed=(step,foe,gap,late)=>{const {hits,taken}=rehearse({me:{id:5,steps:['special'],at:20+late},foe:{id:foe,steps:[step],at:20},gap});return hits.length===1&&!taken.length}
// One dash from where a match begins, then a jab.
function dashed(id,foe){
  const s=drill(id,foe,start)
  for(let i=0;i<40;i++)stepMatch(s,[i<3||i>4&&i<8?bits.right:i>23&&i<28?bits.jab:0,0])
  return s.fx.some(e=>e.type==='hit')
}
const far=(id,steps)=>{const show=perform(plan(id,steps));while(!show.over)show.step();const [a,b]=show.state.fighters;return b.x-a.x}
const crouchThrow=id=>rehearse({me:{id,steps:['throw'],at:9},foe:{id:partner(id),hold:['down','guard']},gap:.9}).hits[0]?.move==='toss'
const hitsDucking=(id,step,list=all)=>list.every(foe=>rehearse({me:{id,steps:[step],at:20},foe:{id:foe,hold:['down']},gap:.85}).hits.length===1)
const cornered=()=>{const show=perform(plan(11,'corner'));while(!show.over)show.step();return Math.abs(show.state.fighters[1].x)>wall-.6}
function floors(id,step){
  const show=perform(plan(id,step))
  let down=false
  while(!show.over)if(show.step().fighters[1].move==='down')down=true
  return down
}
function once(){
  const show=perform({me:{id:1,steps:['airkick'],at:9},foe:{id:4,hold:['down','guard']},gap:2,rise:20}),f=show.state.fighters[0]
  let serial=f.serial
  while(!show.over)show.step()
  return f.serial===serial+2
}
// Does a hook pressed during a straight cut it short?
function flows(id,gap){
  const s=drill(id,partner(id),gap)
  for(let i=0;i<clips.cross.frames;i++)stepMatch(s,[i<3?bits.cross:i>10&&i<14?bits.hook:0,0])
  return s.fighters[0].move==='hook'
}
// Somebody jumps over a standing guard and kicks.
function overhead(id,foe,gap,rise){
  const {guarded,taken,swapped}=rehearse({me:{id,hold:['guard']},foe:{id:foe,steps:['airkick'],at:9},gap,rise})
  return !taken.length&&(guarded.length>0||swapped)
}
// A guard against one blow of every fighter.
const stops=(way,step)=>all.every(id=>!rehearse({me:{id:partner(id),hold:way==='stand'?['guard']:['down','guard']},
  foe:{id,steps:[step],at:9},gap:strikes[step].air?1.7:.9,rise:28}).taken.length)
function just(){
  const timed=plan(1,'just'),plain=plan(1,'guard')
  const stun=play=>{const show=perform(play),f=show.state.fighters[0];let most=0;while(!show.over){show.step();most=Math.max(most,f.stun)}return most}
  return stun(timed)<stun(plain)/2
}

const sentences=text=>text.split(/(?<=\.)\s+/)
const written=id=>{
  const g=guide(id),{use,counter,forms}=g.skill
  return [g.summary,use,counter,g.guard.note,...[...forms,...g.picks,...g.combos,...g.groups.flatMap(({moves})=>moves)].map(entry=>entry.note)]
}
const texts=[...all.flatMap(written),...Object.values(notes)]

test('every sentence has a proof and every proof holds',()=>{
  const used=new Set(texts.flatMap(sentences))
  const missing=[...used].filter(sentence=>!proofs[sentence]),stale=Object.keys(proofs).filter(sentence=>!used.has(sentence))
  assert.deepEqual(missing,[],'sentences without a proof')
  assert.deepEqual(stale,[],'proofs of sentences nobody reads')
  const wrong=[...used].filter(sentence=>proofs[sentence]!=='advice'&&!proofs[sentence]())
  assert.deepEqual(wrong,[],'sentences the engine contradicts')
})

const entries=id=>{
  const g=guide(id),{show,forms,ways}=g.skill
  return {shown:[show.use,show.counter,...forms,...g.picks,...g.combos,...g.groups.flatMap(x=>x.moves)],ways}
}
test('every row works on the stage, from the left and from the right',()=>{
  for(const id of all)for(const {row,name,keys} of entries(id).shown){
    const label=guide(id).name+' '+name,play=plan(id,row)
    assert.ok(play.works,label)
    const mirror=rehearse(play,1),{hits,taken}=play.seen
    assert.deepEqual([mirror.hits.length,mirror.damage,mirror.taken.length],[hits.length,play.seen.damage,taken.length],label+' mirrored')
    // The caption lights one key cap after the other, up to the last.
    for(const seat of [0,1]){
      const show=perform(play,seat)
      while(!show.over)show.step()
      assert.equal(show.beat,keys.length-1,label+' keys')
    }
  }
})

test('combos connect on all twelve bodies',()=>{
  for(const id of all){
    const {combos}=guide(id)
    assert.equal(combos.length,3)
    for(const c of combos){
      const missed=all.filter(foe=>!works(id,c.row,foe))
      assert.deepEqual(missed,[],guide(id).name+' '+c.title)
      const count=Object.entries({두:2,세:3,네:4,다섯:5,여섯:6,일곱:7}).find(([word])=>c.title.includes(word+' 번'))
      if(count)assert.equal(c.hits,count[1],guide(id).name+' '+c.title)
    }
    assert.ok(combos[0].damage<combos[2].damage,guide(id).name+' combos go from easy to strong')
  }
})

test('the signature card tells what stops the move',()=>{
  for(const id of all){
    const {skill}=guide(id),level=skill.throws?'throw':skill.level
    assert.equal(skill.stand,!skill.throws&&level!=='low',skill.name+' standing guard')
    assert.equal(skill.crouch,!skill.throws&&level!=='over',skill.name+' crouching guard')
    assert.deepEqual(skill.ways.map(way=>way.works),[skill.stand,skill.crouch,skill.jump])
    // A yes holds for whoever plays it, a no for everybody too.
    for(const way of ['stand','crouch','jump'])
      assert.ok(everyone(id,{way})===skill[way]&&(skill[way]||nobody(id,{way})),skill.name+' '+way)
    assert.ok(skill.damage.every(n=>n>0)&&skill.start>0&&skill.reach>1&&skill.cooldown>0,skill.name)
    assert.equal(skill.damage.length,skills[id].pulses.length)
  }
})

// Whatever arsenal.js adds to a signature move or a body has to be explained.
test('nothing in the tables goes unexplained',()=>{
  const known=new Set(['pulses','travel','fell','level','lasts','throws','hop','armor','then','delay','tip','quick','duck','parry'])
  for(const id of all){
    assert.deepEqual(Object.keys(skills[id]).filter(key=>!known.has(key)),[],guide(id).name)
    const {forms,show}=guide(id).skill,played=[show.use,...forms].map(entry=>entry.id)
    for(const follow of Object.keys(skills[id].then||{}))if(id!==4)assert.ok(played.some(steps=>steps.startsWith('special '+follow)),guide(id).name+' '+follow)
    if(skills[id].delay)assert.ok(played.includes('special+'))
    if(skills[id].quick)assert.ok(played.includes('special')&&played.includes('special+'))
    if(skills[id].tip)assert.ok(played.includes('special high')&&played.includes('special'))
  }
  assert.deepEqual(Object.keys(traits[0]).filter(key=>!traitText[key]),[])
  assert.deepEqual(guide(1).traits,['모든 능력 보통'])
})

// Two numbers on one page: how much harder somebody hits, and what his blows cost.
test('the ability notes agree with the damage in the tables',()=>{
  for(const id of all){
    const notes=guide(id).traits,share=(...kinds)=>{
      const [,much,way]=kinds.map(kind=>notes.map(text=>text.match(new RegExp('^'+kind+' 피해 (\\d+)% (많음|적음)$'))).find(Boolean)).find(Boolean)||[]
      return 1+(much||0)/100*(way==='적음'?-1:1)
    }
    for(const move of [...Object.keys(strikes),'throw']){
      const low=strikes[move]?.level==='low',limb=move==='throw'?'던지기':clips[move].limb.endsWith('Foot')?'발차기':'주먹'
      const cost=of=>guide(of).groups.flatMap(({moves})=>moves).find(entry=>entry.row===move).damage
      const said=cost(1)*share(...low?['하단']:[],limb,'주는')
      assert.ok(Math.abs(cost(id)-said)<=1.2,guide(id).name+' '+move+' '+cost(id)+' instead of '+said.toFixed(1))
    }
  }
})

test('where jumping is no way out, the picture shows a jump',()=>{
  for(const id of all)if(!guide(id).skill.jump)assert.ok(plan(id,{way:'jump'}).seen.taken[0].lift>.15,guide(id).name)
})

test('the glossary says what the engine does',()=>{
  const terms=Object.fromEntries(glossary())
  for(const [term,text] of glossary())assert.match(text,/다\.$/,term)
  assert.ok(terms[levels.high]&&all.every(id=>works(1,'duck',id)))
  // Damage is measured on somebody who takes blows like most others do.
  assert.match(terms['피해'],new RegExp(' '+drill(1,2).fighters[1].hp+'에서'))
  assert.ok(all.every(id=>Math.abs(traits[partner(id)].tough-1)<.06))
  assert.ok(['stand','crouch'].every(way=>stops(way,'hook')))
  assert.ok(stops('crouch','sweep')&&!stops('stand','sweep')&&stops('stand','airkick')&&!stops('crouch','airkick'))
  assert.ok(all.every(id=>works(id,'tech'))&&grab.escape>0)
  // A counter hurts more and leaves the victim in stun for longer.
  const stunned=foe=>{const show=perform({me:{id:1,steps:['hook'],at:2},foe:{id:1,...foe},gap:.8});let most=0;while(!show.over)most=Math.max(most,show.step().fighters[1].stun);return most}
  assert.ok(stunned({steps:['high'],at:2})>stunned({}))
  const gain=1+terms['카운터'].match(/(\d+)%/)[1]/100
  for(const foe of all)for(const step of ['cross','hook','front']){
    const hurt=busy=>rehearse({me:{id:1,steps:[step],at:2},foe:{id:foe,...busy},gap:.9}).hits[0]
    const countered=hurt({steps:['high'],at:2}),plain=hurt({})
    assert.ok(gain>1&&countered.counter&&Math.abs(countered.amount-plain.amount*gain)<=1,step+' '+foe)
  }
  assert.ok(scaling.every((x,i)=>!i||x<scaling[i-1]))
  assert.deepEqual(terms['콤보 보정'].match(/\d+/g).map(Number),[scaling[1]*100,scaling.at(-1)*100].map(Math.round))
  assert.match(terms['콤보 보정'],new RegExp(' '+['하나','둘','세','네','다섯','여섯','일곱','여덟'][scaling.length-1]+' 번째부터'))
  assert.match(terms['저스트 가드'],new RegExp(justWindow+'프레임'))
  assert.ok(lowest(1,1,'high')<100&&lowest(1,1,'jab')===100)
  // Stronger blows follow weaker ones, never the other way round. The slow
  // ones need a blow that stuns for long, a high kick after a jab is guarded.
  // Not asked here: a jab after a jab or a straight goes on with the string, and
  // a front kick may push somebody out of the reach of an uppercut.
  const grounded=Object.keys(strikes).filter(id=>!strikes[id].air)
  for(const id of all)for(const first of grounded)for(const next of grounded.filter(next=>next!=='jab')){
    const stronger=strikes[next].tier>strikes[first].tier,slow=strikes[first].tier<2&&next==='high'
    if(first+next!=='frontupper')assert.equal(works(id,[first,next]),stronger&&!slow,guide(id).name+' '+first+' '+next)
  }
  for(const id of all)assert.ok(rehearse({me:{id,steps:['jab','high'],at:9},foe:{id:partner(id),hold:['guard']},gap:.9}).kept===2)
  assert.ok(!works(6,['jab','special'])&&!works(6,['cross','special'])&&works(6,['upper','special']))
  // No way out of 똬리 뒤집기, a way out of every other throw.
  assert.match(terms[levels.throw],new RegExp(techniques[10].name+'만은'))
  for(const id of all){
    const {hits}=rehearse({me:{id:11,steps:['special'],at:9},foe:{id,steps:['tech'],at:9},gap:.9});assert.equal(hits.length,2)
    const grabbed=rehearse({me:{id:9,steps:['special','throw'],at:9},foe:{id,hold:['down','guard'],steps:['tech'],at:9},gap:.9});assert.ok(!grabbed.hits.some(hit=>hit.move==='toss'),guide(id).name)
  }
  // The words for distances. Two who walk into each other end up chest to chest.
  assert.ok(terms['시작 거리'].includes(' '+start+'m ')&&all.every(id=>dashed(id,id)))
  for(const id of all){
    const s=drill(id,partner(id),start)
    for(let i=0;i<90;i++)stepMatch(s,[bits.right,bits.left])
    assert.ok(s.fighters[1].x-s.fighters[0].x<=touching&&touching<close(id),guide(id).name)
  }
  // A direction may come a little before or after the button it belongs to.
  for(const [way,button,strike] of [[bits.up,bits.front,'airkick'],[bits.up,bits.jab,'airpunch'],[bits.down,bits.front,'lowkick'],[bits.down,bits.hook,'upper']])
    for(const late of [-3,-2,-1,0,1,2,3]){
      const s=drill(1,4,2),moves=new Set()
      for(let i=0;i<20;i++)moves.add(stepMatch(s,[(i>=5+Math.min(0,late)&&i<11?way*(i>=5+late):0)|(i>=5&&i<11?button:0),0]).fighters[0].move)
      assert.ok(moves.has(strike),strike+' '+late)
    }
  assert.ok(terms['대공']&&all.every(id=>works(id,'antiair')))
  // Without a guard, crouching saves nobody from most of what goes for the middle.
  const middle=['body','hook','front','upper'].flatMap(step=>all.flatMap(id=>bodies.flatMap(foe=>metres(.8,range(id,step)-.1).map(gap=>
    rehearse({me:{id,steps:[step],at:20},foe:{id:foe,hold:['down']},gap}).hits.length))))
  assert.ok(middle.filter(Boolean).length>middle.length*.6)
  assert.ok(['high','sweep'].every(step=>all.filter(id=>works(id,[step,'special'])).length<=3))
  for(const step of ['jab','body','cross','lowkick','hook','front','upper','high','sweep'])assert.ok(terms['콤보'].includes(guide(1).groups.flatMap(({moves})=>moves).find(({row})=>row===step).name),step)
  assert.ok(terms['전용기'].includes('Space')&&commands.find(([action])=>action==='special')[1]==='Space')
  assert.ok(terms['빈틈'])
  assert.ok(terms['견제']&&all.every(id=>stopped(id,[1.9],bodies)>.67&&tops(id)))
})

test('the copy is plain Korean without noise',()=>{
  const labels=commands.map(([action])=>action)
  const names=new Set(),summaries=new Set()
  for(const text of [...texts,...glossary().map(([,text])=>text),...all.flatMap(id=>[guardNote(id),...entries(id).ways.map(way=>way.note)])]){
    assert.doesNotMatch(text,/[!?~…·]|\p{Extended_Pictographic}/u,text)
    assert.match(text,/다\.$/,text)
    assert.doesNotMatch(text,/ {2}|필살기|프론트|하이 킥/,text)
  }
  for(const id of all){
    const g=guide(id),{shown,ways}=entries(id)
    assert.equal(guardNote(id),g.guard.note)
    assert.equal(sentences(guardNote(id)).length,1)
    summaries.add(g.summary)
    names.add(g.guard.note)
    for(const {keys,name} of [...shown,...ways])for(const key of keys.flat())assert.ok(labels.includes(key)||key==='hold',name+' '+key)
    assert.deepEqual(g.groups.map(x=>x.title),['기본기','앉아서','점프해서','잡기와 이동','막기'])
    for(const m of g.groups.slice(0,3).flatMap(x=>x.moves))assert.ok(m.damage>0&&(m.id==='string'||m.start>0&&levels[m.level]),g.name+' '+m.name)
  }
  assert.equal(summaries.size,12)
  assert.equal(names.size,12)
})
