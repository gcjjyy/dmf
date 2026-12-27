// Each question has a stable number. The script can revisit it much later,
// including when a previous chapter is replayed to earn a stamp.
export function finale(choices){
  return Number(choices.split('1').length>=3)
}

export function unfoldLines(lines,choices){
  return lines.flatMap(line=>{
    if(line.if===undefined)return [line]
    return choices[line.if]==='1'?line.b:line.a
  })
}

export function speaker(line,hero,rival){
  if(typeof line==='string')return {text:line}
  const [who,text,mood='neutral']=line
  return {who:who==='h'?hero:who==='r'?rival:who,text,mood}
}

// Earlier versions of World Circuit saved the chapter but had no questions.
// Let returning players make those decisions in flashbacks before resuming.
export function dialogue(novel,{index,phase,choices,route}){
  const branch=finale(choices)
  const lines=phase==='end'?novel.endings[branch]:novel.bouts[index][phase]
  const history=[]
  if(phase!=='post'){
    for(let i=choices.length*2;i<index;i+=2){
      const pre=novel.bouts[i].pre
      const pick=pre.findIndex(item=>item.pick!==undefined)
      history.push({memory:i,lines:unfoldLines(pre.slice(0,pick+1),choices),rival:route[i].rival})
    }
  }
  return {lines:unfoldLines(lines,choices),history,branch}
}
