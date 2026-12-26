// Every fighter against every other, both sides played by the same kind of player.
//   node tools/balance.mjs [who=hard] [seeds=2] [from=1] [jobs=3] [ids=1,2,3] [moves=1] [out=file.json] [in=a.json,b.json]
// `who` is easy, normal, hard or anybody from sparring.mjs, such as beginner or
// masher, and takes a list. The figures say how well somebody of that kind plays a
// fighter, which is not quite how strong the fighter is, and a change that helps
// one kind of player may hurt another. So look at all of them.
//   node tools/balance.mjs who=normal,beginner,masher seeds=4
// Each pairing is played once for every seed, from either seat in turn. About a
// minute for one kind of CPU and seeds=2 on three cores. For more, run parts with
// another `from` and `out`, and put them together with `in`.
import {isMainThread,parentPort,workerData} from 'node:worker_threads'
import {readFileSync,writeFileSync} from 'node:fs'
import {movesOf} from '../src/kits.js'
import {cpu,dice,numbers,partners,play,settings,spread} from './sparring.mjs'

const names=['','피시키드','하늘소','다럼쥐','레리어리','Ospaggi','pgone','키노피오','전기가오리','최강맥둥이','다윈의불독','Mahoraga','고인돌']
const everybody=names.map((n,id)=>id).slice(1)
const levels=['easy','normal','hard']
export const player=(who,seed)=>levels.includes(who)?cpu(levels.indexOf(who),seed):partners[who](dice(seed))

// One pairing with all its seeds, so that a worker tries out the moves of a pair
// only once.
function meet({a,b,seeds,who}){
  return seeds.map(seed=>{
    // The pairing goes into the seed, or one lucky mood would sit on the same seat
    // in every match.
    const [x,y]=(seed+a+b)%2?[b,a]:[a,b],r=play(x,y,[0,1].map(seat=>player(who,(seed*169+x*13+y)*2+(levels.includes(who)?0:seat))))
    return {a:x,b:y,seed,who,winner:r.winner,rounds:r.rounds,damage:r.damage,used:r.used,special:r.special,best:r.best}
  })
}
export async function tournament({ids=everybody,seeds=2,from=1,who='hard',jobs=3}={}){
  const games=[],list=Array.from({length:seeds},(_,k)=>from+k)
  for(const a of ids)for(const b of ids)if(a<b)games.push({a,b,seeds:list,who})
  return (jobs<2?games.map(meet):await spread(new URL(import.meta.url),games,jobs)).flat()
}
if(!isMainThread&&workerData)parentPort.on('message',game=>parentPort.postMessage(meet(game)))

const share=(part,whole)=>Math.round(part/whole*100)
const sum=list=>list.reduce((x,y)=>x+y,0)
const label=id=>String(id).padStart(2)+' '+(names[id]+'          ').slice(0,/[가-힣]/.test(names[id])?9-names[id].length:9)

// What became of the moves of their own. For every fighter and move: how often in
// a match, how often it connected and was guarded, and what it takes.
export function moves(results){
  const all={}
  for(const r of results)r.special.forEach((list,seat)=>{
    const id=seat?r.b:r.a,mine=all[id]||={matches:0}
    mine.matches++
    for(const k in list){
      const row=mine[k]||={used:0,hit:0,block:0,loss:0}
      for(const key in row)row[key]+=list[k][key]
    }
  })
  return all
}

export function report(results,{own=true}={}){
  const ids=[...new Set(results.flatMap(r=>[r.a,r.b]))].sort((x,y)=>x-y)
  const won=new Map(),key=(a,b)=>a+'/'+b,add=(a,b,x)=>{const [w,n]=won.get(key(a,b))||[0,0];won.set(key(a,b),[w+x,n+1])}
  // Rounds say more than matches when there are few of them.
  for(const {a,b,rounds} of results)for(const {winner} of rounds){
    const x=winner===0?1:winner===1?0:.5
    add(a,b,x);add(b,a,1-x)
  }
  const rate=(a,b)=>{const [w,n]=won.get(key(a,b))||[0,0];return n?w/n:NaN}
  const overall=Object.fromEntries(ids.map(a=>{const all=ids.map(b=>won.get(key(a,b))).filter(Boolean);return [a,sum(all.map(x=>x[0]))/sum(all.map(x=>x[1]))]}))
  const rounds=results.flatMap(r=>r.rounds),length=rounds.map(r=>r.ticks/60).sort((x,y)=>x-y)
  const hurt={},ends={},lines=[]
  for(const r of results)for(const d of r.damage)for(const k in d)hurt[k]=(hurt[k]||0)+d[k]
  for(const r of rounds)ends[r.end]=(ends[r.end]||0)+1
  lines.push(results.length+' matches, '+rounds.length+' rounds. Seat 1P won '+share(results.filter(r=>r.winner===0).length,results.length)+'%.')
  lines.push('','rounds won, % of the row against the column')
  lines.push('            '+ids.map(b=>String(b).padStart(4)).join('')+'   all')
  for(const a of ids)lines.push(label(a)+ids.map(b=>a===b?'   ·':String(Math.round(rate(a,b)*100)).padStart(4)).join('')+String(Math.round(overall[a]*100)).padStart(6))
  lines.push('','round length: average '+(sum(length)/length.length).toFixed(1)+' s, middle half '+length[length.length>>2].toFixed(0)+' to '+length[Math.floor(length.length*.75)].toFixed(0)+' s, longest '+length.at(-1).toFixed(0)+' s')
  const table=o=>Object.entries(o).sort((x,y)=>y[1]-x[1]).map(([k,v])=>k+' '+share(v,sum(Object.values(o)))+'%').join('  ')
  lines.push('damage by move: '+table(hurt),'rounds ended by: '+table(ends))
  const best=results.flatMap(r=>r.best.map((x,i)=>[x,i?r.b:r.a])).sort((x,y)=>y[0]-x[0])[0]
  lines.push('largest combo: '+best[0]+' by '+best[1])
  const far=[];for(const a of ids)for(const b of ids)if(a<b&&(rate(a,b)<.25||rate(a,b)>.75))far.push(a+'-'+b+' '+share(rate(a,b),1)+'%')
  const off=ids.filter(a=>overall[a]<.42||overall[a]>.58)
  lines.push('outside 42 to 58%: '+(off.map(a=>a+' '+share(overall[a],1)+'%').join(', ')||'nobody'),'pairings beyond 25 to 75: '+(far.join(', ')||'none'))
  const all=moves(results),idle=[]
  if(own)lines.push('','moves of their own: times in a match, connected / guarded in %, damage a time')
  for(const id of ids){
    const cells=movesOf(id).map(skill=>{
      const {used=0,hit=0,block=0,loss=0}=all[id][skill.id]||{}
      if(!used||!hit&&(skill.hits.length||skill.shots.length||skill.grab))idle.push(id+' '+skill.id+(used?' never connects':' never used'))
      return skill.id+(skill.super?'!':'')+' '+(used/all[id].matches).toFixed(1)+' '+(used?share(hit,used)+'/'+share(block,used)+' '+(loss/used).toFixed(1):'-')
    })
    if(own)lines.push(label(id)+cells.join('  | '))
  }
  if(own)lines.push('without any use: '+(idle.join(', ')||'none'))
  return {text:lines.join('\n'),overall,rate,rounds,length,hurt,ends,idle}
}

if(isMainThread&&process.argv[1]===import.meta.filename){
  const {who,ids,out,in:files,moves:own,...rest}=settings({who:'hard',seeds:2,from:1,jobs:3,ids:everybody.join(),moves:1,out:'',in:''})
  const results=files?files.split(',').flatMap(file=>JSON.parse(readFileSync(file,'utf8'))):[]
  if(!files)for(const name of who.split(','))results.push(...await tournament({...rest,who:name,ids:numbers(ids)}))
  if(out)writeFileSync(out,JSON.stringify(results))
  const kinds=[...new Set(results.map(r=>r.who))],all=kinds.map(name=>report(results.filter(r=>r.who===name),{own:!!own}))
  kinds.forEach((name,k)=>console.log('== '+name+'\n'+all[k].text+'\n'))
  if(kinds.length>1){
    console.log('rounds won in %'.padEnd(12)+kinds.map(name=>name.padStart(10)).join(''))
    for(const id of numbers(ids))console.log(label(id)+'   '+all.map(({overall})=>String(Math.round(overall[id]*100)).padStart(10)).join(''))
  }
}
