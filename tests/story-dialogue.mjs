import assert from 'node:assert/strict'
import {test} from 'node:test'
import {dialogue,finale,partner,speaker,unfoldLines} from '../src/story-dialogue.js'
import {chapters} from '../src/story-script.js'
import {novelsA} from '../src/novel-a.js'
import {novelsB} from '../src/novel-b.js'

const novels={...novelsA,...novelsB}
const moods=['neutral','smile','angry','shock','sad','think']
test('the three decisions make both finales reachable',()=>{
  assert.deepEqual(Array.from({length:8},(_,i)=>finale(i.toString(2).padStart(3,'0'))),[0,0,0,1,0,1,1,1])
})
test('a change of mind in New York is remembered even when the ending title stays the same',()=>{
  for(const novel of Object.values(novels)){
    for(const pair of ['00','11']){
      const read=last=>dialogue(novel,{index:6,phase:'end',choices:pair+last}).lines
      assert.notDeepEqual(read('0'),read('1'),novel.story+' '+pair)
    }
  }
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
        assert.ok(spoken.length>=({pre:8,post:3,end:6})[phase],context)
        if(phase==='pre'){
          for(const side of ['h','r']){
            assert.ok(spoken.some(l=>Array.isArray(l)&&l[0]===side),context+' missing fighter '+side)
          }
        }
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

test('the opponent enters when speaking and both fighters are in frame for the ring call',()=>{
  const lines=['독백',['h','난 준비됐어.'],['r','그럼 봐.'],['h','말해.'],[5,'어제 도착했어.'],'기억',['감독','들리나?'],{faceoff:true}]
  const shots=lines.map((_,i)=>partner(lines,i,1,3,'pre'))
  assert.deepEqual(shots,[null,null,3,3,5,5,null,3])
  assert.equal(partner(lines,0,1,3,'post'),3)
  assert.equal(partner(lines,0,1,3,'end'),null)
})
