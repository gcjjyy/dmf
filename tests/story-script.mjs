import assert from 'node:assert/strict'
import {test} from 'node:test'
import {roster} from '../src/roster.js'
import {chapters,ending,storyTitle} from '../src/story-script.js'

const ids=roster.map(f=>f.id)
const chapterLimits={title:16,scene:90,foe:50,hero:50,after:78,loss:44}
const endingLimits={title:16,scene:120,hero:50}
function checkText(page,limits,where){
  for(const [key,max] of Object.entries(limits)){
    const line=page[key],label=where+' '+key
    assert.equal(typeof line,'string',label)
    assert.equal(line.trim(),line,label)
    assert.ok(line.length>0&&line.length<=max,label+' ('+line.length+'/'+max+')')
    assert.match(line,/[가-힣]/u,label)
    if(key==='foe'||key==='hero')assert.doesNotMatch(line,/^["'“‘「]|["'”’」]$/u,label)
  }
}

test('every fighter has six distinct opponents and a personal ending',()=>{
  assert.equal(storyTitle,'월드 서킷')
  assert.equal(ids.length,12)
  const byStage=Array.from({length:6},()=>new Set())
  const lines=new Set(),endings=new Set(),stories=new Set(),scenes=new Set()
  for(const {id,name} of roster){
    const route=chapters(id)
    stories.add(route[0].story)
    assert.equal(route.length,6,name)
    assert.equal(new Set(route.map(c=>c.rival)).size,6,name)
    assert.equal(new Set(route.map(c=>c.title)).size,6,name)
    for(const [i,page] of route.entries()){
      scenes.add(page.scene)
      assert.ok(ids.includes(page.rival)&&page.rival!==id,name)
      byStage[i].add(page.rival)
      checkText(page,chapterLimits,name+' '+(i+1))
      lines.add(page.foe)
      lines.add(page.hero)
    }
    const end=ending(id)
    checkText(end,endingLimits,name+' ending')
    endings.add(end.title)
    lines.add(end.hero)
  }
  // Each fighter also gets a turn as the last opponent and in every earlier role.
  for(const rivals of byStage)assert.equal(rivals.size,ids.length)
  assert.equal(stories.size,12)
  assert.equal(scenes.size,72)
  assert.equal(endings.size,ids.length)
  assert.equal(lines.size,ids.length*13)
})

test('reading a route again starts with the original script',()=>{
  const route=chapters(1),end=ending(1)
  route[0].hero=''
  end.hero=''
  assert.ok(chapters(1)[0].hero)
  assert.ok(ending(1).hero)
})

test('invalid fighter IDs cannot select a route',()=>{
  for(const id of [undefined,null,0,-1,13,1.5,'1',NaN]){
    assert.throws(()=>chapters(id),RangeError)
    assert.throws(()=>ending(id),RangeError)
  }
})
