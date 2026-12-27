// The practice mode without a browser: the partner, the notes it takes and the list
// of moves to try.
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {stepMatch,wall} from '../src/combat.js'
import {gauge,strikes} from '../src/arsenal.js'
import {bits,maskOfWay,path} from '../src/commands.js'
import {roster} from '../src/roster.js'
import {guide} from '../src/guide.js'
import {finish,player} from '../src/hands.js'
import {movesOf,own} from '../src/kits.js'
import {partnerOf,worth} from '../src/measure.js'
import {createTraining,goals,partners,places} from '../src/training.js'

const all=roster.map(({id})=>id)
const {left,right,up,down,jab,cross,hook,shin,front,high}=bits, toss=bits.throw
// Hold every mask for so many ticks, watch what happens.
function play(t,...presses){
  const seen=[]
  for(const [mask,ticks] of presses)for(let i=0;i<ticks;i++){
    const s=t.step(mask)
    seen.push(s.fighters.map(f=>f.skill||f.move))
  }
  return seen
}
const until=(t,mask,test,limit=700)=>{while(limit-->0)if(test(t.step(mask)))return true;return false}
const did=(seen,seat,move)=>seen.some(moves=>moves[seat]===move)
const close=(t,gap)=>{const [a,b]=t.match.fighters;a.x=-gap/2;b.x=gap/2}
const start=(a,b,options,gap=.95)=>{const t=createTraining(a,b,options);close(t,gap);return t}
// The steps of a list, each as soon as the one before allows it.
function act(t,steps,rise){
  const side=player(t.match,0,{steps},rise)
  while(!side.done)t.step(side.next())
}
// A motion and its button, as fast as fingers are.
const motion=(way,button,face=1)=>path(way).map(([dir,n],i,list)=>[maskOfWay(dir,face)|(i===list.length-1?button:0),n+1])

test('the partner does what the button says',()=>{
  const waits={still:'idle',duck:'squat',guard:'idle',low:'squat'}
  for(const [kind,move] of Object.entries(waits)){
    const t=createTraining(1,4,{partner:kind}),from=t.match.fighters[1].x,seen=play(t,[0,90])
    assert(seen.slice(12).every(moves=>moves[1]===move),kind)
    assert.equal(t.match.fighters[1].x,from,kind+' stays where he is')
  }
  for(const id of all)for(const [kind,move] of [['jab','jab'],['throw','toss'],['jump','airkick']]){
    const t=createTraining(partnerOf(id),id,{partner:kind})
    assert(until(t,0,()=>t.report?.mine===false&&t.report.result==='hit'),kind+' of '+id+' reaches a partner who waits')
    assert(t.report.damage>0)
    // He attacks again and again.
    const {serial}=t.match.fighters[1]
    assert(until(t,0,s=>s.fighters[1].serial>=serial+2),kind+' of '+id+' goes on')
    assert(did(play(t,[0,300]),1,move),kind+' of '+id)
  }
  // He walks back first, from close by he would only jump over my head.
  const crowded=start(1,4,{partner:'jump'},.9)
  assert(until(crowded,0,({fighters:[me,foe]})=>foe.leap===1&&foe.x-me.x>2.2),'room to jump in')
  const cpu=play(createTraining(1,4,{partner:'cpu'}),[0,1200])
  assert(new Set(cpu.map(moves=>moves[1])).size>4,'the CPU fights')
  assert.deepEqual(partners.map(([kind])=>kind).sort(),['cpu','duck','guard','jab','jump','low','skill','still','throw'])
})

test('the partner repeats whichever of his moves is chosen',()=>{
  for(const id of all)for(const {id:skill,name,keys} of movesOf(id)){
    const t=createTraining(partnerOf(id),id,{partner:'skill',skill}),forces=new Set
    let uses=0,serial=-1
    for(let i=0;i<1500&&uses<3;i++){
      const [,foe]=t.step(0).fighters
      if(foe.skill===skill&&foe.serial!==serial){uses++;serial=foe.serial;forces.add(foe.force)}
    }
    assert.equal(uses,3,name+' of '+id+' comes three times')
    assert.equal(forces.size,keys.length>2?3:1,name+' of '+id+' with every button in turn')
  }
})

test('a partner who guards is open to nothing but a throw and what goes over or under',()=>{
  for(const [kind,button,way,result] of [['guard',cross,5,'block'],['low',cross,2,'block'],['guard',front,2,'hit'],['low',front,9,'hit']]){
    const t=start(1,4,{partner:kind},way===9?2.1:.95)
    play(t,[0,20])
    if(way===9)act(t,['airkick'])
    else play(t,[maskOfWay(way)|button,4])
    play(t,[0,40])
    assert.equal(t.report?.result,result,kind+' '+way)
  }
  const t=start(1,4,{partner:'guard'},.9)
  play(t,[0,20],[toss,4],[0,60])
  assert.deepEqual([t.report.name,t.report.result],['잡기','hit'])
  // However fast the blow, he had his hands up in time: it meets no just guard, and who
  // moves first is what the guide measures.
  for(const id of all)for(const key of ['jab','shin','cross','dig']){
    const t=start(id,partnerOf(id),{partner:'guard'},.8)
    play(t,[0,20]);act(t,[key]);play(t,[0,60])
    assert.deepEqual([t.report.result,t.report.lead],['block',worth(id,key,.8).shut.lead],id+' '+key)
  }
})

test('the partner can change in the middle of a match',()=>{
  const t=createTraining(1,4)
  play(t,[0,20])
  const s=t.match
  t.partner='duck'
  play(t,[0,20])
  assert.equal(t.match,s)
  assert.equal(s.fighters[1].move,'squat')
  t.partner='skill';t.skill=movesOf(4).at(-1).id
  assert(until(t,0,s=>s.fighters[1].skill===movesOf(4).at(-1).id),'another of his moves')
})

test('a restart puts both in place and the clock never runs back',()=>{
  const t=createTraining(3,9)
  let {tick}=t.match
  for(const [name] of places){
    t.place=name
    play(t,[right,40],[jab,4],[0,30])
    assert(t.match.tick>tick)
    tick=t.match.tick
    const s=t.restart(),[me,foe]=s.fighters
    assert.equal(s,t.match)
    assert.equal(s.phase,'fight','no introduction in practice')
    // More than the twelve ticks after which the stage stops blending.
    assert(s.tick>tick+12)
    tick=s.tick
    if(name==='middle')assert.equal(me.x,-foe.x)
    else assert.equal(foe.x,name==='left'?-wall:wall)
    assert.equal(Math.sign(foe.x-me.x),name==='left'?-1:1)
    assert.equal(me.face,Math.sign(foe.x-me.x))
    assert.equal(foe.face,-me.face)
    assert(Math.abs(foe.x-me.x)>1)
  }
  assert.equal(t.match.time,60)
})

test('the gauge is full while the switch is on and has to be earned otherwise',()=>{
  const last=movesOf(1).find(m=>m.super),press=t=>play(t,...motion(last.command,cross),[0,360])
  const t=start(1,4)
  for(let i=0;i<2;i++){
    close(t,.95)
    assert(did(press(t),0,last.id),'use '+i)
    assert.equal(t.match.fighters[0].gauge,gauge.full)
  }
  const poor=start(1,4,{free:false})
  assert.equal(poor.match.fighters[0].gauge,0)
  assert(!did(press(poor),0,last.id),'nobody has it for nothing')
  close(poor,.95)
  play(poor,[hook,4],[0,50])
  const {gauge:earned}=poor.match.fighters[0]
  assert(earned>0&&earned<gauge.full,'a blow fills it a little')
  poor.free=true
  play(poor,[0,1])
  assert.equal(poor.match.fighters[0].gauge,gauge.full,'switching it on fills it')
  // Whoever is asked to repeat a move can always do it, the CPU has to earn it.
  assert.equal(createTraining(1,4,{free:false,partner:'jab'}).step(0).fighters[1].gauge,gauge.full)
  assert(createTraining(1,4,{free:false,partner:'cpu'}).step(0).fighters[1].gauge<gauge.full)
})

test('the last exchange is reported from both sides',()=>{
  // The guide measures its numbers on fighter 1.
  const hit=start(4,1)
  play(hit,[cross,4],[0,40])
  assert.deepEqual([hit.report.mine,hit.report.name,hit.report.result],[true,'스트레이트','hit'])
  assert.equal(hit.report.damage,worth(4,'cross').open.damage)
  assert.deepEqual(hit.combo,{hits:1,damage:hit.report.damage})

  const blocked=start(1,4,{partner:'guard'})
  play(blocked,[high,4],[0,50])
  assert.deepEqual([blocked.report.name,blocked.report.result,blocked.report.damage],['하이킥','block',0])
  assert(blocked.report.lead<0,'a blocked high kick loses the turn')
  assert.equal(blocked.combo,null)
  // A move of one's own takes a little health through the guard.
  const chipped=start(1,4,{partner:'guard'},1.8)
  play(chipped,...motion('236',hook),[0,80])
  assert.deepEqual([chipped.report.name,chipped.report.result],['비프탄','block'])
  assert(chipped.report.damage>0&&chipped.report.damage<4)

  const miss=start(1,4,{},2.6)
  play(miss,[front,4],[0,60])
  assert.deepEqual([miss.report.name,miss.report.result,miss.report.lead],['앞차기','miss',null])
  const over=start(1,4,{partner:'duck'})
  play(over,[0,20],[jab,4],[0,40])
  assert.equal(over.report.result,'miss','a jab passes over a crouching partner')

  const taken=createTraining(4,1,{partner:'skill',skill:'beep'})
  assert(until(taken,0,()=>taken.report?.lead!=null))
  assert.deepEqual([taken.report.mine,taken.report.result,taken.report.name],[false,'hit','비프탄'])
  assert(taken.report.lead<0)
  const held=createTraining(1,4,{partner:'jab'})
  assert(until(held,0,s=>s.fighters[1].move==='jab')&&until(held,left,()=>held.report))
  assert.deepEqual([held.report.mine,held.report.name,held.report.damage],[false,'잽',0])
  assert(['block','just'].includes(held.report.result))
  // Which way a grab would have thrown nobody knows before it holds.
  const missed=start(1,4,{},2)
  play(missed,[left|toss,8],[0,60])
  assert.deepEqual([missed.report.name,missed.report.result],['잡기','miss'])
  const freed=createTraining(1,4,{partner:'throw'})
  until(freed,0,s=>s.fighters[0].move==='held')
  play(freed,[0,3],[toss,4],[0,10])
  assert.deepEqual([freed.report.mine,freed.report.name,freed.report.result],[false,'잡기','tech'])
})

// What looks alike is not the same.
test('a move of several parts that has hit is no miss when it ends',()=>{
  for(const id of all)for(const skill of movesOf(id).filter(({grab,hits,shots,air})=>(grab&&!grab.air||hits.length)&&!shots.length&&!air)){
    const t=start(id,partnerOf(id),{},.8),told=[]
    let was=null,met=false
    const side=player(t.match,0,{steps:[skill.id]})
    for(let i=0;i<420;i++){
      t.step(side.done?0:side.next())
      met||=t.match.fx.some(e=>e.tick===t.match.tick&&!e.attacker&&['hit','block'].includes(e.type))
      if(t.report!==was)told.push((was=t.report).result)
    }
    assert(met,id+' '+skill.id+' reaches somebody close by')
    assert(!told.includes('miss'),id+' '+skill.id+' is told as '+told.join())
    assert.notEqual(t.report.lead,null,id+' '+skill.id+' ends without a word on who moves first')
  }
})

test('nothing is ticked that was not done',()=>{
  const ticks=(t,...presses)=>{play(t,...presses);return [...t.landed].sort()}
  for(const id of all){
    const t=createTraining(id,partnerOf(id),{partner:'throw'})
    until(t,0,s=>s.fighters[0].move==='held')
    assert.deepEqual(ticks(t,[0,3],[toss,4],[0,40]),['tech'],'a broken grab of '+id+' is no step back')
  }
  // A blow into thin air is none, a motion that comes out is done.
  assert.deepEqual(ticks(start(1,4,{},4),[front,4],[0,60]),[])
  assert.deepEqual(ticks(start(1,4,{},4),...motion('623',front),[0,90]),['reboot'])
  // The same buttons are only a combo if the blows connect.
  const [first]=guide(1).combos,slow=start(1,8)
  for(const step of first.steps){close(slow,.95);act(slow,[step]);play(slow,[0,80])}
  assert(!slow.landed.has(first.key),'one after the other is no combo')
  const quick=start(1,8,{},1)
  act(quick,first.steps);play(quick,[0,60])
  assert(quick.landed.has(first.key))
  // The partner jumps over somebody who jumps on the spot.
  for(const place of ['left','right'])for(let late=0;late<30;late+=3){
    const t=createTraining(1,4,{partner:'jump',place})
    until(t,0,s=>s.fighters[1].leap===1)
    assert(!ticks(t,[0,late],[up,6],[0,60]).includes('across'),place+' '+late)
  }
  // Whoever lets go after the first blow has not guarded the others by himself.
  const t=createTraining(4,1,{partner:'skill',skill:'floppy'})
  until(t,0,s=>s.fighters[1].skill==='floppy')
  until(t,down|left,()=>t.landed.size)
  assert.deepEqual(ticks(t,[0,60]),['low'])
})

test('a counter and an opening are named',()=>{
  // A long windup is struck before it lands, a blocked rush after it is over.
  const answers=(skill,wait,button,flag)=>Array.from({length:45},(_,i)=>2*i).some(late=>{
    const t=createTraining(4,1,{partner:'skill',skill})
    until(t,0,s=>s.fighters[1].skill===skill)
    play(t,[wait,late],[0,1],[button,4],[0,40])
    return t.report?.mine&&t.report[flag]
  })
  assert(answers('enter',0,front,'counter'))
  assert(answers('reboot',left,front,'punish'))
})

// The report plays the rest of the exchange on a copy. Here both sides press a button
// over and over instead, and the match tells who gets to move first.
test('who can move first is true to the tick',()=>{
  // First tick on which this side starts something new, wishing for a throw, which no
  // strike can be cancelled into.
  function free(match,seat){
    const s=structuredClone(match),{serial}=s.fighters[seat]
    for(let i=1;i<300;i++){
      const wish=i%2?toss:0
      stepMatch(s,seat?[0,wish]:[wish,0])
      if(s.fighters[seat].serial>serial)return i
    }
  }
  const told={}
  for(const [step,kind,gap=.9,rise] of [['front','still'],['front','guard'],['high','guard'],['upper','guard'],['lowkick','low'],
    ['sweep','low'],['cross','guard'],['hook','still'],['airkick','still',1.7,30],['airkick','guard',1.7,30],['throw','still'],['high','still'],
    ['reboot:0','guard'],['boot:0','still'],['beep:0','guard',2.4]]){
    const t=start(1,4,{partner:kind},gap)
    const side=player(t.match,0,{steps:[step],at:10},rise)
    for(let i=0;i<240&&t.report?.lead==null;i++)t.step(side.next())
    assert(t.report,step+' against '+kind+' does nothing')
    told[step+' '+kind]=t.report.lead
    assert.equal(t.report.lead,free(t.match,1)-free(t.match,0),step+' against '+kind)
  }
  assert(told['high guard']<told['cross guard']&&told['front still']>0,JSON.stringify(told))
})

test('combos are counted and the best one survives a restart',()=>{
  const {steps}=guide(1).combos[0],t=start(1,8,{},1)
  act(t,steps)
  play(t,[0,70])
  assert.equal(t.combo.hits,steps.length)
  const best=t.best
  assert.equal(best.damage,t.combo.damage)
  assert(t.inputs.length&&t.landed.size)
  const reached=[...t.landed]
  t.restart()
  assert.deepEqual(t.inputs,[],'a new attempt starts with an empty input history')
  assert.equal(t.report,null)
  assert.equal(t.combo,null)
  assert.deepEqual([...t.landed],reached)
  assert.equal(t.best,best)
  close(t,.95)
  play(t,[jab,4],[0,60])
  assert.equal(t.combo.hits,1)
  assert.equal(t.best,best)
})

// Every line of the list gets its mark when the move is played as the guide shows it,
// and not before.
test('every move on the list can be ticked off',()=>{
  // The spinning kick of fighter 1 comes low enough for the smallest.
  const defence={guard:['jab',left],low:['floppy',down|left],duck:['jab',down]}
  for(const id of all){
    const book=guide(id),foe=partnerOf(id)
    const entries=new Map([...book.moves.flatMap(move=>[move,...move.parts]),...book.combos,...book.blows.flatMap(({moves})=>moves),...book.rules].map(entry=>[entry.key,entry]))
    const keys=goals(id).flatMap(({list})=>list.map(({key})=>key))
    assert.equal(new Set(keys).size,keys.length,'one key each for '+id)
    assert.equal(keys.length,entries.size)
    for(const key of keys){
      const name=id+' '+key,landed=new Set
      if(defence[key]){
        const [blow,mask]=defence[key],t=createTraining(id,key==='low'?1:foe,{partner:key==='low'?'skill':blow,skill:blow,landed})
        // Whoever holds back too early only walks away.
        if(mask===left)until(t,0,s=>s.fighters[1].move===blow)
        assert(until(t,mask,()=>landed.has(key)),name)
        continue
      }
      if(key==='just'||key==='tech'){
        const [kind,mask]=key==='just'?['jab',left]:['throw',toss]
        const worked=Array.from({length:12},(_,late)=>late).some(late=>{
          const t=createTraining(id,foe,{partner:kind,landed})
          until(t,0,s=>key==='just'?s.fighters[1].move==='jab':s.fighters[0].move==='held')
          play(t,[0,late],[mask,4],[0,20])
          return landed.has(key)
        })
        assert(worked,name)
        continue
      }
      if(key==='antiair'){
        const worked=Array.from({length:10},(_,i)=>20+i).some(leap=>{
          const t=createTraining(id,foe,{partner:'jump',landed})
          until(t,0,s=>s.fighters[1].leap>leap)
          play(t,[down|hook,4],[0,20])
          return landed.has(key)
        })
        assert(worked,name)
        continue
      }
      const scene=finish(entries.get(key).scene())
      assert(scene,name+' has no scene')
      const {me,gap,rise}=scene,[skill]=(scene.foe.steps?.[0]||'').split(':')
      if(own(scene.foe.id,skill)){
        // It takes a partner who shoots, for instance, and an answer in time.
        const worked=Array.from({length:32},(_,i)=>i*2).some(late=>{
          const t=createTraining(id,scene.foe.id,{partner:'skill',skill,landed})
          close(t,gap)
          until(t,0,s=>s.fighters[1].skill===skill)
          play(t,[0,late])
          act(t,me.steps,rise)
          play(t,[0,60])
          return landed.has(key)
        })
        assert(worked,name)
        continue
      }
      const t=createTraining(id,scene.foe.id,{landed,partner:scene.foe.steps?.[0]==='ward'?'guard':'still'})
      close(t,gap)
      const side=player(t.match,0,me,rise)
      for(let i=0;i<20;i++){t.step(side.next());assert.equal(landed.size,0,name+' too early')}
      for(let i=0;i<500&&!landed.has(key);i++)t.step(side.next())
      assert(landed.has(key),name)
    }
  }
})

test('the input log joins what belongs together',()=>{
  const arrows=['','↙','↓','↘','←','','→','↖','↑','↗']
  const log=(...presses)=>{
    const t=createTraining(1,4)
    play(t,...presses)
    return t.inputs.map(({dir,buttons,move,apart})=>(apart?'| ':'')+[arrows[dir],...buttons].filter(Boolean).join('+')+(move?'='+move:'')).reverse().join(' ')
  }
  assert.equal(log([down,5],[down|hook,4],[0,4]),'↓+hook')
  assert.equal(log([up,2],[up|right,4],[0,40],[front,4]),'↑ ↗ | front')
  assert.equal(log([right,3],[0,3],[right,3],[0,3]),'→ →','a dash is two presses')
  assert.equal(log([jab,3],[0,3],[jab,3]),'jab jab')
  assert.equal(log(...motion('236',cross),[0,3]),'↓ ↘ →+cross=비프탄','the name of what came of it')
  assert.equal(log([left,3],[left|toss,3]),'←+throw')
  assert.equal(log([down,3],[down|jab,3],[down,3],[down|front,3]),'↓+jab ↓+front')
  assert.equal(log([jab|shin,3]),'jab+shin')
  const t=createTraining(1,4)
  play(t,...Array.from({length:90},(_,i)=>[i%2?jab:0,2]))
  assert(t.inputs.length<=18,'it stays short')
})

test('the notes never change the match',()=>{
  // The same buttons lead to the same match, with and without the notebook.
  const t=createTraining(5,7,{free:false,partner:'still'}),s=structuredClone(t.match)
  let seed=7
  for(let i=0;i<900;i++){
    if(i%7===0)seed=Math.imul(seed,48271)>>>0
    const mask=seed>>>3&2047
    // The partner of the notebook has a full gauge at all times.
    s.fighters[1].gauge=gauge.full
    t.step(mask)
    stepMatch(s,[mask,0])
  }
  s.fighters[1].gauge=gauge.full
  assert.deepEqual(t.match,s)
})
