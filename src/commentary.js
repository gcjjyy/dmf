// What there is to say about a match, read from the states that reach the
// screen: combos, counters and guards, special moves, round calls. No DOM.
//
// Online the last few ticks are played again whenever news arrives. The same
// blow then turns up on a slightly different tick, grows from a hit into a K.O.
// or proves never to have landed. So a state older than what is on screen is
// skipped, and an event is recognised by seat, family and approximate tick.
import {neutral} from './combat.js'
import {bits,heading} from './commands.js'
import {own,skillOf,ticksTo} from './kits.js'
import {roster} from './roster.js'
import {gauge,grab,strikes} from './arsenal.js'

// One word per side at a time. The earlier it stands here, the more it is worth.
// The last three tell a player why his own guard did not help.
export const words={turn:'역전',first:'선제 공격',counter:'카운터',punish:'빈틈 공격',
  parry:'쳐내기',reflect:'되돌리기',just:'저스트 가드',tech:'잡기 풀기',armor:'버티기',
  low:'앉아 막기',over:'서서 막기',throws:'가드 불가'}
const rank=Object.keys(words)
const family={hit:'blow',ko:'blow',just:'guard',parry:'parry',armor:'armor',tech:'tech',reflect:'reflect',grab:'grab'}

// In ticks. `replay` is the longest jump back that still counts as the same
// moment, `near` how far a replayed blow may shift.
const replay=30, near=9, stay=54, brief=30, linger=96, banner=50
// Health a fighter has to be behind, and for how long, to make it a story when
// he turns the round. A blow that is taken back again puts nobody behind.
const behindBy=30, lasting=20
// Holding away from the opponent is the guard, whether anything comes or not. Whoever
// is hit out of a move of his own was not guarding.
const shields=f=>f.move==='guard'||neutral.has(f.move)&&!f.lift&&heading(f.hold)===-f.face&&!(f.hold&bits.up)

export function commentary(){
  let seen,pair,phase,opened,log,sides,serial=0,call=null,title=''
  const side=()=>({behind:0,worst:0,gap:0,since:0,guards:[],note:null,chain:null,cue:null,
    full:null,filled:-99,ready:0})
  function newRound(){
    opened=null
    log=[]
    sides=sides.map(({ready,full,filled})=>({...side(),ready,full,filled}))
  }
  function reset(){
    seen=-1;pair=phase='';call=null
    sides=[side(),side()]
    newRound()
  }
  reset()

  // A word stands for `stay`, but a better one may cut in at once and any other
  // after `brief`. None waits for its turn, it would only come too late.
  function say(i,kind,tick,now){
    const {note}=sides[i]
    if(!note||rank.indexOf(kind)<=rank.indexOf(note.kind)||now-note.since>=brief)
      sides[i].note={kind,text:words[kind],tick,since:now,serial:++serial}
  }
  function unsay(i,kind,tick){
    const {note}=sides[i]
    if(note?.kind===kind&&Math.abs(note.tick-tick)<=near)sides[i].note=null
  }

  // Who deserves which word for an event. It names the seat that attacked, a
  // defence belongs to the other one. Asked again as long as the event lives,
  // because a replay may turn a hit into a counter hit.
  function credit(s,e,known,seat){
    const a=e.attacker,d=1-a
    if(known.kind==='tech'){
      // It does not say who broke free: whoever had just been seized, or both
      // if each reached for the other. That event is gone before this one.
      const hold=s.fx.findLast(o=>o.type==='grab'&&o.tick<e.tick&&e.tick-o.tick<=grab.escape+near)
      known.free??=hold?[1-hold.attacker]:[0,1]
      return known.free.map(i=>[i,'tech'])
    }
    // Hands that go through a guard. A common throw needs no explanation.
    if(known.kind==='grab')return e.skill&&known.guarded&&d===seat?[[d,'throws']]:[]
    if(known.kind==='reflect')return [[a,'reflect']]
    if(known.kind!=='blow')return [[d,e.type]]
    const list=e.counter?[[a,'counter']]:e.punish?[[a,'punish']]:[]
    const skill=e.skill&&own(s.fighters[a].id,e.skill),level=skill?skill.hits.find(hit=>!hit.held)?.level:strikes[e.move]?.level
    if(d===seat&&known.guarded&&e.combo===1&&words[level])list.push([d,level])
    if(s.drill)return list
    // Two blows on the same tick have no first one.
    if(known===opened&&!s.fx.some(o=>o.attacker===d&&o.tick===e.tick&&family[o.type]==='blow'))list.push([a,'first'])
    if(known.turned??=turns(s,a))list.push([a,'turn'])
    return list
  }
  function turns(s,a){
    if(sides[a].behind<behindBy||s.fighters[a].hp<=s.fighters[1-a].hp)return false
    sides[a].behind=0
    return true
  }
  function listen(s,seat,sure){
    const found=new Set(),listed=new Map(),name=(kind,attacker,tick)=>kind+attacker+'@'+tick
    // A shot and a fist may land together. The one there is more to say about counts.
    for(const e of s.fx){
      const key=family[e.type]&&name(family[e.type],e.attacker,e.tick),other=listed.get(key)
      if(key&&(!other||!other.counter&&!other.punish))listed.set(key,e)
    }
    for(const e of listed.values()){
      const kind=family[e.type],mine=log.filter(k=>k.kind===kind&&k.attacker===e.attacker)
      // Many moves strike again within a few ticks. A moment that is still listed under
      // its own tick is not the one that has shifted.
      let known=mine.find(k=>k.tick===e.tick)||
        mine.find(k=>Math.abs(k.tick-e.tick)<=near&&!listed.has(name(kind,e.attacker,k.tick)))
      if(!known){
        // Online the news may come a few ticks late, when the guard is down again.
        known={kind,attacker:e.attacker,tick:e.tick,said:[],guarded:!!sides[1-e.attacker].guards.findLast(([tick])=>tick<e.tick)?.[1]}
        log.push(known)
        if(kind==='blow'&&(!opened||e.tick<opened.tick))opened=known
      }
      found.add(known)
      // Words wait until the server has seen the blow too. A few ticks late is
      // better than taking them back.
      const due=e.tick>sure?[]:credit(s,e,known,seat),has=(list,[i,word])=>list.some(([j,w])=>j===i&&w===word)
      for(const one of known.said)if(!has(due,one))unsay(...one,known.tick)
      for(const one of due)if(!has(known.said,one))say(...one,e.tick,s.tick)
      known.said=due
      known.tick=e.tick
    }
    // Announced, but the match that really took place knows nothing about it.
    log=log.filter(k=>{
      const age=s.tick-k.tick
      if(found.has(k)||age<=near)return true
      if(age<replay-1){
        for(const one of k.said)unsay(...one,k.tick)
        k.false=true
      }
      return false
    })
    // Then the next blow was the first one.
    if(opened?.false)opened=log.find(k=>k.kind==='blow')
  }

  function follow(s,i,confirmed){
    const me=sides[i],f=s.fighters[i],foe=confirmed.fighters[1-i],now=s.tick
    if(me.note&&now-me.note.since>=stay)me.note=null
    // The combo this seat is landing. A finished one stays long enough to be
    // read. Unless the server has seen it, a blow that is gone within a few ticks
    // never happened.
    // The server may still be at the end of the round before.
    const {combo:hits,loss:damage}=confirmed.round===s.round?foe:{combo:0,loss:0},{chain}=me
    if(hits>1){
      if(!chain||chain.closed||chain.hits!==hits||chain.damage!==damage)me.chain={hits,damage,tick:now,serial:++serial}
    }else if(chain){
      chain.closed=true
      if(confirmed===s&&now-chain.tick<=near)me.chain=null
    }
    // The super move writes its name across the whole stage. A part that begins within a
    // moment of the first one goes by the name that stands there already.
    const skill=skillOf(f),real=confirmed.fighters[i]
    // Online he may turn out to do something else than it seemed. The next guess may be as
    // wrong, so a name only goes when the server has seen him do it.
    if(confirmed!==s&&me.cue?.move===real.serial&&(skillOf(real)?real.skill!==me.cue.skill:strikes[real.move]))me.cue=null
    // What takes a motion is called by its name, also where it counts as a common blow.
    if((skill?.kind==='special'||skill?.kind==='normal'&&skill.command?.length>1)&&(!skill.part||skill.cue)&&f.frame>2&&f.serial!==me.cue?.move){
      const began=now-ticksTo(skill,f.frame)
      if(!me.cue||began-me.cue.tick>near||!skill.part&&skill.name!==me.cue.name)me.cue={tick:began,serial:++serial,name:skill.name}
      me.cue.move=f.serial;me.cue.skill=f.skill
    }else if(me.cue&&f.serial<me.cue.move)me.cue=null
    // Online a blow that fills the gauge may be taken back and land again, and a super
    // move that has spent it may begin twice. `filled` is when it was last seen full.
    const full=f.gauge>=gauge.full
    if(full&&me.full===false&&s.phase==='fight'&&now-me.filled>60)me.ready=++serial
    if(full)me.filled=now
    me.full=full
  }
  // Done after the events, which ask for the picture before the blow.
  function remember(s,i){
    const me=sides[i],f=s.fighters[i],gap=s.fighters[1-i].hp-f.hp
    me.guards=[...me.guards.filter(([tick])=>tick<s.tick).slice(-replay),[s.tick,shields(f)]]
    if(gap!==me.gap)Object.assign(me,{gap,since:s.tick})
    else if(s.tick-me.since>=lasting){
      me.behind=Math.max(me.behind,gap)
      me.worst=Math.max(me.worst,gap)
    }
  }

  // What stands across the stage. `voice` is what a screen reader says instead.
  function announce(s){
    const [a,b]=s.fighters
    // Once the round is won the count of wins no longer tells which one it was.
    const last=s.round>2||a.wins===1&&b.wins===1
    if(s.drill)title='연습'
    else if(s.phase==='intro'||s.phase==='fight')title=last?'FINAL ROUND':'ROUND '+s.round
    if(s.phase==='intro'&&!s.drill){
      if(s.timer<=42)return {id:'fight',kind:'fight',parts:['FIGHT!'],voice:'시작'}
      return {id:title,kind:last?'final':'round',parts:title.split(' '),
        rules:a.wins||b.wins?null:['2선승','60초'],voice:last?'마지막 라운드':s.round+'라운드'}
    }
    if(s.phase!=='round')return null
    const down=s.fighters.filter(f=>!f.hp).length,w=s.winner,until=down>1?150:118
    if(down&&s.timer>until)return {id:'ko',kind:'ko',parts:['K.','O.'],voice:'K.O.',until}
    if(down!==1&&s.timer>88)return down?{id:'double',kind:'double',parts:['DOUBLE','K.O.'],voice:'더블 K.O.'}:
      {id:'time',kind:'time',parts:['TIME','UP'],voice:'시간 종료'}
    if(w<0)return {id:'draw',kind:'draw',result:'무승부',voice:'무승부'}
    const name=roster[s.fighters[w].id-1].name,result=sides[w].worst>behindBy?'역전승':'승리'
    return {id:'win'+w,kind:'win',winner:w,name,result,perfect:s.fighters[w].hp===100,voice:name+' '+result}
  }

  // Takes in one displayed state, and online the confirmed one it was predicted
  // from. False when it only repeats the past.
  function read(s,seat=0,confirmed=s){
    const ids=s.fighters.map(f=>f.id).join()
    if(ids!==pair||s.tick<seen-replay){
      reset()
      pair=ids
      // Joined in the middle of a round: whatever came first is long over.
      if(s.fighters.some(f=>f.hp<100))opened={}
    }
    if(s.tick<seen)return false
    if(s.phase==='intro'&&phase!=='intro')newRound()
    seen=s.tick
    phase=s.phase
    for(const i of [0,1])follow(s,i,confirmed)
    listen(s,seat,confirmed.tick)
    for(const i of [0,1])remember(s,i)
    call=announce(s)
    return true
  }

  // Damage of the running combo stays visible until the body lies on the floor.
  const running=(s,f)=>f.move==='ko'?s.stop>0||s.slow>0:f.move!=='down'&&f.move!=='rise'
  function seat(s,i,confirmed=s){
    const f=s.fighters[i],{note,chain,cue,ready}=sides[i]
    // Health waits for the server like the words do, so it never springs back.
    const {hp,loss}=confirmed.fighters[i],open=running(confirmed,confirmed.fighters[i])
    const late=s.phase==='round'&&s.fighters.every(f=>f.hp)
    // `rest` means that nobody can act until the next round, `still` that a super move is
    // being announced and holds both of them.
    return {rest:s.phase==='round'||s.phase==='over',still:!!s.flash,hp,trail:Math.min(100,hp+(open?loss:0)),wins:f.wins,
      // What is gained waits for the server, what is spent is gone at once.
      gauge:Math.min(f.gauge,confirmed.fighters[i].gauge)/gauge.full,ready,
      // Once the time is up nobody asks for them, and the call needs the room.
      note:late?null:note,chain:!late&&chain&&s.tick-chain.tick<linger?chain:null,
      cue:cue&&s.tick-cue.tick<banner?cue:null}
  }
  return {read,reset,seat,get call(){return call},get title(){return title}}
}
