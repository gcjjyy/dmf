import assert from 'node:assert/strict'
import {test} from 'node:test'
import {storyProgress} from '../src/story-progress.js'

function store(){
  const items=new Map()
  return {getItem:key=>items.get(key)??null,setItem:(key,value)=>items.set(key,value)}
}
const first={index:0,cleared:false}
const second={index:1,cleared:false}
const ending={index:6,cleared:true}

test('each hero and difficulty has a separate save across visits',()=>{
  const storage=store(),page=storyProgress(storage)
  assert.equal(page.persistent,true)
  assert.deepEqual(page.load(12,2),first)
  assert.deepEqual(page.win(12,2,0),second)
  assert.deepEqual(JSON.parse(storage.getItem('dmf.story.3.12.2')),second)
  const back=storyProgress(storage)
  assert.deepEqual(back.load(12,2),second)
  assert.deepEqual(back.load(12,0),first)
  assert.deepEqual(back.load(1,2),first)
})

test('only the current chapter advances, and clearing survives a restart',()=>{
  const storage=store(),a=storyProgress(storage),b=storyProgress(storage)
  assert.deepEqual(b.load(1,0),first)
  assert.deepEqual(a.win(1,0,2),first)
  assert.deepEqual(a.win(1,0,0),second)
  assert.deepEqual(b.win(1,0,0),second)
  for(let i=1;i<6;i++)assert.deepEqual(a.win(1,0,i),{index:i+1,cleared:i===5})
  assert.deepEqual(b.win(1,0,4),ending)
  assert.deepEqual(b.win(1,0,5),ending)
  assert.deepEqual(b.restart(1,0),{index:0,cleared:true})
  assert.deepEqual(a.win(1,0,4),{index:0,cleared:true})
  assert.deepEqual(a.win(1,0,0),{index:1,cleared:true})
  assert.deepEqual(storyProgress(storage).load(1,0),{index:1,cleared:true})
})

test('a malformed save is ignored without disabling storage',()=>{
  const storage=store(),page=storyProgress(storage)
  for(const text of ['{','null','[]','{}','{"index":-1,"cleared":true}','{"index":1.5,"cleared":false}',
    '{"index":7,"cleared":true}','{"index":6,"cleared":false}','{"index":2,"cleared":1}']){
    storage.setItem('dmf.story.3.4.1',text)
    assert.deepEqual(page.load(4,1),first)
  }
  assert.deepEqual(page.win(4,1,0),second)
  assert.equal(page.persistent,true)
})

test('storage may be full or stop being readable while playing',()=>{
  const storage=store(),page=storyProgress(storage)
  storyProgress(storage).win(3,2,0)
  storage.setItem=()=>{throw new Error('full')}
  assert.deepEqual(page.win(2,0,0),second)
  assert.equal(page.persistent,false)
  assert.deepEqual(page.load(2,0),second)
  assert.deepEqual(page.load(3,2),second)
  const next=storyProgress(storage)
  assert.deepEqual(next.load(3,2),second)
  storage.getItem=()=>{throw new Error('blocked')}
  assert.deepEqual(next.win(3,2,1),{index:2,cleared:false})
  assert.equal(next.persistent,false)
  assert.deepEqual(next.restart(3,2),first)
})

test('denied access to localStorage still allows a complete run in memory',t=>{
  const before=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  t.after(()=>{
    if(before)Object.defineProperty(globalThis,'localStorage',before)
    else delete globalThis.localStorage
  })
  Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw new Error('blocked')}})
  const page=storyProgress()
  assert.equal(page.persistent,false)
  for(let i=0;i<6;i++)page.win(7,1,i)
  const copy=page.load(7,1)
  copy.index=0
  assert.deepEqual(page.load(7,1),ending)
  assert.deepEqual(page.load(7,2),first)
  assert.deepEqual(page.restart(7,1),{index:0,cleared:true})
})

test('city stamps are optional, survive replays and never touch the first campaign',()=>{
  const storage=store(),book=storyProgress(storage)
  const original='{"index":5,"cleared":true}'
  storage.setItem('dmf.story.1.1.2',original)
  assert.deepEqual(book.load(1,2),first)
  assert.equal(book.win(1,2,0,true).stamps,1)
  assert.equal(book.win(1,2,1,false).stamps,1)
  assert.equal(book.win(1,2,2,true).stamps,5)
  assert.equal(book.restart(1,2).stamps,5)
  assert.equal(storyProgress(storage).load(1,2).stamps,5)
  assert.deepEqual(book.load(1,1),first)
  assert.equal(storage.getItem('dmf.story.1.1.2'),original)
})

test('a repeat visit can earn a missing stamp without advancing or rolling back',()=>{
  const book=storyProgress(store())
  book.win(1,1,0)
  assert.equal(book.win(1,1,4,true).stamps,undefined)
  assert.deepEqual(book.win(1,1,0,true),{...second,stamps:1})
  assert.deepEqual(book.load(1,1),{...second,stamps:1})
  assert.equal(book.win(1,1,-1,true).stamps,1)
})

test('a scene keeps its place through a loss, win, reload and second trip',()=>{
  const storage=store(),a=storyProgress(storage),b=storyProgress(storage)
  a.bookmark(1,1,0,'pre',7,'1')
  assert.deepEqual(b.load(1,1),{...first,line:7,choices:'1'})
  a.win(1,1,0,true,'1')
  assert.deepEqual(b.load(1,1),{...second,stamps:1,choices:'1',after:true})
  b.bookmark(1,1,0,'post',2,'1')
  a.bookmark(1,1,0,'pre',4,'0')
  assert.equal(a.load(1,1).line,2)
  b.continue(1,1,0)
  assert.deepEqual(a.load(1,1),{...second,stamps:1,choices:'1'})
  for(let i=1;i<6;i++){
    a.win(1,1,i,false,'101'.slice(0,Math.ceil((i+1)/2)))
    a.continue(1,1,i)
  }
  b.win(1,1,2,true,'00')
  assert.deepEqual(a.load(1,1),{...ending,stamps:5,choices:'101'})
  assert.deepEqual(a.restart(1,1),{index:0,stamps:5,cleared:true})
})

test('a malformed bookmark cannot skip a question or force an ending',()=>{
  const storage=store(),a=storyProgress(storage)
  storage.setItem('dmf.story.3.2.1',JSON.stringify({...first,after:true,line:-2,choices:'abc'}))
  assert.deepEqual(a.load(2,1),first)
  a.bookmark(2,1,1,'pre',5,'0')
  assert.deepEqual(a.load(2,1),first)
  a.bookmark(2,1,0,'pre',4,'111')
  assert.deepEqual(a.load(2,1),first)
})

test('the rewritten tournament keeps old city stamps but never assigns old decisions to a new script',()=>{
  const storage=store()
  const old=JSON.stringify({index:6,cleared:true,choices:'111',stamps:39,line:5})
  storage.setItem('dmf.story.2.1.2',old)
  const page=storyProgress(storage)
  assert.deepEqual(page.load(1,2),{...first,stamps:39})
  assert.deepEqual(page.load(1,1),first)
  page.bookmark(1,2,0,'pre',3,'')
  assert.deepEqual(storyProgress(storage).load(1,2),{...first,stamps:39,line:3})
  assert.equal(storage.getItem('dmf.story.2.1.2'),old)
})
