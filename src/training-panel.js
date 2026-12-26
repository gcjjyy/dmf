// Practice beside the stage: what the partner does, what the last blow was
// worth and which moves have worked already. On small screens it is a sheet
// that leaves the fighters and the buttons free.
import {Check,X} from 'lucide'
import {icon,make,strokes} from './guide-panel.js'
import {movesOf} from './kits.js'
import {caps} from './movelist.js'
import {arrow,buttonNames,kindOf} from './spelling.js'
import {createTraining,goals,partners,places} from './training.js'
import {roster} from './roster.js'

// The same event seen from both sides, mine first.
const results={
  hit:['맞힘','맞음'],block:['막힘','막음'],just:['저스트 가드','저스트 가드'],
  parry:['상대가 쳐냄','쳐냄'],armor:['상대가 버팀','버팀'],tech:['상대가 풀어냄','풀어냄'],miss:['빗나감']
}
const presses=14

export function createTrainingPanel({root,log,toggle}){
  let training,fighter,again=false,seen={},marks=new Map()
  // Both outlive a match: how one likes to practise, and what has worked.
  const settings={partner:'still',place:'middle',free:true,skills:{}},landed={}

  // The arrows and the letters belong to the fighter, so no button keeps the focus.
  function button(className,act,...children){
    const el=make('button',className,...children)
    el.type='button'
    el.onclick=()=>{act();el.blur()}
    return el
  }
  function choice(label,key,list,chosen){
    const set=make('div','choice',...list.map(([value,text])=>button('',()=>{
      settings[key]=training[key]=value
      mark()
      chosen?.()
    },text)))
    const mark=()=>[...set.children].forEach((el,i)=>el.setAttribute('aria-pressed',list[i][0]===settings[key]))
    set.setAttribute('role','group')
    set.setAttribute('aria-label',label)
    mark()
    return set
  }
  const free=button('switch',()=>{
    settings.free=training.free=!settings.free
    free.setAttribute('aria-checked',settings.free)
  },'필살기 게이지를 늘 채운다',make('i'))
  free.setAttribute('role','switch')
  free.setAttribute('aria-checked',settings.free)
  const close=button('close',()=>open(false),icon(X))
  close.setAttribute('aria-label','연습 설정 닫기')
  // While the sheet is closed, the outcome stands over the stage instead.
  const last=make('section','last'),list=make('section','goals lettered'),outcome=make('div','outcome')
  log.before(outcome)
  // Which move the partner repeats. The list changes with him.
  const repertoire=make('div','repertoire')
  repertoire.setAttribute('role','group')
  repertoire.setAttribute('aria-label','상대가 쓸 기술')
  function moves(){
    const id=training.match.fighters[1].id
    repertoire.hidden=settings.partner!=='skill'
    repertoire.replaceChildren(...movesOf(id).map(skill=>{
      const el=button('',()=>{settings.skills[id]=training.skill=skill.id;moves()},skill.name)
      el.setAttribute('aria-pressed',training.skill===skill.id)
      return el
    }))
  }
  root.replaceChildren(make('section','setup',
    make('h2','','상대의 행동'),close,choice('상대의 행동','partner',partners,()=>moves()),repertoire,
    make('h2','','다시 시작',make('kbd','cap restart',make('b','','R'))),
    choice('다시 시작할 위치','place',places,()=>{again=true}),free),last,list)

  function open(on){
    root.classList.toggle('open',on)
    toggle.setAttribute('aria-expanded',on)
  }
  toggle.onclick=()=>{
    open(!root.classList.contains('open'))
    toggle.blur()
  }
  function keys(e){
    if(e.code==='KeyR'&&!e.repeat&&!e.altKey&&!e.ctrlKey&&!e.metaKey)again=true
  }

  const stat=(label,...value)=>make('div','',make('dt','',label),make('dd','',...value))
  const run=combo=>combo?[combo.hits+'타',make('small','','피해'),String(combo.damage)]:['–']
  function summary(){
    const {report,combo,best}=training
    outcome.replaceChildren()
    if(!report)return last.replaceChildren(make('p','','상대를 때리면 결과가 여기에 나온다.'))
    const {mine,name,result,damage,counter,punish,lead}=report
    const word=(counter?'카운터로 ':punish?'빈틈에 ':'')+results[result][mine?0:1]
    const next=make('p',lead>0?'ahead':lead<0?'behind':'')
    if(lead)next.append(lead>0?'내가 ':'상대가 ',make('b','',Math.abs(lead)+'프레임'),' 먼저 움직인다.')
    else if(lead===0)next.append('둘이 동시에 움직인다.')
    const what=make('div','what',make('b','',(mine?'':'상대의 ')+name),make('em',result+(mine?' mine':''),word))
    last.replaceChildren(what,make('dl','',stat('피해',String(damage||'–')),
      // A combo that is over says nothing about a blow that missed, or about his.
      stat('이번 콤보',...run(mine&&result==='hit'&&combo)),stat('최고 콤보',...run(best))),next)
    outcome.append(what.cloneNode(true),next.cloneNode(true))
    if(damage)outcome.lastChild.prepend(make('span','','피해 '+damage))
  }
  function history(){
    log.replaceChildren(...training.inputs.slice(0,presses).map(({dir,buttons,apart,move})=>{
      const row=make('li',apart?'apart':'',caps([
        ...dir===5?[]:[[arrow(dir),'way']],...buttons.map(name=>[buttonNames[name],kindOf(name),name])]))
      // The name of the move that came of it.
      if(move)row.append(make('b','',move))
      return row
    }))
  }
  function check(){
    let done=0
    for(const [key,el] of marks){
      const on=training.landed.has(key)
      el.classList.toggle('done',on)
      el.setAttribute('aria-label',on?'성공':'아직')
      done+=on
    }
    list.querySelector('.count').textContent=done+' / '+marks.size
  }
  // The arrows point at the partner, wherever he stands by now.
  function chapter(turned){
    const line=any=>({key,name,steps})=>{
      const mark=make('i','',icon(Check))
      mark.setAttribute('role','img')
      marks.set(key,mark)
      return make('li','',make('b','',name),strokes(fighter,steps,{face:turned?-1:1,any}),mark)
    }
    marks=new Map()
    list.replaceChildren(make('h2','',roster[fighter-1].name+' 기술',make('span','count')),
      ...goals(fighter).flatMap(({title,list})=>[make('h3','',title),make('ul',title==='콤보'||title==='기술'?'long':'',...list.map(line(title==='기술')))]))
  }

  return {
    begin(a,b){
      training=createTraining(a,b,{...settings,skill:settings.skills[b]||movesOf(b)[0]?.id,landed:landed[a]||=new Set})
      fighter=a
      moves()
      again=false
      seen={}
      log.hidden=false
      window.addEventListener('keydown',keys)
      return training.match
    },
    step(mask){
      if(!again)return training.step(mask)
      again=false
      return training.restart()
    },
    // Runs with every frame and touches only what is new.
    render(){
      const {match,report,inputs,landed:{size}}=training,turned=match.fighters[0].face<0
      if(report!==seen.report)summary()
      if(inputs!==seen.inputs)history()
      if(turned!==seen.turned)chapter(turned)
      if(turned!==seen.turned||size!==seen.size)check()
      // The line under the clock makes way for whoever jumps up there.
      const high=match.fighters.some(f=>f.leap>0)
      if(high!==seen.high)outcome.classList.toggle('faint',high)
      seen={report,inputs,size,turned,high}
    },
    end(){
      window.removeEventListener('keydown',keys)
      open(false)
      log.hidden=true
      log.replaceChildren()
      outcome.replaceChildren()
    }
  }
}
