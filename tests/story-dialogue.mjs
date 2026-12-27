import assert from 'node:assert/strict'
import {test} from 'node:test'
import {dialogue,finale,speaker,unfoldLines} from '../src/story-dialogue.js'
import {chapters} from '../src/story-script.js'
import {novelsA} from '../src/novel-a.js'
import {novelsB} from '../src/novel-b.js'

const novels={...novelsA,...novelsB}
const moods=['neutral','smile','angry','shock','sad','think']
test('the three decisions make both finales reachable',()=>{
  assert.deepEqual(Array.from({length:8},(_,i)=>finale(i.toString(2).padStart(3,'0'))),[0,0,0,1,0,1,1,1])
})
test('every choice in all twelve routes has a reaction and consequences in a later city',()=>{
  assert.equal(Object.keys(novels).length,12)
  const endings=new Set()
  for(let hero=1;hero<=12;hero++){
    const novel=novels[hero],route=chapters(hero),picks=[],later=new Set()
    assert.equal(novel.bouts.length,6)
    for(const [i,{pre,post}] of novel.bouts.entries()){
      const prompts=pre.filter(item=>item.pick!==undefined)
      assert.equal(prompts.length,1-i%2,hero+' stage '+i)
      if(prompts.length){
        const {pick,options}=prompts[0]
        assert.equal(pick,i/2)
        assert.equal(new Set(options).size,2)
        assert.ok(options.every(o=>o.trim()&&o.length<=40))
        assert.ok(pre.slice(pre.indexOf(prompts[0])+1).some(item=>item.if===pick))
        picks.push(pick)
      }
      for(const item of [...pre,...post]){
        if(item.if===undefined)continue
        assert.ok(picks.includes(item.if))
        assert.ok(item.a.length&&item.b.length)
        assert.notDeepEqual(item.a,item.b)
        if(item.if*2<i)later.add(item.if)
      }
    }
    assert.equal(later.size,3,'missing later consequence for '+hero)
    assert.equal(novel.endings.length,2)
    assert.equal(new Set(novel.titles).size,2)
    for(const lines of novel.endings)endings.add(JSON.stringify(lines))
    for(let mask=0;mask<8;mask++){
      const choices=mask.toString(2).padStart(3,'0')
      for(let i=0;i<7;i++)for(const phase of i===6?['end']:['pre','post']){
        const {lines,history}=dialogue(novel,{index:i,phase,choices,route})
        const context=hero+' '+i+' '+phase
        assert.equal(history.length,0)
        const spoken=lines.filter(line=>line.pick===undefined)
        assert.ok(spoken.length>=({pre:6,post:3,end:5})[phase],context)
        for(const line of spoken){
          assert.ok(typeof line==='string'||Array.isArray(line),context)
          const {who,text,mood}=speaker(line,hero,route[Math.min(i,5)].rival)
          if(typeof who==='number')assert.ok(Number.isInteger(who)&&who>=1&&who<=12)
          if(Array.isArray(line))assert.ok(moods.includes(mood),context+' '+mood)
          assert.ok(text?.trim()&&text.length<=90,context+' '+text)
        }
      }
    }
  }
  assert.equal(endings.size,24)
})
test('old checkpoints get the missed decisions, without making them again on a rematch',()=>{
  const route=chapters(1),at={index:5,phase:'pre',choices:'',route}
  assert.deepEqual(dialogue(novels[1],at).history.map(h=>h.memory),[0,2,4])
  assert.equal(dialogue(novels[1],{...at,choices:'010'}).history.length,0)
  assert.deepEqual(unfoldLines([{if:1,a:['a'],b:['b']}],'01'),['b'])
})
