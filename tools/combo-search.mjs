// Beam search for the longest and strongest combos the rules allow.
//   node tools/combo-search.mjs [attacker ids...]
// The victim holds nothing until the combo ends. A result that keeps growing
// with the depth would be an infinite, so the search also reports its length.
import {bits,createMatch,stepMatch,wall} from '../src/combat.js'
import {strikes} from '../src/arsenal.js'

const D=bits.down
const press={jab:bits.jab,cross:bits.cross,hook:bits.hook,front:bits.front,high:bits.high,
  body:D|bits.jab,lowkick:D|bits.front,upper:D|bits.hook,sweep:D|bits.high,special:bits.special}
const copy=s=>JSON.parse(JSON.stringify(s))
const idle=f=>!f.stun&&!f.leap&&['idle','walk','squat','guard'].includes(f.move)

export function longest(a,b,{corner=false,width=90,depth=14}={}){
  const start=createMatch(a,b)
  while(start.phase!=='fight')stepMatch(start,[0,0])
  start.fighters[1].x=corner?wall:.4
  start.fighters[0].x=start.fighters[1].x-.85
  // Not a duel to the death: keep the victim alive to measure the whole chain.
  start.drill=true
  let beam=[{s:start,route:[],hits:0,loss:0}],best={hits:0,loss:0,route:[]}
  for(let d=0;d<depth&&beam.length;d++){
    const next=[]
    for(const node of beam){
      for(const [name,mask] of Object.entries(press)){
        const s=copy(node.s),me=s.fighters[0]
        if(name==='special'&&me.cooldown)continue
        if(node.route.length&&me.touch&&!idle(me)&&name!=='special'&&!(strikes[name].tier>strikes[me.move]?.tier))continue
        // Walk in for at most two ticks, then commit.
        const before=s.fighters[1].combo,from=me.move
        stepMatch(s,[mask,0])
        let hit=false
        for(let t=0;t<64;t++){
          const [f,v]=s.fighters
          if(v.combo>before&&s.fx.some(e=>e.tick===s.tick&&(e.type==='hit'||e.type==='ko')))hit=true
          if(hit&&!s.stop&&(f.touch&&f.frame>=f.touch+1||idle(f)))break
          if(node.route.length&&!v.combo)break
          stepMatch(s,[0,0])
        }
        const v=s.fighters[1]
        if(!hit||v.combo<=before)continue
        const entry={s,route:[...node.route,name],hits:v.combo,loss:v.loss}
        if(entry.loss>best.loss||entry.loss===best.loss&&entry.hits>best.hits)best=entry
        next.push(entry)
        // The same blow, but recover fully first and link from neutral.
        const late=copy(s)
        for(let t=0;t<70&&!idle(late.fighters[0]);t++)stepMatch(late,[0,0])
        if(late.fighters[1].combo&&idle(late.fighters[0]))next.push({...entry,s:late,route:[...entry.route,'·']})
      }
    }
    const seen=new Set()
    beam=next.sort((x,y)=>y.loss-x.loss||y.hits-x.hits).filter(n=>{
      const [f,v]=n.s.fighters,key=[f.move,f.frame,f.x.toFixed(1),v.move,v.stun,v.x.toFixed(1),v.juggle,v.combo,f.cooldown>0].join()
      return !seen.has(key)&&seen.add(key)
    }).slice(0,width)
  }
  return {hits:best.hits,loss:best.loss,route:best.route.join(' ')}
}

if(process.argv[1]===import.meta.filename){
  const ids=process.argv.slice(2).map(Number)
  for(const a of ids.length?ids:Array.from({length:12},(_,i)=>i+1)){
    for(const corner of [false,true]){
      const r=longest(a,1,{corner})
      console.log(String(a).padStart(2),corner?'corner':'open  ',String(r.hits).padStart(2)+' hits',String(r.loss).padStart(3)+' damage',' ',r.route)
    }
  }
}
