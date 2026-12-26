// Turns the states that are drawn into cues. Everything is derived from the
// state itself: online play recomputes the last ticks again and again, so an
// event can change its type, move by a tick or disappear for a while. The rules
// that keep every moment audible exactly once all live here, without any audio.
import {clips,strikes,gauge,grab,hop} from './arsenal.js'
import {own,skillOf} from './kits.js'
import {shows} from './kits/shows.js'
import {kindOf,limbOf} from './sound-effects.js'

// Online play replays up to 24 ticks. A longer way back is another match.
const replay=45
// The same action or blow, seen again at a slightly different time.
const drift=16,nudge=4
// Whoever turns up in the middle of a fight, or was away for this long, does not
// want to hear the last half second in one bang.
const away=60,fresh=6
// The call to fight appears 42 ticks before anybody can move.
const untilCall=s=>Math.max(0,s.timer-42)/60
const blows=new Set(['hit','ko','block','just','parry','armor','grab'])
const plain=new Set([...blows,'tech','thud','land','super','clash','fade','warp','heal','reflect','swallow'])
const felled=new Set(['hurt','air','held','ko','down'])
// Whooshes start this many frames ahead of the first active one, by strength.
const ahead=[5,7,9]
// What the opponent does shows up late on a slow connection. The wind of a blow
// may follow it by so many frames, the opening of a signature move warns even
// then, and what comes after it has to be on time.
const trailing=5,warning=20,onTime=12

// Events of one family close together that never appear side by side are the
// same blow, or the same body meeting the floor.
const family=e=>blows.has(e.type)?'blow'+e.attacker:e.type==='land'?'floor'+e.attacker:e.type==='thud'?'floor'+(1-e.attacker):e.type

// play(name,options) sounds a cue and may return a voice that can be cut.
// scene(name,info) tells which music belongs to the picture, once per round in
// a fight. mood(level) tells how tense it is: 0 nobody is in control any more,
// 1 fighting, 2 it may end any moment.
export function watcher({play,scene=()=>{},mood=()=>{}}){
  let past,round,seen,actors,shown,tension
  function quiet(){
    past=round=shown=tension=null
    seen=new Map()
    actors=[0,1].map(()=>({recent:[],now:null,leapt:-999,ready:-999,gauge:null}))
  }
  quiet()

  function listen(s,{seat=0}={}){
    if(!s)return
    const lobby=s.phase==='select'
    if(past&&(lobby||s.tick<past.tick-replay||s.fighters.some((f,i)=>f.id!==past.ids[i])||
      past.phase==='over'&&(s.phase==='intro'||s.phase==='fight'))){
      const was=shown
      quiet()
      shown=was
    }
    if(lobby)return show('lobby')
    const mid=(s.fighters[0].x+s.fighters[1].x)/2
    const place=x=>Math.tanh((x-mid)*.45)*.5
    const slow=s.slow>0
    const sound=(name,options)=>play(name,slow&&name!=='ko'?{rate:.78,...options}:options)
    course(s,seat,sound)
    happened(s,place,sound)
    s.fighters.forEach((f,i)=>act(s,f,actors[i],place(f.x),sound))
    if(s.fighters[seat])full(s,s.fighters[seat],actors[seat],sound)
    past={tick:s.tick,phase:s.phase,ids:s.fighters.map(f=>f.id)}
  }

  function show(name,info){
    // Another pairing brings another song, a new round does not.
    const key=name+(info?.ids||'')
    if(shown===key)return
    shown=key
    scene(name,info)
  }
  function tense(level){
    if(tension===level)return
    tension=level
    mood(level)
  }

  // Calls, clock and verdicts, each once per round.
  function course(s,seat,sound){
    const [a,b]=s.fighters
    if(s.phase==='intro'){
      const from=s.tick-(120-s.timer)
      if(!round||Math.abs(from-round.from)>replay){
        round={from,left:99}
        // The song starts over with every round, on the beat of the call.
        shown=null
        show('fight',{ids:[a.id,b.id],lead:untilCall(s)})
        tension=1
      }
      if(!round.called){
        round.called=true
        if(s.timer>70)sound('round',{round:s.round,lead:untilCall(s)})
      }
      if(!untilCall(s)&&!round.fought){
        round.fought=true
        sound('fight')
      }
      return
    }
    // Joined in the middle: whatever has been called already stays silent.
    round??={from:-999,left:s.time,called:true,ended:s.phase!=='fight',judged:s.phase==='over'}
    if(s.phase==='fight'){
      show('fight',{ids:[a.id,b.id],lead:0})
      tense(!s.drill&&(s.time<=10||a.hp<=25||b.hp<=25)?2:1)
      if(!round.fought){
        round.fought=true
        if(!s.drill&&s.remaining>3570)sound('fight')
      }
      if(s.drill||s.time>=round.left)return
      if(s.time<=10)sound(round.left>10?'hurry':'tick',{left:s.time})
      round.left=s.time
      return
    }
    if(!round.ended){
      round.ended=true
      // A knockout stops the clock at 200, time running out at 140.
      const out=s.timer>140||s.slow>0||s.fighters.some(f=>f.move==='ko')
      if(!out&&s.phase==='round')sound('timeup')
    }
    // `winner` is that of the round, and of the match once it is over.
    const over=s.phase==='over',decided=!over&&(a.wins>1||b.wins>1)
    const winner=!decided?s.winner:a.wins===b.wins?-1:a.wins>b.wins?0:1
    const won=winner<0?null:winner===seat||seat!==0&&seat!==1
    // The HUD names the winner now. The bell and a double knockout have words
    // of their own, which stand a little longer.
    const down=s.fighters.filter(f=>!f.hp).length
    if(down>1&&!over&&s.timer<=150&&!round.both){
      round.both=true
      sound('double')
    }
    if(!round.judged&&(over||s.timer<=(down===1?118:88))){
      round.judged=true
      const last=over||decided
      if(last)show('result',{won})
      sound(won===null?'draw':last?won?'victory':'defeat':won?'won':'lost')
      // The fanfare of a match takes a second to get to its last note.
      if(won&&s.fighters[s.winner]?.hp===100)sound('perfect',{after:last?1.2:.34})
    }
    if(over)show('result',{won})
    else if(shown!=='result')show('fight',{ids:[a.id,b.id],lead:0})
    tense(0)
  }

  function happened(s,place,sound){
    // A family never has two events on one tick.
    const listed=new Map(s.fx.map(e=>[family(e)+'@'+e.tick,e])),back=!past||s.tick-past.tick>away
    for(const [key,known] of seen)if(known.tick<s.tick-90)seen.delete(key)
    for(const [key,e] of listed){
      // A changed type is the same moment told differently. Only a knockout is
      // announced after its blow has already been heard.
      const known=seen.get(key)||moved(s,e,listed),down=e.type==='ko',out=!!known&&down&&!known.down
      seen.set(key,{family:family(e),tick:e.tick,down:down||!!known?.down})
      if((!known||out)&&(!back||e.tick>s.tick-fresh))tell(s,e,place(e.x),sound,out)
    }
  }
  // Input that arrives late lets a blow land a tick or two earlier or later.
  function moved(s,e,listed){
    for(const [key,known] of seen){
      if(known.family!==family(e)||Math.abs(known.tick-e.tick)>nudge)continue
      // Still in its thirty ticks and yet not listed: it was taken back.
      if(listed.has(key)||known.tick<=s.tick-29)continue
      seen.delete(key)
      return known
    }
  }
  function tell(s,e,pan,sound,again){
    const {type,power,skill,move}=e,{id}=s.fighters[e.attacker]
    if(!plain.has(type)||e.quiet)return
    // What stands or flies about may have a voice of its own.
    const maker=e.owner||id,fate=type==='clash'?skill+'.struck':type==='fade'&&e.shot.hits<1?skill+'.broken':e.own?e.own+'.driven':''
    if(shows[maker]?.sounds?.[fate])return sound('signature',{pan,id:maker,skill:fate,step:0})
    const kind=skill?limbOf(own(id,skill),power):kindOf(move)
    if(type==='ko'){
      // In a drill, and when a throw ends after the bell, it is just a blow.
      const final=!s.drill&&(s.phase!=='round'||s.timer>140)
      if(final&&round&&!round.ko){
        round.ko=true
        sound('ko',{pan:pan*.5,kind,id,skill,again})
      }else if(!again)sound('hit',{pan,power:2,kind,id,skill})
    }else if(type==='hit'){
      sound('hit',{pan,power,kind,id,skill,counter:e.counter?1:e.punish?.5:0,rate:1+.012*Math.min(6,(e.combo||1)-1)})
    }else sound(type,{pan,power})
  }

  // What a fighter does. An action that vanishes from the replayed ticks and
  // comes back is recognized by its serial and the time it began.
  function act(s,f,a,pan,sound){
    const start=s.tick-f.frame
    let now=a.recent.find(x=>x.serial===f.serial&&x.move===f.move&&x.skill===f.skill&&Math.abs(x.start-start)<=drift)
    if(!now){
      now={serial:f.serial,move:f.move,skill:f.skill,done:new Set(),voices:[]}
      // Whoever is struck lets go of his signature move, and a blow that turned
      // into something else before it came out has not moved any air. When the
      // picture steps back, nothing of that has happened.
      // One part of a move goes over into the next, and its sound rings on. Under the
      // same serial it is the next guess at what he does, and the last one was wrong.
      const was=a.now,wrong=was?.serial===f.serial&&was.skill!==f.skill&&(f.move==='special'||strikes[f.move])
      const dropped=was&&s.tick>=past?.tick&&
        (strikes[was.move]?was.frame<clips[was.move].active[0]:was.move==='special'&&(felled.has(f.move)||wrong))
      if(dropped)for(const v of was.voices)v.cut(.04)
      a.recent=[...a.recent.slice(-5),now]
    }
    now.start=start
    now.frame=f.frame
    a.now=now
    // Runs once per action, as soon as the frame is reached. Whoever turns up
    // more than `late` frames behind has missed it.
    const once=(id,frame,late,run)=>{
      if(now.done.has(id)||f.frame<frame)return
      now.done.add(id)
      if(f.frame>frame+late)return
      const v=run()
      if(v)now.voices.push(v)
    }
    const until=frame=>Math.max(1,(frame-f.frame)*(s.slow?3:1)+(s.stop||0))/60
    if(f.leap>=hop.first&&f.leap<=hop.first+20){
      const from=s.tick-f.leap
      if(Math.abs(from-a.leapt)>drift)sound('leap',{pan})
      a.leapt=from
    }
    const strike=strikes[f.move]
    if(strike){
      const [first,last]=clips[f.move].active,{power}=strike,from=first-ahead[power]
      once('swing',from,last-from+trailing,()=>f.touch?null:sound('swing',{pan,power,kind:kindOf(f.move),lead:until(first)}))
    }else if(f.move==='special'){
      const skill=skillOf(f),steps=shows[f.id]?.sounds?.[f.skill]
      if(steps)for(const [step,[frame,,,when]] of steps.entries()){
        if(when&&!when(f,s))continue
        once(step,frame,when||!step?warning:onTime,()=>sound('signature',{pan,id:f.id,skill:f.skill,step}))
      }
      // As long as nobody has given it a sound a move at least moves the air.
      else skill?.hits.forEach(({at,to,power,limb},i)=>once(i,at-ahead[power],to-at+ahead[power]+trailing,()=>
        sound('swing',{pan,power,kind:String(limb||'').endsWith('Foot')?'kick':'punch',lead:until(at)})))
    }else if(f.move==='dash')once('dash',1,8,()=>sound('dash',{pan}))
    else if(f.move==='back')once('back',1,8,()=>s.fx.some(e=>e.type==='tech'&&s.tick-e.tick<20)?null:sound('retreat',{pan}))
    else if(f.move==='throw')once('reach',1,6,()=>sound('reach',{pan}))
    // The body is heaved over before it is let go.
    else if(f.move==='toss')once('heave',grab.release-10,8,()=>sound('swing',{pan,power:2,kind:'kick',lead:until(grab.release)}))
  }

  // The own gauge is full: the super move is there. Online it may fall back again
  // for a few ticks, or be full once more when the picture steps back behind the
  // moment in which it was spent. `ready` is when it was last seen full.
  function full(s,f,a,sound){
    const now=f.gauge>=gauge.full
    if(s.phase==='fight'&&now&&a.gauge===false&&Math.abs(s.tick-a.ready)>60)sound('ready')
    if(now)a.ready=s.tick
    a.gauge=now
  }
  // The page has chosen the music itself. Whatever is drawn next asks again.
  const forget=()=>{shown=null}
  return {listen,quiet,forget}
}
