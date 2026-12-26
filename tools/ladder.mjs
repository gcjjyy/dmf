// Scripted opponents of growing skill against every level of the CPU.
//   node tools/ladder.mjs [matches=6] [levels=0,1,2] [names=masher,jab] [jobs=3]
// The names are the partners in sparring.mjs and the single moves that `again`
// repeats: again=1 plays all of those instead. Six matches a cell take about a
// minute on three free cores and say within some twelve points where things stand.
import {isMainThread,parentPort,workerData} from 'node:worker_threads'
import {cpu,dice,habits,numbers,partners,play,settings,spread} from './sparring.mjs'

const scripts={...habits,...partners}

function meet({name,level,k}){
  const roll=dice(k*97+level),ids=[1+Math.floor(roll()*12),1+Math.floor(roll()*12)],seat=k%2,players=[]
  players[seat]=scripts[name](dice(k*31+5))
  players[1-seat]=cpu(level,k*7+level)
  const r=play(...ids,players)
  return {name,level,lost:r.rounds.filter(x=>x.winner===seat).length,rounds:r.rounds,first:r.first[1-seat],best:r.best[1-seat]}
}
if(!isMainThread&&workerData)parentPort.on('message',task=>parentPort.postMessage(meet(task)))

if(isMainThread&&process.argv[1]===import.meta.filename){
  const {matches,levels,names,jobs,again}=settings({matches:6,levels:'0,1,2',names:'',jobs:3,again:0})
  const list=names?names.split(','):Object.keys(again?habits:partners),tasks=[]
  for(const name of list)for(const level of numbers(levels))for(let k=0;k<matches;k++)tasks.push({name,level,k})
  const results=await spread(new URL(import.meta.url),tasks,jobs)
  console.log(matches+' matches each. Rounds won by the script, their length, first attack of the CPU (earliest / median), its best combo')
  for(const name of list){
    const cells=numbers(levels).map(level=>{
      const mine=results.filter(r=>r.name===name&&r.level===level),rounds=mine.flatMap(r=>r.rounds)
      const first=mine.map(r=>r.first/60).filter(Boolean).sort((x,y)=>x-y),average=rounds.reduce((x,r)=>x+r.ticks,0)/rounds.length/60
      return ['easy  ','normal','hard  '][level]+(mine.reduce((x,r)=>x+r.lost,0)/rounds.length*100).toFixed(0).padStart(5)+'%'+
        average.toFixed(0).padStart(4)+'s '+(first.length?first[0].toFixed(1)+'/'+first[first.length>>1].toFixed(1)+'s':'never')+String(Math.max(...mine.map(r=>r.best))).padStart(4)
    })
    console.log(name.padEnd(9)+cells.join('  | '))
  }
}
