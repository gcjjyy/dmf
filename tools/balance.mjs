// Every fighter against every other, both sides played by the CPU.
//   node tools/balance.mjs [seeds=8] [from=1] [level=2] [jobs=2] [ids=1,2,3] [out=file.json]
// A pairing is played from both seats for every seed. The figures say how well
// this CPU plays a fighter, which is not quite how strong the fighter is.
import {isMainThread,parentPort,workerData} from 'node:worker_threads'
import {writeFileSync} from 'node:fs'
import {cpu,numbers,play,settings,spread} from './sparring.mjs'

const names=['','피시키드','하늘소','다럼쥐','레리어리','Ospaggi','pgone','키노피오','전기가오리','최강맥둥이','다윈의불독','Mahoraga','고인돌']

function meet({a,b,seed,level}){
  // The pairing goes into the seed, or one lucky mood would sit on the same seat
  // in every match.
  const r=play(a,b,[0,1].map(()=>cpu(level,seed*169+a*13+b)))
  return {a,b,seed,winner:r.winner,rounds:r.rounds,damage:r.damage,used:r.used,best:r.best}
}
export function tournament({ids=names.map((n,i)=>i).slice(1),seeds=8,from=1,level=2,jobs=2}={}){
  const games=[]
  for(let seed=from;seed<from+seeds;seed++)for(const a of ids)for(const b of ids)if(a!==b)games.push({a,b,seed,level})
  return jobs<2?Promise.resolve(games.map(meet)):spread(new URL(import.meta.url),games,jobs)
}
if(!isMainThread&&workerData)parentPort.on('message',game=>parentPort.postMessage(meet(game)))

const share=(part,whole)=>Math.round(part/whole*100)
const sum=list=>list.reduce((x,y)=>x+y,0)
export function report(results){
  const ids=[...new Set(results.map(r=>r.a))].sort((x,y)=>x-y)
  const won=new Map(),key=(a,b)=>a+'/'+b,add=(a,b,x)=>{const [w,n]=won.get(key(a,b))||[0,0];won.set(key(a,b),[w+x,n+1])}
  for(const {a,b,winner} of results){
    const x=winner===0?1:winner===1?0:.5
    add(a,b,x);add(b,a,1-x)
  }
  const rate=(a,b)=>{const [w,n]=won.get(key(a,b))||[0,0];return n?w/n:NaN}
  const overall=Object.fromEntries(ids.map(a=>{const all=ids.filter(b=>b!==a).map(b=>won.get(key(a,b)));return [a,sum(all.map(x=>x[0]))/sum(all.map(x=>x[1]))]}))
  const rounds=results.flatMap(r=>r.rounds),length=rounds.map(r=>r.ticks/60).sort((x,y)=>x-y)
  const hurt={},ends={}
  for(const r of results)for(const d of r.damage)for(const k in d)hurt[k]=(hurt[k]||0)+d[k]
  for(const r of rounds)ends[r.end]=(ends[r.end]||0)+1
  const lines=[]
  lines.push(results.length+' matches, '+rounds.length+' rounds. Seat 1P won '+share(results.filter(r=>r.winner===0).length,results.length)+'%.')
  lines.push('','win % of the row against the column')
  lines.push('            '+ids.map(b=>String(b).padStart(4)).join('')+'   all')
  for(const a of ids)lines.push(String(a).padStart(2)+' '+(names[a]+'          ').slice(0,/[가-힣]/.test(names[a])?9-names[a].length*1:9)+ids.map(b=>a===b?'   ·':String(Math.round(rate(a,b)*100)).padStart(4)).join('')+String(Math.round(overall[a]*100)).padStart(6))
  lines.push('','round length: average '+(sum(length)/length.length).toFixed(1)+' s, middle half '+length[length.length>>2].toFixed(0)+' to '+length[Math.floor(length.length*.75)].toFixed(0)+' s, longest '+length.at(-1).toFixed(0)+' s')
  const table=o=>Object.entries(o).sort((x,y)=>y[1]-x[1]).map(([k,v])=>k+' '+share(v,sum(Object.values(o)))+'%').join('  ')
  lines.push('damage by move: '+table(hurt),'rounds ended by: '+table(ends))
  const best=results.flatMap(r=>r.best.map((x,i)=>[x,i?r.b:r.a])).sort((x,y)=>y[0]-x[0])[0]
  lines.push('largest combo: '+best[0]+' by '+best[1])
  const far=[];for(const a of ids)for(const b of ids)if(a<b&&(rate(a,b)<.25||rate(a,b)>.75))far.push(a+'-'+b+' '+share(rate(a,b),1)+'%')
  const off=ids.filter(a=>overall[a]<.42||overall[a]>.58)
  lines.push('outside 42 to 58%: '+(off.map(a=>a+' '+share(overall[a],1)+'%').join(', ')||'nobody'),'pairings beyond 25 to 75: '+(far.join(', ')||'none'))
  return {text:lines.join('\n'),overall,rate,rounds,length,hurt,ends}
}

if(isMainThread&&process.argv[1]===import.meta.filename){
  const {ids,out,...rest}=settings({seeds:8,from:1,level:2,jobs:2,ids:'1,2,3,4,5,6,7,8,9,10,11,12',out:''})
  const results=await tournament({...rest,ids:numbers(ids)})
  console.log(report(results).text)
  if(out)writeFileSync(out,JSON.stringify(results))
}
