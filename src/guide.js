// What the skill guide, the practice screen and the lobby say about a fighter. His
// own chapter stands in kits/NN-name.js, here is what holds for all twelve. No
// number and no sentence is taken on trust: numbers are measured by playing the
// move, see measure.js, and a sentence that says something works comes with the
// scene that shows it, see lessons.js. tests/guide.mjs plays them all.
//
// Three words stand for distances, the glossary explains them: 붙어서 is chest to
// chest, 가까이에서 within the reach of a jab, 시작 거리 where a match begins.
import {justWindow,scaling,stage,strikes,traits} from './arsenal.js'
import {drum,movesOf,own} from './kits.js'
import {guideOf,teach,chain} from './lessons.js'
import {levelOf,partnerOf,trying,weighing,yardstick} from './measure.js'
import {drill} from './hands.js'
import {maskOfWay} from './commands.js'
import {stepMatch} from './combat.js'
import {roster} from './roster.js'

export const levels={high:'상단',mid:'중단',low:'하단',over:'내려찍기',throw:'잡기'}
const named={
  jab:'잽',shin:'정강이차기',cross:'스트레이트',hook:'훅',front:'앞차기',high:'하이킥',
  body:'앉아 잽',toe:'발끝 차기',dig:'앉아 찌르기',upper:'어퍼컷',lowkick:'로우킥',sweep:'다리 걸기',
  airjab:'공중 잽',airtoe:'공중 앞차기',airpunch:'내려치기',airkick:'날아차기',airhammer:'공중 내려찍기',airheel:'공중 돌려차기',
  throw:'잡기',toss:'잡기',over:'뒤로 던지기',dash:'대시',back:'백스텝'
}
// The name of a blow or of a move of the fighter's own.
export const nameOf=(id,move)=>{
  const skill=own(id,move)
  return skill?skill.name||nameOf(id,skill.part):named[move]||move
}

// ------------------------------------------------------------------- entries
// One line of the guide: {key, name, note, steps, scene, facts}. `scene` looks for
// the play that shows it, `facts` for its numbers. Both are generators, one attempt
// at a time.
//
// A move is shown on whoever it is meant for: somebody who strikes, who shoots, who
// jumps, who stands there or who guards.
const answered=['cross','front','sweep','high'].map(blow=>({foe:[blow],want:'hit'})), dodged={foe:['cross'],want:'safe'}
const plainly=[{want:'hit'},{want:'open'},{want:'open',low:true}], aloft={foe:['airkick'],want:'air'}
// What takes a guard to go on. Whoever leaps at it from close by flies over it.
const guarded=[false,true].map(low=>({want:'shut',low,gap:[1.15,.95,1.4,1.7,.8]}))
function tries(id,skill,need){
  if(!skill)return [...plainly,aloft]
  if(need==='block')return guarded
  const shot=id===yardstick?[]:[{foe:['beep:0'],who:yardstick,want:'safe',gap:[3.3,3.9]}]
  // What goes on after a catch needs something to catch as well.
  const from=own(id,skill.part)||skill
  if(skill.parry||from.parry)return [...answered,aloft,...plainly]
  if(skill.reflect||skill.swallow||from.reflect||from.swallow)return [...shot,...plainly]
  if(skill.grab?.air)return [aloft,...plainly]
  if(skill.shots.length)return [{want:'hit',gap:[3.3,2.8,2.4,2.05,1.7,1.4,1.1]},...plainly,aloft]
  if(skill.hits.length||skill.grab)return [...plainly,aloft,...answered]
  return [{want:'swap'},dodged,{foe:['high'],want:'safe'}]
}
function* exhibit(id,steps,skill,need){
  for(const attempt of tries(id,skill,need)){
    const found=yield* teach(id,{me:steps,...attempt})
    if(found)return found
  }
  return {me:{id,steps,at:40},foe:{id:partnerOf(id)},gap:2.4}
}
const sign=n=>(n>0?'+':n<0?'−':'')+Math.abs(n)
// Damage from the light to the heavy button, how soon it lands and who moves first
// when it was guarded.
function* numbers(id,step,forces){
  const list=[]
  for(const force of forces){
    const seen=yield* weighing(id,step+(forces.length>1?':'+force:''))
    if(seen?.open.damage)list.push(seen)
  }
  const [first]=list
  if(!first)return {}
  const damage=[...new Set([first.open.damage,list.at(-1).open.damage])].sort((a,b)=>a-b),{lead,hits}=first.shut
  return {level:levels[levelOf(id,step)],damage:damage.join('~'),start:first.open.start,...hits||lead===null?{}:{lead:sign(lead)}}
}
// In the air it matters when and from where, so there is no word on a guard.
function* flying(id,step){
  for(const gap of [1.5,1.9,1.1])for(const rise of [30,34,26]){
    const seen=yield* trying(id,[step],{gap,rise})
    if(seen.damage)return {level:levels[strikes[step].level],damage:seen.damage,start:seen.start}
  }
  return {}
}
const medium=skill=>skill.id+(skill.keys.length>2?':1':'')+(skill.command==='mash'?'+':'')
const move=(id,skill)=>({
  key:skill.id,name:skill.name,note:skill.text,skill,steps:[medium(skill)],scene:()=>exhibit(id,[medium(skill)],skill),
 facts:()=>numbers(id,skill.id,skill.keys.length>2?[0,2]:[1]),
  parts:partsOf(id,skill)
})
// What a button makes of a move once it is under way, or when it is not let go, as far as
// that has a name.
function partsOf(id,skill){
  const out=[],seen=new Set([skill.id])
  const follow=(from,path)=>{
    const {hold}=from
    for(const {on,go,need} of [...from.then,...hold?.go?[{on:'hold',go:hold.go}]:[]]){
      const part=own(id,go)
      if(!part?.name||seen.has(go))continue
      seen.add(go)
      const steps=on==='hold'?[...path.slice(0,-1),path.at(-1)+'+',go]:[...path,go]
      out.push({key:go,name:part.name,note:part.text||'',steps,skill:part,on,scene:()=>exhibit(id,steps,part,need),facts:function*(){return {}}})
      follow(part,steps)
    }
  }
  follow(skill,[medium(skill)])
  return out
}
const blow=(id,step,note)=>({
  key:step,name:named[step],note,steps:[step],scene:()=>exhibit(id,[step]),facts:()=>strikes[step].air?flying(id,step):numbers(id,step,[1])
})
const combo=(id,{name,steps,gap,text})=>({
  key:'combo '+steps.join(' '),name,note:text,steps,combo:true,scene:()=>chain(id,{steps,gap}),
  *facts(){
    const play=yield* chain(id,{steps,gap},yardstick)
    return play?{hits:play.seen.hits.length,damage:play.seen.damage}:{}
  }
})
const lesson=(id,told,against)=>({
  key:'lesson '+told.text,note:told.text,steps:told.me,against,reader:against?told.who||partnerOf(id):id,scene:()=>teach(id,told,against)
})

// ------------------------------------------------------------------ for all
const notes={
  jab:'가장 빠른 타격이다. 상대의 공격을 끊을 때 쓴다.',
  cross:'잽보다 멀리 닿는다. 맞으면 훅이나 앞차기로 잇는다.',
  hook:'짧지만 아프다. 맞으면 하이킥이나 기술로 잇는다.',
  shin:'잽만큼 빠른 발차기다. 앉은 상대도 맞는다. 맞으면 앞차기로 잇는다.',
  front:'맞든 막히든 상대를 밀어내 거리를 벌린다.',
  high:'맞으면 넘어진다. 앉은 상대에게는 빗나간다.',
  body:'앉은 채로 내는 빠른 주먹이다. 앉은 상대도 맞는다.',
  dig:'앉아서 길게 찌른다. 맞으면 기술로 잇기 좋다.',
  upper:'상대를 띄운다. 뛰어드는 상대를 떨어뜨릴 때도 쓴다. 막히면 빈틈이 크다.',
  toe:'가장 빠른 하단이다. 서서 막는 상대의 발끝을 친다.',
  lowkick:'서서 막는 상대의 다리를 때린다. 맞으면 기술로 잇는다.',
  sweep:'서서 막는 상대를 넘어뜨린다. 막히면 빈틈이 크다.',
  airjab:'빠르게 나와서 공중에서 먼저 때린다.',airpunch:'앉아서 막는 상대를 때린다.',airhammer:'내려오면서 때리면 가장 아프다.',
  airtoe:'빠르게 나와 오래 남는다.',airkick:'앉아서 막는 상대를 때린다. 멀리 닿는다.',airheel:'내려오면서 때리면 콤보로 잇기 좋다.'
}
// The rules of the fight, each with the scene that shows it.
const basics=[
  {key:'guard',name:'가드',text:'상대 반대쪽 방향을 누르고 있으면 막는다. 상단, 중단, 내려찍기가 막힌다. 다가오는 공격이 없으면 뒤로 걷는다.',me:['guard'],foe:['cross'],want:'safe'},
  {key:'low',name:'하단 가드',text:'뒤와 아래를 함께 누르면 앉아서 막는다. 하단과 중단이 막히고 내려찍기는 맞는다.',me:['low'],foe:['sweep'],want:'safe'},
  {key:'duck',name:'숙이기',text:'↓만 누르면 상단 공격이 머리 위로 지나간다.',me:['duck'],foe:['high'],want:'safe'},
  {key:'just',name:'저스트 가드',text:'맞기 직전에 가드를 올리면 덜 밀리고 훨씬 빨리 움직인다.',me:['just'],foe:['cross'],want:'just'},
  {key:'throw',name:'잡기',text:'가드로 막지 못한다. 가까이에서 막기만 하는 상대를 던진다.',me:['throw'],want:'open'},
  {key:'over',name:'뒤로 던지기',text:'등 뒤로 던져 자리를 바꾼다. 구석에 몰렸을 때 쓴다.',me:['over'],want:'swap'},
  {key:'tech',name:'잡기 풀기',text:'잡히자마자 잡기를 누르면 빠져나온다.',me:['tech'],foe:['throw'],want:'safe'},
  {key:'antiair',name:'대공',text:'뛰어드는 상대는 어퍼컷으로 떨어뜨린다.',me:['upper'],foe:['airkick'],want:'air'},
  {key:'dash',name:'대시',text:'앞으로 두 번 누르면 파고든다. 도중에 공격할 수 있다.',me:['dash','cross'],want:'hit',gap:[2.4,2.05]},
  {key:'back',name:'백스텝',text:'뒤로 두 번 누르면 물러난다. 처음 잠깐은 맞지 않는다.',me:['back'],foe:['cross'],want:'safe'},
  {key:'across',name:'뛰어넘기',text:'가까이에서 앞으로 뛰면 상대를 넘어 뒤로 간다. 구석에 몰렸을 때 빠져나오는 길이다.',me:['across'],want:'swap'},
]
export const rules=id=>basics.map(({key,name,text,...told})=>({
  key,name,note:text,steps:told.me,reader:id,scene:()=>teach(id,{text,...told})
}))
const share=x=>Math.round(x*100)+'%'
const nth=['','첫','두','세','네','다섯','여섯','일곱','여덟']
const start=(stage.home*2).toFixed(1)
export const glossary=()=>[
  ['커맨드','방향을 이어 누르고 공격 버튼을 누르는 입력이다. 조금 빠르거나 느려도 되고, 중간에 다른 방향이 섞여도 나간다. 방향은 상대가 오른쪽에 있을 때를 기준으로 적었다. 왼쪽에 있으면 좌우를 바꾼다.'],
  ['약, 중, 강','주먹은 잽, 스트레이트, 훅 순서로 약, 중, 강이고 발은 정강이차기, 앞차기, 하이킥 순서다. 같은 기술도 버튼에 따라 거리나 속도가 달라진다.'],
  ['모으기','‘모아’가 붙은 방향은 0.6초쯤 누르고 있어야 한다. 앉아서 막으면서도 모을 수 있다.'],
  ['한 바퀴','네 방향을 쉬지 않고 이어 누른 다음 공격 버튼을 누른다. 어디에서 시작해 어느 쪽으로 돌려도 되고, 대각선은 빠뜨려도 된다.'],
  ['연타','주먹이나 발 버튼을 빠르게 '+drum.count+'번 이상 누른다. 주먹끼리, 발끼리는 섞어 눌러도 된다.'],
  ['필살기 게이지','때리거나 맞으면 찬다. 막힌 공격과 저스트 가드로도 조금 찬다. 가득 차면 필살기를 한 번 쓸 수 있고, 남은 만큼은 다음 라운드로 이어진다.'],
  ['기술에서 필살기로','기술이 닿은 순간 필살기 커맨드를 넣으면 바로 이어진다.'],
  [levels.high,'서 있는 높이를 때린다. 앉으면 머리 위로 지나간다.'],
  [levels.mid,'서서 막든 앉아서 막든 막힌다.'],
  [levels.low,'다리를 노린다. 앉아서 막아야 한다.'],
  [levels.over,'위에서 내려오는 공격이다. 서서 막아야 한다.'],
  [levels.throw,'가드를 무시한다. 보통 잡기는 곧바로 잡기를 누르면 풀린다. 커맨드로 나가는 잡기는 풀 수 없다.'],
  ['피해','맞은 상대의 체력 100에서 빠지는 만큼이다. 맷집이 보통인 상대를 기준으로 쟀다.'],
  ['발동','버튼을 누르고 공격이 닿기까지 걸리는 시간이다. 60프레임이 1초다.'],
  ['막히면','공격이 막힌 뒤 누가 먼저 움직이는지 나타낸다. −6이면 상대가 6프레임 먼저 움직인다.'],
  ['시작 거리','대전이 시작될 때의 거리다. 둘은 '+start+'m 떨어져 있다.'],
  ['콤보','공격이 닿는 순간 더 강한 공격이나 기술을 누르면 이어진다. 약한 것에서 강한 것으로, 기본 공격에서 기술로, 기술에서 필살기로 간다.'],
  ['콤보 보정','이어서 맞힐수록 한 대의 피해가 줄어든다. 두 번째는 '+share(scaling[1])+', '+nth[scaling.length]+' 번째부터는 '+share(scaling.at(-1))+'만 들어간다.'],
  ['카운터','공격하던 상대를 먼저 맞히는 것이다. 피해가 늘고 상대가 더 오래 굳는다.'],
  ['저스트 가드','맞기 직전 '+justWindow+'프레임 안에 가드를 올리는 것이다. 덜 밀리고 빨리 풀린다.'],
  ['장풍','날아가는 기술을 통틀어 부르는 말이다. 막거나 뛰어넘고, 다른 장풍과 부딪치면 서로 사라진다.'],
  ['능력 차이','이름 아래 적힌 수치는 '+roster[yardstick-1].name+'와 비교한 값이다.']
]

// ------------------------------------------------------------------- bodies
// Everything that sets a body apart, as a difference to the yardstick.
const percent=(value,more,less)=>Math.abs(Math.round((value-1)*100))+'% '+(value>1?more:less)
export const traitText={
  power:v=>'주는 피해 '+percent(v,'많음','적음'),
  tough:v=>'받는 피해 '+percent(v,'많음','적음'),
  punch:v=>'주먹 피해 '+percent(v,'많음','적음'),
  kick:v=>'발차기 피해 '+percent(v,'많음','적음'),
  low:v=>'하단 피해 '+percent(v,'많음','적음'),
  wrench:v=>'던지기 피해 '+percent(v,'많음','적음'),
  clutch:v=>'잡는 거리 '+Math.abs(Math.round(v*100))+'cm '+(v>0?'김':'짧음'),
  reel:v=>'상대를 '+percent(v,'더 밀어냄','덜 밀어냄'),
  walk:v=>'걸음 '+percent(v,'빠름','느림'),
  dash:v=>'대시 '+percent(v,'김','짧음'),
  leap:v=>'점프 '+percent(v,'높고 멂','낮고 짧음'),
  step:v=>'때리면서 나아가는 거리 '+percent(v,'김','짧음'),
  safe:v=>'백스텝이 '+v+'프레임 더 안전함',
  chip:()=>'막으면 체력이 깎이지 않음',
  brace:v=>'막을 때 '+percent(v,'더 밀림','덜 밀림'),
  just:v=>'저스트 가드가 '+(v-justWindow)+'프레임 넉넉함',
  quick:v=>'가드가 '+v+'프레임 빨리 풀림'
}
// Metres walked in half a second.
const paces=[]
export function pace(id){
  if(!paces[id]){
    const s=drill(id,yardstick,5),from=s.fighters[0].x
    for(let i=0;i<30;i++)stepMatch(s,[maskOfWay(6,s.fighters[0].face),0])
    paces[id]=s.fighters[0].x-from
  }
  return paces[id]
}
// The fight puts the power of a body behind every blow, so its raw values would not
// agree with the numbers in the lists. Fists and feet that gain the same share a line.
export function differences(id){
  const mine=traits[id],{power}=mine,fist=power*mine.punch,foot=power*mine.kick,toss=power*mine.wrench
  const even=Math.abs(fist-foot)<.025
  const told={...mine,walk:pace(id)/pace(yardstick),power:even?fist:1,punch:even?1:fist,kick:even?1:foot,low:mine.low===1?1:foot*mine.low,
    wrench:even&&Math.abs(toss-fist)<.025?1:toss}
  const list=Object.keys(traitText).filter(key=>Math.abs(told[key]-traits[0][key])>=(key==='clutch'?.1:.025)).map(key=>traitText[key](told[key]))
  return list.length?list:['모든 능력 보통']
}

// ------------------------------------------------------------------ chapters
const order={super:0,special:1,normal:2}
const books=[]
export function guide(id){
  if(books[id])return books[id]
  const {name,style}=roster[id-1],{summary,combos,plan,against}=guideOf(id)
  const moves=[...movesOf(id)].sort((a,b)=>order[a.kind]-order[b.kind]).map(skill=>move(id,skill))
  return books[id]={
    id,name,style,summary,moves,
    combos:combos.map(row=>combo(id,row)),
    plan:plan.map(row=>lesson(id,row,false)),against:against.map(row=>lesson(id,row,true)),
    blows:[['서서','jab cross hook shin front high'],['앉아서','body dig upper toe lowkick sweep'],['점프해서','airjab airpunch airhammer airtoe airkick airheel']]
      .map(([title,list])=>({title,moves:list.split(' ').map(step=>blow(id,step,notes[step]))})),
    rules:rules(id)
  }
}
