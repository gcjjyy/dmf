// Beam search for the longest and strongest combos the rules allow.
//   node tools/combo-search.mjs [ids=1,2,3] [gauge=0,1] [corner=0,1] [width=40] [depth=12] [foe=1] [jobs=3]
// `gauge=1` begins with a full gauge. The victim holds nothing until the combo ends.
// A result that keeps growing with the depth would be an infinite, so the search also
// reports its length. All twelve take about a minute on three cores.
//
// In a route, `·` lets the blow end and goes on from a free stance, `+` is another
// hit of the same move, `>name` the next part of one, and `:0` and `:2` are the light
// and the heavy button.
import {isMainThread,parentPort,workerData} from 'node:worker_threads'
import {bits,createMatch,stepMatch,wall} from '../src/combat.js'
import {gauge,strikes} from '../src/arsenal.js'
import {own,skillOf} from '../src/kits.js'
import {gapOf} from '../src/contact.js'
import {charging,keyOf,neutral,open,patience,reads,strokes,usesOf} from '../src/repertoire.js'
import {masks,numbers,settings,spread} from './sparring.mjs'

const {left,right,up,down}=bits
const copy=s=>({...s,fx:[...s.fx],shots:s.shots.map(e=>({...e})),flash:s.flash&&[...s.flash],fighters:s.fighters.map(f=>({...f,queue:[...f.queue]}))})
const idle=f=>!f.stun&&!f.leap&&!f.lift&&neutral.has(f.move)
const tierOf=f=>{
  const skill=skillOf(f)
  return idle(f)?0:skill?skill.super?9:skill.kind==='normal'?skill.tier||3:8:strikes[f.move]?.tier||0
}
const struck=s=>s.fx.some(e=>e.tick===s.tick&&!e.attacker&&(e.type==='hit'||e.type==='ko'))

// What somebody could do now: a name, the place in a string, and the masks as a
// function of the match and the tick. Whoever has a move with a charge keeps the
// stick down and back all the time.
function ideas(id){
  const blow=Object.entries(masks).filter(([name])=>name!=='throw').map(([name,mask])=>({name,tier:strikes[name].tier,mask}))
  const moves=usesOf(id).filter(({air,skill,kind})=>!air&&(skill.hits.length||skill.shots.length||skill.grab)&&kind!=='counter').flatMap(({skill,forces,tier})=>
    forces.map(force=>({name:skill.id+(force===1?'':':'+force),tier,skill,force})))
  const charges=usesOf(id).some(({skill})=>charging(skill)),back=f=>f.face>0?left:right
  const rest=f=>charges?back(f)|(f.frame>3||f.hold&down?down:0):0
  // Without a full gauge the same motion means something else.
  const possible=f=>move=>!own(id,move).super||f.gauge>=gauge.full
  return {rest,list:f=>{
    const tier=tierOf(f),now=skillOf(f),found=[]
    const masked=mask=>charges&&!reads(f,[mask|back(f)])?mask|back(f):mask
    for(const {name,tier:t,mask} of blow)if(t>tier)found.push({name,play:(s,t)=>t<2?masked(mask):rest(s.fighters[0])})
    for(const {name,tier:t,skill,force} of moves)if(t>tier){
      const rows=strokes(skill,f.face,{force,beat:1,rest:1,last:f.last,hold:2})
      if(skill.super&&!possible(f)(skill.id)||skill.command!=='mash'&&reads(f,rows,possible(f))!==skill.id)continue
      found.push({name,play:(s,t)=>rows[t]??drum(s.fighters[0],t)??rest(s.fighters[0])})
    }
    if(now)for(const next of now.then)if(next.on!=='jump'){
      const rows=next.on==='again'?strokes(own(id,now.part||now.id),f.face,{force:f.force,beat:1,hold:2}):[keyOf(next.on,now,f.force)]
      let from=-1
      found.push({name:'>'+next.go,play:(s,t)=>{
        if(!t)from=-1
        if(from<0&&open(s.fighters[0],next))from=t
        return from<0||t-from>=rows.length+2?rest(s.fighters[0]):rows[Math.min(t-from,rows.length-1)]
      }})
    }
    if(now?.mash&&f.count<now.mash.max)found.push({name:'>'+now.id,play:(s,t)=>drum(s.fighters[0],t)??0})
    return found
  }}
}
// A move that lives on the button is kept going.
function drum(f,t){
  const mash=skillOf(f)?.mash
  return mash&&f.count<mash.max?t%4<2?f.button:0:undefined
}

export function longest(a,b,{corner=false,full=false,width=40,depth=12}={}){
  const {rest,list}=ideas(a),near=gapOf({id:a},{id:b})+.12
  const begin=gap=>{
    // Not a duel to the death: keep the victim alive to measure the whole chain.
    const s=createMatch(a,b,{drill:true}),[me,foe]=s.fighters
    s.phase='fight'
    foe.x=corner?wall:.4
    me.x=foe.x-gap
    me.gauge=full?gauge.full:0
    if(usesOf(a).some(({skill})=>charging(skill)))me.stick=[[1,patience]]
    return s
  }
  // Up to the next blow that belongs to the same combo.
  const follow=(from,play,limit=90)=>{
    const s=copy(from),before=s.fighters[1].combo
    for(let t=0;t<limit;t++){
      stepMatch(s,[play(s,t),0])
      const foe=s.fighters[1]
      if(foe.combo>before&&struck(s))return s
      if(before&&!foe.combo)return null
    }
    return null
  }
  let beam=[{s:begin(near),route:[],hits:0,loss:0}],best={hits:0,loss:0,route:[]}
  // A blow out of a jump, as deep as possible.
  const jumps=['airheel','airhammer','airkick'].flatMap(name=>{
    const mask={airheel:bits.high,airhammer:bits.hook,airkick:bits.front}[name]
    let deep=null
    for(const gap of [1.5,1.8,2.1])for(let at=22;at<38;at+=2){
      const s=follow(begin(gap),(s,t)=>t<4?up|right:s.fighters[0].leap>=at&&s.fighters[0].leap<at+2?mask:0,70)
      if(s?.fighters[0].leap>(deep?.fighters[0].leap||0))deep=s
    }
    return deep?[{s:deep,route:[name],hits:1,loss:deep.fighters[1].loss}]:[]
  })
  for(let d=0;d<depth&&beam.length;d++){
    const next=[]
    // Out of a jump somebody has to come down first.
    for(const node of d?beam:[...beam,...jumps]){
      const land=node.s.fighters[0].leap&&!idle(node.s.fighters[0])?ended(node.s,rest):null
      const from=node.s.fighters[0].leap?land:node.s
      if(from)for(const {name,play} of list(from.fighters[0])){
        const s=follow(from,play)
        if(!s)continue
        const [me,foe]=s.fighters,entry={s,route:[...node.route,me.serial===from.fighters[0].serial?'+':name],hits:foe.combo,loss:foe.loss}
        if(entry.loss>best.loss||entry.loss===best.loss&&entry.hits>best.hits)best=entry
        next.push(entry)
        // The same blow, but recover fully first and link from neutral.
        const late=ended(s,rest)
        if(late)next.push({...entry,s:late,route:[...entry.route,'·']})
      }
    }
    const seen=new Set()
    beam=next.sort((x,y)=>y.loss-x.loss||y.hits-x.hits).filter(n=>{
      const [f,v]=n.s.fighters,key=[f.move,f.skill,f.frame,f.after,f.x.toFixed(1),v.move,v.stun,v.x.toFixed(1),v.juggle,v.combo,f.gauge<gauge.full].join()
      return !seen.has(key)&&seen.add(key)
    }).slice(0,width)
  }
  return {hits:best.hits,loss:best.loss,route:best.route.join(' ').replace(/ ·$/,'')}
}
// The match once he is free again, if the combo still goes on by then.
function ended(from,rest){
  const s=copy(from)
  for(let t=0;t<110&&!idle(s.fighters[0]);t++)stepMatch(s,[rest(s.fighters[0]),0])
  return s.fighters[1].combo&&idle(s.fighters[0])?s:null
}

if(!isMainThread&&workerData)parentPort.on('message',({id,foe,...rest})=>parentPort.postMessage({id,...rest,...longest(id,foe,rest)}))
if(isMainThread&&process.argv[1]===import.meta.filename){
  const {ids,gauge:gauges,corner,width,depth,foe,jobs}=settings({ids:'1,2,3,4,5,6,7,8,9,10,11,12',gauge:'0,1',corner:'0,1',width:40,depth:12,foe:1,jobs:3})
  const tasks=numbers(ids).flatMap(id=>numbers(gauges).flatMap(full=>numbers(corner).map(corner=>({id,foe,width,depth,full:!!full,corner:!!corner}))))
  const results=await spread(new URL(import.meta.url),tasks,jobs),order=r=>r.id*4+r.full*2+r.corner
  for(const r of results.sort((x,y)=>order(x)-order(y)))
    console.log(String(r.id).padStart(2),r.corner?'corner':'open  ',r.full?'full gauge':'no gauge  ',String(r.hits).padStart(2)+' hits',String(r.loss).padStart(3)+' damage',' ',r.route)
}
