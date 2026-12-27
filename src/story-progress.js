// One local save per hero and difficulty, shared by tabs on this browser.
const first={index:0,cleared:false}
const ending=5
function browserStorage(){
  try{return globalThis.localStorage}catch{return null}
}
function slot(hero,difficulty){
  if(Number.isInteger(hero)&&hero>=1&&hero<=12&&Number.isInteger(difficulty)&&difficulty>=0&&difficulty<=2)
    return 'dmf.story.1.'+hero+'.'+difficulty
}
function decode(text){
  if(text)try{
    const {index,cleared}=JSON.parse(text)
    if(Number.isInteger(index)&&index>=0&&index<=ending&&typeof cleared==='boolean'&&(index<ending||cleared))
      return {index,cleared}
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
      try{memory.set(key,decode(storage.getItem(key)))}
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
    win(hero,difficulty,index){
      const key=slot(hero,difficulty),current=read(key)
      if(current.index!==index||index===ending)return current
      return save(key,{index:index+1,cleared:current.cleared||index+1===ending})
    },
    restart(hero,difficulty){
      const key=slot(hero,difficulty)
      return save(key,{index:0,cleared:read(key).cleared})
    }
  }
}
