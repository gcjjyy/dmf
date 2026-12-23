// Sounds that will be needed soon are recorded once, in the background, and
// then played from memory. A fight asks for dozens of notes and layers at a
// time: from memory each costs a phone next to nothing, and the page has no
// graph to build in the very frame of a hit. Until a sound is ready it is
// played live, so nobody ever waits for one.
import {bench} from './sound-desk.js'

// Seconds of sound per batch, batches at a time, and seconds of silence between
// two sounds. A busy page seldom gets around to starting the next batch, so
// there are few of them and one is always under way.
const batch=4,hands=2,gap=.02
// Milliseconds of work before the page may draw again.
const slice=4

export function bank(rate){
  const Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext
  const kept=new Map(),groups=new Map(),newest=new Map()
  let orders=[],queue=[],busy=0
  const breath=()=>new Promise(done=>setTimeout(done))

  // Even to list the notes of a song is too much for one piece. Whoever orders
  // the same group again in the meantime only wants the later one.
  async function accept(order){
    const {group,list,rank}=order,jobs=[]
    let since=performance.now()
    for(const job of list()){
      jobs.push(job)
      if(performance.now()-since<slice)continue
      await breath()
      if(newest.get(group)!==order)return
      since=performance.now()
    }
    groups.set(group,new Set(jobs.map(job=>job.key)))
    for(const key of kept.keys())if(![...groups.values()].some(keys=>keys.has(key)))kept.delete(key)
    const fresh=new Set(jobs.map(job=>job.key).filter(key=>!kept.has(key)))
    for(const key of fresh)kept.set(key,[])
    queue=[...queue.filter(job=>kept.has(job.key)),...jobs.filter(job=>fresh.has(job.key)).map(job=>({channels:1,...job,rank}))]
    queue.sort((a,b)=>a.rank-b.rank)
    hire()
  }
  // The next job and everything of its kind that fits into the same batch.
  function next(){
    const first=queue.shift(),jobs=[first]
    let seconds=first.seconds
    queue=queue.filter(job=>{
      if(job.channels!==first.channels||job.rank!==first.rank||seconds+job.seconds>batch)return true
      jobs.push(job)
      seconds+=job.seconds
    })
    return jobs
  }
  async function record(jobs){
    // Oscillators only start in step with each other on a block of 128 samples.
    const block=t=>Math.ceil(t*rate/128)*128/rate
    let end=gap
    for(const job of jobs){
      job.from=block(end)
      end=job.from+job.seconds+gap
    }
    const ctx=new Offline(jobs[0].channels,Math.ceil(end*rate),rate),desk=bench(ctx)
    let since=performance.now()
    for(const job of jobs){
      job.draw(desk,job.from)
      if(performance.now()-since<slice)continue
      await breath()
      since=performance.now()
    }
    const buffer=await ctx.startRendering()
    if(!buffer)throw new Error('no recording')
    // Whatever was forgotten in the meantime is not wanted any more.
    for(const {key,from,seconds,info} of jobs)kept.get(key)?.push({buffer,from,seconds,...info})
  }
  async function work(){
    busy++
    await breath()
    while(orders.length||queue.length){
      try{
        if(orders.length)await accept(orders.shift())
        else await record(next())
      }catch(error){
        // Without a second context everything is simply played live.
        console.warn('sound bank',error.message)
        queue=[]
      }
      await breath()
    }
    busy--
  }
  const hire=()=>{while(busy<hands)work()}

  return {
    // Orders a group of recordings. `list` returns or yields jobs of {key,
    // seconds, channels, draw(desk,at), info}. The group replaces the one of the
    // same name, and what no group needs any more is forgotten. The lowest `rank`
    // is recorded first. The same key twice in a list makes two takes of a sound.
    ask(group,list,rank=0){
      if(!Offline)return
      const order={group,list,rank}
      newest.set(group,order)
      orders.push(order)
      hire()
    },
    // One of the takes, never the same twice in a row.
    get(key){
      const takes=kept.get(key)
      if(!takes?.length)return null
      if(takes.length>1)takes.push(takes.splice(Math.floor(Math.random()*(takes.length-1)),1)[0])
      return takes.at(-1)
    },
    get waiting(){return orders.length+queue.length+busy},
  }
}
