// One local save per hero and difficulty, shared by tabs on this browser.
const first={index:0,cleared:false}
const ending=6
function browserStorage(){
  try{return globalThis.localStorage}catch{return null}
}
function slot(hero,difficulty){
  if(Number.isInteger(hero)&&hero>=1&&hero<=12&&Number.isInteger(difficulty)&&difficulty>=0&&difficulty<=2)
    return 'dmf.story.2.'+hero+'.'+difficulty
}
function decode(text){
  if(text)try{
    const {index,cleared,stamps}=JSON.parse(text)
    if(Number.isInteger(index)&&index>=0&&index<=ending&&typeof cleared==='boolean'&&(index<ending||cleared))
      return {index,cleared,...(Number.isInteger(stamps)&&stamps>0&&stamps<1<<ending?{stamps}:{})}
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
    win(hero,difficulty,index,earned=false){
      const key=slot(hero,difficulty),current=read(key)
      if(!Number.isInteger(index)||index<0||index>=ending||index>current.index)return current
      if(earned)current.stamps=(current.stamps||0)|(1<<index)
      // A return trip only adds a stamp. The next opponent stays put.
      if(index<current.index)return earned?save(key,current):current
      return save(key,{...current,index:index+1,cleared:current.cleared||index+1===ending})
    },
    restart(hero,difficulty){
      const key=slot(hero,difficulty)
      return save(key,{...read(key),index:0})
    }
  }
}
