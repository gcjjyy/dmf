// The CPU opponent.
//
// It plays from a belief. What it sees of a match is `delay` ticks old, so it
// takes that picture and plays it forward with the buttons it has pressed
// since, assuming that the other player simply carries on. Every decision in
// instinct.js reads this belief. Nothing can be answered faster than the delay,
// while a long recovery or a jump in progress is anticipated the way a person
// would. The numbers behind the three levels are in tactics.js.
//
// Memory hangs on the match object, so the match itself stays plain data.
import {bits,stepMatch} from './combat.js'
import {levels,habits,styles} from './tactics.js'
import {both,clamp,copy,decide,habit,posture,react,reach,roll,span,standing} from './instinct.js'

const minds=new WeakMap()
export const mindOf=(s,seat=1)=>minds.get(s)?.[seat]

function wake(seat,seed){
  const m={seat,dice:Math.imul((seed>>>0)+1,0x9E3779B1)^Math.imul(seat+1,0x85EBCA6B),
    past:[],now:null,seen:null,guess:0,          // pictures and belief
    plan:null,mode:'',mask:0,tick:-1,side:0,turn:-99,
    round:0,grace:0,keep:0,breath:0,wary:0,nerve:0,blur:0,low:false,until:0,
    known:-1,judged:-1,passed:-1,hp:[100,100],trial:'',plight:'',
    favourite:'',rote:0,after:{},                 // their last action, how often in a row, and what follows it
    rush:0,                                       // the share of dashes in what they do
    hops:0,hopped:-99,                            // jumps in a row without a blow, and the last one
    tally:Object.fromEntries(habits.map(k=>[k,0])),taste:{},mood:{}}
  // Nobody is the same every day.
  for(const k of ['throw','leap','special','lowkick','sweep','jab','front','high','step'])m.mood[k]=(roll(m)-.5)*3
  return m
}

function see(m,s){
  const {past,seat}=m
  past.push(copy(s))
  while(past.length>1&&past[1].tick<=s.tick-m.level.delay)past.shift()
  const seen=past[0],guess=seen.fighters[1-seat].last
  // As long as the other player did what was assumed, the belief was right and
  // only moves on by one tick. Otherwise it is played again from the picture.
  if(m.now&&guess===m.guess&&seen.tick-m.seen.tick<2&&s.tick%40)
    stepMatch(m.now,both(m,past.at(-1).fighters[seat].last,guess))
  else{
    m.now=copy(seen)
    for(let i=1;i<past.length;i++)stepMatch(m.now,both(m,past[i].fighters[seat].last,guess))
  }
  m.guess=guess
  m.seen=seen
  m.me=m.now.fighters[seat]
  m.foe=m.now.fighters[1-seat]
  m.gap=Math.abs(m.foe.x-m.me.x)
  m.toward=m.foe.x>m.me.x?bits.right:bits.left
  m.away=m.toward^3
}

// What the other player tends to do near us. Old impressions fade.
function study(m){
  if(m.seen.phase!=='fight')return
  const own=m.seen.fighters[m.seat],other=m.seen.fighters[1-m.seat]
  const count=(what,n)=>{
    for(const k of habits)m.tally[k]*=1-.1*n
    m.tally[what]+=n
  }
  if(other.serial!==m.known){
    m.known=other.serial
    const what=habit(other)
    if(what)count(what,1)
    // The same move again, or at least the one that followed it last time.
    m.rote=other.move===m.favourite?Math.min(m.rote+1,8):
      m.after[m.favourite]===other.move?Math.max(m.rote>>1,Math.min(m.rote+1,4)):m.rote>>1
    m.after[m.favourite]=other.move
    m.favourite=other.move
    m.rush+=((other.move==='dash')-m.rush)*.2
  }else if(m.seen.tick%12===0&&Math.abs(other.x-own.x)<2.2&&!other.stun&&['idle','walk','squat','guard'].includes(other.move))
    count(posture(other),.35)
  // Taking damage unsettles, dealing it encourages. Both wear off.
  m.nerve=clamp(m.nerve*.997+(own.hp-m.hp[0]-other.hp+m.hp[1])/34,-1,1)
  m.hp=[own.hp,other.hp]
}

// Nobody turns on the spot. A new direction needs a moment without one.
function steer(m,mask){
  const side=mask&3
  if(!side||side===3)return mask
  if(side!==m.side&&m.tick-m.turn<7)return mask&~3
  m.side=side
  m.turn=m.tick
  return mask
}

// Between rounds. Size up the opponent while the round is being announced.
function idle(m,s){
  m.now=m.plan=null
  m.round=m.nerve=m.breath=m.wary=0
  m.hp=[100,100]
  m.past.push(copy(s))
  if(m.past.length>m.level.delay+1)m.past.shift()
  const move=standing[s.tick%standing.length],[a,b]=s.fighters
  reach(a.id,b.id,move)
  reach(b.id,a.id,move)
  return 0
}

const attacks=2016
function think(m,s){
  if(!m.round++){
    const {id}=s.fighters[m.seat],other=s.fighters[1-m.seat].id,own=reach(id,other,'front')
    m.grace=span(m,m.level.grace)
    // The distance for footwork. Whoever is outranged waits outside, not at the
    // end of the longer leg.
    m.keep=Math.max(own+styles[id].keep,Math.min(own+.4,reach(other,id,'front')+.06))
  }
  see(m,s)
  study(m)
  m.plan=react(m)||m.plan
  // A plan that ends hands over within the same tick.
  for(let i=0;i<6;i++){
    m.plan||=decide(m)
    const {value,done}=m.plan.next()
    if(!done)return steer(m,m.round<=m.grace?value&~attacks:value)
    m.plan=null
  }
  return 0
}

// Difficulty 0, 1, 2 means easy, normal, hard. Seat says which fighter to play.
// Every match gets its own seed. Pass one to see the same match again.
export function cpuInput(s,difficulty=1,seat=1,{seed}={}){
  if(!minds.has(s))minds.set(s,[])
  const m=minds.get(s)[seat]||=wake(seat,seed??Math.random()*2**32)
  if(m.tick===s.tick)return m.mask
  // The match was wound back, or somebody looked away for a while.
  if(s.tick<m.tick||s.tick>m.tick+30){m.past=[];m.now=m.plan=null}
  m.tick=s.tick
  m.level=levels[clamp(difficulty|0,0,2)]
  return m.mask=s.phase==='fight'?think(m,s):idle(m,s)
}
