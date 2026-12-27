import assert from 'node:assert/strict'
import {test} from 'node:test'
import {roster} from '../src/roster.js'
import {chapters,ending,storyTitle} from '../src/story-script.js'

const ids=roster.map(f=>f.id)
const chapterLimits={title:16,story:12,stakes:42}
const endingLimits={title:24,summary:60}
function checkText(page,limits,where){
  for(const [key,max] of Object.entries(limits)){
    const line=page[key],label=where+' '+key
    assert.equal(typeof line,'string',label)
    assert.equal(line.trim(),line,label)
    assert.ok(line.length>0&&line.length<=max,label+' ('+line.length+'/'+max+')')
    assert.match(line,/[가-힣]/u,label)
    assert.doesNotMatch(line,/[\r\n“”‘’"'?!]/u,label)
  }
}

test('every fighter has six distinct opponents and a personal ending',()=>{
  assert.equal(storyTitle,'월드 서킷')
  assert.equal(ids.length,12)
  const byStage=Array.from({length:6},()=>new Set())
  const stakes=new Set(),summaries=new Set(),endings=new Set(),stories=new Set()
  for(const {id,name} of roster){
    const route=chapters(id)
    stories.add(route[0].story)
    assert.equal(route.length,6,name)
    assert.equal(new Set(route.map(c=>c.rival)).size,6,name)
    assert.equal(new Set(route.map(c=>c.title)).size,6,name)
    for(const [i,page] of route.entries()){
      assert.deepEqual(Object.keys(page).sort(),['rival','round','stakes','story','title'])
      assert.equal(page.story,route[0].story)
      assert.ok(ids.includes(page.rival)&&page.rival!==id,name)
      byStage[i].add(page.rival)
      checkText(page,chapterLimits,name+' '+(i+1))
      stakes.add(page.stakes)
      assert.equal(page.round,['64강','32강','16강','8강','준결승','결승'][i])
    }
    const end=ending(id)
    assert.deepEqual(Object.keys(end).sort(),['story','summary','title'])
    assert.equal(end.story,route[0].story)
    checkText(end,endingLimits,name+' ending')
    endings.add(end.title)
    summaries.add(end.summary)
  }
  // Each fighter also gets a turn as the last opponent and in every earlier role.
  for(const rivals of byStage)assert.equal(rivals.size,ids.length)
  assert.equal(stories.size,12)
  assert.equal(endings.size,ids.length)
  assert.equal(summaries.size,ids.length)
  assert.equal(stakes.size,ids.length*6)
})

test('reading a route again returns the original match and championship details',()=>{
  const route=chapters(1),end=ending(1)
  route[0].title=''
  end.title=''
  end.summary=''
  assert.ok(chapters(1)[0].title)
  assert.ok(ending(1).title)
  assert.ok(ending(1).summary)
})

test('invalid fighter IDs cannot select a route',()=>{
  for(const id of [undefined,null,0,-1,13,1.5,'1',NaN]){
    assert.throws(()=>chapters(id),RangeError)
    assert.throws(()=>ending(id),RangeError)
  }
})
