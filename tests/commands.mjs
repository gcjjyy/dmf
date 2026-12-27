// The way a move is asked for and the way it is guarded, and everything a move of
// somebody's own may consist of: src/commands.js, src/kits.js and src/shots.js.
//
// Moves with a certain property are made up here for one check each. What the real
// ones are like is the business of kits.mjs.
import assert from 'node:assert/strict'
import {bits,grabRange,grip,stepMatch} from '../src/combat.js'
import {directions,everything,made,maskOfWay,mirror,motions,numpad,path,remember,signs,tapped} from '../src/commands.js'
import {asked,drum,finisher,kits,meant,movesOf,own,skillOf,strength,teach,ticksTo} from '../src/kits.js'
import {buttons,clips,flash,gauge,hop,juggles,punches,scaling,stage,strikes,traits} from '../src/arsenal.js'
import {gapOf} from '../src/contact.js'
import {dataOf} from '../src/shots.js'
import {advance,alike,duel,events,flip,free,ids,once,perform,place,press,record,settled,taught,until} from './ring.mjs'

const {left:L,right:R,up:U,down:D}=bits
const near=(a,b,by=.002)=>assert.ok(Math.abs(a-b)<=by,`${a} is not ${b}`)
const stickOf=rows=>{let stick=[];for(const [dir,n] of rows)for(let i=0;i<n;i++)stick=remember(stick,dir);return stick}

// ------------------------------------------------------------------- motions
for(const motion of Object.keys(motions))for(const beat of [1,2,3,5]){
  const rows=[[5,30],...path(motion,beat)]
  assert.ok(made(motion,stickOf(rows)),motion+' at '+beat)
  assert.ok(!made(motion,stickOf([...rows,[5,40]])),motion+' is forgotten')
  // Somebody who faces the other way makes the same motion with the other keys.
  const mirrored=rows.map(([dir,n])=>[numpad(maskOfWay(dir,-1)),n])
  assert.ok(made(motion,stickOf(mirrored),-1),motion+' to the left')
  assert.ok(signs(motion).length)
}
// Arrow keys skip the corners, thumbs add some. Both still count.
assert.ok(made('236',stickOf([[2,4],[6,3]])))
assert.ok(made('236',stickOf([[5,9],[1,2],[2,3],[3,1],[6,2],[9,2]])))
assert.ok(made('623',stickOf([[6,4],[5,2],[2,3],[3,2]])))
assert.ok(made('623',stickOf([[6,4],[3,2],[2,2],[3,2],[6,3]])))
assert.ok(made('360',stickOf([[4,3],[2,3],[6,3],[8,2]])))
// Too slow, too short or the wrong way round is none.
assert.ok(!made('236',stickOf([[2,4],[5,40],[6,3]])))
assert.ok(!made('236',stickOf([[6,3],[2,4]])))
assert.ok(!made('[4]6',stickOf([[4,20],[6,3]])))
assert.ok(made('[4]6',stickOf([[1,20],[4,16],[5,2],[6,3]])))
assert.ok(!made('[4]6',stickOf([[4,60],[6,60]])))
assert.ok(!made('nothing',stickOf([[5,9]])))
// Whoever only walks about crouches, goes on and strikes. For a motion the hand must
// keep going, both on the way and at its end. Out of another move it may wait there.
for(const [rows,free,busy] of [[[[2,9],[3,2],[6,4]],true,true],[[[2,9],[3,2],[6,16]],true,true],[[[2,9],[3,2],[6,20]],false,true],
  [[[2,9],[5,12],[6,4]],true,true],[[[2,9],[5,20],[6,4]],false,true],[[[2,4],[6,9],[2,4],[6,16]],true,true]]){
  const motion=rows.length>3?'236236':'236'
  assert.equal(made(motion,stickOf([[5,20],...rows]),1,Infinity,true),free,JSON.stringify(rows))
  assert.equal(made(motion,stickOf([[5,20],...rows])),busy,JSON.stringify(rows))
}
// Whoever is down again means a low blow, unless the motion ends there.
assert.ok(!made('236',stickOf([[2,4],[3,2],[6,8],[3,2]])))
assert.ok(!made('214',stickOf([[2,4],[1,2],[4,8],[2,2]])))
assert.ok(made('623',stickOf([[6,4],[2,2],[3,2]]))&&made('22',stickOf([[2,3],[5,3],[2,3]])))
// Two taps are a dash, a motion never is.
assert.equal(tapped(stickOf([[5,20],[6,3],[5,3],[6,1]])),1)
assert.equal(tapped(stickOf([[5,20],[4,3],[5,3],[4,1]])),-1)
for(const beat of [1,2,3])for(const motion of Object.keys(motions)){
  let stick=[]
  for(const [dir,n] of [[5,30],...path(motion,beat)])for(let i=0;i<n;i++){
    stick=remember(stick,dir)
    assert.equal(tapped(stick),0,motion)
  }
}
// Every bit has one meaning, and every direction of the pad one set of keys.
assert.equal(Object.values(bits).reduce((sum,bit)=>sum+bit,0),everything)
for(let dir=1;dir<10;dir++){
  assert.equal(numpad(maskOfWay(dir)),dir)
  assert.equal(maskOfWay(dir,-1),maskOfWay(mirror(dir)))
  assert.equal(maskOfWay(dir)&~directions,0)
}
assert.equal(numpad(L|R|U|D),5)
// The memory of the stick is short, and a copy of a fighter may share it.
{
  let stick=[]
  for(let i=0;i<400;i++){
    const before=stick,copy=JSON.stringify(before)
    stick=remember(stick,i%7+1)
    assert.equal(JSON.stringify(before),copy)
  }
  assert.ok(stick.length<=14)
  assert.ok(stickOf([[4,900]])[0][1]<=120)
}

// ---------------------------------------------------------------------- guard
// Holding the way that leads away from the opponent is the guard. Standing it
// stops what comes high or from above, crouching what comes low.
const {throw:_,...blows}=press
for(const id of ids)for(const move in blows){
  const {level}=strikes[move]
  for(const [way,stopped] of [[R,level!=='low'],[R|D,level!=='over']]){
    // With his back to the wall, or he would walk away from the slow ones.
    const s=duel(1,id,.8)
    advance(s,20,0,way)
    place(s,.8,5.1)
    stepMatch(s,[blows[move],way])
    advance(s,3,blows[move]&D,way)
    // High blows go over somebody who crouches, and so do most hooks.
    if(way&D&&(level==='high'||move==='hook'||move==='upper'))continue
    until(s,()=>s.fighters[1].hp<100||events(s).length,0,way,60)
    assert.equal(s.fighters[1].hp===100,stopped,`${move} against ${id} ${way&D?'low':'high'}`)
  }
}
// Nothing threatens: the same key walks away at full speed.
for(const id of ids){
  const s=duel(id,1,2.4),f=s.fighters[0]
  advance(s,10,L)
  const from=f.x
  advance(s,60,L)
  assert.equal(f.move,'walk')
  assert.ok(from-f.x>1.6,'back walk of '+id)
}
// Somebody who strikes at thin air far away does not stop him either.
{
  const s=duel(1,1,3)
  stepMatch(s,[bits.high,R])
  for(let i=0;i<40;i++){stepMatch(s,[0,R]);assert.equal(s.fighters[1].move,'walk')}
}
// He walks until a blow is about to find him where he stands. Then the hands come up
// and the feet stand still, against a low one as well: holding straight back is the
// wrong guard for it. What is out of reach by then stops nobody.
{
  const meets=(a,b,move,gap,way)=>{
    const s=duel(a,b,gap),foe=s.fighters[1]
    advance(s,6,0,way)
    place(s,gap)
    let hands=0
    for(let t=0;t<60;t++){
      stepMatch(s,[t<3?press[move]:0,way])
      if(foe.move==='guard'&&!foe.stun)hands++
      if(events(s).some(e=>e.attacker===0&&/hit|block|just/.test(e.type)))return [foe.hp<100?'hit':'guarded',hands]
    }
    return ['',hands]
  }
  const seen={away:0,met:0}
  for(const [a,b] of [[1,1],[2,7],[9,4],[11,3],[5,12],[7,10]])for(const move in blows)for(let gap=.8;gap<2;gap+=.1){
    const {level}=strikes[move],[met,hands]=meets(a,b,move,gap,R),what=`${move} of ${a} against ${b} at ${gap.toFixed(1)}`
    if(met)assert.ok(hands>=Math.min(6,clips[move].active[0]-2)&&hands<=10,what+': hands up for '+hands)
    else assert.equal(hands,0,what+' stops him for nothing')
    if(met)assert.equal(met,level==='low'?'hit':'guarded',what)
    // Nobody who only stood there would have come away.
    if(!met&&meets(a,b,move,gap,0)[0])seen.away++
    if(met)seen.met++
  }
  assert.ok(seen.away>40&&seen.met>200,JSON.stringify(seen))
  // From close by the quick low ones open a standing guard everywhere on the stage.
  for(const a of ids)for(const b of ids)for(const move of ['toe','lowkick'])assert.equal(meets(a,b,move,.7,R)[0],'hit',`${move} of ${a} against ${b}`)
  // Nor does anybody stand still for a jump that comes down somewhere else.
  for(const [way,gap] of [[U,1.4],[U|L,.9]])for(const button of [bits.jab,bits.high])for(const when of [9,20]){
    const s=duel(1,1,gap),foe=s.fighters[1]
    for(let t=0;t<56;t++){
      stepMatch(s,[(t<4?way:0)|(t===when?button:0),R])
      assert.equal(foe.move,'walk')
    }
  }
}
// Whoever jumps over somebody comes from the other side, and so does the guard.
{
  // `way` is what the defender holds from the moment the other one is past him.
  const cross=(gap,when,way)=>{
    const s=duel(1,1,gap),[f,foe]=s.fighters
    for(let t=0;t<60;t++){
      stepMatch(s,[(t<4?R|U:0)|(t===when?bits.front:0),f.x+f.speed/60>foe.x?way:0])
      if(foe.hp<100||events(s,'block').length)return f.x>foe.x?foe.hp<100?'hit':'block':''
    }
    return ''
  }
  let crossed=0
  for(let gap=1;gap<2;gap+=.1)for(let when=10;when<40;when+=2){
    if(cross(gap,when,R)!=='hit')continue
    const answer=cross(gap,when,L)
    assert.notEqual(answer,'hit',`gap ${gap} at ${when}`)
    if(answer==='block')crossed++
  }
  assert.ok(crossed>2,'a jump kick can come from behind: '+crossed)
}
// Letting go of it for a moment and holding back again is a step back. With the wall
// right behind him there is no room for one, and he guards.
for(const [middle,move] of [[0,'back'],[5.05,'guard']]){
  const s=duel(1,1,.9),foe=s.fighters[1]
  place(s,.9,middle)
  stepMatch(s,[bits.front,R])
  advance(s,5,0,R);advance(s,3);advance(s,3,0,R)
  assert.equal(foe.move,move)
  until(s,()=>events(s).some(e=>e.type!=='thud')||free(s.fighters[0]),0,R)
  assert.equal(foe.hp,100)
}
// The guard holds by itself while it is being shaken.
{
  const s=duel(1,1,.8)
  advance(s,9,0,R)
  place(s,.8)
  stepMatch(s,[bits.jab,R])
  until(s,()=>events(s,'block').length,0,R,12)
  advance(s,4)
  assert.equal(s.fighters[1].move,'guard')
}
// Back at the last moment is a just guard: less slide, a short stun, a gift for the
// gauge. Holding it all along is not, and neither is a thumb that drums on it.
{
  const s=duel(1,1,.8)
  stepMatch(s,[bits.cross,0])
  advance(s,5)
  until(s,()=>events(s).length,0,R,12)
  assert.equal(events(s)[0].type,'just')
  assert.ok(s.fighters[1].gauge>=gauge.just)
  assert.equal(s.fighters[1].stun,5)
  const slow=duel(1,1,.8)
  stepMatch(slow,[bits.cross,R])
  until(slow,()=>events(slow).length,0,R,30)
  assert.equal(events(slow)[0].type,'block')
  assert.ok(Math.abs(slow.fighters[1].push)>Math.abs(s.fighters[1].push)*2)
  for(const beat of [2,3,4]){
    const drummed=duel(1,1,.8)
    for(let t=0;t<30;t++)stepMatch(drummed,[0,t%(2*beat)<beat?R:0])
    place(drummed,.8)
    stepMatch(drummed,[bits.cross,0])
    for(let t=0;t<20&&!events(drummed).length;t++)stepMatch(drummed,[0,t%(2*beat)<beat?R:0])
    assert.notEqual(events(drummed)[0]?.type,'just')
  }
}

// ---------------------------------------------------------- a move of his own
const wave=[0,2.4,0,2]
const sample={id:'move',command:'236',buttons:'punch',frames:40}
// A player rising from a low guard may have just completed a motion. Both light
// buttons must still give the same back throw as the dedicated throw button.
taught([{...sample,command:'214'}],()=>{
  for(const button of [bits.throw,bits.jab|bits.shin]){
    const s=duel(1,1,.8),[me]=s.fighters
    stepMatch(s,[D,0])
    stepMatch(s,[L|D,0])
    stepMatch(s,[L|button,0])
    assert.equal(me.move,'throw')
    until(s,()=>me.move==='toss',L,0,10)
    assert.equal(me.toss,-1)
  }
})
// Every kind of command brings out its move, on both sides, from a slow and from
// a quick hand, on the floor and in the air.
const commands=[...Object.keys(motions),'','6','4','3','1','2','dash','mash']
for(const command of commands)for(const air of [false,true]){
  if(air&&['','360','[2]8','dash','mash'].includes(command))continue
  taught([{...sample,command,air}],()=>{
    for(const seat of [0,1])for(const beat of [1,2,3]){
      const s=duel(1,1,3),f=s.fighters[seat],before=f.serial
      perform(s,seat,'move',{beat})
      assert.equal(f.skill,'move',`${command||'no'} direction${air?' in the air':''}, beat ${beat}, seat ${seat}`)
      assert.equal(skillOf(f),own(1,'move'))
      assert.ok(f.serial>before)
      assert.equal(!!f.lift,air)
      until(s,()=>free(f))
    }
  })
}
// What is drummed out comes with the fourth stroke, light or heavy, whether the blow
// the drumming began with meets somebody or not. Slower hands do not drum.
for(const buttons of ['punch','kick'])taught([{...sample,command:'mash',buttons,hits:[{at:8,box:wave,damage:4}]}],()=>{
  for(const [force,key] of own(1,'move').keys.entries())for(const gap of [.9,3])for(const beat of [3,6,11,16]){
    const s=duel(1,1,gap),f=s.fighters[0]
    let strokes=0,ticks=0
    while(f.skill!=='move'&&ticks<90){
      const down=ticks++%beat<2
      strokes+=ticks%beat===1
      stepMatch(s,[down?key:0,0])
    }
    const name=`${buttons} ${force}, a stroke every ${beat} ticks, ${gap} m away`
    if(beat>drum.pause){assert.notEqual(f.skill,'move',name);continue}
    // A blow that has just met somebody holds both still, and the hand goes on meanwhile.
    assert.ok(strokes>=drum.count&&strokes<=drum.count+3,name+' takes '+strokes)
    assert.equal(f.force,force,name)
  }
})
// What takes the longer motion is meant when a hand has made two of them, and a
// direction that is held is less than any motion.
{
  const kinds=['236','623','41236','360','236236','6']
  taught(kinds.map(command=>({...sample,id:'m'+command,command})),()=>{
    for(const [k,command] of kinds.entries()){
      const s=duel(1,1,3),f=s.fighters[0]
      perform(s,0,'m'+command)
      assert.equal(f.skill,'m'+command)
      const hand={...f,hold:R,past:99,stick:stickOf([[5,30],...path(command)])}
      const found=meant(hand,bits.cross),rank=id=>[4,6,7,8,9,1][kinds.indexOf(id.slice(1))]
      assert.equal(found[0],'m'+command,`${command} among ${found}`)
      assert.deepEqual(found,[...found].sort((a,b)=>rank(b)-rank(a)))
      assert.ok(meant(hand,bits.cross,true).every(id=>id!=='m6')&&(k<5||asked(hand,own(1,'m6'))),'late directions do not count')
    }
  })
}
// Of two that end in different places the stick came to one of them last, and that is
// the one: ↓ of a crouch before a quarter circle does not make it a double tap.
taught(['22','236','214'].map(command=>({...sample,id:'m'+command,command})),()=>{
  const read=(...rows)=>meant({...duel(1,1,3).fighters[0],hold:R,past:99,stick:stickOf([[5,30],...rows])},bits.cross)[0]
  assert.equal(read([2,9],[5,3],[2,2],[3,2],[6,2]),'m236')
  assert.equal(read([2,9],[5,3],[2,2],[1,2],[4,2]),'m214')
  assert.equal(read([2,3],[6,2],[2,2],[5,2],[2,2]),'m22')
  assert.equal(read([2,2],[3,2],[6,2],[2,2],[1,2],[4,2]),'m214')
  assert.equal(read([2,2],[1,2],[4,2],[2,2],[3,2],[6,2]),'m236')
  // The other one has jumped over him while his hand was moving. ↓↙← to the old side is
  // ↓↘→ to the new one, and nobody notices for a while.
  const passed=(turned,...rows)=>meant({...duel(1,1,3).fighters[0],face:-1,turned,hold:rows.at(-1)[0]===4?L:R,past:99,stick:stickOf([[5,30],...rows])},bits.cross)[0]
  for(const [turned,left,right] of [[0,'m214','m236'],[6,'m214','m236'],[13,'m214','m236'],[14,'m236','m214'],[99,'m236','m214']]){
    assert.equal(passed(turned,[2,2],[1,2],[4,2]),left,turned+' ticks after the change of sides')
    assert.equal(passed(turned,[2,2],[3,2],[6,2]),right,turned+' ticks after the change of sides')
  }
  // And one right behind the other, each with its button.
  for(const beat of [1,2,4])for(const pause of [2,9]){
    const s=duel(1,1,4),f=s.fighters[0]
    for(const id of ['m22','m236','m22','m214','m236','m214']){
      perform(s,0,id,{beat})
      until(s,()=>f.skill===id,0,0,40)
      until(s,()=>f.frame>=sample.frames-pause)
    }
  }
})
// ↓ with one blow and ↓ again with the next make no double tap, not even when the hand
// brings ↓ a moment after the button. Two taps behind a blow do.
taught([{...sample,id:'lay',command:'22'},{...sample,id:'stamp',command:'22',buttons:'kick'}],()=>{
  for(const first of ['toe','body','jab'])for(const second of ['lowkick','dig','sweep'])for(const pause of [2,5,9])for(const held of [2,7])for(const tardy of [0,2]){
    const s=duel(1,1,.8),f=s.fighters[0],[one,two]=[press[first],press[second]],what=`${first}, ${held}+${pause} ticks, ${second}${tardy?' and ↓ late':''}`
    stepMatch(s,[one,0]);advance(s,held,one)
    advance(s,pause)
    for(let t=0;t<tardy;t++)stepMatch(s,[two&~D,0])
    stepMatch(s,[two,0]);advance(s,3,two)
    until(s,()=>f.move!==first,D,0,60)
    advance(s,3,D)
    assert.equal(f.skill||f.move,second,what)
  }
  // The ↓ the first blow was struck with is not one of the two.
  for(const [taps,found] of [[1,''],[2,'stamp']]){
    const s=duel(1,1,3),f=s.fighters[0]
    stepMatch(s,[press.toe,0]);advance(s,6,D);advance(s,3)
    for(let n=1;n<taps;n++){advance(s,3,D);advance(s,3)}
    stepMatch(s,[press.lowkick,0])
    until(s,()=>f.move!=='toe',D,0,40)
    advance(s,3,D)
    assert.equal(f.skill,found,taps+' taps behind a crouching blow')
  }
})
// A jump away and a quarter circle on the ground together are no full turn, neither
// with the guard held on the way down nor without it.
taught([{...sample,id:'turn',command:'360'},{...sample,id:'ball',command:'236'}],()=>{
  for(const way of [L,0])for(const beat of [1,2,3]){
    const s=duel(1,1,3),f=s.fighters[0]
    advance(s,14,L);advance(s,4,U|L)
    until(s,()=>!f.leap,way)
    advance(s,3,way)
    perform(s,0,'ball',{beat})
    assert.equal(f.skill,'ball')
  }
})
// A motion counts once: one move after the other is never a super move, not even
// with the stick held forward in between. The start of the next one is not lost.
taught([{...sample,frames:24,hits:[{at:10,box:[0,2.4,0,2],damage:5}]},{...sample,id:'last',command:'236236',kind:'super',frames:30}],()=>{
  for(const beat of [1,2,4])for(const way of [0,R]){
    const s=duel(1,1,5),f=s.fighters[0]
    for(let n=0;n<3;n++){
      f.gauge=gauge.full
      perform(s,0,'move',{beat})
      assert.equal(f.skill,'move')
      until(s,()=>free(f),way)
    }
  }
  const s=duel(1,1,2),f=s.fighters[0],keys=[[2,2],[3,2],[6,1]]
  f.gauge=gauge.full
  stepMatch(s,[bits.cross,0])
  until(s,()=>f.frame===clips.cross.frames-13)
  // Pressed eight ticks too early, and the hand goes on at once with the next motion.
  for(const [dir,n] of [...keys,['P',1],...keys,...keys,['P',1]])
    if(dir==='P')stepMatch(s,[R|bits.cross,0])
    else advance(s,n,maskOfWay(dir))
  assert.equal(f.skill,'move')
  until(s,()=>f.skill==='last',0,0,40)
})
// Fingers are not exact. The button may come up to four ticks before the last direction,
// also when what has been made by then is a move by itself.
taught([{...sample,frames:30},{...sample,id:'rise',command:'623',frames:30},{...sample,id:'last',command:'236236',kind:'super',frames:30}],()=>{
  const hand=(full,...rows)=>{
    const s=duel(1,1,5),f=s.fighters[0]
    f.gauge=full?gauge.full:gauge.full-1
    for(const [dir,n,button=0] of rows)advance(s,n,maskOfWay(dir)|button)
    return f.skill||f.move
  }
  const P=bits.cross
  for(const [early,found] of [[1,true],[2,true],[4,true],[8,false]]){
    assert.equal(hand(false,[2,3],[3,2],[3,early,P],[6,4]),found?'move':'dig','a shot '+early+' too early')
    const last=[[2,3],[3,2],[6,3],[2,3],[3,1],[3,early,P],[6,4]]
    assert.equal(hand(true,...last),found?'last':'rise','a super move '+early+' too early')
    assert.equal(hand(false,...last),'rise','without a full gauge')
  }
  // A motion that came to nothing is no first half of the next one.
  assert.equal(hand(true,[2,3],[3,2],[6,3],[5,40],[2,3],[3,2],[6,8,P]),'move')
  // Two in a row are still two, however early the second button comes.
  for(const early of [1,3,5])for(const pause of [30,36,44])
    assert.notEqual(hand(true,[2,3],[3,2],[6,3,P],[5,pause],[2,3],[3,2],[3,early,P],[6,4]),'last',pause+' ticks between two shots')
})
// Whoever has held ↓ and goes straight up may be about to strike on the way. He stays down
// for a moment longer, for a jump to either side he does not.
taught([{...sample,id:'horn',command:'[2]8'}],()=>{
  const leaves=(way,charge)=>{
    const s=duel(1,1,3),f=s.fighters[0]
    advance(s,charge,D)
    let n=0
    for(;!f.lift&&n<30;n++)stepMatch(s,[way,0])
    return n
  }
  assert.equal(leaves(U,60),leaves(U,10)+6)
  for(const way of [U|L,U|R])assert.equal(leaves(way,60),leaves(way,10))
  for(const wait of [1,4,8,11]){
    const s=duel(1,1,3),f=s.fighters[0]
    advance(s,40,D);advance(s,wait,U);advance(s,2,U|bits.jab)
    assert.equal(f.skill,'horn','the button '+wait+' ticks after ↑')
  }
})
// Three buttons are three strengths of the same move. One button has no strength.
{
  const by=[{hits:[{at:8,box:wave,damage:4}]},{},{frames:50,hits:[{at:12,box:wave,damage:16}]}]
  taught([{...sample,hits:[{at:8,box:wave,damage:8}],by},{...sample,id:'single',command:'214',buttons:'hook',hits:[{at:8,box:wave,damage:8}],by}],()=>{
    const lost=[0,1,2].map(force=>{
      const s=duel(1,1,1.2)
      perform(s,0,'move',{force})
      assert.equal(s.fighters[0].force,force)
      until(s,()=>events(s,'hit').length)
      return 100-s.fighters[1].hp
    })
    assert.deepEqual(lost,[4,8,16])
    assert.equal(own(1,'move',2).frames,50)
    assert.deepEqual([0,1,2].map(n=>strength(own(1,'move'),own(1,'move').keys[n])),[0,1,2])
    const s=duel(1,1,1.2)
    perform(s,0,'single',{force:2})
    assert.equal(s.fighters[0].skill,'single')
    assert.equal(s.fighters[0].force,1)
    // The other punches do not bring it out.
    const other=duel(1,1,1.2)
    for(const [dir,n] of path('214'))advance(other,n,maskOfWay(dir))
    once(other,L|bits.jab,2)
    assert.equal(other.fighters[0].skill,'')
  })
}
// A press a moment before the motion is complete still means the motion, and one a
// moment after it, too. A press behind a blow that is not over yet waits for it.
taught([sample],()=>{
  const early=duel(1,1,2)
  advance(early,3,D);advance(early,2,D|R)
  stepMatch(early,[D|R|bits.jab,0]);stepMatch(early,[R|bits.jab,0])
  assert.equal(early.fighters[0].skill,'move')
  const late=duel(1,1,2)
  advance(late,3,D);advance(late,2,D|R);advance(late,2,R);advance(late,7)
  stepMatch(late,[bits.jab,0])
  assert.equal(late.fighters[0].skill,'move')
  const waiting=duel(1,1,2)
  once(waiting,bits.jab,clips.jab.frames-6)
  perform(waiting,0,'move')
  until(waiting,()=>waiting.fighters[0].skill==='move',0,0,12)
})
// A whole turn ends on the way up. He stays on the floor for a moment longer then, but
// only if he knows something to do with it, and only as long as he may mean it.
for(const known of [true,false])taught(known?[{...sample,command:'360'}]:[sample],()=>{
  for(const beat of [2,3,5])for(const late of [0,4,8,10,14]){
    const s=duel(1,1,3),f=s.fighters[0]
    for(const [dir,n] of path('360',beat))advance(s,n,maskOfWay(dir))
    advance(s,late,U)
    stepMatch(s,[U|bits.cross,0])
    assert.equal(f.skill,known&&late+beat<=11?'move':'',`the button ${late+beat} ticks after the way up`)
    assert.ok(f.skill||f.leap,'jumps')
  }
  const s=duel(1,1,3),f=s.fighters[0]
  for(const [dir,n] of path('360',3))advance(s,n,maskOfWay(dir))
  assert.equal(until(s,()=>f.lift>0,U),known?9:3)
})
// But it does not wait for ever, not even while ↑ is held: only a jump does that.
for(const command of ['360','[2]8'])taught([{...sample,command}],()=>{
  for(const beat of [1,2]){
    const s=duel(1,1,2),f=s.fighters[0]
    Object.assign(f,{move:'hurt',stun:70})
    perform(s,0,'move',{beat})
    until(s,()=>!f.stun,U)
    for(let t=0;t<20;t++){
      stepMatch(s,[U,0])
      assert.equal(f.skill,'',command+' comes out by itself')
    }
  }
})
// It takes as long as it says, at the pace it says, and does what it does at the
// frame the clip shows. ticksTo() knows in advance.
{
  const pace=[[10,.5],[20,2]],hits=[{at:24,box:wave,damage:9,stop:0}]
  taught([{...sample,hits},{...sample,id:'paced',command:'214',pace,hits}],()=>{
    for(const [id,ticks,all] of [['move',23,39],['paced',27,43]]){
      const s=duel(1,1,1.4),f=s.fighters[0]
      perform(s,0,id)
      assert.equal(f.frame,1)
      assert.equal(until(s,()=>events(s,'hit').length),ticks)
      assert.equal(ticksTo(own(1,id),24),ticks)
      assert.equal(ticks+until(s,()=>free(f)),all)
    }
  })
}
// travel: metres on the floor, to the left as well as to the right.
taught([{...sample,travel:[[2,12,.5],[20,30,-.2]]}],()=>{
  for(const seat of [0,1]){
    const s=duel(1,1,4),f=s.fighters[seat],{x,face}=f
    perform(s,seat,'move')
    const from=f.x
    until(s,()=>f.frame===12)
    near((f.x-from)*face,.5)
    until(s,()=>free(f))
    near((f.x-from)*face,.3)
    assert.notEqual(f.x,x)
  }
})
// leap, hang and land: the floor is left on that frame and comes back when gravity
// says so. The clip waits for it and goes on where it says.
taught([{...sample,frames:60,leap:[[6,.06,.03,.004]],hang:[14,17],land:50}],()=>{
  const s=duel(1,1,4),f=s.fighters[0]
  perform(s,0,'move')
  until(s,()=>f.frame===5)
  assert.equal(f.lift,0)
  const from=f.x,frames=new Set()
  let air=0
  until(s,()=>{
    if(f.lift){air++;frames.add(f.frame)}
    return air&&!f.lift
  })
  // Up and down again with that weight, and forward all the while.
  near(air,2*.06/.004,1.01)
  near(f.x-from,(air+1)*.03)
  assert.deepEqual([...frames].sort((a,b)=>a-b),[6,7,8,9,10,11,12,13,14,15,16,17])
  assert.equal(f.frame,50)
  assert.equal(events(s,'land').length,1)
  assert.equal(until(s,()=>free(f)),10)
})
// Without `hang` the last pose stays until the floor is there, and a second leap in
// the air is another way through it.
taught([{...sample,frames:20,leap:[[6,.06,.02,.004],[16,-.05,.06,.004]]}],()=>{
  const s=duel(1,1,4),f=s.fighters[0]
  perform(s,0,'move')
  until(s,()=>f.frame===16)
  assert.ok(f.rise<-.05&&f.lift>.2)
  until(s,()=>!f.lift)
  assert.equal(f.move,'idle')
})
// Whoever leaps over somebody at the wall may end up exactly where he stands, with both of
// them looking at it. The one who strikes has the other one in front of him then, no matter
// from which seat.
taught([{...sample,frames:30}],()=>{
  alike(...[0,1].map(seat=>{
    const s=duel(1,1,1),f=s.fighters[seat],foe=s.fighters[1-seat]
    perform(s,seat,'move')
    foe.face=f.face
    f.x=foe.x=stage.wall*f.face
    stepMatch(s,[0,0])
    assert.deepEqual([f.move,foe.move],['special','idle'])
    assert.ok(Math.abs(f.x)<stage.wall-.05)
    assert.equal(Math.abs(foe.x),stage.wall)
    return s
  }),'both on the same spot')
})
// Whatever stands on the first frame happens with the first step, at any pace.
taught([{...sample,frames:30,leap:[[1,.05,.02,.005]],land:24},{...sample,id:'slow',command:'214',frames:30,pace:[[30,.5]],
  gain:[[1,{gauge:100}]],shots:[{at:1,vx:.05,size:[.3,.3]}],warp:[[1,'back',.4]]}],()=>{
  const s=duel(1,1,4),f=s.fighters[0]
  perform(s,0,'move')
  advance(s,3)
  assert.ok(f.lift>.1)
  const t=duel(1,1,4),g=t.fighters[0]
  perform(t,0,'slow')
  const {x,gauge:before}=g
  advance(t,6)
  assert.deepEqual([g.gauge-before,t.made],[100,1])
  near(x-g.x,.4)
})
// An air move goes on with the jump unless it has a leap of its own.
taught([{...sample,command:'2',air:true,frames:30,hits:[{at:6,to:24,box:[0,.9,-.6,1],level:'over',damage:9}]},
  {...sample,id:'dive',command:'2',buttons:'kick',air:true,frames:30,leap:[[5,-.08,.06,.002]]}],()=>{
  const s=duel(1,1,3),f=s.fighters[0]
  perform(s,0,'move')
  const rise=f.rise,{x}=f
  assert.ok(rise>0)
  until(s,()=>f.rise<0)
  assert.equal(f.x,x)
  until(s,()=>free(f))
  // ↓ in the air may be any of the three low ones, and on the floor it does nothing.
  for(const way of [D,D|R,D|L]){
    const other=duel(1,1,3)
    once(other,U,9)
    stepMatch(other,[way|bits.cross,0])
    assert.equal(other.fighters[0].skill,'move')
  }
  const low=duel(1,1,3)
  stepMatch(low,[D|bits.cross,0])
  assert.equal(low.fighters[0].move,'dig')
  const dive=duel(1,1,3),d=dive.fighters[0],from=d.x
  perform(dive,0,'dive')
  until(dive,()=>!d.lift)
  assert.ok(d.x-from>.2)
})

// hold: the button keeps the pose. Every tick makes the blow harder, for a shot as
// well, and enough of them lead to something else.
{
  const held={frames:40,hold:{at:10,max:20,gain:.05}},shot={at:14,x:.6,vx:.1,damage:10}
  const moves=[{...sample,...held,hits:[{at:14,box:wave,damage:10}]},{...sample,...held,id:'ball',command:'214',shots:[shot]},
    {...sample,id:'big',command:'22',hold:{at:10,max:60,need:30,go:'boom'},hits:[{at:14,box:wave,damage:4}]},
    {...sample,id:'boom',part:'big',hits:[{at:6,box:wave,damage:12}],hold:{gain:.01}}]
  taught(moves,()=>{
    // `ticks` is how long the button stays down.
    const hit=(id,ticks)=>{
      const s=duel(1,1,1.4),[f,foe]=s.fighters
      perform(s,0,id)
      const from=s.tick
      until(s,()=>events(s,'hit').length,()=>s.tick-from<ticks?bits.cross:0,0,200)
      return {lost:100-foe.hp,late:s.tick-from,skill:f.skill,wait:f.wait}
    }
    assert.equal(hit('move',0).lost,10)
    assert.equal(hit('move',0).late,13)
    assert.equal(hit('move',19).wait,10)
    assert.equal(hit('move',19).lost,15)
    assert.equal(hit('move',99).lost,20)
    assert.equal(hit('move',99).late,33)
    assert.ok(hit('ball',0).lost===10&&hit('ball',19).lost===15&&hit('ball',99).lost===20)
    assert.equal(hit('big',20).skill,'big')
    assert.equal(hit('big',20).lost,4)
    assert.equal(hit('big',45).skill,'boom')
    assert.equal(hit('big',45).lost,Math.round(12*(1+.01*hit('big',45).wait)))
    assert.ok(hit('big',45).wait>=30)
    // In a trade both blows keep the charge they had before either fighter recoiled.
    const trade=duel(1,1,1.4)
    for(const way of [D,D|R,R|bits.cross])stepMatch(trade,[way,flip(way)])
    advance(trade,19,bits.cross,bits.cross)
    assert.deepEqual(trade.fighters.map(f=>f.wait),[10,10])
    until(trade,()=>events(trade,'hit').length)
    assert.deepEqual(events(trade,'hit').map(e=>e.amount),[18,18])
  })
}
// mash: pressed again in time it goes back from the end of the window, as often as
// it may. A press early in a long window counts as well as a late one.
taught([{...sample,hits:[{at:8,box:wave,damage:2},{at:14,box:wave,damage:2}],mash:{from:6,to:30,back:7,max:3}}],()=>{
  const count=when=>{
    const s=duel(1,1,1.2),f=s.fighters[0]
    perform(s,0,'move')
    let hits=0
    until(s,()=>{hits+=events(s,'hit').length;return free(f)||!f.skill},()=>!s.stop&&when(f)?bits.cross:0)
    return hits
  }
  assert.equal(count(()=>false),2)
  assert.equal(count(f=>f.frame===8&&!f.count),4)
  assert.equal(count(f=>f.frame===28&&!f.count),4)
  assert.equal(count(f=>f.frame===20),8)
  assert.equal(count(f=>f.frame===32),2)
})

// then: a button in the window leads to another part. A press shortly before the
// window opens is remembered, one that means something else does nothing.
{
  const masks={punch:bits.hook,kick:bits.shin,throw:bits.throw,jump:U,cross:bits.cross,high:bits.high}
  for(const on in masks)taught([{...sample,then:[{on,from:10,to:20,go:'next'}]},{...sample,id:'next',part:'move',frames:20}],()=>{
    const press=(at,mask)=>{
      const s=duel(1,1,3),f=s.fighters[0]
      perform(s,0,'move')
      const seen=[]
      until(s,()=>{if(f.skill==='next')seen.push(f.force);return free(f)||f.leap||!f.skill},()=>f.skill==='move'&&f.frame===at?mask:0)
      return seen
    }
    assert.ok(press(14,masks[on]).length,on)
    assert.ok(press(4,masks[on]).length,on+' a little early')
    assert.ok(!press(22,masks[on]).length,on+' too late')
    for(const other in masks){
      const same=on===other||[on,other].every(name=>['punch','cross'].includes(name))||[on,other].every(name=>['kick','high'].includes(name))
      // 'cross' is not every punch, and 'high' not every kick.
      const wanted=on==='cross'?other==='cross':on==='high'?other==='high':same
      assert.equal(!!press(14,masks[other]).length,wanted,`${other} for ${on}`)
    }
    // The strength of the second press is that of the part.
    if(on==='punch')assert.deepEqual([bits.jab,bits.cross,bits.hook].map(mask=>press(14,mask)[0]),[0,1,2])
    if(on==='throw')assert.ok(press(14,bits.jab|bits.shin).length,'both thumbs are a throw')
  })
}
// 'again' asks for the whole command once more, 'need' for what the blow has met.
taught([{...sample,frames:60,then:[{on:'again',from:10,to:50,go:'next'}]},{...sample,id:'next',part:'move',frames:20}],()=>{
  const s=duel(1,1,3),f=s.fighters[0]
  perform(s,0,'move')
  advance(s,12)
  once(s,bits.cross,2)
  assert.equal(f.skill,'move')
  perform(s,0,'move',{force:2})
  assert.equal(f.skill,'next')
  assert.equal(f.force,2)
})
for(const need of ['touch','hit','block','tip']){
  const hits=[{at:8,box:wave,damage:5,stun:40,block:40,tip:{beyond:1.4}}]
  taught([{...sample,frames:60,hits,then:[{on:'punch',from:12,to:40,need,go:'next'}]},{...sample,id:'next',part:'move',frames:20}],()=>{
    const met=(gap,other)=>{
      const s=duel(1,1,gap),f=s.fighters[0]
      if(other)advance(s,8,0,other)
      place(s,gap)
      perform(s,0,'move',{other})
      until(s,()=>f.frame===14,0,other)
      once(s,bits.jab,3)
      return f.skill==='next'
    }
    assert.deepEqual([met(1,0),met(1,R),met(1.9,0),met(4,0)],
      {touch:[true,true,true,false],hit:[true,false,true,false],block:[false,true,false,false],tip:[false,false,true,false]}[need],need)
  })
}
// It may lead to what everybody can do. Whoever has done so may go on with stronger
// blows and with the super move, but not with a special move once more: a string
// with one in it would never end.
taught([{...sample,command:'236',hits:[{at:8,box:wave,damage:2,stun:60}],then:[{on:'kick',from:9,to:36,go:'shin'},{on:'jump',from:9,to:36,go:'jump'},{on:'throw',from:9,to:36,go:'throw'}]},
  {...sample,id:'last',command:'236236',kind:'super',hits:[{at:8,box:wave,damage:30}]},
  {...sample,id:'opener',command:'214',hits:[{at:8,box:wave,damage:2,stun:60,go:'cross'}]}],()=>{
  const open=mask=>{
    const s=duel(1,1,.8),f=s.fighters[0]
    f.gauge=gauge.full
    perform(s,0,'move')
    until(s,()=>events(s,'hit').length)
    s.fighters[1].x=f.x+.8
    until(s,()=>f.frame>=9&&!s.stop)
    stepMatch(s,[mask,0])
    return s
  }
  assert.ok(open(U).fighters[0].leap)
  assert.equal(open(bits.throw).fighters[0].move,'throw')
  for(const [id,follows] of [['front',true],['high',true],['move',false],['last',true]]){
    const s=open(bits.shin),f=s.fighters[0]
    f.gauge=gauge.full
    assert.equal(f.move,'shin')
    until(s,()=>events(s,'hit').length)
    if(own(1,id)){
      perform(s,0,id)
      until(s,()=>f.skill===id||free(f),0,0,60)
      // The same press may still find him when all of it is over.
      assert.equal(f.skill===id&&f.after>0,follows,'then '+id)
    }else{
      stepMatch(s,[press[id],0])
      until(s,()=>f.move===id,0,0,30)
      // Not even behind the next blow.
      until(s,()=>events(s,'hit').length,0,0,30)
      perform(s,0,'move')
      assert.notEqual(f.skill,'move')
    }
  }
  // The same holds for a blow that follows by itself.
  const s=duel(1,1,.8),f=s.fighters[0]
  perform(s,0,'opener')
  until(s,()=>f.move==='cross')
  until(s,()=>events(s,'hit').length,0,0,30)
  perform(s,0,'move')
  assert.notEqual(f.skill,'move')
})

// parry: blows of these levels are answered, whatever they were worth. A blow from
// below, a throw and a shot are not.
taught([{...sample,frames:50,parry:{from:3,to:30,go:'answer'}},{...sample,id:'answer',part:'move',hits:[{at:5,box:wave,damage:20}]},
  {...sample,id:'floor',command:'214',frames:50,parry:{from:3,to:30,levels:['low'],go:'answer'}},
  {...sample,id:'ball',command:'22',shots:[{at:8,vx:.1,damage:7}]}],()=>{
  const meet=(id,mask,wait=6)=>{
    const s=duel(1,1,.86),[f,foe]=s.fighters
    perform(s,0,id)
    advance(s,wait)
    stepMatch(s,[0,mask])
    const seen=record(s,'parry',()=>f.skill==='answer'||f.hp<100||f.move==='held'||free(f)&&free(foe),0,0,120)
    if(!seen.length)return 'open'
    assert.equal(f.hp,100)
    assert.ok(f.gauge>=gauge.just&&f.parry)
    assert.ok(s.stop>=10)
    until(s,()=>events(s,'hit').length)
    assert.ok(foe.hp<=80)
    return 'parry'
  }
  for(const move of ['jab','cross','hook','shin','front','high','body','upper'])assert.equal(meet('move',press[move]),'parry',move)
  for(const move of ['toe','lowkick','sweep','throw'])assert.equal(meet('move',press[move]),'open',move)
  for(const move of ['toe','lowkick'])assert.equal(meet('floor',press[move]),'parry',move)
  assert.equal(meet('floor',press.cross),'open')
  assert.equal(meet('move',press.high,32),'open','after the last frame')
  // One from above is, a shot is not.
  const s=duel(1,1,1.6),[f]=s.fighters
  advance(s,20,0,L|U)
  perform(s,0,'move')
  advance(s,3)
  stepMatch(s,[0,bits.front])
  until(s,()=>events(s,'parry').length||f.hp<100,0,0,30)
  assert.equal(f.hp,100)
  // So is one whose sender is past him already: he turns to him for the answer.
  let past=0
  for(const gap of [.8,1,1.2])for(const late of [22,26,30]){
    const s=duel(1,1,gap),[f,foe]=s.fighters
    advance(s,4,0,L|U)
    advance(s,late-10)
    perform(s,0,'move')
    stepMatch(s,[0,bits.front])
    if(!record(s,'parry',()=>f.skill==='answer'||f.hp<100||free(f)&&free(foe),0,0,90).length||foe.x>=f.x)continue
    past++
    assert.equal(f.face,-1)
    until(s,()=>events(s,'hit').length)
    assert.ok(foe.hp<100)
  }
  assert.ok(past>0,'nobody was met from behind')
  const t=duel(1,1,1.6),[g]=t.fighters
  perform(t,1,'ball')
  perform(t,0,'move')
  until(t,()=>g.hp<100,0,0,60)
})

// safe: out of reach of everything, or of one kind of thing.
{
  const against=(kind,attack)=>taught([{...sample,frames:60,safe:[kind?[1,50,kind]:[1,50]]},
    {...sample,id:'ball',command:'214',shots:[{at:4,x:.3,vx:.1,damage:7}]}],()=>{
    const s=duel(1,1,.86),[f,foe]=s.fighters
    if(attack==='air'){
      place(s,1.7)
      advance(s,24,0,U|L)
      stepMatch(s,[0,bits.front])
    }
    perform(s,0,'move')
    if(attack==='strike')stepMatch(s,[0,bits.cross])
    if(attack==='throw')stepMatch(s,[0,bits.throw])
    if(attack==='shot')perform(s,1,'ball')
    until(s,()=>f.hp<100||f.move==='held'||f.frame>=48,0,0,90)
    return f.hp<100||f.move==='held'
  })
  const attacks=['strike','air','shot','throw']
  for(const attack of attacks){
    assert.equal(against('all',attack),false,'all '+attack)
    assert.equal(against('',attack),false,'without a word '+attack)
    assert.equal(against(attack,attack),false,attack+' '+attack)
    for(const kind of attacks)if(kind!==attack&&!(kind==='strike'&&attack==='air'))assert.equal(against(kind,attack),true,`${kind} against ${attack}`)
  }
  // A blow from above is a blow.
  assert.equal(against('strike','air'),false)
}
// armor: the common blows cost half and do not stop it. Special moves do, except for
// a super move, and so do throws and shots.
{
  const plated={frames:50,armor:[2,40],hits:[{at:30,box:wave,damage:10}]}
  taught([{...sample,...plated},{...sample,...plated,id:'last',kind:'super',command:'236236'},
    {...sample,id:'own',command:'6',buttons:'cross',kind:'normal',hits:[{at:6,box:wave,damage:8}]},
    {...sample,id:'other',command:'214',hits:[{at:6,box:wave,damage:8}]},{...sample,id:'ball',command:'22',shots:[{at:6,x:.3,vx:.1,damage:8}]}],()=>{
    const meet=(id,attack)=>{
      const s=duel(1,1,.86),[f,foe]=s.fighters
      perform(s,0,id)
      until(s,()=>!s.flash)
      if(own(1,attack))perform(s,1,attack)
      else stepMatch(s,[0,press[attack]])
      until(s,()=>f.skill!==id||events(s,'hit').some(e=>e.attacker===0),0,0,90)
      return {goes:f.skill===id&&foe.hp<100,hp:f.hp}
    }
    for(const attack of ['cross','high','sweep','own'])assert.ok(meet('move',attack).goes,attack)
    assert.equal(meet('move','cross').hp,100-Math.round(strikes.cross.damage/2))
    for(const attack of ['other','ball','throw'])assert.ok(!meet('move',attack).goes,attack)
    assert.ok(meet('last','other').goes)
    assert.ok(meet('last','cross').goes)
    // Not even the last point.
    const s=duel(1,1,.86),[f]=s.fighters
    f.hp=1
    perform(s,0,'move')
    stepMatch(s,[0,bits.high])
    until(s,()=>events(s,'armor').length)
    assert.equal(f.hp,1)
  })
}
// duck: what comes high passes above him.
taught([{...sample,frames:50,duck:[3,40]}],()=>{
  for(const [move,hits] of [['cross',false],['high',false],['front',true],['lowkick',true]]){
    const s=duel(1,1,.86),[f]=s.fighters
    perform(s,0,'move')
    advance(s,3)
    stepMatch(s,[0,press[move]])
    until(s,()=>f.hp<100||f.frame>=40)
    assert.equal(f.hp<100,hits,move)
  }
})
// steer: the hands still lead him. vanish: nobody finds him, and he gets past.
taught([{...sample,steer:[5,25,3]},{...sample,id:'gone',command:'214',frames:50,vanish:[4,40],travel:[[4,30,2]]}],()=>{
  for(const [way,metres] of [[0,0],[R,21*3/60],[L,-21*3/60]]){
    const s=duel(1,1,4),f=s.fighters[0]
    perform(s,0,'move')
    const from=f.x
    until(s,()=>free(f),way&&(()=>f.frame>1&&f.frame<30?way:0))
    near(f.x-from,metres,.01)
  }
  const s=duel(1,1,1),[f,foe]=s.fighters
  perform(s,0,'gone')
  advance(s,3)
  stepMatch(s,[0,bits.high])
  until(s,()=>f.frame===41)
  assert.equal(f.hp,100)
  assert.ok(f.x>foe.x+.5)
  until(s,()=>free(f)&&free(foe))
  assert.equal(f.face,-1)
})
// through: he slips past, in full view and within reach. Any other rush ends at the body
// in front of it, however fast it is.
taught([{...sample,travel:[[4,12,2.6]]},{...sample,id:'past',command:'214',travel:[[4,12,2.6]],through:[4,20]}],()=>{
  for(const seat of [0,1])for(const [id,behind] of [['move',false],['past',true]]){
    const s=duel(1,1,1.2),f=s.fighters[seat],foe=s.fighters[1-seat],side=f.face
    perform(s,seat,id)
    until(s,()=>f.frame===21)
    assert.equal((f.x-foe.x)*side>0,behind,id)
    until(s,()=>free(f)&&free(foe))
    assert.ok(Math.abs(f.x-foe.x)>gapOf(f,foe)*.8)
    assert.deepEqual([f.face,foe.face],behind?[-side,side]:[side,-side])
  }
  const s=duel(1,1,1.2),[f]=s.fighters
  perform(s,0,'past')
  stepMatch(s,[0,bits.jab])
  until(s,()=>f.hp<100)
  assert.ok(f.x<s.fighters[1].x)
})
// quiet: his warps and landings are marked, so that nobody paints or plays anything.
{
  const steps={warp:[[4,'back',.5]],leap:[[8,.04,0,.005]]}
  taught([{...sample,...steps,quiet:true},{...sample,...steps,id:'loud',command:'214'}],()=>{
    for(const [id,quiet] of [['move',true],['loud',undefined]]){
      const s=duel(1,1,3)
      perform(s,0,id)
      for(const type of ['warp','land']){
        until(s,()=>events(s,type).length)
        assert.equal(events(s,type)[0].quiet,quiet,id+' '+type)
      }
    }
  })
}
// warp: beside, in front of or away from the other one, never outside.
for(const [where,metres] of [['behind',.2],['front',.1],['back',1.5]])
  taught([{...sample,warp:[[10,where,metres]]}],()=>{
    for(const seat of [0,1])for(const middle of [0,-4.6,4.6]){
      const s=duel(1,1,1.6),f=s.fighters[seat],foe=s.fighters[1-seat]
      place(s,1.6,middle)
      perform(s,seat,'move')
      const side=Math.sign(foe.x-f.x),from=f.x
      until(s,()=>events(s,'warp').length)
      assert.ok(Math.abs(f.x)<=5.5)
      if(middle)continue
      const gap=gapOf(f,foe)+metres
      if(where==='behind'){near(f.x,foe.x+side*gap);assert.equal(f.face,-side)}
      if(where==='front'){near(f.x,foe.x-side*gap);assert.equal(f.face,side)}
      if(where==='back')near(f.x,from-side*metres)
    }
  })
// gain: health and gauge, never more than there is room for.
taught([{...sample,gain:[[10,{hp:7,gauge:200}],[20,{hp:7}]]}],()=>{
  const s=duel(1,1,3),f=s.fighters[0]
  f.hp=90
  perform(s,0,'move')
  until(s,()=>events(s,'heal').length)
  assert.equal(f.hp,97)
  assert.equal(f.gauge,gauge.use+200)
  until(s,()=>free(f))
  assert.equal(f.hp,100)
})

// ------------------------------------------------------------------- the blows
// stop: ticks both stand still. floor: only for feet on the floor. grow: a limb
// that reaches further than it is drawn. to: the last frame it can strike in.
taught([{...sample,hits:[{at:8,to:9,box:wave,damage:5,stop:17}]},{...sample,id:'quake',command:'214',hits:[{at:20,to:22,box:[0,3,0,3],damage:5,floor:true}]},
  {...sample,id:'thin',command:'22',hits:[{at:8,limb:'leftHand',damage:5}]},{...sample,id:'thick',command:'623',hits:[{at:8,limb:'leftHand',damage:5,grow:.4}]}],()=>{
  const s=duel(1,1,1.2)
  perform(s,0,'move')
  until(s,()=>events(s,'hit').length)
  assert.equal(s.stop,17)
  for(const up of [true,false]){
    const q=duel(1,1,1.4),foe=q.fighters[1]
    perform(q,0,'quake')
    if(up)once(q,0,2,U)
    until(q,()=>q.fighters[0].frame===24||foe.hp<100)
    assert.equal(foe.hp<100,!up)
  }
  const reach=id=>{
    let far=0
    for(let gap=.6;gap<2;gap+=.05){
      const s=duel(1,1,gap)
      perform(s,0,id)
      until(s,()=>s.fighters[0].frame===12||s.fighters[1].hp<100)
      if(s.fighters[1].hp<100)far=gap
    }
    return far
  }
  assert.ok(reach('thick')>reach('thin')+.3,`${reach('thick')} ${reach('thin')}`)
  // Two ticks at the end of its reach, then it is over.
  const away=duel(1,1,3)
  perform(away,0,'move')
  until(away,()=>away.fighters[0].frame===10)
  away.fighters[1].x=away.fighters[0].x+1
  advance(away,6)
  assert.equal(away.fighters[1].hp,100)
})
// push below zero: the body comes nearer instead, but never through the other one.
taught([{...sample,hits:[{at:8,box:[0,3,0,3],damage:5,push:-.30,stun:36}]}],()=>{
  for(const gap of [1,2,2.8])alike(...[0,1].map(seat=>{
    const s=duel(1,1,gap),far=()=>s.fighters[1].x-s.fighters[0].x
    perform(s,seat,'move')
    until(s,()=>events(s,'hit').length)
    const before=far()
    until(s,()=>s.fighters[1-seat].move!=='hurt')
    if(gap>2)assert.ok(far()<before-1,`from ${before} to ${far()}`)
    assert.ok(far()<=before&&far()>=.83*gapOf(...s.fighters)-.001,`from ${before} to ${far()}`)
    return s
  }),'drawn nearer from '+gap)
})
// spare: whoever has next to nothing left keeps one point for the blow behind it, also
// from what flies.
taught([{...sample,hits:[{at:8,to:9,box:wave,damage:30,spare:true},{at:20,to:21,box:wave,damage:5}]},
  {...sample,id:'dust',command:'214',shots:[{at:8,x:.6,y:1.1,vx:.1,damage:30,spare:true}]}],()=>{
  for(const [id,hp,left,last] of [['move',90,60,55],['move',7,1,0],['dust',7,1,1]]){
    const s=duel(1,1,1),foe=s.fighters[1]
    foe.hp=hp
    perform(s,0,id)
    until(s,()=>events(s,'hit').length)
    assert.equal(foe.hp,left,id+' on '+hp)
    until(s,()=>events(s,'ko').length||free(s.fighters[0]))
    assert.equal(foe.hp,last,id+' on '+hp)
    assert.equal(events(s,'ko').length,last?0:1)
  }
})
// Several blows of one move are one combo and one action: each of them finds the
// body the last one has left, and all of them count as the first when it comes to
// scaling. What follows is scaled.
taught([{...sample,hits:[10,16,22].map(at=>({at,box:wave,damage:10,stun:10}))}],()=>{
  const s=duel(1,1,1),foe=s.fighters[1]
  perform(s,0,'move')
  const hits=record(s,'hit',()=>free(s.fighters[0]))
  assert.deepEqual(hits.map(e=>[e.combo,e.amount,e.power]),[[1,10,1],[2,10,1],[3,10,2]])
  assert.equal(foe.hp,70)
  assert.equal(s.fighters[0].best,3)
  const t=duel(1,1,.8)
  stepMatch(t,[bits.cross,0])
  until(t,()=>events(t,'hit').length)
  perform(t,0,'move')
  const more=record(t,'hit',()=>free(t.fighters[0])).filter(e=>e.skill)
  assert.deepEqual(more.map(e=>e.amount),more.map(()=>Math.round(10*scaling[1])))
})
// tip: the end of it is something else than the rest. What it does not say is as in
// the rest of the blow.
taught([{...sample,hits:[{at:8,box:wave,damage:8,tip:{beyond:1.5,damage:20,fell:[.05,.02]}}]},
  {...sample,id:'plain',command:'214',hits:[{at:8,box:wave,damage:8,fell:[.05,.02],tip:{beyond:1.5}}]}],()=>{
  for(const [id,gap,lost,falls] of [['move',1.2,8,false],['move',1.9,20,true],['plain',1.2,8,true],['plain',1.9,8,true]]){
    const s=duel(1,1,gap),[f,foe]=s.fighters
    perform(s,0,id)
    until(s,()=>events(s,'hit').length)
    assert.equal(100-foe.hp,lost,id+' '+gap)
    assert.equal(foe.move==='air',falls,id+' '+gap)
    assert.equal(f.tipped,gap>1.5)
  }
})
// go: on a clean hit another part follows by itself, on a guard it does not. It is an
// action of its own, and so its damage is that of the second one.
taught([{...sample,hits:[{at:8,box:wave,damage:5,stun:40,go:'more'}]},{...sample,id:'more',part:'move',hits:[{at:8,box:wave,damage:9}]}],()=>{
  for(const other of [0,R]){
    const s=duel(1,1,1),[f,foe]=s.fighters
    advance(s,8,0,other)
    place(s,1)
    perform(s,0,'move',{other})
    const seen=new Set()
    until(s,()=>{seen.add(f.skill);return free(f)},0,other)
    assert.equal(seen.has('more'),!other)
    if(!other)assert.equal(foe.hp,95-Math.round(9*scaling[1]))
  }
})

// grab and carry: hands that close on whoever stands there, guard or not. The body
// hangs where the path says, is struck while it is held, and is let go by the last
// blow. Nobody can wind himself out of it.
{
  const path=[[1,1,0,0],[20,1.2,.5,0],[40,.8,.1,0]]
  const throwing=[{...sample,command:'360',frames:30,grab:{from:6,to:9,reach:.5,go:'hold'}},
    {...sample,id:'hold',part:'move',frames:50,carry:{path,turn:20,style:'slam'},
      hits:[{at:10,held:true,damage:6,y:1.3},{at:18,held:true,damage:6},{at:40,held:true,damage:10,fell:[.05,.06],side:-1}]},
    {...sample,id:'plain',command:'63214',frames:30,grab:{from:6,to:9,reach:.5}},
    {...sample,id:'leap',command:'623',frames:40,grab:{from:6,to:20,reach:.6,air:true,high:1,go:'hold'}}]
  taught(throwing,()=>{
    for(const seat of [0,1])for(const other of [0,seat?L:R,bits.throw]){
      const s=duel(1,1,1),f=s.fighters[seat],foe=s.fighters[1-seat],way=()=>other===bits.throw&&f.skill!=='hold'?0:other
      perform(s,seat,'move',{other:way})
      const face=f.face,drive=seat?[way,0]:[0,way]
      foe.x=f.x+face
      until(s,()=>foe.move==='held',...drive)
      assert.equal(events(s,'grab')[0].skill,'hold')
      assert.equal(f.grab,true)
      const hits=[]
      let {x,lift}=foe
      until(s,()=>{
        hits.push(...events(s,'hit'))
        // Nobody jumps into the hands, he is drawn in within six frames.
        if(foe.move==='held'&&f.frame<7){
          assert.ok(Math.hypot(foe.x-x,foe.lift-lift)<.12,`${foe.x-x} ${foe.lift-lift} in frame ${f.frame}`)
          x=foe.x;lift=foe.lift
        }
        if(foe.move!=='held'||f.frame<7||s.stop)return foe.move==='air'
        const at=grip(f)
        assert.equal(at.style,'slam')
        near((foe.x-f.x)*face,gapOf(f,foe)*at.x,.001)
        near(foe.lift,at.y,.001)
        assert.equal(f.face,f.frame<20?face:-face)
        return false
      },...drive)
      assert.deepEqual(hits.map(e=>e.amount),[6,6,10])
      assert.deepEqual(hits.map(e=>!!e.held),[true,true,false])
      assert.equal(hits[0].y,1.3)
      assert.equal(foe.combo,3)
      assert.equal(Math.sign(foe.push),-face)
      until(s,()=>free(foe)&&free(f),...drive)
    }
    // Not out of reach, not in the air, not in the middle of a stun.
    for(const [gap,ready] of [[1.6,()=>{}],[1,s=>once(s,0,8,U)],[1,s=>{s.fighters[1].stun=30;s.fighters[1].move='guard'}]]){
      const s=duel(1,1,gap)
      ready(s)
      Object.assign(s.fighters[0],{move:'special',skill:'move',force:1,frame:1})
      until(s,()=>s.fighters[0].frame===10)
      assert.notEqual(s.fighters[1].move,'held')
    }
    // Without a part of his own it is the throw everybody knows, and that one can be
    // escaped from.
    const s=duel(1,1,1)
    perform(s,0,'plain')
    until(s,()=>s.fighters[1].move==='held')
    assert.equal(s.fighters[0].move,'toss')
    once(s,0,1,bits.throw)
    until(s,()=>events(s,'tech').length)
    // Hands that reach up take whoever jumps, and nobody else.
    for(const up of [true,false]){
      const s=duel(1,1,1),foe=s.fighters[1]
      if(up)once(s,0,14,U)
      Object.assign(s.fighters[0],{move:'special',skill:'leap',force:1,frame:1})
      until(s,()=>s.fighters[0].skill==='hold'||s.fighters[0].frame===21)
      assert.equal(foe.move==='held',up)
      if(up)assert.ok(foe.lift>.2)
    }
  })
  // The wall does not let go of either of them.
  taught(throwing,()=>{
    for(const middle of [-5,5]){
      const s=duel(1,1,1)
      place(s,1,middle)
      perform(s,0,'move')
      until(s,()=>{
        for(const f of s.fighters)assert.ok(Math.abs(f.x)<=5.5)
        return s.fighters.every(free)&&s.fighters[1].hp<100
      })
    }
  })
}
// A blow that takes hold: on a clean hit the body stays in the hands, on a guard not,
// and somebody who is struck on the same tick has no hand free.
taught([{...sample,hits:[{at:8,box:wave,damage:5,go:'hold'}]},{...sample,id:'hold',part:'move',frames:40,carry:{path:[[1,1,0,0],[30,1,.3,0]]},
  hits:[{at:12,held:true,damage:5},{at:30,held:true,damage:9,fell:[.05,.05]}]}],()=>{
  const s=duel(1,1,1),[f,foe]=s.fighters
  perform(s,0,'move')
  until(s,()=>foe.move==='held')
  until(s,()=>foe.move==='air')
  assert.equal(foe.hp,95-Math.round(5*scaling[1])-Math.round(9*scaling[1]))
  assert.equal(foe.combo,3)
  const g=duel(1,1,1)
  advance(g,8,0,R)
  place(g,1)
  perform(g,0,'move',{other:R})
  until(g,()=>{assert.notEqual(g.fighters[1].move,'held');return free(g.fighters[0])},0,R)
  const both=duel(1,1,1)
  for(const f of both.fighters)Object.assign(f,{move:'special',skill:'move',force:1,frame:7})
  stepMatch(both,[0,0])
  // Each of them was caught in the middle of his own.
  assert.deepEqual(both.fighters.map(f=>[f.move,f.hp]),[['hurt',94],['hurt',94]])
  // Nor does the first of the two get killed by it: the body is still needed.
  const last=duel(1,1,1)
  last.fighters[1].hp=2
  perform(last,0,'move')
  until(last,()=>last.fighters[1].move==='held')
  assert.equal(last.fighters[1].hp,1)
  until(last,()=>last.phase==='round')
  assert.equal(last.winner,0)
})

// Hands that take hold of a body in the air count like a blow to it, and it does not
// forget how often it was struck: nobody is kept up there for ever.
{
  const quick={...sample,frames:20},box=[0,2.4,0,3]
  const pluck={...quick,grab:{from:4,to:14,reach:.9,air:true,high:.4,go:'hold'}},snatch={...quick,hits:[{at:4,to:14,box,damage:5,go:'hold'}]}
  const hold={...sample,id:'hold',part:'move',frames:26,carry:{path:[[1,1,.5,0],[20,1,.6,0]]},hits:[{at:20,held:true,damage:4,fell:[.05,0]}]}
  for(const move of [pluck,snatch])taught([move,hold],()=>{
    const s=duel(1,1,1,{drill:true}),[f,foe]=s.fighters
    let holds=0
    Object.assign(foe,{move:'air',rise:.03,lift:.3,combo:1,links:1})
    until(s,()=>{
      if(free(f)&&!f.queue.length)f.queue=[[bits.cross,11,'move']]
      holds+=events(s,'grab').length
      if(foe.move==='air')foe.x=f.x+f.face
      return foe.move==='down'
    },0,0,900)
    assert.equal(holds,juggles,'a body in the air is held '+holds+' times')
  })
}

// A blow with a direction: part of the common strings, nothing for the gauge but
// what it does. `tier` is its place in a string, `cancel` false its end.
taught([{...sample,id:'step',command:'6',buttons:'cross',kind:'normal',tier:3,hits:[{at:10,box:wave,damage:8,stun:30}]},
  {...sample,id:'end',command:'4',buttons:'cross',kind:'normal',tier:3,cancel:false,hits:[{at:10,box:wave,damage:8,stun:30}]},
  {...sample,hits:[{at:8,box:wave,damage:8}]}],()=>{
  const after=(first,then)=>{
    const s=duel(1,1,.9),f=s.fighters[0]
    if(own(1,first))perform(s,0,first)
    else stepMatch(s,[press[first],0])
    until(s,()=>events(s,'hit').length)
    s.fighters[1].x=f.x+.9
    if(own(1,then))perform(s,0,then)
    else stepMatch(s,[press[then],0])
    until(s,()=>f.after||free(f))
    return f.after?f.skill||f.move:''
  }
  assert.equal(after('jab','step'),'step')
  assert.equal(after('cross','step'),'step')
  assert.equal(after('hook','step'),'')
  assert.equal(after('step','high'),'high')
  assert.equal(after('step','cross'),'')
  assert.equal(after('step','move'),'move')
  assert.equal(after('end','high'),'high')
  assert.equal(after('end','move'),'')
  for(const id of ['step','move']){
    const s=duel(1,1,.9)
    advance(s,8,0,R)
    place(s,.9)
    perform(s,0,id,{other:R})
    until(s,()=>events(s,'block').length,0,R)
    assert.equal(s.fighters[0].gauge,Math.round(8*gauge.deal*gauge.press)+(id==='move'?gauge.use:0))
  }
})
// The chip on a guard is an eighth and never the last point, and some do not pay it.
// Nobody pays it for a blow, with a direction or without.
taught([{...sample,hits:[{at:8,box:wave,damage:24}]},{...sample,id:'poke',kind:'normal',tier:3,command:'6',buttons:'hook',hits:[{at:8,box:wave,damage:24}]}],()=>{
  for(const id of ['poke','cross']){
    const s=duel(1,1,.9)
    advance(s,8,0,R)
    place(s,.9)
    if(id==='poke')perform(s,0,id,{other:R})
    else stepMatch(s,[press[id],R])
    until(s,()=>events(s,'block').length,0,R)
    assert.equal(s.fighters[1].hp,100,'chip of '+id)
  }
  for(const id of ids){
    const s=duel(1,id,1),foe=s.fighters[1]
    advance(s,8,0,R)
    place(s,1)
    perform(s,0,'move',{other:R})
    until(s,()=>events(s,'block').length,0,R)
    assert.equal(foe.hp,100-3*traits[id].chip,'chip of '+id)
    const weak=duel(1,id,1)
    weak.fighters[1].hp=2
    advance(weak,8,0,R)
    place(weak,1)
    perform(weak,0,'move',{other:R})
    until(weak,()=>events(weak,'block').length,0,R)
    assert.equal(weak.fighters[1].hp,traits[id].chip?1:2)
  }
})

// ---------------------------------------------------------------------- shots
const bolt={at:6,x:.6,y:1.1,vx:.08,damage:10,stun:24,block:18}
const fire=(shot,id='ball',more={})=>({...sample,id,command:id==='ball'?'214':'22',frames:20,shots:[{...bolt,...shot}],...more})
// Fires once and tells where the shot is on every tick of its life.
const flight=(shot,gap=9)=>taught([fire(shot)],()=>{
  const s=duel(1,1,3)
  place(s,gap)
  perform(s,0,'ball')
  until(s,()=>s.shots.length)
  assert.equal(events(s,'shot').length,1)
  const {x}=s.fighters[0],rows=[]
  until(s,()=>{if(s.shots.length)rows.push({...s.shots[0],x:s.shots[0].x-x});return !s.shots.length||s.fighters[1].hp<100},0,0,900)
  return {rows,s}
},1)
// Speed, weight and thrust, a delay before it moves and the end of its life.
{
  const plain=flight({vx:.02,life:50}).rows
  assert.equal(plain.length,49)
  near(plain[0].x,.62);near(plain[48].x,.6+49*.02,.003);near(plain[48].y,1.1)
  const heavy=flight({vx:.02,vy:.05,ay:-.004,y:.8,life:60}).rows
  assert.ok(Math.max(...heavy.map(e=>e.y))>1.05)
  assert.ok(heavy.at(-1).y>=.15&&heavy.length<40,'without bounce or rest it ends on the floor')
  const thrust=flight({vx:.01,ax:.004,life:30}).rows
  near(thrust[9].vx,.05,.0011)
  const late=flight({vx:.05,delay:12,life:40}).rows
  near(late[11].x,.6);near(late[14].x,.75)
  const turning=flight({vx:.05,back:20,life:60}).rows
  assert.ok(turning.at(-1).x<.2&&Math.max(...turning.map(e=>e.x))>1.4)
  const waving=flight({vx:.02,wave:[.3,40],life:80}).rows
  near(Math.max(...waving.map(e=>e.y)),1.4,.01);near(Math.min(...waving.map(e=>e.y)),.8,.01)
}
// On the floor it bounces, stays, or is gone.
{
  const falling={vx:.03,vy:.02,ay:-.003,y:1,size:[.2,.2],life:200}
  const ball=flight({...falling,bounce:.7}).rows,high=[]
  for(let i=1;i<ball.length-1;i++)if(ball[i].y>ball[i-1].y&&ball[i].y>=ball[i+1].y)high.push(ball[i].y)
  assert.ok(high.length>=3&&high.every((y,i)=>!i||y<high[i-1]),'bounces '+high)
  assert.ok(ball.every(e=>e.y>=.1))
  const trap=flight({...falling,rest:true}).rows
  assert.equal(trap.length,199)
  near(trap.at(-1).y,.1)
  assert.equal(trap.at(-1).x,trap.at(-60).x)
}
// It strikes the first body in its way, flies the way its sender looked, and reports
// itself. What is guarded low or high is guarded the same way as a blow.
taught([fire({}),fire({level:'low',y:.2,size:[.4,.4]},'crawl'),{...fire({level:'over',y:1.3},'drop'),command:'623'}],()=>{
  for(const seat of [0,1]){
    const s=duel(1,1,3),foe=s.fighters[1-seat]
    perform(s,seat,'ball')
    until(s,()=>events(s,'hit').length)
    const [hit]=events(s,'hit')
    assert.deepEqual([hit.skill,hit.move,hit.attacker,hit.amount],['ball','special',seat,10])
    assert.equal(foe.hp,90)
    assert.equal(Math.sign(foe.push),seat?-1:1)
    assert.equal(s.shots.length,0)
    assert.equal(events(s,'fade').length,1)
  }
  for(const [id,way,stopped] of [['ball',R,true],['ball',R|D,true],['crawl',R,false],['crawl',R|D,true],['drop',R,true],['drop',R|D,false]]){
    const s=duel(1,1,2.6)
    perform(s,0,id,{other:way})
    until(s,()=>events(s,'hit').length||events(s,'block').length||events(s,'just').length,0,way,120)
    assert.equal(!events(s,'hit').length,stopped,id+' '+way)
    if(stopped)assert.equal(s.fighters[1].hp,99)
  }
  // On a guard a shot costs a little and never the last point.
  const s=duel(1,1,2.6)
  s.fighters[1].hp=1
  perform(s,0,'ball',{other:R})
  until(s,()=>events(s,'block').length,0,R,90)
  assert.equal(s.fighters[1].hp,1)
})
// wait: it is there before it hurts. size: what can be touched. from: it comes up
// where the other one stands. stop, fell and power are those of a blow.
taught([fire({vx:0,x:1,wait:40,life:80}),fire({from:'foe',x:.1,y:.4,vx:0,size:[.6,.8],wait:20,life:40,fell:[.06,.02],power:2,stop:21},'pillar'),
  {...fire({y:1.5,size:[.2,.2]},'over'),command:'623'}],()=>{
  const s=duel(1,1,2)
  s.fighters[1].x=s.fighters[0].x+1.6
  perform(s,0,'ball')
  until(s,()=>s.shots.length)
  s.fighters[1].x=s.shots[0].x
  until(s,()=>s.fighters[1].hp<100)
  assert.equal(s.shots.length,0)
  const t=duel(1,1,4)
  perform(t,0,'pillar')
  until(t,()=>t.shots.length)
  near(t.shots[0].x,t.fighters[1].x+.1,.001)
  assert.deepEqual(events(t,'shot').map(({x,y})=>[x,y]),[[t.shots[0].x,t.shots[0].y]])
  // From either seat it comes up where he stood when the tick began.
  for(const way of [L,R]){
    const pair=[0,1].map(seat=>{
      const s=duel(1,1,3)
      perform(s,seat,'pillar',{other:seat?flip(way):way})
      until(s,()=>s.shots.length,seat?flip(way):0,seat?0:way)
      return s
    })
    alike(...pair,'a pillar while he walks')
  }
  assert.equal(until(t,()=>events(t,'hit').length),20)
  assert.equal(t.fighters[1].move,'air')
  assert.equal(t.stop,21)
  // Whoever is no longer there is not struck.
  const away=duel(1,1,4)
  perform(away,0,'pillar')
  until(away,()=>away.shots.length)
  until(away,()=>!away.shots.length,0,L)
  assert.equal(away.fighters[1].hp,100)
  for(const way of [0,D]){
    const s=duel(1,1,2.6)
    perform(s,0,'over',{other:way})
    until(s,()=>s.fighters[0].move==='idle'&&!s.shots.length,0,way,200)
    assert.equal(s.fighters[1].hp<100,!way,'a small one passes above a crouch')
  }
})
// hits and every: how often it strikes and how long it waits in between. pull draws
// the body to the sender.
taught([fire({vx:.004,hits:3,every:12,life:200,stun:30,push:0}),fire({vx:.05,pull:.05},'hook')],()=>{
  const s=duel(1,1,1.6)
  perform(s,0,'ball')
  const hits=record(s,'hit',()=>settled(s))
  assert.equal(hits.length,3)
  for(let i=1;i<3;i++)assert.ok(hits[i].tick-hits[i-1].tick>=12,'gap '+(hits[i].tick-hits[i-1].tick))
  // All three are one action.
  assert.deepEqual(hits.map(e=>e.amount),[10,10,10])
  for(const seat of [0,1]){
    const s=duel(1,1,2.4),[f,foe]=seat?[s.fighters[1],s.fighters[0]]:s.fighters
    perform(s,seat,'hook')
    const {x}=foe
    until(s,()=>events(s,'hit').length)
    advance(s,30)
    assert.ok((foe.x-x)*f.face<-.15,'pulled '+(foe.x-x)*f.face)
  }
})
// limit: so many may be on the stage. The same hands give nothing special as long as
// they are, and a part that nobody can refuse takes the oldest one away.
for(const limit of [1,2])taught([fire({vx:.03,life:300,limit}),{...sample,id:'more',command:'22',frames:30,then:[{on:'punch',from:4,to:20,go:'extra'}]},
  {...sample,id:'extra',part:'more',frames:12,shots:[{...bolt,vx:.01,life:300,limit}]}],()=>{
  const s=duel(1,1,3),f=s.fighters[0]
  place(s,6)
  for(let n=1;n<=limit+1;n++){
    perform(s,0,'ball')
    assert.equal(f.skill,n>limit?'':'ball',`${n} of ${limit}`)
    until(s,()=>free(f))
    assert.equal(s.shots.length,Math.min(n,limit))
  }
  const t=duel(1,1,3),g=t.fighters[0]
  place(t,6)
  for(let n=1;n<=limit+2;n++){
    perform(t,0,'more')
    advance(t,4)
    stepMatch(t,[bits.cross,0])
    until(t,()=>free(g))
    assert.equal(t.shots.length,Math.min(n,limit))
    assert.equal(t.shots.at(-1).n,n)
  }
})
// Two that meet take a hit from each other, unless one of them cannot be stopped.
const both=(id,other,play)=>{
  const s=duel(1,1,4)
  Object.assign(s.fighters[0],{move:'special',skill:id,force:1,frame:1})
  Object.assign(s.fighters[1],{move:'special',skill:other,force:1,frame:1})
  return play(s)
}
taught([fire({}),fire({hits:3},'strong'),{...fire({clash:false},'ghost'),command:'623'}],()=>{
  both('ball','ball',s=>{
    until(s,()=>events(s,'clash').length)
    until(s,()=>settled(s))
    assert.deepEqual(s.fighters.map(f=>f.hp),[100,100])
  })
  both('strong','ball',s=>{
    until(s,()=>events(s,'clash').length)
    assert.deepEqual(s.shots.map(e=>[e.seat,e.hits]),[[0,2]])
    until(s,()=>events(s,'hit').length)
    assert.deepEqual(s.fighters.map(f=>f.hp),[100,90])
  })
  both('ghost','ball',s=>{
    until(s,()=>s.fighters.every(f=>f.hp<100))
    assert.deepEqual(s.fighters.map(f=>f.hp),[90,90])
  })
})
// wall: it stops shots and bodies until it is worn out or old. Its owner walks
// through it, and whoever jumps gets over it. With a bite of nothing it hurts nobody.
taught([fire({x:.8,y:.6,vx:0,size:[.2,1.2],wall:true,bite:0,hits:2,life:400}),fire({x:.4,vx:.09},'bolt'),
  {...sample,id:'rush',command:'623',travel:[[2,12,2.4]]}],()=>{
  const up=(gap=3)=>{
    const s=duel(1,1,gap)
    perform(s,0,'ball')
    until(s,()=>free(s.fighters[0]))
    assert.equal(s.shots.length,1)
    return s
  }
  for(const way of [L,'dash','rush','jump']){
    const s=up(2.4),[f,foe]=s.fighters,{x}=s.shots[0],edge=x+(.2+gapOf(foe,foe))/2
    foe.x=x+1.2
    if(way==='dash')for(const mask of [L,0])stepMatch(s,[0,mask])
    if(way==='rush')perform(s,1,'rush')
    else advance(s,8,0,way==='jump'?L|U:L)
    for(let t=0;t<70;t++){
      stepMatch(s,[0,way===L?L:0])
      assert.ok(way==='jump'||foe.x>=edge-.001,`${way} gets to ${foe.x}`)
    }
    if(way==='jump')assert.ok(foe.x<x,'over the wall')
    assert.ok(foe.hp===100)
    // Whoever built it is not held up.
    place(s,2.4)
    foe.x=5
    advance(s,90,R)
    assert.ok(f.x>x+.4)
  }
  // Two shots, then it is gone.
  const s=up(4)
  for(const left of [1,0]){
    perform(s,1,'bolt')
    until(s,()=>events(s,'clash').length)
    assert.equal(s.shots.filter(e=>e.skill==='ball').length,left)
    until(s,()=>free(s.fighters[1]))
  }
  assert.equal(s.fighters[0].hp,100)
  // Nobody raises his hands against it, walking away works right behind it.
  const t=up(2.4),foe=t.fighters[1]
  t.fighters[0].x=-3
  foe.x=t.shots[0].x+.5
  advance(t,20,0,R)
  assert.equal(foe.move,'walk')
  // It holds up whoever is pushed into it, and the push goes to the other one.
  const cornered=up(2.4),[f]=cornered.fighters
  const e=cornered.shots[0]
  cornered.fighters[1].x=e.x-.45
  f.x=e.x-1.3
  assert.ok(free(cornered.fighters[1]))
  const {x:from}=f
  stepMatch(cornered,[bits.front,0])
  until(cornered,()=>events(cornered,'hit').length)
  const {x:struck}=f
  advance(cornered,40)
  assert.ok(cornered.fighters[1].x<=e.x-(.2+gapOf(f,f))/2+.001)
  assert.ok(f.x<struck-.05&&f.x>from-1)
  // If it comes up around somebody it moves him out, a hand's breadth at a time.
  const around=up(2.4),body=around.fighters[1]
  body.x=around.shots[0].x+.02
  for(let last=body.x,t=0;t<10;t++){
    stepMatch(around,[0,0])
    assert.ok(body.x>=last&&body.x-last<.07)
    last=body.x
  }
  near(body.x,around.shots[0].x+(.2+gapOf(body,body))/2,.002)
  // Blows break it as well, each of them once.
  const broken=up(2.4),d=broken.fighters[1]
  for(const left of [1,0]){
    d.x=broken.shots[0].x+.6
    stepMatch(broken,[0,bits.front])
    until(broken,()=>free(d))
    assert.equal(broken.shots.length,left)
  }
  // Two who are pushed on the same tick are pushed alike, whoever sits on which side.
  for(const [x,gap] of [[0,.9],[1.4,.5],[-5.4,.7],[-5.48,1.72]])for(const [a,b] of [[-.05,.05],[-.09,-.05],[.06,-.04],[-.09,.02]]){
    const slide=turn=>{
      const s=duel(1,1,1),f=s.fighters[turn?1:0],foe=s.fighters[turn?0:1],k=turn?-1:1
      Object.assign(f,{x:k*x,push:k*a,move:'hurt',stun:30})
      Object.assign(foe,{x:k*(x+gap),push:k*b,move:'hurt',stun:30})
      advance(s,12)
      return [f,foe].map(f=>f.x*k+0)
    }
    assert.deepEqual(slide(true),slide(false),`${a} and ${b} at ${x}`)
  }
  // Between it and the wall of the stage there may be no room for both.
  const tight=up(2.4),[owner,other]=tight.fighters
  Object.assign(tight.shots[0],{x:-4.6})
  owner.x=-5.5;other.x=-5.2
  for(let t=0;t<60;t++){
    stepMatch(tight,[t%20?0:bits.jab,R])
    for(const f of tight.fighters)assert.ok(Math.abs(f.x)<=5.5,'pushed out to '+f.x)
  }
  // Against the wall of the stage there is no room to be moved to.
  const pinned=up(2.4),last=pinned.fighters[1]
  pinned.shots[0].x=5.4
  last.x=5.5
  advance(pinned,30,0,L)
  assert.ok(last.x<=5.5)
})
// bite: so long it hurts where it comes up, and then it only stands there. drive makes
// something else of it, for instance a shot. That one is never sent by itself.
taught([fire({x:1.2,y:.6,vx:0,size:[.2,1.2],wall:true,bite:6,wait:4,hits:2,life:400}),
  {...sample,id:'kick',command:'22',frames:30,drive:{from:6,to:12,skill:'ball',k:1,box:[0,1.4,0,2]}}].map((move,i)=>
    i?move:{...move,shots:[...move.shots,{...bolt,vx:.12,damage:14,later:true}]}),()=>{
  for(const [when,hurts] of [[0,true],[30,false]]){
    const s=duel(1,1,3),[f,foe]=s.fighters
    perform(s,0,'ball')
    until(s,()=>s.shots.length)
    advance(s,30)
    assert.equal(s.shots.length,1,'the second one is not sent')
    s.shots[0].age=when
    foe.x=s.shots[0].x+.1
    advance(s,20)
    assert.equal(foe.hp<100,hurts)
  }
  const s=duel(1,1,4),[f,foe]=s.fighters
  perform(s,0,'ball')
  until(s,()=>free(f)&&s.shots.length)
  advance(s,20)
  perform(s,0,'kick')
  until(s,()=>s.shots[0].k===1)
  assert.equal(s.shots.length,1)
  near(s.shots[0].vx,.12)
  until(s,()=>events(s,'hit').length)
  assert.equal(foe.hp,86)
  until(s,()=>settled(s))
  // Every kick moves it once, and the next one again.
  const t=duel(1,1,5),[g]=t.fighters
  perform(t,0,'ball')
  until(t,()=>free(g)&&t.shots.length)
  for(let kick=0;kick<3;kick++){
    perform(t,0,'kick')
    let pushes=0
    until(t,()=>{
      pushes+=events(t,'reflect').length
      // It stays within reach of the foot.
      Object.assign(t.shots[0],{x:g.x+.8,hits:2,age:Math.min(t.shots[0].age,20)})
      return free(g)
    })
    assert.equal(pushes,1,'kick '+kick)
  }
})
// frail: gone when its sender is struck. Others stay.
taught([fire({vx:.004,life:300,frail:true}),fire({vx:.004,life:300},'loyal')],()=>{
  for(const [id,left] of [['ball',0],['loyal',1]]){
    const s=duel(1,1,3)
    perform(s,0,id)
    until(s,()=>s.shots.length)
    s.shots[0].x=-4
    until(s,()=>free(s.fighters[0]))
    place(s,.9)
    stepMatch(s,[0,bits.cross])
    until(s,()=>events(s,'hit').length)
    assert.equal(s.shots.length,left,id)
  }
})
// One that was on its way before breaks a hold. Whoever was held falls on the same tick,
// and does not hang in the air while the blow is felt.
taught([{...sample,command:'360',frames:30,grab:{from:6,to:9,reach:.5,go:'hold'}},
  {...sample,id:'hold',part:'move',frames:50,carry:{path:[[1,1,0,0],[40,1,.4,0]]},hits:[{at:40,held:true,damage:10,fell:[.05,.06]}]},fire({vx:.02})],()=>{
  const t=duel(1,1,3)
  perform(t,0,'ball')
  until(t,()=>t.shots.length)
  const s=duel(1,1,1),[f,foe]=s.fighters
  perform(s,0,'move')
  foe.x=f.x+f.face
  until(s,()=>foe.move==='held'&&f.frame===12)
  s.shots=[{...t.shots[0],seat:1,x:f.x,y:1,dir:-f.face}]
  until(s,()=>events(s,'hit').some(e=>e.attacker===1),0,0,9)
  assert.deepEqual([f.move,foe.move],['hurt','air'])
  assert.ok(s.stop>0)
  until(s,()=>free(foe)&&free(f))
})
// reflect sends it back, quicker, and it belongs to whoever did so. The match still
// knows whose move it was. swallow takes it and fills the gauge.
{
  const moves=[fire({vx:.06}),{...sample,id:'mirror',command:'22',frames:50,reflect:{from:4,to:40,speed:2,box:[0,.9,.3,2]}},
    {...sample,id:'mouth',command:'623',frames:50,swallow:{from:4,to:40,gauge:150}}]
  // The one who turns it knows nothing about bolts.
  taught([moves[0]],()=>taught(moves.slice(1),()=>{
    const s=duel(1,2,2.6),[f,foe]=s.fighters
    perform(s,0,'ball')
    perform(s,1,'mirror')
    until(s,()=>events(s,'reflect').length)
    assert.equal(s.shots[0].seat,1)
    near(s.shots[0].vx,.12)
    assert.ok(s.stop>0&&foe.touch)
    until(s,()=>events(s,'hit').length)
    const [hit]=events(s,'hit')
    assert.deepEqual([hit.attacker,hit.skill,hit.owner],[1,'ball',1])
    assert.equal(foe.hp,100)
    assert.equal(100-f.hp,Math.round(10*traits[2].power))
    assert.ok(f.push<0)
    until(s,()=>settled(s))
    const t=duel(1,2,2.6)
    perform(t,0,'ball')
    perform(t,1,'mouth')
    const {gauge:before}=t.fighters[1]
    until(t,()=>events(t,'swallow').length)
    assert.equal(t.shots.length,0)
    assert.deepEqual(events(t,'fade').map(e=>[e.quiet,e.shot.eaten]),[[true,true]])
    assert.equal(t.fighters[1].gauge,before+150)
    until(t,()=>settled(t))
    assert.deepEqual(t.fighters.map(f=>f.hp),[100,100])
    // One mouthful fills it once, however many pieces it came in.
    const u=duel(1,2,2.6),eater=u.fighters[1]
    perform(u,0,'ball')
    perform(u,1,'mouth')
    until(u,()=>u.shots.length)
    const {gauge:empty}=eater,[piece]=u.shots
    u.shots=[0,.02,.3].map((late,k)=>({...piece,n:piece.n+k,x:piece.x-late*piece.dir}))
    let pieces=0
    until(u,()=>{pieces+=events(u,'swallow').length;return !u.shots.length})
    assert.deepEqual([pieces,eater.gauge,eater.hp],[3,empty+150,100])
  },2))
  // Not what nothing can stop, not outside the box, not too late.
  for(const [shot,more] of [[{clash:false},{}],[{y:.15,size:[.2,.2],level:'low'},{}],[{},{frames:9,reflect:{from:2,to:3}}]])
    taught([fire({vx:.06,...shot}),{...moves[1],...more}],()=>{
      const s=duel(1,1,2.2)
      perform(s,0,'ball')
      perform(s,1,'mirror')
      until(s,()=>s.fighters[1].hp<100,0,0,120)
    })
}
// What happens on one and the same tick. A shot meets the body as the blow has left
// it: one that is in the air cannot guard, one that is being held is out of reach.
{
  const flying=(s,seat,skill,x)=>{
    const f=s.fighters[seat]
    s.made++
    s.shots=[...s.shots,{n:s.made,seat,id:f.id,skill,force:1,k:0,x,y:1.1,o:1.1,dir:f.face,vx:0,vy:0,age:5,hits:1,rest:0}]
  }
  const begun=(f,skill,frame)=>Object.assign(f,{move:'special',skill,force:1,frame})
  taught([fire({vx:.02}),{...sample,id:'low',hits:[{at:10,box:[0,2,0,.5],level:'low',damage:5,fell:[.06,.02]}]},
    {...sample,id:'catch',command:'623',hits:[{at:10,box:wave,damage:5,go:'hug'}]},
    {...sample,id:'hug',part:'catch',frames:40,carry:{path:[[1,1,0,0]]},hits:[{at:20,held:true,damage:10,fell:[.05,.05]}]},
    {...sample,id:'coil',command:'360',grab:{from:5,to:8,reach:.4,go:'squeeze'}},
    {...sample,id:'squeeze',part:'coil',frames:40,carry:{path:[[1,1,0,0]]},hits:[{at:20,held:true,damage:10,fell:[.05,.05]}]}],()=>{
    for(const seat of [0,1]){
      const back=seat?L:R,masks=seat?[back,0]:[0,back]
      const s=duel(1,1,1),d=s.fighters[1-seat]
      begun(s.fighters[seat],'low',9)
      flying(s,seat,'ball',d.x)
      stepMatch(s,masks)
      assert.equal(d.move,'air')
      assert.ok(d.lift&&!events(s,'block').length)
      until(s,()=>settled(s))
      const t=duel(1,1,1),held=t.fighters[1-seat]
      begun(t.fighters[seat],'catch',9)
      flying(t,seat,'ball',held.x)
      stepMatch(t,[0,0])
      assert.equal(held.move,'held')
      until(t,()=>settled(t))
      // His own shot does not take somebody out of the hands of its sender either.
      const u=duel(1,1,.9)
      begun(u.fighters[seat],'coil',4)
      Object.assign(u.fighters[1-seat],{move:'throw',frame:4})
      stepMatch(u,[0,0])
      assert.equal(u.fighters[1-seat].move,'held','a throw of his own is stronger, seat '+seat)
    }
    // Two of the same kind let go of each other, whoever sits where.
    for(const own of [true,false]){
      const s=duel(1,1,.9)
      for(const f of s.fighters)own?begun(f,'coil',4):Object.assign(f,{move:'throw',frame:4})
      stepMatch(s,[0,0])
      assert.equal(events(s,'tech').length,1)
      assert.deepEqual(s.fighters.map(f=>f.move),['back','back'])
    }
  })
}
// Whatever flies is gone when the round is.
taught([fire({vx:0,x:3.5,life:900})],()=>{
  const s=duel(1,1,2)
  perform(s,0,'ball')
  until(s,()=>s.shots.length)
  s.fighters[1].hp=1
  s.fighters[1].x=s.fighters[0].x+.9
  until(s,()=>free(s.fighters[0]))
  stepMatch(s,[bits.jab,0])
  until(s,()=>s.phase==='round')
  assert.equal(s.shots.length,0)
})

// A shot is guarded and avoided like a blow of the same level: what comes high goes
// over whoever ducks, even if it is large enough to touch him.
for(const [level,ducked,stood] of [['high',true,false],['mid',false,false],['low',false,false],['over',false,false]])taught([fire({level,y:.9,size:[.4,1.6]})],()=>{
  for(const [way,missed] of [[D,ducked],[0,stood]]){
    const s=duel(1,1,2.4)
    advance(s,12,0,way)
    perform(s,0,'ball',{other:way})
    until(s,()=>s.shots.length,0,way)
    until(s,()=>!s.shots.length,0,way)
    assert.equal(s.fighters[1].hp===100,missed,`a shot of level ${level} at somebody who ${way?'ducks':'stands'}`)
  }
})
// The hands go up for what is about to touch him, and only for that: not for something
// that lies there or has not come up yet, nor for what flies over his head.
taught([fire({x:1.6,y:.3,vx:0,size:[.4,.6],life:400}),fire({x:.2,y:2.3,vx:.05,size:[.3,.2],life:90},'above'),fire({x:0,vx:.09},'plain',{command:'6'})],()=>{
  const walk=(id,gap)=>{
    const s=duel(1,1,3),foe=s.fighters[1]
    perform(s,0,id)
    until(s,()=>s.shots.length)
    place(s,gap)
    const [e]=s.shots
    let first=0,touched=0
    for(let t=1;t<70&&!touched;t++){
      stepMatch(s,[0,R])
      if(foe.move==='guard')first||=t
      if(events(s).some(e=>/block|just|hit/.test(e.type)))touched=t
    }
    return [first,touched]
  }
  // Right on top of it, in front of it, behind it.
  assert.deepEqual(walk('ball',2.3),[0,0])
  assert.deepEqual(walk('ball',1.9),[0,0])
  assert.deepEqual(walk('above',1.4),[0,0])
  const [first,touched]=walk('plain',2.6)
  assert.ok(touched>20&&touched-first>=7&&touched-first<=14,`hands up on ${first}, touched on ${touched}`)
})
// On the tick that decides a round nothing begins any more: no shot leaves, nobody is
// healed and the gauge stays as it is.
taught([{...sample,frames:60,shots:[{...bolt,at:20}],gain:[[20,{hp:20,gauge:200}]]}],()=>{
  const s=duel(1,1,3),f=s.fighters[0]
  f.hp=50
  perform(s,0,'move')
  until(s,()=>f.frame===16)
  s.remaining=2
  until(s,()=>s.phase==='round')
  const {gauge:before}=f
  until(s,()=>f.frame>24&&f.skill==='move'||free(f))
  assert.deepEqual([f.hp,f.gauge,s.made,events(s,'shot').length],[50,before,0,0])
})

// ------------------------------------------------------------- gauge and super
{
  const s=duel(1,1,.8),[a,b]=s.fighters
  assert.equal(a.gauge,0)
  stepMatch(s,[bits.cross,0])
  until(s,()=>events(s,'hit').length,0,0,20)
  assert.deepEqual([a.gauge,b.gauge],[strikes.cross.damage*gauge.deal,strikes.cross.damage*gauge.take])
}
const last={...sample,id:'last',command:'236236',kind:'super',frames:60,hits:[{at:20,box:wave,damage:30,fell:[.05,.05]}]}
taught([sample,last,{...sample,id:'jab',command:'214',hits:[{at:8,box:wave,damage:8,stun:40}]},{...sample,id:'late',part:'last'}],()=>{
  assert.equal(finisher(1).id,'last')
  assert.equal(own(1,'late').super,true)
  // Without a full gauge the same hands give the special move.
  for(const [full,skill] of [[gauge.full-1,'move'],[gauge.full,'last']]){
    const s=duel(1,1,2),f=s.fighters[0]
    f.gauge=full
    for(const [dir,n] of path('236236',2))advance(s,n,maskOfWay(dir,1))
    stepMatch(s,[R|bits.cross,0])
    assert.equal(f.skill,skill)
    assert.equal(f.gauge,skill==='last'?0:gauge.full)
  }
  // Everything stands still while it begins, only the clock of the match goes on.
  // What is pressed meanwhile is not lost.
  const s=duel(1,1,1.4),[f,foe]=s.fighters
  perform(s,0,'last')
  assert.deepEqual(s.flash,[0,flash])
  const {remaining}=s,before=JSON.stringify(s.fighters.map(({x,frame,move})=>[x,frame,move]))
  for(let t=0;t<flash;t++){
    assert.ok(s.flash)
    stepMatch(s,[0,t===flash-3?bits.cross:0])
  }
  assert.equal(s.flash,null)
  assert.equal(JSON.stringify(s.fighters.map(({x,frame,move})=>[x,frame,move])),before)
  assert.equal(s.remaining,remaining)
  stepMatch(s,[0,0])
  assert.equal(foe.move,'cross')
  // Two on the same tick begin one after the other.
  const both=duel(1,1,3)
  for(const f of both.fighters)f.gauge=gauge.full
  for(const [dir,n] of path('236236',2))advance(both,n,maskOfWay(dir,1),maskOfWay(dir,-1))
  stepMatch(both,[R|bits.cross,L|bits.cross])
  assert.deepEqual(both.flash,[0,flash,1,flash])
  assert.equal(until(both,()=>!both.flash),2*flash)
  assert.deepEqual(both.fighters.map(f=>f.skill),['last','last'])
  // It follows a special move that has touched, and a common blow.
  for(const first of ['jab','cross']){
    const s=duel(1,1,.9),f=s.fighters[0]
    if(own(1,first))perform(s,0,first)
    else stepMatch(s,[press[first],0])
    until(s,()=>events(s,'hit').length)
    perform(s,0,'last')
    until(s,()=>f.skill==='last',0,0,30)
    const [hit]=record(s,'hit',()=>free(f))
    assert.equal(hit.combo,2,'after '+first)
    assert.equal(hit.amount,Math.round(30*scaling[1]))
    assert.equal(f.gauge,0,'and gives nothing back')
  }
  // A step asked for while it begins comes out afterwards, like any other press.
  const taps=duel(1,1,1.4)
  perform(taps,0,'last')
  for(let t=0;taps.flash;t++)stepMatch(taps,[0,t===9||t===13?R:0])
  advance(taps,2)
  assert.equal(taps.fighters[1].move,'back')
  // Nobody is outside the walls while everything stands still.
  for(const seat of [0,1]){
    const s=duel(1,1,2),out=seat?-1:1
    place(s,2,out*4.5)
    perform(s,seat,'last',{other:seat?L:R})
    assert.ok(s.flash)
    assert.equal(s.fighters[1-seat].x,out*5.5)
  }
  // The bell waits until its last blow is out, or the whole gauge would be gone for
  // nothing. A common move has no such right.
  for(const [id,ends] of [['last','round'],['jab','round']]){
    const s=duel(1,1,1.2),foe=s.fighters[1]
    perform(s,0,id)
    s.remaining=3
    until(s,()=>s.phase===ends)
    assert.equal(foe.hp<100,id==='last',id+' at the bell')
  }
  // However long the combo, more than half of its force is left.
  const long=duel(1,1,1)
  Object.assign(long.fighters[1],{move:'hurt',stun:90,combo:20,links:20})
  perform(long,0,'last')
  Object.assign(long.fighters[1],{stun:90})
  until(long,()=>events(long,'hit').length)
  assert.equal(events(long,'hit')[0].amount,Math.round(30*.6))
})
// Whoever holds somebody with a super move is not disturbed by anything, not even by
// what the other one had sent off before. Any other hold is broken off.
for(const kind of ['super','special'])taught([{...sample,kind,command:'236236',grab:{from:8,to:12,reach:.4,go:'hold'}},
  {...sample,id:'hold',part:'move',frames:80,carry:{path:[[1,1,.2,0],[60,1,.2,0]]},hits:[{at:30,held:true,damage:5},{at:60,held:true,damage:20,fell:[.05,.05]}]},
  fire({x:0,y:1,vx:0,size:[3,2],wait:40,hits:4,every:12,life:200})],()=>{
  const s=duel(1,1,.9),[f,foe]=s.fighters
  perform(s,1,'ball')
  until(s,()=>free(foe))
  place(s,.9)
  perform(s,0,'move')
  until(s,()=>foe.move==='held')
  const {hp}=f
  until(s,()=>foe.move!=='held')
  assert.equal(foe.hp<80,kind==='super',kind+' takes '+(100-foe.hp))
  assert.equal(f.hp===hp,kind==='super')
  // Only as long as he holds him.
  until(s,()=>f.hp<hp)
})
// That holds from the very tick on which it strikes: what arrives just then comes too
// late, and what his own armour takes has not struck him. Either he is stopped before
// his first blow or all of them land.
taught([{...sample,kind:'super',command:'236236',frames:60,armor:[1,40],hits:[{at:16,to:18,box:wave,damage:5,go:'hold'}]},
  {...sample,id:'hold',part:'move',frames:80,carry:{path:[[1,1,.2,0],[60,1,.2,0]]},hits:[{at:30,held:true,damage:5},{at:60,held:true,damage:20,fell:[.05,.05]}]},
  fire({x:0,y:1,vx:0,size:[3,2],wait:90,life:200})],()=>{
  for(const [attack,ways] of [['jab',1],['ball',2]]){
    const seen=new Set()
    for(let lead=0;lead<30;lead++){
      const s=duel(1,1,.86),[f,foe]=s.fighters
      if(attack==='ball'){
        perform(s,1,'ball')
        until(s,()=>free(foe))
        advance(s,lead+25)
        place(s,.86)
      }
      perform(s,0,'move')
      until(s,()=>!s.flash)
      let hits=0
      for(let t=0;t<150;t++){
        stepMatch(s,[0,attack==='jab'&&t===lead?bits.jab:0])
        hits+=events(s,'hit').filter(e=>e.attacker===0).length
      }
      seen.add(hits)
      assert.ok(!hits||hits===3,`${attack} ${lead}: ${hits} of 3 blows`)
    }
    assert.equal(seen.size,ways,attack+' '+[...seen])
  }
})
// The gauge stays from round to round. Nor does a drill give it away: whether it is
// always full there is up to whoever practises, see training.js.
{
  const s=duel(1,1,.86)
  s.fighters[0].gauge=400
  s.fighters[1].hp=1
  stepMatch(s,[bits.jab,0])
  until(s,()=>s.phase==='round')
  const {gauge:kept}=s.fighters[0]
  until(s,()=>s.phase==='fight',0,0,900)
  assert.equal(s.fighters[0].gauge,kept)
  assert.ok(kept>400)
  const drill=duel(1,1,2,{drill:true})
  stepMatch(drill,[0,0])
  assert.equal(drill.fighters[0].gauge,0)
}
// Without a move of his own a fighter is still a fighter, and a kit that was taught
// for a test is gone after it.
{
  const before=movesOf(1)
  taught([],()=>{
    assert.deepEqual(movesOf(1),[])
    assert.equal(finisher(1),undefined)
    const s=duel(1,1,.86)
    stepMatch(s,[bits.jab,0])
    until(s,()=>events(s,'hit').length)
  })
  assert.deepEqual(movesOf(1).map(m=>m.id),before.map(m=>m.id))
  assert.equal(kits.length,13)
}
console.log('commands ok')
