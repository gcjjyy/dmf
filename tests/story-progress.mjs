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

test('existing saves resume at the next city after a win and shed obsolete fields on write',()=>{
  const storage=store(),key='dmf.story.3.1.1'
  storage.setItem(key,JSON.stringify({...second,stamps:1,after:true,line:2,choices:'1'}))
  const page=storyProgress(storage)
  assert.deepEqual(page.load(1,1),{...second,stamps:1})
  const next={index:2,cleared:false,stamps:3}
  assert.deepEqual(page.win(1,1,1,true),next)
  assert.deepEqual(JSON.parse(storage.getItem(key)),next)
  assert.deepEqual(storyProgress(storage).load(1,1),next)
})

test('completed saves allow stamp collection without replaying the final or losing the clear',()=>{
  const storage=store(),key='dmf.story.3.2.1'
  storage.setItem(key,JSON.stringify({...ending,stamps:59,after:true,line:7,choices:'101'}))
  const page=storyProgress(storage)
  assert.deepEqual(page.load(2,1),{...ending,stamps:59})
  assert.deepEqual(page.win(2,1,2,true),{...ending,stamps:63})
  assert.deepEqual(page.restart(2,1),{index:0,cleared:true,stamps:63})
  assert.deepEqual(storyProgress(storage).load(2,1),{index:0,cleared:true,stamps:63})
})

test('the previous tournament contributes only its stamps until the first new save',()=>{
  const storage=store()
  const old=JSON.stringify({index:6,cleared:true,choices:'111',stamps:39,line:5})
  storage.setItem('dmf.story.2.1.2',old)
  const page=storyProgress(storage)
  assert.deepEqual(page.load(1,2),{...first,stamps:39})
  assert.deepEqual(page.load(1,1),first)
  page.win(1,2,0)
  assert.deepEqual(storyProgress(storage).load(1,2),{...second,stamps:39})
  assert.equal(storage.getItem('dmf.story.2.1.2'),old)
})
