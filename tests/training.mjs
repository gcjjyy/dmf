// The practice mode without a browser: the partner, the notes it takes and the
// list of moves to try.
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {bits,wall,cooldownFrames,stepMatch} from '../src/combat.js'
import {roster} from '../src/roster.js'
import {guide} from '../src/guide.js'
import {plan,partner,player} from '../src/demo.js'
import {createTraining,goals,keyOf,partners,places} from '../src/training.js'

const all=roster.map(({id})=>id)
const {left,right,up,down,guard,jab,cross,hook,front,high,special}=bits
// Hold every mask for so many ticks, watch what happens.
function play(t,...presses){
  const seen=[]
  for(const [mask,ticks] of presses)for(let i=0;i<ticks;i++){
    const s=t.step(mask)
    seen.push(s.fighters.map(f=>f.move))
  }
  return seen
}
const until=(t,mask,test,limit=600)=>{while(limit-->0)if(test(t.step(mask)))return true;return false}
const did=(seen,seat,move)=>seen.some(moves=>moves[seat]===move)
const close=(t,gap)=>{const [a,b]=t.match.fighters;a.x=-gap/2;b.x=gap/2}
const start=(a,b,options,gap=.95)=>{const t=createTraining(a,b,options);close(t,gap);return t}
// Press the buttons of a list, each as soon as the blow before it touched.
function act(t,steps,rise){
  const script=player(t.match,0,{steps},rise)
  while(!script.done)t.step(script.next())
}

test('the partner does what the button says',()=>{
  const waits={still:'idle',duck:'squat',guard:'guard',low:'guard'}
  for(const [kind,move] of Object.entries(waits)){
    const seen=play(createTraining(1,4,{partner:kind}),[0,90])
    assert(seen.slice(10).every(moves=>moves[1]===move),kind)
  }
  const low=createTraining(1,4,{partner:'low'})
  play(low,[0,30])
  assert(low.match.fighters[1].low>0)
  for(const id of all)for(const [kind,move] of [['jab','jab'],['throw','toss'],['special','special'],['jump','airkick']]){
    const t=createTraining(partner(id),id,{partner:kind})
    assert(until(t,0,()=>t.report?.mine===false&&t.report.result==='hit'),kind+' of '+id+' reaches a partner who waits')
    assert.equal(t.report.damage>0,true)
    // It attacks again and again.
    const {serial}=t.match.fighters[1]
    assert(until(t,0,s=>s.fighters[1].serial>=serial+2),kind+' of '+id+' goes on')
    assert(did(play(t,[0,300]),1,move))
  }
  // He walks back first, from close by he would only jump over my head.
  const crowded=start(1,4,{partner:'jump'},.9)
  assert(until(crowded,0,({fighters:[me,foe]})=>foe.leap===1&&foe.x-me.x>2.2),'room to jump in')
  const cpu=play(createTraining(1,4,{partner:'cpu'}),[0,600])
  assert(new Set(cpu.map(moves=>moves[1])).size>4,'the CPU fights')
  assert.deepEqual(partners.map(([kind])=>kind).sort(),['cpu','duck','guard','jab','jump','low','special','still','throw'])
})

test('the partner can change in the middle of a match',()=>{
  const t=createTraining(1,4)
  play(t,[0,20])
  const s=t.match
  t.partner='duck'
  play(t,[0,20])
  assert.equal(t.match,s)
  assert.equal(s.fighters[1].move,'squat')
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

test('the signature move is free while the switch is on',()=>{
  const t=start(1,4,{})
  for(let i=0;i<4;i++){
    assert(did(play(t,[special,4],[0,96]),0,'special'),'use '+i)
    assert.equal(t.match.fighters[0].cooldown,0)
  }
  t.free=false
  play(t,[special,4],[0,96])
  assert(t.match.fighters[0].cooldown>cooldownFrames-101)
  assert(!did(play(t,[special,4],[0,60]),0,'special'))
  t.free=true
  play(t,[0,1])
  assert(did(play(t,[special,4],[0,10]),0,'special'),'switching it on clears the wait')
  const cpu=createTraining(1,4,{partner:'cpu'})
  for(const f of cpu.match.fighters)f.cooldown=90
  play(cpu,[0,20])
  assert.equal(cpu.match.fighters[0].cooldown,0)
  assert(cpu.match.fighters[1].cooldown>0,'the CPU has to wait as in a match')
})

test('the last exchange is reported from both sides',()=>{
  // The guide measures its numbers on fighter 1.
  const hit=start(4,1)
  play(hit,[cross,4],[0,40])
  assert.deepEqual([hit.report.mine,hit.report.name,hit.report.result],[true,'스트레이트','hit'])
  assert.equal(hit.report.damage,guide(4).groups[0].moves.find(({id})=>id==='cross').damage)
  assert.deepEqual(hit.combo,{hits:1,damage:hit.report.damage})

  const blocked=start(1,4,{partner:'guard'})
  play(blocked,[high,4],[0,50])
  // A heavy blow takes a little health even so, and the combo is none.
  assert.deepEqual([blocked.report.name,blocked.report.result,blocked.report.damage],['하이킥','block',1])
  assert(blocked.report.lead<0,'a blocked high kick loses the turn')
  assert.equal(blocked.combo,null)

  const miss=start(1,4,{},2.6)
  play(miss,[front,4],[0,60])
  assert.deepEqual([miss.report.name,miss.report.result,miss.report.lead],['앞차기','miss',null])
  const over=start(1,4,{partner:'duck'})
  play(over,[0,20],[jab,4],[0,40])
  assert.equal(over.report.result,'miss','a jab passes over a crouching partner')

  const taken=createTraining(1,4,{partner:'special'})
  assert(until(taken,0,()=>taken.report))
  assert.deepEqual([taken.report.mine,taken.report.result],[false,'hit'])
  assert.equal(taken.report.name,guide(4).skill.name)
  assert(taken.report.lead<0)
  // Fighter 8 has a short version of the signature move with a name of its own.
  const [{name:short}]=guide(8).skill.forms
  for(const [ticks,gap,name,result] of [[4,.9,short,'hit'],[4,2,short,'miss'],[30,2,guide(8).skill.name,'hit']]){
    const pressed=start(8,4,{},gap)
    play(pressed,[special,ticks],[0,70])
    assert.deepEqual([pressed.report.name,pressed.report.result],[name,result])
  }
  const held=createTraining(1,4,{partner:'jab'})
  assert(until(held,guard,()=>held.report))
  assert.deepEqual([held.report.mine,held.report.name,held.report.result,held.report.damage],[false,'잽','block',0])
  // The shoulder of 하늘소 goes through a jab, but not for nothing.
  const pushed=createTraining(1,2,{partner:'special'})
  assert(until(pushed,0,({fighters:[,foe]})=>foe.move==='special'&&foe.frame>3)&&until(pushed,jab,()=>pushed.report?.result==='armor'))
  assert(pushed.report.mine&&pushed.report.damage>0)
  // Which way a grab would have thrown nobody knows before it holds.
  const missed=start(1,4,{},2)
  play(missed,[left|guard|jab,8],[0,60])
  assert.deepEqual([missed.report.name,missed.report.result],['잡기','miss'])
  const freed=createTraining(1,4,{partner:'throw'})
  until(freed,0,s=>s.fighters[0].move==='held')
  play(freed,[0,3],[guard|jab,4],[0,10])
  assert.deepEqual([freed.report.mine,freed.report.name,freed.report.result],[false,'잡기','tech'])
})

// What looks alike is not the same. Each of these once ticked a row that nobody had played.
test('nothing is ticked that was not done',()=>{
  const ticks=(t,...presses)=>{play(t,...presses);return [...t.landed].sort()}
  for(const id of all){
    const t=createTraining(id,partner(id),{partner:'throw'})
    until(t,0,s=>s.fighters[0].move==='held')
    assert.deepEqual(ticks(t,[0,3],[guard|jab,4],[0,40]),['tech'],'a broken grab of '+id+' is no step back')
  }
  // The signature move into thin air, a kick or a grab after it has run out.
  for(const [id,mask] of [[1,front],[9,guard|jab]])for(const wait of [30,56,60,64,70])
    assert.deepEqual(ticks(start(id,partner(id),{},4.2),[special,4],[0,wait],[mask,4],[0,60]),[],id+' '+wait)
  // It connects and the kick goes on with it: a combo, but no answer to a guard.
  const rush=start(1,4,{})
  act(rush,['special','front'])
  assert.deepEqual(ticks(rush,[0,40]),['front','special'])
  // The partner jumps over somebody who jumps on the spot.
  for(const place of ['left','right'])for(let late=0;late<30;late+=3){
    const t=createTraining(1,4,{partner:'jump',place})
    until(t,0,s=>s.fighters[1].leap===1)
    assert(!ticks(t,[0,late],[up,6],[0,60]).includes('across'),place+' '+late)
  }
  // Three buttons are not one button three times, and the first combo needs that one.
  const mixed=start(1,9,{},.8)
  act(mixed,['jab','cross','hook','special'])
  assert.deepEqual(ticks(mixed,[0,60]),['cross','hook','jab','special'])
  const same=start(1,9,{},.8)
  act(same,['jab','jab','jab','special'])
  assert.deepEqual(ticks(same,[0,60]),['cross','hook','jab','jab jab jab special','special','string'])
  // Whoever lets go after the first blow has not guarded the others by himself.
  for(const id of [1,3]){
    const t=createTraining(4,id,{partner:'special'})
    until(t,down|guard,()=>t.landed.size)
    assert.deepEqual(ticks(t,[0,90]),['low'],'let go against '+id)
  }
})

// The armour of 하늘소 takes a blow in the very tick in which his shoulder
// launches its owner. By then that move is over, its name must not be lost.
test('two blows in one tick are both reported',()=>{
  const trades=(me,foe,kind,mine)=>Array.from({length:90},(_,wait)=>wait).some(wait=>{
    const t=createTraining(me,foe,{partner:kind})
    until(t,0,s=>s.fighters[1].move===kind)
    for(let i=0;i<wait+24;i++){
      const s=t.step(i>=wait&&i<wait+4?mine:0),now=s.fx.filter(e=>e.tick===s.tick).map(e=>e.type)
      if(!now.includes('armor')||!now.includes('hit'))continue
      const names=[me,foe].map(id=>guide(id).skill.name).concat('잽','스트레이트','훅')
      assert(names.includes(t.report.name)&&['hit','armor'].includes(t.report.result),JSON.stringify(t.report))
      return true
    }
  })
  assert([jab,cross,hook].every(button=>trades(1,2,'special',button)),'my blow and his shoulder')
  assert(trades(2,1,'jab',special),'my shoulder and his jab')
})

test('a counter and an opening are named',()=>{
  // A long windup is struck before it lands, a blocked rush after it is over.
  const answers=(foe,wait,button,flag)=>Array.from({length:45},(_,i)=>2*i).some(late=>{
    const t=createTraining(4,foe,{partner:'special'})
    until(t,0,s=>s.fighters[1].move==='special')
    play(t,[wait,late],[0,1],[button,4],[0,40])
    return t.report?.mine&&t.report[flag]
  })
  assert(answers(6,0,front,'counter'))
  assert(answers(1,guard,front,'punish'))
})

// The report plays the rest of the exchange on a copy. Here both sides press a
// button over and over instead, and the match tells who gets to move first.
test('who can move first is true to the tick',()=>{
  // First tick on which this side starts something new, wishing for a throw,
  // which no strike can be cancelled into.
  function free(match,seat){
    const s=structuredClone(match),{serial}=s.fighters[seat]
    for(let i=1;i<300;i++){
      const wish=i%2?guard|jab:0
      stepMatch(s,seat?[0,wish]:[wish,0])
      if(s.fighters[seat].serial>serial)return i
    }
  }
  const told={}
  for(const [step,kind] of [['front','still'],['front','guard'],['high','guard'],['upper','guard'],['lowkick','low'],
    ['sweep','low'],['cross','guard'],['hook','still'],['airkick','still'],['airkick','guard'],['throw','still'],['high','still']]){
    const {rise,gap}=plan(1,step),t=start(1,4,{partner:kind},rise?gap:.9)
    const script=player(t.match,0,{steps:[step],at:10},rise)
    for(let i=0;i<200&&t.report?.lead==null;i++)t.step(script.next())
    told[step+' '+kind]=t.report.lead
    assert.equal(t.report.lead,free(t.match,1)-free(t.match,0),step+' against '+kind)
  }
  assert(told['high guard']<told['cross guard']&&told['front still']>0,JSON.stringify(told))
})

test('combos are counted and the best one survives a restart',()=>{
  const t=start(1,4,{},plan(1,'string',4).gap)
  act(t,['jab','jab','jab'])
  play(t,[0,70])
  assert.equal(t.combo.hits,3)
  const best=t.best
  assert.equal(best.damage,t.combo.damage)
  t.restart();close(t,.95)
  play(t,[jab,4],[0,60])
  assert.equal(t.combo.hits,1)
  assert.equal(t.best,best)
})

// Every line of the list gets its mark when the move is played as the guide
// shows it, and not before.
test('every move on the list can be ticked off',()=>{
  // Fighter 9 goes for the legs.
  const defence={guard:['jab',guard],low:['special',down|guard,9],duck:['jab',down]}
  const guarded=row=>!!row.steps||row==='again'
  for(const id of all){
    const book=guide(id),foe=partner(id)
    const entries=[book.skill,...book.skill.forms.filter(({row})=>row!=='special'),...book.combos,...book.groups.flatMap(({moves})=>moves)]
    const keys=goals(id).flatMap(({list})=>list.map(({key})=>key))
    assert.equal(new Set(keys).size,keys.length,'one key each for '+id)
    assert.equal(keys.length,entries.length)
    for(const entry of entries){
      const row=entry===book.skill?'special':entry.row,key=keyOf({row}),name=id+' '+key
      assert(keys.includes(key),name)
      const landed=new Set
      if(defence[key]){
        const [kind,mask,other=foe]=defence[key],t=createTraining(id,other,{partner:kind,landed})
        assert(until(t,mask,()=>landed.has(key)),name)
        continue
      }
      if(key==='just'||key==='tech'){
        const [kind,mask]=key==='just'?['jab',guard]:['throw',guard|jab]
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
        const t=createTraining(id,foe,{partner:'jump',landed})
        until(t,0,s=>s.fighters[1].leap>23)
        play(t,[down|hook,4],[0,20])
        assert(landed.has(key),name)
        continue
      }
      const {me,foe:{hold},gap:apart,rise,middle=0}=plan(id,row),t=createTraining(id,foe,{landed,partner:guarded(row)?'guard':'still'})
      // Nobody walks in here, so begin where he would have got to.
      const gap=hold?.includes('right')?1.2:apart
      const [a,b]=t.match.fighters
      a.x=Math.max(-wall,middle-gap/2);b.x=a.x+gap
      const script=player(t.match,0,me,rise)
      for(let i=0;i<20;i++){t.step(script.next());assert.equal(landed.size,0,name+' too early')}
      for(let i=0;i<260&&!landed.has(key);i++)t.step(script.next())
      assert(landed.has(key),name)
    }
  }
  // Fighter 8 again: a combo that ends in the electricity is not done with the palm, nor the other way round.
  const {name,forms:[palm]}=guide(8).skill
  for(const [steps,key,blow] of [[['hook','upper','special'],'hook upper special+',palm.name],[['cross','hook','special+'],'cross hook special',name]]){
    const t=start(8,1,{},.9)
    act(t,steps)
    play(t,[0,60])
    assert.deepEqual([t.report.name,t.report.result],[blow,'hit'])
    assert(!t.landed.has(key),key)
  }
})

test('the input log joins what belongs together',()=>{
  const log=(...presses)=>{
    const t=createTraining(1,4)
    play(t,...presses)
    return t.inputs.map(({keys})=>keys.join('+'))
  }
  assert.deepEqual(log([down,5],[down|hook,4],[0,4]),['down+hook'])
  assert.deepEqual(log([up,2],[up|right,4],[0,40],[front,4]),['front','up+right'])
  assert.deepEqual(log([right,3],[0,3],[right,3],[0,3]),['right','right'],'a dash is two presses')
  assert.deepEqual(log([jab,3],[0,3],[jab,3]),['jab','jab'])
  assert.deepEqual(log([guard,6],[guard|jab,3]),['throw'])
  assert.deepEqual(log([guard|jab,3]),['throw'])
  assert.deepEqual(log([left,3],[left|guard|jab,3]),['left+throw'])
  assert.deepEqual(log([down,4],[down|guard,20]),['down+guard'])
  assert.deepEqual(log([down,3],[down|jab,3],[down,3],[down|front,3]),['down+front','down+jab'])
  assert(log(...Array.from({length:60},(_,i)=>[i%2?jab:0,2])).length<=12,'it stays short')
})

test('the notes never change the match',()=>{
  // The same buttons lead to the same match, with and without the notebook.
  const t=createTraining(5,7,{free:false,partner:'still'}),s=structuredClone(t.match)
  let seed=7
  for(let i=0;i<900;i++){
    if(i%7===0)seed=Math.imul(seed,48271)>>>0
    const mask=seed>>>3&2047
    t.step(mask)
    stepMatch(s,[mask,0])
  }
  assert.deepEqual(t.match,s)
})
