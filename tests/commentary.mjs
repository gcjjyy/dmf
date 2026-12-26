// What the HUD says about a match, checked without a browser. Every word must
// have its reason in the events and stand on the right side, and none of it may
// depend on the connection: the same match is shown tick by tick and through a
// simulated online display, which predicts the opponent, jumps back when news
// arrives and holds the frame before a K.O.
//   node tests/commentary.mjs [matches] [--verbose]
import assert from 'node:assert/strict'
import {bits,createMatch,neutral,stepMatch} from '../src/combat.js'
import {gauge,strikes} from '../src/arsenal.js'
import {heading,maskOfWay} from '../src/commands.js'
import {commentary,words} from '../src/commentary.js'
import {player} from '../src/hands.js'
import {movesOf,own} from '../src/kits.js'
import {hands,random} from './random.mjs'

const copy=s=>JSON.parse(JSON.stringify(s)),order=Object.keys(words)
function play(seed,a,b){
  const rand=random(seed),players=[hands(rand),hands(rand)],s=createMatch(a,b),line=[copy(s)],masks=[[0,0]]
  while(s.phase!=='over'&&line.length<16000){
    const input=s.fighters.map((f,i)=>players[i](f,s.fighters[1-i]))
    stepMatch(s,input)
    line.push(copy(s));masks.push(input)
  }
  return {line,masks}
}
// The states one seat gets to see, each with the confirmed one it comes from.
// News is `delay` ticks old, arrives every third tick with some jitter, and the
// opponent is assumed to hold his buttons.
function* online({line,masks},seat,delay,rand){
  let known=0,clock=delay
  while(known<line.length-1){
    clock++
    const arrived=Math.min(line.length-1,Math.floor((clock-delay-rand()*rand()*8)/3)*3)
    known=Math.max(known,arrived)
    const base=line[known],goal=Math.min(line.length-1,clock-Math.floor(rand()*rand()*4))
    if(base.phase==='over'){yield [base,base];return}
    const s=copy(base)
    while(s.tick<goal){
      const input=[...masks[known]],{phase}=s
      input[seat]=masks[s.tick+1][seat]
      stepMatch(s,input)
      if(phase==='fight'&&s.phase==='round'){
        // Not confirmed yet: stay on the contact with an ordinary hit.
        s.phase='fight';s.winner=-1
        for(const f of s.fighters)if(f.move==='ko')f.move='air'
        for(const e of s.fx)if(e.type==='ko'&&e.tick===s.tick)e.type='hit'
        break
      }
    }
    yield [s,base]
  }
}
// Everything that appears on one screen, with the tick it appeared on.
function watch(states,seat,waits){
  const desk=commentary(),list=[],shown={},value={},flips=[],calls=[]
  let tick=0
  for(const [s,base] of states){
    const confirmed=waits?base:undefined
    if(!desk.read(s,seat,confirmed))continue
    tick=s.tick
    const put=(key,serial,entry)=>{
      if(serial&&shown[key]!==serial)list.push({key,tick,...entry})
      if(!serial&&shown[key]){
        const last=list.findLast(e=>e.key===key)
        if(tick-last.tick<25)last.taken=true
      }
      shown[key]=serial
    }
    // A figure that goes A, B, A within a third of a second is a flicker.
    const track=(key,v)=>{
      const h=value[key]||=[]
      if(h.at(-1)?.v===v)return
      if(h.length>1&&h.at(-2).v===v&&tick-h.at(-1).tick<20)flips.push(key+' '+h.at(-1).v+' '+v+' @'+tick)
      h.push({v,tick})
    }
    for(const i of [0,1]){
      const side=desk.seat(s,i,confirmed)
      put('note'+i,side.note?.serial,{word:side.note?.kind})
      put('chain'+i,side.chain?.serial,{word:side.chain&&side.chain.hits+'/'+side.chain.damage})
      put('cue'+i,side.cue?.serial,{word:side.cue?.name})
      if(side.ready&&side.ready!==shown['ready'+i]){list.push({key:'ready'+i,tick,word:'ready'});shown['ready'+i]=side.ready}
      track('hp'+i,side.hp);track('wait'+i,side.wait)
    }
    const id=desk.call?.id||''
    track('call',id)
    if(id&&calls.at(-1)!==id)calls.push(id)
  }
  return {list:list.filter(e=>!e.taken),taken:list.filter(e=>e.taken),flips,calls}
}

// Holding away from the opponent is the guard, whether anything comes or not. Whoever
// is hit out of a move of his own was not guarding.
const shields=f=>f.move==='guard'||neutral.has(f.move)&&!f.lift&&heading(f.hold)===-f.face&&!(f.hold&bits.up)
// What ought to be said, worked out from the full record of the match.
function reasons(line,seat){
  const due=[]
  let opened=false
  line.forEach((s,n)=>{
    if(s.phase==='intro')opened=false
    const news=s.fx.filter(e=>e.tick===s.tick),was=line[n-1],blows=news.filter(e=>e.type==='hit'||e.type==='ko')
    for(const e of news){
      const a=e.attacker,d=1-a,add=(i,word)=>due.push({i,word,tick:s.tick})
      if(['just','parry','armor'].includes(e.type))add(d,e.type)
      if(e.type==='reflect')add(a,'reflect')
      if(e.type==='grab'&&e.skill&&d===seat&&shields(was.fighters[d]))add(d,'throws')
      if(e.type==='tech')for(const i of [0,1])if(was.fighters.every(f=>f.move!=='held')||was.fighters[i].move==='held')add(i,'tech')
      if(!blows.includes(e))continue
      if(e.counter)add(a,'counter')
      else if(e.punish)add(a,'punish')
      // A shot and a fist may arrive together.
      if(!opened&&e===blows[0]&&blows.every(blow=>blow.attacker===a))add(a,'first')
      // Only the player's own guard is worth a hint, and only if it was up.
      const skill=e.skill&&own(s.fighters[a].id,e.skill),level=skill?skill.hits.find(hit=>!hit.held)?.level:strikes[e.move]?.level
      if(d===seat&&shields(was.fighters[d])&&e.combo===1&&words[level])add(d,level)
    }
    opened||=blows.length>0
  })
  return due
}
function audit(line,seat,list,name){
  const due=reasons(line,seat),notes=list.filter(e=>e.key.startsWith('note')).map(e=>({i:+e.key.at(-1),...e}))
  for(const {i,word,tick} of due){
    const mine=notes.filter(e=>e.i===i),rank=order.indexOf(word)
    // One word at a time: a better one may stand there.
    assert.ok(mine.some(e=>e.word===word&&e.tick===tick)||
      mine.some(e=>order.indexOf(e.word)<=rank&&e.tick<=tick&&tick-e.tick<54),`${name}: nobody heard ${word} of seat ${i} at ${tick}`)
  }
  for(const e of notes){
    const now=line[e.tick],lead=s=>s.fighters[e.i].hp-s.fighters[1-e.i].hp
    const reason=e.word==='turn'?lead(now)>0&&line.some(s=>s.round===now.round&&s.tick<e.tick&&lead(s)<=-30):
      due.some(r=>r.i===e.i&&r.word===e.word&&r.tick===e.tick)
    assert.ok(reason,`${name}: no reason for ${e.word} of seat ${e.i} at ${e.tick}`)
  }
  return [...due,...notes.filter(e=>e.word==='turn')]
}

// Short scenes for what random players hardly ever bring about.
function scene(a,b,{gap=.8,hp=100,ticks=700,time},input){
  const s=createMatch(a,b),line=[]
  while(s.phase==='intro')stepMatch(s,[0,0])
  s.fighters[0].x=-gap/2;s.fighters[1].x=gap/2
  for(const f of s.fighters)f.hp=hp
  if(time)s.remaining=time
  for(let n=0;n<ticks&&s.phase!=='over';n++){stepMatch(s,input.map(press=>press(n,s)));line.push([copy(s)])}
  return seat=>{const {list,calls}=watch(line,seat);return {calls,said:list.filter(e=>e.key.startsWith('note')).map(e=>e.key.slice(-1)+e.word)}}
}
const still=()=>0,back=dir=>(n,s)=>maskOfWay(dir,s.fighters[1].face),tap=mask=>n=>n===4?mask:0
// One side does what the guide would do for these steps.
const does=(seat,...steps)=>{let side;return (n,s)=>(side||=player(s,seat,{steps,at:3})).next()}
{
  const thrown=scene(1,10,{ticks:60},[does(0,'throw'),back(4)])
  assert.deepEqual([thrown(1).said,thrown(0).said],[['0first'],['0first']],'a common throw needs no explanation')
  const swept=scene(4,10,{ticks:60},[does(0,'sweep'),back(4)])
  assert.deepEqual([swept(1).said,swept(0).said],[['0first','1low'],['0first']],'only the one whose guard failed is told why')
  const over=scene(4,10,{ticks:90,gap:1.6},[does(0,'airkick'),back(1)])
  assert.deepEqual(over(1).said,['0first','1over'])
  const both=scene(10,10,{hp:3},[tap(bits.cross),tap(bits.cross)])(0)
  assert.deepEqual([both.said,both.calls.slice(0,3)],[['0counter','1counter'],['ko','double','draw']],'a trade has no first attack')
  assert.deepEqual(scene(8,9,{gap:3,time:20,ticks:180},[still,still])(0).calls,['time','draw','FINAL ROUND'],'a drawn round counts for both')
  const lead=scene(4,10,{gap:3,time:60,ticks:180},[(n,s)=>(s.fighters[1].hp=70,0),still])(0)
  assert.deepEqual(lead.calls,['time','win0'])
  // Hands that are a move of somebody's own take hold of a guard, and that is said.
  for(let id=1;id<=12;id++)for(const {id:move,name} of movesOf(id).filter(skill=>skill.grab&&!skill.grab.air&&skill.kind==='special'))
    assert.deepEqual(scene(id,id===1?8:1,{ticks:120},[does(0,move),back(1)])(1).said.sort(),['0first','1throws'],name)
  // The name of a special move stands beside the health, that of a super move on the
  // stage. A gauge that has just filled is told once.
  for(let id=1;id<=12;id++){
    const s=createMatch(id,id===1?8:1),desk=commentary(),cues=new Set(),full=new Set(),skill=movesOf(id).find(m=>m.kind==='special'&&!m.air),last=movesOf(id).find(m=>m.super)
    while(s.phase==='intro')desk.read(stepMatch(s,[0,0]))
    const plays=[skill,last].map(m=>player(s,0,{steps:[m.id],at:10,after:0}))
    for(const side of plays){
      if(side===plays[1])s.fighters[0].gauge=gauge.full
      while(!side.done&&s.phase==='fight'){desk.read(stepMatch(s,[side.next(),0]));const {cue,ready}=desk.seat(s,0);if(cue)cues.add(cue.name);if(ready)full.add(ready)}
    }
    assert.deepEqual([[...cues],full.size],[[skill.name],1],'fighter '+id)
  }
  // Whatever takes a motion is called by its name, also where it counts as little as a
  // common blow.
  for(let id=1;id<=12;id++)for(const move of movesOf(id).filter(m=>m.command?.length>1&&!m.air&&!m.super)){
    const s=createMatch(id,id===1?8:1,{drill:true}),desk=commentary(),cues=new Set()
    while(s.phase==='intro')desk.read(stepMatch(s,[0,0]))
    const side=player(s,0,{steps:[move.id],at:10,after:0})
    for(let n=0;n<240&&!side.done;n++){desk.read(stepMatch(s,[side.next(),0]));const {cue}=desk.seat(s,0);if(cue)cues.add(cue.name)}
    assert.ok(cues.has(move.name),move.name+' is not called')
  }
}

// Online the hand of the other one is a guess for a few ticks, and so is his move. The
// first name stands until the server has seen what he really does, or until something
// else has begun that has a name of its own.
{
  const s=createMatch(1,12),idle=['idle',3,0],guess=['homerun',4,100],first='방망이 홈런'
  const at=(tick,[move,serial,began])=>{
    const c=copy(s),skill=own(12,move)?move:''
    Object.assign(c,{tick,phase:'fight'})
    Object.assign(c.fighters[1],{move:skill?'special':move,skill,frame:tick-began,serial})
    return c
  }
  for(const [really,rows,ends] of [
    ['split',[[104,['split',4,100],97,idle],[105,guess,100,idle],[106,['split',4,100],100,idle],[109,['split',4,100],103,['split',4,100]]],'바위 쪼개기'],
    ['homerun',[[104,['split',4,100],97,idle],[105,guess,100,idle],[109,guess,103,guess]],first],
    ['a blow',[[106,['cross',4,100],100,idle],[109,['cross',4,100],103,['cross',4,100]]],undefined],
    ['a blow and then split',[[107,['split',5,104],100,idle],[111,['split',5,104],106,['split',5,104]]],'바위 쪼개기']
  ]){
    const desk=commentary(),names=[]
    for(const [tick,shown,known,real] of [[99,idle,95,idle],[103,guess,97,idle],...rows]){
      const picture=at(tick,shown),news=at(known,real)
      desk.read(picture,0,news)
      names.push(desk.seat(picture,1,news).cue?.name)
    }
    const stands=really==='split'||really==='homerun'?rows.length:really==='a blow'?2:1
    assert.deepEqual(names,[undefined,...Array(stands).fill(first),...Array(rows.length+1-stands).fill(ends)],'it really was '+really)
  }
}

const same=(x,y)=>x.key===y.key&&x.word===y.word&&Math.abs(x.tick-y.tick)<=30
const total={matches:0,words:{},said:0,otherwise:0,loose:0,moves:0,unseen:0,taken:0,dips:0}
const report=process.argv.includes('--verbose')
for(let seed=1;seed<=(parseInt(process.argv[2])||6);seed++){
  const rand=random(seed*977),match=play(seed,1+seed%12,1+(seed*5+3)%12),seat=seed%2
  const plain=watch(match.line.map(s=>[s]),seat),name='match '+seed
  assert.deepEqual(plain.flips,[],name+' flickers without any connection')
  for(const {word} of audit(match.line,seat,plain.list,name))total.words[word]=(total.words[word]||0)+1
  // Once also with a page that does not tell what is confirmed.
  for(const [delay,waits] of [[2,true],[5,true],[9,true],[9,false]]){
    const seen=watch(online(match,seat,delay,rand),seat,waits),at=`${name}, ${delay} ticks away`+(waits?'':', all at once')
    const missing=plain.list.filter(x=>!seen.list.some(y=>same(x,y))),extra=seen.list.filter(x=>!plain.list.some(y=>same(x,y)))
    const line=e=>e.key+':'+e.word+'@'+e.tick
    assert.deepEqual(seen.calls,plain.calls,at+' calls the rounds differently')
    assert.deepEqual(seen.list.filter((x,i)=>seen.list.some((y,j)=>j<i&&y.key===x.key&&y.word===x.word&&x.tick-y.tick<=9)).map(line),[],at+' says something twice')
    // The gauge shows the predicted state and may be taken back with it, the
    // health only where nobody tells what is confirmed.
    assert.deepEqual(seen.flips.filter(f=>!(waits?/^wait/:/^(hp|wait)/).test(f)),[],at+' flickers')
    if(waits)assert.deepEqual(seen.taken.filter(e=>/^(note|chain)/.test(e.key)).map(line),[],at+' takes something back')
    if(waits)assert.deepEqual(extra.filter(e=>e.key.startsWith('chain')).map(line),[],at+' counts blows that never landed')
    // Names of moves and full gauges apart: some last for two or three ticks only.
    const brief=e=>/^(cue|ready)/.test(e.key),differ=[...missing,...extra]
    total.matches++;total.said+=plain.list.filter(e=>!brief(e)).length;total.moves+=plain.list.filter(brief).length
    total[waits?'otherwise':'loose']+=differ.filter(e=>!brief(e)).length;total.unseen+=differ.filter(brief).length
    total.taken+=seen.taken.length;total.dips+=seen.flips.length
    if(report&&missing.length+extra.length+seen.flips.length)console.log(at,'| missing',missing.map(line).join(' '),'| extra',extra.map(line).join(' '),'| dips',seen.flips.join(' ; '))
  }
}
assert.ok(total.otherwise<=total.said*.005&&total.loose<=total.said*.02&&total.unseen<=total.moves*.05,'online tells another story: '+JSON.stringify(total))
console.log('commentary OK',JSON.stringify(total))
