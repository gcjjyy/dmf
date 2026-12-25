// The player. Notes are put on the audio clock well ahead of time, so a frame
// that takes long never tears a hole into the music. Every change of scene or
// tension starts a new take: the old one ends on a bar line or at once.
import {songs,pairing} from './sound-songs.js'
import {arrange,pickup,strokes} from './sound-arranger.js'
import {band,sidesOf} from './sound-band.js'
import {isDrum,leads,recording} from './sound-instruments.js'

// The page may hang this many seconds before the music does. A new take begins
// with less and catches up within three beats of the page: writing all of it at
// once would hold up the very click that asked for it.
const ahead=1.3,opening=.45
// The last seconds are faster and a whole tone higher.
const faster=1.06
export const higher=2
const beatOf=(song,level)=>15/(song.bpm*(level>1?faster:1))

function follow({form,sections,from=0},order,level){
  const step=n=>n+1<form.length?n+1:from
  let next=step(order)
  // Nobody takes a breath in the last seconds.
  while(level>1&&sections[form[next][0]].thin)next=step(next)
  return next
}
// Everything the bank has to know for these sections, the first bars first, one
// bar at a time.
function* repertoire({song,shift=0,voice,level=1},names=song.form){
  for(const [order,name] of song.form.entries()){
    if(!names.includes(name))continue
    const following=song.form[follow(song,order,level)]
    for(const index of song.sections[name[0]].chords.keys())
      yield* recordings(arrange(song,{name,index,level,voice,following}),{song,shift,level})
  }
}
function* once(jobs){
  const known=new Set()
  for(const job of jobs)if(!known.has(job.key)){
    known.add(job.key)
    yield job
  }
}
const recordings=(notes,{song,shift,level})=>strokes(notes).filter(s=>!isDrum(s.part))
  .map(s=>recording(s,shift,s.length*beatOf(song,level),sidesOf(s.part)))
// The bars before and after a round, and its last seconds, which hardly ever
// get past the chorus.
function* edges({song,shift,voice}){
  for(const bar of [pickup(song,0,1),arrange(song,{name:'A',index:0,level:0})])yield* recordings(bar,{song,shift,level:1})
  yield* repertoire({song,shift:shift+higher,voice,level:2},['B'])
}

// `bout` is the number of the first match, which decides about its song.
export function player(desk,{bout=0}={}){
  const {ctx}=desk
  let take=null,scene=null,pair=null,tension=1,bands=[]

  function silence(at,fade){
    for(const b of bands)b.end(at,fade)
    bands=bands.filter(b=>!b.over())
  }
  // Begin `song` with section number `order` at the time `at`, which may lie in
  // the past: then it is joined in the middle. The first `lead` bars only build
  // up to it. What played before ends at `until`.
  function begin(at,{song,order=0,shift=0,voice,level=1,lead=0,until=at,fade=.05}){
    // The old take plays its bar to the end.
    pump(until-.002)
    silence(Math.max(until,ctx.currentTime+.005),fade)
    const beat=beatOf(song,level),b=band(desk,{quarter:beat*4,level:song.gain})
    bands.push(b)
    take={song,order,shift,voice,level,lead,led:0,index:0,step:0,time:at,beat,bars:[],band:b,reach:opening}
    compose()
    pump()
  }
  // Sort the strokes of the coming bar by step.
  function compose(){
    const {song,order,index,level,voice,lead,led}=take,{form}=song
    const notes=led<lead?pickup(song,led,lead):
      arrange(song,{name:form[order],index,level,voice,following:form[follow(song,order,level)]})
    take.steps=Array.from({length:16},()=>[])
    for(const s of strokes(notes))take.steps[s.step].push(s)
    take.bars=[...take.bars.filter(t=>t>ctx.currentTime),take.time]
  }
  function turn(){
    const {song,order,level}=take
    take.step=0
    if(take.led<take.lead)take.led++
    else if(++take.index>=song.sections[song.form[order][0]].chords.length){
      take.index=0
      take.order=follow(song,order,level)
    }
    compose()
  }
  // Put everything up to `until` on the clock. What is already late is left out,
  // so a long hang is followed by the right beat and not by a burst.
  function pump(until){
    if(!take)return
    const now=ctx.currentTime
    if(until===undefined){
      until=now+take.reach
      take.reach=Math.min(ahead,take.reach*2)
    }
    while(take.time<until){
      const {song,shift,step,beat}=take,t=take.time+(step%2?song.swing*beat*2:0)
      if(t>=now)for(const s of take.steps[step])take.band.play(s,shift,t,s.length*beat)
      take.time+=beat
      if(++take.step===16)turn()
    }
    take.band.tidy()
    bands=bands.filter(b=>!b.over())
  }
  function barline(soon){
    const from=ctx.currentTime+soon
    return take.bars.find(t=>t>=from)??take.time+(16-take.step)*take.beat
  }

  return {
    pump,
    get playing(){
      if(!take)return null
      const {song,order,index,level,shift,voice,lead,led}=take
      return {song:song.name,section:led<lead?'pickup':song.form[order],bar:index,level,shift,voice}
    },
    // Tonic of what is playing, for the cues that carry notes.
    get root(){return take?36+(take.song.root+take.shift)%12:40},
    // 'lobby', 'fight' with {ids, lead}, 'result' with {won}, or null for
    // silence. `lead` is the time in seconds until the fight is called, `won` is
    // null after a draw.
    show(name,{ids=[1,2],lead=0,won=true}={}){
      const now=ctx.currentTime
      if(name==='fight'){
        const key=[...ids].sort((a,b)=>a-b).join(),same=scene===name&&pair?.key===key
        if(same&&!lead)return
        if(!same&&pair)bout++
        const {song,shift,lead:voice}=pairing(ids,bout),bar=240/song.bpm,count=Math.ceil(lead/bar-.05)
        // Every round goes on with the section after the one that was cut off.
        const order=same?follow(song,take.order,1):0
        pair={key,song,shift,voice:leads[voice]}
        tension=1
        // Only the music of the current scene stays in memory.
        const tune=pair
        desk.bank?.ask('song',()=>once(repertoire(tune)),1)
        desk.bank?.ask('edges',()=>once(edges(tune)),3)
        begin(lead?now+lead-count*bar:now+.05,{...pair,order,lead:count,until:now,fade:.3})
      }else if(!name){
        silence(now+.005,.5)
        take=null
      }else if(scene!==name){
        const song=name==='lobby'?songs.lobby:won===false?songs.defeat:songs.victory
        if(name==='lobby')desk.bank?.ask('song',()=>once(repertoire({song})),1)
        // A draw has no fanfare.
        begin(now+.03,{song,order:won===null?1:0,until:now,fade:name==='lobby'?.4:.15})
      }
      scene=name
    },
    // 0 nobody is in control any more, 1 fighting, 2 it may end any moment.
    mood(level){
      if(scene!=='fight'||level===tension)return
      tension=level
      const {song,shift}=pair,{order}=take
      if(level===2)begin(barline(.12),{...pair,level,shift:shift+higher,order:song.form.indexOf('B')})
      // The blow that decides it silences the band. A quiet pulse carries on.
      else if(level===0)begin(barline(.5),{...pair,level,order,until:ctx.currentTime,fade:.35})
      else if(take.level!==1)begin(barline(.12),{...pair,level,order})
    },
  }
}
