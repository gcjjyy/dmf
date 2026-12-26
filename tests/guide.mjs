// The skill guide makes claims, and here every one of them is played: that a combo
// connects on every body, that an answer works, that a number is the number of the
// match. A new balance that makes a sentence wrong fails here.
//   node tests/guide.mjs [fighter]
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {createMatch,stepMatch} from '../src/combat.js'
import {gauge,justWindow,scaling,stage,strikes,traits} from '../src/arsenal.js'
import {bits,made,maskOfWay,path} from '../src/commands.js'
import {differences,glossary,guide,levels,nameOf,traitText} from '../src/guide.js'
import {drill,finish,parse,perform,rehearse} from '../src/hands.js'
import {drum,kits,movesOf,own} from '../src/kits.js'
import {chain,faults,teach} from '../src/lessons.js'
import {partnerOf,reach,worth,yardstick} from '../src/measure.js'
import {roster} from '../src/roster.js'
import {buttonNames,spell,write} from '../src/spelling.js'

const asked=Number(process.argv[2]),all=roster.map(({id})=>id).filter(id=>!asked||id===asked)
const name=id=>roster[id-1].name
const sees=(id,told)=>finish(teach(id,told))
const joins=(id,...steps)=>!!finish(chain(id,{steps}))

for(const id of all)test('what the guide teaches about '+name(id)+' is seen on the stage',()=>{
  const {summary,combos,plan,against,moves,blows,rules}=guide(id)
  assert.deepEqual(faults(id),[])
  assert(summary&&combos.length>2&&plan.length>2&&against.length>1,'there is something to learn')
  for(const entry of [...moves.flatMap(move=>[move,...move.parts]),...blows.flatMap(({moves})=>moves),...rules]){
    const play=finish(entry.scene()),{skill}=entry,strikes=!skill||skill.hits.length||skill.shots.length||skill.grab||skill.parry
    assert(play,entry.name+' has no scene')
    if(strikes)assert(play.seen,entry.name+' is only acted, it never works')
    if(entry.facts&&(!skill||skill.command!==undefined&&(skill.hits.length||skill.shots.length))&&!rules.includes(entry)){
      const {damage,start}=finish(entry.facts())
      assert(parseFloat(damage)>0&&start>0,entry.name+' has no numbers')
    }
    for(const [i,step] of entry.steps.entries())assert(write(id,step,entry.steps[i-1]).length,entry.name+' cannot be spelled')
  }
  // One row that cannot be written down leaves the whole page empty. Only a pause has
  // nothing to press.
  for(const {steps,reader=id,note} of [...combos,...plan,...against])for(const [i,step] of steps.entries())
    assert.equal(write(reader,step,steps[i-1],{next:steps[i+1]}).length>0,!parse(reader,step).pause,step+' of '+steps.join(' ')+': '+note)
})

// What the page says about the eighteen blows everybody has.
test('the notes on the common blows hold for all twelve',()=>{
  const start=(id,step)=>worth(id,step).open.start,damage=(id,step)=>worth(id,step).open.damage,lead=(id,step)=>worth(id,step).shut.lead
  const ground=Object.keys(strikes).filter(step=>!strikes[step].air)
  const own=id=>movesOf(id).filter(m=>m.kind==='special'&&!m.air).map(m=>m.id+(m.keys.length>2?':0':''))
  for(const id of all){
    const says=(claim,text)=>assert(claim,name(id)+': '+text)
    says(ground.every(step=>start(id,'jab')<=start(id,step)),'the jab is the quickest')
    says(reach(id,'cross')>reach(id,'jab')&&joins(id,'cross','hook')&&joins(id,'cross','front'),'the straight is longer and goes on')
    says(reach(id,'hook')<reach(id,'cross')&&damage(id,'hook')>damage(id,'cross')&&joins(id,'hook','high'),'the hook is short and hurts')
    says(start(id,'shin')<=start(id,'jab')&&joins(id,'shin','front'),'the shin kick is as quick as the jab and goes on')
    says(own(id).some(step=>joins(id,'hook',step)),'a hook goes into a move')
    says(own(id).some(step=>joins(id,'dig',step)),'so does the low straight')
    says(own(id).some(step=>joins(id,'lowkick',step)),'and the low kick')
    says(['toe','lowkick','sweep'].every(step=>sees(id,{me:[step],want:'open',gap:[.95,.8,.65]})),'low kicks go under a standing guard')
    says(start(id,'toe')<=Math.min(start(id,'lowkick'),start(id,'sweep')),'the toe is the quickest of them')
    says(['airpunch','airkick'].every(step=>sees(id,{me:[step],want:'open',low:true})),'blows from above go over a low guard')
    says(['upper','sweep'].every(step=>lead(id,step)<=-10),'blocked, the two leave a wide opening')
    says(['high','sweep','upper'].every(step=>worth(id,step).open.down),'these three knock down')
    says(sees(id,{me:['upper'],foe:['airkick'],want:'air'}),'the uppercut meets whoever jumps in')
    says(joins(id,'airheel','cross'),'a spinning kick from above goes on on the ground')
    // How far apart they are once it is over, hit or guarded.
    const parted=(step,...guard)=>{
      const {state}=(show=>{while(!show.over)show.step();return show})(perform({me:{id,steps:[step],at:20},foe:{id:yardstick,steps:guard,at:19},gap:.95}))
      return Math.abs(state.fighters[1].x-state.fighters[0].x)
    }
    // Two wide bodies are pushed apart by any blow, that leaves less of a difference.
    says(parted('front')>parted('cross')+.08&&parted('front','ward')>parted('cross','ward')+.1,'the front kick makes room, '+[parted('front'),parted('cross'),parted('front','ward'),parted('cross','ward')].map(n=>n.toFixed(2)))
    // Somebody who crouches: the high kick passes over him, these two do not.
    const crouched=step=>rehearse({me:{id,steps:[step],at:30},foe:{id:partnerOf(id),steps:['duck'],at:0},gap:.95}).hits.length>0
    says(!crouched('high'),'a high kick passes over somebody who crouches')
    for(const step of ['shin','body'])says(crouched(step),step+' does not')
  }
  const air=Object.keys(strikes).filter(step=>strikes[step].air)
  assert(air.every(step=>strikes[step].damage<=strikes.airhammer.damage),'nothing from above hurts more')
  assert.deepEqual([...new Set(guide(1).blows.flatMap(({moves})=>moves.map(({key})=>key)))].sort(),Object.keys(strikes).sort())
})

test('nothing about a body goes unexplained',()=>{
  assert.deepEqual(Object.keys(traits[0]).filter(key=>!traitText[key]&&key!=='air'),[])
  assert.deepEqual(differences(yardstick),['모든 능력 보통'])
})

// Two numbers on one page: how much harder somebody hits, and what his blows cost.
test('the ability notes agree with the damage in the tables',()=>{
  for(const id of all){
    const notes=differences(id),share=(...kinds)=>{
      const [,much,way]=kinds.map(kind=>notes.map(text=>text.match(new RegExp('^'+kind+' 피해 (\\d+)% (많음|적음)$'))).find(Boolean)).find(Boolean)||[]
      return 1+(much||0)/100*(way==='적음'?-1:1)
    }
    for(const step of Object.keys(strikes).filter(step=>!strikes[step].air)){
      const foot=['shin','front','high','toe','lowkick','sweep'].includes(step),low=strikes[step].level==='low'
      const said=worth(yardstick,step).open.damage*share(...low?['하단']:[],foot?'발차기':'주먹','주는')
      const cost=worth(id,step).open.damage
      assert(Math.abs(cost-said)<=1.2,name(id)+' '+step+' '+cost+' instead of '+said.toFixed(1))
    }
  }
})

test('the glossary says what the engine does',()=>{
  const terms=Object.fromEntries(glossary())
  // A motion made in a hurry, with time, and with a detour.
  const by=(...list)=>made('236',list)
  assert(terms['커맨드']&&by([2,1],[3,1],[6,1])&&by([2,8],[3,8],[6,8])&&by([2,3],[5,2],[3,2],[6,3]))
  assert.match(terms['약, 중, 강'],/잽, 스트레이트, 훅 .*정강이차기, 앞차기, 하이킥/)
  const [[,ticks]]=path('[4]6')
  assert(Math.abs(ticks/60-terms['모으기'].match(/([\d.]+)초/)[1])<.05&&made('[4]6',[[1,ticks],[6,2]]))
  assert(terms['연타'].includes(' '+drum.count+'번 이상'))
  // Any punch goes on where another one began, a kick does not.
  const drums=(...list)=>{
    const s=drill(5,1,3.5),keys=list.flatMap(button=>[bits[button],bits[button],0,0,0])
    let out=false
    for(let i=0;i<60;i++){stepMatch(s,[keys[i]||0,0]);out||=s.fighters[0].skill==='claws'}
    return out
  }
  assert(drums('jab','cross','jab','hook')&&!drums('jab','cross','shin','jab','cross'))
  // A full circle: from anywhere, either way round, with the corners or without.
  const ring=[6,3,2,1,4,7,8,9]
  for(let from=0;from<8;from++)for(const turn of [1,7])for(const corners of [true,false]){
    const way=ring.map((_,i)=>ring[(from+turn*i)%8]).filter(dir=>corners||dir%2===0)
    assert(made('360',way.map(dir=>[dir,6]))&&!made('360',way.map(dir=>[dir,30])),way.join(''))
  }
  // Whatever a command asks for besides arrows and buttons has an entry of its own.
  for(const [text,kind] of all.flatMap(id=>movesOf(id).flatMap(skill=>spell(skill))))
    if(kind!=='plus'&&!/^[←-↙]$/.test(text)&&!Object.values(buttonNames).includes(text)&&text!=='공중에서')
      assert(terms[{hold:'모으기'}[kind]||text],text+' is not explained')
  // The gauge: both sides of a blow, a blocked one, a just guard, the next round.
  const filled=(foe,at=30)=>{
    const s=createMatch(1,8)
    while(s.phase!=='fight')stepMatch(s,[0,0])
    s.fighters[0].x=-.5;s.fighters[1].x=.45
    for(let i=0;i<60;i++)stepMatch(s,[i<4?bits.cross:0,foe&&i>=at?maskOfWay(4,-1):0])
    return s.fighters.map(f=>f.gauge)
  }
  const [dealt,taken]=filled(false),[pressed,held]=filled(true,1),just=Array.from({length:14},(_,i)=>filled(true,i)[1])
  assert(dealt>0&&taken>0&&pressed>0&&pressed<dealt&&held===0&&Math.max(...just)>0,JSON.stringify([dealt,taken,pressed,held,just]))
  {
    const s=createMatch(1,8)
    while(s.phase!=='fight')stepMatch(s,[0,0])
    s.fighters[0].gauge=400;s.fighters[1].hp=1;s.fighters[0].x=-.4;s.fighters[1].x=.45
    for(let i=0;i<900&&s.round===1;i++)stepMatch(s,[i<4?bits.jab:0,0])
    assert.equal(s.round,2)
    assert(s.fighters[0].gauge>=400,'what is left goes on into the next round')
  }
  const last=movesOf(1).find(m=>m.super).id
  assert(terms['기술에서 필살기로']&&joins(1,'boot:1',last))
  assert(sees(1,{me:['duck'],foe:['jab'],want:'safe'}),levels.high)
  for(const guard of ['guard','low'])assert(sees(1,{me:[guard],foe:['front'],want:'safe'}),levels.mid)
  // Somebody who holds back walks out of the way, so this one has the wall behind him.
  const swept=guard=>rehearse({me:{id:1,steps:[guard],at:20},foe:{id:8,steps:['sweep'],at:24},gap:.95,middle:.475-stage.wall}).taken.length
  assert(swept('low')===0&&swept('ward')===1,levels.low)
  assert(sees(1,{me:['guard'],foe:['airkick'],want:'safe'})&&sees(8,{me:['airkick'],want:'open',low:true}),levels.over)
  assert(sees(1,{me:['tech'],foe:['throw'],want:'safe'}),levels.throw)
  assert.match(terms['피해'],/체력 100/)
  assert(traits[yardstick].tough===1&&worth(4,'hook').open.damage===rehearse({me:{id:4,steps:['hook'],at:20},foe:{id:yardstick},gap:.95}).damage)
  assert(terms['시작 거리'].includes(' '+(stage.home*2).toFixed(1)+'m '))
  assert.deepEqual(terms['콤보 보정'].match(/\d+/g).map(Number),[scaling[1]*100,scaling.at(-1)*100].map(Math.round))
  assert.match(terms['콤보 보정'],new RegExp(' '+['하나','둘','세','네','다섯','여섯','일곱','여덟'][scaling.length-1]+' 번째부터'))
  assert.match(terms['저스트 가드'],new RegExp(justWindow+'프레임'))
  assert(terms['능력 차이'].includes(name(yardstick)))
  // Stronger blows follow weaker ones, never the other way round.
  for(const [weak,strong] of [['jab','cross'],['cross','hook'],['shin','front'],['toe','lowkick']])
    assert(joins(1,weak,strong)&&!joins(1,strong,weak),weak+' and '+strong)
  // A counter hurts more and leaves the victim in stun for longer.
  const plain=rehearse({me:{id:1,steps:['cross'],at:20},foe:{id:8},gap:.9}).hits[0],countered=sees(1,{me:['cross'],foe:['high'],want:'counter'}).seen.hits[0]
  assert(terms['카운터']&&countered.amount>plain.amount)
  // Two that meet are gone.
  const meeting=rehearse({me:{id:1,steps:['beep:1'],at:20},foe:{id:1,steps:['beep:1'],at:20},gap:3.6})
  assert(terms['장풍']&&meeting.events.some(e=>e.type==='clash')&&!meeting.hits.length&&!meeting.taken.length)
})

// A sentence that names a blow has to be the one in which that blow is played.
test('the guide calls every blow by its name',()=>{
  const common=Object.keys(strikes).map(blow=>[blow,nameOf(1,blow)]).sort((a,b)=>b[1].length-a[1].length)
  const theirs=roster.flatMap(({id})=>movesOf(id).map(move=>nameOf(id,move.id))).sort((a,b)=>b.length-a.length)
  for(const id of all)for(const {text,steps=[],me=[],foe=[]} of Object.values(kits[id].guide).flat()){
    if(!text)continue
    // Whoever hammers a button for a move of his own goes through common blows.
    const hammers=steps.some(step=>parse(id,step).skill?.command==='mash')
    const played=[...steps,...me,...foe,...hammers?rehearse({me:{id,steps},foe:{id:partnerOf(id)},gap:.8}).moves:[]].map(String)
    assert.doesNotMatch(text,/공중 하이킥|두 대로/,name(id)+': '+text)
    let left=theirs.reduce((rest,title)=>rest.split(title).join('#'),text)
    for(const [blow,title] of common){
      // Told to press a button is not told to strike.
      if(left.replace(new RegExp(title+'[을를] (바로 )?(눌러|누르|누른|한 번 더)','g'),'#').includes(title))assert(played.includes(blow),`${name(id)} does not play ${title}: ${text}`)
      left=left.split(title).join('#')
    }
  }
})

test('the copy is plain Korean without noise',()=>{
  const summaries=new Set()
  const read=(text,where)=>{
    assert.match(text,/다\.$/,where+': '+text)
    assert.doesNotMatch(text,/[!?~…·]|\p{Extended_Pictographic}/u,where+': '+text)
    assert.doesNotMatch(text,/ {2}|전용기|프론트|하이 킥|로우 킥/,where+': '+text)
  }
  for(const id of all){
    const {summary,moves,combos,plan,against,rules,blows}=guide(id)
    summaries.add(summary)
    read(summary,name(id))
    for(const list of [moves,combos,plan,against,rules,...blows.map(({moves})=>moves)])
      for(const {name:title,note} of list)if(note)read(note,name(id)+' '+(title||''))
    for(const {name:title} of moves)assert(title&&title.length<=12,name(id)+': '+title)
    assert.equal(new Set(moves.map(move=>move.name)).size,moves.length,'no two moves of one name')
    for(const {id:move} of movesOf(id))assert.equal(nameOf(id,move),own(id,move).name)
  }
  for(const [term,text] of glossary())read(text,term)
  assert.equal(summaries.size,all.length)
})
