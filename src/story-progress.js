// One local save per hero and difficulty, shared by tabs on this browser.
const first={index:0,cleared:false}
const ending=6
const validChoices=(text,index)=>typeof text==='string'&&/^[01]{0,3}$/.test(text)&&text.length<=Math.floor(index/2)+1
const validLine=line=>Number.isInteger(line)&&line>0&&line<128
function browserStorage(){
  try{return globalThis.localStorage}catch{return null}
}
function slot(hero,difficulty){
  if(Number.isInteger(hero)&&hero>=1&&hero<=12&&Number.isInteger(difficulty)&&difficulty>=0&&difficulty<=2)
    return 'dmf.story.3.'+hero+'.'+difficulty
}
function decode(text){
  if(text)try{
    const {index,cleared,stamps,after,choices,line}=JSON.parse(text)
    if(Number.isInteger(index)&&index>=0&&index<=ending&&typeof cleared==='boolean'&&(index<ending||cleared)){
      const state={index,cleared}
      if(Number.isInteger(stamps)&&stamps>0&&stamps<1<<ending)state.stamps=stamps
      if(choices&&validChoices(choices,index))state.choices=choices
      if(validLine(line))state.line=line
      if(index>0&&after===true)state.after=true
      return state
    }
  }catch{}
  return first
}

export function storyProgress(storage=browserStorage()){
  const memory=new Map()
  let persistent=!!storage
  function read(key){
    // Read again before each win in case another tab already finished it.
    // If writes fail, keep playing in memory and still load untouched slots.
    if(key&&storage&&(persistent||!memory.has(key))){
      try{
        const saved=storage.getItem(key)
        let state=decode(saved)
        if(saved===null){
          // The event challenges have not changed. Line numbers and choices
          // from the previous edition refer to entirely different events.
          const {stamps}=decode(storage.getItem(key.replace('dmf.story.3.','dmf.story.2.')))
          if(stamps)state={...first,stamps}
        }
        memory.set(key,state)
      }
      catch{storage=null;persistent=false}
    }
    return {...(memory.get(key)||first)}
  }
  function save(key,state){
    if(!key)return {...first}
    memory.set(key,{...state})
    if(persistent)try{storage.setItem(key,JSON.stringify(state))}catch{persistent=false}
    return state
  }
  return {
    get persistent(){return persistent},
    load(hero,difficulty){return read(slot(hero,difficulty))},
    bookmark(hero,difficulty,index,phase,line,choices){
      const key=slot(hero,difficulty),current=read(key)
      if(!validChoices(choices,index)||phase!==(current.after?'post':current.index===ending?'end':'pre')
        ||index!==current.index-(current.after?1:0))return
      if(choices)current.choices=choices
      if(validLine(line))current.line=line
      else delete current.line
      save(key,current)
    },
    continue(hero,difficulty,index){
      const key=slot(hero,difficulty),current=read(key)
      if(!current.after||index+1!==current.index)return
      delete current.after
      delete current.line
      save(key,current)
    },
    win(hero,difficulty,index,earned=false,choices){
      const key=slot(hero,difficulty),current=read(key)
      if(!Number.isInteger(index)||index<0||index>=ending||index>current.index)return current
      if(earned)current.stamps=(current.stamps||0)|(1<<index)
      // A return trip only adds a stamp. The next opponent stays put.
      if(index<current.index)return earned?save(key,current):current
      delete current.line
      if(validChoices(choices,index)){
        current.choices=choices
        current.after=true
      }
      return save(key,{...current,index:index+1,cleared:current.cleared||index+1===ending})
    },
    restart(hero,difficulty){
      const key=slot(hero,difficulty)
      const {cleared,stamps}=read(key)
      return save(key,{index:0,cleared,...(stamps?{stamps}:{})})
    }
  }
}
