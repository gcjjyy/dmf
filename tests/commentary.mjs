// What the HUD says about a match, checked without a browser. Every word must
// have its reason in the events and stand on the right side, and none of it may
// depend on the connection: the same match is shown tick by tick and through a
// simulated online display, which predicts the opponent, jumps back when news
// arrives and holds the frame before a K.O.
//   node tests/commentary.mjs [matches] [--verbose]
import assert from 'node:assert/strict'
import {bits,createMatch,stepMatch} from '../src/combat.js'
import {skills,strikes} from '../src/arsenal.js'
import {commentary,words} from '../src/commentary.js'

const copy=s=>JSON.parse(JSON.stringify(s)),order=Object.keys(words)
function random(seed){
  let x=seed
  return ()=>{
    x=x+0x6D2B79F5|0
    let t=Math.imul(x^x>>>15,1|x)
    t=t+Math.imul(t^t>>>7,61|t)^t
    return ((t^t>>>14)>>>0)/4294967296
  }
}
// Players who press what beginners press, in bursts, with a taste for guarding.
function player(rand){
  const keys=[bits.jab,bits.cross,bits.hook,bits.front,bits.high,bits.special,bits.guard|bits.jab]
  let mask=0,left=0
  return (f,foe)=>{
    if(left-->0)return mask
    left=2+Math.floor(rand()*9)
    const roll=rand(),toward=foe.x>f.x?bits.right:bits.left
    if(Math.abs(foe.x-f.x)>1.1&&roll<.62)return mask=toward
    if(roll<.22){left+=8;return mask=bits.guard|(rand()<.4?bits.down:0)}
    if(roll<.30)return mask=rand()<.5?bits.up|toward:toward^3
    if(roll<.42)return mask=0
    return mask=keys[Math.floor(rand()*keys.length)]|(rand()<.3?bits.down:0)
  }
}
function play(seed,a,b){
  const rand=random(seed),players=[player(rand),player(rand)],s=createMatch(a,b),line=[copy(s)],masks=[[0,0]]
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
      put('cue'+i,side.cue?.serial,{word:'cue'})
      if(side.ready&&side.ready!==shown['ready'+i]){list.push({key:'ready'+i,tick,word:'ready'});shown['ready'+i]=side.ready}
      track('hp'+i,side.hp);track('wait'+i,side.wait)
    }
    const id=desk.call?.id||''
    track('call',id)
    if(id&&calls.at(-1)!==id)calls.push(id)
  }
  return {list:list.filter(e=>!e.taken),taken:list.filter(e=>e.taken),flips,calls}
}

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
      if(e.type==='tech')for(const i of [0,1])if(was.fighters.every(f=>f.move!=='held')||was.fighters[i].move==='held')add(i,'tech')
      if(!blows.includes(e))continue
      if(e.counter)add(a,'counter')
      else if(e.punish)add(a,'punish')
      if(!opened&&blows.length===1)add(a,'first')
      // Only the player's own guard is worth a hint, and only if it was up.
      const skill=skills[e.skill],level=skill?.throws?'throws':skill?skill.level:strikes[e.move]?.level
      if(d===seat&&was.fighters[d].move==='guard'&&e.combo===1&&words[level])add(d,level)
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
const still=()=>0,hold=mask=>()=>mask,tap=mask=>n=>n===4?mask:0
{
  const thrown=scene(11,10,{ticks:60},[tap(bits.special),hold(bits.guard)])
  assert.deepEqual([thrown(1).said,thrown(0).said],[['0first','1throws'],['0first']],'only the one whose guard failed is told why')
  const swept=scene(4,10,{ticks:60},[n=>bits.down|(n===4?bits.high:0),hold(bits.guard)])
  assert.deepEqual(swept(1).said,['0first','1low'])
  const both=scene(10,10,{hp:3},[tap(bits.cross),tap(bits.cross)])(0)
  assert.deepEqual([both.said,both.calls.slice(0,3)],[['0counter','1counter'],['ko','double','draw']],'a trade has no first attack')
  assert.deepEqual(scene(8,9,{gap:3,time:20,ticks:180},[still,still])(0).calls,['time','draw','FINAL ROUND'],'a drawn round counts for both')
  const lead=scene(4,10,{gap:3,time:60,ticks:180},[(n,s)=>(s.fighters[1].hp=70,0),still])(0)
  assert.deepEqual(lead.calls,['time','win0'])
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
